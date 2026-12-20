import { REVENGE_CARD_MAP, STAR_TRACK_INDICES } from './constants';
import {
  beginTurnWaitPhase,
  getLeaderIds,
  getLegalTokenIds,
  getNextActiveSeat,
  getOuterTrackIndex,
  getTokenOuterTrackIndex,
  isTileSafeInState,
  resetTurnDeadline,
  LIARS_BLUFF_TIMEOUT_MS,
} from './ludoEngine';
import type {
  ActionBannerEvent,
  BluffOutcomeEvent,
  CapturedTokenInfo,
  GamePlayerState,
  GameState,
  RevengeCardId,
  SeatIndex,
  TokenState,
} from './types';

export type DiceWeights = [number, number, number, number, number, number];

export function createInitialDiceWeights(): DiceWeights {
  return [1, 1, 1, 1, 1, 1];
}

export function weightedRollDie(weights: DiceWeights): number {
  const sum = weights.reduce((acc, w) => acc + Math.max(0.001, w), 0);
  let r = Math.random() * sum;
  for (let i = 0; i < 6; i++) {
    r -= Math.max(0.001, weights[i]);
    if (r <= 0) return i + 1;
  }
  return 6;
}

/**
 * Strip ALL secret per-player fields before sending GameState over Socket.io!
 */
export function sanitizeGameForRecipient(game: GameState, recipientPlayerId: string): GameState {
  const cloned = structuredClone(game);
  const currentActor = cloned.players.find((p) => p.seat === cloned.currentTurnSeat);

  // Revenge Mode: hide opponent card types (keep count only) and mask who holds Snatch
  if (cloned.gameMode === 'revenge') {
    for (const p of cloned.players) {
      p.revengeCardCount = p.revengeCards?.length ?? p.revengeCardCount ?? 0;
      if (p.id !== recipientPlayerId) {
        p.revengeCards = [];
      }
    }
    if (cloned.pendingSnatch) {
      cloned.canSelfSnatch = cloned.pendingSnatch.eligiblePlayerIds.includes(recipientPlayerId);
      cloned.pendingSnatch = {
        ...cloned.pendingSnatch,
        eligiblePlayerIds: [],
      };
    } else {
      cloned.canSelfSnatch = false;
    }
  }

  // Board Chaos: invisible mines & own mine candidates visible ONLY to owner
  if (cloned.gameMode === 'board-chaos') {
    cloned.chaosMines = (cloned.chaosMines ?? []).filter(
      (m) => m.ownerPlayerId === recipientPlayerId
    );
    for (const p of cloned.players) {
      if (p.id !== recipientPlayerId) {
        p.mineCandidates = [];
      }
    }
  }

  // Liar's Dice: hide true roll from all opponents during WAIT_DECLARE & WAIT_BLUFF
  if (cloned.gameMode === 'liars-dice') {
    const isRoller = currentActor?.id === recipientPlayerId;
    if ((cloned.phase === 'WAIT_DECLARE' || cloned.phase === 'WAIT_BLUFF') && !isRoller) {
      cloned.diceValue = null;
      cloned.rawDiceValue = null;
    }
    if (cloned.pendingBluff && cloned.pendingBluff.rollerPlayerId !== recipientPlayerId) {
      cloned.pendingBluff = {
        ...cloned.pendingBluff,
        trueDice: 0,
      };
    }
  }

  return cloned;
}

// ========================================================
// Mode 4: Gamble Mode (Online Only)
// ========================================================
export function placeGambleBet(
  state: GameState,
  bettorPlayerId: string,
  guess: number
): { allBetsPlaced: boolean } {
  if (state.gameMode !== 'gamble' || state.phase !== 'WAIT_BET') {
    throw new Error('Not currently accepting bets');
  }
  if (!Number.isInteger(guess) || guess < 1 || guess > 6) {
    throw new Error('Bet must be an integer from 1 to 6');
  }
  const actor = state.players.find((p) => p.seat === state.currentTurnSeat);
  const bettor = state.players.find((p) => p.id === bettorPlayerId);
  if (!bettor || bettor.finishedRank !== null || bettor.id === actor?.id) {
    throw new Error('Not eligible to bet on this roll');
  }

  state.gambleBets = state.gambleBets ?? {};
  state.gambleBets[bettorPlayerId] = guess;

  const eligibleBettors = state.players.filter(
    (p) => p.finishedRank === null && p.id !== actor?.id
  );
  const allBetsPlaced = eligibleBettors.every((p) => state.gambleBets?.[p.id] !== undefined);

  if (allBetsPlaced) {
    state.phase = 'WAIT_ROLL';
    state.betDeadline = null;
    state.turnSeq += 1;
    state.lastEventText = `All bets locked! ${actor?.username ?? 'Player'}, roll the dice!`;
  } else {
    state.turnSeq += 1;
  }

  return { allBetsPlaced };
}

