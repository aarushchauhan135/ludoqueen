import crypto from 'node:crypto';
import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { isValidEmojiId } from '../shared/constants';
import type {
  BoardThemeId,
  CutSoundPayload,
  EmojiId,
  EmojiReactionEvent,
  GameModeId,
  GameState,
  LawId,
  RevengeCardId,
  SeatIndex,
  TokenColorId,
  TokenShapeId,
} from '../shared/types';
import { renderAdminPage } from './adminPage';
import { ServerObservability, verifyAdminKey } from './observability';
import { RoomManager, sanitizeRoomForRecipient, type InternalRoom } from './roomManager';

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

const observability = new ServerObservability();
const rooms = new RoomManager({
  onMatchCompleted: ({ roomCode, mode, durationMs }) => {
    observability.recordMatchCompleted(roomCode, mode, durationMs);
  },
  onRoomClosed: ({ roomCode, reason }) => {
    observability.recordRoomClosed(roomCode, reason);
  },
});

const adminPageHtml = renderAdminPage();

function getOnlineCount(): number {
  return io.of('/').sockets.size;
}

const HEARTBEAT_INTERVAL_MS = 5 * 60 * 1000;
const heartbeatTimer = setInterval(() => {
  const online = getOnlineCount();
  if (online <= 0) return;
  const snapshotRooms = rooms.listAdminRooms();
  const playingRooms = snapshotRooms.filter((r) => r.status === 'playing').length;
  observability.logHeartbeat(online, snapshotRooms.length, playingRooms);
}, HEARTBEAT_INTERVAL_MS);
heartbeatTimer.unref();

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    activeRooms: rooms.listPublicRooms().length,
    timestamp: Date.now(),
  });
});

app.get('/api/admin/stats', (req, res) => {
  res.set({
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex, nofollow',
    'Referrer-Policy': 'no-referrer',
  });

  const auth = verifyAdminKey(req.header('x-admin-key'), process.env.ADMIN_KEY);
  if (auth === 'unconfigured') {
    res.status(503).json({
      error:
        'ADMIN_KEY is not configured on the server. Set the ADMIN_KEY environment variable in Render to enable /api/admin/stats.',
    });
    return;
  }
  if (auth === 'unauthorized') {
    res.status(401).json({ error: 'Invalid or missing admin key.' });
    return;
  }

  res.json(observability.getSnapshot(getOnlineCount(), rooms.listAdminRooms()));
});

app.get(['/admin', '/admin/'], (_req, res) => {
  res.set({
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex, nofollow',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
  });
  res.status(200).type('html').send(adminPageHtml);
});

