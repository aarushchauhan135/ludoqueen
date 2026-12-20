import React from 'react';
import {
  Coins,
  Crown,
  Dices,
  Flame,
  RefreshCw,
  ScrollText,
  Users,
  Zap,
} from 'lucide-react';
import { GAME_MODE_MAP } from '@shared/constants';
import type { GameModeConfig, GameModeId } from '@shared/types';

export const ModeIcon: React.FC<{ icon: GameModeConfig['icon']; className?: string }> = ({
  icon,
  className = 'w-3.5 h-3.5',
}) => {
  switch (icon) {
    case 'crown':
      return <Crown className={className} />;
    case 'flip':
      return <RefreshCw className={className} />;
    case 'users':
      return <Users className={className} />;
    case 'scroll':
      return <ScrollText className={className} />;
    case 'coins':
      return <Coins className={className} />;
    case 'flame':
      return <Flame className={className} />;
    case 'zap':
      return <Zap className={className} />;
    case 'dices':
      return <Dices className={className} />;
  }
};

export const ModeBadge: React.FC<{
  modeId: GameModeId;
  compact?: boolean;
  className?: string;
}> = ({ modeId, compact = false, className = '' }) => {
  const mode = GAME_MODE_MAP[modeId] || GAME_MODE_MAP.classic;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border bg-gradient-to-r font-display font-bold tracking-wide shadow-sm whitespace-nowrap ${mode.badgeClass} ${
        compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-[11px]'
      } ${className}`}
    >
      <ModeIcon icon={mode.icon} className={compact ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
      <span>{compact ? mode.shortName : mode.name}</span>
    </span>
  );
};
