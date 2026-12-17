import React from 'react';
import { motion } from 'framer-motion';

export const CrownLogo: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  return (
    <div className={`flex flex-col items-center select-none ${compact ? 'scale-90' : ''}`}>
      <motion.div
        animate={{ y: [0, -4, 0] }}
        transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
        className="relative"
      >
        <svg
          viewBox="0 0 120 74"
          className={compact ? 'w-14 h-9 drop-shadow-[0_6px_12px_rgba(245,158,11,0.5)]' : 'w-24 h-16 drop-shadow-[0_10px_22px_rgba(245,158,11,0.55)]'}
        >
          <defs>
            <linearGradient id="lqCrownGold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="45%" stopColor="#FBBF24" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
            <linearGradient id="lqCrownBand" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FDE047" />
              <stop offset="100%" stopColor="#92400E" />
            </linearGradient>
          </defs>
          <path
            d="M16 54 L8 22 L38 38 L60 12 L82 38 L112 22 L104 54 Z"
            fill="url(#lqCrownGold)"
            stroke="#FEF9C3"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <rect x="15" y="53" width="90" height="13" rx="5" fill="url(#lqCrownBand)" stroke="#FEF08A" strokeWidth="1.8" />
          {/* Jewels */}
          <circle cx="8" cy="20" r="6" fill="#F43F5E" stroke="#FFE4E6" strokeWidth="1.5" />
          <circle cx="60" cy="10" r="7.5" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="1.6" />
          <circle cx="112" cy="20" r="6" fill="#22C55E" stroke="#DCFCE7" strokeWidth="1.5" />
          <circle cx="60" cy="59.5" r="4" fill="#A855F7" stroke="#F3E8FF" strokeWidth="1.2" />
          <circle cx="38" cy="59.5" r="2.8" fill="#FEF08A" />
          <circle cx="82" cy="59.5" r="2.8" fill="#FEF08A" />
        </svg>
      </motion.div>

      <div className="relative -mt-1 text-center">
        <h1
          className={`font-display font-bold tracking-wider uppercase bg-gradient-to-b from-amber-100 via-amber-300 to-amber-500 bg-clip-text text-transparent drop-shadow-[0_4px_0_rgba(88,28,135,0.95)] ${
            compact ? 'text-2xl' : 'text-4xl sm:text-5xl'
          }`}
        >
          LUDO QUEEN
        </h1>
        {!compact && (
          <div className="mt-0.5 inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-amber-400/15 border border-amber-300/35 text-[11px] font-bold tracking-[0.22em] text-amber-200 uppercase">
            Royal Arcade Edition
          </div>
        )}
      </div>
    </div>
  );
};
