import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Bot, HelpCircle, Play, User } from 'lucide-react';
import {
  BOARD_THEMES,
  DEFAULT_AVATARS,
  GAME_MODES,
  GAME_MODE_MAP,
  TOKEN_COLORS,
  TOKEN_COLOR_MAP,
  TOKEN_SHAPES,
  getSeatsForPlayerCount,
  normalizeTokenColor,
} from '@shared/constants';
import type {
  BoardThemeId,
  GameModeId,
  PlayerProfile,
  SeatIndex,
  TokenColorId,
  TokenShapeId,
} from '@shared/types';
import type { PlayerSeed } from '@shared/ludoEngine';
import { AvatarGraphic } from '@/utils/avatars';
import { ColorShapePicker } from '@/components/ui/ColorShapePicker';
import { GlossyButton } from '@/components/ui/GlossyButton';
import { ModeIcon } from '@/components/ui/ModeBadge';
import { Token3D } from '@/components/ui/Token3D';
import { unlockDomainAudio } from '@/utils/domainIntroAudio';

interface OfflineSetupProps {
  profile: PlayerProfile;
  onBack: () => void;
  onOpenHelp: (tab?: GameModeId | 'basics') => void;
  onStartMatch: (
    theme: BoardThemeId,
    seeds: PlayerSeed[],
    gameMode: GameModeId,
    options?: { allowOneOpenOnce?: boolean }
  ) => void;
}

interface SlotConfig {
  username: string;
  avatar: string;
  color: TokenColorId;
  shape: TokenShapeId;
}

const DEFAULT_COLORS_ORDER: TokenColorId[] = ['red', 'yellow', 'green', 'blue'];
const DEFAULT_SHAPES_ORDER: TokenShapeId[] = ['crown', 'gem', 'star', 'shield'];

const OFFLINE_MODES = GAME_MODES.filter((m) => m.availability === 'both' && m.implemented);

function getAllowedBotCounts(humans: number, gameMode: GameModeId): number[] {
  if (gameMode === 'tag-team-2v2') {
    return [4 - humans];
  }
  if (humans === 1) return [1, 2, 3];
  if (humans === 2) return [0, 1, 2];
  if (humans === 3) return [0, 1];
  return [0];
}

