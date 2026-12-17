import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Crown, MicOff } from 'lucide-react';
import { EMOJI_MAP, TOKEN_COLOR_MAP } from '@shared/constants';
import type { EmojiId, TokenColorId } from '@shared/types';
import { AvatarGraphic } from '@/utils/avatars';

interface AvatarBadgeProps {
  avatar: string;
  username: string;
  colorId?: TokenColorId;
  size?: 'sm' | 'md' | 'lg';
  isSpeaking?: boolean;
  isMuted?: boolean;
  isHost?: boolean;
  isTurn?: boolean;
  activeEmoji?: { id: string; emoji: EmojiId } | null;
  onClick?: () => void;
}

const SIZE_CLASSES = {
  sm: 'w-9 h-9',
  md: 'w-12 h-12',
  lg: 'w-16 h-16',
};

export const AvatarBadge: React.FC<AvatarBadgeProps> = ({
  avatar,
  username,
  colorId,
  size = 'md',
  isSpeaking = false,
  isMuted = false,
  isHost = false,
  isTurn = false,
  activeEmoji = null,
  onClick,
}) => {
  const colorCfg = colorId ? TOKEN_COLOR_MAP[colorId] : null;
  const emojiInfo = activeEmoji ? EMOJI_MAP[activeEmoji.emoji] : null;
  const isRevenge = activeEmoji?.emoji === 'revenge';

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 ${SIZE_CLASSES[size]} ${
        onClick ? 'cursor-pointer' : ''
      }`}
      onClick={onClick}
    >
      {/* Speaking glowing ring */}
      {isSpeaking && (
        <motion.span
          aria-hidden
          initial={{ scale: 0.95, opacity: 0.6 }}
          animate={{ scale: [1, 1.24, 1], opacity: [0.95, 0.35, 0.95] }}
          transition={{ duration: 0.95, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -inset-1.5 rounded-full border-2 border-emerald-400 shadow-[0_0_16px_rgba(52,211,153,0.95)] pointer-events-none"
        />
      )}

      {/* Turn golden ring */}
      {isTurn && !isSpeaking && (
        <span
          aria-hidden
          className="absolute -inset-1 rounded-full border-2 border-amber-300 shadow-[0_0_14px_rgba(251,191,36,0.7)] animate-pulse pointer-events-none"
        />
      )}

      {/* Avatar circle */}
      <div
        className={`w-full h-full rounded-full overflow-hidden border-2 bg-indigo-950 shadow-md ${
          colorCfg?.isRainbow ? 'animate-rainbow-hue' : ''
        }`}
        style={{
          borderColor: isSpeaking
            ? '#34D399'
            : colorCfg
              ? colorCfg.primary
              : '#FBBF24',
          boxShadow: colorCfg?.isNeon ? `0 0 12px ${colorCfg.glow}` : undefined,
        }}
      >
        <AvatarGraphic avatar={avatar} username={username} />
      </div>

      {/* Host crown */}
      {isHost && (
        <span
          title="Room Host"
          className="absolute -top-2 -right-1 w-5 h-5 rounded-full bg-gradient-to-b from-amber-300 to-amber-500 border border-amber-100 flex items-center justify-center shadow"
        >
          <Crown className="w-3 h-3 text-indigo-950 fill-indigo-950" />
        </span>
      )}

      {/* Muted badge */}
      {isMuted && (
        <span
          title="Muted"
          className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-rose-600 border border-white/80 flex items-center justify-center shadow"
        >
          <MicOff className="w-2.5 h-2.5 text-white" />
        </span>
      )}

      {/* Floating Animated Emoji Reaction Pop-Up */}
      <AnimatePresence>
        {activeEmoji && emojiInfo && (
          <motion.div
            key={activeEmoji.id}
            initial={{ opacity: 0, y: 8, scale: 0.4, rotate: -14 }}
            animate={{
              opacity: [0, 1, 1, 0],
              y: [8, -26, -38, -54],
              scale: [0.4, 1.35, 1.15, 0.9],
              rotate: isRevenge ? [-12, 12, -10, 10, 0] : [0, -8, 8, 0],
            }}
            exit={{ opacity: 0 }}
            transition={{ duration: 2.3, ease: 'easeOut' }}
            className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center"
          >
            <div
              className={`relative px-2 py-0.5 rounded-full text-2xl sm:text-3xl leading-none ${
                isRevenge
                  ? 'bg-gradient-to-tr from-rose-700/90 via-fuchsia-700/90 to-orange-500/90 ring-2 ring-amber-300 shadow-[0_0_22px_rgba(244,63,94,0.95)]'
                  : 'drop-shadow-[0_6px_12px_rgba(0,0,0,0.65)]'
              }`}
            >
              {isRevenge && (
                <span className="absolute -inset-1 rounded-full bg-orange-500/40 blur-md animate-ping" />
              )}
              <span className="relative z-10">{emojiInfo.char}</span>
            </div>
            {isRevenge && (
              <span className="mt-0.5 px-1.5 py-0.2 rounded bg-rose-950/90 border border-amber-400/70 text-[9px] font-extrabold uppercase tracking-wider text-amber-200 shadow">
                REVENGE!
              </span>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
