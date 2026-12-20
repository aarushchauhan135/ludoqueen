export type StandardColorId =
  | 'red'
  | 'blue'
  | 'yellow'
  | 'green'
  | 'pink'
  | 'black'
  | 'white'
  | 'brown'
  | 'purple'
  | 'gray'
  | 'orange'
  | 'turquoise';

export type AccentColorId =
  | 'chartreuse-lime'
  | 'royal-maroon'
  | 'arctic-mint'
  | 'periwinkle-lavender';

export type TokenColorId = StandardColorId | AccentColorId | 'rainbow';

export type TokenShapeId = 'pawn' | 'crown' | 'star' | 'gem' | 'shield';

export type BoardThemeId =
  | 'royal-classic'
  | 'wooden-heritage'
  | 'neon-cyber'
  | 'midnight-gold'
  | 'emerald-palace'
  | 'shibuya-incident'
  | 'infinite-void'
  | 'malevolent-shrine';

export type GameModeId =
  | 'classic'
  | 'reverse-cursed'
  | 'tag-team-2v2'
  | 'culling'
  | 'gamble'
  | 'revenge'
  | 'board-chaos'
  | 'liars-dice';

export type TeamId = 0 | 1;

export type EmojiCategory = 'expressions' | 'gestures' | 'extras';

export type EmojiId = string;

export type SeatIndex = 0 | 1 | 2 | 3;

export type CullingTaskId =
  | 'first-blood'
  | 'double-deploy'
  | 'star-chaser'
  | 'predator'
  | 'survivor'
  | 'breach'
  | 'hat-trick';

export type LawId =
  | 'law-easy-entry'
  | 'law-overdrive'
  | 'law-reversal'
  | 'law-double-pace'
  | 'law-rush'
  | 'law-no-mercy'
  | 'law-bloodshed'
  | 'law-ceasefire'
  | 'law-19-day-curse'
  | 'law-underdog'
  | 'law-shifting-colonies'
  | 'law-of-repeal';

export interface TokenColorConfig {
  id: TokenColorId;
  name: string;
  category: 'standard' | 'accent' | 'special';
  primary: string;
  light: string;
  dark: string;
  rim: string;
  glow: string;
  boardTint: string;
  textOnColor: string;
  isRainbow?: boolean;
}

export interface TokenShapeConfig {
  id: TokenShapeId;
  name: string;
  description: string;
}

export interface BoardThemeConfig {
  id: BoardThemeId;
  name: string;
  tagline: string;
  category?: 'classic' | 'jjk';
  outerBg: string;
  boardFrame: string;
  boardSurface: string;
  tileBg: string;
  tileAltBg: string;
  tileBorder: string;
  yardInnerBg: string;
  safeTileBg: string;
  starColor: string;
  centerBg: string;
  accentGold: string;
  isDark: boolean;
  laneBorder?: string;
  ambientStyle?: 'shibuya' | 'void' | 'shrine';
}

export interface GameModeConfig {
  id: GameModeId;
  name: string;
  shortName: string;
  tagline: string;
  availability: 'both' | 'online-only';
  implemented: boolean;
  minPlayers: number;
  maxPlayers: number;
  strictPlayerCount?: number;
  accentHex: string;
  badgeClass: string;
  icon: 'crown' | 'flip' | 'users' | 'scroll' | 'coins' | 'flame' | 'zap' | 'dices';
  playerReqLabel: string;
  botRules: string;
  exactRules: string[];
  howToPlay: string[];
}

export interface CullingTaskDef {
  id: CullingTaskId;
  title: string;
  shortLabel: string;
  description: string;
  target: number;
}

export interface CullingTaskState {
  id: CullingTaskId;
  title: string;
  description: string;
  progress: number;
  target: number;
  completedIds: CullingTaskId[];
}

export interface LawDef {
  id: LawId;
  name: string;
  shortDesc: string;
  description: string;
  accentHex: string;
  isRepeal?: boolean;
}

export interface ActiveLaw {
  id: LawId;
  ruleNumber: number;
  enactedByPlayerId: string;
  enactedByName: string;
  enactedAtRound: number;
  roundsRemaining?: number; // e.g. Ceasefire (3 rounds)
}

export interface PendingLawChoice {
  playerId: string;
  seat: SeatIndex;
  choices: LawId[];
  deadline: number;
  stage: 'pick' | 'replace' | 'repeal';
  pendingLawToAdd?: LawId;
  resumePhase: 'WAIT_ROLL' | 'WAIT_MOVE';
  resumeSeat: SeatIndex;
  resumeBonusTurn?: boolean;
}

