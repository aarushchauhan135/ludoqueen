import { useSyncExternalStore } from 'react';
import type { Socket } from 'socket.io-client';
import type { GameModeId } from '@shared/types';

const STORAGE_KEY = 'ludo_queen_mod_v1';

interface PersistedModPrefs {
  modKey: string;
  enabled: boolean;
  pin: boolean;
}

export interface ModStoreState {
  modKey: string;
  enabled: boolean;
  pin: boolean;
  armed: boolean;
  verifying: boolean;
  queuedRoll: number | null;
}

function loadPrefs(): PersistedModPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { modKey: '', enabled: false, pin: false };
    const parsed = JSON.parse(raw) as Partial<PersistedModPrefs>;
    return {
      modKey: typeof parsed.modKey === 'string' ? parsed.modKey : '',
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : false,
      pin: typeof parsed.pin === 'boolean' ? parsed.pin : false,
    };
  } catch {
    return { modKey: '', enabled: false, pin: false };
  }
}

function savePrefs(prefs: PersistedModPrefs): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

function isValidRollForMode(value: number, gameMode: GameModeId): boolean {
  if (!Number.isInteger(value)) return false;
  if (gameMode === 'reverse-cursed') return value >= -6 && value <= 6;
  return value >= 1 && value <= 6;
}

const initialPrefs = loadPrefs();
let state: ModStoreState = {
  modKey: initialPrefs.modKey,
  enabled: initialPrefs.enabled,
  pin: initialPrefs.pin,
  armed: false,
  verifying: false,
  queuedRoll: null,
};

let activeSocket: Socket | null = null;
let requestNonce = 0;
const listeners = new Set<() => void>();

function emitChange(): void {
  listeners.forEach((fn) => fn());
}

function updateState(patch: Partial<ModStoreState>, persist = false): void {
  state = { ...state, ...patch };
  if (persist) {
    savePrefs({
      modKey: state.modKey,
      enabled: state.enabled,
      pin: state.pin,
    });
  }
  emitChange();
}

export function subscribeModState(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getModState(): ModStoreState {
  return state;
}

export function useModState(): ModStoreState {
  return useSyncExternalStore(subscribeModState, getModState, getModState);
}

export function setActiveModSocket(socket: Socket | null): void {
  activeSocket = socket;
}

export function setModKeyValue(rawKey: string): void {
  const nextKey = rawKey.trim();
  if (nextKey === state.modKey) return;
  requestNonce += 1;
  updateState({ modKey: nextKey, armed: false, verifying: false, queuedRoll: null }, true);
}

export function verifyModKey(overrideKey?: string): void {
  const key = (overrideKey ?? state.modKey).trim();
  if (key !== state.modKey) {
    updateState({ modKey: key, armed: false, queuedRoll: null }, true);
  }
  if (!key || !activeSocket?.connected) {
    updateState({ armed: false, verifying: false });
    return;
  }

  const nonce = ++requestNonce;
  updateState({ verifying: true });

  const timer = window.setTimeout(() => {
    if (requestNonce === nonce) {
      updateState({ armed: false, verifying: false });
    }
  }, 1800);

  activeSocket.emit(
    'mod:setNextRoll',
    { key, value: null, pin: false },
    (res?: { ok?: boolean }) => {
      window.clearTimeout(timer);
      if (requestNonce !== nonce) return;
      if (res?.ok) {
        updateState({ armed: true, verifying: false, queuedRoll: null });
      } else {
        updateState({ armed: false, verifying: false });
      }
    }
  );
}

export function setModEnabled(nextEnabled: boolean): void {
  if (!nextEnabled) {
    const key = state.modKey;
    requestNonce += 1;
    updateState({ enabled: false, queuedRoll: null, verifying: false }, true);
    if (activeSocket?.connected && key) {
      activeSocket.emit('mod:setNextRoll', { key, value: null, pin: false });
    }
    return;
  }
  updateState({ enabled: true }, true);
}

export function setModPin(nextPin: boolean): void {
  const curQueued = state.queuedRoll;
  updateState({ pin: nextPin }, true);
  if (curQueued !== null && activeSocket?.connected && state.modKey && state.armed) {
    const nonce = ++requestNonce;
    activeSocket.emit(
      'mod:setNextRoll',
      { key: state.modKey, value: curQueued, pin: nextPin },
      (res?: { ok?: boolean }) => {
        if (requestNonce !== nonce) return;
        if (!res?.ok) {
          updateState({ armed: false, queuedRoll: null });
        }
      }
    );
  }
}

export function selectModRoll(
  value: number | null,
  isOnline: boolean,
  gameMode: GameModeId
): void {
  const target = value !== null && value === state.queuedRoll ? null : value;
  if (target !== null && !isValidRollForMode(target, gameMode)) return;

  if (!isOnline) {
    updateState({ queuedRoll: target });
    return;
  }

  if (target === null) {
    const key = state.modKey;
    requestNonce += 1;
    updateState({ queuedRoll: null });
    if (activeSocket?.connected && key) {
      activeSocket.emit('mod:setNextRoll', { key, value: null, pin: false });
    }
    return;
  }

  if (!activeSocket?.connected || !state.modKey) {
    return;
  }

  const nonce = ++requestNonce;
  const timer = window.setTimeout(() => {
    if (requestNonce === nonce) {
      updateState({ armed: false });
    }
  }, 1800);

  activeSocket.emit(
    'mod:setNextRoll',
    { key: state.modKey, value: target, pin: state.pin },
    (res?: { ok?: boolean }) => {
      window.clearTimeout(timer);
      if (requestNonce !== nonce) return;
      if (res?.ok) {
        updateState({ armed: true, queuedRoll: target });
      } else {
        updateState({ armed: false });
      }
    }
  );
}

export function consumeOfflineQueuedRoll(gameMode: GameModeId): number | undefined {
  if (!state.enabled || state.queuedRoll === null) return undefined;
  const val = state.queuedRoll;
  if (!isValidRollForMode(val, gameMode)) return undefined;
  if (!state.pin) {
    updateState({ queuedRoll: null });
  }
  return val;
}

export function handleOwnOnlineRollConsumed(): void {
  if (!state.pin && state.queuedRoll !== null) {
    updateState({ queuedRoll: null });
  }
}

export function handleModSocketDisconnected(): void {
  requestNonce += 1;
  if (state.armed || state.verifying || state.queuedRoll !== null) {
    updateState({ armed: false, verifying: false, queuedRoll: null });
  }
}

export function clearModQueuedRoll(): void {
  if (state.queuedRoll !== null) {
    updateState({ queuedRoll: null });
  }
}
