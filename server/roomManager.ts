import {
  BOARD_THEMES,
  DOMAIN_INTRO_GRACE_MS,
  GAME_MODES,
  JJK_AVATARS,
  TOKEN_COLORS,
  TOKEN_SHAPES,
  getSeatsForPlayerCount,
  isDomainIntroTheme,
  isValidTokenColorId,
  normalizeTokenColor,
} from '../shared/constants';
import {
  applyFreezeTarget,
  applyLawChoice,
  applyMove,
  applyRoll,
  beginTurnWaitPhase,
  chooseSmartBotToken,
  createInitialGameState,
  getLegalTokenIds,
  getNextActiveSeat,
  hasNoActiveTokensOnBoard,
  skipFreezeTurn,
} from '../shared/ludoEngine';
import {
  applyDeclareAndMove,
  autoFillMissingGambleBets,
  createInitialDiceWeights,
  placeChaosMine,
  placeGambleBet,
  resolveBluffCall,
  resolveBluffTimeout,
  resolveGambleBuffChoice,
  resolveSnatch,
  sanitizeGameForRecipient,
  skipSnatch,
  useRevengeCard,
  weightedRollDie,
  type DiceWeights,
} from '../shared/onlineModes';
import type {
  ActionBannerEvent,
  BluffOutcomeEvent,
  BoardThemeId,
  ChatMessage,
  CutSoundPayload,
  FreezeResult,
  GameModeId,
  LawChoiceResult,
  LawId,
  MoveResult,
  PublicRoomSummary,
  RevengeCardId,
  RollResult,
  RoomPlayer,
  RoomState,
  RollResult as _RollResult,
  SeatIndex,
  TokenColorId,
  TokenShapeId,
} from '../shared/types';
import type { AdminRoomSnapshot } from './observability';

const MAX_CUT_SOUND_DATA_URL_LENGTH = 2_600_000; // ~1.9MB binary base64 limit
const MAX_AVATAR_DATA_URL_LENGTH = 220_000;

export interface InternalRoom extends RoomState {
  createdAt: number;
  matchStartedAt?: number | null;
  chatHistory: ChatMessage[];
  /** Strictly server-side hidden Gamble Mode weights per player (NEVER sent to clients!) */
  gambleWeights?: Record<string, DiceWeights>;
}

export interface RoomLifecycleHooks {
  onMatchCompleted?: (info: { roomCode: string; mode: GameModeId; durationMs: number }) => void;
  onRoomClosed?: (info: { roomCode: string; reason: 'empty' | 'finished' }) => void;
}