export interface FreezeTarget {
  playerId: string;
  seat: SeatIndex;
  tokenId: number;
}

export interface EmojiConfig {
  id: EmojiId;
  char: string;
  label: string;
  accent: string;
  category: EmojiCategory;
}

export interface CutSoundPayload {
  name: string;
  dataUrl: string; // base64 data URL (empty/null means use /sounds/default-cut.mp3)
}

export interface PlayerProfile {
  username: string;
  avatar: string; // 'avatar-1'..'avatar-12', 'jjk-*', or 'data:image/...'
  preferredColor: TokenColorId;
  preferredShape: TokenShapeId;
  preferredTheme: BoardThemeId;
}

export interface AudioSettings {
  bgmEnabled: boolean;
  bgmVolume: number; // 0..1
  sfxVolume: number; // 0..1
  customCutSound: CutSoundPayload | null;
  domainIntrosEnabled?: boolean;
}

export interface RoomPlayer {
  id: string;
  socketId: string;
  username: string;
  avatar: string;
  isHost: boolean;
  isBot: boolean;
  seat: SeatIndex;
  color: TokenColorId;
  shape: TokenShapeId;
  connected: boolean;
  hasCustomCutSound: boolean;
  cutSound: CutSoundPayload | null;
  isSpeaking?: boolean;
  isMuted?: boolean;
}

export interface PublicRoomSummary {
  code: string;
  name: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  isLocked: boolean;
  status: 'lobby' | 'playing' | 'finished';
  theme: BoardThemeId;
  gameMode: GameModeId;
  allowOneOpenOnce?: boolean;
  createdAt: number;
}

export interface RoomState {
  code: string;
  name: string;
  hostId: string;
  isLocked: boolean;
  status: 'lobby' | 'playing' | 'finished';
  theme: BoardThemeId;
  gameMode: GameModeId;
  allowOneOpenOnce?: boolean;
  players: RoomPlayer[];
  game: GameState | null;
  voiceRelayActive?: boolean;
}

export interface TokenState {
  id: number; // 0..3
  /** -1 = in yard, 0..50 = outer track steps from own start, 51..55 = home stretch, 56 = finished home */
  progress: number;
  /** Reverse Cursed Mode: signed position relative to own start (0 = start, -1 = 1 behind start, -3 = shortcut unlocked, 51..55 = home stretch, 56 = home) */
  reversePos?: number;
  /** Reverse Cursed Mode: true once token moved >= 3 tiles behind start (clears after crossing back >= 0) */
  hasShortcutBack?: boolean;
  /** Reverse Cursed Mode: turns remaining frozen in cursed chains */
  frozenTurns?: number;
  /** Revenge Mode: player IDs who hold a Nemesis Revenge Mark on this exact killer token */
  revengeMarkFor?: string[];
  /** Revenge Mode: Shield card protection rounds remaining */
  shieldRoundsLeft?: number;
}

export interface GamePlayerState {
  id: string;
  username: string;
  avatar: string;
  isBot: boolean;
  seat: SeatIndex;
  color: TokenColorId;
  shape: TokenShapeId;
  tokens: TokenState[];
  finishedRank: number | null; // 1, 2, 3, 4
  cutCount: number;
  teamId?: TeamId;
  /** Reverse Cursed Mode: flips sign of this player's very next roll */
  nextRollSignFlip?: boolean;
  /** Culling Mode: public active task visible to all opponents */
  cullingTask?: CullingTaskState;
  /** Culling Mode: full non-bonus turns taken by this player */
  turnsTaken?: number;
  /** Culling Mode: consecutive turns without cutting or landing on a star tile */
  droughtTurns?: number;
  /** Culling Mode: rounds completed staying off safe tiles without being cut */
  survivorRounds?: number;
  /** Revenge Mode: secret single-use cards (stripped for opponents by sanitizer) */
  revengeCards?: RevengeCardId[];
  /** Revenge Mode: public count of secret cards held */
  revengeCardCount?: number;
  /** Board Chaos: invisible mines remaining to drop */
  minesRemaining?: number;
  /** Board Chaos: non-safe outer track indices occupied or passed over on latest move */
  mineCandidates?: number[];
  /** Liar's Dice: turns skipped due to false bluff accusation when no tokens on track */
  skipNextTurns?: number;
  /** Classic Mode: whether this player already spent their one-time 1-Open Rescue */
  usedOneOpen?: boolean;
}

