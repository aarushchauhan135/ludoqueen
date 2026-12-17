import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { EMOJI_REACTIONS } from '../shared/constants';
import type {
  BoardThemeId,
  CutSoundPayload,
  EmojiId,
  EmojiReactionEvent,
  SeatIndex,
  TokenColorId,
  TokenShapeId,
} from '../shared/types';
import { RoomManager } from './roomManager';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const PORT = Number(process.env.PORT || 3001);

const app = express();
app.use(
  cors({
    origin: '*',
    methods: ['GET', 'POST', 'OPTIONS'],
  })
);
app.use(express.json({ limit: '4mb' }));

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
  maxHttpBufferSize: 5e6, // 5MB to comfortably allow compressed avatars & custom <=6s cut audio
});

const rooms = new RoomManager();

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    activeRooms: rooms.listPublicRooms().length,
    timestamp: Date.now(),
  });
});

// Serve built production frontend when dist exists
if (fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
  app.use(express.static(DIST_DIR));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

function broadcastRoomList() {
  io.emit('rooms:list', rooms.listPublicRooms());
}

io.on('connection', (socket) => {
  // Send live active rooms immediately on connect
  socket.emit('rooms:list', rooms.listPublicRooms());

  socket.on('rooms:fetch', () => {
    socket.emit('rooms:list', rooms.listPublicRooms());
  });

  socket.on(
    'room:create',
    (
      payload: {
        playerId: string;
        username: string;
        avatar: string;
        preferredColor: TokenColorId;
        preferredShape: TokenShapeId;
        preferredTheme: BoardThemeId;
        isLocked?: boolean;
        cutSound?: CutSoundPayload | null;
      },
      ack?: (res: { ok: boolean; room?: unknown; error?: string }) => void
    ) => {
      const room = rooms.createRoom({
        ...payload,
        socketId: socket.id,
      });
      socket.join(room.code);
      broadcastRoomList();
      ack?.({ ok: true, room });
      io.to(room.code).emit('room:updated', room);
    }
  );

  socket.on(
    'room:join',
    (
      payload: {
        code: string;
        enteredCode?: string;
        viaTap?: boolean;
        playerId: string;
        username: string;
        avatar: string;
        preferredColor: TokenColorId;
        preferredShape: TokenShapeId;
        cutSound?: CutSoundPayload | null;
      },
      ack?: (res: { ok: boolean; room?: unknown; chatHistory?: unknown[]; error?: string; code?: string }) => void
    ) => {
      const res = rooms.joinRoom({
        ...payload,
        socketId: socket.id,
        cutSound: payload.cutSound ?? null,
      });
      if (!res.ok) {
        ack?.({ ok: false, error: res.error, code: res.code });
        return;
      }
      socket.join(res.room.code);
      broadcastRoomList();
      ack?.({ ok: true, room: res.room, chatHistory: res.room.chatHistory });
      io.to(res.room.code).emit('room:updated', res.room);
    }
  );

  socket.on('room:leave', (ack?: (res: { ok: boolean }) => void) => {
    const info = rooms.leaveBySocket(socket.id, false);
    if (info) {
      socket.leave(info.roomCode);
      if (info.room) {
        io.to(info.roomCode).emit('room:updated', info.room);
        io.to(info.roomCode).emit('webrtc:peer-left', { playerId: info.removedPlayerId, socketId: socket.id });
      }
      broadcastRoomList();
    }
    ack?.({ ok: true });
  });

  socket.on('room:toggle-lock', (ack?: (res: { ok: boolean; error?: string }) => void) => {
    const res = rooms.toggleLock(socket.id);
    if (!res.ok) {
      ack?.({ ok: false, error: res.error });
      return;
    }
    io.to(res.room.code).emit('room:updated', res.room);
    broadcastRoomList();
    ack?.({ ok: true });
  });

  socket.on(
    'room:update-customization',
    (
      patch: { color?: TokenColorId; shape?: TokenShapeId; theme?: BoardThemeId; username?: string; avatar?: string },
      ack?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const res = rooms.updateCustomization(socket.id, patch);
      if (!res.ok) {
        ack?.({ ok: false, error: res.error });
        return;
      }
      io.to(res.room.code).emit('room:updated', res.room);
      broadcastRoomList();
      ack?.({ ok: true });
    }
  );

  socket.on('player:set-cut-sound', (cutSound: CutSoundPayload | null) => {
    const room = rooms.updateCutSound(socket.id, cutSound);
    if (room) {
      io.to(room.code).emit('room:updated', room);
    }
  });

  socket.on('room:start', (ack?: (res: { ok: boolean; error?: string }) => void) => {
    const res = rooms.startGame(socket.id);
    if (!res.ok) {
      ack?.({ ok: false, error: res.error });
      return;
    }
    io.to(res.room.code).emit('room:updated', res.room);
    io.to(res.room.code).emit('game:started', res.room);
    broadcastRoomList();
    ack?.({ ok: true });
  });

  socket.on('room:return-lobby', (ack?: (res: { ok: boolean; error?: string }) => void) => {
    const res = rooms.returnToLobby(socket.id);
    if (!res.ok) {
      ack?.({ ok: false, error: res.error });
      return;
    }
    io.to(res.room.code).emit('room:updated', res.room);
    broadcastRoomList();
    ack?.({ ok: true });
  });

  socket.on(
    'game:roll',
    (
      payloadOrAck?:
        | { roomCode?: string; playerId?: string; seatIndex?: SeatIndex }
        | ((res: { ok: boolean; error?: string }) => void),
      maybeAck?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const ack = typeof payloadOrAck === 'function' ? payloadOrAck : maybeAck;
      const meta = typeof payloadOrAck === 'function' ? undefined : payloadOrAck;
      const res = rooms.rollDice(socket.id, meta);
      if (!res.ok) {
        ack?.({ ok: false, error: res.error });
        return;
      }
      io.to(res.room.code).emit('game:rolled', {
        result: res.result,
        game: res.room.game,
        validTokenIds: res.result.legalTokenIds,
      });
      ack?.({ ok: true });
    }
  );

  socket.on(
    'game:move',
    (
      payload: { tokenId?: number; roomCode?: string; playerId?: string; seatIndex?: SeatIndex } | null | undefined,
      ack?: (res: { ok: boolean; error?: string }) => void
    ) => {
      if (!payload || typeof payload.tokenId !== 'number') {
        ack?.({ ok: false, error: 'Invalid move payload' });
        return;
      }
      const res = rooms.moveToken(socket.id, payload.tokenId, payload);
      if (!res.ok) {
        ack?.({ ok: false, error: res.error });
        return;
      }
      io.to(res.room.code).emit('game:moved', {
        result: res.result,
        game: res.room.game,
        status: res.room.status,
        cutSoundOwnerId: res.result.captured.length > 0 ? res.result.playerId : null,
      });
      ack?.({ ok: true });
    }
  );

  // Real-time text chat
  socket.on('chat:send', (payload: { text: string }) => {
    const added = rooms.addChatMessage(socket.id, payload.text);
    if (added) {
      io.to(added.room.code).emit('chat:message', added.message);
    }
  });

  // 5 Animated Emoji Reactions
  socket.on('emoji:send', (payload: { emoji: EmojiId }) => {
    const ctx = rooms.getRoomBySocket(socket.id);
    if (!ctx) return;
    if (!EMOJI_REACTIONS.some((e) => e.id === payload.emoji)) return;

    const event: EmojiReactionEvent = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      senderId: ctx.player.id,
      emoji: payload.emoji,
      timestamp: Date.now(),
    };
    io.to(ctx.room.code).emit('emoji:reaction', event);
  });

  // WebRTC Peer-to-Peer Voice Mesh Signaling & Socket.io Audio Relay Fallback
  socket.on('webrtc:ready', () => {
    const ctx = rooms.getRoomBySocket(socket.id);
    if (!ctx) return;
    socket.to(ctx.room.code).emit('webrtc:peer-ready', {
      socketId: socket.id,
      playerId: ctx.player.id,
    });
    socket.emit('webrtc:room-peers', {
      peers: ctx.room.players
        .filter((p) => p.id !== ctx.player.id && p.connected && p.socketId)
        .map((p) => ({ socketId: p.socketId, playerId: p.id })),
      relayActive: Boolean(ctx.room.voiceRelayActive),
    });
  });

  socket.on('webrtc:renegotiate', (payload: { targetSocketId?: string } | null | undefined) => {
    const ctx = rooms.getRoomBySocket(socket.id);
    if (!ctx || !payload?.targetSocketId) return;
    io.to(payload.targetSocketId).emit('webrtc:renegotiate', {
      fromSocketId: socket.id,
      fromPlayerId: ctx.player.id,
    });
  });

  socket.on('webrtc:offer', (payload: { targetSocketId?: string; sdp: unknown } | null | undefined) => {
    const ctx = rooms.getRoomBySocket(socket.id);
    if (!ctx || !payload?.targetSocketId) return;
    io.to(payload.targetSocketId).emit('webrtc:offer', {
      fromSocketId: socket.id,
      fromPlayerId: ctx.player.id,
      sdp: payload.sdp,
    });
  });

  socket.on('webrtc:answer', (payload: { targetSocketId?: string; sdp: unknown } | null | undefined) => {
    const ctx = rooms.getRoomBySocket(socket.id);
    if (!ctx || !payload?.targetSocketId) return;
    io.to(payload.targetSocketId).emit('webrtc:answer', {
      fromSocketId: socket.id,
      fromPlayerId: ctx.player.id,
      sdp: payload.sdp,
    });
  });

  socket.on('webrtc:ice-candidate', (payload: { targetSocketId?: string; candidate: unknown } | null | undefined) => {
    if (!payload?.targetSocketId) return;
    io.to(payload.targetSocketId).emit('webrtc:ice-candidate', {
      fromSocketId: socket.id,
      candidate: payload.candidate,
    });
  });

  socket.on('voice:relay-enable', () => {
    const ctx = rooms.getRoomBySocket(socket.id);
    if (!ctx) return;
    if (!ctx.room.voiceRelayActive) {
      ctx.room.voiceRelayActive = true;
    }
    io.to(ctx.room.code).emit('voice:relay-enabled', {
      triggeredBy: ctx.player.id,
    });
  });

  socket.on(
    'voice_chunk',
    (payload: { roomCode?: string; sampleRate?: number; pcm?: ArrayBuffer | Uint8Array | Buffer } | null | undefined) => {
      const ctx = rooms.getRoomBySocket(socket.id);
      if (!ctx || !payload?.pcm) return;
      const raw = payload.pcm;
      const byteLength =
        raw instanceof ArrayBuffer
          ? raw.byteLength
          : ArrayBuffer.isView(raw)
            ? raw.byteLength
            : 0;
      if (byteLength <= 0 || byteLength > 32768) return;
      const sampleRate =
        typeof payload.sampleRate === 'number' &&
        payload.sampleRate >= 8000 &&
        payload.sampleRate <= 48000
          ? payload.sampleRate
          : 16000;
      socket.to(ctx.room.code).emit('voice_chunk', {
        senderId: ctx.player.id,
        senderSocketId: socket.id,
        sampleRate,
        pcm: raw,
      });
    }
  );

  socket.on('voice:state', (payload: { isMuted?: boolean; isSpeaking?: boolean }) => {
    const ctx = rooms.getRoomBySocket(socket.id);
    if (!ctx) return;
    if (typeof payload.isMuted === 'boolean') ctx.player.isMuted = payload.isMuted;
    if (typeof payload.isSpeaking === 'boolean') ctx.player.isSpeaking = payload.isSpeaking;
    socket.to(ctx.room.code).emit('voice:peer-state', {
      playerId: ctx.player.id,
      isMuted: ctx.player.isMuted,
      isSpeaking: ctx.player.isSpeaking,
    });
  });

  socket.on('disconnect', () => {
    const info = rooms.leaveBySocket(socket.id, true);
    if (info) {
      if (info.room) {
        io.to(info.roomCode).emit('room:updated', info.room);
        io.to(info.roomCode).emit('webrtc:peer-left', { playerId: info.removedPlayerId, socketId: socket.id });
      }
      broadcastRoomList();
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Ludo Queen server listening on http://0.0.0.0:${PORT}`);
});
