import {
  HOME_GOAL_COORDS,
  HOME_STRETCH_COORDS,
  OUTER_TRACK_COORDS,
  SAFE_TRACK_INDICES,
  SEAT_START_TRACK_INDEX,
  YARD_TOKEN_SLOTS,
  type GridCoord,
} from './constants';
import type {
  BoardThemeId,
  CapturedTokenInfo,
  GamePlayerState,
  GameState,
  MoveResult,
  RollResult,
  SeatIndex,
  TokenColorId,
  TokenShapeId,
} from './types';

export interface PlayerSeed {
  id: string;
  username: string;
  avatar: string;
  isBot: boolean;
  seat: SeatIndex;
  color: TokenColorId;
  shape: TokenShapeId;
}

export function createInitialGameState(
  mode: 'offline' | 'online',
  theme: BoardThemeId,
  seeds: PlayerSeed[]
): GameState {
  const sorted = [...seeds].sort((a, b) => a.seat - b.seat);
  const players: GamePlayerState[] = sorted.map((s) => ({
    id: s.id,
    username: s.username,
    avatar: s.avatar,
    isBot: s.isBot,
    seat: s.seat,
    color: s.color,
    shape: s.shape,
    tokens: [
      { id: 0, progress: -1 },
      { id: 1, progress: -1 },
      { id: 2, progress: -1 },
      { id: 3, progress: -1 },
    ],
    finishedRank: null,
    cutCount: 0,
  }));

  const turnOrder = players.map((p) => p.seat);
  return {
    mode,
    theme,
    players,
    turnOrder,
    currentTurnSeat: turnOrder[0],
    phase: 'WAIT_ROLL',
    diceValue: null,
    consecutiveSixes: 0,
    legalTokenIds: [],
    finishedOrder: [],
    turnSeq: 0,
    lastEventText: `${players[0].username}'s turn to roll!`,
  };
}

export function getOuterTrackIndex(seat: SeatIndex, progress: number): number | null {
  if (progress < 0 || progress > 50) return null;
  return (SEAT_START_TRACK_INDEX[seat] + progress) % 52;
}

export function getTokenBoardCoord(
  seat: SeatIndex,
  tokenId: number,
  progress: number
): GridCoord {
  if (progress < 0) {
    return YARD_TOKEN_SLOTS[seat][tokenId];
  }
  if (progress <= 50) {
    const idx = getOuterTrackIndex(seat, progress)!;
    return OUTER_TRACK_COORDS[idx];
  }
  if (progress <= 55) {
    return HOME_STRETCH_COORDS[seat][progress - 51];
  }
  return HOME_GOAL_COORDS[seat];
}

export function getLegalTokenIds(player: GamePlayerState, dice: number): number[] {
  const legal: number[] = [];
  for (const token of player.tokens) {
    if (token.progress === 56) continue;
    if (token.progress === -1) {
      if (dice === 6) legal.push(token.id);
    } else if (token.progress + dice <= 56) {
      legal.push(token.id);
    }
  }
  return legal;
}

export function getNextActiveSeat(state: GameState, fromSeat: SeatIndex): SeatIndex {
  const idx = state.turnOrder.indexOf(fromSeat);
  for (let offset = 1; offset <= state.turnOrder.length; offset++) {
    const candidateSeat = state.turnOrder[(idx + offset) % state.turnOrder.length];
    const p = state.players.find((pl) => pl.seat === candidateSeat);
    if (p && p.finishedRank === null) {
      return candidateSeat;
    }
  }
  return fromSeat;
}

