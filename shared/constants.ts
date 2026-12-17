import type {
  BoardThemeConfig,
  BoardThemeId,
  EmojiConfig,
  EmojiId,
  SeatIndex,
  TokenColorConfig,
  TokenColorId,
  TokenShapeConfig,
} from './types';

export const TOKEN_COLORS: TokenColorConfig[] = [
  // 12 Standard Colors
  {
    id: 'red',
    name: 'Royal Red',
    category: 'standard',
    primary: '#E11D48',
    light: '#FB7185',
    dark: '#881337',
    rim: '#FECDD3',
    glow: 'rgba(225, 29, 72, 0.55)',
    boardTint: '#E11D48',
    textOnColor: '#FFFFFF',
  },
  {
    id: 'blue',
    name: 'Sapphire Blue',
    category: 'standard',
    primary: '#2563EB',
    light: '#60A5FA',
    dark: '#1E3A8A',
    rim: '#BFDBFE',
    glow: 'rgba(37, 99, 235, 0.55)',
    boardTint: '#2563EB',
    textOnColor: '#FFFFFF',
  },
  {
    id: 'yellow',
    name: 'Imperial Yellow',
    category: 'standard',
    primary: '#EAB308',
    light: '#FDE047',
    dark: '#854D0E',
    rim: '#FEF08A',
    glow: 'rgba(234, 179, 8, 0.55)',
    boardTint: '#EAB308',
    textOnColor: '#1E1B4B',
  },
  {
    id: 'green',
    name: 'Emerald Green',
    category: 'standard',
    primary: '#16A34A',
    light: '#4ADE80',
    dark: '#14532D',
    rim: '#BBF7D0',
    glow: 'rgba(22, 163, 74, 0.55)',
    boardTint: '#16A34A',
    textOnColor: '#FFFFFF',
  },
  {
    id: 'pink',
    name: 'Rose Pink',
    category: 'standard',
    primary: '#EC4899',
    light: '#F472B6',
    dark: '#831843',
    rim: '#FBCFE8',
    glow: 'rgba(236, 72, 153, 0.55)',
    boardTint: '#EC4899',
    textOnColor: '#FFFFFF',
  },
  {
    id: 'black',
    name: 'Obsidian Black',
    category: 'standard',
    primary: '#1E293B',
    light: '#475569',
    dark: '#020617',
    rim: '#94A3B8',
    glow: 'rgba(15, 23, 42, 0.6)',
    boardTint: '#1E293B',
    textOnColor: '#F8FAFC',
  },
  {
    id: 'white',
    name: 'Pearl White',
    category: 'standard',
    primary: '#F1F5F9',
    light: '#FFFFFF',
    dark: '#94A3B8',
    rim: '#FFFFFF',
    glow: 'rgba(226, 232, 240, 0.7)',
    boardTint: '#CBD5E1',
    textOnColor: '#0F172A',
  },
  {
    id: 'brown',
    name: 'Mahogany Brown',
    category: 'standard',
    primary: '#9A5226',
    light: '#C87D4B',
    dark: '#4D230B',
    rim: '#F2C19B',
    glow: 'rgba(154, 82, 38, 0.55)',
    boardTint: '#9A5226',
    textOnColor: '#FFFFFF',
  },
  {
    id: 'purple',
    name: 'Amethyst Purple',
    category: 'standard',
    primary: '#7C3AED',
    light: '#A78BFA',
    dark: '#4C1D95',
    rim: '#DDD6FE',
    glow: 'rgba(124, 58, 237, 0.55)',
    boardTint: '#7C3AED',
    textOnColor: '#FFFFFF',
  },
  {
    id: 'gray',
    name: 'Titanium Gray',
    category: 'standard',
    primary: '#64748B',
    light: '#94A3B8',
    dark: '#334155',
    rim: '#E2E8F0',
    glow: 'rgba(100, 116, 139, 0.55)',
    boardTint: '#64748B',
    textOnColor: '#FFFFFF',
  },
  {
    id: 'orange',
    name: 'Amber Orange',
    category: 'standard',
    primary: '#EA580C',
    light: '#FB923C',
    dark: '#7C2D12',
    rim: '#FED7AA',
    glow: 'rgba(234, 88, 12, 0.55)',
    boardTint: '#EA580C',
    textOnColor: '#FFFFFF',
  },
  {
    id: 'turquoise',
    name: 'Royal Turquoise',
    category: 'standard',
    primary: '#0D9488',
    light: '#2DD4BF',
    dark: '#134E4A',
    rim: '#99F6E4',
    glow: 'rgba(13, 148, 136, 0.55)',
    boardTint: '#0D9488',
    textOnColor: '#FFFFFF',
  },

  // 4 Neon Colors (glowing bloom/outline)
  {
    id: 'neon-blue',
    name: 'Neon Blue',
    category: 'neon',
    primary: '#00E5FF',
    light: '#A5F3FC',
    dark: '#0369A1',
    rim: '#E0F2FE',
    glow: 'rgba(0, 229, 255, 0.9)',
    boardTint: '#00C8FF',
    textOnColor: '#042F2E',
    isNeon: true,
  },
  {
    id: 'neon-green',
    name: 'Neon Green',
    category: 'neon',
    primary: '#39FF14',
    light: '#B9FF9C',
    dark: '#15803D',
    rim: '#DCFCE7',
    glow: 'rgba(57, 255, 20, 0.88)',
    boardTint: '#22EE11',
    textOnColor: '#052E16',
    isNeon: true,
  },
  {
    id: 'neon-pink',
    name: 'Neon Pink',
    category: 'neon',
    primary: '#FF14BD',
    light: '#FF9AE6',
    dark: '#9D174D',
    rim: '#FCE7F3',
    glow: 'rgba(255, 20, 189, 0.9)',
    boardTint: '#FF14BD',
    textOnColor: '#FFFFFF',
    isNeon: true,
  },
  {
    id: 'neon-red',
    name: 'Neon Red',
    category: 'neon',
    primary: '#FF2A55',
    light: '#FF8AA2',
    dark: '#9F1239',
    rim: '#FFE4E6',
    glow: 'rgba(255, 42, 85, 0.92)',
    boardTint: '#FF2A55',
    textOnColor: '#FFFFFF',
    isNeon: true,
  },

  // 1 Special Rainbow
  {
    id: 'rainbow',
    name: 'Prism Rainbow',
    category: 'special',
    primary: '#FF3CAC',
    light: '#FFE53B',
    dark: '#2B86C5',
    rim: '#FFFFFF',
    glow: 'rgba(255, 110, 220, 0.85)',
    boardTint: '#EC4899',
    textOnColor: '#FFFFFF',
    isRainbow: true,
  },
];