export function autoFillMissingGambleBets(state: GameState): void {
  if (state.gameMode !== 'gamble' || state.phase !== 'WAIT_BET') return;
  const actor = state.players.find((p) => p.seat === state.currentTurnSeat);
  state.gambleBets = state.gambleBets ?? {};
  for (const p of state.players) {
    if (p.finishedRank !== null || p.id === actor?.id) continue;
    if (state.gambleBets[p.id] === undefined) {
      state.gambleBets[p.id] = Math.floor(Math.random() * 6) + 1;
    }
  }
  state.phase = 'WAIT_ROLL';
  state.betDeadline = null;
  state.turnSeq += 1;
  state.lastEventText = `Bets locked! ${actor?.username ?? 'Player'}, roll the dice!`;
}

export function resolveGambleBuffChoice(
  state: GameState,
  winnerPlayerId: string,
  chosenNumber: number
): { finishedBuffPhase: boolean; appliedNumber: number } {
  if (state.gameMode !== 'gamble' || state.phase !== 'WAIT_GAMBLE_BUFF') {
    throw new Error('Not waiting for a Jackpot buff choice');
  }
  const pending = state.pendingGambleBuffPlayerIds ?? [];
  if (!pending.includes(winnerPlayerId)) {
    throw new Error('Not a Jackpot winner awaiting selection');
  }
  const safeNum = Number.isInteger(chosenNumber) && chosenNumber >= 1 && chosenNumber <= 6 ? chosenNumber : 6;
  const remaining = pending.filter((id) => id !== winnerPlayerId);
  state.pendingGambleBuffPlayerIds = remaining;

  let finishedBuffPhase = false;
  if (remaining.length === 0) {
    finishedBuffPhase = true;
    const resumePhase = state.gambleResumePhase ?? 'WAIT_BET';
    const resumeSeat = state.gambleResumeSeat ?? state.currentTurnSeat;
    state.gambleBuffDeadline = null;
    state.gambleResumePhase = null;
    state.gambleResumeSeat = null;
    if (resumePhase === 'WAIT_MOVE') {
      state.phase = 'WAIT_MOVE';
      state.currentTurnSeat = resumeSeat;
      state.lastEventText = `Jackpot boost applied! Move your token.`;
    } else {
      beginTurnWaitPhase(state, resumeSeat);
      const nextP = state.players.find((p) => p.seat === resumeSeat);
      state.lastEventText = `Place bets (1–6) on ${nextP?.username ?? 'Player'}'s roll (6s)!`;
    }
  }
  state.turnSeq += 1;
  return { finishedBuffPhase, appliedNumber: safeNum };
}

