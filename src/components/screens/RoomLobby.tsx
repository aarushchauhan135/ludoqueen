import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  HelpCircle,
  Lock,
  MessageCircle,
  Mic,
  MicOff,
  Play,
  Unlock,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BOARD_THEMES, GAME_MODES, TOKEN_COLOR_MAP, TOKEN_SHAPES } from '@shared/constants';
import type { BoardThemeId, GameModeId, RoomState, TokenColorId, TokenShapeId } from '@shared/types';
import type { VoiceChatState } from '@/webrtc/useVoiceChat';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { ColorShapePicker } from '@/components/ui/ColorShapePicker';
import { GlossyButton } from '@/components/ui/GlossyButton';
import { ModeBadge, ModeIcon } from '@/components/ui/ModeBadge';
import { Token3D } from '@/components/ui/Token3D';
import { unlockDomainAudio } from '@/utils/domainIntroAudio';

interface RoomLobbyProps {
  room: RoomState;
  selfPlayerId: string;
  voice: VoiceChatState;
  unreadChat: number;
  errorMsg: string | null;
  onLeave: () => void;
  onOpenHelp: (tab?: GameModeId | 'basics') => void;
  onToggleLock: () => void;
  onUpdateCustomization: (patch: {
    color?: TokenColorId;
    shape?: TokenShapeId;
    theme?: BoardThemeId;
    gameMode?: GameModeId;
  }) => void;
  onStartGame: () => void;
  onOpenChat: () => void;
}