export const TOKEN_COLOR_MAP: Record<TokenColorId, TokenColorConfig> = Object.fromEntries(
  TOKEN_COLORS.map((c) => [c.id, c])
) as Record<TokenColorId, TokenColorConfig>;

export const TOKEN_SHAPES: TokenShapeConfig[] = [
  { id: 'pawn', name: 'Classic Pawn', description: 'Glossy 3D sculpted Ludo cone' },
  { id: 'gem', name: 'Faceted Gem', description: 'Brilliant-cut prism crystal' },
  { id: 'crown', name: 'Royal Crown', description: 'Tiered golden queen crown' },
  { id: 'star', name: 'Star Crest', description: 'Beveled 5-point royal medallion' },
  { id: 'shield', name: 'Knight Shield', description: 'Heraldic embossed crest' },
];

export const BOARD_THEMES: BoardThemeConfig[] = [
  {
    id: 'royal-classic',
    name: 'Royal Classic',
    tagline: 'Imperial ivory tiles & 24k gold trim',
    outerBg: 'from-[#29125e] via-[#17093b] to-[#0d0424]',
    boardFrame: 'linear-gradient(145deg, #f5c84b 0%, #b47814 48%, #f8d86b 100%)',
    boardSurface: '#FFFDF7',
    tileBg: '#FFFFFF',
    tileAltBg: '#F6F1E5',
    tileBorder: '#CBD5E1',
    yardInnerBg: '#FFFDF9',
    safeTileBg: '#FEF3C7',
    starColor: '#D97706',
    centerBg: '#1E1B4B',
    accentGold: '#F59E0B',
    isDark: false,
  },
  {
    id: 'wooden-heritage',
    name: 'Wooden Heritage',
    tagline: 'Handcrafted walnut & warm oak parlor',
    outerBg: 'from-[#42200f] via-[#281207] to-[#140903]',
    boardFrame: 'linear-gradient(145deg, #8b5a2b 0%, #4b280e 50%, #a9713b 100%)',
    boardSurface: '#F5E6CE',
    tileBg: '#FAF0DF',
    tileAltBg: '#EED8BA',
    tileBorder: '#B98C5D',
    yardInnerBg: '#FCF5E8',
    safeTileBg: '#EBD1A7',
    starColor: '#7C2D12',
    centerBg: '#451A03',
    accentGold: '#D97706',
    isDark: false,
  },
  {
    id: 'neon-cyber',
    name: 'Neon Cyber',
    tagline: 'Obsidian grid with electric synth glow',
    outerBg: 'from-[#0a1338] via-[#06091e] to-[#02030c]',
    boardFrame: 'linear-gradient(145deg, #00f0ff 0%, #7c3aed 50%, #ff14bd 100%)',
    boardSurface: '#0B1120',
    tileBg: '#111933',
    tileAltBg: '#162040',
    tileBorder: '#2D3C6B',
    yardInnerBg: '#090F22',
    safeTileBg: '#1D2B53',
    starColor: '#38BDF8',
    centerBg: '#020617',
    accentGold: '#22D3EE',
    isDark: true,
  },
  {
    id: 'midnight-gold',
    name: 'Midnight Gold',
    tagline: 'Velvet onyx tiles & brushed champagne gold',
    outerBg: 'from-[#1f1a10] via-[#120f09] to-[#070604]',
    boardFrame: 'linear-gradient(145deg, #fde68a 0%, #926612 50%, #fef08a 100%)',
    boardSurface: '#141418',
    tileBg: '#1D1D24',
    tileAltBg: '#25252E',
    tileBorder: '#574724',
    yardInnerBg: '#141418',
    safeTileBg: '#362C14',
    starColor: '#FACC15',
    centerBg: '#0A0A0D',
    accentGold: '#FACC15',
    isDark: true,
  },
  {
    id: 'emerald-palace',
    name: 'Emerald Palace',
    tagline: 'Jade marble & rose-gold imperial court',
    outerBg: 'from-[#09362e] via-[#05211c] to-[#02120f]',
    boardFrame: 'linear-gradient(145deg, #34d399 0%, #065f46 50%, #fbbf24 100%)',
    boardSurface: '#ECFDF5',
    tileBg: '#F4FFFA',
    tileAltBg: '#D1FAE5',
    tileBorder: '#6EE7B7',
    yardInnerBg: '#F8FFFC',
    safeTileBg: '#A7F3D0',
    starColor: '#047857',
    centerBg: '#064E3B',
    accentGold: '#10B981',
    isDark: false,
  },
];