export function applyRoll(
  state: GameState,
  playerId: string,
  forcedDice?: number
): RollResult {
  if (state.phase !== 'WAIT_ROLL') {
    throw new Error(`Cannot roll during phase ${state.phase}`);
  }
  const player = state.players.find((p) => p.seat === state.currentTurnSeat);
  if (!player || player.id !== playerId) {
    throw new Error('Not this player turn');
  }

  const dice = forcedDice ?? Math.floor(Math.random() * 6) + 1;
  const newConsecutiveSixes = dice === 6 ? state.consecutiveSixes + 1 : 0;

  // Rule: Three consecutive 6s forfeit the turn immediately
  if (newConsecutiveSixes >= 3) {
    const nextSeat = getNextActiveSeat(state, state.currentTurnSeat);
    const nextPlayer = state.players.find((p) => p.seat === nextSeat)!;
    state.diceValue = dice;
    state.consecutiveSixes = 0;
    state.legalTokenIds = [];
    state.currentTurnSeat = nextSeat;
    state.phase = 'WAIT_ROLL';
    state.turnSeq += 1;
    state.lastEventText = `${player.username} rolled three 6s! Turn forfeited — ${nextPlayer.username}'s turn.`;
    return {
      playerId,
      seat: player.seat,
      dice,
      consecutiveSixes: newConsecutiveSixes,
      forfeitedThreeSixes: true,
      legalTokenIds: [],
      validTokenIds: [],
      autoPassed: true,
      nextTurnSeat: nextSeat,
    };
  }

  const legalTokenIds = getLegalTokenIds(player, dice);
  state.diceValue = dice;
  state.consecutiveSixes = newConsecutiveSixes;

  if (legalTokenIds.length === 0) {
    const nextSeat = getNextActiveSeat(state, state.currentTurnSeat);
    const nextPlayer = state.players.find((p) => p.seat === nextSeat)!;
    state.consecutiveSixes = 0;
    state.legalTokenIds = [];
    state.currentTurnSeat = nextSeat;
    state.phase = 'WAIT_ROLL';
    state.turnSeq += 1;
    state.lastEventText = `${player.username} rolled ${dice} (no moves) — ${nextPlayer.username}'s turn.`;
    return {
      playerId,
      seat: player.seat,
      dice,
      consecutiveSixes: newConsecutiveSixes,
      forfeitedThreeSixes: false,
      legalTokenIds: [],
      validTokenIds: [],
      autoPassed: true,
      nextTurnSeat: nextSeat,
    };
  }

  state.legalTokenIds = legalTokenIds;
  state.phase = 'WAIT_MOVE';
  state.turnSeq += 1;
  state.lastEventText = `${player.username} rolled a ${dice}!`;

  return {
    playerId,
    seat: player.seat,
    dice,
    consecutiveSixes: newConsecutiveSixes,
    forfeitedThreeSixes: false,
    legalTokenIds,
    validTokenIds: legalTokenIds,
    autoPassed: false,
    nextTurnSeat: state.currentTurnSeat,
  };
}

export function applyMove(state: GameState, playerId: string, tokenId: number): MoveResult {
  if (state.phase !== 'WAIT_MOVE' || state.diceValue === null) {
    throw new Error('Not waiting for a move');
  }
  const player = state.players.find((p) => p.seat === state.currentTurnSeat);
  if (!player || player.id !== playerId) {
    throw new Error('Not this player turn');
  }
  if (!state.legalTokenIds.includes(tokenId)) {
    throw new Error('Illegal token selected');
  }

  const dice = state.diceValue;
  const token = player.tokens.find((t) => t.id === tokenId)!;
  const fromProgress = token.progress;

  const hopProgresses: number[] = [];
  let toProgress = fromProgress;
  if (fromProgress === -1) {
    toProgress = 0;
    hopProgresses.push(0);
  } else {
    toProgress = fromProgress + dice;
    for (let step = fromProgress + 1; step <= toProgress; step++) {
      hopProgresses.push(step);
    }
  }

  token.progress = toProgress;

  // Check captures on outer track
  const captured: CapturedTokenInfo[] = [];
  let landedSafe = false;
  if (toProgress >= 0 && toProgress <= 50) {
    const trackIdx = getOuterTrackIndex(player.seat, toProgress)!;
    landedSafe = SAFE_TRACK_INDICES.has(trackIdx);
    if (!landedSafe) {
      for (const other of state.players) {
        if (other.id === player.id) continue;
        for (const ot of other.tokens) {
          if (ot.progress >= 0 && ot.progress <= 50) {
            const oIdx = getOuterTrackIndex(other.seat, ot.progress);
            if (oIdx === trackIdx) {
              captured.push({
                victimPlayerId: other.id,
                victimSeat: other.seat,
                victimTokenId: ot.id,
                fromProgress: ot.progress,
                trackIndex: trackIdx,
              });
              ot.progress = -1;
            }
          }
        }
      }
    }
  } else if (toProgress >= 51) {
    landedSafe = true;
  }

  if (captured.length > 0) {
    player.cutCount += captured.length;
  }

  const reachedHome = toProgress === 56;

  // Check if player just finished all 4 tokens
  let finishedRankAwarded: number | null = null;
  if (player.tokens.every((t) => t.progress === 56)) {
    state.finishedOrder.push(player.id);
    player.finishedRank = state.finishedOrder.length;
    finishedRankAwarded = player.finishedRank;
  }

  const unfinishedPlayers = state.players.filter((p) => p.finishedRank === null);
  let gameOver = false;
  if (unfinishedPlayers.length <= 1) {
    if (unfinishedPlayers.length === 1) {
      const last = unfinishedPlayers[0];
      state.finishedOrder.push(last.id);
      last.finishedRank = state.finishedOrder.length;
    }
    gameOver = true;
  }

  // Bonus turn if rolled 6, captured opponent, or reached Home goal (unless player already finished all 4 tokens or game over)
  const playerStillActive = player.finishedRank === null;
  const bonusTurn =
    !gameOver && playerStillActive && (dice === 6 || captured.length > 0 || reachedHome);

  const nextSeat = gameOver
    ? state.currentTurnSeat
    : bonusTurn
      ? player.seat
      : getNextActiveSeat(state, player.seat);

  state.currentTurnSeat = nextSeat;
  state.phase = gameOver ? 'GAME_OVER' : 'WAIT_ROLL';
  state.diceValue = null;
  state.legalTokenIds = [];
  if (!bonusTurn || captured.length > 0 || reachedHome) {
    if (dice !== 6) state.consecutiveSixes = 0;
  }
  if (!bonusTurn) {
    state.consecutiveSixes = 0;
  }
  state.turnSeq += 1;

  const nextPlayer = state.players.find((p) => p.seat === nextSeat);
  if (gameOver) {
    const winner = state.players.find((p) => p.id === state.finishedOrder[0]);
    state.lastEventText = `${winner?.username ?? 'Winner'} wins Ludo Queen!`;
  } else if (captured.length > 0) {
    state.lastEventText = `${player.username} cut ${captured.length > 1 ? `${captured.length} tokens` : 'a token'}! Bonus roll!`;
  } else if (reachedHome) {
    state.lastEventText = finishedRankAwarded
      ? `${player.username} finished #${finishedRankAwarded}!`
      : `${player.username} reached Home! Bonus roll!`;
  } else if (bonusTurn) {
    state.lastEventText = `${player.username} rolled 6! Roll again.`;
  } else {
    state.lastEventText = `${nextPlayer?.username ?? 'Next player'}'s turn.`;
  }

  return {
    playerId,
    tokenId,
    dice,
    fromProgress,
    toProgress,
    hopProgresses,
    captured,
    reachedHome,
    landedSafe,
    bonusTurn,
    attackerColor: player.color,
    nextTurnSeat: nextSeat,
    finishedRankAwarded,
    gameOver,
  };
}