export type TurnPhase =
  | 'WAIT_ROLL'
  | 'WAIT_MOVE'
  | 'WAIT_FREEZE'
  | 'WAIT_LAW_CHOICE'
  | 'WAIT_BET'
  | 'WAIT_GAMBLE_BUFF'
  | 'WAIT_SNATCH'
  | 'WAIT_DECLARE'
  | 'WAIT_BLUFF'
  | 'GAME_OVER';

export type RevengeCardId = 'swap' | 'shield' | 'snatch' | 'push-back';

export interface RevengeCardDef {
  id: RevengeCardId;
  name: string;
  shortDesc: string;
  description: string;
  accentHex: string;
}

export interface ChaosMine {
  id: string;
  ownerPlayerId: string;
  ownerColor: TokenColorId;
  trackIndex: number;
}

export interface BountyTarget {
  playerId: string;
  seat: SeatIndex;
  tokenId: number;
}

export interface PendingSnatch {
  originalRollerId: string;
  originalRollerSeat: SeatIndex;
  dice: number;
  deadline: number;
  eligiblePlayerIds: string[];
  originalLegalTokenIds: number[];
}

export interface PendingBluff {
  rollerPlayerId: string;
  rollerSeat: SeatIndex;
  tokenId: number;
  fromProgress: number;
  fromReversePos?: number;
  toProgress: number;
  toReversePos?: number;
  claimedDice: number;
  trueDice: number;
  deadline: number;
  hopProgresses: number[];
  hopSteps?: HopStep[];
}

export interface BluffOutcomeEvent {
  id: string;
  kind: 'caught-lying' | 'false-accusation' | 'uncontested';
  rollerName: string;
  callerName?: string;
  claimedDice: number;
  trueDice?: number; // undefined when uncontested so true die stays secret
  message: string;
}

export interface ActionBannerEvent {
  id: string;
  kind: 'sweet-revenge' | 'mine-boom' | 'bounty-claimed' | 'sudden-death' | 'jackpot' | 'snatch' | 'bluff' | 'card';
  title: string;
  subtitle: string;
  accentHex: string;
  shake?: boolean;
}

export interface HopStep {
  progress: number;
  reversePos?: number;
}

export interface CapturedTokenInfo {
  victimPlayerId: string;
  victimSeat: SeatIndex;
  victimTokenId: number;
  fromProgress: number;
  trackIndex: number;
}

export interface LawBannerEvent {
  id: string;
  kind: 'added' | 'replaced' | 'repealed' | 'shift' | 'curse';
  title: string;
  subtitle: string;
  accentHex: string;
}

export interface MoveResult {
  playerId: string;
  tokenOwnerPlayerId?: string;
  tokenOwnerSeat?: SeatIndex;
  tokenId: number;
  dice: number;
  fromProgress: number;
  toProgress: number;
  hopProgresses: number[];
  hopSteps?: HopStep[];
  isBackward?: boolean;
  isReverseCut?: boolean;
  captured: CapturedTokenInfo[];
  reachedHome: boolean;
  landedSafe: boolean;
  landedRune?: boolean;
  usedShortcut?: boolean;
  bonusTurn: boolean;
  bonusRollsAwarded?: number;
  attackerColor: TokenColorId;
  nextTurnSeat: SeatIndex;
  finishedRankAwarded: number | null;
  gameOver: boolean;
  winningTeam?: TeamId | null;
  underdogDeployedTokenId?: number | null;
  lawBanner?: LawBannerEvent | null;
  actionBanner?: ActionBannerEvent | null;
  completedTaskTitle?: string | null;
  triggeredLawChoice?: boolean;
  /** Revenge Mode: sweet revenge triggered */
  sweetRevenge?: boolean;
  /** Board Chaos: mine triggered on landing */
  mineExplosion?: {
    mineOwnerPlayerId: string;
    trackIndex: number;
    victimPlayerId: string;
    victimTokenId: number;
    sentToBase: boolean;
  } | null;
  /** Board Chaos: bounty claimed */
  bountyClaimed?: boolean;
  /** Board Chaos: Sudden Death activated by this move */
  suddenDeathTriggered?: boolean;
  /** Classic Mode: true when this move spent the player's one-time 1-Open Rescue */
  usedOneOpenRescue?: boolean;
}