// Serve built production frontend when dist exists
if (fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
  app.use(express.static(DIST_DIR));
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api/')) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

function broadcastRoomList() {
  io.emit('rooms:list', rooms.listPublicRooms());
}

/**
 * Send personalized room/game state to every player socket so secret data
 * (hidden Gamble weights, Revenge cards, invisible mines, Liar's Dice true roll)
 * NEVER leaks to opponents!
 */
function emitRoomUpdated(room: InternalRoom) {
  for (const p of room.players) {
    if (!p.socketId) continue;
    io.to(p.socketId).emit('room:updated', sanitizeRoomForRecipient(room, p.id));
  }
}

function emitGameEvent(
  room: InternalRoom,
  event: string,
  buildPayload: (playerId: string, sanitizedGame: GameState | null) => unknown
) {
  for (const p of room.players) {
    if (!p.socketId) continue;
    const sanitizedGame = room.game
      ? sanitizeRoomForRecipient(room, p.id).game
      : null;
    io.to(p.socketId).emit(event, buildPayload(p.id, sanitizedGame));
  }
}

function emitPrivateGambleFeedback(
  room: InternalRoom,
  feedbacks?: Array<{ playerId: string; kind: 'jackpot' | 'nerf'; message: string }>
) {
  if (!feedbacks?.length) return;
  for (const fb of feedbacks) {
    const p = room.players.find((pl) => pl.id === fb.playerId);
    if (p?.socketId) {
      io.to(p.socketId).emit('gamble:feedback', { kind: fb.kind, message: fb.message });
    }
  }
}

const roomTimers = new Map<string, NodeJS.Timeout>();

interface QueuedModRoll {
  value: number;
  pin: boolean;
}

const modQueuedRolls = new Map<string, QueuedModRoll>();

function verifyModKey(provided: unknown): boolean {
  const expected = process.env.MOD_KEY;
  if (!expected || expected.trim().length === 0) return false;
  if (typeof provided !== 'string' || provided.length === 0) return false;
  const providedBuf = Buffer.from(provided, 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');
  if (providedBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

function isValidModRollValue(value: unknown, mode: GameModeId | undefined): value is number {
  if (typeof value !== 'number' || !Number.isInteger(value)) return false;
  if (mode === 'reverse-cursed') return value >= -6 && value <= 6;
  return value >= 1 && value <= 6;
}

function clearRoomModRolls(room: InternalRoom): void {
  for (const p of room.players) {
    if (p.socketId) modQueuedRolls.delete(p.socketId);
  }
}

function clearRoomTimer(code: string) {
  const existing = roomTimers.get(code);
  if (existing) {
    clearTimeout(existing);
    roomTimers.delete(code);
  }
}

function scheduleRoomTimers(room: InternalRoom | null) {
  if (!room) return;
  clearRoomTimer(room.code);
  if (room.status !== 'playing' || !room.game) return;
  const g = room.game;

  let deadline: number | null = null;
  if (g.phase === 'WAIT_FREEZE' && g.freezeDeadline) {
    deadline = g.freezeDeadline;
  } else if (g.phase === 'WAIT_LAW_CHOICE' && g.pendingLawChoice) {
    deadline = g.pendingLawChoice.deadline;
  } else if (g.phase === 'WAIT_BET' && g.betDeadline) {
    deadline = g.betDeadline;
  } else if (g.phase === 'WAIT_GAMBLE_BUFF' && g.gambleBuffDeadline) {
    deadline = g.gambleBuffDeadline;
  } else if (g.phase === 'WAIT_SNATCH' && g.pendingSnatch) {
    deadline = g.pendingSnatch.deadline;
  } else if (g.phase === 'WAIT_DECLARE' && g.declareDeadline) {
    deadline = g.declareDeadline;
  } else if (g.phase === 'WAIT_BLUFF' && g.pendingBluff) {
    deadline = g.pendingBluff.deadline;
  } else if (
    (g.gameMode === 'culling' || g.gameMode === 'board-chaos') &&
    g.turnDeadline &&
    (g.phase === 'WAIT_ROLL' || g.phase === 'WAIT_MOVE')
  ) {
    deadline = g.turnDeadline;
  }

  if (!deadline) return;
  const delayMs = Math.max(80, deadline - Date.now() + 180);
  const timer = setTimeout(() => {
    roomTimers.delete(room.code);
    const resolved = rooms.autoResolveTimeout(room.code);
    if (!resolved) return;
    if (resolved.kind === 'freeze') {
      emitGameEvent(resolved.room, 'game:froze', (_pid, game) => ({
        result: resolved.result,
        game,
      }));
    } else if (resolved.kind === 'law') {
      emitGameEvent(resolved.room, 'game:law-chosen', (_pid, game) => ({
        result: resolved.result,
        game,
      }));
    } else if (resolved.kind === 'roll') {
      emitGameEvent(resolved.room, 'game:rolled', (pid, game) => ({
        result:
          resolved.result.isSecretRoll && pid !== resolved.result.playerId
            ? { ...resolved.result, dice: 0, rawDice: undefined }
            : resolved.result,
        game,
        validTokenIds: resolved.result.legalTokenIds,
      }));
    } else if (resolved.kind === 'move') {
      const cutOwner =
        resolved.result.mineExplosion?.mineOwnerPlayerId ??
        (resolved.result.captured.length > 0 ? resolved.result.playerId : null);
      emitGameEvent(resolved.room, 'game:moved', (_pid, game) => ({
        result: resolved.result,
        game,
        status: resolved.room.status,
        cutSoundOwnerId: cutOwner,
      }));
    } else if (resolved.kind === 'bluff') {
      emitGameEvent(resolved.room, 'game:bluff-resolved', (_pid, game) => ({
        outcome: resolved.outcome,
        game,
        status: resolved.room.status,
        cutSoundOwnerId: resolved.cutSoundOwnerId,
      }));
    } else if (resolved.kind === 'state') {
      emitPrivateGambleFeedback(resolved.room, resolved.feedbacks);
      emitGameEvent(resolved.room, 'game:state-sync', (_pid, game) => ({ game }));
    }
    scheduleRoomTimers(resolved.room);
  }, delayMs);
  roomTimers.set(room.code, timer);
}

io.on('connection', (socket) => {
  observability.recordConnection(getOnlineCount());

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
        gameMode?: GameModeId;
        allowOneOpenOnce?: boolean;
        isLocked?: boolean;
        cutSound?: CutSoundPayload | null;
      },
      ack?: (res: { ok: boolean; room?: unknown; error?: string }) => void
    ) => {
      const room = rooms.createRoom({
        ...payload,
        socketId: socket.id,
      });
      modQueuedRolls.delete(socket.id);
      socket.join(room.code);
      observability.recordRoomCreated(
        room.code,
        room.gameMode,
        room.players[0]?.username ?? payload.username,
        rooms.getRoomCount()
      );
      broadcastRoomList();
      const safeRoom = sanitizeRoomForRecipient(room, payload.playerId);
      ack?.({ ok: true, room: safeRoom });
      emitRoomUpdated(room);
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
      modQueuedRolls.delete(socket.id);
      socket.join(res.room.code);
      if (!res.reconnected) {
        const joinedPlayer = res.room.players.find((p) => p.id === payload.playerId);
        observability.recordRoomJoined(
          res.room.code,
          res.room.gameMode,
          joinedPlayer?.username ?? payload.username,
          res.room.players.length
        );
      }
      broadcastRoomList();
      ack?.({
        ok: true,
        room: sanitizeRoomForRecipient(res.room, payload.playerId),
        chatHistory: res.room.chatHistory,
      });
      emitRoomUpdated(res.room);
    }
  );

  socket.on('room:leave', (ack?: (res: { ok: boolean }) => void) => {
    modQueuedRolls.delete(socket.id);
    const info = rooms.leaveBySocket(socket.id, false);
    if (info) {
      socket.leave(info.roomCode);
      if (info.room) {
        scheduleRoomTimers(info.room);
        emitRoomUpdated(info.room);
        io.to(info.roomCode).emit('webrtc:peer-left', { playerId: info.removedPlayerId, socketId: socket.id });
      } else {
        clearRoomTimer(info.roomCode);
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
    emitRoomUpdated(res.room);
    broadcastRoomList();
    ack?.({ ok: true });
  });

  socket.on(
    'room:update-customization',
    (
      patch: {
        color?: TokenColorId;
        shape?: TokenShapeId;
        theme?: BoardThemeId;
        gameMode?: GameModeId;
        username?: string;
        avatar?: string;
      },
      ack?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const res = rooms.updateCustomization(socket.id, patch);
      if (!res.ok) {
        ack?.({ ok: false, error: res.error });
        return;
      }
      emitRoomUpdated(res.room);
      broadcastRoomList();
      ack?.({ ok: true });
    }
  );

  socket.on('player:set-cut-sound', (cutSound: CutSoundPayload | null) => {
    const room = rooms.updateCutSound(socket.id, cutSound);
    if (room) {
      emitRoomUpdated(room);
    }
  });

  socket.on('room:start', (ack?: (res: { ok: boolean; error?: string }) => void) => {
    const res = rooms.startGame(socket.id);
    if (!res.ok) {
      ack?.({ ok: false, error: res.error });
      return;
    }
    clearRoomModRolls(res.room);
    emitRoomUpdated(res.room);
    observability.recordMatchStarted(res.room.code, res.room.gameMode, res.room.players.length);
    for (const p of res.room.players) {
      if (p.socketId) {
        io.to(p.socketId).emit('game:started', sanitizeRoomForRecipient(res.room, p.id));
      }
    }
    scheduleRoomTimers(res.room);
    broadcastRoomList();
    ack?.({ ok: true });
  });

  socket.on('room:return-lobby', (ack?: (res: { ok: boolean; error?: string }) => void) => {
    const res = rooms.returnToLobby(socket.id);
    if (!res.ok) {
      ack?.({ ok: false, error: res.error });
      return;
    }
    clearRoomTimer(res.room.code);
    clearRoomModRolls(res.room);
    observability.recordRoomReturnedLobby(res.room.code, res.room.gameMode);
    emitRoomUpdated(res.room);
    broadcastRoomList();
    ack?.({ ok: true });
  });

  socket.on(
    'mod:setNextRoll',
    (
      payload: { key?: string; value?: number | null; pin?: boolean } | null | undefined,
      ack?: (res: { ok: true }) => void
    ) => {
      if (!payload || !verifyModKey(payload.key)) {
        return;
      }
      if (payload.value === null || payload.value === undefined) {
        modQueuedRolls.delete(socket.id);
        ack?.({ ok: true });
        return;
      }
      const ctx = rooms.getRoomBySocket(socket.id);
      const activeMode = ctx?.room.game?.gameMode ?? ctx?.room.gameMode;
      if (!ctx || !isValidModRollValue(payload.value, activeMode)) {
        return;
      }
      modQueuedRolls.set(socket.id, {
        value: payload.value,
        pin: Boolean(payload.pin),
      });
      ack?.({ ok: true });
    }
  );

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
      const queued = modQueuedRolls.get(socket.id);
      const res = rooms.rollDice(socket.id, meta, queued?.value);
      if (!res.ok) {
        ack?.({ ok: false, error: res.error });
        return;
      }
      if (queued && !queued.pin) {
        const activeMode = res.room.game?.gameMode ?? res.room.gameMode;
        if (isValidModRollValue(queued.value, activeMode)) {
          modQueuedRolls.delete(socket.id);
        }
      }
      emitPrivateGambleFeedback(res.room, res.privateFeedback);
      emitGameEvent(res.room, 'game:rolled', (pid, game) => ({
        result:
          res.result.isSecretRoll && pid !== res.result.playerId
            ? { ...res.result, dice: 0, rawDice: undefined }
            : res.result,
        game,
        validTokenIds: res.result.legalTokenIds,
      }));
      scheduleRoomTimers(res.room);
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
      const cutOwner =
        res.result.mineExplosion?.mineOwnerPlayerId ??
        (res.result.captured.length > 0 ? res.result.playerId : null);
      emitGameEvent(res.room, 'game:moved', (_pid, game) => ({
        result: res.result,
        game,
        status: res.room.status,
        cutSoundOwnerId: cutOwner,
      }));
      scheduleRoomTimers(res.room);
      ack?.({ ok: true });
    }
  );

  socket.on(
    'game:place-bet',
    (payload: { guess?: number } | null | undefined, ack?: (res: { ok: boolean; error?: string }) => void) => {
      if (!payload || typeof payload.guess !== 'number') {
        ack?.({ ok: false, error: 'Invalid bet' });
        return;
      }
      const res = rooms.placeBet(socket.id, payload.guess);
      if (!res.ok) {
        ack?.({ ok: false, error: res.error });
        return;
      }
      emitGameEvent(res.room, 'game:state-sync', (_pid, game) => ({ game }));
      scheduleRoomTimers(res.room);
      ack?.({ ok: true });
    }
  );

  socket.on(
    'game:gamble-buff',
    (payload: { chosenNumber?: number } | null | undefined, ack?: (res: { ok: boolean; error?: string }) => void) => {
      if (!payload || typeof payload.chosenNumber !== 'number') {
        ack?.({ ok: false, error: 'Invalid buff choice' });
        return;
      }
      const res = rooms.chooseGambleBuff(socket.id, payload.chosenNumber);
      if (!res.ok) {
        ack?.({ ok: false, error: res.error });
        return;
      }
      socket.emit('gamble:feedback', { kind: 'jackpot', message: res.feedback });
      emitGameEvent(res.room, 'game:state-sync', (_pid, game) => ({ game }));
      scheduleRoomTimers(res.room);
      ack?.({ ok: true });
    }
  );

  socket.on('game:snatch', (ack?: (res: { ok: boolean; error?: string }) => void) => {
    const res = rooms.snatchRoll(socket.id);
    if (!res.ok) {
      ack?.({ ok: false, error: res.error });
      return;
    }
    emitGameEvent(res.room, 'game:state-sync', (_pid, game) => ({ game }));
    scheduleRoomTimers(res.room);
    ack?.({ ok: true });
  });

  socket.on(
    'game:use-revenge-card',
    (
      payload: {
        cardId?: Exclude<RevengeCardId, 'snatch'>;
        ownTokenId?: number;
        targetPlayerId?: string;
        targetTokenId?: number;
      } | null | undefined,
      ack?: (res: { ok: boolean; error?: string }) => void
    ) => {
      if (!payload || !payload.cardId) {
        ack?.({ ok: false, error: 'Invalid card' });
        return;
      }
      const res = rooms.playRevengeCard(socket.id, payload.cardId, payload);
      if (!res.ok) {
        ack?.({ ok: false, error: res.error });
        return;
      }
      emitGameEvent(res.room, 'game:state-sync', (_pid, game) => ({
        game,
        banner: res.banner,
      }));
      scheduleRoomTimers(res.room);
      ack?.({ ok: true });
    }
  );

  socket.on(
    'game:place-mine',
    (payload: { trackIndex?: number } | null | undefined, ack?: (res: { ok: boolean; error?: string }) => void) => {
      if (!payload || typeof payload.trackIndex !== 'number') {
        ack?.({ ok: false, error: 'Invalid tile' });
        return;
      }
      const res = rooms.dropChaosMine(socket.id, payload.trackIndex);
      if (!res.ok) {
        ack?.({ ok: false, error: res.error });
        return;
      }
      emitGameEvent(res.room, 'game:state-sync', (_pid, game) => ({ game }));
      ack?.({ ok: true });
    }
  );

  socket.on(
    'game:declare-and-move',
    (
      payload: { claimedDice?: number; tokenId?: number | null } | null | undefined,
      ack?: (res: { ok: boolean; error?: string }) => void
    ) => {
      if (!payload || typeof payload.claimedDice !== 'number') {
        ack?.({ ok: false, error: 'Invalid claim' });
        return;
      }
      const res = rooms.declareAndMove(socket.id, payload.claimedDice, payload.tokenId ?? null);
      if (!res.ok) {
        ack?.({ ok: false, error: res.error });
        return;
      }
      emitGameEvent(res.room, 'game:state-sync', (_pid, game) => ({ game }));
      scheduleRoomTimers(res.room);
      ack?.({ ok: true });
    }
  );

  socket.on('game:call-bluff', (ack?: (res: { ok: boolean; error?: string }) => void) => {
    const res = rooms.callBluff(socket.id);
    if (!res.ok) {
      ack?.({ ok: false, error: res.error });
      return;
    }
    emitGameEvent(res.room, 'game:bluff-resolved', (_pid, game) => ({
      outcome: res.outcome,
      game,
      status: res.room.status,
      cutSoundOwnerId: res.cutSoundOwnerId,
    }));
    scheduleRoomTimers(res.room);
    ack?.({ ok: true });
  });

  socket.on(
    'game:freeze',
    (
      payload: {
        targetPlayerId?: string;
        targetTokenId?: number;
        roomCode?: string;
        playerId?: string;
      } | null | undefined,
      ack?: (res: { ok: boolean; error?: string }) => void
    ) => {
      if (!payload || !payload.targetPlayerId || typeof payload.targetTokenId !== 'number') {
        ack?.({ ok: false, error: 'Invalid freeze target' });
        return;
      }
      const res = rooms.freezeToken(socket.id, payload.targetPlayerId, payload.targetTokenId, payload);
      if (!res.ok) {
        ack?.({ ok: false, error: res.error });
        return;
      }
      emitGameEvent(res.room, 'game:froze', (_pid, game) => ({
        result: res.result,
        game,
      }));
      scheduleRoomTimers(res.room);
      ack?.({ ok: true });
    }
  );

  socket.on(
    'game:skip-freeze',
    (
      payload: { roomCode?: string; playerId?: string } | null | undefined,
      ack?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const res = rooms.skipFreeze(socket.id, payload ?? undefined);
      if (!res.ok) {
        ack?.({ ok: false, error: res.error });
        return;
      }
      emitGameEvent(res.room, 'game:froze', (_pid, game) => ({
        result: res.result,
        game,
      }));
      scheduleRoomTimers(res.room);
      ack?.({ ok: true });
    }
  );

  socket.on(
    'game:choose-law',
    (
      payload: {
        lawId?: LawId;
        secondaryLawId?: LawId;
        roomCode?: string;
        playerId?: string;
      } | null | undefined,
      ack?: (res: { ok: boolean; error?: string }) => void
    ) => {
      if (!payload || !payload.lawId) {
        ack?.({ ok: false, error: 'Invalid law selection' });
        return;
      }
      const res = rooms.chooseLaw(socket.id, payload.lawId, payload.secondaryLawId, payload);
      if (!res.ok) {
        ack?.({ ok: false, error: res.error });
        return;
      }
      emitGameEvent(res.room, 'game:law-chosen', (_pid, game) => ({
        result: res.result,
        game,
      }));
      scheduleRoomTimers(res.room);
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

  // Animated Emoji Reactions (Full Expanded Catalog)
  socket.on('emoji:send', (payload: { emoji?: EmojiId } | null | undefined) => {
    const ctx = rooms.getRoomBySocket(socket.id);
    if (!ctx) return;
    if (!payload || !isValidEmojiId(payload.emoji)) return;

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
    modQueuedRolls.delete(socket.id);
    const info = rooms.leaveBySocket(socket.id, true);
    if (info) {
      if (info.room) {
        scheduleRoomTimers(info.room);
        emitRoomUpdated(info.room);
        io.to(info.roomCode).emit('webrtc:peer-left', { playerId: info.removedPlayerId, socketId: socket.id });
      } else {
        clearRoomTimer(info.roomCode);
      }
      broadcastRoomList();
    }
    observability.recordDisconnection(getOnlineCount());
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Ludo Queen server listening on http://0.0.0.0:${PORT}`);
});