/**
 * Smart Bot AI: selects the highest-scoring legal token move based on authentic Ludo tactics.
 */
export function chooseSmartBotToken(state: GameState, botPlayerId: string): number {
  const bot = state.players.find((p) => p.id === botPlayerId);
  if (!bot || state.diceValue === null || state.legalTokenIds.length === 0) {
    return state.legalTokenIds[0] ?? 0;
  }

  const dice = state.diceValue;
  let bestTokenId = state.legalTokenIds[0];
  let bestScore = -Infinity;

  const threatCountAtTrack = (trackIdx: number): number => {
    if (SAFE_TRACK_INDICES.has(trackIdx)) return 0;
    let threats = 0;
    for (const opp of state.players) {
      if (opp.id === bot.id || opp.finishedRank !== null) continue;
      for (const ot of opp.tokens) {
        if (ot.progress >= 0 && ot.progress <= 50) {
          const oppIdx = getOuterTrackIndex(opp.seat, ot.progress)!;
          const dist = (trackIdx - oppIdx + 52) % 52;
          if (dist >= 1 && dist <= 6) threats += 1;
        }
      }
    }
    return threats;
  };

  for (const tid of state.legalTokenIds) {
    const token = bot.tokens.find((t) => t.id === tid)!;
    const from = token.progress;
    const to = from === -1 ? 0 : from + dice;
    let score = 0;

    // 1. Entering yard -> board
    if (from === -1) {
      score += 85;
    }

    // 2. Reaching exact Home Goal (56)
    if (to === 56) {
      score += 140;
    }

    // 3. Entering safe Home Stretch (51..55)
    if (from <= 50 && to >= 51 && to < 56) {
      score += 72;
    }

    // 4. Outer track tactical evaluation
    if (to >= 0 && to <= 50) {
      const destTrack = getOuterTrackIndex(bot.seat, to)!;
      const isDestSafe = SAFE_TRACK_INDICES.has(destTrack);

      if (isDestSafe) {
        score += 48;
      } else {
        // Check opponent captures
        let cuts = 0;
        let maxVictimProgress = 0;
        for (const opp of state.players) {
          if (opp.id === bot.id) continue;
          for (const ot of opp.tokens) {
            if (ot.progress >= 0 && ot.progress <= 50) {
              if (getOuterTrackIndex(opp.seat, ot.progress) === destTrack) {
                cuts += 1;
                maxVictimProgress = Math.max(maxVictimProgress, ot.progress);
              }
            }
          }
        }
        if (cuts > 0) {
          score += 115 * cuts + maxVictimProgress * 0.6;
        }

        // Danger at destination
        score -= threatCountAtTrack(destTrack) * 18;
      }
    }

    // 5. Escaping danger from current tile vs leaving a safe tile
    if (from >= 0 && from <= 50) {
      const curTrack = getOuterTrackIndex(bot.seat, from)!;
      if (SAFE_TRACK_INDICES.has(curTrack)) {
        score -= 10; // Slight hesitation to leave safe tile unless cutting/advancing strongly
      } else {
        score += threatCountAtTrack(curTrack) * 20; // Escape danger!
      }
    }

    // 6. Prefer advancing further tokens (when safe) + slight tie-breaker jitter
    score += to * 0.35 + Math.random() * 0.5;

    if (score > bestScore) {
      bestScore = score;
      bestTokenId = tid;
    }
  }

  return bestTokenId;
}