// ========================================================
// Mode 5: Revenge Mode (Online Only)
// ========================================================
export function resolveSnatch(
  state: GameState,
  snatcherPlayerId: string
): { dice: number; autoPassed: boolean; nextTurnSeat: SeatIndex } {
  if (state.gameMode !== 'revenge' || state.phase !== 'WAIT_SNATCH' || !state.pendingSnatch) {
    throw new Error('No active Snatch window');
  }
  const snatch = state.pendingSnatch;
  const snatcher = state.players.find((p) => p.id === snatcherPlayerId);
  if (!snatcher || !snatch.eligiblePlayerIds.includes(snatcherPlayerId)) {
    throw new Error('Cannot snatch this roll');
  }
  const idx = (snatcher.revengeCards ?? []).indexOf('snatch');
  if (idx === -1) throw new Error('No Snatch card held');
  snatcher.revengeCards!.splice(idx, 1);
  snatcher.revengeCardCount = snatcher.revengeCards!.length;

  const dice = snatch.dice;
  const returnSeat = getNextActiveSeat(state, snatch.originalRollerSeat, true);
  state.pendingSnatch = null;
  state.diceValue = dice;
  state.currentTurnSeat = snatcher.seat;
  state.controlledSeat = snatcher.seat;

  const legal = getLegalTokenIds(snatcher, dice);
  const banner: ActionBannerEvent = {
    id: `snatch-${Date.now()}`,
    kind: 'snatch',
    title: 'SNATCHED!',
    subtitle: `${snatcher.username} stole the ${dice} roll!`,
    accentHex: '#C084FC',
    shake: true,
  };
  state.lastActionBanner = banner;

  if (legal.length === 0) {
    state.legalTokenIds = [];
    state.snatchReturnSeat = null;
    state.currentTurnSeat = returnSeat;
    state.controlledSeat = returnSeat;
    state.phase = 'WAIT_ROLL';
    state.diceValue = null;
    state.turnSeq += 1;
    state.lastEventText = `${snatcher.username} snatched ${dice} (no moves) — next player's turn.`;
    return { dice, autoPassed: true, nextTurnSeat: returnSeat };
  }

  state.snatchReturnSeat = returnSeat;
  state.legalTokenIds = legal;
  state.phase = 'WAIT_MOVE';
  state.turnSeq += 1;
  state.lastEventText = `${snatcher.username} SNATCHED ${dice}! Pick a token to move!`;
  return { dice, autoPassed: false, nextTurnSeat: snatcher.seat };
}

export function skipSnatch(state: GameState): { autoPassed: boolean; nextTurnSeat: SeatIndex } {
  if (state.gameMode !== 'revenge' || state.phase !== 'WAIT_SNATCH' || !state.pendingSnatch) {
    throw new Error('No active Snatch window');
  }
  const snatch = state.pendingSnatch;
  state.pendingSnatch = null;

  if (snatch.originalLegalTokenIds.length === 0) {
    const nextSeat = getNextActiveSeat(state, snatch.originalRollerSeat, true);
    state.legalTokenIds = [];
    state.currentTurnSeat = nextSeat;
    state.controlledSeat = nextSeat;
    state.phase = 'WAIT_ROLL';
    state.diceValue = null;
    state.consecutiveSixes = 0;
    state.turnSeq += 1;
    const nextP = state.players.find((p) => p.seat === nextSeat);
    state.lastEventText = `No moves on ${snatch.dice} — ${nextP?.username ?? 'Next player'}'s turn.`;
    return { autoPassed: true, nextTurnSeat: nextSeat };
  }

  state.currentTurnSeat = snatch.originalRollerSeat;
  state.controlledSeat = snatch.originalRollerSeat;
  state.legalTokenIds = snatch.originalLegalTokenIds;
  state.phase = 'WAIT_MOVE';
  state.turnSeq += 1;
  const roller = state.players.find((p) => p.id === snatch.originalRollerId);
  state.lastEventText = `${roller?.username ?? 'Player'} rolled ${snatch.dice}! Move a token.`;
  return { autoPassed: false, nextTurnSeat: snatch.originalRollerSeat };
}