export interface RollResult {
  playerId: string;
  seat: SeatIndex;
  dice: number;
  rawDice?: number;
  runeFlipped?: { from: number; to: number } | null;
  overdriveApplied?: boolean;
  consecutiveSixes: number;
  forfeitedThreeSixes: boolean;
  legalTokenIds: number[];
  validTokenIds: number[];
  autoPassed: boolean;
  nextTurnSeat: SeatIndex;
  controlledPlayerId?: string;
  controlledSeat?: SeatIndex;
  freezeTargets?: FreezeTarget[];
  freezeAutoSkipped?: boolean;
  triggeredLawChoice?: boolean;
  completedTaskTitle?: string | null;
  cursePushedBack?: { playerId: string; tokenId: number; steps: number } | null;
  lawBanner?: LawBannerEvent | null;
  /** Gamble Mode */
  gambleWinners?: string[];
  gambleLosers?: string[];
  /** Revenge Mode: Snatch window opened */
  snatchOpened?: boolean;
  /** Liar's Dice: true roll hidden from opponents */
  isSecretRoll?: boolean;
}

export interface FreezeResult {
  actorPlayerId: string;
  targetPlayerId: string | null;
  targetSeat: SeatIndex | null;
  targetTokenId: number | null;
  skipped: boolean;
  nextTurnSeat: SeatIndex;
}

export interface LawChoiceResult {
  playerId: string;
  action: 'added' | 'replaced' | 'repealed' | 'needs-replace' | 'needs-repeal';
  lawId: LawId;
  removedLawId?: LawId;
  ruleNumber?: number;
  nextTurnSeat: SeatIndex;
  lawBanner?: LawBannerEvent | null;
}

export interface GameState {
  mode: 'offline' | 'online';
  gameMode: GameModeId;
  theme: BoardThemeId;
  /** Classic Mode optional toggle: allow opening on a 1 once per player when stuck in base */
  allowOneOpenOnce?: boolean;
  players: GamePlayerState[];
  turnOrder: SeatIndex[]; // ordered seats of active/playing participants
  currentTurnSeat: SeatIndex;
  controlledSeat?: SeatIndex; // In 2v2 Partner Carry, seat whose tokens currentTurnSeat moves
  phase: TurnPhase;
  diceValue: number | null;
  rawDiceValue?: number | null;
  lastRollFlipped?: { from: number; to: number } | null;
  consecutiveSixes: number;
  legalTokenIds: number[];
  finishedOrder: string[]; // player IDs in rank order
  winningTeam?: TeamId | null;
  turnSeq: number;
  lastEventText: string;
  /** Reverse Cursed: available freeze targets during WAIT_FREEZE */
  freezeTargets?: FreezeTarget[];
  freezeDeadline?: number | null;
  /** Culling Mode */
  roundNumber?: number;
  activeLaws?: ActiveLaw[];
  totalRulesEnacted?: number;
  pendingLawChoice?: PendingLawChoice | null;
  bonusRollsRemaining?: number;
  turnDeadline?: number | null;
  lastLawBanner?: LawBannerEvent | null;
  /** Shared dramatic action banner (Sweet Revenge, Mine Boom, Bounty, Sudden Death, Bluff) */
  lastActionBanner?: ActionBannerEvent | null;
  /** Gamble Mode (hidden server-side weights live ONLY on InternalRoom, never here!) */
  gambleBets?: Record<string, number>;
  betDeadline?: number | null;
  pendingGambleBuffPlayerIds?: string[];
  gambleBuffDeadline?: number | null;
  gambleResumePhase?: 'WAIT_MOVE' | 'WAIT_BET' | null;
  gambleResumeSeat?: SeatIndex | null;
  /** Revenge Mode */
  pendingSnatch?: PendingSnatch | null;
  snatchReturnSeat?: SeatIndex | null;
  canSelfSnatch?: boolean; // personalized flag set per recipient by sanitizer
  /** Board Chaos */
  chaosMines?: ChaosMine[]; // filtered per recipient by sanitizer
  bountyTarget?: BountyTarget | null;
  lastBountyRound?: number;
  suddenDeath?: boolean;
  vanishedStars?: number[];
  /** Liar's Dice */
  hasSecretRoll?: boolean;
  declareDeadline?: number | null;
  pendingBluff?: PendingBluff | null; // sanitized so trueDice is hidden before resolution
  lastBluffOutcome?: BluffOutcomeEvent | null;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  senderColor: TokenColorId;
  text: string;
  timestamp: number;
}

export interface EmojiReactionEvent {
  id: string;
  senderId: string;
  emoji: EmojiId;
  timestamp: number;
}
