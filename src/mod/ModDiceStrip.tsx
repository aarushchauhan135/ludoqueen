import React from 'react';
import { Crown, Sparkles } from 'lucide-react';
import type { GameModeId } from '@shared/types';
import { selectModRoll, useModState } from '@/mod/modStore';

interface ModDiceStripProps {
  visible: boolean;
  isOnline: boolean;
  gameMode: GameModeId;
  consecutiveSixes: number;
  hasSignFlip: boolean;
}

const STANDARD_VALUES = [1, 2, 3, 4, 5, 6];
const REVERSE_ROW_1 = [-6, -5, -4, -3, -2, -1, 0];
const REVERSE_ROW_2 = [1, 2, 3, 4, 5, 6];

const ModDiceStrip: React.FC<ModDiceStripProps> = ({
  visible,
  isOnline,
  gameMode,
  consecutiveSixes,
  hasSignFlip,
}) => {
  const mod = useModState();

  if (!visible || !mod.enabled) return null;

  const isReverse = gameMode === 'reverse-cursed';
  const warnThirdSix = gameMode !== 'liars-dice' && consecutiveSixes >= 2;

  const renderPill = (val: number) => {
    const selected = mod.queuedRoll === val;
    const isSixRisk = warnThirdSix && (isReverse ? Math.abs(val) === 6 : val === 6);
    const label = isReverse && val > 0 ? `+${val}` : `${val}`;

    return (
      <button
        key={val}
        type="button"
        onClick={() => selectModRoll(val, isOnline, gameMode)}
        title={isSixRisk ? '3rd 6! Forfeits turn' : `Queue ${label}`}
        className={`relative min-w-0 h-8 sm:h-9 rounded-xl border text-xs font-display font-bold flex items-center justify-center transition active:scale-95 ${
          selected
            ? 'bg-amber-400/25 border-amber-200 ring-2 ring-amber-300/90 text-amber-100 shadow-[0_0_10px_rgba(251,191,36,0.35)]'
            : isSixRisk
              ? 'bg-amber-950/55 border-amber-400/60 text-amber-200 hover:bg-amber-900/60'
              : 'bg-black/45 border-white/15 text-indigo-100 hover:bg-white/10'
        }`}
      >
        {selected && (
          <Crown className="absolute -top-1.5 -right-1 w-3 h-3 text-amber-300 fill-amber-300/40 pointer-events-none" />
        )}
        <span className="leading-none">{label}</span>
        {isSixRisk && (
          <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-1 rounded-full bg-amber-500 text-indigo-950 text-[7px] font-black leading-[10px] whitespace-nowrap pointer-events-none shadow">
            3rd 6!
          </span>
        )}
      </button>
    );
  };

  return (
    <div
      className={`w-full max-w-[540px] px-2 pt-1.5 rounded-2xl bg-black/45 border border-amber-400/30 backdrop-blur-sm flex flex-col gap-1 min-w-0 ${
        warnThirdSix ? 'pb-2.5' : 'pb-1.5'
      }`}
    >
      {isReverse ? (
        <div className="flex flex-col gap-1.5 min-w-0">
          <div className="grid grid-cols-7 gap-1 min-w-0">
            {REVERSE_ROW_1.map(renderPill)}
          </div>
          <div className="grid grid-cols-7 gap-1 items-center min-w-0">
            {REVERSE_ROW_2.map(renderPill)}
            {hasSignFlip ? (
              <span className="inline-flex items-center justify-center gap-0.5 h-8 sm:h-9 px-0.5 rounded-xl bg-fuchsia-600/35 border border-fuchsia-300/75 text-[9px] font-black text-fuchsia-100 leading-none truncate">
                <Sparkles className="w-2.5 h-2.5 shrink-0" />
                Flip
              </span>
            ) : (
              <span
                className={`text-[9px] font-bold text-center truncate ${
                  mod.pin ? 'text-amber-300' : 'text-indigo-200/45'
                }`}
              >
                {mod.pin ? 'PIN' : isOnline && !mod.armed ? 'LOCK' : '1x'}
              </span>
            )}
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-1 min-w-0">
          <div className="flex-1 grid grid-cols-6 gap-1 min-w-0">
            {STANDARD_VALUES.map(renderPill)}
          </div>
          {isOnline && !mod.armed ? (
            <span className="shrink-0 px-1.5 py-0.5 rounded-lg bg-slate-800/80 border border-white/15 text-[9px] font-bold text-slate-300">
              LOCK
            </span>
          ) : mod.pin ? (
            <span className="shrink-0 px-1.5 py-0.5 rounded-lg bg-amber-400/20 border border-amber-300/60 text-[9px] font-bold text-amber-200">
              PIN
            </span>
          ) : null}
        </div>
      )}
    </div>
  );
};

export default ModDiceStrip;