export function useRevengeCard(
  state: GameState,
  playerId: string,
  cardId: Exclude<RevengeCardId, 'snatch'>,
  params: {
    ownTokenId?: number;
    targetPlayerId?: string;
    targetTokenId?: number;
  }
): ActionBannerEvent {
  if (state.gameMode !== 'revenge') {
    throw new Error('Revenge cards are only available in Revenge Mode');
  }
  if (state.phase !== 'WAIT_ROLL' && state.phase !== 'WAIT_MOVE') {
    throw new Error('Cannot play a card right now');
  }
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.seat !== state.currentTurnSeat) {
    throw new Error('You can only play Swap, Shield, or Push Back on your own turn');
  }
  const cards = player.revengeCards ?? [];
  const idx = cards.indexOf(cardId);
  if (idx === -1) {
    throw new Error('You do not hold that card');
  }

  let subtitle = '';
  if (cardId === 'shield') {
    const tok = player.tokens.find((t) => t.id === params.ownTokenId);
    if (!tok || getTokenOuterTrackIndex(player.seat, tok) === null) {
      throw new Error('Choose one of your tokens on the main track to Shield');
    }
    tok.shieldRoundsLeft = 2;
    subtitle = `${player.username} shielded a token for 2 full rounds!`;
  } else if (cardId === 'push-back') {
    const opp = state.players.find((p) => p.id === params.targetPlayerId && p.id !== player.id);
    const tok = opp?.tokens.find((t) => t.id === params.targetTokenId);
    if (!opp || !tok || getTokenOuterTrackIndex(opp.seat, tok) === null) {
      throw new Error('Choose an opponent token on the main track to push back');
    }
    let pos = tok.reversePos ?? tok.progress;
    pos -= 4;
    if (pos <= -52) pos += 52;
    if (pos < 0) {
      tok.reversePos = pos;
      tok.progress = ((pos % 52) + 52) % 52;
      if (tok.progress === 51) tok.progress = 0;
    } else {
      tok.reversePos = undefined;
      tok.progress = pos;
    }
    subtitle = `${player.username} knocked ${opp.username}'s token back 4 tiles!`;
  } else if (cardId === 'swap') {
    const myTok = player.tokens.find((t) => t.id === params.ownTokenId);
    const opp = state.players.find((p) => p.id === params.targetPlayerId && p.id !== player.id);
    const oppTok = opp?.tokens.find((t) => t.id === params.targetTokenId);
    if (!myTok || !opp || !oppTok) {
      throw new Error('Choose your token and an opponent token on the main track to swap');
    }
    const myTrack = getTokenOuterTrackIndex(player.seat, myTok);
    const oppTrack = getTokenOuterTrackIndex(opp.seat, oppTok);
    if (myTrack === null || oppTrack === null) {
      throw new Error('Both tokens must be on the main outer track');
    }
    const seatStarts = [0, 13, 26, 39];
    const newMyProg = (oppTrack - seatStarts[player.seat] + 52) % 52;
    const newOppProg = (myTrack - seatStarts[opp.seat] + 52) % 52;
    myTok.progress = newMyProg === 51 ? 0 : newMyProg;
    myTok.reversePos = newMyProg === 51 ? -1 : undefined;
    oppTok.progress = newOppProg === 51 ? 0 : newOppProg;
    oppTok.reversePos = newOppProg === 51 ? -1 : undefined;
    subtitle = `${player.username} swapped positions with ${opp.username}!`;
  }

  // Consume card & recompute legal moves if in WAIT_MOVE
  cards.splice(idx, 1);
  player.revengeCardCount = cards.length;
  if (state.phase === 'WAIT_MOVE' && state.diceValue !== null) {
    state.legalTokenIds = getLegalTokenIds(player, state.diceValue);
  }

  const def = REVENGE_CARD_MAP[cardId];
  const banner: ActionBannerEvent = {
    id: `card-${Date.now()}`,
    kind: 'card',
    title: `${def.name.toUpperCase()} CARD!`,
    subtitle,
    accentHex: def.accentHex,
    shake: cardId === 'push-back' || cardId === 'swap',
  };
  state.lastActionBanner = banner;
  state.lastEventText = subtitle;
  state.turnSeq += 1;
  return banner;
}

// ========================================================
// Mode 6: Board Chaos (Online Only)
// ========================================================
export function getMinePlacementCandidates(state: GameState, playerId: string): number[] {
  if (state.gameMode !== 'board-chaos') return [];
  const p = state.players.find((pl) => pl.id === playerId);
  if (!p || (p.minesRemaining ?? 0) <= 0) return [];
  const ownMines = new Set(
    (state.chaosMines ?? []).filter((m) => m.ownerPlayerId === playerId).map((m) => m.trackIndex)
  );
  const set = new Set<number>(p.mineCandidates ?? []);
  for (const t of p.tokens) {
    const idx = getTokenOuterTrackIndex(p.seat, t);
    if (idx !== null) set.add(idx);
  }
  return Array.from(set).filter((idx) => !isTileSafeInState(state, idx) && !ownMines.has(idx));
}

