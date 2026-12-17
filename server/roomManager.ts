import {
  BOARD_THEMES,
  TOKEN_COLORS,
  TOKEN_SHAPES,
  getSeatsForPlayerCount,
} from '../shared/constants';
import {
  applyMove,
  applyRoll,
  createInitialGameState,
  getNextActiveSeat,
} from '../shared/ludoEngine';
import type {
  BoardThemeId,
  ChatMessage,
  CutSoundPayload,
  MoveResult,
  PublicRoomSummary,
  RollResult,
  RoomPlayer,
  RoomState,
  RollResult as _RollResult,
  SeatIndex,
  TokenColorId,
  TokenShapeId,
} from '../shared/types';

const MAX_CUT_SOUND_DATA_URL_LENGTH = 2_600_000; // ~1.9MB binary base64 limit
const MAX_AVATAR_DATA_URL_LENGTH = 220_000;

export interface InternalRoom extends RoomState {
  createdAt: number;
  chatHistory: ChatMessage[];
}

export interface JoinRoomInput {
  code: string;
  enteredCode?: string;
  viaTap?: boolean;
  playerId: string;
  socketId: string;
  username: string;
  avatar: string;
  preferredColor: TokenColorId;
  preferredShape: TokenShapeId;
  cutSound: CutSoundPayload | null;
}

export class RoomManager {
  private rooms = new Map<string, InternalRoom>();
  private socketToRoom = new Map<string, { code: string; playerId: string }>();

  public generateRoomCode(): string {
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const digits = '23456789';
    const all = letters + digits;

    for (let attempt = 0; attempt < 50; attempt++) {
      // Guarantee mixed alphanumeric (3 letters + 3 digits shuffled)
      const chars: string[] = [];
      for (let i = 0; i < 3; i++) {
        chars.push(letters[Math.floor(Math.random() * letters.length)]);
        chars.push(digits[Math.floor(Math.random() * digits.length)]);
      }
      for (let i = chars.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [chars[i], chars[j]] = [chars[j], chars[i]];
      }
      // Ensure mix check in case of custom alphabet
      const code = chars.join('') || all.slice(0, 6);
      if (!this.rooms.has(code)) return code;
    }
    return Math.random().toString(36).substring(2, 8).toUpperCase();
  }

  private sanitizeUsername(name: string): string {
    const cleaned = (name || '').trim().replace(/\s+/g, ' ').slice(0, 20);
    return cleaned || 'RoyalPlayer';
  }

  private sanitizeAvatar(avatar: string): string {
    if (!avatar) return 'avatar-1';
    if (avatar.startsWith('avatar-')) return avatar;
    if (avatar.startsWith('data:image/') && avatar.length <= MAX_AVATAR_DATA_URL_LENGTH) {
      return avatar;
    }
    return 'avatar-1';
  }

  private sanitizeCutSound(cutSound: CutSoundPayload | null | undefined): CutSoundPayload | null {
    if (!cutSound || !cutSound.dataUrl) return null;
    if (
      cutSound.dataUrl.startsWith('data:audio/') &&
      cutSound.dataUrl.length <= MAX_CUT_SOUND_DATA_URL_LENGTH
    ) {
      return {
        name: (cutSound.name || 'Custom Sound').slice(0, 60),
        dataUrl: cutSound.dataUrl,
      };
    }
    return null;
  }

  private pickAvailableColor(room: InternalRoom, preferred: TokenColorId): TokenColorId {
    const taken = new Set(room.players.map((p) => p.color));
    if (!taken.has(preferred) && TOKEN_COLORS.some((c) => c.id === preferred)) {
      return preferred;
    }
    const free = TOKEN_COLORS.find((c) => !taken.has(c.id));
    return free ? free.id : 'red';
  }

  private nextAvailableSeat(room: InternalRoom): SeatIndex {
    const taken = new Set(room.players.map((p) => p.seat));
    const order: SeatIndex[] = [0, 1, 2, 3];
    return order.find((s) => !taken.has(s)) ?? 0;
  }

