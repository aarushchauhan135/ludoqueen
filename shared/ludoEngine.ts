import {
  CULLING_LAWS,
  CULLING_LAW_MAP,
  CULLING_TASKS,
  CULLING_TASK_MAP,
  CURSED_RUNE_TRACK_INDICES,
  HOME_GOAL_COORDS,
  HOME_STRETCH_COORDS,
  OUTER_TRACK_COORDS,
  REVENGE_CARDS,
  SEAT_START_TRACK_INDEX,
  STAR_TRACK_INDICES,
  YARD_TOKEN_SLOTS,
  type GridCoord,
} from './constants';
import type {
  ActionBannerEvent,
  ActiveLaw,
  BoardThemeId,
  CapturedTokenInfo,
  CullingTaskId,
  CullingTaskState,
  FreezeResult,
  FreezeTarget,
  GameModeId,
  GamePlayerState,
  GameState,
  HopStep,
  LawBannerEvent,
  LawChoiceResult,
  LawId,
  MoveResult,
  RevengeCardId,
  RollResult,
  SeatIndex,
  TeamId,
  TokenColorId,
  TokenShapeId,
  TokenState,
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

export const FREEZE_TIMEOUT_MS = 6000;
export const LAW_CHOICE_TIMEOUT_MS = 10000;
export const RUSH_TURN_TIMEOUT_MS = 8000;
export const GAMBLE_BET_TIMEOUT_MS = 6000;
export const GAMBLE_BUFF_TIMEOUT_MS = 6000;
export const SNATCH_TIMEOUT_MS = 3000;
export const CHAOS_TURN_TIMEOUT_MS = 15000;
export const CHAOS_SUDDEN_DEATH_TIMEOUT_MS = 7000;
export const LIARS_DECLARE_TIMEOUT_MS = 12000;
export const LIARS_BLUFF_TIMEOUT_MS = 3000;
export const MAX_ACTIVE_LAWS = 5;

const REVERSE_DICE_POOL = [-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6];
const REVERSE_NON_SIX_POOL = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5];

/**
 * True when a player still has unfinished tokens in base and ZERO tokens on the main track or home lane.
 */
export function hasNoActiveTokensOnBoard(player: GamePlayerState): boolean {
  const hasUnfinishedInBase = player.tokens.some((t) => t.progress === -1);
  const hasTokenOnBoard = player.tokens.some((t) => t.progress >= 0 && t.progress < 56);
  return hasUnfinishedInBase && !hasTokenOnBoard;
}

/**
 * Standard 1–6 die roll with silent anti-stuck double-6 odds (1/3 for 6, 2/15 each for 1–5) when stuck in base.
 */
export function rollStandardDie(boostSix: boolean): number {
  if (!boostSix) {
    return Math.floor(Math.random() * 6) + 1;
  }
  const r = Math.random();
  if (r < 1 / 3) return 6;
  return Math.min(5, Math.floor(((r - 1 / 3) / (2 / 3)) * 5) + 1);
}

/**
 * Reverse Cursed -6..+6 die roll with silent anti-stuck double ±6 odds (2/13 each for +6/-6, 9/143 each for -5..+5).
 */
export function rollReverseDie(boostSix: boolean): number {
  if (!boostSix) {
    return REVERSE_DICE_POOL[Math.floor(Math.random() * REVERSE_DICE_POOL.length)];
  }
  const r = Math.random();
  if (r < 2 / 13) return 6;
  if (r < 4 / 13) return -6;
  const idx = Math.min(
    REVERSE_NON_SIX_POOL.length - 1,
    Math.floor(((r - 4 / 13) / (9 / 13)) * REVERSE_NON_SIX_POOL.length)
  );
  return REVERSE_NON_SIX_POOL[idx];
}

export function canUseOneOpenRescue(
  state: GameState,
  player: GamePlayerState,
  dice: number
): boolean {
  return (
    state.gameMode === 'classic' &&
    Boolean(state.allowOneOpenOnce) &&
    dice === 1 &&
    !player.usedOneOpen &&
    hasNoActiveTokensOnBoard(player)
  );
}

export function getTeamId(seat: SeatIndex): TeamId {
  return seat % 2 === 0 ? 0 : 1;
}

export function getTeamSeats(teamId: TeamId): SeatIndex[] {
  return teamId === 0 ? [0, 2] : [1, 3];
}

export function hasLaw(state: GameState, lawId: LawId): boolean {
  if (state.gameMode !== 'culling' || !state.activeLaws) return false;
  return state.activeLaws.some((l) => l.id === lawId);
}

export function getActiveTurnDurationMs(state: GameState): number | null {
  if (state.gameMode === 'culling' && hasLaw(state, 'law-rush')) {
    return RUSH_TURN_TIMEOUT_MS;
  }
  if (state.gameMode === 'board-chaos') {
    return state.suddenDeath ? CHAOS_SUDDEN_DEATH_TIMEOUT_MS : CHAOS_TURN_TIMEOUT_MS;
  }
  return null;
}

export function drawRandomRevengeCard(): RevengeCardId {
  return REVENGE_CARDS[Math.floor(Math.random() * REVENGE_CARDS.length)].id;
}

export function resetTurnDeadline(state: GameState): void {
  const dur = getActiveTurnDurationMs(state);
  state.turnDeadline = state.phase === 'GAME_OVER' || !dur ? null : Date.now() + dur;
}

function makeTaskState(id: CullingTaskId, completedIds: CullingTaskId[]): CullingTaskState {
  const def = CULLING_TASK_MAP[id];
  return {
    id: def.id,
    title: def.title,
    description: def.description,
    progress: 0,
    target: def.target,
    completedIds,
  };
}

function pickFreshTaskId(completedIds: CullingTaskId[], excludeId?: CullingTaskId): CullingTaskId {
  let pool = CULLING_TASKS.map((t) => t.id).filter(
    (id) => !completedIds.includes(id) && id !== excludeId
  );
  let nextCompleted = completedIds;
  if (pool.length === 0) {
    // All 7 completed — reshuffle fresh pool excluding the one just finished
    nextCompleted = excludeId ? [excludeId] : [];
    pool = CULLING_TASKS.map((t) => t.id).filter((id) => id !== excludeId);
  }
  void nextCompleted;
  return pool[Math.floor(Math.random() * pool.length)];
}

function dealNextTask(player: GamePlayerState, justCompletedId?: CullingTaskId): CullingTaskState {
  const prevCompleted = player.cullingTask?.completedIds ?? [];
  const updatedCompleted = justCompletedId
    ? Array.from(new Set([...prevCompleted, justCompletedId]))
    : [...prevCompleted];

  let pool = CULLING_TASKS.map((t) => t.id).filter(
    (id) => !updatedCompleted.includes(id) && id !== justCompletedId
  );
  let finalCompleted = updatedCompleted;
  if (pool.length === 0) {
    finalCompleted = [];
    pool = CULLING_TASKS.map((t) => t.id).filter((id) => id !== justCompletedId);
  }
  const chosenId = pool[Math.floor(Math.random() * pool.length)];
  const next = makeTaskState(chosenId, finalCompleted);
  player.cullingTask = next;
  player.survivorRounds = 0;
  return next;
}

export function pickRandomLawChoices(state: GameState, count = 3): LawId[] {
  const activeIds = new Set((state.activeLaws ?? []).map((l) => l.id));
  const pool: LawId[] = CULLING_LAWS.map((l) => l.id).filter((id) => {
    if (id === 'law-of-repeal') {
      return activeIds.size >= 1;
    }
    return !activeIds.has(id);
  });

  // Fisher-Yates shuffle
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, Math.min(count, shuffled.length));
}

export function isTileSafeInState(state: GameState, trackIdx: number): boolean {
  const isStart =
    trackIdx === 0 || trackIdx === 13 || trackIdx === 26 || trackIdx === 39;
  if (isStart) return true;
  if (STAR_TRACK_INDICES.has(trackIdx)) {
    if (state.gameMode === 'culling' && hasLaw(state, 'law-no-mercy')) {
      return false;
    }
    if (state.gameMode === 'board-chaos' && state.vanishedStars?.includes(trackIdx)) {
      return false;
    }
    return true;
  }
  return false;
}

function reversePosToCompatProgress(pos: number): number {
  if (pos >= 51) return Math.min(56, pos);
  if (pos >= 0) return pos;
  const norm = ((pos % 52) + 52) % 52;
  return norm <= 50 ? norm : 0;
}

function normalizeTrackProgress(seat: SeatIndex, targetTrackIdx: number): number {
  const start = SEAT_START_TRACK_INDEX[seat];
  return (targetTrackIdx - start + 52) % 52;
}

export function getOuterTrackIndex(seat: SeatIndex, progress: number): number | null {
  if (progress < 0 || progress > 50) return null;
  return (SEAT_START_TRACK_INDEX[seat] + progress) % 52;
}

export function getTokenOuterTrackIndex(
  seat: SeatIndex,
  token: Pick<TokenState, 'progress' | 'reversePos'>
): number | null {
  if (token.progress === -1 || token.progress >= 51) return null;
  if (token.reversePos !== undefined) {
    if (token.reversePos >= 51) return null;
    const norm = ((token.reversePos % 52) + 52) % 52;
    return (SEAT_START_TRACK_INDEX[seat] + norm) % 52;
  }
  return getOuterTrackIndex(seat, token.progress);
}

export function getTokenBoardCoord(
  seat: SeatIndex,
  tokenId: number,
  progress: number,
  reversePos?: number
): GridCoord {
  if (progress < 0 && reversePos === undefined) {
    return YARD_TOKEN_SLOTS[seat][tokenId];
  }
  if (progress >= 56 || (reversePos !== undefined && reversePos >= 56)) {
    return HOME_GOAL_COORDS[seat];
  }
  if (progress >= 51 && progress <= 55) {
    return HOME_STRETCH_COORDS[seat][progress - 51];
  }
  if (reversePos !== undefined && reversePos >= 51 && reversePos <= 55) {
    return HOME_STRETCH_COORDS[seat][reversePos - 51];
  }
  if (reversePos !== undefined) {
    const norm = ((reversePos % 52) + 52) % 52;
    const idx = (SEAT_START_TRACK_INDEX[seat] + norm) % 52;
    return OUTER_TRACK_COORDS[idx];
  }
  const idx = getOuterTrackIndex(seat, progress);
  if (idx === null) return YARD_TOKEN_SLOTS[seat][tokenId];
  return OUTER_TRACK_COORDS[idx];
}

export function getTokenCoord(seat: SeatIndex, token: TokenState): GridCoord {
  return getTokenBoardCoord(seat, token.id, token.progress, token.reversePos);
}