export function placeChaosMine(state: GameState, playerId: string, trackIndex: number): void {
  if (state.gameMode !== 'board-chaos') {
    throw new Error('Mines are only available in Board Chaos mode');
  }
  const player = state.players.find((p) => p.id === playerId);
  if (!player) throw new Error('Player not found');
  if ((player.minesRemaining ?? 0) <= 0) {
    throw new Error('No mines remaining');
  }
  const candidates = getMinePlacementCandidates(state, playerId);
  if (!candidates.includes(trackIndex)) {
    throw new Error('You can only place a mine on a non-safe tile you stand on or just passed over');
  }
  state.chaosMines = state.chaosMines ?? [];
  state.chaosMines.push({
    id: `mine-${playerId}-${trackIndex}-${Date.now()}`,
    ownerPlayerId: playerId,
    ownerColor: player.color,
    trackIndex,
  });
  player.minesRemaining = (player.minesRemaining ?? 0) - 1;
  player.mineCandidates = (player.mineCandidates ?? []).filter((i) => i !== trackIndex);
  state.turnSeq += 1;
}

// ========================================================
// Mode 7: Liar's Dice / Bluff Ludo (Online Only)
// ========================================================
export function applyDeclareAndMove(
  state: GameState,
  playerId: string,
  claimedDice: number,
  tokenId: number | null
): { skippedMove: boolean; bluffOpened: boolean; nextTurnSeat: SeatIndex } {
  if (state.gameMode !== 'liars-dice' || state.phase !== 'WAIT_DECLARE' || state.diceValue === null) {
    throw new Error('Not waiting for a bluff claim');
  }
  const actor = state.players.find((p) => p.seat === state.currentTurnSeat);
  if (!actor || actor.id !== playerId) throw new Error('Not your turn to declare');
  if (!Number.isInteger(claimedDice) || claimedDice < 1 || claimedDice > 6) {
    throw new Error('Claimed number must be 1 to 6');
  }

  const trueDice = state.diceValue;
  const legal = getLegalTokenIds(actor, claimedDice);

  // If no token can legally move by the claimed number, pass cleanly
  if (tokenId === null || legal.length === 0) {
    const nextSeat = getNextActiveSeat(state, actor.seat, true);
    state.diceValue = null;
    state.rawDiceValue = null;
    state.hasSecretRoll = false;
    state.declareDeadline = null;
    state.pendingBluff = null;
    state.currentTurnSeat = nextSeat;
    state.controlledSeat = nextSeat;
    state.phase = 'WAIT_ROLL';
    state.turnSeq += 1;
    state.lastEventText = `${actor.username} claimed ${claimedDice} (no moves) — next turn!`;
    return { skippedMove: true, bluffOpened: false, nextTurnSeat: nextSeat };
  }

  if (!legal.includes(tokenId)) {
    throw new Error(`Token cannot move by claimed ${claimedDice}`);
  }

  const token = actor.tokens.find((t) => t.id === tokenId)!;
  const fromProgress = token.progress;
  const fromReversePos = token.reversePos;
  const toProgress = fromProgress === -1 ? 0 : fromProgress + claimedDice;
  const hopProgresses: number[] = [];
  if (fromProgress === -1) hopProgresses.push(0);
  else {
    for (let s = fromProgress + 1; s <= toProgress; s++) hopProgresses.push(s);
  }

  // Move tentatively so everyone sees the claimed move during the 3s CALL BLUFF! window
  token.progress = toProgress;
  token.reversePos = undefined;

  state.pendingBluff = {
    rollerPlayerId: actor.id,
    rollerSeat: actor.seat,
    tokenId,
    fromProgress,
    fromReversePos,
    toProgress,
    claimedDice,
    trueDice,
    deadline: Date.now() + LIARS_BLUFF_TIMEOUT_MS,
    hopProgresses,
  };
  state.phase = 'WAIT_BLUFF';
  state.declareDeadline = null;
  state.hasSecretRoll = true;
  state.turnSeq += 1;
  state.lastEventText = `${actor.username} claims ${claimedDice}! CALL BLUFF! (3s)`;
  return { skippedMove: false, bluffOpened: true, nextTurnSeat: actor.seat };
}