export const OfflineSetup: React.FC<OfflineSetupProps> = ({
  profile,
  onBack,
  onOpenHelp,
  onStartMatch,
}) => {
  const [gameMode, setGameMode] = useState<GameModeId>('classic');
  const [allowOneOpenOnce, setAllowOneOpenOnce] = useState<boolean>(false);
  const [humanCount, setHumanCount] = useState<number>(1);
  const [botCount, setBotCount] = useState<number>(1);
  const [theme, setTheme] = useState<BoardThemeId>(profile.preferredTheme);
  const [editingSlot, setEditingSlot] = useState<number>(0);

  const [slots, setSlots] = useState<SlotConfig[]>(() => [
    {
      username: profile.username,
      avatar: profile.avatar,
      color: profile.preferredColor,
      shape: profile.preferredShape,
    },
    {
      username: 'Player 2',
      avatar: DEFAULT_AVATARS[1].id,
      color:
        profile.preferredColor === 'yellow' ? 'red' : DEFAULT_COLORS_ORDER[1],
      shape: DEFAULT_SHAPES_ORDER[1],
    },
    {
      username: 'Player 3',
      avatar: DEFAULT_AVATARS[2].id,
      color:
        profile.preferredColor === 'green' ? 'purple' : DEFAULT_COLORS_ORDER[2],
      shape: DEFAULT_SHAPES_ORDER[2],
    },
    {
      username: 'Player 4',
      avatar: DEFAULT_AVATARS[3].id,
      color:
        profile.preferredColor === 'blue' ? 'orange' : DEFAULT_COLORS_ORDER[3],
      shape: DEFAULT_SHAPES_ORDER[3],
    },
  ]);

  const allowedBots = getAllowedBotCounts(humanCount, gameMode);
  const effectiveBotCount = allowedBots.includes(botCount)
    ? botCount
    : allowedBots[0];
  const totalParticipants = humanCount + effectiveBotCount;
  const isTagTeam = gameMode === 'tag-team-2v2';

  const handleSelectGameMode = (nextMode: GameModeId) => {
    setGameMode(nextMode);
    if (nextMode === 'tag-team-2v2') {
      setBotCount(4 - humanCount);
    } else {
      const allowed = getAllowedBotCounts(humanCount, nextMode);
      if (!allowed.includes(botCount)) {
        setBotCount(allowed[0]);
      }
    }
  };

  const handleSelectHumanCount = (nextHumans: number) => {
    setHumanCount(nextHumans);
    const allowed = getAllowedBotCounts(nextHumans, gameMode);
    if (gameMode === 'tag-team-2v2') {
      setBotCount(4 - nextHumans);
    } else if (nextHumans === 1) {
      setBotCount(1); // Default 1 Bot for 1 Human
    } else if (!allowed.includes(botCount)) {
      setBotCount(allowed[0]);
    }
    if (editingSlot >= nextHumans + (gameMode === 'tag-team-2v2' ? 4 - nextHumans : nextHumans === 1 ? 1 : allowed[0])) {
      setEditingSlot(0);
    }
  };

  // Enforce unique colors cleanly across active slots
  const activeSlots = useMemo(() => {
    const used = new Set<TokenColorId>();
    return slots.slice(0, totalParticipants).map((slot, idx) => {
      let color = normalizeTokenColor(slot.color);
      if (used.has(color)) {
        const free = TOKEN_COLORS.find((c) => !used.has(c.id));
        color = free ? free.id : color;
      }
      used.add(color);
      const isBot = idx >= humanCount;
      return {
        ...slot,
        color,
        isBot,
        displayName: isBot
          ? slot.username.startsWith('Player ') || idx > 0 && slot.username === `Player ${idx + 1}`
            ? `Royal Bot ${idx - humanCount + 1}`
            : slot.username
          : slot.username,
      };
    });
  }, [humanCount, slots, totalParticipants]);

  const safeEditingIdx = Math.min(editingSlot, totalParticipants - 1);
  const currentEditing = activeSlots[safeEditingIdx];

  const takenColorsForEditing = useMemo(() => {
    const map: Partial<Record<TokenColorId, string>> = {};
    activeSlots.forEach((s, idx) => {
      if (idx !== safeEditingIdx) {
        map[s.color] = s.displayName;
      }
    });
    return map;
  }, [activeSlots, safeEditingIdx]);

  const updateSlot = (idx: number, patch: Partial<SlotConfig>) => {
    setSlots((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, ...patch } : s))
    );
  };

  const handleStart = () => {
    void unlockDomainAudio();
    const seats: SeatIndex[] = getSeatsForPlayerCount(totalParticipants);
    const seeds: PlayerSeed[] = activeSlots.map((slot, idx) => ({
      id: slot.isBot ? `bot-${idx}` : `local-${idx}`,
      username: slot.displayName.trim() || (slot.isBot ? `Bot ${idx}` : `Player ${idx + 1}`),
      avatar: slot.isBot ? DEFAULT_AVATARS[(idx + 4) % DEFAULT_AVATARS.length].id : slot.avatar,
      isBot: slot.isBot,
      seat: seats[idx],
      color: slot.color,
      shape: slot.shape,
    }));
    onStartMatch(theme, seeds, gameMode, {
      allowOneOpenOnce: gameMode === 'classic' && allowOneOpenOnce,
    });
  };

  const modeCfg = GAME_MODE_MAP[gameMode];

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
          Pass &amp; Play / Vs Bots
        </h1>
        <div className="w-16" />
      </div>

      {/* Game Mode Selector (4 Offline + Online Modes) */}
      <div className="royal-panel rounded-3xl p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="block text-xs font-bold uppercase tracking-wider text-amber-300">
              Select Game Mode
            </span>
            <p className="text-[11px] text-indigo-200/80">{modeCfg.tagline}</p>
          </div>
          <button
            type="button"
            onClick={() => onOpenHelp(gameMode)}
            title="Mode Rules & Help"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-400/20 border border-amber-300/60 text-xs font-bold text-amber-200 hover:bg-amber-400/30 transition shrink-0"
          >
            <HelpCircle className="w-4 h-4" /> Rules (?)
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {OFFLINE_MODES.map((m) => {
            const active = gameMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => handleSelectGameMode(m.id)}
                className={`p-2.5 rounded-2xl border text-left transition flex flex-col gap-1 ${
                  active
                    ? 'border-amber-300 bg-gradient-to-br from-amber-400/25 to-purple-500/20 ring-2 ring-amber-300/65 text-white shadow'
                    : 'border-white/15 bg-black/30 text-indigo-100 hover:bg-white/10'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className="w-7 h-7 rounded-xl flex items-center justify-center border border-white/20"
                    style={{ backgroundColor: `${m.accentHex}33`, color: m.accentHex }}
                  >
                    <ModeIcon icon={m.icon} className="w-4 h-4" />
                  </span>
                  {m.strictPlayerCount === 4 && (
                    <span className="px-1.5 py-0.5 rounded bg-sky-500/25 text-[9px] font-black text-sky-200">
                      4P
                    </span>
                  )}
                </div>
                <div className="font-display font-bold text-xs sm:text-sm leading-tight">
                  {m.shortName}
                </div>
              </button>
            );
          })}
        </div>
        {isTagTeam && (
          <div className="px-3 py-2 rounded-xl bg-sky-500/15 border border-sky-400/40 text-[11px] text-sky-100 flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>2v2 Tag-Team:</strong> Strictly 4 players — empty slots auto-filled with bots.
            </span>
            <span className="font-bold">Team A: P1 + P3 • Team B: P2 + P4</span>
          </div>
        )}
        {gameMode === 'classic' && (
          <div className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl bg-black/30 border border-amber-300/35">
            <div className="min-w-0">
              <div className="text-xs font-bold text-amber-100">1-Open Rescue (Once)</div>
              <div className="text-[11px] text-indigo-200/80 leading-snug">
                Roll 1 to open a token once if stuck in base
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={allowOneOpenOnce}
              onClick={() => setAllowOneOpenOnce((v) => !v)}
              className={`relative w-11 h-6 rounded-full border transition shrink-0 ${
                allowOneOpenOnce
                  ? 'bg-emerald-500 border-emerald-200'
                  : 'bg-slate-800 border-white/25'
              }`}
            >
              <span
                className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all ${
                  allowOneOpenOnce ? 'left-6' : 'left-0.5'
                }`}
              />
            </button>
          </div>
        )}
      </div>

      {/* Human & Bot Count Selectors */}
      <div className="royal-panel rounded-3xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <span className="block text-xs font-bold uppercase tracking-wider text-amber-300 mb-2">
            Human Players (1–4)
          </span>
          <div className="grid grid-cols-4 gap-2">
            {[1, 2, 3, 4].map((count) => (
              <button
                key={count}
                type="button"
                onClick={() => handleSelectHumanCount(count)}
                className={`py-2.5 rounded-xl font-display font-bold text-base border transition ${
                  humanCount === count
                    ? 'bg-gradient-to-b from-amber-300 to-amber-500 text-indigo-950 border-amber-100 shadow'
                    : 'bg-black/30 border-white/15 text-indigo-100 hover:bg-white/10'
                }`}
              >
                {count}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="block text-xs font-bold uppercase tracking-wider text-amber-300 mb-2">
            Smart Bots {humanCount === 4 ? '(Disabled for 4 Humans)' : `(Max ${Math.max(...allowedBots)})`}
          </span>
          <div className="grid grid-cols-4 gap-2">
            {[0, 1, 2, 3].map((b) => {
              const allowed = allowedBots.includes(b);
              const active = effectiveBotCount === b;
              return (
                <button
                  key={b}
                  type="button"
                  disabled={!allowed}
                  onClick={() => setBotCount(b)}
                  className={`py-2.5 rounded-xl font-display font-bold text-base border transition ${
                    !allowed
                      ? 'bg-black/20 border-white/5 text-white/25 cursor-not-allowed'
                      : active
                        ? 'bg-gradient-to-b from-sky-400 to-blue-600 text-white border-sky-200 shadow'
                        : 'bg-black/30 border-white/15 text-indigo-100 hover:bg-white/10'
                  }`}
                >
                  {b}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Board Theme Quick Selector */}
      <div className="royal-panel rounded-3xl p-4">
        <span className="block text-xs font-bold uppercase tracking-wider text-amber-300 mb-2">
          Board Theme
        </span>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {BOARD_THEMES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTheme(t.id)}
              className={`shrink-0 px-3.5 py-2 rounded-xl border text-xs font-bold transition ${
                theme === t.id
                  ? 'border-amber-300 bg-amber-400/20 text-amber-100 ring-1 ring-amber-300'
                  : 'border-white/15 bg-black/25 text-indigo-200 hover:bg-white/10'
              }`}
            >
              {t.name}
            </button>
          ))}
        </div>
      </div>

      {/* Player Tabs + Active Slot Customization */}
      <motion.div layout className="royal-panel rounded-3xl p-4 space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {activeSlots.map((slot, idx) => {
            const c = TOKEN_COLOR_MAP[slot.color] || TOKEN_COLOR_MAP.red;
            const selected = idx === safeEditingIdx;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => setEditingSlot(idx)}
                className={`flex items-center gap-2 p-2.5 rounded-2xl border text-left transition ${
                  selected
                    ? 'border-amber-300 bg-amber-400/20 ring-2 ring-amber-300/60'
                    : 'border-white/15 bg-black/25 hover:bg-white/10'
                }`}
              >
                <Token3D color={slot.color} shape={slot.shape} size={28} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-200/90">
                    {slot.isBot ? <Bot className="w-3 h-3 text-sky-300" /> : <User className="w-3 h-3 text-emerald-300" />}
                    {slot.isBot ? 'Bot' : `P${idx + 1}`}
                    {isTagTeam && (
                      <span
                        className={`ml-auto px-1.5 py-0 rounded text-[9px] font-black ${
                          idx % 2 === 0
                            ? 'bg-cyan-500/30 text-cyan-100'
                            : 'bg-amber-500/30 text-amber-100'
                        }`}
                      >
                        T{idx % 2 === 0 ? 'A' : 'B'}
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-bold text-white truncate">{slot.displayName}</div>
                  <div className="text-[10px] truncate" style={{ color: c.light }}>
                    {c.name}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Name + Avatar (for humans) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-2xl bg-black/25 border border-white/10">
          <label className="block">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
              {currentEditing.isBot ? 'Bot Name' : `Player ${safeEditingIdx + 1} Name`}
            </span>
            <input
              type="text"
              maxLength={18}
              value={currentEditing.displayName}
              onChange={(e) => updateSlot(safeEditingIdx, { username: e.target.value })}
              className="mt-1 w-full rounded-xl bg-black/35 border border-white/20 px-3 py-2 text-sm font-semibold text-white focus:outline-none focus:border-amber-300"
            />
          </label>
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full overflow-hidden border-2 border-amber-300 shrink-0">
              <AvatarGraphic
                avatar={
                  currentEditing.isBot
                    ? DEFAULT_AVATARS[(safeEditingIdx + 4) % DEFAULT_AVATARS.length].id
                    : currentEditing.avatar
                }
                username={currentEditing.displayName}
              />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-bold text-white">
                {TOKEN_SHAPES.find((s) => s.id === currentEditing.shape)?.name}
              </div>
              <div className="text-[11px] text-indigo-200/80">
                Customize color &amp; 3D shape below
              </div>
            </div>
          </div>
        </div>

        {/* 17 Colors (Unique Locked) + 5 3D Shapes */}
        <ColorShapePicker
          selectedColor={currentEditing.color}
          selectedShape={currentEditing.shape}
          takenColors={takenColorsForEditing}
          onSelectColor={(color) => updateSlot(safeEditingIdx, { color })}
          onSelectShape={(shape) => updateSlot(safeEditingIdx, { shape })}
          compact
        />
      </motion.div>

      <GlossyButton variant="emerald" size="xl" className="w-full" onClick={handleStart}>
        <Play className="w-5 h-5 fill-current" />
        Start Match ({totalParticipants} Players)
      </GlossyButton>
    </div>
  );
};
