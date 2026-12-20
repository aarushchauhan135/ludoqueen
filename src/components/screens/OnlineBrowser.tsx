import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, HelpCircle, KeyRound, Lock, Plus, RefreshCw, Unlock, Users } from 'lucide-react';
import { BOARD_THEME_MAP, GAME_MODES, GAME_MODE_MAP } from '@shared/constants';
import type { GameModeId, PublicRoomSummary } from '@shared/types';
import { GlossyButton } from '@/components/ui/GlossyButton';
import { ModeBadge, ModeIcon } from '@/components/ui/ModeBadge';

interface OnlineBrowserProps {
  rooms: PublicRoomSummary[];
  connected: boolean;
  errorMsg: string | null;
  onClearError: () => void;
  onBack: () => void;
  onOpenHelp: (tab?: GameModeId | 'basics') => void;
  onRefresh: () => void;
  onCreateRoom: (isLocked: boolean, gameMode: GameModeId, allowOneOpenOnce?: boolean) => void;
  onJoinByCode: (code: string) => void;
  onTapRoom: (room: PublicRoomSummary, enteredCode?: string) => void;
}

export const OnlineBrowser: React.FC<OnlineBrowserProps> = ({
  rooms,
  connected,
  errorMsg,
  onClearError,
  onBack,
  onOpenHelp,
  onRefresh,
  onCreateRoom,
  onJoinByCode,
  onTapRoom,
}) => {
  const [joinCode, setJoinCode] = useState('');
  const [createLocked, setCreateLocked] = useState(false);
  const [selectedMode, setSelectedMode] = useState<GameModeId>('classic');
  const [allowOneOpenOnce, setAllowOneOpenOnce] = useState(false);
  const [lockedPromptRoom, setLockedPromptRoom] = useState<PublicRoomSummary | null>(null);
  const [modalCode, setModalCode] = useState('');

  const handleCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase();
    if (cleaned.length < 4) return;
    onClearError();
    onJoinByCode(cleaned);
  };

  const handleRoomClick = (room: PublicRoomSummary) => {
    onClearError();
    if (room.isLocked) {
      setModalCode('');
      setLockedPromptRoom(room);
    } else {
      onTapRoom(room);
    }
  };

  const handleLockedModalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lockedPromptRoom) return;
    const cleaned = modalCode.trim().toUpperCase();
    if (!cleaned) return;
    onTapRoom(lockedPromptRoom, cleaned);
    setLockedPromptRoom(null);
  };

  return (
    <div className="min-h-full w-full max-w-3xl mx-auto px-4 py-4 pt-safe pb-safe flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl royal-panel text-sm font-bold text-amber-200 hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" /> Menu
        </button>
        <h1 className="font-display font-bold text-xl sm:text-2xl text-amber-200">
          Online Multiplayer
        </h1>
        <button
          type="button"
          onClick={onRefresh}
          title="Refresh rooms"
          className="w-10 h-10 rounded-2xl royal-panel flex items-center justify-center text-amber-200 hover:text-white"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {!connected && (
        <div className="px-4 py-3 rounded-2xl bg-amber-500/15 border border-amber-400/50 text-xs text-amber-100">
          Connecting to Ludo Queen game server... Make sure the backend server is running.
        </div>
      )}

      {errorMsg && (
        <div className="px-4 py-3 rounded-2xl bg-rose-500/20 border border-rose-400/60 text-xs text-rose-100 flex items-center justify-between gap-3">
          <span>{errorMsg}</span>
          <button type="button" onClick={onClearError} className="font-bold underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Create Room + Join by 6-Character Code */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="royal-panel rounded-3xl p-4 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display font-bold text-lg text-white">Create Private/Open Room</h2>
              <p className="text-xs text-indigo-200/80 mt-0.5">
                {GAME_MODE_MAP[selectedMode].tagline}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenHelp(selectedMode)}
              title="All 8 Modes Guide"
              className="w-8 h-8 rounded-xl bg-amber-400/20 border border-amber-300/60 text-amber-200 hover:bg-amber-400/30 flex items-center justify-center shrink-0"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
          </div>

          {/* 8-Mode Selector Grid (4 Playable Now + 4 Online-Only Coming Next) */}
          <div className="grid grid-cols-4 gap-1.5">
            {GAME_MODES.map((m) => {
              const active = selectedMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  disabled={!m.implemented}
                  onClick={() => setSelectedMode(m.id)}
                  title={m.implemented ? m.name : `${m.name} (Coming Next Update)`}
                  className={`relative p-1.5 rounded-xl border flex flex-col items-center justify-center text-center gap-0.5 transition ${
                    !m.implemented
                      ? 'bg-black/20 border-white/10 text-white/35 cursor-not-allowed'
                      : active
                        ? 'border-amber-300 bg-amber-400/25 text-white ring-1 ring-amber-300'
                        : 'bg-black/30 border-white/15 text-indigo-100 hover:bg-white/10'
                  }`}
                >
                  <ModeIcon icon={m.icon} className="w-3.5 h-3.5" />
                  <span className="text-[9px] font-bold leading-tight truncate max-w-full">
                    {m.shortName}
                  </span>
                  {!m.implemented && (
                    <span className="text-[7px] font-black uppercase text-sky-300/80">
                      Soon
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {selectedMode === 'classic' && (
            <div className="flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl bg-black/30 border border-amber-300/35">
              <div className="min-w-0">
                <div className="text-xs font-bold text-amber-100">1-Open Rescue (Once)</div>
                <div className="text-[10px] text-indigo-200/80 leading-tight">
                  Roll 1 to open a token once if stuck in base
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={allowOneOpenOnce}
                onClick={() => setAllowOneOpenOnce((v) => !v)}
                className={`relative w-10 h-5 rounded-full border transition shrink-0 ${
                  allowOneOpenOnce
                    ? 'bg-emerald-500 border-emerald-200'
                    : 'bg-slate-800 border-white/25'
                }`}
              >
                <span
                  className={`absolute top-0.5 w-3.5 h-3.5 rounded-full bg-white shadow transition-all ${
                    allowOneOpenOnce ? 'left-5' : 'left-0.5'
                  }`}
                />
              </button>
            </div>
          )}

          <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-black/30 border border-white/10">
            <span className="text-xs font-semibold flex items-center gap-1.5 text-amber-100">
              {createLocked ? <Lock className="w-3.5 h-3.5 text-rose-300" /> : <Unlock className="w-3.5 h-3.5 text-emerald-300" />}
              {createLocked ? 'Start Locked (Code required)' : 'Start Unlocked (One-tap join)'}
            </span>
            <button
              type="button"
              onClick={() => setCreateLocked((v) => !v)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                createLocked
                  ? 'bg-rose-500/25 border-rose-400 text-rose-100'
                  : 'bg-emerald-500/25 border-emerald-400 text-emerald-100'
              }`}
            >
              {createLocked ? 'Locked' : 'Open'}
            </button>
          </div>
          <GlossyButton
            variant="gold"
            size="lg"
            disabled={!connected}
            onClick={() =>
              onCreateRoom(
                createLocked,
                selectedMode,
                selectedMode === 'classic' && allowOneOpenOnce
              )
            }
            className="w-full"
          >
            <Plus className="w-5 h-5" /> Create {GAME_MODE_MAP[selectedMode].shortName} Room
          </GlossyButton>
        </div>

        <form onSubmit={handleCodeSubmit} className="royal-panel rounded-3xl p-4 flex flex-col justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-lg text-white">Join With Room Code</h2>
            <p className="text-xs text-indigo-200/80 mt-0.5">
              Enter any 6-character mixed alphanumeric code (e.g. A7K92X).
            </p>
          </div>
          <input
            type="text"
            value={joinCode}
            maxLength={6}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
            placeholder="ENTER 6-CHAR CODE"
            className="w-full rounded-xl bg-black/40 border border-amber-400/40 px-4 py-2.5 text-center font-display font-bold text-lg tracking-[0.32em] text-amber-200 placeholder:text-indigo-200/35 placeholder:tracking-normal focus:outline-none focus:border-amber-300"
          />
          <GlossyButton
            type="submit"
            variant="emerald"
            size="lg"
            disabled={!connected || joinCode.trim().length < 4}
            className="w-full"
          >
            <KeyRound className="w-4 h-4" /> Join Room
          </GlossyButton>
        </form>
      </div>

      {/* Live Active Rooms List */}
      <div className="royal-panel rounded-3xl p-4 flex-1 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <h2 className="font-display font-bold text-lg text-amber-100">
              Live Active Rooms ({rooms.length})
            </h2>
          </div>
          <span className="text-[11px] text-indigo-200/75">2–4 Players • No Bots</span>
        </div>

        {rooms.length === 0 ? (
          <div className="py-10 text-center text-sm text-indigo-200/70">
            No active rooms waiting right now. Create a room and invite friends!
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {rooms.map((room) => {
              const t = BOARD_THEME_MAP[room.theme];
              return (
                <motion.button
                  key={room.code}
                  type="button"
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => handleRoomClick(room)}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-black/30 hover:bg-white/10 border border-white/15 text-left transition cursor-pointer"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      {room.isLocked ? (
                        <Lock className="w-4 h-4 text-rose-400 shrink-0" />
                      ) : (
                        <Unlock className="w-4 h-4 text-emerald-400 shrink-0" />
                      )}
                      <span className="font-display font-bold text-base text-white truncate">
                        {room.name}
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-indigo-200/80">
                      <ModeBadge modeId={room.gameMode ?? 'classic'} compact />
                      {(room.gameMode ?? 'classic') === 'classic' && room.allowOneOpenOnce && (
                        <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-300/60 text-[9px] font-black text-emerald-100">
                          1-Open
                        </span>
                      )}
                      <span>{t?.name || 'Royal Classic'}</span>
                      <span>•</span>
                      <span>{room.isLocked ? 'Code Required' : 'Tap to Join'}</span>
                    </div>
                  </div>
                  <div className="shrink-0 flex flex-col items-end gap-1">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-900/90 border border-amber-400/40 text-xs font-extrabold text-amber-200">
                      <Users className="w-3.5 h-3.5" />
                      {room.playerCount}/{room.maxPlayers}
                    </span>
                    <span className="text-[10px] font-bold text-emerald-300">
                      {room.isLocked ? 'Enter Code' : 'Join →'}
                    </span>
                  </div>
                </motion.button>
              );
            })}
          </div>
        )}
      </div>

      {/* Locked Room Code Prompt Modal */}
      {lockedPromptRoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <form
            onSubmit={handleLockedModalSubmit}
            className="w-full max-w-sm royal-panel rounded-3xl p-5 space-y-4"
          >
            <div className="flex items-center gap-2 text-rose-300">
              <Lock className="w-5 h-5" />
              <h3 className="font-display font-bold text-lg text-white">
                {lockedPromptRoom.name}
              </h3>
            </div>
            <p className="text-xs text-indigo-200/85">
              This room is locked by the host. Enter its exact 6-character code to join.
            </p>
            <input
              type="text"
              autoFocus
              maxLength={6}
              value={modalCode}
              onChange={(e) => setModalCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              placeholder="6-CHAR CODE"
              className="w-full rounded-xl bg-black/45 border border-amber-400/45 px-4 py-2.5 text-center font-display font-bold text-lg tracking-[0.3em] text-amber-200 focus:outline-none"
            />
            <div className="flex gap-2">
              <GlossyButton
                variant="dark"
                size="md"
                className="flex-1"
                onClick={() => setLockedPromptRoom(null)}
              >
                Cancel
              </GlossyButton>
              <GlossyButton type="submit" variant="gold" size="md" className="flex-1">
                Unlock &amp; Join
              </GlossyButton>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