  public createRoom(input: {
    playerId: string;
    socketId: string;
    username: string;
    avatar: string;
    preferredColor: TokenColorId;
    preferredShape: TokenShapeId;
    preferredTheme: BoardThemeId;
    isLocked?: boolean;
    cutSound?: CutSoundPayload | null;
  }): InternalRoom {
    // Leave previous room if socket was in one
    this.leaveBySocket(input.socketId);

    const code = this.generateRoomCode();
    const username = this.sanitizeUsername(input.username);
    const themeValid = BOARD_THEMES.some((t) => t.id === input.preferredTheme);
    const shapeValid = TOKEN_SHAPES.some((s) => s.id === input.preferredShape);
    const colorValid = TOKEN_COLORS.some((c) => c.id === input.preferredColor);
    const cutSound = this.sanitizeCutSound(input.cutSound);

    const host: RoomPlayer = {
      id: input.playerId,
      socketId: input.socketId,
      username,
      avatar: this.sanitizeAvatar(input.avatar),
      isHost: true,
      isBot: false,
      seat: 0,
      color: colorValid ? input.preferredColor : 'red',
      shape: shapeValid ? input.preferredShape : 'crown',
      connected: true,
      hasCustomCutSound: Boolean(cutSound),
      cutSound,
      isMuted: false,
      isSpeaking: false,
    };

    const room: InternalRoom = {
      code,
      name: `${username}'s room`,
      hostId: host.id,
      isLocked: Boolean(input.isLocked),
      status: 'lobby',
      theme: themeValid ? input.preferredTheme : 'royal-classic',
      players: [host],
      game: null,
      voiceRelayActive: false,
      createdAt: Date.now(),
      chatHistory: [],
    };

    this.rooms.set(code, room);
    this.socketToRoom.set(input.socketId, { code, playerId: host.id });
    return room;
  }

  public joinRoom(input: JoinRoomInput): { ok: true; room: InternalRoom } | { ok: false; error: string; code?: string } {
    const normalizedCode = (input.code || '').trim().toUpperCase();
    const room = this.rooms.get(normalizedCode);
    if (!room) {
      return { ok: false, error: 'Room not found. Check the 6-character code and try again.' };
    }

    // Reconnect check if same playerId is already in room
    const existing = room.players.find((p) => p.id === input.playerId);
    if (existing) {
      if (existing.socketId !== input.socketId) {
        this.socketToRoom.delete(existing.socketId);
      }
      existing.socketId = input.socketId;
      existing.connected = true;
      this.socketToRoom.set(input.socketId, { code: room.code, playerId: existing.id });
      return { ok: true, room };
    }

    if (room.status !== 'lobby') {
      return { ok: false, error: 'This match has already started.' };
    }
    if (room.players.length >= 4) {
      return { ok: false, error: 'Room is full (4/4 players).' };
    }

    // Lock check: if room is locked and user clicked from list without matching code
    if (room.isLocked) {
      const entered = (input.enteredCode || '').trim().toUpperCase();
      if (input.viaTap || entered !== room.code) {
        return {
          ok: false,
          code: 'LOCKED_CODE_REQUIRED',
          error: 'This room is locked. Enter the 6-character room code to join.',
        };
      }
    }

    this.leaveBySocket(input.socketId);

    const username = this.sanitizeUsername(input.username);
    const shapeValid = TOKEN_SHAPES.some((s) => s.id === input.preferredShape);
    const cutSound = this.sanitizeCutSound(input.cutSound);

    const player: RoomPlayer = {
      id: input.playerId,
      socketId: input.socketId,
      username,
      avatar: this.sanitizeAvatar(input.avatar),
      isHost: false,
      isBot: false,
      seat: this.nextAvailableSeat(room),
      color: this.pickAvailableColor(room, input.preferredColor),
      shape: shapeValid ? input.preferredShape : 'pawn',
      connected: true,
      hasCustomCutSound: Boolean(cutSound),
      cutSound,
      isMuted: false,
      isSpeaking: false,
    };

    room.players.push(player);
    this.socketToRoom.set(input.socketId, { code: room.code, playerId: player.id });
    return { ok: true, room };
  }

  public getRoomBySocket(socketId: string): { room: InternalRoom; player: RoomPlayer } | null {
    const link = this.socketToRoom.get(socketId);
    if (!link) return null;
    const room = this.rooms.get(link.code);
    if (!room) {
      this.socketToRoom.delete(socketId);
      return null;
    }
    const player = room.players.find((p) => p.id === link.playerId);
    if (!player) return null;
    return { room, player };
  }

  public getRoom(code: string): InternalRoom | undefined {
    return this.rooms.get(code.toUpperCase());
  }

  public listPublicRooms(): PublicRoomSummary[] {
    const list: PublicRoomSummary[] = [];
    for (const room of this.rooms.values()) {
      if (room.status === 'lobby') {
        const host = room.players.find((p) => p.id === room.hostId) ?? room.players[0];
        list.push({
          code: room.code,
          name: room.name,
          hostName: host?.username ?? 'Host',
          playerCount: room.players.length,
          maxPlayers: 4,
          isLocked: room.isLocked,
          status: room.status,
          theme: room.theme,
          createdAt: room.createdAt,
        });
      }
    }
    return list.sort((a, b) => b.createdAt - a.createdAt);
  }