export const RoomLobby: React.FC<RoomLobbyProps> = ({
  room,
  selfPlayerId,
  voice,
  unreadChat,
  errorMsg,
  onLeave,
  onOpenHelp,
  onToggleLock,
  onUpdateCustomization,
  onStartGame,
  onOpenChat,
}) => {
  const [copied, setCopied] = useState(false);

  const selfPlayer = room.players.find((p) => p.id === selfPlayerId);
  const isHost = Boolean(selfPlayer?.isHost);
  const gameMode: GameModeId = room.gameMode ?? 'classic';
  const isTagTeam = gameMode === 'tag-team-2v2';
  const requiredPlayers = isTagTeam ? 4 : 2;
  const canStart = isHost && room.players.length >= requiredPlayers && room.players.length <= 4;

  const takenColors = useMemo(() => {
    const map: Partial<Record<TokenColorId, string>> = {};
    for (const p of room.players) {
      if (p.id !== selfPlayerId) {
        map[p.color] = p.username;
      }
    }
    return map;
  }, [room.players, selfPlayerId]);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <div className="min-h-full w-full max-w-4xl mx-auto px-4 py-4 pt-safe pb-safe flex flex-col gap-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onLeave}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl royal-panel text-sm font-bold text-amber-200 hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" /> Leave Room
        </button>

        {/* Room Code & Lock */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={copyCode}
            className="flex items-center gap-2 px-3.5 py-2 rounded-2xl royal-panel border-amber-300/60"
            title="Copy Room Code"
          >
            <span className="text-xs text-indigo-200">CODE:</span>
            <span className="font-display font-bold text-base tracking-[0.22em] text-amber-300">
              {room.code}
            </span>
            {copied ? (
              <Check className="w-4 h-4 text-emerald-400" />
            ) : (
              <Copy className="w-4 h-4 text-amber-200" />
            )}
          </button>

          {isHost ? (
            <GlossyButton
              variant={room.isLocked ? 'crimson' : 'emerald'}
              size="sm"
              onClick={onToggleLock}
            >
              {room.isLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              {room.isLocked ? 'Locked' : 'Unlocked'}
            </GlossyButton>
          ) : (
            <span
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 ${
                room.isLocked
                  ? 'bg-rose-500/20 border-rose-400/60 text-rose-200'
                  : 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
              }`}
            >
              {room.isLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              {room.isLocked ? 'Locked' : 'Open'}
            </span>
          )}
        </div>
      </div>

      {/* Room Title + Voice & Chat Strip */}
      <div className="royal-panel rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display font-bold text-xl sm:text-2xl text-amber-200">
              {room.name}
            </h1>
            <ModeBadge modeId={gameMode} />
            {gameMode === 'classic' && room.allowOneOpenOnce && (
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-300/60 text-[10px] font-black text-emerald-100">
                1-Open
              </span>
            )}
            <button
              type="button"
              onClick={() => onOpenHelp(gameMode)}
              title="Mode Rules"
              className="w-6 h-6 rounded-full bg-amber-400/20 border border-amber-300/60 text-amber-200 flex items-center justify-center hover:bg-amber-400/35"
            >
              <HelpCircle className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-xs text-indigo-200/80">
            {room.players.length}/4 Players seated •{' '}
            {isTagTeam
              ? room.players.length < 4
                ? '2v2 Tag-Team requires strictly 4 players'
                : 'Team A (Seats 1 & 3) vs Team B (Seats 2 & 4) ready!'
              : `Waiting for ${room.players.length < 2 ? 'at least 2 players' : 'host to start'}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void voice.toggleMute()}
            title={voice.micError ? voice.micError : voice.statusLabel}
            className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition ${
              voice.status === 'mic-denied'
                ? 'bg-amber-500/25 border-amber-400/70 text-amber-100'
                : voice.status === 'connecting'
                  ? 'bg-sky-500/25 border-sky-300/70 text-sky-100 animate-pulse'
                  : voice.status === 'connected'
                    ? 'bg-emerald-500/25 border-emerald-300 text-emerald-100 shadow-[0_0_12px_rgba(16,185,129,0.4)]'
                    : 'bg-rose-500/20 border-rose-400/60 text-rose-100'
            }`}
          >
            {voice.isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            <span>{voice.statusLabel}</span>
            {voice.isRelayMode && !voice.isMuted && (
              <span className="text-[10px] opacity-80">(Relay)</span>
            )}
          </button>

          <button
            type="button"
            onClick={voice.toggleDeafen}
            title={voice.isDeafened ? 'Unmute Speakers' : 'Deafen Speakers'}
            className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 ${
              voice.isDeafened
                ? 'bg-amber-500/25 border-amber-400 text-amber-100'
                : 'bg-white/10 border-white/20 text-white'
            }`}
          >
            {voice.isDeafened ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenChat}
            className="relative px-3 py-2 rounded-xl bg-indigo-800/80 border border-amber-300/40 text-xs font-bold text-amber-100 flex items-center gap-1.5"
          >
            <MessageCircle className="w-4 h-4" /> Chat
            {unreadChat > 0 && (
              <span className="px-1.5 min-w-[18px] h-[18px] rounded-full bg-rose-500 text-white text-[10px] font-extrabold flex items-center justify-center">
                {unreadChat}
              </span>
            )}
          </button>
        </div>
      </div>

      {voice.micError && (
        <div className="px-4 py-2 rounded-2xl bg-amber-500/15 border border-amber-400/50 text-xs text-amber-100">
          Voice Mic Note: {voice.micError} (You can still hear players on supported connections.)
        </div>
      )}

      {errorMsg && (
        <div className="px-4 py-2.5 rounded-2xl bg-rose-500/20 border border-rose-400/60 text-xs text-rose-100">
          {errorMsg}
        </div>
      )}

      {/* 4 Seated Player Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[0, 1, 2, 3].map((slotIdx) => {
          const p = room.players[slotIdx];
          if (!p) {
            return (
              <div
                key={slotIdx}
                className="rounded-2xl border-2 border-dashed border-white/15 bg-black/20 p-4 flex flex-col items-center justify-center text-center min-h-[124px]"
              >
                <span className="text-xs font-bold text-indigo-200/50">Open Seat</span>
                <span className="text-[10px] text-indigo-200/40 mt-1">Share code {room.code}</span>
              </div>
            );
          }

          const c = TOKEN_COLOR_MAP[p.color] || TOKEN_COLOR_MAP.red;
          const shapeName = TOKEN_SHAPES.find((s) => s.id === p.shape)?.name ?? 'Pawn';
          const speaking = Boolean(voice.speakingPlayerIds[p.id] || p.isSpeaking);

          return (
            <div
              key={p.id}
              className={`rounded-2xl p-3 border flex flex-col items-center text-center gap-2 transition ${
                p.id === selfPlayerId
                  ? 'royal-panel border-amber-300/80'
                  : 'bg-black/30 border-white/15'
              }`}
            >
              <AvatarBadge
                avatar={p.avatar}
                username={p.username}
                colorId={p.color}
                size="md"
                isHost={p.isHost}
                isSpeaking={speaking}
                isMuted={p.id === selfPlayerId ? voice.isMuted : p.isMuted}
              />
              <div className="min-w-0 w-full">
                <div className="font-display font-bold text-sm text-white truncate">
                  {p.username} {p.id === selfPlayerId ? '(You)' : ''}
                </div>
                {isTagTeam && (
                  <span
                    className={`mt-0.5 inline-block px-2 py-0.5 rounded-full text-[9px] font-black border ${
                      slotIdx % 2 === 0
                        ? 'bg-cyan-500/25 border-cyan-300/60 text-cyan-100'
                        : 'bg-amber-500/25 border-amber-300/60 text-amber-100'
                    }`}
                  >
                    Team {slotIdx % 2 === 0 ? 'A' : 'B'}
                  </span>
                )}
                <div className="flex items-center justify-center gap-1.5 mt-1">
                  <Token3D color={p.color} shape={p.shape} size={22} />
                  <span className="text-[11px] font-semibold truncate" style={{ color: c.light }}>
                    {c.name.split(' ').slice(-1)[0]} • {shapeName.split(' ').slice(-1)[0]}
                  </span>
                </div>
                {p.hasCustomCutSound && (
                  <span className="mt-1 inline-block px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/40 text-[9px] font-bold text-rose-200">
                    Custom Cut Audio
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Board Theme (Host) + Personal Color/Shape Picker */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="royal-panel rounded-3xl p-4 space-y-3">
          <div>
            <span className="block text-xs font-bold uppercase tracking-wider text-amber-300 mb-2">
              Game Mode {isHost ? '(Host Picks)' : ''}
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {GAME_MODES.filter((m) => m.implemented).map((m) => {
                const active = gameMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={!isHost}
                    onClick={() => onUpdateCustomization({ gameMode: m.id })}
                    className={`px-2 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 transition ${
                      active
                        ? 'border-amber-300 bg-amber-400/25 text-amber-100'
                        : 'border-white/10 bg-black/25 text-indigo-200/80'
                    } ${!isHost ? 'cursor-default opacity-80' : 'hover:bg-white/10 cursor-pointer'}`}
                  >
                    <ModeIcon icon={m.icon} className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{m.shortName}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <span className="block text-xs font-bold uppercase tracking-wider text-amber-300 pt-1">
            Room Board Theme {isHost ? '(Host Picks)' : ''}
          </span>
          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
            {BOARD_THEMES.map((t) => {
              const active = room.theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  disabled={!isHost}
                  onClick={() => onUpdateCustomization({ theme: t.id })}
                  className={`w-full text-left px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-between transition ${
                    active
                      ? 'border-amber-300 bg-amber-400/20 text-amber-100'
                      : 'border-white/10 bg-black/25 text-indigo-200/80'
                  } ${!isHost ? 'cursor-default opacity-80' : 'hover:bg-white/10 cursor-pointer'}`}
                >
                  <span>{t.name}</span>
                  {active && <Check className="w-3.5 h-3.5 text-amber-300" />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-2 royal-panel rounded-3xl p-4">
          {selfPlayer && (
            <ColorShapePicker
              selectedColor={selfPlayer.color}
              selectedShape={selfPlayer.shape}
              takenColors={takenColors}
              onSelectColor={(color) => onUpdateCustomization({ color })}
              onSelectShape={(shape) => onUpdateCustomization({ shape })}
              compact
            />
          )}
        </div>
      </div>

      {/* Start Match Button */}
      {isHost ? (
        <GlossyButton
          variant="emerald"
          size="xl"
          className="w-full"
          disabled={!canStart}
          onClick={() => {
            void unlockDomainAudio();
            onStartGame();
          }}
        >
          <Play className="w-5 h-5 fill-current" />
          {room.players.length < requiredPlayers
            ? isTagTeam
              ? `Need 4 Players for 2v2 (${room.players.length}/4)`
              : 'Need at least 2 Players to Start'
            : `Start Match (${room.players.length} Players)`}
        </GlossyButton>
      ) : (
        <div className="text-center py-3 rounded-2xl royal-panel text-sm font-bold text-amber-200">
          Waiting for host ({room.players.find((p) => p.isHost)?.username}) to start the match...
        </div>
      )}
    </div>
  );
};
