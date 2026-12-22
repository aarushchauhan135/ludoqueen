import type React from 'react';
import type { Socket } from 'socket.io-client';
import type { GameModeId } from '@shared/types';

export const ModSettingsSection: React.FC | null = null;
export const ModDiceStrip: React.FC<{
  visible: boolean;
  isOnline: boolean;
  gameMode: GameModeId;
  consecutiveSixes: number;
  hasSignFlip: boolean;
}> | null = null;
export const ModSocketSync: React.FC<{
  socket: Socket | null;
  roomCode: string | null;
  gameTurnSeq: number | null;
}> | null = null;

export const consumeOfflineQueuedRoll = (_gameMode: GameModeId): number | undefined => undefined;
export const handleOwnOnlineRollConsumed = (): void => {};