export const BOARD_THEME_MAP: Record<BoardThemeId, BoardThemeConfig> = Object.fromEntries(
  BOARD_THEMES.map((t) => [t.id, t])
) as Record<BoardThemeId, BoardThemeConfig>;

export const EMOJI_REACTIONS: EmojiConfig[] = [
  { id: 'laugh', char: '😂', label: 'Laugh', accent: '#FACC15' },
  { id: 'cry', char: '😭', label: 'Cry', accent: '#38BDF8' },
  { id: 'angry', char: '😡', label: 'Angry', accent: '#EF4444' },
  { id: 'revenge', char: '😈', label: 'Revenge', accent: '#C026D3' },
  { id: 'heart', char: '❤️', label: 'Heart', accent: '#FB7185' },
];

export const EMOJI_MAP: Record<EmojiId, EmojiConfig> = Object.fromEntries(
  EMOJI_REACTIONS.map((e) => [e.id, e])
) as Record<EmojiId, EmojiConfig>;

export interface DefaultAvatarMeta {
  id: string;
  name: string;
  bg: string;
}

export const DEFAULT_AVATARS: DefaultAvatarMeta[] = [
  { id: 'avatar-1', name: 'Queen Victoria', bg: '#7C3AED' },
  { id: 'avatar-2', name: 'Knight Leo', bg: '#2563EB' },
  { id: 'avatar-3', name: 'Cyber Fox', bg: '#0891B2' },
  { id: 'avatar-4', name: 'Princess Aura', bg: '#DB2777' },
  { id: 'avatar-5', name: 'Mystic Genie', bg: '#0D9488' },
  { id: 'avatar-6', name: 'Royal Panda', bg: '#16A34A' },
  { id: 'avatar-7', name: 'Captain Blaze', bg: '#DC2626' },
  { id: 'avatar-8', name: 'Astro Kid', bg: '#4F46E5' },
  { id: 'avatar-9', name: 'Wizard Merlin', bg: '#6D28D9' },
  { id: 'avatar-10', name: 'Samurai Jade', bg: '#059669' },
  { id: 'avatar-11', name: 'DJ Nova', bg: '#EA580C' },
  { id: 'avatar-12', name: 'Golden Tiger', bg: '#CA8A04' },
];

// 15x15 Ludo Board Exact Coordinates
export interface GridCoord {
  r: number;
  c: number;
}

