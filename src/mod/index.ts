import type React from 'react';
import type { Socket } from 'socket.io-client';
import type { GameModeId } from '@shared/types';
import ModDiceStripImpl from './ModDiceStrip';
import ModSettingsSectionImpl from './ModSettingsSection';
import ModSocketSyncImpl from './ModSocketSync';

export const ModSettingsSection: React.FC | null = ModSettingsSectionImpl;
export const ModDiceStrip: React.FC<{
  visible: boolean;
  isOnline: boolean;
  gameMode: GameModeId;
  consecutiveSixes: number;
  hasSignFlip: boolean;
}> | null = ModDiceStripImpl;
export const ModSocketSync: React.FC<{
  socket: Socket | null;
  roomCode: string | null;
  gameTurnSeq: number | null;
}> | null = ModSocketSyncImpl;

export { consumeOfflineQueuedRoll, handleOwnOnlineRollConsumed } from './modStore';