export function createInitialGameState(
  mode: 'offline' | 'online',
  theme: BoardThemeId,
  seeds: PlayerSeed[],
  gameMode: GameModeId = 'classic',
  options?: { allowOneOpenOnce?: boolean }
): GameState {
  const allowOneOpenOnce = gameMode === 'classic' && Boolean(options?.allowOneOpenOnce);
  const sorted = [...seeds].sort((a, b) => a.seat - b.seat);
  const players: GamePlayerState[] = sorted.map((s) => {
    const base: GamePlayerState = {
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
    };

    if (gameMode === 'classic') {
      base.usedOneOpen = false;
    }

    if (gameMode === 'tag-team-2v2') {
      base.teamId = getTeamId(s.seat);
    }
    if (gameMode === 'reverse-cursed') {
      base.nextRollSignFlip = false;
      base.tokens.forEach((t) => {
        t.frozenTurns = 0;
        t.hasShortcutBack = false;
      });
    }
    if (gameMode === 'culling') {
      const taskId = pickFreshTaskId([]);
      base.cullingTask = makeTaskState(taskId, []);
      base.turnsTaken = 0;
      base.droughtTurns = 0;
      base.survivorRounds = 0;
    }
    if (gameMode === 'revenge') {
      base.revengeCards = [];
      base.revengeCardCount = 0;
      base.turnsTaken = 0;
      base.tokens.forEach((t) => {
        t.revengeMarkFor = [];
        t.shieldRoundsLeft = 0;
      });
    }
    if (gameMode === 'board-chaos') {
      base.minesRemaining = 2;
      base.mineCandidates = [];
      base.turnsTaken = 0;
    }
    if (gameMode === 'liars-dice') {
      base.skipNextTurns = 0;
    }

    return base;
  });

  const turnOrder = players.map((p) => p.seat);
  const state: GameState = {
    mode,
    gameMode,
    theme,
    allowOneOpenOnce,
    players,
    turnOrder,
    currentTurnSeat: turnOrder[0],
    controlledSeat: turnOrder[0],
    phase: gameMode === 'gamble' ? 'WAIT_BET' : 'WAIT_ROLL',
    diceValue: null,
    rawDiceValue: null,
    lastRollFlipped: null,
    consecutiveSixes: 0,
    legalTokenIds: [],
    finishedOrder: [],
    winningTeam: null,
    turnSeq: 0,
    lastEventText:
      gameMode === 'gamble'
        ? `Place bets (1–6) on ${players[0].username}'s roll (6s)!`
        : `${players[0].username}'s turn to roll!`,
  };

  if (gameMode === 'reverse-cursed') {
    state.freezeTargets = [];
    state.freezeDeadline = null;
  }
  if (gameMode === 'culling') {
    state.roundNumber = 1;
    state.activeLaws = [];
    state.totalRulesEnacted = 0;
    state.pendingLawChoice = null;
    state.bonusRollsRemaining = 0;
    state.turnDeadline = null;
    state.lastLawBanner = null;
  }
  if (gameMode === 'gamble') {
    state.gambleBets = {};
    state.betDeadline = Date.now() + GAMBLE_BET_TIMEOUT_MS;
    state.pendingGambleBuffPlayerIds = [];
    state.gambleBuffDeadline = null;
    state.gambleResumePhase = null;
    state.gambleResumeSeat = null;
  }
  if (gameMode === 'revenge') {
    state.pendingSnatch = null;
    state.snatchReturnSeat = null;
    state.lastActionBanner = null;
  }
  if (gameMode === 'board-chaos') {
    state.roundNumber = 1;
    state.chaosMines = [];
    state.bountyTarget = null;
    state.lastBountyRound = 0;
    state.suddenDeath = false;
    state.vanishedStars = [];
    state.turnDeadline = Date.now() + CHAOS_TURN_TIMEOUT_MS;
    state.lastActionBanner = null;
  }
  if (gameMode === 'liars-dice') {
    state.hasSecretRoll = false;
    state.declareDeadline = null;
    state.pendingBluff = null;
    state.lastBluffOutcome = null;
  }

  return state;
}

/**
 * In 2v2 Tag-Team, check if a player has finished all 4 of their own tokens
 * and is therefore carrying their teammate's remaining tokens on their turns.
 */
export function isPlayerCarryingPartner(state: GameState, seat: SeatIndex): boolean {
  if (state.gameMode !== 'tag-team-2v2') return false;
  const p = state.players.find((pl) => pl.seat === seat);
  if (!p || !p.tokens.every((t) => t.progress === 56)) return false;
  const partnerSeat = ((seat + 2) % 4) as SeatIndex;
  const partner = state.players.find((pl) => pl.seat === partnerSeat);
  return Boolean(partner && partner.tokens.some((t) => t.progress < 56));
}

export function getControlledOwner(state: GameState, actorSeat: SeatIndex): GamePlayerState | undefined {
  const actor = state.players.find((pl) => pl.seat === actorSeat);
  if (!actor) return undefined;
  if (state.gameMode === 'tag-team-2v2' && actor.tokens.every((t) => t.progress === 56)) {
    const partnerSeat = ((actorSeat + 2) % 4) as SeatIndex;
    const partner = state.players.find((pl) => pl.seat === partnerSeat);
    if (partner && partner.tokens.some((t) => t.progress < 56)) {
      return partner;
    }
  }
  return actor;
}

export function getTeamHomeCount(state: GameState, teamId: TeamId): number {
  let count = 0;
  for (const p of state.players) {
    if (getTeamId(p.seat) === teamId) {
      count += p.tokens.filter((t) => t.progress === 56).length;
    }
  }
  return count;
}

export function getBlockadeTrackIndices(state: GameState): Array<{ trackIndex: number; teamId: TeamId; count: number }> {
  if (state.gameMode !== 'tag-team-2v2') return [];
  const counts = new Map<string, { trackIndex: number; teamId: TeamId; count: number }>();
  for (const p of state.players) {
    const teamId = getTeamId(p.seat);
    for (const t of p.tokens) {
      const idx = getTokenOuterTrackIndex(p.seat, t);
      if (idx === null) continue;
      const key = `${idx}-${teamId}`;
      const existing = counts.get(key);
      if (existing) existing.count += 1;
      else counts.set(key, { trackIndex: idx, teamId, count: 1 });
    }
  }
  return Array.from(counts.values()).filter((x) => x.count >= 2);
}

export function isTileEnemyBlockade(state: GameState, trackIdx: number, moverTeamId: TeamId): boolean {
  if (state.gameMode !== 'tag-team-2v2') return false;
  let enemyCount = 0;
  for (const p of state.players) {
    if (getTeamId(p.seat) === moverTeamId) continue;
    for (const t of p.tokens) {
      const idx = getTokenOuterTrackIndex(p.seat, t);
      if (idx === trackIdx) enemyCount += 1;
    }
  }
  return enemyCount >= 2;
}

interface SimulatedMove {
  toProgress: number;
  toReversePos?: number;
  nextHasShortcutBack?: boolean;
  hopProgresses: number[];
  hopSteps: HopStep[];
  isBackward: boolean;
  usedShortcut: boolean;
}

function simulateReverseMove(
  player: GamePlayerState,
  token: TokenState,
  dice: number
): SimulatedMove | null {
  if (token.progress === 56) return null;
  if ((token.frozenTurns ?? 0) > 0) return null;
  if (dice === 0) return null;

  if (token.progress === -1) {
    if (Math.abs(dice) !== 6) return null;
    return {
      toProgress: 0,
      toReversePos: 0,
      nextHasShortcutBack: false,
      hopProgresses: [0],
      hopSteps: [{ progress: 0, reversePos: 0 }],
      isBackward: false,
      usedShortcut: false,
    };
  }

  let pos = token.reversePos ?? token.progress;
  let shortcut = Boolean(token.hasShortcutBack);
  let usedShortcut = false;
  const hopProgresses: number[] = [];
  const hopSteps: HopStep[] = [];

  if (dice > 0) {
    for (let s = 0; s < dice; s++) {
      if (pos === -2 && shortcut && player.cutCount >= 1) {
        pos = 51;
        shortcut = false;
        usedShortcut = true;
      } else if (pos === 50) {
        pos = 51;
      } else if (pos >= 51) {
        pos += 1;
        if (pos > 56) return null; // Exact roll needed for home goal
      } else {
        pos += 1;
        if (pos >= 0) shortcut = false;
      }
      const compat = reversePosToCompatProgress(pos);
      hopProgresses.push(compat);
      hopSteps.push({ progress: compat, reversePos: pos });
    }
  } else {
    const absDice = Math.abs(dice);
    for (let s = 0; s < absDice; s++) {
      pos -= 1;
      if (pos <= -52) {
        pos += 52; // Safe modular wrap around the 52-tile outer track
      }
      if (pos <= -3) {
        shortcut = true;
      }
      const compat = reversePosToCompatProgress(pos);
      hopProgresses.push(compat);
      hopSteps.push({ progress: compat, reversePos: pos });
    }
  }

  return {
    toProgress: reversePosToCompatProgress(pos),
    toReversePos: pos,
    nextHasShortcutBack: shortcut,
    hopProgresses,
    hopSteps,
    isBackward: dice < 0,
    usedShortcut,
  };
}

function simulateCullingMove(
  state: GameState,
  token: TokenState,
  effectiveDice: number
): SimulatedMove | null {
  if (token.progress === 56) return null;
  const easyEntry = hasLaw(state, 'law-easy-entry');
  const doublePace = hasLaw(state, 'law-double-pace');
  const reversal = hasLaw(state, 'law-reversal');

  if (token.progress === -1) {
    if (effectiveDice === 6 || (easyEntry && effectiveDice === 1)) {
      return {
        toProgress: 0,
        toReversePos: undefined,
        hopProgresses: [0],
        hopSteps: [{ progress: 0 }],
        isBackward: false,
        usedShortcut: false,
      };
    }
    return null;
  }

  const steps = doublePace ? effectiveDice * 2 : effectiveDice;
  const goBackward = reversal && effectiveDice % 2 === 1;

  if (!goBackward) {
    // Handle tokens that previously wrapped negative via Law of Reversal
    if (token.reversePos !== undefined && token.reversePos < 0) {
      let pos = token.reversePos;
      const hopProgresses: number[] = [];
      const hopSteps: HopStep[] = [];
      for (let s = 0; s < steps; s++) {
        pos += 1;
        const compat = reversePosToCompatProgress(pos);
        hopProgresses.push(compat);
        hopSteps.push({ progress: compat, reversePos: pos < 0 ? pos : undefined });
      }
      return {
        toProgress: reversePosToCompatProgress(pos),
        toReversePos: pos < 0 ? pos : undefined,
        hopProgresses,
        hopSteps,
        isBackward: false,
        usedShortcut: false,
      };
    }

    if (token.progress + steps > 56) return null;
    const hopProgresses: number[] = [];
    const hopSteps: HopStep[] = [];
    for (let s = token.progress + 1; s <= token.progress + steps; s++) {
      hopProgresses.push(s);
      hopSteps.push({ progress: s });
    }
    return {
      toProgress: token.progress + steps,
      toReversePos: undefined,
      hopProgresses,
      hopSteps,
      isBackward: false,
      usedShortcut: false,
    };
  }

  // Backward movement (Law of Reversal on odd roll)
  let pos = token.reversePos ?? token.progress;
  const hopProgresses: number[] = [];
  const hopSteps: HopStep[] = [];
  for (let s = 0; s < steps; s++) {
    pos -= 1;
    if (pos <= -52) pos += 52;
    const compat = reversePosToCompatProgress(pos);
    hopProgresses.push(compat);
    hopSteps.push({ progress: compat, reversePos: pos < 0 ? pos : undefined });
  }
  return {
    toProgress: reversePosToCompatProgress(pos),
    toReversePos: pos < 0 ? pos : undefined,
    hopProgresses,
    hopSteps,
    isBackward: true,
    usedShortcut: false,
  };
}

