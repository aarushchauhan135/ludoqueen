import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { TOKEN_COLOR_MAP } from '@shared/constants';
import type { TokenColorId } from '@shared/types';

interface Dice3DProps {
  value: number | null;
  rolling: boolean;
  canRoll: boolean;
  color: TokenColorId;
  onRoll: () => void;
  size?: number;
}

const PIP_POSITIONS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};

export const Dice3D: React.FC<Dice3DProps> = ({
  value,
  rolling,
  canRoll,
  color,
  onRoll,
  size = 56,
}) => {
  const cfg = TOKEN_COLOR_MAP[color] || TOKEN_COLOR_MAP.red;
  const [cycleFace, setCycleFace] = useState<number>(value ?? 6);
  const [landFlash, setLandFlash] = useState(false);
  const prevRollingRef = useRef(rolling);

  // Rapidly cycle random faces while rolling so the die visibly tumbles through numbers
  useEffect(() => {
    if (!rolling) {
      if (prevRollingRef.current && value !== null) {
        setLandFlash(true);
        const timer = window.setTimeout(() => setLandFlash(false), 380);
        prevRollingRef.current = false;
        return () => window.clearTimeout(timer);
      }
      prevRollingRef.current = false;
      return;
    }

    prevRollingRef.current = true;
    const interval = window.setInterval(() => {
      setCycleFace((prev) => {
        const candidates = [1, 2, 3, 4, 5, 6].filter((n) => n !== prev);
        return candidates[Math.floor(Math.random() * candidates.length)];
      });
    }, 68);

    return () => window.clearInterval(interval);
  }, [rolling, value]);

  const shownValue = rolling ? cycleFace : (value ?? 6);
  const pips = PIP_POSITIONS[shownValue] || PIP_POSITIONS[6];
  const pipColor = shownValue === 6 ? '#E11D48' : '#1E1B4B';

  return (
    <motion.button
      type="button"
      disabled={!canRoll || rolling}
      onClick={onRoll}
      style={{ width: size, height: size, perspective: 420 }}
      whileTap={canRoll ? { scale: 0.9 } : undefined}
      className={`relative rounded-2xl p-1 transition-all flex items-center justify-center ${
        canRoll ? 'cursor-pointer' : 'cursor-default'
      }`}
      title={canRoll ? 'Tap to Roll Dice' : undefined}
    >
      {/* Active Roll Glow */}
      {canRoll && !rolling && (
        <span
          aria-hidden
          className={`absolute -inset-1.5 rounded-2xl blur-md opacity-85 animate-pulse ${
            cfg.isRainbow ? 'rainbow-bg-flow' : ''
          }`}
          style={{
            background: cfg.isRainbow ? undefined : cfg.primary,
          }}
        />
      )}

      {/* Impact Land Ring Flash */}
      {landFlash && (
        <motion.span
          aria-hidden
          initial={{ scale: 0.75, opacity: 0.95 }}
          animate={{ scale: 1.5, opacity: 0 }}
          transition={{ duration: 0.36, ease: 'easeOut' }}
          className="pointer-events-none absolute inset-0 rounded-2xl border-2 border-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.9)]"
        />
      )}

      {/* Dynamic Floor Shadow Beneath Bouncing Die */}
      <motion.span
        aria-hidden
        animate={
          rolling
            ? { scaleX: [0.95, 0.65, 1, 0.6, 0.95], opacity: [0.55, 0.25, 0.55, 0.25, 0.55] }
            : { scaleX: 1, opacity: 0.5 }
        }
        transition={rolling ? { duration: 0.54, ease: 'easeInOut' } : { duration: 0.15 }}
        className="pointer-events-none absolute -bottom-1 left-1/2 -translate-x-1/2 w-[78%] h-[18%] rounded-full bg-black/65 blur-[2px]"
      />

      {/* 3D Tumbling Ivory / Pearl Beveled Die */}
      <motion.div
        animate={
          rolling
            ? {
                rotateX: [0, 195, 390, 560, 720],
                rotateY: [0, -160, -340, -520, -720],
                rotateZ: [0, -24, 28, -18, 0],
                y: [0, -14, -2, -11, 0],
                scale: [1, 1.24, 0.96, 1.2, 1],
              }
            : landFlash
              ? { scale: [1.24, 0.94, 1.03, 1], y: [-4, 1, 0], rotateX: 0, rotateY: 0, rotateZ: 0 }
              : canRoll
                ? { scale: [1, 1.07, 1], y: [0, -2.5, 0], rotateX: 0, rotateY: 0, rotateZ: 0 }
                : { scale: 1, y: 0, rotateX: 0, rotateY: 0, rotateZ: 0 }
        }
        transition={
          rolling
            ? { duration: 0.54, ease: 'easeInOut' }
            : landFlash
              ? { duration: 0.3, ease: 'easeOut' }
              : canRoll
                ? { duration: 1.05, repeat: Infinity, ease: 'easeInOut' }
                : { duration: 0.2 }
        }
        style={{
          transformStyle: 'preserve-3d',
          background: 'linear-gradient(145deg, #ffffff 0%, #f8fafc 45%, #cbd5e1 100%)',
        }}
        className="relative z-10 w-full h-full rounded-[14px] border-2 border-amber-200/90 shadow-[0_4px_0_#94a3b8,0_8px_16px_rgba(0,0,0,0.5)] overflow-hidden"
      >
        {/* Top glossy sheen */}
        <div className="pointer-events-none absolute inset-x-1 top-0.5 h-1/3 rounded-t-xl bg-gradient-to-b from-white/90 to-transparent" />
        {/* Inner concave circle */}
        <div className="absolute inset-1 rounded-xl border border-slate-300/60 bg-gradient-to-br from-slate-50 to-slate-200/80" />

        <svg viewBox="0 0 100 100" className="relative z-10 w-full h-full">
          {pips.map(([cx, cy], idx) => (
            <g key={idx}>
              <circle cx={cx} cy={cy + 1.5} r="10.2" fill="rgba(255,255,255,0.8)" />
              <circle cx={cx} cy={cy} r="9.6" fill={pipColor} />
              <circle cx={cx - 2.5} cy={cy - 2.5} r="2.3" fill="rgba(255,255,255,0.35)" />
            </g>
          ))}
        </svg>
      </motion.div>
    </motion.button>
  );
};