function finalizeStandingBluffMove(
  state: GameState,
  roller: GamePlayerState,
  token: TokenState,
  claimedDice: number
): { captured: CapturedTokenInfo[]; reachedHome: boolean; gameOver: boolean; bonusTurn: boolean; nextSeat: SeatIndex } {
  const captured: CapturedTokenInfo[] = [];
  const destTrackIdx = getTokenOuterTrackIndex(roller.seat, token);
  if (destTrackIdx !== null && !isTileSafeInState(state, destTrackIdx)) {
    for (const other of state.players) {
      if (other.id === roller.id) continue;
      for (const ot of other.tokens) {
        if (getTokenOuterTrackIndex(other.seat, ot) === destTrackIdx) {
          captured.push({
            victimPlayerId: other.id,
            victimSeat: other.seat,
            victimTokenId: ot.id,
            fromProgress: ot.progress,
            trackIndex: destTrackIdx,
          });
          ot.progress = -1;
          ot.reversePos = undefined;
        }
      }
    }
  }
  if (captured.length > 0) roller.cutCount += captured.length;
  const reachedHome = token.progress === 56;
  if (roller.finishedRank === null && roller.tokens.every((t) => t.progress === 56)) {
    state.finishedOrder.push(roller.id);
    roller.finishedRank = state.finishedOrder.length;
  }
  const unfinished = state.players.filter((p) => p.finishedRank === null);
  let gameOver = false;
  if (unfinished.length <= 1) {
    if (unfinished.length === 1) {
      state.finishedOrder.push(unfinished[0].id);
      unfinished[0].finishedRank = state.finishedOrder.length;
    }
    gameOver = true;
  }
  const bonusTurn = !gameOver && roller.finishedRank === null && (claimedDice === 6 || captured.length > 0 || reachedHome);
  const nextSeat = gameOver ? roller.seat : bonusTurn ? roller.seat : getNextActiveSeat(state, roller.seat, true);
  return { captured, reachedHome, gameOver, bonusTurn, nextSeat };
}

export function resolveBluffCall(
  state: GameState,
  callerPlayerId: string
): {
  outcome: BluffOutcomeEvent;
  cutSoundOwnerId: string | null;
  gameOver: boolean;
  nextTurnSeat: SeatIndex;
} {
  if (state.gameMode !== 'liars-dice' || state.phase !== 'WAIT_BLUFF' || !state.pendingBluff) {
    throw new Error('No active bluff to call');
  }
  const bluff = state.pendingBluff;
  if (callerPlayerId === bluff.rollerPlayerId) {
    throw new Error('You cannot call bluff on yourself');
  }
  const roller = state.players.find((p) => p.id === bluff.rollerPlayerId)!;
  const caller = state.players.find((p) => p.id === callerPlayerId);
  if (!caller || caller.finishedRank !== null) {
    throw new Error('Invalid bluff caller');
  }
  const movingToken = roller.tokens.find((t) => t.id === bluff.tokenId)!;
  const isLie = bluff.claimedDice !== bluff.trueDice;

  state.pendingBluff = null;
  state.hasSecretRoll = false;
  state.diceValue = null;
  state.rawDiceValue = null;

  if (isLie) {
    // CAUGHT LYING: expose true die, send liar's moving token straight back to base, play caller's custom cut sound!
    movingToken.progress = -1;
    movingToken.reversePos = undefined;
    caller.cutCount += 1;
    const nextSeat = getNextActiveSeat(state, roller.seat, true);
    state.currentTurnSeat = nextSeat;
    state.controlledSeat = nextSeat;
    state.phase = 'WAIT_ROLL';
    state.turnSeq += 1;

    const outcome: BluffOutcomeEvent = {
      id: `bluff-${Date.now()}`,
      kind: 'caught-lying',
      rollerName: roller.username,
      callerName: caller.username,
      claimedDice: bluff.claimedDice,
      trueDice: bluff.trueDice,
      message: `CAUGHT LYING! ${roller.username} claimed ${bluff.claimedDice}, rolled ${bluff.trueDice}! Token cut to base!`,
    };
    state.lastBluffOutcome = outcome;
    state.lastActionBanner = {
      id: outcome.id,
      kind: 'bluff',
      title: 'CAUGHT LYING!',
      subtitle: `${roller.username} claimed ${bluff.claimedDice} — true roll was ${bluff.trueDice}!`,
      accentHex: '#EF4444',
      shake: true,
    };
    state.lastEventText = outcome.message;
    return { outcome, cutSoundOwnerId: caller.id, gameOver: false, nextTurnSeat: nextSeat };
  }

  // FALSE ACCUSATION (TRUTH!): move stands; punish accuser!
  const standing = finalizeStandingBluffMove(state, roller, movingToken, bluff.claimedDice);
  const accuserTrackTokens = caller.tokens
    .filter((t) => getTokenOuterTrackIndex(caller.seat, t) !== null)
    .sort((a, b) => b.progress - a.progress);
  let penaltyText = '';
  let cutSoundOwnerId: string | null = standing.captured.length > 0 ? roller.id : null;
  if (accuserTrackTokens.length > 0) {
    accuserTrackTokens[0].progress = -1;
    accuserTrackTokens[0].reversePos = undefined;
    penaltyText = `${caller.username}'s farthest token sent back to base!`;
    if (!cutSoundOwnerId) cutSoundOwnerId = roller.id;
  } else {
    caller.skipNextTurns = (caller.skipNextTurns ?? 0) + 1;
    penaltyText = `${caller.username} loses their next turn!`;
  }

  state.currentTurnSeat = standing.nextSeat;
  state.controlledSeat = standing.nextSeat;
  state.phase = standing.gameOver ? 'GAME_OVER' : 'WAIT_ROLL';
  state.turnSeq += 1;
  resetTurnDeadline(state);

  const outcome: BluffOutcomeEvent = {
    id: `bluff-${Date.now()}`,
    kind: 'false-accusation',
    rollerName: roller.username,
    callerName: caller.username,
    claimedDice: bluff.claimedDice,
    trueDice: bluff.trueDice,
    message: `TRUTH! ${roller.username} really rolled ${bluff.trueDice}! ${penaltyText}`,
  };
  state.lastBluffOutcome = outcome;
  state.lastActionBanner = {
    id: outcome.id,
    kind: 'bluff',
    title: 'FALSE ACCUSATION!',
    subtitle: `${roller.username} told the truth (${bluff.trueDice})! ${penaltyText}`,
    accentHex: '#34D399',
    shake: true,
  };
  state.lastEventText = outcome.message;
  return { outcome, cutSoundOwnerId, gameOver: standing.gameOver, nextTurnSeat: standing.nextSeat };
}