export const OUTER_TRACK_COORDS: GridCoord[] = [
  // Seat 0 (Bottom-Left) up col 6: indices 0..4
  { r: 13, c: 6 },
  { r: 12, c: 6 },
  { r: 11, c: 6 },
  { r: 10, c: 6 },
  { r: 9, c: 6 },
  // Left arm bottom row 8: indices 5..10
  { r: 8, c: 5 },
  { r: 8, c: 4 },
  { r: 8, c: 3 },
  { r: 8, c: 2 },
  { r: 8, c: 1 },
  { r: 8, c: 0 },
  // Left edge middle: index 11
  { r: 7, c: 0 },
  // Left arm top row 6: indices 12..17 (Seat 1 start = 13)
  { r: 6, c: 0 },
  { r: 6, c: 1 },
  { r: 6, c: 2 },
  { r: 6, c: 3 },
  { r: 6, c: 4 },
  { r: 6, c: 5 },
  // Top arm left col 6: indices 18..23
  { r: 5, c: 6 },
  { r: 4, c: 6 },
  { r: 3, c: 6 },
  { r: 2, c: 6 },
  { r: 1, c: 6 },
  { r: 0, c: 6 },
  // Top edge middle: index 24
  { r: 0, c: 7 },
  // Top arm right col 8: indices 25..30 (Seat 2 start = 26)
  { r: 0, c: 8 },
  { r: 1, c: 8 },
  { r: 2, c: 8 },
  { r: 3, c: 8 },
  { r: 4, c: 8 },
  { r: 5, c: 8 },
  // Right arm top row 6: indices 31..36
  { r: 6, c: 9 },
  { r: 6, c: 10 },
  { r: 6, c: 11 },
  { r: 6, c: 12 },
  { r: 6, c: 13 },
  { r: 6, c: 14 },
  // Right edge middle: index 37
  { r: 7, c: 14 },
  // Right arm bottom row 8: indices 38..43 (Seat 3 start = 39)
  { r: 8, c: 14 },
  { r: 8, c: 13 },
  { r: 8, c: 12 },
  { r: 8, c: 11 },
  { r: 8, c: 10 },
  { r: 8, c: 9 },
  // Bottom arm right col 8: indices 44..49
  { r: 9, c: 8 },
  { r: 10, c: 8 },
  { r: 11, c: 8 },
  { r: 12, c: 8 },
  { r: 13, c: 8 },
  { r: 14, c: 8 },
  // Bottom edge middle: index 50
  { r: 14, c: 7 },
  // Bottom arm left bottom: index 51
  { r: 14, c: 6 },
];

export const SEAT_START_TRACK_INDEX: Record<SeatIndex, number> = {
  0: 0, // Bottom-Left
  1: 13, // Top-Left
  2: 26, // Top-Right
  3: 39, // Bottom-Right
};

export const SAFE_TRACK_INDICES = new Set<number>([0, 8, 13, 21, 26, 34, 39, 47]);
export const STAR_TRACK_INDICES = new Set<number>([8, 21, 34, 47]);

export const HOME_STRETCH_COORDS: Record<SeatIndex, GridCoord[]> = {
  0: [
    { r: 13, c: 7 },
    { r: 12, c: 7 },
    { r: 11, c: 7 },
    { r: 10, c: 7 },
    { r: 9, c: 7 },
  ],
  1: [
    { r: 7, c: 1 },
    { r: 7, c: 2 },
    { r: 7, c: 3 },
    { r: 7, c: 4 },
    { r: 7, c: 5 },
  ],
  2: [
    { r: 1, c: 7 },
    { r: 2, c: 7 },
    { r: 3, c: 7 },
    { r: 4, c: 7 },
    { r: 5, c: 7 },
  ],
  3: [
    { r: 7, c: 13 },
    { r: 7, c: 12 },
    { r: 7, c: 11 },
    { r: 7, c: 10 },
    { r: 7, c: 9 },
  ],
};

export const HOME_GOAL_COORDS: Record<SeatIndex, GridCoord> = {
  0: { r: 7.95, c: 7.0 },
  1: { r: 7.0, c: 6.05 },
  2: { r: 6.05, c: 7.0 },
  3: { r: 7.0, c: 7.95 },
};

export const YARD_TOKEN_SLOTS: Record<SeatIndex, GridCoord[]> = {
  0: [
    { r: 10.75, c: 1.75 },
    { r: 10.75, c: 3.25 },
    { r: 12.25, c: 1.75 },
    { r: 12.25, c: 3.25 },
  ],
  1: [
    { r: 1.75, c: 1.75 },
    { r: 1.75, c: 3.25 },
    { r: 3.25, c: 1.75 },
    { r: 3.25, c: 3.25 },
  ],
  2: [
    { r: 1.75, c: 10.75 },
    { r: 1.75, c: 12.25 },
    { r: 3.25, c: 10.75 },
    { r: 3.25, c: 12.25 },
  ],
  3: [
    { r: 10.75, c: 10.75 },
    { r: 10.75, c: 12.25 },
    { r: 12.25, c: 10.75 },
    { r: 12.25, c: 12.25 },
  ],
};

export const DEFAULT_SEAT_COLORS: Record<SeatIndex, TokenColorId> = {
  0: 'red',
  1: 'green',
  2: 'yellow',
  3: 'blue',
};

export function getSeatsForPlayerCount(count: number): SeatIndex[] {
  if (count === 2) return [0, 2]; // Opposite corners
  if (count === 3) return [0, 1, 2];
  return [0, 1, 2, 3];
}
