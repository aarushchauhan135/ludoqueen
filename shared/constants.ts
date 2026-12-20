import type {
  BoardThemeConfig,
  BoardThemeId,
  CullingTaskDef,
  CullingTaskId,
  EmojiCategory,
  EmojiConfig,
  EmojiId,
  GameModeConfig,
  GameModeId,
  LawDef,
  LawId,
  RevengeCardDef,
  RevengeCardId,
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

  // 4 Distinct Accent Colors (replaces duplicate neon variants; zero hue overlap with the 12 standard colors)
  {
    // Swapped in for Burnt Copper (#C86428), which overlapped Orange (#EA580C, dE00=6.7) and Brown (#9A5226, dE00=11.5)
    id: 'chartreuse-lime',
    name: 'Chartreuse Lime',
    category: 'accent',
    primary: '#C8EB1E',
    light: '#EEFC88',
    dark: '#5E7205',
    rim: '#F4FBC2',
    glow: 'rgba(200, 235, 30, 0.65)',
    boardTint: '#B4D616',
    textOnColor: '#1A2E05',
  },
  {
    id: 'royal-maroon',
    name: 'Royal Maroon',
    category: 'accent',
    primary: '#7A113A',
    light: '#C83E70',
    dark: '#3D071B',
    rim: '#F4B0CB',
    glow: 'rgba(200, 62, 112, 0.6)',
    boardTint: '#8C1644',
    textOnColor: '#FFFFFF',
  },
  {
    id: 'arctic-mint',
    name: 'Arctic Mint',
    category: 'accent',
    primary: '#5FF2C5',
    light: '#C7FDEC',
    dark: '#0E7B5F',
    rim: '#CCFBF1',
    glow: 'rgba(95, 242, 197, 0.65)',
    boardTint: '#2EDBA8',
    textOnColor: '#042F2E',
  },
  {
    id: 'periwinkle-lavender',
    name: 'Periwinkle Lavender',
    category: 'accent',
    primary: '#A594F9',
    light: '#DDD6FE',
    dark: '#4F42A3',
    rim: '#EDE9FE',
    glow: 'rgba(165, 148, 249, 0.65)',
    boardTint: '#8E7BF0',
    textOnColor: '#1E1B4B',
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

export const DEFAULT_FALLBACK_COLOR: TokenColorId = 'red';

export function isValidTokenColorId(color: unknown): color is TokenColorId {
  return (
    typeof color === 'string' &&
    Object.prototype.hasOwnProperty.call(TOKEN_COLOR_MAP, color)
  );
}

export function normalizeTokenColor(
  color: unknown,
  fallback: TokenColorId = DEFAULT_FALLBACK_COLOR
): TokenColorId {
  return isValidTokenColorId(color) ? color : fallback;
}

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
    category: 'classic',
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
  // 3 JJK Vibrant Anime Board Themes
  {
    id: 'shibuya-incident',
    name: 'Shibuya Incident',
    tagline: 'Midnight Tokyo neon veil & magenta-cyan grid',
    category: 'jjk',
    outerBg: 'from-[#2e0654] via-[#13062c] to-[#06091a]',
    boardFrame: 'linear-gradient(135deg, #ff2bd6 0%, #7c3aed 46%, #00f5ff 100%)',
    boardSurface: '#0B061E',
    tileBg: '#160E35',
    tileAltBg: '#201349',
    tileBorder: '#8B5CF6',
    yardInnerBg: '#0D0824',
    safeTileBg: '#2E1065',
    starColor: '#22F0FF',
    centerBg: '#070314',
    accentGold: '#FF4FD8',
    laneBorder: '#00F5FF',
    ambientStyle: 'shibuya',
    isDark: true,
  },
  {
    id: 'infinite-void',
    name: 'Infinite Void',
    tagline: 'Cosmic electric-cyan rings & event-horizon core',
    category: 'jjk',
    outerBg: 'from-[#072056] via-[#040e2e] to-[#01030c]',
    boardFrame: 'linear-gradient(135deg, #e0f2fe 0%, #00e5ff 40%, #3b82f6 78%, #0284c7 100%)',
    boardSurface: '#050C24',
    tileBg: '#0C1B40',
    tileAltBg: '#122658',
    tileBorder: '#38BDF8',
    yardInnerBg: '#06102B',
    safeTileBg: '#0B3B66',
    starColor: '#E0F2FE',
    centerBg: '#00030A',
    accentGold: '#00F0FF',
    laneBorder: '#7DD3FC',
    ambientStyle: 'void',
    isDark: true,
  },
  {
    id: 'malevolent-shrine',
    name: 'Malevolent Shrine',
    tagline: 'Obsidian temple, scarlet slashes & gold torii',
    category: 'jjk',
    outerBg: 'from-[#4f0713] via-[#1c0408] to-[#090103]',
    boardFrame: 'linear-gradient(135deg, #ff1e42 0%, #991b1b 45%, #fbbf24 100%)',
    boardSurface: '#130508',
    tileBg: '#220B10',
    tileAltBg: '#311017',
    tileBorder: '#E11D48',
    yardInnerBg: '#170609',
    safeTileBg: '#4C0D1A',
    starColor: '#FACC15',
    centerBg: '#0A0203',
    accentGold: '#F43F5E',
    laneBorder: '#FB7185',
    ambientStyle: 'shrine',
    isDark: true,
  },
];

export const BOARD_THEME_MAP: Record<BoardThemeId, BoardThemeConfig> = Object.fromEntries(
  BOARD_THEMES.map((t) => [t.id, t])
) as Record<BoardThemeId, BoardThemeConfig>;

export type DomainIntroThemeId = 'malevolent-shrine' | 'infinite-void' | 'shibuya-incident';

export const DOMAIN_INTRO_THEMES: ReadonlySet<BoardThemeId> = new Set<BoardThemeId>([
  'malevolent-shrine',
  'infinite-void',
  'shibuya-incident',
]);

export const DOMAIN_INTRO_GRACE_MS = 8000;

export function isDomainIntroTheme(theme: BoardThemeId | null | undefined): theme is DomainIntroThemeId {
  return Boolean(theme && DOMAIN_INTRO_THEMES.has(theme));
}

export const DEFAULT_QUICK_EMOJI_IDS: readonly EmojiId[] = [
  'laugh',
  'cry',
  'angry',
  'revenge',
  'heart',
];

export const EMOJI_CATEGORIES: ReadonlyArray<{
  id: EmojiCategory;
  label: string;
  icon: string;
}> = [
  { id: 'expressions', label: 'Faces', icon: '😂' },
  { id: 'gestures', label: 'Gestures', icon: '👏' },
  { id: 'extras', label: 'Game & Hype', icon: '🔥' },
];

export const EMOJI_REACTIONS: EmojiConfig[] = [
  // Expressions & Faces (58 — includes default laugh, cry, angry, revenge)
  { id: 'laugh', char: '😂', label: 'Laugh', accent: '#FACC15', category: 'expressions' },
  { id: 'rofl', char: '🤣', label: 'ROFL', accent: '#FACC15', category: 'expressions' },
  { id: 'cry', char: '😭', label: 'Cry', accent: '#38BDF8', category: 'expressions' },
  { id: 'angry', char: '😡', label: 'Angry', accent: '#EF4444', category: 'expressions' },
  { id: 'cursing', char: '🤬', label: 'Rage', accent: '#DC2626', category: 'expressions' },
  { id: 'revenge', char: '😈', label: 'Revenge', accent: '#C026D3', category: 'expressions' },
  { id: 'imp', char: '👿', label: 'Devil', accent: '#9333EA', category: 'expressions' },
  { id: 'smirk', char: '😏', label: 'Smirk', accent: '#F59E0B', category: 'expressions' },
  { id: 'unamused', char: '😒', label: 'Unamused', accent: '#94A3B8', category: 'expressions' },
  { id: 'eyeroll', char: '🙄', label: 'Eye Roll', accent: '#94A3B8', category: 'expressions' },
  { id: 'grimace', char: '😬', label: 'Grimace', accent: '#FBBF24', category: 'expressions' },
  { id: 'open-mouth', char: '😮', label: 'Whoa', accent: '#38BDF8', category: 'expressions' },
  { id: 'astonished', char: '😲', label: 'Shocked', accent: '#F59E0B', category: 'expressions' },
  { id: 'scream', char: '😱', label: 'Panic', accent: '#60A5FA', category: 'expressions' },
  { id: 'mind-blown', char: '🤯', label: 'Mind Blown', accent: '#FB923C', category: 'expressions' },
  { id: 'cold', char: '🥶', label: 'Cold', accent: '#22D3EE', category: 'expressions' },
  { id: 'hot', char: '🥵', label: 'Sweating', accent: '#F97316', category: 'expressions' },
  { id: 'nauseated', char: '🤢', label: 'Sick', accent: '#84CC16', category: 'expressions' },
  { id: 'vomit', char: '🤮', label: 'Barf', accent: '#22C55E', category: 'expressions' },
  { id: 'dizzy', char: '😵‍💫', label: 'Dizzy', accent: '#A855F7', category: 'expressions' },
  { id: 'sleep', char: '😴', label: 'Sleepy', accent: '#818CF8', category: 'expressions' },
  { id: 'yawn', char: '🥱', label: 'Bored', accent: '#94A3B8', category: 'expressions' },
  { id: 'shush', char: '🤫', label: 'Shush', accent: '#FBBF24', category: 'expressions' },
  { id: 'zipper', char: '🤐', label: 'Silent', accent: '#94A3B8', category: 'expressions' },
  { id: 'lying', char: '🤥', label: 'Bluff', accent: '#F59E0B', category: 'expressions' },
  { id: 'clown', char: '🤡', label: 'Clown', accent: '#F43F5E', category: 'expressions' },
  { id: 'skull', char: '💀', label: 'Dead', accent: '#E2E8F0', category: 'expressions' },
  { id: 'skull-bones', char: '☠️', label: 'Eliminated', accent: '#CBD5E1', category: 'expressions' },
  { id: 'ghost', char: '👻', label: 'Ghost', accent: '#E0F2FE', category: 'expressions' },
  { id: 'nerd', char: '🤓', label: 'Genius', accent: '#38BDF8', category: 'expressions' },
  { id: 'cool', char: '😎', label: 'Cool', accent: '#FACC15', category: 'expressions' },
  { id: 'party', char: '🥳', label: 'Party', accent: '#E879F9', category: 'expressions' },
  { id: 'star-struck', char: '🤩', label: 'Hype', accent: '#FACC15', category: 'expressions' },
  { id: 'heart-eyes', char: '😍', label: 'Love It', accent: '#FB7185', category: 'expressions' },
  { id: 'kiss-wink', char: '😘', label: 'Kiss', accent: '#F472B6', category: 'expressions' },
  { id: 'kiss', char: '😗', label: 'Smooch', accent: '#F472B6', category: 'expressions' },
  { id: 'kiss-smile', char: '😙', label: 'Sweet', accent: '#FBBF24', category: 'expressions' },
  { id: 'kiss-closed', char: '😚', label: 'Cute', accent: '#FB7185', category: 'expressions' },
  { id: 'pleading', char: '🥺', label: 'Please', accent: '#FBBF24', category: 'expressions' },
  { id: 'tear-smile', char: '🥲', label: 'Fine', accent: '#38BDF8', category: 'expressions' },
  { id: 'sweat-smile', char: '😅', label: 'Phew', accent: '#38BDF8', category: 'expressions' },
  { id: 'melting', char: '🫠', label: 'Melting', accent: '#FDE047', category: 'expressions' },
  { id: 'salute', char: '🫡', label: 'Respect', accent: '#4ADE80', category: 'expressions' },
  { id: 'thinking', char: '🤔', label: 'Hmm', accent: '#FBBF24', category: 'expressions' },
  { id: 'raised-brow', char: '🤨', label: 'Sus', accent: '#F59E0B', category: 'expressions' },
  { id: 'triumph', char: '😤', label: 'Hmph', accent: '#FB923C', category: 'expressions' },
  { id: 'mad', char: '😠', label: 'Mad', accent: '#EF4444', category: 'expressions' },
  { id: 'weary', char: '😩', label: 'Ugh', accent: '#F59E0B', category: 'expressions' },
  { id: 'tired', char: '😫', label: 'Pain', accent: '#FB7185', category: 'expressions' },
  { id: 'persevere', char: '😣', label: 'Tense', accent: '#F97316', category: 'expressions' },
  { id: 'confounded', char: '😖', label: 'Nooo', accent: '#EF4444', category: 'expressions' },
  { id: 'relieved', char: '😌', label: 'Chill', accent: '#34D399', category: 'expressions' },
  { id: 'angel', char: '😇', label: 'Innocent', accent: '#FDE047', category: 'expressions' },
  { id: 'cowboy', char: '🤠', label: 'Yeehaw', accent: '#F59E0B', category: 'expressions' },
  { id: 'money-mouth', char: '🤑', label: 'Rich', accent: '#22C55E', category: 'expressions' },
  { id: 'hurt', char: '🤕', label: 'Ouch', accent: '#FB7185', category: 'expressions' },
  { id: 'fever', char: '🤒', label: 'Rattled', accent: '#F87171', category: 'expressions' },
  { id: 'sneeze', char: '🤧', label: 'Bless', accent: '#67E8F9', category: 'expressions' },

  // Gestures & Reactions (24)
  { id: 'clap', char: '👏', label: 'Clap', accent: '#FACC15', category: 'gestures' },
  { id: 'raised-hands', char: '🙌', label: 'Yes!', accent: '#FBBF24', category: 'gestures' },
  { id: 'thumbs-up', char: '👍', label: 'Nice', accent: '#34D399', category: 'gestures' },
  { id: 'thumbs-down', char: '👎', label: 'Boo', accent: '#F43F5E', category: 'gestures' },
  { id: 'fist-bump', char: '👊', label: 'Boom', accent: '#F97316', category: 'gestures' },
  { id: 'peace', char: '✌️', label: 'Peace', accent: '#38BDF8', category: 'gestures' },
  { id: 'fingers-crossed', char: '🤞', label: 'Luck', accent: '#FDE047', category: 'gestures' },
  { id: 'love-you', char: '🤟', label: 'Rock On', accent: '#E879F9', category: 'gestures' },
  { id: 'ok-hand', char: '👌', label: 'Perfect', accent: '#4ADE80', category: 'gestures' },
  { id: 'pinched', char: '🤌', label: 'Chef Kiss', accent: '#FBBF24', category: 'gestures' },
  { id: 'handshake', char: '🤝', label: 'GG', accent: '#38BDF8', category: 'gestures' },
  { id: 'pray', char: '🙏', label: 'Pray', accent: '#FDE047', category: 'gestures' },
  { id: 'muscle', char: '💪', label: 'Flex', accent: '#F59E0B', category: 'gestures' },
  { id: 'eyes', char: '👀', label: 'Watching', accent: '#E2E8F0', category: 'gestures' },
  { id: 'heart-hands', char: '🫶', label: 'Respect', accent: '#FB7185', category: 'gestures' },
  { id: 'facepalm', char: '🤦‍♂️', label: 'Facepalm', accent: '#F97316', category: 'gestures' },
  { id: 'shrug', char: '🤷‍♂️', label: 'Shrug', accent: '#94A3B8', category: 'gestures' },
  { id: 'no-good', char: '🙅‍♂️', label: 'Nope', accent: '#EF4444', category: 'gestures' },
  { id: 'raising-hand', char: '🙋‍♂️', label: 'Me Next', accent: '#38BDF8', category: 'gestures' },
  { id: 'kiss-mark', char: '💋', label: 'Kiss Mark', accent: '#F43F5E', category: 'gestures' },
  { id: 'salt', char: '🧂', label: 'Salty', accent: '#E2E8F0', category: 'gestures' },
  { id: 'red-flag', char: '🚩', label: 'Red Flag', accent: '#EF4444', category: 'gestures' },
  { id: 'headstone', char: '🪦', label: 'RIP', accent: '#94A3B8', category: 'gestures' },
  { id: 'masks', char: '🎭', label: 'Drama', accent: '#C084FC', category: 'gestures' },

  // Game & Hype Extras (27 — includes default heart)
  { id: 'heart', char: '❤️', label: 'Heart', accent: '#FB7185', category: 'extras' },
  { id: 'fire', char: '🔥', label: 'Fire', accent: '#F97316', category: 'extras' },
  { id: 'collision', char: '💥', label: 'Bang!', accent: '#F43F5E', category: 'extras' },
  { id: 'zap', char: '⚡', label: 'Lightning', accent: '#FDE047', category: 'extras' },
  { id: 'crown', char: '👑', label: 'Crown', accent: '#FACC15', category: 'extras' },
  { id: 'trophy', char: '🏆', label: 'Trophy', accent: '#FBBF24', category: 'extras' },
  { id: 'target', char: '🎯', label: 'Sniped', accent: '#EF4444', category: 'extras' },
  { id: 'dice', char: '🎲', label: 'Roll', accent: '#E2E8F0', category: 'extras' },
  { id: 'bomb', char: '💣', label: 'Bomb', accent: '#FB7185', category: 'extras' },
  { id: 'swords', char: '⚔️', label: 'Duel', accent: '#CBD5E1', category: 'extras' },
  { id: 'shield', char: '🛡️', label: 'Shield', accent: '#38BDF8', category: 'extras' },
  { id: 'gem', char: '💎', label: 'Diamond', accent: '#22D3EE', category: 'extras' },
  { id: 'rocket', char: '🚀', label: 'Rocket', accent: '#FB923C', category: 'extras' },
  { id: 'tada', char: '🎉', label: 'Celebrate', accent: '#E879F9', category: 'extras' },
  { id: 'hundred', char: '💯', label: '100', accent: '#EF4444', category: 'extras' },
  { id: 'sparkles', char: '✨', label: 'Sparkles', accent: '#FDE047', category: 'extras' },
  { id: 'broken-heart', char: '💔', label: 'Heartbreak', accent: '#F43F5E', category: 'extras' },
  { id: 'heart-fire', char: '❤️‍🔥', label: 'Burn', accent: '#F97316', category: 'extras' },
  { id: 'ice', char: '🧊', label: 'Icy', accent: '#67E8F9', category: 'extras' },
  { id: 'tornado', char: '🌪️', label: 'Chaos', accent: '#94A3B8', category: 'extras' },
  { id: 'clover', char: '🍀', label: 'Lucky', accent: '#22C55E', category: 'extras' },
  { id: 'snake', char: '🐍', label: 'Snake', accent: '#4ADE80', category: 'extras' },
  { id: 'goat', char: '🐐', label: 'GOAT', accent: '#FDE047', category: 'extras' },
  { id: 'fox', char: '🦊', label: 'Sly', accent: '#FB923C', category: 'extras' },
  { id: 'dragon', char: '🐉', label: 'Dragon', accent: '#34D399', category: 'extras' },
  { id: 'pizza', char: '🍕', label: 'Pizza', accent: '#FBBF24', category: 'extras' },
  { id: 'coffee', char: '☕', label: 'Coffee', accent: '#C87D4B', category: 'extras' },
];

export const EMOJI_MAP: Record<string, EmojiConfig> = Object.fromEntries(
  EMOJI_REACTIONS.map((e) => [e.id, e])
);

export function isValidEmojiId(id: unknown): id is EmojiId {
  return typeof id === 'string' && Object.prototype.hasOwnProperty.call(EMOJI_MAP, id);
}

/**
 * Guarantees strictly 5 unique valid emoji IDs, preserving valid entries in order
 * and filling any missing/invalid/duplicate slots from defaults.
 */
export function normalizeQuickEmojis(ids: unknown): EmojiId[] {
  const result: EmojiId[] = [];
  const seen = new Set<EmojiId>();
  if (Array.isArray(ids)) {
    for (const raw of ids) {
      if (isValidEmojiId(raw) && !seen.has(raw)) {
        result.push(raw);
        seen.add(raw);
        if (result.length === 5) return result;
      }
    }
  }
  for (const fallback of DEFAULT_QUICK_EMOJI_IDS) {
    if (!seen.has(fallback)) {
      result.push(fallback);
      seen.add(fallback);
      if (result.length === 5) return result;
    }
  }
  for (const entry of EMOJI_REACTIONS) {
    if (!seen.has(entry.id)) {
      result.push(entry.id);
      seen.add(entry.id);
      if (result.length === 5) return result;
    }
  }
  return result;
}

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

export const JJK_AVATARS: DefaultAvatarMeta[] = [
  { id: 'jjk-gojo', name: 'Gojo', bg: '#0284C7' },
  { id: 'jjk-sukuna', name: 'Sukuna', bg: '#BE123C' },
  { id: 'jjk-yuji', name: 'Yuji', bg: '#2563EB' },
  { id: 'jjk-megumi', name: 'Megumi', bg: '#0E7490' },
  { id: 'jjk-toji', name: 'Toji', bg: '#065F46' },
  { id: 'jjk-naoya', name: 'Naoya', bg: '#B45309' },
  { id: 'jjk-maki', name: 'Maki', bg: '#047857' },
  { id: 'jjk-nobara', name: 'Nobara', bg: '#BE185D' },
  { id: 'jjk-kenjaku', name: 'Kenjaku', bg: '#6D28D9' },
];

export const ALL_AVATARS: DefaultAvatarMeta[] = [...JJK_AVATARS, ...DEFAULT_AVATARS];

export const GAME_MODES: GameModeConfig[] = [
  {
    id: 'classic',
    name: 'Classic Ludo',
    shortName: 'Classic',
    tagline: 'Timeless royal race to Home with cuts & safe stars',
    availability: 'both',
    implemented: true,
    minPlayers: 2,
    maxPlayers: 4,
    accentHex: '#FBBF24',
    badgeClass: 'from-amber-400/30 to-yellow-500/20 border-amber-300/70 text-amber-100',
    icon: 'crown',
    playerReqLabel: '2–4 Players',
    botRules: 'Offline fills optional seats with smart bots; Online is human-only (2–4 players).',
    exactRules: [
      'Roll a 6 to exit your yard and earn a bonus roll.',
      'Rolling three 6s in a row forfeits your turn immediately.',
      'Landing on an opponent on a non-safe tile cuts them back to base and grants a bonus roll.',
      '8 squares (4 starts + 4 stars) are Safe Zones where tokens cannot be cut.',
      'Exact roll required to reach the center Home triangle (step 56). First to bring all 4 home wins!',
      'Optional 1-Open Rescue (Once): when enabled at setup/room creation, a player stuck with 0 tokens out on the board may roll a 1 ONCE per match to exit base (no bonus roll).',
    ],
    howToPlay: [
      'Tap the glowing dice on your turn to roll.',
      'Tap any pulsing token to move (single-option moves auto-play for speed).',
      'Guard your leading tokens on Star squares while hunting opponents behind you.',
    ],
  },
  {
    id: 'reverse-cursed',
    name: 'Reverse Cursed',
    shortName: 'Reverse',
    tagline: 'Dice -6 to +6, Cursed Freeze (0), Runes & Toll Shortcut',
    availability: 'both',
    implemented: true,
    minPlayers: 2,
    maxPlayers: 4,
    accentHex: '#C084FC',
    badgeClass: 'from-fuchsia-500/30 to-purple-700/30 border-fuchsia-400/70 text-fuchsia-100',
    icon: 'flip',
    playerReqLabel: '2–4 Players',
    botRules: 'Smart bots offline hunt cuts to unlock the toll, freeze the leader on 0, and take the shortcut.',
    exactRules: [
      '13-outcome die: -6 to +6 including 0! Positive rolls glow gold/white, negative glow crimson/purple, 0 glows cracked dark void.',
      'Both +6 and -6 release a token from base and grant a bonus roll (3 consecutive ±6s forfeit turn).',
      'Negative rolls move tokens backward around the 52-tile track, behind start, AND backward out of your home lane.',
      'Cursed Toll Shortcut: move 3+ tiles behind start (≥ 3 back), then move forward to enter your home lane directly ONLY if you have made at least 1 cut (cutsMade ≥ 1).',
      'Rolling 0 triggers Cursed Freeze: you have 6 seconds to tap any opponent token on the main track to freeze it in cursed chains for 1 turn (auto-skips if none on track).',
      '4 symmetrical Cursed Rune tiles flip the sign of your very next roll (e.g. -5 → +5, +6 → -6).',
      'Backward landing cuts opponents normally (triggers attacker custom cut sound, crimson/purple slash flash, bonus roll, and cutsMade + 1).',
    ],
    howToPlay: [
      'Check your Cursed Toll badge on your player pod: Locked until you cut 1 opponent!',
      'Land on glowing purple Rune tiles to invert your next roll—perfect for turning negatives into breakthroughs.',
      'When you roll 0, tap a highlighted enemy token on the main track before the 6s timer expires.',
    ],
  },
  {
    id: 'tag-team-2v2',
    name: '2v2 Tag-Team',
    shortName: '2v2 Team',
    tagline: 'Opposite corners ally! Team blockades & Partner Carry',
    availability: 'both',
    implemented: true,
    minPlayers: 4,
    maxPlayers: 4,
    strictPlayerCount: 4,
    accentHex: '#38BDF8',
    badgeClass: 'from-sky-400/30 to-cyan-600/25 border-sky-300/70 text-sky-100',
    icon: 'users',
    playerReqLabel: 'Strictly 4 Players (2 vs 2)',
    botRules: 'Offline auto-fills empty slots with smart bots up to 4. Online strictly requires 4 human players.',
    exactRules: [
      'Opposite corners are teammates: Team A (Seats 0 + 2) vs Team B (Seats 1 + 3).',
      'No Friendly Fire: teammates can share a tile and never cut each other.',
      'Team Blockade: 2 or more tokens from the same team on one outer tile block opponents from cutting OR passing through that tile!',
      'Partner Carry: once you finish all 4 of your own tokens, your turns continue and you roll & move your teammate’s remaining tokens.',
      'First team to bring all 8 combined tokens Home wins together!',
    ],
    howToPlay: [
      'Coordinate with your opposite-corner partner (Seats 0+2 or 1+3) using voice chat or chat.',
      'Stack 2 team tokens on key chokepoints to erect a glowing Team Blockade wall.',
      'Even after finishing early, keep rolling strong to carry your teammate across the finish line.',
    ],
  },
  {
    id: 'culling',
    name: 'Culling Mode',
    shortName: 'Culling',
    tagline: 'Public sabotage tasks & evolving Rule Decree laws (max 5)',
    availability: 'both',
    implemented: true,
    minPlayers: 2,
    maxPlayers: 4,
    accentHex: '#FB7185',
    badgeClass: 'from-rose-500/30 to-red-700/30 border-rose-400/75 text-rose-100',
    icon: 'scroll',
    playerReqLabel: '2–4 Players',
    botRules: 'Bots offline play tactically toward tasks and auto-pick or repeal Laws during Rule Decree.',
    exactRules: [
      'Each player has 1 PUBLIC Culling Task pinned visibly under their avatar—opponents can read and sabotage it!',
      'Task Pool: First Blood, Double Deployment, Star Chaser, Predator, Survivor, Breach, and Hat Trick.',
      'Completing a task triggers a 10s Rule Decree popup with 3 random Laws (+ Law of Repeal once ≥ 1 law is active) and deals a fresh task.',
      '12 Laws: Easy Entry (exit on 1 or 6), Overdrive (1→6), Reversal (odds backward), Double Pace (double steps), Rush (8s timer), No Mercy (stars disabled), Bloodshed (cuts = 2 bonus rolls), Ceasefire (no cuts for 3 rounds), 19-Day Curse (3-turn drought = -5 tiles), Underdog (cut leader = deploy free), Shifting Colonies (swap 2 farthest every 4 rounds), and Repeal (remove 1 law).',
      'Max 5 active laws! Enacting a 6th lets you replace an older law. Conflict resolution: Ceasefire overrides Bloodshed; Overdrive applies before Reversal & Double Pace.',
    ],
    howToPlay: [
      'Watch every opponent’s pinned task chip and block their stars, cuts, or escapes!',
      'Tap the Laws button in the top HUD anytime to inspect active rules, timers, and drought counters.',
      'React fast during the 10s Rule Decree banner—stack synergies that favor your board state.',
    ],
  },
  {
    id: 'gamble',
    name: 'Gamble Mode',
    shortName: 'Gamble',
    tagline: 'Mandatory 1–6 bets & secret weighted dice odds',
    availability: 'online-only',
    implemented: true,
    minPlayers: 2,
    maxPlayers: 4,
    accentHex: '#34D399',
    badgeClass: 'from-emerald-500/25 to-teal-700/25 border-emerald-400/60 text-emerald-100',
    icon: 'coins',
    playerReqLabel: '2–4 Human Players (Online Only)',
    botRules: 'Online Only — No bots allowed.',
    exactRules: [
      'Mandatory Bet Before Every Roll (including bonus rolls): every non-rolling player must bet 1–6 within 6 seconds (timeout auto-places a random bet).',
      'Hidden server-side dice weights start at [1,1,1,1,1,1] per player and are NEVER revealed to clients.',
      'Right Guess (Jackpot): casino chime + 6s popup for the winner to pick 1 number (1–6) on their OWN dice to double (timeout defaults to 6).',
      'Wrong Guess: server silently halves 1 random number (1–6) on that bettor’s OWN dice.',
      'All buffs/nerfs earned while waiting stack multiplicatively until the player’s own roll, then reset back to [1,1,1,1,1,1].',
    ],
    howToPlay: [
      'Watch opponents roll and place fast 1–6 bets before the 6s timer expires.',
      'When you hit Jackpot, secretly double a clutch number (like 6 to exit base or the exact cut roll).',
      'Your odds reset right after you roll, so ride your stacked luck wisely!',
    ],
  },
  {
    id: 'revenge',
    name: 'Revenge Mode',
    shortName: 'Revenge',
    tagline: 'Nemesis Marks & secret single-use Revenge cards',
    availability: 'online-only',
    implemented: true,
    minPlayers: 2,
    maxPlayers: 4,
    accentHex: '#F97316',
    badgeClass: 'from-orange-500/25 to-amber-700/25 border-orange-400/60 text-orange-100',
    icon: 'flame',
    playerReqLabel: '2–4 Human Players (Online Only)',
    botRules: 'Online Only — No bots allowed.',
    exactRules: [
      'Nemesis Mark: when an opponent cuts you, a glowing bright-red Revenge Mark locks onto that exact killer token.',
      'Cutting your marked killer token triggers SWEET REVENGE (banner + screen shake + bonus roll + 1 free token exit from base).',
      'Secret Revenge Cards (max 2 held; opponents only see count): every time you are cut, secretly draw Swap, Shield, Snatch, or Push Back.',
      'Swap trades positions with any enemy token on the main track. Shield makes 1 token uncuttable for 2 full rounds (even off stars).',
      'Snatch opens a 3s interrupt right after an opponent rolls so you can steal their dice and move your own token instead! Push Back knocks any enemy token back 4 tiles.',
    ],
    howToPlay: [
      'Track glowing red Nemesis Marks and hunt down the exact token that cut you.',
      'Save Snatch for an opponent’s clutch 6, or use Shield before crossing exposed danger zones.',
      'Click any card in your secret hand during your turn (or tap SNATCH! during the 3s window).',
    ],
  },
  {
    id: 'board-chaos',
    name: 'Board Chaos',
    shortName: 'Chaos',
    tagline: 'Invisible mines, Bounty Crowns & Sudden Death',
    availability: 'online-only',
    implemented: true,
    minPlayers: 2,
    maxPlayers: 4,
    accentHex: '#E879F9',
    badgeClass: 'from-pink-500/25 to-purple-700/25 border-pink-400/60 text-pink-100',
    icon: 'zap',
    playerReqLabel: '2–4 Human Players (Online Only)',
    botRules: 'Online Only — No bots allowed.',
    exactRules: [
      'Invisible Mines: each player gets 2 secret mines per match to drop on any non-safe tile they stand on or just passed over (visible ONLY to owner).',
      'Stepping on an enemy mine explodes, plays the trap-setter’s custom cut sound, and blasts the victim back 6 tiles (or to base if within 6 tiles of start).',
      'Bounty Crown: every 5 full rounds, a glowing crown locks onto the leader’s farthest main-track token. Cutting it teleports 1 of your own tokens straight to your home-lane entrance.',
      'Sudden Death: the instant ANY player puts 2 tokens into home, safe star tiles crack & vanish 1 by 1 each round, turn timer drops from 15s to 7s, and BGM speeds up slightly!',
    ],
    howToPlay: [
      'Drop your 2 secret mines on high-traffic corridors right behind opponents or near entrances.',
      'Watch the leader’s Bounty Crown token for a massive home-lane teleport shortcut.',
      'Once Sudden Death starts, move fast—turns drop to 7 seconds and stars disappear every round!',
    ],
  },
  {
    id: 'liars-dice',
    name: "Liar's Dice",
    shortName: "Liar's",
    tagline: 'Hidden rolls, bluffs & 3s CALL BLUFF! showdowns',
    availability: 'online-only',
    implemented: true,
    minPlayers: 2,
    maxPlayers: 4,
    accentHex: '#60A5FA',
    badgeClass: 'from-blue-500/25 to-indigo-700/25 border-blue-400/60 text-blue-100',
    icon: 'dices',
    playerReqLabel: '2–4 Human Players (Online Only)',
    botRules: 'Online Only — No bots allowed.',
    exactRules: [
      'Private Roll: the server reveals the true rolled die (1–6) ONLY to the active player; opponents see a glowing ? die.',
      'Declare & Move: claim ANY number (1–6)—truth or lie—and move a token by that claimed distance.',
      '3-Second CALL BLUFF! Window: opponents have 3s to call bluff (first click resolves). If nobody calls, the move stands (claiming 6 still grants a bonus roll).',
      'Caught Lying: exposes true die with alarm SFX, cuts the liar’s moving token straight back to base, and plays the caller’s custom cut sound!',
      'False Accusation (Truth): move stands, and the accuser’s farthest token on the main track is sent straight back to base (or they lose their next turn if none on track).',
    ],
    howToPlay: [
      'Sell small lies early or bluff a 6 to escape base—then mix in honest plays to punish callers!',
      'Listen on voice chat for hesitation before hitting CALL BLUFF! during the 3-second showdown.',
      'If a claim cannot legally move any token, adjust your claim number or pass with that claim.',
    ],
  },
];

export const GAME_MODE_MAP: Record<GameModeId, GameModeConfig> = Object.fromEntries(
  GAME_MODES.map((m) => [m.id, m])
) as Record<GameModeId, GameModeConfig>;

export const CULLING_TASKS: CullingTaskDef[] = [
  {
    id: 'first-blood',
    title: 'First Blood',
    shortLabel: 'Cut 1',
    description: 'Cut 1 opponent token on the track.',
    target: 1,
  },
  {
    id: 'double-deploy',
    title: 'Double Deployment',
    shortLabel: '2 Out',
    description: 'Have 2 tokens out of base at once.',
    target: 2,
  },
  {
    id: 'star-chaser',
    title: 'Star Chaser',
    shortLabel: '2 Stars',
    description: 'Land on 2 Star tiles.',
    target: 2,
  },
  {
    id: 'predator',
    title: 'Predator',
    shortLabel: 'Stalk 1-3',
    description: 'Land 1–3 tiles behind an opponent.',
    target: 1,
  },
  {
    id: 'survivor',
    title: 'Survivor',
    shortLabel: '2 Rds Safe',
    description: 'Stay off safe tiles for 2 full rounds without getting cut.',
    target: 2,
  },
  {
    id: 'breach',
    title: 'Breach',
    shortLabel: 'Home Lane',
    description: 'Enter your colored home stretch lane.',
    target: 1,
  },
  {
    id: 'hat-trick',
    title: 'Hat Trick',
    shortLabel: 'Two 6s',
    description: 'Roll two 6s while this task is active.',
    target: 2,
  },
];

export const CULLING_TASK_MAP: Record<CullingTaskId, CullingTaskDef> = Object.fromEntries(
  CULLING_TASKS.map((t) => [t.id, t])
) as Record<CullingTaskId, CullingTaskDef>;

export const CULLING_LAWS: LawDef[] = [
  {
    id: 'law-easy-entry',
    name: 'Law of Easy Entry',
    shortDesc: 'Exit base on 1 or 6',
    description: 'Tokens can leave the home yard on either a 1 or a 6 (only 6 gives bonus roll).',
    accentHex: '#34D399',
  },
  {
    id: 'law-overdrive',
    name: 'Law of Overdrive',
    shortDesc: 'Every 1 becomes 6',
    description: 'Every 1 rolled transforms into a 6! Evaluates before Reversal & Double Pace.',
    accentHex: '#FBBF24',
  },
  {
    id: 'law-reversal',
    name: 'Law of Reversal',
    shortDesc: 'Odd rolls go backward',
    description: 'Odd effective rolls (1, 3, 5) move tokens backward along the track and out of home lane.',
    accentHex: '#C084FC',
  },
  {
    id: 'law-double-pace',
    name: 'Law of Double Pace',
    shortDesc: 'Double steps per roll',
    description: 'Moves count as double steps (dice × 2). Exact step count still required to reach Home.',
    accentHex: '#38BDF8',
  },
  {
    id: 'law-rush',
    name: 'Law of Rush',
    shortDesc: '8s turn timer',
    description: 'Each turn has an 8-second countdown! Expiring auto-rolls or plays a legal move.',
    accentHex: '#FB923C',
  },
  {
    id: 'law-no-mercy',
    name: 'Law of No Mercy',
    shortDesc: 'Safe stars disabled',
    description: 'All 4 Star safe squares lose protection—opponents can cut you there! (Ceasefire overrides.)',
    accentHex: '#EF4444',
  },
  {
    id: 'law-bloodshed',
    name: 'Law of Bloodshed',
    shortDesc: 'Cuts give 2 bonus rolls',
    description: 'Cutting an opponent awards 2 consecutive bonus rolls instead of 1 (overridden by Ceasefire).',
    accentHex: '#F43F5E',
  },
  {
    id: 'law-ceasefire',
    name: 'Law of Ceasefire',
    shortDesc: 'No cuts for 3 rounds',
    description: 'All captures are suspended for 3 full rounds! Overrides Bloodshed and No Mercy.',
    accentHex: '#22D3EE',
  },
  {
    id: 'law-19-day-curse',
    name: 'Law of 19-Day Curse',
    shortDesc: '3-turn drought = -5 tiles',
    description: 'Going 3 consecutive turns without a cut or star landing pushes your farthest token back 5 tiles.',
    accentHex: '#A855F7',
  },
  {
    id: 'law-underdog',
    name: 'Law of Underdog',
    shortDesc: 'Cut leader = deploy 1 free',
    description: 'Cutting the 1st-place player deploys 1 token from your yard onto Start for free!',
    accentHex: '#4ADE80',
  },
  {
    id: 'law-shifting-colonies',
    name: 'Law of Shifting Colonies',
    shortDesc: 'Swap 2 farthest every 4 rds',
    description: 'Every 4 rounds, the 2 farthest tokens on the outer track swap positions instantly!',
    accentHex: '#F472B6',
  },
  {
    id: 'law-of-repeal',
    name: 'Law of Repeal',
    shortDesc: 'Remove 1 active law',
    description: 'Abolish 1 currently active law from the Rule Deck (appears when ≥ 1 law is active).',
    accentHex: '#E2E8F0',
    isRepeal: true,
  },
];

export const CULLING_LAW_MAP: Record<LawId, LawDef> = Object.fromEntries(
  CULLING_LAWS.map((l) => [l.id, l])
) as Record<LawId, LawDef>;

export const REVENGE_CARDS: RevengeCardDef[] = [
  {
    id: 'swap',
    name: 'Swap',
    shortDesc: 'Trade tile with opponent',
    description: 'Trade board positions between 1 of your main-track tokens and any opponent token on the main track.',
    accentHex: '#38BDF8',
  },
  {
    id: 'shield',
    name: 'Shield',
    shortDesc: 'Uncuttable for 2 rounds',
    description: 'Wrap 1 of your tokens in a protective barrier making it uncuttable for 2 full rounds (even off stars).',
    accentHex: '#FBBF24',
  },
  {
    id: 'snatch',
    name: 'Snatch',
    shortDesc: 'Steal opponent roll (3s)',
    description: 'Interrupt within 3 seconds right after an opponent rolls to steal their dice result and move your own token!',
    accentHex: '#C084FC',
  },
  {
    id: 'push-back',
    name: 'Push Back',
    shortDesc: 'Knock enemy back 4 tiles',
    description: 'Blast any opponent token on the main track backward by 4 tiles.',
    accentHex: '#FB7185',
  },
];

export const REVENGE_CARD_MAP: Record<RevengeCardId, RevengeCardDef> = Object.fromEntries(
  REVENGE_CARDS.map((c) => [c.id, c])
) as Record<RevengeCardId, RevengeCardDef>;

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
/** 4 symmetrical non-safe outer track tiles for Reverse Cursed Ludo's sign-flipping Cursed Runes */
export const CURSED_RUNE_TRACK_INDICES = new Set<number>([4, 17, 30, 43]);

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