function canMoveInTagTeam(state: GameState, owner: GamePlayerState, token: TokenState, dice: number): boolean {
  if (token.progress === 56) return false;
  const moverTeam = getTeamId(owner.seat);
  if (token.progress === -1) {
    if (dice !== 6) return false;
    const startIdx = SEAT_START_TRACK_INDEX[owner.seat];
    return !isTileEnemyBlockade(state, startIdx, moverTeam);
  }
  const dest = token.progress + dice;
  if (dest > 56) return false;
  // Check every intermediate and landing tile on the outer track for enemy Team Blockades
  for (let step = token.progress + 1; step <= Math.min(dest, 50); step++) {
    const idx = getOuterTrackIndex(owner.seat, step)!;
    if (isTileEnemyBlockade(state, idx, moverTeam)) {
      return false;
    }
  }
  return true;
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

export function getLegalTokenIdsForState(
  state: GameState,
  owner: GamePlayerState,
  dice: number
): number[] {
  if (state.gameMode === 'classic') {
    if (canUseOneOpenRescue(state, owner, dice)) {
      return owner.tokens.filter((t) => t.progress === -1).map((t) => t.id);
    }
    return getLegalTokenIds(owner, dice);
  }
  if (state.gameMode === 'tag-team-2v2') {
    return owner.tokens.filter((t) => canMoveInTagTeam(state, owner, t, dice)).map((t) => t.id);
  }
  if (state.gameMode === 'reverse-cursed') {
    return owner.tokens.filter((t) => simulateReverseMove(owner, t, dice) !== null).map((t) => t.id);
  }
  if (state.gameMode === 'culling') {
    return owner.tokens.filter((t) => simulateCullingMove(state, t, dice) !== null).map((t) => t.id);
  }
  return getLegalTokenIds(owner, dice);
}

export function getFreezeTargets(state: GameState, actorPlayerId: string): FreezeTarget[] {
  if (state.gameMode !== 'reverse-cursed') return [];
  const targets: FreezeTarget[] = [];
  for (const other of state.players) {
    if (other.id === actorPlayerId || other.finishedRank !== null) continue;
    for (const t of other.tokens) {
      const idx = getTokenOuterTrackIndex(other.seat, t);
      if (idx !== null) {
        targets.push({ playerId: other.id, seat: other.seat, tokenId: t.id });
      }
    }
  }
  return targets;
}

export function getNextActiveSeat(state: GameState, fromSeat: SeatIndex, consumeSkips = false): SeatIndex {
  const idx = state.turnOrder.indexOf(fromSeat);
  for (let offset = 1; offset <= state.turnOrder.length; offset++) {
    const candidateSeat = state.turnOrder[(idx + offset) % state.turnOrder.length];
    const p = state.players.find((pl) => pl.seat === candidateSeat);
    if (!p) continue;
    if (state.gameMode === 'tag-team-2v2') {
      // In 2v2 Tag-Team, everyone stays in rotation to carry their teammate until the team hits 8 home!
      const teamId = getTeamId(candidateSeat);
      if (getTeamHomeCount(state, teamId) < 8) {
        return candidateSeat;
      }
    } else if (p.finishedRank === null) {
      if (consumeSkips && state.gameMode === 'liars-dice' && (p.skipNextTurns ?? 0) > 0) {
        p.skipNextTurns = Math.max(0, (p.skipNextTurns ?? 0) - 1);
        continue;
      }
      return candidateSeat;
    }
  }
  // Safety fallback if every remaining player somehow had skipNextTurns > 0
  for (let offset = 1; offset <= state.turnOrder.length; offset++) {
    const candidateSeat = state.turnOrder[(idx + offset) % state.turnOrder.length];
    const p = state.players.find((pl) => pl.seat === candidateSeat);
    if (p && p.finishedRank === null) return candidateSeat;
  }
  return fromSeat;
}

export function getLeaderIds(state: GameState): Set<string> {
  let maxScore = -Infinity;
  const scores = new Map<string, number>();
  for (const p of state.players) {
    const score = p.tokens.reduce((sum, t) => sum + Math.max(0, t.progress), 0);
    scores.set(p.id, score);
    if (score > maxScore) maxScore = score;
  }
  const leaders = new Set<string>();
  for (const [id, score] of scores.entries()) {
    if (score === maxScore && maxScore > 0) leaders.add(id);
  }
  return leaders;
}

function maybeAdvanceCullingRound(state: GameState): LawBannerEvent | null {
  if (state.gameMode !== 'culling') return null;
  const active = state.players.filter((p) => p.finishedRank === null);
  if (active.length === 0) return null;
  const minTurns = Math.min(...active.map((p) => p.turnsTaken ?? 0));
  const currentRound = state.roundNumber ?? 1;
  if (minTurns >= currentRound) {
    const nextRound = currentRound + 1;
    state.roundNumber = nextRound;

    // Decrement Ceasefire duration
    if (state.activeLaws) {
      const expiredNames: string[] = [];
      state.activeLaws = state.activeLaws.filter((law) => {
        if (law.id === 'law-ceasefire' && law.roundsRemaining !== undefined) {
          law.roundsRemaining -= 1;
          if (law.roundsRemaining <= 0) {
            expiredNames.push(CULLING_LAW_MAP[law.id].name);
            return false;
          }
        }
        return true;
      });
      if (expiredNames.length > 0) {
        state.lastEventText = `${expiredNames.join(', ')} has expired!`;
      }
    }

    // Check Law of Shifting Colonies (every 4 rounds, swap the 2 farthest tokens on the outer track)
    if (hasLaw(state, 'law-shifting-colonies') && nextRound % 4 === 0) {
      const outer: Array<{ player: GamePlayerState; token: TokenState; trackIdx: number; score: number }> = [];
      for (const p of state.players) {
        for (const t of p.tokens) {
          const trackIdx = getTokenOuterTrackIndex(p.seat, t);
          if (trackIdx === null) continue;
          const score = t.reversePos !== undefined && t.reversePos < 0 ? 0 : t.progress;
          outer.push({ player: p, token: t, trackIdx, score });
        }
      }
      outer.sort((a, b) => b.score - a.score);
      if (outer.length >= 2) {
        const first = outer[0];
        const second = outer.find((x) => x.player.id !== first.player.id) ?? outer[1];
        const firstNewProg = normalizeTrackProgress(first.player.seat, second.trackIdx);
        const secondNewProg = normalizeTrackProgress(second.player.seat, first.trackIdx);
        first.token.progress = Math.min(50, firstNewProg);
        first.token.reversePos = firstNewProg === 51 ? -1 : undefined;
        second.token.progress = Math.min(50, secondNewProg);
        second.token.reversePos = secondNewProg === 51 ? -1 : undefined;
        const banner: LawBannerEvent = {
          id: `shift-${nextRound}-${Date.now()}`,
          kind: 'shift',
          title: 'SHIFTING COLONIES!',
          subtitle: `${first.player.username} & ${second.player.username} swapped farthest tokens!`,
          accentHex: '#F472B6',
        };
        state.lastLawBanner = banner;
        return banner;
      }
    }
  }
  return null;
}

function maybeApply19DayCurse(state: GameState, player: GamePlayerState): { info: { playerId: string; tokenId: number; steps: number }; banner: LawBannerEvent } | null {
  if (state.gameMode !== 'culling' || !hasLaw(state, 'law-19-day-curse')) return null;
  if ((player.droughtTurns ?? 0) < 3) return null;
  player.droughtTurns = 0;

  // Find farthest movable token on the board (0..55)
  const candidates = player.tokens
    .filter((t) => t.progress >= 0 && t.progress < 56)
    .sort((a, b) => b.progress - a.progress);
  if (candidates.length === 0) return null;

  const target = candidates[0];
  let pos = target.reversePos ?? target.progress;
  pos -= 5;
  if (pos <= -52) pos += 52;
  if (pos < 0) {
    target.reversePos = pos;
    target.progress = reversePosToCompatProgress(pos);
  } else {
    target.reversePos = undefined;
    target.progress = pos;
  }

  const banner: LawBannerEvent = {
    id: `curse-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kind: 'curse',
    title: '19-DAY CURSE!',
    subtitle: `${player.username}'s farthest token pushed back 5 tiles!`,
    accentHex: '#A855F7',
  };
  state.lastLawBanner = banner;
  return {
    info: { playerId: player.id, tokenId: target.id, steps: 5 },
    banner,
  };
}

function isPlayerCompletelyOffSafeTiles(state: GameState, player: GamePlayerState): boolean {
  let hasOuterToken = false;
  for (const t of player.tokens) {
    const idx = getTokenOuterTrackIndex(player.seat, t);
    if (idx === null) continue;
    hasOuterToken = true;
    if (isTileSafeInState(state, idx)) {
      return false;
    }
  }
  return hasOuterToken;
}

function triggerLawDecree(
  state: GameState,
  player: GamePlayerState,
  completedTaskId: CullingTaskId,
  resumePhase: 'WAIT_ROLL' | 'WAIT_MOVE',
  resumeSeat: SeatIndex,
  resumeBonusTurn?: boolean
): string {
  const title = CULLING_TASK_MAP[completedTaskId].title;
  dealNextTask(player, completedTaskId);
  const choices = pickRandomLawChoices(state, 3);
  state.pendingLawChoice = {
    playerId: player.id,
    seat: player.seat,
    choices,
    deadline: Date.now() + LAW_CHOICE_TIMEOUT_MS,
    stage: 'pick',
    resumePhase,
    resumeSeat,
    resumeBonusTurn,
  };
  state.phase = 'WAIT_LAW_CHOICE';
  state.turnDeadline = null;
  state.lastEventText = `${player.username} completed "${title}"! Rule Decree incoming!`;
  return title;
}

export function tickPlayerFrozenTurnsOnExit(player: GamePlayerState): void {
  for (const t of player.tokens) {
    if ((t.frozenTurns ?? 0) > 0) {
      t.frozenTurns = Math.max(0, (t.frozenTurns ?? 0) - 1);
    }
  }
}

export function beginTurnWaitPhase(state: GameState, nextSeat: SeatIndex): void {
  state.currentTurnSeat = nextSeat;
  state.controlledSeat = getControlledOwner(state, nextSeat)?.seat ?? nextSeat;
  if (state.gameMode === 'gamble') {
    state.phase = 'WAIT_BET';
    state.gambleBets = {};
    state.betDeadline = Date.now() + GAMBLE_BET_TIMEOUT_MS;
    state.turnDeadline = null;
  } else {
    state.phase = 'WAIT_ROLL';
    resetTurnDeadline(state);
  }
}

export function advanceChaosRoundIfNeeded(state: GameState): ActionBannerEvent | null {
  if (state.gameMode !== 'board-chaos') return null;
  const active = state.players.filter((p) => p.finishedRank === null);
  if (active.length === 0) return null;
  const minTurns = Math.min(...active.map((p) => p.turnsTaken ?? 0));
  const curRound = state.roundNumber ?? 1;
  if (minTurns < curRound) return null;

  const nextRound = curRound + 1;
  state.roundNumber = nextRound;
  let banner: ActionBannerEvent | null = null;

  // Sudden Death: vanish 1 safe star tile per round
  if (state.suddenDeath) {
    state.vanishedStars = state.vanishedStars ?? [];
    const remaining = Array.from(STAR_TRACK_INDICES).filter((idx) => !state.vanishedStars!.includes(idx));
    if (remaining.length > 0) {
      const removed = remaining[0];
      state.vanishedStars.push(removed);
      banner = {
        id: `star-vanish-${removed}-${Date.now()}`,
        kind: 'sudden-death',
        title: 'SAFE STAR SHATTERED!',
        subtitle: `Star tile vanished (${remaining.length - 1} safe stars left)!`,
        accentHex: '#F43F5E',
        shake: true,
      };
    }
  }

  // Every 5 full rounds: lock Bounty Crown onto leader's farthest main-track token
  if (nextRound % 5 === 0 && state.lastBountyRound !== nextRound) {
    state.lastBountyRound = nextRound;
    const leaders = getLeaderIds(state);
    let candidate: { player: GamePlayerState; token: TokenState; progress: number } | null = null;
    for (const p of state.players) {
      if (p.finishedRank !== null) continue;
      if (leaders.size > 0 && !leaders.has(p.id)) continue;
      for (const t of p.tokens) {
        if (getTokenOuterTrackIndex(p.seat, t) !== null) {
          if (!candidate || t.progress > candidate.progress) {
            candidate = { player: p, token: t, progress: t.progress };
          }
        }
      }
    }
    if (!candidate) {
      for (const p of state.players) {
        if (p.finishedRank !== null) continue;
        for (const t of p.tokens) {
          if (getTokenOuterTrackIndex(p.seat, t) !== null) {
            if (!candidate || t.progress > candidate.progress) {
              candidate = { player: p, token: t, progress: t.progress };
            }
          }
        }
      }
    }
    if (candidate) {
      state.bountyTarget = {
        playerId: candidate.player.id,
        seat: candidate.player.seat,
        tokenId: candidate.token.id,
      };
      banner = {
        id: `bounty-${nextRound}-${Date.now()}`,
        kind: 'bounty-claimed',
        title: 'BOUNTY CROWN PLACED!',
        subtitle: `${candidate.player.username}'s farthest token is marked! Cut it to warp to Home Lane!`,
        accentHex: '#FBBF24',
      };
    }
  }

  if (banner) state.lastActionBanner = banner;
  return banner;
}

function decrementRevengeShieldsOnOwnerTurn(player: GamePlayerState): void {
  for (const t of player.tokens) {
    if ((t.shieldRoundsLeft ?? 0) > 0) {
      t.shieldRoundsLeft = Math.max(0, (t.shieldRoundsLeft ?? 0) - 1);
    }
  }
}

export function applyRoll(
  state: GameState,
  playerId: string,
  forcedDice?: number
): RollResult {
  if (state.phase !== 'WAIT_ROLL') {
    throw new Error(`Cannot roll during phase ${state.phase}`);
  }
  const actor = state.players.find((p) => p.seat === state.currentTurnSeat);
  if (!actor || actor.id !== playerId) {
    throw new Error('Not this player turn');
  }

  const owner = getControlledOwner(state, actor.seat) ?? actor;
  state.controlledSeat = owner.seat;

  // Determine dice roll
  let rawDice: number;
  let dice: number;
  let runeFlipped: { from: number; to: number } | null = null;
  let overdriveApplied = false;

  const stuckInBaseBoost = hasNoActiveTokensOnBoard(owner);

  if (state.gameMode === 'reverse-cursed') {
    rawDice = forcedDice !== undefined ? forcedDice : rollReverseDie(stuckInBaseBoost);
    dice = rawDice;
    if (actor.nextRollSignFlip) {
      actor.nextRollSignFlip = false;
      dice = rawDice === 0 ? 0 : -rawDice;
      runeFlipped = { from: rawDice, to: dice };
    }
    state.lastRollFlipped = runeFlipped;
  } else {
    rawDice = forcedDice !== undefined ? forcedDice : rollStandardDie(stuckInBaseBoost);
    dice = rawDice;
    if (state.gameMode === 'culling' && hasLaw(state, 'law-overdrive') && rawDice === 1) {
      dice = 6;
      overdriveApplied = true;
    }
    state.lastRollFlipped = null;
  }

  state.rawDiceValue = rawDice;
  state.diceValue = dice;

  // Liar's Dice: true roll is private to the active roller; enter WAIT_DECLARE
  if (state.gameMode === 'liars-dice') {
    state.consecutiveSixes = 0;
    state.legalTokenIds = [];
    state.hasSecretRoll = true;
    state.phase = 'WAIT_DECLARE';
    state.declareDeadline = Date.now() + LIARS_DECLARE_TIMEOUT_MS;
    state.turnSeq += 1;
    state.lastEventText = `${actor.username} rolled secretly! Waiting for their claim...`;
    return {
      playerId,
      seat: actor.seat,
      dice,
      rawDice,
      consecutiveSixes: 0,
      forfeitedThreeSixes: false,
      legalTokenIds: [],
      validTokenIds: [],
      autoPassed: false,
      nextTurnSeat: actor.seat,
      isSecretRoll: true,
    };
  }

  // Gamble Mode: evaluate mandatory bets from all non-rolling unfinished players!
  let gambleWinners: string[] = [];
  let gambleLosers: string[] = [];
  if (state.gameMode === 'gamble' && state.gambleBets) {
    for (const p of state.players) {
      if (p.id === actor.id || p.finishedRank !== null) continue;
      const guess = state.gambleBets[p.id];
      if (guess === dice) gambleWinners.push(p.id);
      else gambleLosers.push(p.id);
    }
  }

  // Check consecutive 6s (or ±6 in Reverse Cursed)
  const isSixEquivalent = state.gameMode === 'reverse-cursed' ? Math.abs(dice) === 6 : dice === 6;
  const newConsecutiveSixes = isSixEquivalent ? state.consecutiveSixes + 1 : 0;

  // Culling Mode: Hat Trick task (roll two 6s while active)
  let completedTaskTitle: string | null = null;
  let hatTrickCompleted = false;
  if (state.gameMode === 'culling' && dice === 6 && actor.cullingTask?.id === 'hat-trick') {
    actor.cullingTask.progress += 1;
    if (actor.cullingTask.progress >= actor.cullingTask.target) {
      hatTrickCompleted = true;
    }
  }

  // Rule: Three consecutive 6s (±6s) forfeit the turn immediately
  if (newConsecutiveSixes >= 3) {
    const nextSeat = getNextActiveSeat(state, state.currentTurnSeat, true);
    const nextPlayer = state.players.find((p) => p.seat === nextSeat)!;
    state.consecutiveSixes = 0;
    state.legalTokenIds = [];
    if (state.gameMode === 'reverse-cursed') tickPlayerFrozenTurnsOnExit(actor);
    if (state.gameMode === 'revenge') decrementRevengeShieldsOnOwnerTurn(actor);

    let cursePushedBack: RollResult['cursePushedBack'] = null;
    let lawBanner: LawBannerEvent | null = null;
    if (state.gameMode === 'culling') {
      state.bonusRollsRemaining = 0;
      actor.turnsTaken = (actor.turnsTaken ?? 0) + 1;
      actor.droughtTurns = (actor.droughtTurns ?? 0) + 1;
      const curseRes = maybeApply19DayCurse(state, actor);
      if (curseRes) {
        cursePushedBack = curseRes.info;
        lawBanner = curseRes.banner;
      }
      const roundBanner = maybeAdvanceCullingRound(state);
      if (roundBanner && !lawBanner) lawBanner = roundBanner;
    }
    if (state.gameMode === 'board-chaos') {
      actor.turnsTaken = (actor.turnsTaken ?? 0) + 1;
      advanceChaosRoundIfNeeded(state);
    }

    if (state.gameMode === 'gamble' && gambleWinners.length > 0) {
      state.pendingGambleBuffPlayerIds = gambleWinners;
      state.gambleBuffDeadline = Date.now() + GAMBLE_BUFF_TIMEOUT_MS;
      state.gambleResumePhase = 'WAIT_BET';
      state.gambleResumeSeat = nextSeat;
      state.phase = 'WAIT_GAMBLE_BUFF';
      state.lastEventText = `${actor.username} rolled three 6s (forfeit)! Jackpot winner(s) pick a secret boost (6s)!`;
    } else {
      beginTurnWaitPhase(state, nextSeat);
      state.lastEventText = `${actor.username} rolled three ${state.gameMode === 'reverse-cursed' ? '±6s' : '6s'}! Turn forfeited — ${nextPlayer.username}'s turn.`;
    }
    state.turnSeq += 1;

    let triggeredLawChoice = false;
    if (hatTrickCompleted) {
      completedTaskTitle = triggerLawDecree(state, actor, 'hat-trick', 'WAIT_ROLL', nextSeat);
      triggeredLawChoice = true;
    }

    return {
      playerId,
      seat: actor.seat,
      dice,
      rawDice,
      runeFlipped,
      overdriveApplied,
      consecutiveSixes: newConsecutiveSixes,
      forfeitedThreeSixes: true,
      legalTokenIds: [],
      validTokenIds: [],
      autoPassed: true,
      nextTurnSeat: nextSeat,
      controlledPlayerId: owner.id,
      controlledSeat: owner.seat,
      triggeredLawChoice,
      completedTaskTitle,
      cursePushedBack,
      lawBanner,
      gambleWinners,
      gambleLosers,
    };
  }

  // Reverse Cursed Mode: Rolling 0 triggers Cursed Freeze prompt (6s)
  if (state.gameMode === 'reverse-cursed' && dice === 0) {
    const targets = getFreezeTargets(state, actor.id);
    state.consecutiveSixes = 0;
    state.legalTokenIds = [];

    if (targets.length === 0) {
      // Auto-skip cleanly if no opponent tokens are on the main track
      tickPlayerFrozenTurnsOnExit(actor);
      const nextSeat = getNextActiveSeat(state, state.currentTurnSeat);
      const nextPlayer = state.players.find((p) => p.seat === nextSeat)!;
      state.currentTurnSeat = nextSeat;
      state.controlledSeat = nextSeat;
      state.phase = 'WAIT_ROLL';
      state.freezeTargets = [];
      state.freezeDeadline = null;
      state.turnSeq += 1;
      state.lastEventText = `${actor.username} rolled 0 (no targets to freeze) — ${nextPlayer.username}'s turn.`;
      return {
        playerId,
        seat: actor.seat,
        dice: 0,
        rawDice,
        runeFlipped,
        consecutiveSixes: 0,
        forfeitedThreeSixes: false,
        legalTokenIds: [],
        validTokenIds: [],
        autoPassed: true,
        nextTurnSeat: nextSeat,
        freezeTargets: [],
        freezeAutoSkipped: true,
      };
    }

    state.freezeTargets = targets;
    state.freezeDeadline = Date.now() + FREEZE_TIMEOUT_MS;
    state.phase = 'WAIT_FREEZE';
    state.turnSeq += 1;
    state.lastEventText = `${actor.username} rolled 0! CURSED FREEZE — tap an enemy token (6s)!`;
    return {
      playerId,
      seat: actor.seat,
      dice: 0,
      rawDice,
      runeFlipped,
      consecutiveSixes: 0,
      forfeitedThreeSixes: false,
      legalTokenIds: [],
      validTokenIds: [],
      autoPassed: false,
      nextTurnSeat: actor.seat,
      freezeTargets: targets,
      freezeAutoSkipped: false,
    };
  }

  // Standard legal token calculation
  const legalTokenIds = getLegalTokenIdsForState(state, owner, dice);
  state.consecutiveSixes = newConsecutiveSixes;

  // Revenge Mode: check if ANY opponent holds a secret 'snatch' card -> open 3s interrupt window!
  if (state.gameMode === 'revenge') {
    const snatchHolders = state.players.filter(
      (p) =>
        p.id !== actor.id &&
        p.finishedRank === null &&
        (p.revengeCards ?? []).includes('snatch')
    );
    if (snatchHolders.length > 0) {
      state.legalTokenIds = legalTokenIds;
      state.pendingSnatch = {
        originalRollerId: actor.id,
        originalRollerSeat: actor.seat,
        dice,
        deadline: Date.now() + SNATCH_TIMEOUT_MS,
        eligiblePlayerIds: snatchHolders.map((p) => p.id),
        originalLegalTokenIds: legalTokenIds,
      };
      state.phase = 'WAIT_SNATCH';
      state.turnSeq += 1;
      state.lastEventText = `${actor.username} rolled ${dice}! (3s Snatch window...)`;
      return {
        playerId,
        seat: actor.seat,
        dice,
        rawDice,
        consecutiveSixes: newConsecutiveSixes,
        forfeitedThreeSixes: false,
        legalTokenIds,
        validTokenIds: legalTokenIds,
        autoPassed: false,
        nextTurnSeat: actor.seat,
        snatchOpened: true,
      };
    }
  }

  if (legalTokenIds.length === 0) {
    // Handle Culling bonus roll retention even if a bonus roll has no moves
    let stayOnActor = false;
    if (state.gameMode === 'culling' && (state.bonusRollsRemaining ?? 0) > 0) {
      state.bonusRollsRemaining = (state.bonusRollsRemaining ?? 0) - 1;
      stayOnActor = true;
    }

    const nextSeat = stayOnActor ? actor.seat : getNextActiveSeat(state, state.currentTurnSeat, true);
    const nextPlayer = state.players.find((p) => p.seat === nextSeat)!;
    if (!stayOnActor) {
      state.consecutiveSixes = 0;
      if (state.gameMode === 'reverse-cursed') tickPlayerFrozenTurnsOnExit(actor);
      if (state.gameMode === 'revenge') decrementRevengeShieldsOnOwnerTurn(actor);
    }

    let cursePushedBack: RollResult['cursePushedBack'] = null;
    let lawBanner: LawBannerEvent | null = null;
    if (state.gameMode === 'culling' && !stayOnActor) {
      actor.turnsTaken = (actor.turnsTaken ?? 0) + 1;
      actor.droughtTurns = (actor.droughtTurns ?? 0) + 1;
      const curseRes = maybeApply19DayCurse(state, actor);
      if (curseRes) {
        cursePushedBack = curseRes.info;
        lawBanner = curseRes.banner;
      }
      if (actor.cullingTask?.id === 'survivor') {
        if (isPlayerCompletelyOffSafeTiles(state, actor)) {
          actor.survivorRounds = (actor.survivorRounds ?? 0) + 1;
          actor.cullingTask.progress = actor.survivorRounds;
        } else {
          actor.survivorRounds = 0;
          actor.cullingTask.progress = 0;
        }
      }
      const roundBanner = maybeAdvanceCullingRound(state);
      if (roundBanner && !lawBanner) lawBanner = roundBanner;
    }
    if (state.gameMode === 'board-chaos' && !stayOnActor) {
      actor.turnsTaken = (actor.turnsTaken ?? 0) + 1;
      advanceChaosRoundIfNeeded(state);
    }

    state.legalTokenIds = [];

    if (state.gameMode === 'gamble' && gambleWinners.length > 0) {
      state.pendingGambleBuffPlayerIds = gambleWinners;
      state.gambleBuffDeadline = Date.now() + GAMBLE_BUFF_TIMEOUT_MS;
      state.gambleResumePhase = 'WAIT_BET';
      state.gambleResumeSeat = nextSeat;
      state.phase = 'WAIT_GAMBLE_BUFF';
      state.turnSeq += 1;
      state.lastEventText = `${actor.username} rolled ${dice} (no moves)! Jackpot winner(s) pick a secret boost (6s)!`;
      return {
        playerId,
        seat: actor.seat,
        dice,
        rawDice,
        consecutiveSixes: newConsecutiveSixes,
        forfeitedThreeSixes: false,
        legalTokenIds: [],
        validTokenIds: [],
        autoPassed: true,
        nextTurnSeat: nextSeat,
        gambleWinners,
        gambleLosers,
      };
    }

    beginTurnWaitPhase(state, nextSeat);
    state.turnSeq += 1;

    let triggeredLawChoice = false;
    if (hatTrickCompleted) {
      completedTaskTitle = triggerLawDecree(state, actor, 'hat-trick', 'WAIT_ROLL', nextSeat);
      triggeredLawChoice = true;
    } else if (
      state.gameMode === 'culling' &&
      actor.cullingTask?.id === 'survivor' &&
      actor.cullingTask.progress >= actor.cullingTask.target
    ) {
      completedTaskTitle = triggerLawDecree(state, actor, 'survivor', 'WAIT_ROLL', nextSeat);
      triggeredLawChoice = true;
    } else {
      const displayRoll = dice > 0 && state.gameMode === 'reverse-cursed' ? `+${dice}` : `${dice}`;
      state.lastEventText = stayOnActor
        ? `${actor.username} rolled ${displayRoll} (no moves) — extra Bloodshed roll remains!`
        : `${actor.username} rolled ${displayRoll} (no moves) — ${nextPlayer.username}'s turn.`;
    }

    return {
      playerId,
      seat: actor.seat,
      dice,
      rawDice,
      runeFlipped,
      overdriveApplied,
      consecutiveSixes: newConsecutiveSixes,
      forfeitedThreeSixes: false,
      legalTokenIds: [],
      validTokenIds: [],
      autoPassed: true,
      nextTurnSeat: nextSeat,
      controlledPlayerId: owner.id,
      controlledSeat: owner.seat,
      triggeredLawChoice,
      completedTaskTitle,
      cursePushedBack,
      lawBanner,
      gambleWinners,
      gambleLosers,
    };
  }

  state.legalTokenIds = legalTokenIds;

  // Gamble Mode: if someone won Jackpot on this roll, let them pick their boosted number (6s) before the move!
  if (state.gameMode === 'gamble' && gambleWinners.length > 0) {
    state.pendingGambleBuffPlayerIds = gambleWinners;
    state.gambleBuffDeadline = Date.now() + GAMBLE_BUFF_TIMEOUT_MS;
    state.gambleResumePhase = 'WAIT_MOVE';
    state.gambleResumeSeat = actor.seat;
    state.phase = 'WAIT_GAMBLE_BUFF';
    state.turnSeq += 1;
    state.lastEventText = `JACKPOT! ${actor.username} rolled ${dice} — winner(s) pick a secret boost (6s)!`;
    return {
      playerId,
      seat: actor.seat,
      dice,
      rawDice,
      consecutiveSixes: newConsecutiveSixes,
      forfeitedThreeSixes: false,
      legalTokenIds,
      validTokenIds: legalTokenIds,
      autoPassed: false,
      nextTurnSeat: actor.seat,
      gambleWinners,
      gambleLosers,
    };
  }

  state.phase = 'WAIT_MOVE';
  state.turnSeq += 1;
  resetTurnDeadline(state);

  let triggeredLawChoice = false;
  if (hatTrickCompleted) {
    completedTaskTitle = triggerLawDecree(state, actor, 'hat-trick', 'WAIT_MOVE', actor.seat);
    triggeredLawChoice = true;
  } else {
    const label = dice > 0 && state.gameMode === 'reverse-cursed' ? `+${dice}` : `${dice}`;
    const carryingSuffix =
      owner.id !== actor.id ? ` (carrying ${owner.username})` : '';
    const flipSuffix = runeFlipped ? ` (Rune flipped ${runeFlipped.from > 0 ? `+${runeFlipped.from}` : runeFlipped.from}→${label}!)` : '';
    const odSuffix = overdriveApplied ? ' (Overdrive 1→6!)' : '';
    state.lastEventText = `${actor.username} rolled ${label}!${flipSuffix}${odSuffix}${carryingSuffix}`;
  }

  return {
    playerId,
    seat: actor.seat,
    dice,
    rawDice,
    runeFlipped,
    overdriveApplied,
    consecutiveSixes: newConsecutiveSixes,
    forfeitedThreeSixes: false,
    legalTokenIds,
    validTokenIds: legalTokenIds,
    autoPassed: false,
    nextTurnSeat: state.currentTurnSeat,
    controlledPlayerId: owner.id,
    controlledSeat: owner.seat,
    triggeredLawChoice,
    completedTaskTitle,
    gambleWinners,
    gambleLosers,
  };
}

export function applyFreezeTarget(
  state: GameState,
  actorPlayerId: string,
  targetPlayerId: string,
  targetTokenId: number
): FreezeResult {
  if (state.gameMode !== 'reverse-cursed' || state.phase !== 'WAIT_FREEZE') {
    throw new Error('Not in freeze selection phase');
  }
  const actor = state.players.find((p) => p.seat === state.currentTurnSeat);
  if (!actor || actor.id !== actorPlayerId) {
    throw new Error('Not this player turn');
  }
  const targetPlayer = state.players.find((p) => p.id === targetPlayerId);
  if (!targetPlayer || targetPlayer.id === actor.id) {
    throw new Error('Invalid freeze target player');
  }
  const targetToken = targetPlayer.tokens.find((t) => t.id === targetTokenId);
  if (!targetToken || getTokenOuterTrackIndex(targetPlayer.seat, targetToken) === null) {
    throw new Error('Target token is not on the main track');
  }

  targetToken.frozenTurns = 1;
  tickPlayerFrozenTurnsOnExit(actor);
  const nextSeat = getNextActiveSeat(state, actor.seat);
  const nextPlayer = state.players.find((p) => p.seat === nextSeat)!;
  state.currentTurnSeat = nextSeat;
  state.controlledSeat = nextSeat;
  state.phase = 'WAIT_ROLL';
  state.diceValue = null;
  state.freezeTargets = [];
  state.freezeDeadline = null;
  state.turnSeq += 1;
  state.lastEventText = `${actor.username} froze ${targetPlayer.username}'s token in cursed chains! — ${nextPlayer.username}'s turn.`;

  return {
    actorPlayerId,
    targetPlayerId,
    targetSeat: targetPlayer.seat,
    targetTokenId,
    skipped: false,
    nextTurnSeat: nextSeat,
  };
}

export function skipFreezeTurn(state: GameState, actorPlayerId: string): FreezeResult {
  if (state.gameMode !== 'reverse-cursed' || state.phase !== 'WAIT_FREEZE') {
    throw new Error('Not in freeze selection phase');
  }
  const actor = state.players.find((p) => p.seat === state.currentTurnSeat);
  if (!actor || actor.id !== actorPlayerId) {
    throw new Error('Not this player turn');
  }
  tickPlayerFrozenTurnsOnExit(actor);
  const nextSeat = getNextActiveSeat(state, actor.seat);
  const nextPlayer = state.players.find((p) => p.seat === nextSeat)!;
  state.currentTurnSeat = nextSeat;
  state.controlledSeat = nextSeat;
  state.phase = 'WAIT_ROLL';
  state.diceValue = null;
  state.freezeTargets = [];
  state.freezeDeadline = null;
  state.turnSeq += 1;
  state.lastEventText = `${actor.username} skipped Cursed Freeze — ${nextPlayer.username}'s turn.`;

  return {
    actorPlayerId,
    targetPlayerId: null,
    targetSeat: null,
    targetTokenId: null,
    skipped: true,
    nextTurnSeat: nextSeat,
  };
}

export function applyMove(state: GameState, playerId: string, tokenId: number): MoveResult {
  if (state.phase !== 'WAIT_MOVE' || state.diceValue === null) {
    throw new Error('Not waiting for a move');
  }
  const actor = state.players.find((p) => p.seat === state.currentTurnSeat);
  if (!actor || actor.id !== playerId) {
    throw new Error('Not this player turn');
  }
  if (!state.legalTokenIds.includes(tokenId)) {
    throw new Error('Illegal token selected');
  }

  const owner = getControlledOwner(state, actor.seat) ?? actor;
  const dice = state.diceValue;
  const token = owner.tokens.find((t) => t.id === tokenId)!;
  const fromProgress = token.progress;

  let toProgress = fromProgress;
  let hopProgresses: number[] = [];
  let hopSteps: HopStep[] | undefined;
  let isBackward = false;
  let usedShortcut = false;
  let usedOneOpenRescue = false;

  if (state.gameMode === 'reverse-cursed') {
    const sim = simulateReverseMove(owner, token, dice);
    if (!sim) throw new Error('Illegal reverse cursed move');
    toProgress = sim.toProgress;
    hopProgresses = sim.hopProgresses;
    hopSteps = sim.hopSteps;
    isBackward = sim.isBackward;
    usedShortcut = sim.usedShortcut;
    token.progress = sim.toProgress;
    token.reversePos = sim.toReversePos;
    token.hasShortcutBack = sim.nextHasShortcutBack;
  } else if (state.gameMode === 'culling') {
    const sim = simulateCullingMove(state, token, dice);
    if (!sim) throw new Error('Illegal culling move');
    toProgress = sim.toProgress;
    hopProgresses = sim.hopProgresses;
    hopSteps = sim.hopSteps;
    isBackward = sim.isBackward;
    token.progress = sim.toProgress;
    token.reversePos = sim.toReversePos;
  } else {
    if (fromProgress === -1) {
      if (canUseOneOpenRescue(state, owner, dice)) {
        owner.usedOneOpen = true;
        usedOneOpenRescue = true;
      }
      toProgress = 0;
      hopProgresses = [0];
    } else {
      toProgress = fromProgress + dice;
      for (let step = fromProgress + 1; step <= toProgress; step++) {
        hopProgresses.push(step);
      }
    }
    token.progress = toProgress;
  }

  // Snapshot leaders before capture (for Culling Mode Law of Underdog)
  const leadersBeforeCapture = state.gameMode === 'culling' ? getLeaderIds(state) : new Set<string>();

  // Board Chaos: track non-safe outer track tiles stood on or passed over for mine placement
  if (state.gameMode === 'board-chaos') {
    const existingOwnMineTiles = new Set(
      (state.chaosMines ?? []).filter((m) => m.ownerPlayerId === actor.id).map((m) => m.trackIndex)
    );
    const passed = new Set<number>();
    for (const stepProg of [fromProgress, ...hopProgresses]) {
      if (stepProg >= 0 && stepProg <= 50) {
        const idx = getOuterTrackIndex(owner.seat, stepProg);
        if (idx !== null && !isTileSafeInState(state, idx) && !existingOwnMineTiles.has(idx)) {
          passed.add(idx);
        }
      }
    }
    for (const t of owner.tokens) {
      const idx = getTokenOuterTrackIndex(owner.seat, t);
      if (idx !== null && !isTileSafeInState(state, idx) && !existingOwnMineTiles.has(idx)) {
        passed.add(idx);
      }
    }
    actor.mineCandidates = Array.from(passed);
  }

  // Check captures / mines on outer track
  const captured: CapturedTokenInfo[] = [];
  let landedSafe = false;
  let landedStar = false;
  let landedRune = false;
  let sweetRevenge = false;
  let bountyClaimed = false;
  let mineExplosion: MoveResult['mineExplosion'] = null;
  let actionBanner: ActionBannerEvent | null = null;
  let suddenDeathTriggered = false;
  const destTrackIdx = getTokenOuterTrackIndex(owner.seat, token);

  // Board Chaos: Invisible Mine detonation when stepping onto an opponent's hidden mine!
  if (state.gameMode === 'board-chaos' && destTrackIdx !== null && state.chaosMines) {
    const mineIdx = state.chaosMines.findIndex(
      (m) => m.trackIndex === destTrackIdx && m.ownerPlayerId !== actor.id
    );
    if (mineIdx !== -1) {
      const mine = state.chaosMines[mineIdx];
      state.chaosMines.splice(mineIdx, 1);
      const sentToBase = token.progress <= 5;
      if (sentToBase) {
        token.progress = -1;
        token.reversePos = undefined;
        toProgress = -1;
      } else {
        token.progress = token.progress - 6;
        toProgress = token.progress;
      }
      mineExplosion = {
        mineOwnerPlayerId: mine.ownerPlayerId,
        trackIndex: destTrackIdx,
        victimPlayerId: actor.id,
        victimTokenId: token.id,
        sentToBase,
      };
      const setterName = state.players.find((p) => p.id === mine.ownerPlayerId)?.username ?? 'Trap Setter';
      actionBanner = {
        id: `mine-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind: 'mine-boom',
        title: 'MINE EXPLODED!',
        subtitle: sentToBase
          ? `${actor.username} hit ${setterName}'s mine — blasted back to BASE!`
          : `${actor.username} hit ${setterName}'s mine — blasted back 6 tiles!`,
        accentHex: '#F43F5E',
        shake: true,
      };
      state.lastActionBanner = actionBanner;
    }
  }

  if (destTrackIdx !== null && !mineExplosion) {
    landedStar = STAR_TRACK_INDICES.has(destTrackIdx);
    landedSafe = isTileSafeInState(state, destTrackIdx);

    // Reverse Cursed: 4 symmetrical Cursed Rune tiles
    if (state.gameMode === 'reverse-cursed' && CURSED_RUNE_TRACK_INDICES.has(destTrackIdx)) {
      actor.nextRollSignFlip = true;
      landedRune = true;
    }

    const ceasefireActive = state.gameMode === 'culling' && hasLaw(state, 'law-ceasefire');

    if (!landedSafe && !ceasefireActive) {
      const moverTeamId = state.gameMode === 'tag-team-2v2' ? getTeamId(owner.seat) : null;
      const isEnemyBlockade =
        moverTeamId !== null && isTileEnemyBlockade(state, destTrackIdx, moverTeamId);

      if (!isEnemyBlockade) {
        for (const other of state.players) {
          if (other.id === owner.id) continue;
          if (moverTeamId !== null && getTeamId(other.seat) === moverTeamId) continue;

          for (const ot of other.tokens) {
            // Revenge Mode: Shielded tokens are uncuttable for 2 full rounds!
            if (state.gameMode === 'revenge' && (ot.shieldRoundsLeft ?? 0) > 0) continue;

            const oIdx = getTokenOuterTrackIndex(other.seat, ot);
            if (oIdx === destTrackIdx) {
              // Revenge Mode: check if this exact killer token had a Nemesis Mark for actor!
              if (state.gameMode === 'revenge' && ot.revengeMarkFor?.includes(actor.id)) {
                sweetRevenge = true;
                actionBanner = {
                  id: `revenge-${Date.now()}`,
                  kind: 'sweet-revenge',
                  title: 'SWEET REVENGE!',
                  subtitle: `${actor.username} avenged their cut! Bonus roll + free base exit!`,
                  accentHex: '#FF2A55',
                  shake: true,
                };
                state.lastActionBanner = actionBanner;
              }

              // Board Chaos: check Bounty Crown capture!
              if (
                state.gameMode === 'board-chaos' &&
                state.bountyTarget &&
                state.bountyTarget.playerId === other.id &&
                state.bountyTarget.tokenId === ot.id
              ) {
                bountyClaimed = true;
                state.bountyTarget = null;
                // Teleport 1 of actor's tokens straight to home-lane entrance (51, safe!)
                const teleportCandidate =
                  actor.tokens.find((t) => t.id !== token.id && t.progress >= 0 && t.progress < 51) ??
                  actor.tokens.find((t) => t.progress === -1) ??
                  token;
                teleportCandidate.progress = 51;
                teleportCandidate.reversePos = undefined;
                if (teleportCandidate.id === token.id) {
                  toProgress = 51;
                }
                actionBanner = {
                  id: `bounty-hit-${Date.now()}`,
                  kind: 'bounty-claimed',
                  title: 'BOUNTY CLAIMED!',
                  subtitle: `${actor.username} teleported a token straight to the Home Lane!`,
                  accentHex: '#FBBF24',
                  shake: true,
                };
                state.lastActionBanner = actionBanner;
              }

              captured.push({
                victimPlayerId: other.id,
                victimSeat: other.seat,
                victimTokenId: ot.id,
                fromProgress: ot.progress,
                trackIndex: destTrackIdx,
              });
              ot.progress = -1;
              ot.reversePos = undefined;
              ot.hasShortcutBack = false;
              ot.frozenTurns = 0;
              ot.revengeMarkFor = [];
              ot.shieldRoundsLeft = 0;

              // Revenge Mode: victim locks Nemesis Mark onto killer token & secretly draws 1 card (max 2)
              if (state.gameMode === 'revenge') {
                const marks = new Set(token.revengeMarkFor ?? []);
                marks.add(other.id);
                token.revengeMarkFor = Array.from(marks);
                other.revengeCards = other.revengeCards ?? [];
                if (other.revengeCards.length < 2) {
                  other.revengeCards.push(drawRandomRevengeCard());
                }
                other.revengeCardCount = other.revengeCards.length;
              }

              // Culling Mode: getting cut resets victim's Survivor progress
              if (state.gameMode === 'culling') {
                other.survivorRounds = 0;
                if (other.cullingTask?.id === 'survivor') {
                  other.cullingTask.progress = 0;
                }
              }
            }
          }
        }
      }
    }
  } else if (toProgress >= 51) {
    landedSafe = true;
    if (state.gameMode === 'revenge') {
      token.revengeMarkFor = [];
    }
  }

  if (captured.length > 0) {
    actor.cutCount += captured.length;
  }

  // Revenge Mode: Sweet Revenge deploys 1 token free out of base!
  if (state.gameMode === 'revenge' && sweetRevenge) {
    const yardTok = actor.tokens.find((t) => t.progress === -1);
    if (yardTok) {
      yardTok.progress = 0;
      yardTok.reversePos = undefined;
    }
  }

  // Culling Mode: Law of Underdog (cutting 1st place deploys 1 base token free)
  let underdogDeployedTokenId: number | null = null;
  if (
    state.gameMode === 'culling' &&
    captured.length > 0 &&
    hasLaw(state, 'law-underdog') &&
    captured.some((c) => leadersBeforeCapture.has(c.victimPlayerId))
  ) {
    const yardToken = actor.tokens.find((t) => t.progress === -1);
    if (yardToken) {
      yardToken.progress = 0;
      yardToken.reversePos = undefined;
      underdogDeployedTokenId = yardToken.id;
    }
  }

  const reachedHome = toProgress === 56;
  const isReverseCut = captured.length > 0 && isBackward && state.gameMode === 'reverse-cursed';

  // Board Chaos: activate Sudden Death the instant ANY player puts 2 tokens into home!
  if (
    state.gameMode === 'board-chaos' &&
    !state.suddenDeath &&
    owner.tokens.filter((t) => t.progress === 56).length >= 2
  ) {
    state.suddenDeath = true;
    suddenDeathTriggered = true;
    actionBanner = {
      id: `sudden-death-${Date.now()}`,
      kind: 'sudden-death',
      title: 'SUDDEN DEATH!',
      subtitle: `${owner.username} hit 2 home! 7s turn timer & stars vanish each round!`,
      accentHex: '#EF4444',
      shake: true,
    };
    state.lastActionBanner = actionBanner;
  }

  // Check finish / game over
  let finishedRankAwarded: number | null = null;
  let gameOver = false;
  let winningTeam: TeamId | null = null;

  if (state.gameMode === 'tag-team-2v2') {
    if (owner.finishedRank === null && owner.tokens.every((t) => t.progress === 56)) {
      state.finishedOrder.push(owner.id);
      owner.finishedRank = state.finishedOrder.length;
      finishedRankAwarded = owner.finishedRank;
    }
    const team0Home = getTeamHomeCount(state, 0);
    const team1Home = getTeamHomeCount(state, 1);
    if (team0Home >= 8 || team1Home >= 8) {
      winningTeam = team0Home >= 8 ? 0 : 1;
      state.winningTeam = winningTeam;
      const winners = state.players.filter((p) => getTeamId(p.seat) === winningTeam);
      const losers = state.players.filter((p) => getTeamId(p.seat) !== winningTeam);
      state.finishedOrder = [...winners.map((p) => p.id), ...losers.map((p) => p.id)];
      winners.forEach((p) => { p.finishedRank = 1; });
      losers.forEach((p) => { p.finishedRank = 2; });
      gameOver = true;
    }
  } else {
    if (owner.tokens.every((t) => t.progress === 56)) {
      state.finishedOrder.push(owner.id);
      owner.finishedRank = state.finishedOrder.length;
      finishedRankAwarded = owner.finishedRank;
    }

    const unfinishedPlayers = state.players.filter((p) => p.finishedRank === null);
    if (unfinishedPlayers.length <= 1) {
      if (unfinishedPlayers.length === 1) {
        const last = unfinishedPlayers[0];
        state.finishedOrder.push(last.id);
        last.finishedRank = state.finishedOrder.length;
      }
      gameOver = true;
    }
  }

  // Evaluate Culling Mode Tasks (on move!)
  let completedTaskId: CullingTaskId | null = null;
  if (state.gameMode === 'culling' && !gameOver && actor.cullingTask) {
    const task = actor.cullingTask;
    if (captured.length > 0 || landedStar) {
      actor.droughtTurns = 0;
    }
    if (task.id === 'first-blood' && captured.length > 0) {
      task.progress = 1;
      completedTaskId = 'first-blood';
    } else if (task.id === 'double-deploy') {
      const outCount = actor.tokens.filter((t) => t.progress >= 0).length;
      task.progress = Math.min(task.target, outCount);
      if (outCount >= 2) completedTaskId = 'double-deploy';
    } else if (task.id === 'star-chaser' && landedStar) {
      task.progress += 1;
      if (task.progress >= task.target) completedTaskId = 'star-chaser';
    } else if (task.id === 'predator' && destTrackIdx !== null) {
      let stalking = false;
      for (const other of state.players) {
        if (other.id === actor.id || other.finishedRank !== null) continue;
        for (const ot of other.tokens) {
          const oIdx = getTokenOuterTrackIndex(other.seat, ot);
          if (oIdx === null) continue;
          const distAhead = (oIdx - destTrackIdx + 52) % 52;
          if (distAhead >= 1 && distAhead <= 3) {
            stalking = true;
            break;
          }
        }
        if (stalking) break;
      }
      if (stalking) {
        task.progress = 1;
        completedTaskId = 'predator';
      }
    } else if (task.id === 'breach' && fromProgress <= 50 && toProgress >= 51) {
      task.progress = 1;
      completedTaskId = 'breach';
    }
  }

  // Bonus turn calculation
  const isSixBonus = state.gameMode === 'reverse-cursed' ? Math.abs(dice) === 6 : dice === 6;
  const actorStillActive =
    state.gameMode === 'tag-team-2v2'
      ? !gameOver
      : actor.finishedRank === null;

  let bonusRollsAwarded = 0;
  let bonusTurn = false;
  if (!gameOver && actorStillActive) {
    if (state.gameMode === 'culling' && captured.length > 0 && hasLaw(state, 'law-bloodshed') && !hasLaw(state, 'law-ceasefire')) {
      bonusTurn = true;
      bonusRollsAwarded = 2;
      state.bonusRollsRemaining = (state.bonusRollsRemaining ?? 0) + 1; // 1 immediate + 1 extra stored
    } else if (isSixBonus || captured.length > 0 || reachedHome) {
      bonusTurn = true;
      bonusRollsAwarded = 1;
    } else if (state.gameMode === 'culling' && (state.bonusRollsRemaining ?? 0) > 0) {
      state.bonusRollsRemaining = (state.bonusRollsRemaining ?? 0) - 1;
      bonusTurn = true;
      bonusRollsAwarded = 1;
    }
  }

  // End-of-turn bookkeeping when control moves away from actor
  let lawBanner: LawBannerEvent | null = null;
  if (!gameOver && !bonusTurn) {
    if (state.gameMode === 'reverse-cursed') {
      tickPlayerFrozenTurnsOnExit(actor);
    }
    if (state.gameMode === 'revenge') {
      decrementRevengeShieldsOnOwnerTurn(actor);
    }
    if (state.gameMode === 'board-chaos') {
      actor.turnsTaken = (actor.turnsTaken ?? 0) + 1;
      const chaosBanner = advanceChaosRoundIfNeeded(state);
      if (chaosBanner && !actionBanner) actionBanner = chaosBanner;
    }
    if (state.gameMode === 'culling') {
      actor.turnsTaken = (actor.turnsTaken ?? 0) + 1;
      if (captured.length === 0 && !landedStar) {
        actor.droughtTurns = (actor.droughtTurns ?? 0) + 1;
        const curseRes = maybeApply19DayCurse(state, actor);
        if (curseRes) lawBanner = curseRes.banner;
      }
      if (actor.cullingTask?.id === 'survivor') {
        if (isPlayerCompletelyOffSafeTiles(state, actor)) {
          actor.survivorRounds = (actor.survivorRounds ?? 0) + 1;
          actor.cullingTask.progress = actor.survivorRounds;
          if (actor.survivorRounds >= actor.cullingTask.target && !completedTaskId) {
            completedTaskId = 'survivor';
          }
        } else {
          actor.survivorRounds = 0;
          actor.cullingTask.progress = 0;
        }
      }
      const roundBanner = maybeAdvanceCullingRound(state);
      if (roundBanner && !lawBanner) lawBanner = roundBanner;
    }
  }

  // Handle Snatch return seat override cleanly in Revenge Mode
  const snatchReturn = state.gameMode === 'revenge' ? state.snatchReturnSeat : null;
  state.snatchReturnSeat = null;

  const nextSeat = gameOver
    ? state.currentTurnSeat
    : bonusTurn
      ? actor.seat
      : snatchReturn !== null && snatchReturn !== undefined
        ? snatchReturn
        : getNextActiveSeat(state, actor.seat, true);

  state.currentTurnSeat = nextSeat;
  state.controlledSeat = getControlledOwner(state, nextSeat)?.seat ?? nextSeat;
  state.diceValue = null;
  state.legalTokenIds = [];
  if (!bonusTurn) {
    state.consecutiveSixes = 0;
  } else if ((captured.length > 0 || reachedHome) && !isSixBonus) {
    state.consecutiveSixes = 0;
  }
  state.turnSeq += 1;

  if (gameOver) {
    state.phase = 'GAME_OVER';
    state.turnDeadline = null;
  } else {
    beginTurnWaitPhase(state, nextSeat);
  }

  let completedTaskTitle: string | null = null;
  let triggeredLawChoice = false;
  if (completedTaskId && !gameOver) {
    completedTaskTitle = triggerLawDecree(state, actor, completedTaskId, 'WAIT_ROLL', nextSeat, bonusTurn);
    triggeredLawChoice = true;
  }

  const nextPlayer = state.players.find((p) => p.seat === nextSeat);
  if (gameOver) {
    if (state.gameMode === 'tag-team-2v2' && winningTeam !== null) {
      state.lastEventText = `Team ${winningTeam === 0 ? 'A' : 'B'} wins 2v2 Tag-Team!`;
    } else {
      const winner = state.players.find((p) => p.id === state.finishedOrder[0]);
      state.lastEventText = `${winner?.username ?? 'Winner'} wins Ludo Queen!`;
    }
  } else if (triggeredLawChoice) {
    // message already set by triggerLawDecree
  } else if (captured.length > 0) {
    const label = isReverseCut ? 'CURSED KATA!' : 'cut';
    const extraTxt = bonusRollsAwarded === 2 ? ' +2 Bloodshed rolls!' : ' Bonus roll!';
    state.lastEventText = `${actor.username} ${label} (${captured.length})${underdogDeployedTokenId !== null ? ' + Underdog free deploy!' : ''}!${extraTxt}`;
  } else if (usedShortcut) {
    state.lastEventText = `${actor.username} paid the Cursed Toll & took the shortcut!`;
  } else if (landedRune) {
    state.lastEventText = `${actor.username} hit a Cursed Rune! Next roll flips sign!`;
  } else if (reachedHome) {
    state.lastEventText = finishedRankAwarded
      ? `${owner.username} finished #${finishedRankAwarded}!`
      : `${owner.username} reached Home! Bonus roll!`;
  } else if (usedOneOpenRescue) {
    state.lastEventText = `${owner.username} used their 1-Open Rescue!`;
  } else if (bonusTurn) {
    state.lastEventText = `${actor.username} earned a bonus roll!`;
  } else {
    state.lastEventText = `${nextPlayer?.username ?? 'Next player'}'s turn.`;
  }

  return {
    playerId,
    tokenOwnerPlayerId: owner.id,
    tokenOwnerSeat: owner.seat,
    tokenId,
    dice,
    fromProgress,
    toProgress,
    hopProgresses,
    hopSteps,
    isBackward,
    isReverseCut,
    captured,
    reachedHome,
    landedSafe,
    landedRune,
    usedShortcut,
    bonusTurn,
    bonusRollsAwarded,
    attackerColor: actor.color,
    nextTurnSeat: nextSeat,
    finishedRankAwarded,
    gameOver,
    winningTeam,
    underdogDeployedTokenId,
    lawBanner,
    actionBanner,
    completedTaskTitle,
    triggeredLawChoice,
    sweetRevenge,
    mineExplosion,
    bountyClaimed,
    suddenDeathTriggered,
    usedOneOpenRescue,
  };
}

export function applyLawChoice(
  state: GameState,
  playerId: string,
  lawId: LawId,
  secondaryLawId?: LawId
): LawChoiceResult {
  if (state.gameMode !== 'culling' || state.phase !== 'WAIT_LAW_CHOICE' || !state.pendingLawChoice) {
    throw new Error('No pending law decree');
  }
  const pending = state.pendingLawChoice;
  if (pending.playerId !== playerId) {
    throw new Error('Not the decreeing player');
  }
  const actor = state.players.find((p) => p.id === playerId)!;
  state.activeLaws = state.activeLaws ?? [];

  // Stage 1: Picking from the 3 choices
  if (pending.stage === 'pick') {
    if (!pending.choices.includes(lawId)) {
      throw new Error('Law not among choices');
    }

    if (lawId === 'law-of-repeal') {
      if (state.activeLaws.length === 0) {
        return finishLawChoice(state, pending, playerId, 'repealed', lawId, undefined, undefined);
      }
      if (state.activeLaws.length === 1 || (secondaryLawId && state.activeLaws.some((l) => l.id === secondaryLawId))) {
        const removeId = secondaryLawId ?? state.activeLaws[0].id;
        state.activeLaws = state.activeLaws.filter((l) => l.id !== removeId);
        const removedDef = CULLING_LAW_MAP[removeId];
        const banner: LawBannerEvent = {
          id: `repeal-${Date.now()}`,
          kind: 'repealed',
          title: 'RULE REPEALED',
          subtitle: `${removedDef.name} was abolished by ${actor.username}`,
          accentHex: '#E2E8F0',
        };
        return finishLawChoice(state, pending, playerId, 'repealed', lawId, removeId, banner);
      }
      // Need player to choose which active law to repeal
      pending.stage = 'repeal';
      pending.deadline = Date.now() + LAW_CHOICE_TIMEOUT_MS;
      state.turnSeq += 1;
      return {
        playerId,
        action: 'needs-repeal',
        lawId,
        nextTurnSeat: state.currentTurnSeat,
      };
    }

    // Adding a non-repeal law
    if (state.activeLaws.length >= MAX_ACTIVE_LAWS) {
      if (secondaryLawId && state.activeLaws.some((l) => l.id === secondaryLawId)) {
        return replaceLaw(state, pending, actor, lawId, secondaryLawId);
      }
      pending.stage = 'replace';
      pending.pendingLawToAdd = lawId;
      pending.deadline = Date.now() + LAW_CHOICE_TIMEOUT_MS;
      state.turnSeq += 1;
      return {
        playerId,
        action: 'needs-replace',
        lawId,
        nextTurnSeat: state.currentTurnSeat,
      };
    }

    const ruleNumber = (state.totalRulesEnacted ?? 0) + 1;
    state.totalRulesEnacted = ruleNumber;
    const newLaw: ActiveLaw = {
      id: lawId,
      ruleNumber,
      enactedByPlayerId: actor.id,
      enactedByName: actor.username,
      enactedAtRound: state.roundNumber ?? 1,
      roundsRemaining: lawId === 'law-ceasefire' ? 3 : undefined,
    };
    state.activeLaws.push(newLaw);
    const def = CULLING_LAW_MAP[lawId];
    const banner: LawBannerEvent = {
      id: `rule-${ruleNumber}-${Date.now()}`,
      kind: 'added',
      title: `RULE #${ruleNumber} ADDED`,
      subtitle: `${def.name}: ${def.shortDesc}`,
      accentHex: def.accentHex,
    };
    return finishLawChoice(state, pending, playerId, 'added', lawId, undefined, banner, ruleNumber);
  }

  // Stage 2: Replacing an active law when capped at 5
  if (pending.stage === 'replace' && pending.pendingLawToAdd) {
    const removeId = secondaryLawId ?? lawId;
    if (!state.activeLaws.some((l) => l.id === removeId)) {
      throw new Error('Selected law to replace is not active');
    }
    return replaceLaw(state, pending, actor, pending.pendingLawToAdd, removeId);
  }

  // Stage 2: Choosing which active law to repeal
  if (pending.stage === 'repeal') {
    const removeId = secondaryLawId ?? lawId;
    if (!state.activeLaws.some((l) => l.id === removeId)) {
      throw new Error('Selected law to repeal is not active');
    }
    state.activeLaws = state.activeLaws.filter((l) => l.id !== removeId);
    const removedDef = CULLING_LAW_MAP[removeId];
    const banner: LawBannerEvent = {
      id: `repeal-${Date.now()}`,
      kind: 'repealed',
      title: 'RULE REPEALED',
      subtitle: `${removedDef.name} was abolished by ${actor.username}`,
      accentHex: '#E2E8F0',
    };
    return finishLawChoice(state, pending, playerId, 'repealed', 'law-of-repeal', removeId, banner);
  }

  throw new Error('Invalid law decree stage');
}

function replaceLaw(
  state: GameState,
  pending: NonNullable<GameState['pendingLawChoice']>,
  actor: GamePlayerState,
  addId: LawId,
  removeId: LawId
): LawChoiceResult {
  state.activeLaws = (state.activeLaws ?? []).filter((l) => l.id !== removeId);
  const ruleNumber = (state.totalRulesEnacted ?? 0) + 1;
  state.totalRulesEnacted = ruleNumber;
  state.activeLaws.push({
    id: addId,
    ruleNumber,
    enactedByPlayerId: actor.id,
    enactedByName: actor.username,
    enactedAtRound: state.roundNumber ?? 1,
    roundsRemaining: addId === 'law-ceasefire' ? 3 : undefined,
  });
  const addDef = CULLING_LAW_MAP[addId];
  const remDef = CULLING_LAW_MAP[removeId];
  const banner: LawBannerEvent = {
    id: `rule-${ruleNumber}-${Date.now()}`,
    kind: 'replaced',
    title: `RULE #${ruleNumber} ADDED`,
    subtitle: `${addDef.name} replaced ${remDef.name}`,
    accentHex: addDef.accentHex,
  };
  return finishLawChoice(state, pending, actor.id, 'replaced', addId, removeId, banner, ruleNumber);
}

function finishLawChoice(
  state: GameState,
  pending: NonNullable<GameState['pendingLawChoice']>,
  playerId: string,
  action: 'added' | 'replaced' | 'repealed',
  lawId: LawId,
  removedLawId: LawId | undefined,
  banner: LawBannerEvent | undefined,
  ruleNumber?: number
): LawChoiceResult {
  state.pendingLawChoice = null;
  state.phase = pending.resumePhase;
  state.currentTurnSeat = pending.resumeSeat;
  state.controlledSeat = getControlledOwner(state, pending.resumeSeat)?.seat ?? pending.resumeSeat;
  if (banner) {
    state.lastLawBanner = banner;
    state.lastEventText = `${banner.title} — ${banner.subtitle}`;
  }
  const rushMs = getActiveTurnDurationMs(state);
  state.turnDeadline = rushMs ? Date.now() + rushMs : null;
  state.turnSeq += 1;

  return {
    playerId,
    action,
    lawId,
    removedLawId,
    ruleNumber,
    nextTurnSeat: pending.resumeSeat,
    lawBanner: banner ?? null,
  };
}

/**
 * Smart Bot AI for Reverse Cursed Freeze (0): freezes the leader's furthest token on the main track.
 */
export function chooseSmartBotFreezeTarget(
  state: GameState,
  botPlayerId: string
): FreezeTarget | null {
  const targets = state.freezeTargets ?? getFreezeTargets(state, botPlayerId);
  if (targets.length === 0) return null;

  let best = targets[0];
  let bestScore = -Infinity;
  for (const tgt of targets) {
    const owner = state.players.find((p) => p.id === tgt.playerId);
    const token = owner?.tokens.find((t) => t.id === tgt.tokenId);
    if (!owner || !token) continue;
    const ownerTotal = owner.tokens.reduce((s, t) => s + Math.max(0, t.progress), 0);
    const alreadyFrozenPenalty = (token.frozenTurns ?? 0) > 0 ? -200 : 0;
    const score = ownerTotal * 1.5 + Math.max(0, token.progress) * 1.2 + alreadyFrozenPenalty;
    if (score > bestScore) {
      bestScore = score;
      best = tgt;
    }
  }
  return best;
}

/**
 * Smart Bot AI for Culling Mode Rule Decree.
 */
export function chooseSmartBotLaw(
  state: GameState,
  botPlayerId: string
): { lawId: LawId; secondaryLawId?: LawId } {
  const pending = state.pendingLawChoice;
  const bot = state.players.find((p) => p.id === botPlayerId);
  if (!pending || !bot) {
    return { lawId: 'law-easy-entry' };
  }

  const leaders = getLeaderIds(state);
  const botInLead = leaders.has(bot.id);
  const activeLaws = state.activeLaws ?? [];

  if (pending.stage === 'repeal') {
    // Prefer repealing laws that hurt the bot
    const bad = activeLaws.find((l) => l.id === 'law-19-day-curse' || l.id === 'law-reversal' || l.id === 'law-no-mercy');
    return { lawId: 'law-of-repeal', secondaryLawId: bad?.id ?? activeLaws[0].id };
  }

  if (pending.stage === 'replace' && pending.pendingLawToAdd) {
    const bad = activeLaws.find((l) => l.id === 'law-19-day-curse' || l.id === 'law-reversal');
    return { lawId: pending.pendingLawToAdd, secondaryLawId: bad?.id ?? activeLaws[0].id };
  }

  let bestLaw = pending.choices[0];
  let bestScore = -Infinity;
  for (const id of pending.choices) {
    let score = Math.random() * 10;
    if (id === 'law-easy-entry' && bot.tokens.some((t) => t.progress === -1)) score += 35;
    if (id === 'law-underdog' && !botInLead) score += 32;
    if (id === 'law-overdrive') score += 30;
    if (id === 'law-bloodshed' && !hasLaw(state, 'law-ceasefire')) score += 26;
    if (id === 'law-ceasefire' && botInLead) score += 34;
    if (id === 'law-double-pace' && botInLead) score += 20;
    if (id === 'law-no-mercy' && !botInLead) score += 18;
    if (id === 'law-of-repeal' && (hasLaw(state, 'law-19-day-curse') || hasLaw(state, 'law-reversal'))) score += 28;
    if (id === 'law-rush') score += 5;
    if (score > bestScore) {
      bestScore = score;
      bestLaw = id;
    }
  }

  if (bestLaw === 'law-of-repeal' && activeLaws.length >= 1) {
    const bad = activeLaws.find((l) => l.id === 'law-19-day-curse' || l.id === 'law-reversal');
    return { lawId: bestLaw, secondaryLawId: bad?.id ?? activeLaws[0].id };
  }
  if (activeLaws.length >= MAX_ACTIVE_LAWS && bestLaw !== 'law-of-repeal') {
    const bad = activeLaws.find((l) => l.id === 'law-19-day-curse' || l.id === 'law-reversal');
    return { lawId: bestLaw, secondaryLawId: bad?.id ?? activeLaws[0].id };
  }
  return { lawId: bestLaw };
}

/**
 * Smart Bot AI: selects the highest-scoring legal token move across Classic, Reverse Cursed, 2v2, and Culling modes.
 */
export function chooseSmartBotToken(state: GameState, botPlayerId: string): number {
  const actor = state.players.find((p) => p.id === botPlayerId);
  if (!actor || state.diceValue === null || state.legalTokenIds.length === 0) {
    return state.legalTokenIds[0] ?? 0;
  }

  const owner = getControlledOwner(state, actor.seat) ?? actor;
  const dice = state.diceValue;
  const moverTeamId = state.gameMode === 'tag-team-2v2' ? getTeamId(owner.seat) : null;
  let bestTokenId = state.legalTokenIds[0];
  let bestScore = -Infinity;

  const threatCountAtTrack = (trackIdx: number): number => {
    if (isTileSafeInState(state, trackIdx)) return 0;
    if (state.gameMode === 'culling' && hasLaw(state, 'law-ceasefire')) return 0;
    let threats = 0;
    for (const opp of state.players) {
      if (opp.id === owner.id || opp.finishedRank !== null) continue;
      if (moverTeamId !== null && getTeamId(opp.seat) === moverTeamId) continue;
      for (const ot of opp.tokens) {
        const oppIdx = getTokenOuterTrackIndex(opp.seat, ot);
        if (oppIdx !== null) {
          const dist = (trackIdx - oppIdx + 52) % 52;
          if (dist >= 1 && dist <= 6) threats += 1;
        }
      }
    }
    return threats;
  };

  for (const tid of state.legalTokenIds) {
    const token = owner.tokens.find((t) => t.id === tid)!;
    const from = token.progress;
    let to = from === -1 ? 0 : from + dice;
    let destReversePos: number | undefined;
    let usedShortcut = false;
    let isBackward = false;

    if (state.gameMode === 'reverse-cursed') {
      const sim = simulateReverseMove(owner, token, dice);
      if (!sim) continue;
      to = sim.toProgress;
      destReversePos = sim.toReversePos;
      usedShortcut = sim.usedShortcut;
      isBackward = sim.isBackward;
    } else if (state.gameMode === 'culling') {
      const sim = simulateCullingMove(state, token, dice);
      if (!sim) continue;
      to = sim.toProgress;
      destReversePos = sim.toReversePos;
      isBackward = sim.isBackward;
    }

    let score = 0;

    // 1. Entering yard -> board
    if (from === -1) score += 85;

    // 2. Reaching exact Home Goal (56)
    if (to === 56) score += 145;

    // 3. Cursed Toll Shortcut bonus!
    if (usedShortcut) score += 155;

    // 4. Entering safe Home Stretch (51..55)
    if (from <= 50 && to >= 51 && to < 56) score += 76;

    // Avoid backing out of home lane unless capturing
    if (from >= 51 && to <= 50) score -= 90;

    // In Reverse Cursed, stepping behind start <= -3 when cutCount >= 1 sets up the shortcut!
    if (
      state.gameMode === 'reverse-cursed' &&
      owner.cutCount >= 1 &&
      destReversePos !== undefined &&
      destReversePos <= -3 &&
      destReversePos >= -6
    ) {
      score += 55;
    }

    const destTrack =
      destReversePos !== undefined && destReversePos < 51
        ? (SEAT_START_TRACK_INDEX[owner.seat] + ((destReversePos % 52) + 52) % 52) % 52
        : to >= 0 && to <= 50
          ? getOuterTrackIndex(owner.seat, to)!
          : null;

    if (destTrack !== null) {
      const isDestSafe = isTileSafeInState(state, destTrack);
      const isStar = STAR_TRACK_INDICES.has(destTrack);

      if (isDestSafe) {
        score += 48;
      } else if (!(state.gameMode === 'culling' && hasLaw(state, 'law-ceasefire'))) {
        // Check opponent captures
        let cuts = 0;
        let maxVictimProgress = 0;
        for (const opp of state.players) {
          if (opp.id === owner.id) continue;
          if (moverTeamId !== null && getTeamId(opp.seat) === moverTeamId) continue;
          for (const ot of opp.tokens) {
            const oIdx = getTokenOuterTrackIndex(opp.seat, ot);
            if (oIdx === destTrack) {
              cuts += 1;
              maxVictimProgress = Math.max(maxVictimProgress, Math.max(0, ot.progress));
            }
          }
        }
        if (cuts > 0) {
          // Huge priority for unlocking Cursed Toll shortcut in Reverse Cursed or First Blood task!
          const tollBonus = state.gameMode === 'reverse-cursed' && owner.cutCount === 0 ? 70 : 0;
          score += 118 * cuts + maxVictimProgress * 0.6 + tollBonus;
        }
        score -= threatCountAtTrack(destTrack) * 18;
      }

      // 2v2: Reward forming a Team Blockade with teammate or own token
      if (state.gameMode === 'tag-team-2v2' && moverTeamId !== null) {
        const allyOnTile = state.players.some(
          (p) =>
            getTeamId(p.seat) === moverTeamId &&
            p.tokens.some(
              (ot) =>
                !(p.id === owner.id && ot.id === tid) &&
                getTokenOuterTrackIndex(p.seat, ot) === destTrack
            )
        );
        if (allyOnTile) score += 42;
      }

      // Reverse Cursed: slight bonus for hitting Cursed Rune when negative
      if (state.gameMode === 'reverse-cursed' && CURSED_RUNE_TRACK_INDICES.has(destTrack)) {
        score += isBackward ? 16 : 6;
      }

      // Culling Mode task bonuses
      if (state.gameMode === 'culling' && actor.cullingTask) {
        if (actor.cullingTask.id === 'star-chaser' && isStar) score += 65;
        if (actor.cullingTask.id === 'breach' && to >= 51) score += 85;
        if (actor.cullingTask.id === 'survivor' && !isDestSafe) score += 28;
        if (actor.cullingTask.id === 'survivor' && isDestSafe) score -= 24;
      }
    }

    // 5. Escaping danger from current tile
    const curTrack = getTokenOuterTrackIndex(owner.seat, token);
    if (curTrack !== null) {
      if (isTileSafeInState(state, curTrack)) {
        score -= 10;
      } else {
        score += threatCountAtTrack(curTrack) * 20;
      }
    }

    // 6. Prefer advancing further tokens (when safe)
    if (destReversePos !== undefined && destReversePos < 0 && !usedShortcut && owner.cutCount === 0) {
      score -= 12;
    } else {
      score += to * 0.35;
    }
    score += Math.random() * 0.5;

    if (score > bestScore) {
      bestScore = score;
      bestTokenId = tid;
    }
  }

  return bestTokenId;
}