export function sanitizeRoomForRecipient(room: InternalRoom, recipientPlayerId: string): RoomState {
  return {
    code: room.code,
    name: room.name,
    hostId: room.hostId,
    isLocked: room.isLocked,
    status: room.status,
    theme: room.theme,
    gameMode: room.gameMode,
    allowOneOpenOnce: room.gameMode === 'classic' && Boolean(room.allowOneOpenOnce),
    players: room.players,
    game: room.game ? sanitizeGameForRecipient(room.game, recipientPlayerId) : null,
    voiceRelayActive: room.voiceRelayActive,
  };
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

  constructor(private hooks?: RoomLifecycleHooks) {}

  private markMatchFinished(room: InternalRoom): void {
    if (room.status === 'finished') return;
    room.status = 'finished';
    const durationMs =
      typeof room.matchStartedAt === 'number'
        ? Math.max(0, Date.now() - room.matchStartedAt)
        : 0;
    room.matchStartedAt = null;
    this.hooks?.onMatchCompleted?.({
      roomCode: room.code,
      mode: room.gameMode,
      durationMs,
    });
  }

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
    if (JJK_AVATARS.some((a) => a.id === avatar)) return avatar;
    if (avatar.startsWith('data:image/') && avatar.length <= MAX_AVATAR_DATA_URL_LENGTH) {
      return avatar;
    }
    return 'avatar-1';
  }

  private sanitizeGameMode(mode?: GameModeId): GameModeId {
    if (mode && GAME_MODES.some((m) => m.id === mode && m.implemented)) {
      return mode;
    }
    return 'classic';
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
    if (isValidTokenColorId(preferred) && !taken.has(preferred)) {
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
    gameMode?: GameModeId;
    allowOneOpenOnce?: boolean;
    isLocked?: boolean;
    cutSound?: CutSoundPayload | null;
  }): InternalRoom {
    // Leave previous room if socket was in one
    this.leaveBySocket(input.socketId);

    const code = this.generateRoomCode();
    const username = this.sanitizeUsername(input.username);
    const themeValid = BOARD_THEMES.some((t) => t.id === input.preferredTheme);
    const shapeValid = TOKEN_SHAPES.some((s) => s.id === input.preferredShape);
    const color = normalizeTokenColor(input.preferredColor);
    const gameMode = this.sanitizeGameMode(input.gameMode);
    const cutSound = this.sanitizeCutSound(input.cutSound);

    const host: RoomPlayer = {
      id: input.playerId,
      socketId: input.socketId,
      username,
      avatar: this.sanitizeAvatar(input.avatar),
      isHost: true,
      isBot: false,
      seat: 0,
      color,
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
      gameMode,
      allowOneOpenOnce: gameMode === 'classic' && Boolean(input.allowOneOpenOnce),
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

  public joinRoom(
    input: JoinRoomInput
  ): { ok: true; room: InternalRoom; reconnected?: boolean } | { ok: false; error: string; code?: string } {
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
      return { ok: true, room, reconnected: true };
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
    return { ok: true, room, reconnected: false };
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

  public getRoomCount(): number {
    return this.rooms.size;
  }

  public listAdminRooms(): AdminRoomSnapshot[] {
    const rank: Record<AdminRoomSnapshot['status'], number> = {
      playing: 0,
      lobby: 1,
      finished: 2,
    };
    const list: AdminRoomSnapshot[] = [];
    for (const room of this.rooms.values()) {
      list.push({
        roomCode: room.code,
        mode: room.gameMode,
        status: room.status,
        playerCount: room.players.length,
        maxPlayers: 4,
        isLocked: room.isLocked,
        theme: room.theme,
        createdAt: room.createdAt,
      });
    }
    return list.sort((a, b) => rank[a.status] - rank[b.status] || b.createdAt - a.createdAt);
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
          gameMode: room.gameMode,
          allowOneOpenOnce: room.gameMode === 'classic' && Boolean(room.allowOneOpenOnce),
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
    patch: {
      color?: TokenColorId;
      shape?: TokenShapeId;
      theme?: BoardThemeId;
      gameMode?: GameModeId;
      username?: string;
      avatar?: string;
    }
  ): { ok: true; room: InternalRoom } | { ok: false; error: string } {
    const ctx = this.getRoomBySocket(socketId);
    if (!ctx) return { ok: false, error: 'Not in a room' };
    const { room, player } = ctx;
    if (room.status !== 'lobby') return { ok: false, error: 'Match already started' };

    if (patch.color) {
      if (!isValidTokenColorId(patch.color)) {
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

    if (patch.gameMode && player.isHost) {
      const modeCfg = GAME_MODES.find((m) => m.id === patch.gameMode);
      if (!modeCfg || !modeCfg.implemented) {
        return { ok: false, error: 'That game mode is coming in the next update.' };
      }
      room.gameMode = patch.gameMode;
      if (patch.gameMode !== 'classic') {
        room.allowOneOpenOnce = false;
      }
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
    const modeCfg = GAME_MODES.find((m) => m.id === room.gameMode);
    if (!modeCfg || !modeCfg.implemented) {
      return { ok: false, error: 'Selected game mode is coming in the next update.' };
    }
    if (room.gameMode === 'tag-team-2v2') {
      if (room.players.length !== 4) {
        return { ok: false, error: '2v2 Tag-Team strictly requires 4 human players online.' };
      }
    } else if (room.players.length < 2 || room.players.length > 4) {
      return { ok: false, error: 'Online match requires 2 to 4 players.' };
    }

    const targetSeats = getSeatsForPlayerCount(room.players.length);
    room.players.forEach((p, idx) => {
      p.seat = targetSeats[idx];
    });

    room.status = 'playing';
    room.matchStartedAt = Date.now();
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
      })),
      room.gameMode,
      { allowOneOpenOnce: room.gameMode === 'classic' && Boolean(room.allowOneOpenOnce) }
    );

    if (room.gameMode === 'gamble') {
      room.gambleWeights = {};
      for (const p of room.players) {
        room.gambleWeights[p.id] = createInitialDiceWeights();
      }
    } else {
      room.gambleWeights = undefined;
    }

    // Add extra 8-second grace buffer on Turn 1 when playing any JJK Domain Intro theme
    if (isDomainIntroTheme(room.theme) && room.game) {
      if (room.game.turnDeadline) {
        room.game.turnDeadline += DOMAIN_INTRO_GRACE_MS;
      }
      if (room.game.betDeadline) {
        room.game.betDeadline += DOMAIN_INTRO_GRACE_MS;
      }
      if (room.game.declareDeadline) {
        room.game.declareDeadline += DOMAIN_INTRO_GRACE_MS;
      }
    }

    return { ok: true, room };
  }

  public rollDice(
    socketId: string,
    meta?: { roomCode?: string; playerId?: string; seatIndex?: SeatIndex },
    overrideDice?: number
  ):
    | { ok: true; room: InternalRoom; result: _RollResult; privateFeedback?: Array<{ playerId: string; kind: 'jackpot' | 'nerf'; message: string }> }
    | { ok: false; error: string } {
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
      const game = ctx.room.game;
      const isValidOverride =
        typeof overrideDice === 'number' &&
        Number.isInteger(overrideDice) &&
        (game.gameMode === 'reverse-cursed'
          ? overrideDice >= -6 && overrideDice <= 6
          : overrideDice >= 1 && overrideDice <= 6);
      let forcedDice: number | undefined;
      if (game.gameMode === 'gamble') {
        ctx.room.gambleWeights = ctx.room.gambleWeights ?? {};
        const baseWeights = ctx.room.gambleWeights[ctx.player.id] ?? createInitialDiceWeights();
        const effectiveWeights: DiceWeights = [...baseWeights];
        const gamePlayer = game.players.find((p) => p.id === ctx.player.id);
        // Silent secret anti-stuck boost: multiply hidden weight for 6 by 2x when 0 active tokens on board
        if (gamePlayer && hasNoActiveTokensOnBoard(gamePlayer)) {
          effectiveWeights[5] = effectiveWeights[5] * 2;
        }
        forcedDice = isValidOverride ? overrideDice : weightedRollDie(effectiveWeights);
        // Reset active player's weights back to [1,1,1,1,1,1] immediately after using them
        ctx.room.gambleWeights[ctx.player.id] = createInitialDiceWeights();
      } else if (isValidOverride) {
        forcedDice = overrideDice;
      }

      const result: RollResult = applyRoll(game, ctx.player.id, forcedDice);
      const privateFeedback: Array<{ playerId: string; kind: 'jackpot' | 'nerf'; message: string }> = [];

      if (game.gameMode === 'gamble') {
        ctx.room.gambleWeights = ctx.room.gambleWeights ?? {};
        for (const loserId of result.gambleLosers ?? []) {
          const w = ctx.room.gambleWeights[loserId] ?? createInitialDiceWeights();
          const randIdx = Math.floor(Math.random() * 6);
          w[randIdx] = Math.max(0.0625, w[randIdx] * 0.5);
          ctx.room.gambleWeights[loserId] = w;
          privateFeedback.push({
            playerId: loserId,
            kind: 'nerf',
            message: "Wrong bet! A secret number's odds were halved...",
          });
        }
        for (const winnerId of result.gambleWinners ?? []) {
          privateFeedback.push({
            playerId: winnerId,
            kind: 'jackpot',
            message: 'Jackpot! Pick a number (1–6) to secretly double its odds!',
          });
        }
      }

      return { ok: true, room: ctx.room, result, privateFeedback };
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
        this.markMatchFinished(ctx.room);
      }
      return { ok: true, room: ctx.room, result };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  }

  public freezeToken(
    socketId: string,
    targetPlayerId: string,
    targetTokenId: number,
    meta?: { roomCode?: string; playerId?: string }
  ): { ok: true; room: InternalRoom; result: FreezeResult } | { ok: false; error: string } {
    const ctx = this.getRoomBySocket(socketId);
    if (!ctx || !ctx.room.game) return { ok: false, error: 'No active game' };
    if (meta?.roomCode && meta.roomCode.trim().toUpperCase() !== ctx.room.code) {
      return { ok: false, error: 'Room code mismatch' };
    }
    if (meta?.playerId && meta.playerId !== ctx.player.id) {
      return { ok: false, error: 'Player identity mismatch' };
    }
    try {
      const result = applyFreezeTarget(ctx.room.game, ctx.player.id, targetPlayerId, targetTokenId);
      return { ok: true, room: ctx.room, result };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  }

  public skipFreeze(
    socketId: string,
    meta?: { roomCode?: string; playerId?: string }
  ): { ok: true; room: InternalRoom; result: FreezeResult } | { ok: false; error: string } {
    const ctx = this.getRoomBySocket(socketId);
    if (!ctx || !ctx.room.game) return { ok: false, error: 'No active game' };
    if (meta?.roomCode && meta.roomCode.trim().toUpperCase() !== ctx.room.code) {
      return { ok: false, error: 'Room code mismatch' };
    }
    if (meta?.playerId && meta.playerId !== ctx.player.id) {
      return { ok: false, error: 'Player identity mismatch' };
    }
    try {
      const result = skipFreezeTurn(ctx.room.game, ctx.player.id);
      return { ok: true, room: ctx.room, result };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  }

  public chooseLaw(
    socketId: string,
    lawId: LawId,
    secondaryLawId?: LawId,
    meta?: { roomCode?: string; playerId?: string }
  ): { ok: true; room: InternalRoom; result: LawChoiceResult } | { ok: false; error: string } {
    const ctx = this.getRoomBySocket(socketId);
    if (!ctx || !ctx.room.game) return { ok: false, error: 'No active game' };
    if (meta?.roomCode && meta.roomCode.trim().toUpperCase() !== ctx.room.code) {
      return { ok: false, error: 'Room code mismatch' };
    }
    if (meta?.playerId && meta.playerId !== ctx.player.id) {
      return { ok: false, error: 'Player identity mismatch' };
    }
    try {
      const result = applyLawChoice(ctx.room.game, ctx.player.id, lawId, secondaryLawId);
      return { ok: true, room: ctx.room, result };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  }

  public placeBet(
    socketId: string,
    guess: number
  ): { ok: true; room: InternalRoom; allBetsPlaced: boolean } | { ok: false; error: string } {
    const ctx = this.getRoomBySocket(socketId);
    if (!ctx || !ctx.room.game) return { ok: false, error: 'No active game' };
    try {
      const res = placeGambleBet(ctx.room.game, ctx.player.id, guess);
      return { ok: true, room: ctx.room, allBetsPlaced: res.allBetsPlaced };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  }

  public chooseGambleBuff(
    socketId: string,
    chosenNumber: number
  ): { ok: true; room: InternalRoom; feedback: string } | { ok: false; error: string } {
    const ctx = this.getRoomBySocket(socketId);
    if (!ctx || !ctx.room.game) return { ok: false, error: 'No active game' };
    try {
      const res = resolveGambleBuffChoice(ctx.room.game, ctx.player.id, chosenNumber);
      ctx.room.gambleWeights = ctx.room.gambleWeights ?? {};
      const w = ctx.room.gambleWeights[ctx.player.id] ?? createInitialDiceWeights();
      w[res.appliedNumber - 1] = Math.min(32, w[res.appliedNumber - 1] * 2);
      ctx.room.gambleWeights[ctx.player.id] = w;
      return {
        ok: true,
        room: ctx.room,
        feedback: 'Jackpot! Your chosen number was secretly boosted!',
      };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  }

  public snatchRoll(socketId: string): { ok: true; room: InternalRoom } | { ok: false; error: string } {
    const ctx = this.getRoomBySocket(socketId);
    if (!ctx || !ctx.room.game) return { ok: false, error: 'No active game' };
    try {
      resolveSnatch(ctx.room.game, ctx.player.id);
      return { ok: true, room: ctx.room };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  }

  public playRevengeCard(
    socketId: string,
    cardId: Exclude<RevengeCardId, 'snatch'>,
    params: { ownTokenId?: number; targetPlayerId?: string; targetTokenId?: number }
  ): { ok: true; room: InternalRoom; banner: ActionBannerEvent } | { ok: false; error: string } {
    const ctx = this.getRoomBySocket(socketId);
    if (!ctx || !ctx.room.game) return { ok: false, error: 'No active game' };
    try {
      const banner = useRevengeCard(ctx.room.game, ctx.player.id, cardId, params);
      return { ok: true, room: ctx.room, banner };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  }

  public dropChaosMine(
    socketId: string,
    trackIndex: number
  ): { ok: true; room: InternalRoom } | { ok: false; error: string } {
    const ctx = this.getRoomBySocket(socketId);
    if (!ctx || !ctx.room.game) return { ok: false, error: 'No active game' };
    try {
      placeChaosMine(ctx.room.game, ctx.player.id, trackIndex);
      return { ok: true, room: ctx.room };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  }

  public declareAndMove(
    socketId: string,
    claimedDice: number,
    tokenId: number | null
  ): { ok: true; room: InternalRoom } | { ok: false; error: string } {
    const ctx = this.getRoomBySocket(socketId);
    if (!ctx || !ctx.room.game) return { ok: false, error: 'No active game' };
    try {
      applyDeclareAndMove(ctx.room.game, ctx.player.id, claimedDice, tokenId);
      return { ok: true, room: ctx.room };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  }

  public callBluff(
    socketId: string
  ):
    | { ok: true; room: InternalRoom; outcome: BluffOutcomeEvent; cutSoundOwnerId: string | null }
    | { ok: false; error: string } {
    const ctx = this.getRoomBySocket(socketId);
    if (!ctx || !ctx.room.game) return { ok: false, error: 'No active game' };
    try {
      const res = resolveBluffCall(ctx.room.game, ctx.player.id);
      if (res.gameOver) this.markMatchFinished(ctx.room);
      return { ok: true, room: ctx.room, outcome: res.outcome, cutSoundOwnerId: res.cutSoundOwnerId };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  }

  public autoResolveTimeout(
    roomCode: string
  ):
    | { kind: 'freeze'; room: InternalRoom; result: FreezeResult }
    | { kind: 'law'; room: InternalRoom; result: LawChoiceResult }
    | { kind: 'roll'; room: InternalRoom; result: RollResult }
    | { kind: 'move'; room: InternalRoom; result: MoveResult }
    | { kind: 'state'; room: InternalRoom; feedbacks?: Array<{ playerId: string; kind: 'jackpot' | 'nerf'; message: string }> }
    | { kind: 'bluff'; room: InternalRoom; outcome: BluffOutcomeEvent; cutSoundOwnerId: string | null }
    | null {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room || room.status !== 'playing' || !room.game) return null;
    const game = room.game;
    const now = Date.now();

    if (game.phase === 'WAIT_FREEZE' && game.freezeDeadline && now >= game.freezeDeadline - 50) {
      const actor = game.players.find((p) => p.seat === game.currentTurnSeat);
      if (!actor) return null;
      const result = skipFreezeTurn(game, actor.id);
      return { kind: 'freeze', room, result };
    }

    if (game.phase === 'WAIT_LAW_CHOICE' && game.pendingLawChoice && now >= game.pendingLawChoice.deadline - 50) {
      const pending = game.pendingLawChoice;
      const activeLaws = game.activeLaws ?? [];
      if (pending.stage === 'repeal' && activeLaws.length > 0) {
        const result = applyLawChoice(game, pending.playerId, 'law-of-repeal', activeLaws[0].id);
        return { kind: 'law', room, result };
      }
      if (pending.stage === 'replace' && pending.pendingLawToAdd && activeLaws.length > 0) {
        const result = applyLawChoice(game, pending.playerId, pending.pendingLawToAdd, activeLaws[0].id);
        return { kind: 'law', room, result };
      }
      const chosen = pending.choices[0];
      const secondary =
        chosen === 'law-of-repeal' || activeLaws.length >= 5 ? activeLaws[0]?.id : undefined;
      const result = applyLawChoice(game, pending.playerId, chosen, secondary);
      return { kind: 'law', room, result };
    }

    // Gamble Mode: mandatory 6s bet auto-fills random bets
    if (game.phase === 'WAIT_BET' && game.betDeadline && now >= game.betDeadline - 50) {
      autoFillMissingGambleBets(game);
      return { kind: 'state', room };
    }

    // Gamble Mode: 6s Jackpot buff timeout defaults to doubling 6
    if (game.phase === 'WAIT_GAMBLE_BUFF' && game.gambleBuffDeadline && now >= game.gambleBuffDeadline - 50) {
      const feedbacks: Array<{ playerId: string; kind: 'jackpot' | 'nerf'; message: string }> = [];
      const pendingIds = [...(game.pendingGambleBuffPlayerIds ?? [])];
      room.gambleWeights = room.gambleWeights ?? {};
      for (const pid of pendingIds) {
        const res = resolveGambleBuffChoice(game, pid, 6);
        const w = room.gambleWeights[pid] ?? createInitialDiceWeights();
        w[res.appliedNumber - 1] = Math.min(32, w[res.appliedNumber - 1] * 2);
        room.gambleWeights[pid] = w;
        feedbacks.push({
          playerId: pid,
          kind: 'jackpot',
          message: 'Jackpot! Your chosen number was secretly boosted!',
        });
      }
      return { kind: 'state', room, feedbacks };
    }

    // Revenge Mode: 3s Snatch window auto-skips to original roller
    if (game.phase === 'WAIT_SNATCH' && game.pendingSnatch && now >= game.pendingSnatch.deadline - 50) {
      skipSnatch(game);
      return { kind: 'state', room };
    }

    // Liar's Dice: 12s declare window auto-declares the truth + moves smart legal token (or passes)
    if (game.phase === 'WAIT_DECLARE' && game.declareDeadline && now >= game.declareDeadline - 50) {
      const actor = game.players.find((p) => p.seat === game.currentTurnSeat);
      if (!actor || game.diceValue === null) return null;
      const legal = getLegalTokenIds(actor, game.diceValue);
      const tokenId = legal.length > 0 ? legal[0] : null;
      applyDeclareAndMove(game, actor.id, game.diceValue, tokenId);
      return { kind: 'state', room };
    }

    // Liar's Dice: 3s CALL BLUFF! window expires -> move stands!
    if (game.phase === 'WAIT_BLUFF' && game.pendingBluff && now >= game.pendingBluff.deadline - 50) {
      const res = resolveBluffTimeout(game);
      if (res.gameOver) this.markMatchFinished(room);
      return { kind: 'bluff', room, outcome: res.outcome, cutSoundOwnerId: res.cutSoundOwnerId };
    }

    // Culling Law of Rush (8s) & Board Chaos (15s / 7s Sudden Death)
    if (
      (game.gameMode === 'culling' || game.gameMode === 'board-chaos') &&
      game.turnDeadline &&
      now >= game.turnDeadline - 50 &&
      (game.phase === 'WAIT_ROLL' || game.phase === 'WAIT_MOVE')
    ) {
      const actor = game.players.find((p) => p.seat === game.currentTurnSeat);
      if (!actor) return null;
      if (game.phase === 'WAIT_ROLL') {
        const result = applyRoll(game, actor.id);
        return { kind: 'roll', room, result };
      }
      const tokenId = chooseSmartBotToken(game, actor.id);
      const result = applyMove(game, actor.id, tokenId);
      if (result.gameOver) this.markMatchFinished(room);
      return { kind: 'move', room, result };
    }

    return null;
  }

  public returnToLobby(socketId: string): { ok: true; room: InternalRoom } | { ok: false; error: string } {
    const ctx = this.getRoomBySocket(socketId);
    if (!ctx) return { ok: false, error: 'Room not found' };
    if (!ctx.player.isHost) return { ok: false, error: 'Only host can return room to lobby' };
    ctx.room.status = 'lobby';
    ctx.room.matchStartedAt = null;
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
        const reason: 'empty' | 'finished' = room.status === 'finished' ? 'finished' : 'empty';
        this.rooms.delete(room.code);
        this.hooks?.onRoomClosed?.({ roomCode: room.code, reason });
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
            this.markMatchFinished(room);
            room.game.lastEventText = `${leaving.username} left — ${remaining[0]?.username ?? 'Player'} wins!`;
          } else {
            gp.finishedRank = 4;
            if (room.game.currentTurnSeat === gp.seat) {
              const nextSeat = getNextActiveSeat(room.game, gp.seat, true);
              room.game.diceValue = null;
              room.game.legalTokenIds = [];
              room.game.consecutiveSixes = 0;
              room.game.freezeTargets = [];
              room.game.freezeDeadline = null;
              room.game.pendingLawChoice = null;
              room.game.pendingSnatch = null;
              room.game.pendingBluff = null;
              room.game.hasSecretRoll = false;
              beginTurnWaitPhase(room.game, nextSeat);
            } else if (room.game.phase === 'WAIT_BET') {
              const actor = room.game.players.find((p) => p.seat === room.game!.currentTurnSeat);
              const eligible = room.game.players.filter((p) => p.finishedRank === null && p.id !== actor?.id);
              if (eligible.every((p) => room.game!.gambleBets?.[p.id] !== undefined)) {
                room.game.phase = 'WAIT_ROLL';
                room.game.betDeadline = null;
              }
            } else if (room.game.phase === 'WAIT_GAMBLE_BUFF' && room.game.pendingGambleBuffPlayerIds) {
              room.game.pendingGambleBuffPlayerIds = room.game.pendingGambleBuffPlayerIds.filter((id) => id !== leaving.id);
              if (room.game.pendingGambleBuffPlayerIds.length === 0) {
                const resumeSeat = room.game.gambleResumeSeat ?? room.game.currentTurnSeat;
                const resumePhase = room.game.gambleResumePhase ?? 'WAIT_BET';
                room.game.gambleBuffDeadline = null;
                if (resumePhase === 'WAIT_MOVE') room.game.phase = 'WAIT_MOVE';
                else beginTurnWaitPhase(room.game, resumeSeat);
              }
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
