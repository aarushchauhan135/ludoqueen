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
  isReverseMode?: boolean;
  isSecret?: boolean;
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

const REVERSE_FACES = [-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6];

export const Dice3D: React.FC<Dice3DProps> = ({
  value,
  rolling,
  canRoll,
  color,
  onRoll,
  size = 56,
  isReverseMode = false,
  isSecret = false,
}) => {
  const cfg = TOKEN_COLOR_MAP[color] || TOKEN_COLOR_MAP.red;
  const [cycleFace, setCycleFace] = useState<number>(value ?? (isReverseMode ? 0 : 6));
  const [landFlash, setLandFlash] = useState(false);
  const prevRollingRef = useRef(rolling);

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
    const pool = isReverseMode ? REVERSE_FACES : [1, 2, 3, 4, 5, 6];
    const interval = window.setInterval(() => {
      setCycleFace((prev) => {
        const candidates = pool.filter((n) => n !== prev);
        return candidates[Math.floor(Math.random() * candidates.length)];
      });
    }, 68);

    return () => window.clearInterval(interval);
  }, [isReverseMode, rolling, value]);

  const shownValue = rolling ? cycleFace : (value ?? (isReverseMode ? 6 : 6));
  const isNeg = isReverseMode && shownValue < 0;
  const isZero = isReverseMode && shownValue === 0;
  const isPos = isReverseMode && shownValue > 0;

  // Polarity styling for Reverse Cursed Ludo
  let faceBackground = 'linear-gradient(145deg, #ffffff 0%, #f8fafc 45%, #cbd5e1 100%)';
  let borderClass = 'border-amber-200/90 shadow-[0_4px_0_#94a3b8,0_8px_16px_rgba(0,0,0,0.5)]';
  let flashBorderClass = 'border-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.9)]';
  let textColor = '#1E1B4B';

  if (isSecret && !rolling) {
    faceBackground = 'linear-gradient(145deg, #312e81 0%, #4c1d95 55%, #0f172a 100%)';
    borderClass = 'border-sky-300 shadow-[0_4px_0_#1e1b4b,0_0_20px_rgba(96,165,250,0.85)]';
    flashBorderClass = 'border-sky-200 shadow-[0_0_22px_rgba(56,189,248,0.95)]';
    textColor = '#E0F2FE';
  } else if (isPos) {
    faceBackground = 'linear-gradient(145deg, #fffdf0 0%, #fef08a 52%, #f59e0b 100%)';
    borderClass = 'border-white shadow-[0_4px_0_#b45309,0_0_18px_rgba(253,224,71,0.7)]';
    flashBorderClass = 'border-white shadow-[0_0_22px_rgba(254,240,138,0.95)]';
    textColor = shownValue === 6 ? '#9F1239' : '#451A03';
  } else if (isNeg) {
    faceBackground = 'linear-gradient(145deg, #4c0519 0%, #701a75 52%, #1e0324 100%)';
    borderClass = 'border-fuchsia-300 shadow-[0_4px_0_#3b0764,0_0_18px_rgba(232,121,249,0.75)]';
    flashBorderClass = 'border-rose-400 shadow-[0_0_22px_rgba(244,63,94,0.95)]';
    textColor = shownValue === -6 ? '#FECDD3' : '#F5D0FE';
  } else if (isZero) {
    faceBackground = 'linear-gradient(145deg, #1e1b2e 0%, #090612 58%, #020105 100%)';
    borderClass = 'border-purple-400 shadow-[0_4px_0_#000000,0_0_18px_rgba(168,85,247,0.78)]';
    flashBorderClass = 'border-cyan-300 shadow-[0_0_24px_rgba(168,85,247,0.98)]';
    textColor = '#E9D5FF';
  }

  const pips = PIP_POSITIONS[Math.abs(shownValue)] || PIP_POSITIONS[6];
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
            background: cfg.isRainbow
              ? undefined
              : isReverseMode
                ? 'linear-gradient(135deg, #fde047, #e11d48, #9333ea)'
                : cfg.primary,
          }}
        />
      )}

      {/* Polarity Ambient Glow (in Reverse Cursed Mode after landing) */}
      {isReverseMode && !rolling && value !== null && (
        <span
          aria-hidden
          className="pointer-events-none absolute -inset-1 rounded-2xl blur-md opacity-70"
          style={{
            background: isPos
              ? 'rgba(253, 224, 71, 0.7)'
              : isNeg
                ? 'rgba(225, 29, 72, 0.75)'
                : 'rgba(147, 51, 234, 0.8)',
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
          className={`pointer-events-none absolute inset-0 rounded-2xl border-2 ${flashBorderClass}`}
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

      {/* 3D Tumbling Die */}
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
          background: faceBackground,
        }}
        className={`relative z-10 w-full h-full rounded-[14px] border-2 overflow-hidden flex items-center justify-center ${borderClass}`}
      >
        {/* Top glossy sheen */}
        <div
          className={`pointer-events-none absolute inset-x-1 top-0.5 h-1/3 rounded-t-xl ${
            isNeg || isZero
              ? 'bg-gradient-to-b from-white/25 to-transparent'
              : 'bg-gradient-to-b from-white/90 to-transparent'
          }`}
        />

        {isSecret && !rolling ? (
          <div className="relative z-10 w-full h-full flex items-center justify-center">
            <span
              className="font-display font-black leading-none animate-pulse drop-shadow-[0_0_10px_rgba(56,189,248,0.95)]"
              style={{ color: '#E0F2FE', fontSize: size * 0.54 }}
            >
              ?
            </span>
          </div>
        ) : isReverseMode ? (
          <div className="relative z-10 w-full h-full flex items-center justify-center">
            {isZero && (
              <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full pointer-events-none opacity-80">
                <path
                  d="M12 20 L38 42 L28 55 L52 72 L46 92"
                  fill="none"
                  stroke="#C084FC"
                  strokeWidth="2.4"
                />
                <path
                  d="M84 14 L64 38 L74 52 L54 70 L78 88"
                  fill="none"
                  stroke="#22D3EE"
                  strokeWidth="1.8"
                  opacity="0.7"
                />
              </svg>
            )}
            <span
              className="font-display font-black leading-none tracking-tight drop-shadow"
              style={{
                color: textColor,
                fontSize: size * (shownValue < 0 || shownValue > 0 ? 0.39 : 0.48),
              }}
            >
              {shownValue > 0 ? `+${shownValue}` : `${shownValue}`}
            </span>
          </div>
        ) : (
          <>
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
          </>
        )}
      </motion.div>
    </motion.button>
  );
};
