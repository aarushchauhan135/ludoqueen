import React from 'react';
import { Check, Lock, Sparkles } from 'lucide-react';
import { TOKEN_COLORS, TOKEN_SHAPES } from '@shared/constants';
import type { TokenColorId, TokenShapeId } from '@shared/types';
import { Token3D } from '@/components/ui/Token3D';

interface ColorShapePickerProps {
  selectedColor: TokenColorId;
  selectedShape: TokenShapeId;
  /** Map of taken colorId -> owner label (excluding current player) */
  takenColors: Partial<Record<TokenColorId, string>>;
  onSelectColor: (color: TokenColorId) => void;
  onSelectShape: (shape: TokenShapeId) => void;
  compact?: boolean;
}

export const ColorShapePicker: React.FC<ColorShapePickerProps> = ({
  selectedColor,
  selectedShape,
  takenColors,
  onSelectColor,
  onSelectShape,
  compact = false,
}) => {
  const standard = TOKEN_COLORS.filter((c) => c.category === 'standard');
  const neon = TOKEN_COLORS.filter((c) => c.category === 'neon');
  const special = TOKEN_COLORS.filter((c) => c.category === 'special');

  const renderColorSwatch = (c: (typeof TOKEN_COLORS)[number]) => {
    const owner = takenColors[c.id];
    const isTaken = Boolean(owner);
    const isSelected = selectedColor === c.id;

    return (
      <button
        key={c.id}
        type="button"
        disabled={isTaken}
        onClick={() => onSelectColor(c.id)}
        title={isTaken ? `Taken by ${owner}` : c.name}
        className={`relative group flex flex-col items-center justify-center rounded-xl p-1.5 border transition-all ${
          isSelected
            ? 'border-amber-300 bg-amber-400/20 ring-2 ring-amber-300/70 scale-105'
            : isTaken
              ? 'border-white/10 bg-black/40 opacity-35 grayscale cursor-not-allowed'
              : 'border-white/15 bg-white/5 hover:bg-white/15 cursor-pointer'
        }`}
      >
        <div
          className={`relative w-7 h-7 sm:w-8 sm:h-8 rounded-full border-2 shadow-inner flex items-center justify-center ${
            c.isRainbow ? 'rainbow-bg-flow border-white' : ''
          }`}
          style={{
            backgroundColor: c.isRainbow ? undefined : c.primary,
            borderColor: c.isRainbow ? '#FFFFFF' : c.rim,
            boxShadow: c.isNeon && !isTaken ? `0 0 12px ${c.glow}` : undefined,
          }}
        >
          {isSelected && <Check className="w-4 h-4 drop-shadow" style={{ color: c.textOnColor }} />}
          {isTaken && <Lock className="w-3.5 h-3.5 text-white drop-shadow" />}
        </div>
        <span className="mt-1 text-[10px] leading-tight font-semibold text-amber-100/90 truncate max-w-[54px]">
          {c.name.split(' ').slice(-1)[0]}
        </span>
      </button>
    );
  };

  return (
    <div className="space-y-3">
      {/* Token Colors (17 Total: 12 Standard + 4 Neon + 1 Rainbow) */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
            Token Color (17 Styles)
          </span>
          <span className="text-[11px] text-indigo-200/80">Unique per player</span>
        </div>

        {/* 12 Standard */}
        <div className={`grid ${compact ? 'grid-cols-6' : 'grid-cols-4 sm:grid-cols-6'} gap-1.5`}>
          {standard.map(renderColorSwatch)}
        </div>

        {/* 4 Neon + 1 Special Rainbow */}
        <div className="mt-2 grid grid-cols-5 gap-1.5">
          {neon.map((c) => (
            <div key={c.id} className="relative">
              {renderColorSwatch(c)}
              <span className="pointer-events-none absolute -top-1 -right-1 px-1 rounded bg-cyan-400 text-[8px] font-black text-slate-950 uppercase">
                Neon
              </span>
            </div>
          ))}
          {special.map((c) => (
            <div key={c.id} className="relative">
              {renderColorSwatch(c)}
              <span className="pointer-events-none absolute -top-1 -right-1 px-1 rounded bg-gradient-to-r from-pink-500 to-amber-300 text-[8px] font-black text-white uppercase flex items-center gap-0.5">
                <Sparkles className="w-2 h-2" /> Prism
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* 5 3D Token Shapes */}
      <div>
        <span className="block text-xs font-bold uppercase tracking-wider text-amber-300 mb-1.5">
          3D Token Shape
        </span>
        <div className="grid grid-cols-5 gap-1.5">
          {TOKEN_SHAPES.map((s) => {
            const active = selectedShape === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onSelectShape(s.id)}
                className={`flex flex-col items-center justify-center p-2 rounded-xl border transition-all cursor-pointer ${
                  active
                    ? 'border-amber-300 bg-amber-400/20 ring-2 ring-amber-300/60 scale-[1.03]'
                    : 'border-white/15 bg-white/5 hover:bg-white/10'
                }`}
              >
                <Token3D color={selectedColor} shape={s.id} size={compact ? 30 : 36} />
                <span className="mt-1 text-[10px] font-bold text-white/95 truncate max-w-full">
                  {s.name.split(' ').slice(-1)[0]}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
