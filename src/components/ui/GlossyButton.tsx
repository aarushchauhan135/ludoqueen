import React from 'react';
import { motion } from 'framer-motion';

type Variant = 'gold' | 'crimson' | 'emerald' | 'sapphire' | 'purple' | 'dark';

interface GlossyButtonProps {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  variant?: Variant;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  type?: 'button' | 'submit';
  title?: string;
}

const VARIANT_STYLES: Record<Variant, string> = {
  gold: 'bg-gradient-to-b from-amber-300 via-amber-400 to-amber-600 text-indigo-950 border-amber-200 shadow-[0_5px_0_#92400e,0_10px_22px_rgba(245,158,11,0.4)]',
  crimson: 'bg-gradient-to-b from-rose-400 via-rose-500 to-rose-700 text-white border-rose-300 shadow-[0_5px_0_#881337,0_10px_22px_rgba(225,29,72,0.4)]',
  emerald: 'bg-gradient-to-b from-emerald-400 via-emerald-500 to-emerald-700 text-white border-emerald-200 shadow-[0_5px_0_#065f46,0_10px_22px_rgba(16,185,129,0.4)]',
  sapphire: 'bg-gradient-to-b from-sky-400 via-blue-500 to-blue-700 text-white border-sky-200 shadow-[0_5px_0_#1e3a8a,0_10px_22px_rgba(37,99,235,0.4)]',
  purple: 'bg-gradient-to-b from-fuchsia-400 via-purple-600 to-purple-800 text-white border-purple-300 shadow-[0_5px_0_#4c1d95,0_10px_22px_rgba(147,51,234,0.4)]',
  dark: 'bg-gradient-to-b from-indigo-700 via-indigo-900 to-slate-950 text-amber-100 border-amber-400/50 shadow-[0_4px_0_#090418,0_8px_18px_rgba(0,0,0,0.45)]',
};

const SIZE_STYLES = {
  sm: 'px-3 py-1.5 text-xs rounded-xl',
  md: 'px-4 py-2.5 text-sm rounded-2xl',
  lg: 'px-6 py-3 text-base rounded-2xl',
  xl: 'px-7 py-4 text-lg rounded-2xl',
};

export const GlossyButton: React.FC<GlossyButtonProps> = ({
  children,
  onClick,
  disabled = false,
  variant = 'gold',
  size = 'md',
  className = '',
  type = 'button',
  title,
}) => {
  return (
    <motion.button
      type={type}
      title={title}
      disabled={disabled}
      onClick={onClick}
      whileHover={disabled ? undefined : { scale: 1.02 }}
      whileTap={disabled ? undefined : { y: 3, scale: 0.98 }}
      className={`relative overflow-hidden font-display font-bold tracking-wide border-2 transition-opacity flex items-center justify-center gap-2 ${
        VARIANT_STYLES[variant]
      } ${SIZE_STYLES[size]} ${
        disabled ? 'opacity-45 cursor-not-allowed grayscale-[35%]' : 'cursor-pointer'
      } ${className}`}
    >
      {/* Top glossy highlight cap */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-1 top-0.5 h-1/2 rounded-t-xl bg-gradient-to-b from-white/40 to-transparent"
      />
      {/* Subtle diagonal shine sweep on primary gold */}
      {variant === 'gold' && !disabled && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 w-10 bg-white/30 blur-[2px] animate-shimmer"
        />
      )}
      <span className="relative z-10 flex items-center justify-center gap-2">{children}</span>
    </motion.button>
  );
};
