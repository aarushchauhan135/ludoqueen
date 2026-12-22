import crypto from 'node:crypto';
import { GAME_MODES } from '../shared/constants';
import type { BoardThemeId, GameModeId } from '../shared/types';

export const MAX_RECENT_EVENTS = 50;

export type AdminEventType =
  | 'player_connected'
  | 'player_disconnected'
  | 'room_created'
  | 'room_joined'
  | 'match_started'
  | 'match_completed'
  | 'room_closed'
  | 'room_returned_lobby';

export interface AdminEvent {
  id: number;
  type: AdminEventType;
  message: string;
  timestamp: number;
  roomCode?: string;
  mode?: GameModeId;
}

export interface AdminRoomSnapshot {
  roomCode: string;
  mode: GameModeId;
  status: 'lobby' | 'playing' | 'finished';
  playerCount: number;
  maxPlayers: number;
  isLocked: boolean;
  theme: BoardThemeId;
  createdAt: number;
}

export interface AdminStatsSnapshot {
  serverStartedAt: number;
  serverTime: number;
  uptimeMs: number;
  uptimeSeconds: number;
  uptime: string;
  onlinePlayers: number;
  peakOnlinePlayers: number;
  activeRooms: number;
  playingRooms: number;
  totalConnections: number;
  totalMatchesStarted: number;
  totalMatchesCompleted: number;
  modeCounts: Record<GameModeId, number>;
  rooms: AdminRoomSnapshot[];
  recentEvents: AdminEvent[];
}

export type AdminAuthResult = 'ok' | 'unconfigured' | 'unauthorized';

