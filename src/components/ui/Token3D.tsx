import React, { useId } from 'react';
import { motion } from 'framer-motion';
import { TOKEN_COLOR_MAP } from '@shared/constants';
import type { TokenColorId, TokenShapeId } from '@shared/types';

interface Token3DProps {
  color: TokenColorId;
  shape: TokenShapeId;
  size?: number | 'full';
  selectable?: boolean;
  isHopping?: boolean;
  isFrozen?: boolean;
  isFreezeTarget?: boolean;
  hasRevengeMark?: boolean;
  isShielded?: boolean;
  hasBountyCrown?: boolean;
  onClick?: () => void;
  badgeText?: string;
}

/**
 * High-craft 3D sculpted Ludo token supporting 5 distinct shapes x 17 colors
 * (12 Standard, 4 Glowing Neon, and 1 Smooth Rainbow Hue-Cycling Spectrum).
 * Centered inside a square 64x64 viewBox so the token & base sit dead-center on any tile.
 */
export const Token3D: React.FC<Token3DProps> = ({
  color,
  shape,
  size = 34,
  selectable = false,
  isHopping = false,
  isFrozen = false,
  isFreezeTarget = false,
  hasRevengeMark = false,
  isShielded = false,
  hasBountyCrown = false,
  onClick,
  badgeText,
}) => {
  const cfg = TOKEN_COLOR_MAP[color] || TOKEN_COLOR_MAP.red;
  const uid = useId().replace(/:/g, '');

  const primary = cfg.isRainbow ? '#FF2A85' : cfg.primary;
  const light = cfg.isRainbow ? '#FFE53B' : cfg.light;
  const dark = cfg.isRainbow ? '#4F46E5' : cfg.dark;
  const rim = cfg.rim;

  const content = (
    <motion.div
      animate={
        isHopping
          ? { y: -11, scale: 1.24 }
          : selectable
            ? { y: [0, -3, 0], scale: [1, 1.08, 1] }
            : { y: 0, scale: 1 }
      }
      transition={
        isHopping
          ? { duration: 0.11, ease: 'easeOut' }
          : selectable
            ? { duration: 0.85, repeat: Infinity, ease: 'easeInOut' }
            : { duration: 0.16 }
      }
      className="relative flex items-center justify-center select-none w-full h-full pointer-events-none"
    >
      {/* Dynamic Board Drop Shadow (lifts and softens when hopping!) */}
      <span
        aria-hidden
        className="pointer-events-none absolute left-1/2 -translate-x-1/2 rounded-full bg-black/55 blur-[2px] transition-all duration-150"
        style={{
          bottom: isHopping ? '-16%' : '2%',
          width: isHopping ? '56%' : '76%',
          height: isHopping ? '18%' : '24%',
          opacity: isHopping ? 0.3 : 0.6,
        }}
      />

      {/* Selectable legal move halo */}
      {selectable && !isFreezeTarget && (
        <span
          aria-hidden
          className="pointer-events-none absolute -inset-1 rounded-full border-2 border-amber-300 animate-pulse-ring"
          style={{
            boxShadow: `0 0 14px ${cfg.glow}, inset 0 0 8px rgba(255,255,255,0.6)`,
          }}
        />
      )}

      {/* Reverse Cursed Freeze Target Reticle */}
      {isFreezeTarget && (
        <span
          aria-hidden
          className="pointer-events-none absolute -inset-1.5 rounded-full border-2 border-cyan-300 animate-ping"
          style={{
            boxShadow: '0 0 16px rgba(168,85,247,0.95), inset 0 0 10px rgba(34,211,238,0.85)',
          }}
        />
      )}

      {/* Revenge Mode: Shield Protective Barrier Aura (2 full rounds uncuttable) */}
      {isShielded && (
        <span
          aria-hidden
          className="pointer-events-none absolute -inset-1 rounded-full border-2 border-amber-300"
          style={{
            boxShadow: '0 0 14px rgba(56,189,248,0.95), inset 0 0 10px rgba(251,191,36,0.75)',
          }}
        />
      )}

      {/* Revenge Mode: Bright-Red Nemesis Revenge Mark */}
      {hasRevengeMark && (
        <span
          aria-hidden
          className="pointer-events-none absolute -inset-1.5 rounded-full border-2 border-rose-500 animate-pulse"
          style={{
            boxShadow: '0 0 14px rgba(244,63,94,0.95), inset 0 0 6px rgba(255,42,85,0.65)',
          }}
        />
      )}

      {/* Neon Outer Bloom Aura */}
      {cfg.isNeon && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0.5 rounded-full blur-[5px] opacity-80"
          style={{ background: cfg.primary }}
        />
      )}

      {/* Rainbow Prism Aura */}
      {cfg.isRainbow && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-full blur-[4px] opacity-75 rainbow-bg-flow"
        />
      )}

      {/* Sculpted 3D SVG Token (64x64 balanced centroid) */}
      <svg
        viewBox="0 0 64 64"
        className={`relative z-10 w-full h-full overflow-visible ${
          cfg.isRainbow ? 'animate-rainbow-hue' : ''
        }`}
        style={{
          filter: cfg.isNeon
            ? `drop-shadow(0 0 6px ${cfg.glow}) drop-shadow(0 3px 3px rgba(0,0,0,0.55))`
            : 'drop-shadow(0 2.5px 2.5px rgba(0,0,0,0.5))',
        }}
      >
        <defs>
          <radialGradient id={`body-${uid}`} cx="34%" cy="28%" r="72%">
            <stop offset="0%" stopColor={light} />
            <stop offset="55%" stopColor={primary} />
            <stop offset="100%" stopColor={dark} />
          </radialGradient>
          <linearGradient id={`plinth-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={light} />
            <stop offset="50%" stopColor={primary} />
            <stop offset="100%" stopColor={dark} />
          </linearGradient>
          <linearGradient id={`goldTrim-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FEF9C3" />
            <stop offset="48%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#78350F" />
          </linearGradient>
          <linearGradient id={`shine-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(255,255,255,0.88)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0)" />
          </linearGradient>
        </defs>

        {/* Shared 3D Extruded Wide Circular Pedestal Base */}
        <ellipse cx="32" cy="50" rx="21.5" ry="8.5" fill={dark} />
        <path
          d="M10.5 44.5 L10.5 50 A21.5 8.5 0 0 0 53.5 50 L53.5 44.5 Z"
          fill={dark}
          stroke={rim}
          strokeWidth="0.9"
          strokeOpacity="0.45"
        />
        <ellipse
          cx="32"
          cy="44.5"
          rx="21.5"
          ry="8.5"
          fill={`url(#plinth-${uid})`}
          stroke={cfg.isNeon ? '#FFFFFF' : rim}
          strokeWidth={cfg.isNeon ? '2' : '1.4'}
        />
        <ellipse
          cx="32"
          cy="44.5"
          rx="16.5"
          ry="6"
          fill="none"
          stroke="rgba(255,255,255,0.45)"
          strokeWidth="1"
        />

        {shape === 'pawn' && (
          <g>
            {/* Classic Ludo King Tapered Skirt & Hourglass Neck */}
            <path
              d="M16 44.5 C19.5 36.5, 24.5 31, 26 24.5 L38 24.5 C39.5 31, 44.5 36.5, 48 44.5 A16 5.5 0 0 1 16 44.5 Z"
              fill={`url(#body-${uid})`}
              stroke={rim}
              strokeWidth="1.3"
            />
            {/* Glossy Side Highlight on Tapered Body */}
            <path
              d="M21.5 41.5 C23.5 36, 26.5 31, 28 27"
              stroke="rgba(255,255,255,0.45)"
              strokeWidth="2.3"
              strokeLinecap="round"
              fill="none"
            />
            {/* Neck Collar Ring */}
            <ellipse
              cx="32"
              cy="24.5"
              rx="8.8"
              ry="3.2"
              fill={`url(#goldTrim-${uid})`}
              stroke="#FEF3C7"
              strokeWidth="0.9"
            />
            {/* Classic Glossy Spherical Head */}
            <circle
              cx="32"
              cy="15.5"
              r="11"
              fill={`url(#body-${uid})`}
              stroke={rim}
              strokeWidth="1.4"
            />
            {/* Specular Shine Crescent */}
            <ellipse
              cx="27.8"
              cy="11.4"
              rx="4"
              ry="2.6"
              transform="rotate(-28 27.8 11.4)"
              fill={`url(#shine-${uid})`}
            />
          </g>
        )}

        {shape === 'crown' && (
          <g>
            <ellipse cx="32" cy="34" rx="14.5" ry="10.5" fill={`url(#body-${uid})`} />
            <path
              d="M13.5 43.5 L10 19 L23.5 29 L32 10 L40.5 29 L54 19 L50.5 43.5 A18.5 5.5 0 0 1 13.5 43.5 Z"
              fill={`url(#body-${uid})`}
              stroke={`url(#goldTrim-${uid})`}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <path
              d="M14.5 39 Q32 44.5 49.5 39 L50.5 43.5 Q32 49 13.5 43.5 Z"
              fill={`url(#goldTrim-${uid})`}
            />
            <circle cx="10" cy="18" r="3.2" fill="#FEF08A" stroke={dark} strokeWidth="0.8" />
            <circle cx="32" cy="9.5" r="4.1" fill="#FFFFFF" stroke={primary} strokeWidth="1.2" />
            <circle cx="54" cy="18" r="3.2" fill="#FEF08A" stroke={dark} strokeWidth="0.8" />
            <ellipse cx="29" cy="22" rx="3.6" ry="7" fill="rgba(255,255,255,0.28)" />
          </g>
        )}

        {shape === 'star' && (
          <g>
            <path d="M19 44.5 L21.5 33 L42.5 33 L45 44.5 Z" fill={dark} />
            <polygon
              points="32,6 38.5,18.5 53,20.5 42,30.5 45,44.5 32,37.5 19,44.5 22,30.5 11,20.5 25.5,18.5"
              transform="translate(0, 3)"
              fill={dark}
            />
            <polygon
              points="32,6 38.5,18.5 53,20.5 42,30.5 45,44.5 32,37.5 19,44.5 22,30.5 11,20.5 25.5,18.5"
              fill={`url(#body-${uid})`}
              stroke={`url(#goldTrim-${uid})`}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <circle cx="32" cy="27" r="6" fill={`url(#goldTrim-${uid})`} stroke="#FFF" strokeWidth="1" />
            <circle cx="30" cy="25" r="2.1" fill="rgba(255,255,255,0.85)" />
          </g>
        )}

        {shape === 'gem' && (
          <g>
            <ellipse cx="32" cy="41.5" rx="12.5" ry="4.4" fill={`url(#goldTrim-${uid})`} />
            <polygon
              points="32,6 51,20 44,41 20,41 13,20"
              fill={`url(#body-${uid})`}
              stroke={rim}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <polygon points="32,6 41.5,20 32,41 22.5,20" fill="rgba(255,255,255,0.22)" />
            <polygon points="13,20 22.5,20 32,41 20,41" fill="rgba(0,0,0,0.22)" />
            <polygon points="32,6 22.5,20 13,20" fill="rgba(255,255,255,0.45)" />
            <polygon points="22.5,20 41.5,20 32,13" fill="rgba(255,255,255,0.58)" />
            <line x1="13" y1="20" x2="51" y2="20" stroke="rgba(255,255,255,0.68)" strokeWidth="1.1" />
          </g>
        )}

        {shape === 'shield' && (
          <g>
            <path
              d="M15 12 L32 7.5 L49 12 L48 29 C47 38.5, 32 45.5, 32 45.5 C32 45.5, 17 38.5, 16 29 Z"
              transform="translate(0, 3)"
              fill={dark}
            />
            <path
              d="M15 12 L32 7.5 L49 12 L48 29 C47 38.5, 32 45.5, 32 45.5 C32 45.5, 17 38.5, 16 29 Z"
              fill={`url(#body-${uid})`}
              stroke={`url(#goldTrim-${uid})`}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <path
              d="M32 9 L47.5 13 L46.5 29 C45.5 37.5, 32 43.8, 32 43.8 Z"
              fill="rgba(0,0,0,0.2)"
            />
            <path
              d="M32 16 L35.5 24 L43 24 L37 29 L39 36.5 L32 32 L25 36.5 L27 29 L21 24 L28.5 24 Z"
              fill={`url(#goldTrim-${uid})`}
              stroke="#FEF9C3"
              strokeWidth="0.9"
            />
          </g>
        )}
      </svg>

      {/* Glowing Cursed Chains Overlay (when frozen by Reverse Cursed 0) */}
      {isFrozen && (
        <svg
          viewBox="0 0 64 64"
          className="pointer-events-none absolute inset-0 z-20 w-full h-full overflow-visible"
          aria-label="Frozen in cursed chains"
        >
          <path
            d="M8 14 L56 50"
            stroke="#06B6D4"
            strokeWidth="5.5"
            strokeLinecap="round"
            opacity="0.92"
          />
          <path
            d="M8 14 L56 50"
            stroke="#E0F2FE"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeDasharray="6 4"
          />
          <path
            d="M56 14 L8 50"
            stroke="#A855F7"
            strokeWidth="5.5"
            strokeLinecap="round"
            opacity="0.92"
          />
          <path
            d="M56 14 L8 50"
            stroke="#F5D0FE"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeDasharray="6 4"
          />
          <circle cx="32" cy="32" r="9" fill="#1E1B4B" stroke="#67E8F9" strokeWidth="2.4" />
          <path d="M29 31 V28 A3 3 0 0 1 35 28 V31" fill="none" stroke="#E0F2FE" strokeWidth="2" />
          <rect x="27.5" y="31" width="9" height="7" rx="1.5" fill="#A855F7" stroke="#E0F2FE" strokeWidth="1" />
        </svg>
      )}

      {/* Board Chaos: Glowing Bounty Crown indicator */}
      {hasBountyCrown && (
        <span
          aria-hidden
          className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 z-30 text-[11px] leading-none drop-shadow-[0_0_8px_rgba(251,191,36,0.95)] animate-bounce"
        >
          👑
        </span>
      )}

      {/* Revenge Mode: Red Crosshair Dot when marked */}
      {hasRevengeMark && (
        <span
          aria-hidden
          className="pointer-events-none absolute -top-1.5 -left-1 z-30 w-3.5 h-3.5 rounded-full bg-rose-600 border border-white flex items-center justify-center text-[8px] font-black text-white shadow"
          title="Nemesis Revenge Mark"
        >
          !
        </span>
      )}

      {/* Stack count or indicator badge */}
      {badgeText && (
        <span className="absolute -top-1.5 -right-1.5 z-20 px-1.5 min-w-[16px] h-4 rounded-full bg-indigo-950/95 border border-amber-300 text-[10px] font-extrabold text-amber-200 flex items-center justify-center shadow">
          {badgeText}
        </span>
      )}
    </motion.div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label="Move token"
        style={size === 'full' ? { width: '100%', height: '100%' } : { width: size, height: size }}
        className="relative flex items-center justify-center select-none cursor-pointer bg-transparent border-0 p-0 focus:outline-none touch-manipulation"
      >
        {/* Slightly expanded invisible hit target for reliable mobile thumb taps */}
        <span aria-hidden className="absolute -inset-2 rounded-full" />
        {content}
      </button>
    );
  }

  return (
    <div
      style={size === 'full' ? { width: '100%', height: '100%' } : { width: size, height: size }}
      className="relative flex items-center justify-center select-none pointer-events-none"
    >
      {content}
    </div>
  );
};