  public toggleLock(socketId: string): { ok: true; room: InternalRoom } | { ok: false; error: string } {
    const ctx = this.getRoomBySocket(socketId);
    if (!ctx) return { ok: false, error: 'Room not found' };
    if (!ctx.player.isHost) return { ok: false, error: 'Only host can lock or unlock the room' };
    if (ctx.room.status !== 'lobby') return { ok: false, error: 'Cannot change lock after start' };
    ctx.room.isLocked = !ctx.room.isLocked;
    return { ok: true, room: ctx.room };
  }

  public updateCustomization(
    socketId: string,
    patch: { color?: TokenColorId; shape?: TokenShapeId; theme?: BoardThemeId; username?: string; avatar?: string }
  ): { ok: true; room: InternalRoom } | { ok: false; error: string } {
    const ctx = this.getRoomBySocket(socketId);
    if (!ctx) return { ok: false, error: 'Not in a room' };
    const { room, player } = ctx;
    if (room.status !== 'lobby') return { ok: false, error: 'Match already started' };

    if (patch.color) {
      if (!TOKEN_COLORS.some((c) => c.id === patch.color)) {
        return { ok: false, error: 'Invalid token color' };
      }
      const conflict = room.players.find((p) => p.id !== player.id && p.color === patch.color);
      if (conflict) {
        return { ok: false, error: `Color already selected by ${conflict.username}` };
      }
      player.color = patch.color;
    }

    if (patch.shape && TOKEN_SHAPES.some((s) => s.id === patch.shape)) {
      player.shape = patch.shape;
    }

    if (patch.theme && player.isHost && BOARD_THEMES.some((t) => t.id === patch.theme)) {
      room.theme = patch.theme;
    }

    if (patch.username) {
      player.username = this.sanitizeUsername(patch.username);
      if (player.isHost) {
        room.name = `${player.username}'s room`;
      }
    }

    if (patch.avatar) {
      player.avatar = this.sanitizeAvatar(patch.avatar);
    }

    return { ok: true, room };
  }

  public updateCutSound(socketId: string, cutSound: CutSoundPayload | null): InternalRoom | null {
    const ctx = this.getRoomBySocket(socketId);
    if (!ctx) return null;
    const sanitized = this.sanitizeCutSound(cutSound);
    ctx.player.cutSound = sanitized;
    ctx.player.hasCustomCutSound = Boolean(sanitized);
    return ctx.room;
  }

  public startGame(socketId: string): { ok: true; room: InternalRoom } | { ok: false; error: string } {
    const ctx = this.getRoomBySocket(socketId);
    if (!ctx) return { ok: false, error: 'Not in a room' };
    const { room, player } = ctx;
    if (!player.isHost) return { ok: false, error: 'Only the host can start the game' };
    if (room.players.length < 2 || room.players.length > 4) {
      return { ok: false, error: 'Online match requires 2 to 4 players.' };
    }

    const targetSeats = getSeatsForPlayerCount(room.players.length);
    room.players.forEach((p, idx) => {
      p.seat = targetSeats[idx];
    });

    room.status = 'playing';
    room.game = createInitialGameState(
      'online',
      room.theme,
      room.players.map((p) => ({
        id: p.id,
        username: p.username,
        avatar: p.avatar,
        isBot: false,
        seat: p.seat,
        color: p.color,
        shape: p.shape,
      }))
    );

    return { ok: true, room };
  }