export function resolveBluffTimeout(state: GameState): {
  outcome: BluffOutcomeEvent;
  cutSoundOwnerId: string | null;
  gameOver: boolean;
  nextTurnSeat: SeatIndex;
} {
  if (state.gameMode !== 'liars-dice' || state.phase !== 'WAIT_BLUFF' || !state.pendingBluff) {
    throw new Error('No active bluff window to resolve');
  }
  const bluff = state.pendingBluff;
  const roller = state.players.find((p) => p.id === bluff.rollerPlayerId)!;
  const movingToken = roller.tokens.find((t) => t.id === bluff.tokenId)!;

  state.pendingBluff = null;
  state.hasSecretRoll = false;
  state.diceValue = null;
  state.rawDiceValue = null;

  const standing = finalizeStandingBluffMove(state, roller, movingToken, bluff.claimedDice);
  state.currentTurnSeat = standing.nextSeat;
  state.controlledSeat = standing.nextSeat;
  state.phase = standing.gameOver ? 'GAME_OVER' : 'WAIT_ROLL';
  state.turnSeq += 1;
  resetTurnDeadline(state);

  const outcome: BluffOutcomeEvent = {
    id: `bluff-pass-${Date.now()}`,
    kind: 'uncontested',
    rollerName: roller.username,
    claimedDice: bluff.claimedDice,
    trueDice: undefined, // Keep true roll secret!
    message: standing.bonusTurn
      ? `No bluff called! ${roller.username}'s ${bluff.claimedDice} stands — bonus roll!`
      : `No bluff called! ${roller.username}'s move stands.`,
  };
  state.lastBluffOutcome = outcome;
  state.lastEventText = outcome.message;
  return {
    outcome,
    cutSoundOwnerId: standing.captured.length > 0 ? roller.id : null,
    gameOver: standing.gameOver,
    nextTurnSeat: standing.nextSeat,
  };
}

// Re-exported utility so server/tests can check leader/safe cleanly
export { getLeaderIds, getOuterTrackIndex, STAR_TRACK_INDICES };