export function verifyAdminKey(
  provided: string | undefined,
  expected: string | undefined
): AdminAuthResult {
  if (!expected || expected.trim().length === 0) {
    return 'unconfigured';
  }
  if (typeof provided !== 'string' || provided.length === 0) {
    return 'unauthorized';
  }
  const providedBuf = Buffer.from(provided, 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');
  if (providedBuf.length !== expectedBuf.length) {
    return 'unauthorized';
  }
  return crypto.timingSafeEqual(providedBuf, expectedBuf) ? 'ok' : 'unauthorized';
}

export function formatDurationMMSS(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function formatUptime(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}

function createInitialModeCounts(): Record<GameModeId, number> {
  const counts = {} as Record<GameModeId, number>;
  for (const mode of GAME_MODES) {
    counts[mode.id] = 0;
  }
  return counts;
}

export class ServerObservability {
  public readonly serverStartedAt: number;
  private peakOnlinePlayers = 0;
  private totalConnections = 0;
  private totalMatchesStarted = 0;
  private totalMatchesCompleted = 0;
  private modeCounts: Record<GameModeId, number>;

  // Strictly bounded circular buffer (never exceeds MAX_RECENT_EVENTS entries)
  private eventRing: Array<AdminEvent | undefined>;
  private eventWriteIdx = 0;
  private eventCount = 0;
  private nextEventId = 1;

  constructor(now = Date.now()) {
    this.serverStartedAt = now;
    this.modeCounts = createInitialModeCounts();
    this.eventRing = new Array(MAX_RECENT_EVENTS);
  }

  private pushEvent(
    type: AdminEventType,
    message: string,
    extra?: { roomCode?: string; mode?: GameModeId }
  ): void {
    const event: AdminEvent = {
      id: this.nextEventId++,
      type,
      message,
      timestamp: Date.now(),
      ...(extra?.roomCode ? { roomCode: extra.roomCode } : {}),
      ...(extra?.mode ? { mode: extra.mode } : {}),
    };
    this.eventRing[this.eventWriteIdx] = event;
    this.eventWriteIdx = (this.eventWriteIdx + 1) % MAX_RECENT_EVENTS;
    if (this.eventCount < MAX_RECENT_EVENTS) {
      this.eventCount++;
    }
  }

  public getRecentEvents(): AdminEvent[] {
    const events: AdminEvent[] = [];
    for (let i = 0; i < this.eventCount; i++) {
      const idx = (this.eventWriteIdx - 1 - i + MAX_RECENT_EVENTS) % MAX_RECENT_EVENTS;
      const ev = this.eventRing[idx];
      if (ev) events.push(ev);
    }
    return events;
  }

  public recordConnection(onlineCount: number): void {
    this.totalConnections++;
    if (onlineCount > this.peakOnlinePlayers) {
      this.peakOnlinePlayers = onlineCount;
    }
    console.log(`[PLAYER] Connected | online=${onlineCount}`);
    this.pushEvent('player_connected', `Player connected (online=${onlineCount})`);
  }

  public recordDisconnection(onlineCount: number): void {
    console.log(`[PLAYER] Disconnected | online=${onlineCount}`);
    this.pushEvent('player_disconnected', `Player disconnected (online=${onlineCount})`);
  }

  public recordRoomCreated(
    code: string,
    mode: GameModeId,
    hostName: string,
    roomCount: number
  ): void {
    const safeHost = hostName.replace(/[\r\n]+/g, ' ').trim() || 'RoyalPlayer';
    console.log(`[ROOM] Created ${code} | mode=${mode} | host=${safeHost} | rooms=${roomCount}`);
    this.pushEvent('room_created', `Room ${code} created (${mode}, host=${safeHost})`, {
      roomCode: code,
      mode,
    });
  }

  public recordRoomJoined(
    code: string,
    mode: GameModeId,
    playerName: string,
    playerCount: number
  ): void {
    const safeName = playerName.replace(/[\r\n]+/g, ' ').trim() || 'RoyalPlayer';
    this.pushEvent('room_joined', `${safeName} joined ${code} (${playerCount}/4)`, {
      roomCode: code,
      mode,
    });
  }

  public recordMatchStarted(code: string, mode: GameModeId, playerCount: number): void {
    this.totalMatchesStarted++;
    this.modeCounts[mode] = (this.modeCounts[mode] ?? 0) + 1;
    console.log(`[ROOM] Match started ${code} | mode=${mode} | players=${playerCount}`);
    this.pushEvent('match_started', `Match started in ${code} (${mode}, ${playerCount} players)`, {
      roomCode: code,
      mode,
    });
  }

  public recordMatchCompleted(code: string, mode: GameModeId, durationMs: number): void {
    this.totalMatchesCompleted++;
    const duration = formatDurationMMSS(durationMs);
    console.log(`[MATCH] Completed ${code} | mode=${mode} | duration=${duration}`);
    this.pushEvent('match_completed', `Match completed in ${code} (${mode}, ${duration})`, {
      roomCode: code,
      mode,
    });
  }

  public recordRoomClosed(code: string, reason: 'empty' | 'finished'): void {
    console.log(`[ROOM] Closed ${code} | reason=${reason}`);
    this.pushEvent('room_closed', `Room ${code} closed (${reason})`, {
      roomCode: code,
    });
  }

  public recordRoomReturnedLobby(code: string, mode: GameModeId): void {
    this.pushEvent('room_returned_lobby', `Room ${code} returned to lobby`, {
      roomCode: code,
      mode,
    });
  }

  public logHeartbeat(onlineCount: number, activeRooms: number, playingRooms: number): void {
    if (onlineCount <= 0) return;
    console.log(
      `[STATS] online=${onlineCount} | activeRooms=${activeRooms} | playing=${playingRooms}`
    );
  }

  public getSnapshot(onlineCount: number, rooms: AdminRoomSnapshot[]): AdminStatsSnapshot {
    const now = Date.now();
    const uptimeMs = Math.max(0, now - this.serverStartedAt);
    if (onlineCount > this.peakOnlinePlayers) {
      this.peakOnlinePlayers = onlineCount;
    }
    const playingRooms = rooms.filter((r) => r.status === 'playing').length;

    return {
      serverStartedAt: this.serverStartedAt,
      serverTime: now,
      uptimeMs,
      uptimeSeconds: Math.floor(uptimeMs / 1000),
      uptime: formatUptime(uptimeMs),
      onlinePlayers: onlineCount,
      peakOnlinePlayers: this.peakOnlinePlayers,
      activeRooms: rooms.length,
      playingRooms,
      totalConnections: this.totalConnections,
      totalMatchesStarted: this.totalMatchesStarted,
      totalMatchesCompleted: this.totalMatchesCompleted,
      modeCounts: { ...this.modeCounts },
      rooms,
      recentEvents: this.getRecentEvents(),
    };
  }
}