  public rollDice(
    socketId: string,
    meta?: { roomCode?: string; playerId?: string; seatIndex?: SeatIndex }
  ): { ok: true; room: InternalRoom; result: _RollResult } | { ok: false; error: string } {
    const ctx = this.getRoomBySocket(socketId);
    if (!ctx || !ctx.room.game) return { ok: false, error: 'No active game' };
    if (meta?.roomCode && meta.roomCode.trim().toUpperCase() !== ctx.room.code) {
      return { ok: false, error: 'Room code mismatch' };
    }
    if (meta?.playerId && meta.playerId !== ctx.player.id) {
      return { ok: false, error: 'Player identity mismatch' };
    }
    if (typeof meta?.seatIndex === 'number' && meta.seatIndex !== ctx.player.seat) {
      return { ok: false, error: 'Player seat mismatch' };
    }
    try {
      const result: RollResult = applyRoll(ctx.room.game, ctx.player.id);
      return { ok: true, room: ctx.room, result };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  }

  public moveToken(
    socketId: string,
    tokenId: number,
    meta?: { roomCode?: string; playerId?: string; seatIndex?: SeatIndex }
  ): { ok: true; room: InternalRoom; result: MoveResult } | { ok: false; error: string } {
    const ctx = this.getRoomBySocket(socketId);
    if (!ctx || !ctx.room.game) return { ok: false, error: 'No active game' };
    if (!Number.isInteger(tokenId) || tokenId < 0 || tokenId > 3) {
      return { ok: false, error: 'Invalid token selection' };
    }
    if (meta?.roomCode && meta.roomCode.trim().toUpperCase() !== ctx.room.code) {
      return { ok: false, error: 'Room code mismatch' };
    }
    if (meta?.playerId && meta.playerId !== ctx.player.id) {
      return { ok: false, error: 'Player identity mismatch' };
    }
    if (typeof meta?.seatIndex === 'number' && meta.seatIndex !== ctx.player.seat) {
      return { ok: false, error: 'Player seat mismatch' };
    }
    try {
      const result = applyMove(ctx.room.game, ctx.player.id, tokenId);
      if (result.gameOver) {
        ctx.room.status = 'finished';
      }
      return { ok: true, room: ctx.room, result };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  }

  public returnToLobby(socketId: string): { ok: true; room: InternalRoom } | { ok: false; error: string } {
    const ctx = this.getRoomBySocket(socketId);
    if (!ctx) return { ok: false, error: 'Room not found' };
    if (!ctx.player.isHost) return { ok: false, error: 'Only host can return room to lobby' };
    ctx.room.status = 'lobby';
    ctx.room.game = null;
    ctx.room.players.forEach((p, idx) => {
      p.seat = idx as SeatIndex;
    });
    return { ok: true, room: ctx.room };
  }

  public leaveBySocket(
    socketId: string,
    isDisconnect = false
  ): { roomCode: string; room: InternalRoom | null; removedPlayerId: string } | null {
    const link = this.socketToRoom.get(socketId);
    if (!link) return null;
    this.socketToRoom.delete(socketId);

    const room = this.rooms.get(link.code);
    if (!room) return null;

    const idx = room.players.findIndex((p) => p.id === link.playerId);
    if (idx === -1) return null;
    const leaving = room.players[idx];

    // If explicitly leaving or still in lobby, remove immediately
    if (!isDisconnect || room.status === 'lobby') {
      room.players.splice(idx, 1);

      if (room.players.length === 0) {
        this.rooms.delete(room.code);
        return { roomCode: room.code, room: null, removedPlayerId: leaving.id };
      }

      if (leaving.isHost) {
        room.players[0].isHost = true;
        room.hostId = room.players[0].id;
        room.name = `${room.players[0].username}'s room`;
      }

      // If left mid-game, forfeit leaving player cleanly
      if (room.game && room.status === 'playing') {
        const gp = room.game.players.find((p) => p.id === leaving.id);
        if (gp && gp.finishedRank === null) {
          const remaining = room.game.players.filter((p) => p.id !== leaving.id && p.finishedRank === null);
          if (remaining.length <= 1) {
            if (remaining.length === 1) {
              room.game.finishedOrder.push(remaining[0].id);
              remaining[0].finishedRank = room.game.finishedOrder.length;
            }
            room.game.finishedOrder.push(gp.id);
            gp.finishedRank = room.game.finishedOrder.length;
            room.game.phase = 'GAME_OVER';
            room.status = 'finished';
            room.game.lastEventText = `${leaving.username} left — ${remaining[0]?.username ?? 'Player'} wins!`;
          } else {
            gp.finishedRank = 4;
            if (room.game.currentTurnSeat === gp.seat) {
              room.game.currentTurnSeat = getNextActiveSeat(room.game, gp.seat);
              room.game.phase = 'WAIT_ROLL';
              room.game.diceValue = null;
              room.game.legalTokenIds = [];
              room.game.consecutiveSixes = 0;
            }
            room.game.lastEventText = `${leaving.username} left the match.`;
          }
        }
      }

      return { roomCode: room.code, room, removedPlayerId: leaving.id };
    }

    // Brief disconnect during active match: mark disconnected (can reconnect via joinRoom)
    leaving.connected = false;
    return { roomCode: room.code, room, removedPlayerId: leaving.id };
  }

  public addChatMessage(socketId: string, text: string): { room: InternalRoom; message: ChatMessage } | null {
    const ctx = this.getRoomBySocket(socketId);
    if (!ctx) return null;
    const cleaned = (text || '').trim().slice(0, 280);
    if (!cleaned) return null;

    const msg: ChatMessage = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      senderId: ctx.player.id,
      senderName: ctx.player.username,
      senderAvatar: ctx.player.avatar,
      senderColor: ctx.player.color,
      text: cleaned,
      timestamp: Date.now(),
    };

    ctx.room.chatHistory.push(msg);
    if (ctx.room.chatHistory.length > 60) {
      ctx.room.chatHistory.shift();
    }
    return { room: ctx.room, message: msg };
  }
}
