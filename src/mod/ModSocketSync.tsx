import { useEffect } from 'react';
import type { Socket } from 'socket.io-client';
import {
  clearModQueuedRoll,
  handleModSocketDisconnected,
  setActiveModSocket,
} from '@/mod/modStore';

interface ModSocketSyncProps {
  socket: Socket | null;
  roomCode: string | null;
  gameTurnSeq: number | null;
}

const ModSocketSync: React.FC<ModSocketSyncProps> = ({ socket, roomCode, gameTurnSeq }) => {
  useEffect(() => {
    setActiveModSocket(socket);
    if (!socket) {
      handleModSocketDisconnected();
      return;
    }

    const onDisconnect = () => {
      handleModSocketDisconnected();
    };
    const onGameStarted = () => {
      clearModQueuedRoll();
    };

    socket.on('disconnect', onDisconnect);
    socket.on('game:started', onGameStarted);
    return () => {
      socket.off('disconnect', onDisconnect);
      socket.off('game:started', onGameStarted);
    };
  }, [socket]);

  useEffect(() => {
    clearModQueuedRoll();
  }, [roomCode]);

  useEffect(() => {
    if (gameTurnSeq === 0) {
      clearModQueuedRoll();
    }
  }, [gameTurnSeq]);

  return null;
};

export default ModSocketSync;
