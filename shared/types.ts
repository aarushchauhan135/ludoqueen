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

export type NeonColorId = 'neon-blue' | 'neon-green' | 'neon-pink' | 'neon-red';

export type TokenColorId = StandardColorId | NeonColorId | 'rainbow';

export type TokenShapeId = 'pawn' | 'crown' | 'star' | 'gem' | 'shield';

export type BoardThemeId =
  | 'royal-classic'
  | 'wooden-heritage'
  | 'neon-cyber'
  | 'midnight-gold'
  | 'emerald-palace';

export type EmojiId = 'laugh' | 'cry' | 'angry' | 'revenge' | 'heart';

export type SeatIndex = 0 | 1 | 2 | 3;

export interface TokenColorConfig {
  id: TokenColorId;
  name: string;
  category: 'standard' | 'neon' | 'special';
  primary: string;
  light: string;
  dark: string;
  rim: string;
  glow: string;
  boardTint: string;
  textOnColor: string;
  isNeon?: boolean;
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
}

export interface EmojiConfig {
  id: EmojiId;
  char: string;
  label: string;
  accent: string;
}

export interface CutSoundPayload {
  name: string;
  dataUrl: string; // base64 data URL (empty/null means use /sounds/default-cut.mp3)
}

export interface PlayerProfile {
  username: string;
  avatar: string; // 'avatar-1'..'avatar-12' or 'data:image/...'
  preferredColor: TokenColorId;
  preferredShape: TokenShapeId;
  preferredTheme: BoardThemeId;
}

export interface AudioSettings {
  bgmEnabled: boolean;
  bgmVolume: number; // 0..1
  sfxVolume: number; // 0..1
  customCutSound: CutSoundPayload | null;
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
  createdAt: number;
}

export interface RoomState {
  code: string;
  name: string;
  hostId: string;
  isLocked: boolean;
  status: 'lobby' | 'playing' | 'finished';
  theme: BoardThemeId;
  players: RoomPlayer[];
  game: GameState | null;
  voiceRelayActive?: boolean;
}

export interface TokenState {
  id: number; // 0..3
  /** -1 = in yard, 0..50 = outer track steps from own start, 51..55 = home stretch, 56 = finished home */
  progress: number;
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
}

export type TurnPhase = 'WAIT_ROLL' | 'WAIT_MOVE' | 'GAME_OVER';

export interface CapturedTokenInfo {
  victimPlayerId: string;
  victimSeat: SeatIndex;
  victimTokenId: number;
  fromProgress: number;
  trackIndex: number;
}

export interface MoveResult {
  playerId: string;
  tokenId: number;
  dice: number;
  fromProgress: number;
  toProgress: number;
  hopProgresses: number[];
  captured: CapturedTokenInfo[];
  reachedHome: boolean;
  landedSafe: boolean;
  bonusTurn: boolean;
  attackerColor: TokenColorId;
  nextTurnSeat: SeatIndex;
  finishedRankAwarded: number | null;
  gameOver: boolean;
}

export interface RollResult {
  playerId: string;
  seat: SeatIndex;
  dice: number;
  consecutiveSixes: number;
  forfeitedThreeSixes: boolean;
  legalTokenIds: number[];
  validTokenIds: number[];
  autoPassed: boolean;
  nextTurnSeat: SeatIndex;
}

export interface GameState {
  mode: 'offline' | 'online';
  theme: BoardThemeId;
  players: GamePlayerState[];
  turnOrder: SeatIndex[]; // ordered seats of active/playing participants
  currentTurnSeat: SeatIndex;
  phase: TurnPhase;
  diceValue: number | null;
  consecutiveSixes: number;
  legalTokenIds: number[];
  finishedOrder: string[]; // player IDs in rank order
  turnSeq: number;
  lastEventText: string;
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
