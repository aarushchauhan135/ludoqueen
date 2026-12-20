import { normalizeQuickEmojis, normalizeTokenColor } from '@shared/constants';
import type { AudioSettings, EmojiId, PlayerProfile } from '@shared/types';

const KEYS = {
  PLAYER_ID: 'ludo_queen_player_id',
  PROFILE: 'ludo_queen_profile_v1',
  AUDIO: 'ludo_queen_audio_v1',
  QUICK_EMOJIS: 'ludo_queen_quick_emojis_v1',
};

export function getOrCreatePlayerId(): string {
  try {
    const existing = localStorage.getItem(KEYS.PLAYER_ID);
    if (existing) return existing;
    const fresh =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `lq-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(KEYS.PLAYER_ID, fresh);
    return fresh;
  } catch {
    return `lq-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

export const DEFAULT_PROFILE: PlayerProfile = {
  username: `Queen${Math.floor(100 + Math.random() * 899)}`,
  avatar: 'avatar-1',
  preferredColor: 'red',
  preferredShape: 'crown',
  preferredTheme: 'royal-classic',
};

export function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(KEYS.PROFILE);
    if (!raw) {
      localStorage.setItem(KEYS.PROFILE, JSON.stringify(DEFAULT_PROFILE));
      return DEFAULT_PROFILE;
    }
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const preferredColor = normalizeTokenColor(
      parsed.preferredColor,
      DEFAULT_PROFILE.preferredColor
    );
    const profile: PlayerProfile = {
      username: parsed.username || DEFAULT_PROFILE.username,
      avatar: parsed.avatar || 'avatar-1',
      preferredColor,
      preferredShape: parsed.preferredShape || 'crown',
      preferredTheme: parsed.preferredTheme || 'royal-classic',
    };
    if (parsed.preferredColor !== preferredColor) {
      localStorage.setItem(KEYS.PROFILE, JSON.stringify(profile));
    }
    return profile;
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(KEYS.PROFILE, JSON.stringify(profile));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  bgmEnabled: true,
  bgmVolume: 0.35,
  sfxVolume: 0.85,
  customCutSound: null,
  domainIntrosEnabled: true,
};

export function loadAudioSettings(): AudioSettings {
  try {
    const raw = localStorage.getItem(KEYS.AUDIO);
    if (!raw) return DEFAULT_AUDIO_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AudioSettings>;
    return {
      bgmEnabled: typeof parsed.bgmEnabled === 'boolean' ? parsed.bgmEnabled : true,
      bgmVolume: typeof parsed.bgmVolume === 'number' ? parsed.bgmVolume : 0.35,
      sfxVolume: typeof parsed.sfxVolume === 'number' ? parsed.sfxVolume : 0.85,
      customCutSound: parsed.customCutSound ?? null,
      domainIntrosEnabled:
        typeof parsed.domainIntrosEnabled === 'boolean' ? parsed.domainIntrosEnabled : true,
    };
  } catch {
    return DEFAULT_AUDIO_SETTINGS;
  }
}

export function saveAudioSettings(settings: AudioSettings): void {
  try {
    localStorage.setItem(KEYS.AUDIO, JSON.stringify(settings));
  } catch (err) {
    console.warn('Could not persist audio settings (likely storage quota):', err);
  }
}

export function loadQuickEmojis(): EmojiId[] {
  try {
    const raw = localStorage.getItem(KEYS.QUICK_EMOJIS);
    if (!raw) return normalizeQuickEmojis(null);
    const parsed = JSON.parse(raw) as unknown;
    const normalized = normalizeQuickEmojis(parsed);
    if (
      !Array.isArray(parsed) ||
      parsed.length !== 5 ||
      parsed.some((id, idx) => id !== normalized[idx])
    ) {
      localStorage.setItem(KEYS.QUICK_EMOJIS, JSON.stringify(normalized));
    }
    return normalized;
  } catch {
    return normalizeQuickEmojis(null);
  }
}

export function saveQuickEmojis(ids: EmojiId[]): void {
  try {
    localStorage.setItem(KEYS.QUICK_EMOJIS, JSON.stringify(normalizeQuickEmojis(ids)));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

/**
 * Auto-crops any uploaded avatar image to a centered square 160x160 compressed thumbnail.
 */
export async function compressAvatarImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (PNG, JPG, WebP).');
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to decode image file.'));
      el.src = objectUrl;
    });

    const size = 160;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unsupported');

    const minSide = Math.min(img.width, img.height);
    const sx = (img.width - minSide) / 2;
    const sy = (img.height - minSide) / 2;

    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
