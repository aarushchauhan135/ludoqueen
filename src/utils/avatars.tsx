import React from 'react';
import { JjkAvatarGraphic } from './jjkAvatars';

interface AvatarVisualProps {
  avatar: string;
  username?: string;
  className?: string;
}

const AVATAR_STYLES: Record<
  string,
  {
    bgFrom: string;
    bgTo: string;
    skin: string;
    hair: string;
    accessory: 'crown' | 'helmet' | 'fox' | 'tiara' | 'turban' | 'panda' | 'eyepatch' | 'visor' | 'wizard' | 'headband' | 'headphones' | 'tiger';
    shirt: string;
  }
> = {
  'avatar-1': { bgFrom: '#9333EA', bgTo: '#4C1D95', skin: '#FCD5B5', hair: '#4A2511', accessory: 'crown', shirt: '#E11D48' },
  'avatar-2': { bgFrom: '#2563EB', bgTo: '#1E3A8A', skin: '#F5C49E', hair: '#92400E', accessory: 'helmet', shirt: '#3B82F6' },
  'avatar-3': { bgFrom: '#0891B2', bgTo: '#164E63', skin: '#FB923C', hair: '#EA580C', accessory: 'fox', shirt: '#0EA5E9' },
  'avatar-4': { bgFrom: '#EC4899', bgTo: '#831843', skin: '#FDE2C8', hair: '#F59E0B', accessory: 'tiara', shirt: '#DB2777' },
  'avatar-5': { bgFrom: '#14B8A6', bgTo: '#115E59', skin: '#38BDF8', hair: '#0F172A', accessory: 'turban', shirt: '#7C3AED' },
  'avatar-6': { bgFrom: '#22C55E', bgTo: '#14532D', skin: '#FFFFFF', hair: '#1E293B', accessory: 'panda', shirt: '#16A34A' },
  'avatar-7': { bgFrom: '#EF4444', bgTo: '#7F1D1D', skin: '#EAB68B', hair: '#1E293B', accessory: 'eyepatch', shirt: '#B91C1C' },
  'avatar-8': { bgFrom: '#6366F1', bgTo: '#312E81', skin: '#FCD5B5', hair: '#3B82F6', accessory: 'visor', shirt: '#4F46E5' },
  'avatar-9': { bgFrom: '#7C3AED', bgTo: '#2E1065', skin: '#F5D0B5', hair: '#E2E8F0', accessory: 'wizard', shirt: '#5B21B6' },
  'avatar-10': { bgFrom: '#10B981', bgTo: '#064E3B', skin: '#F9D1B1', hair: '#0F172A', accessory: 'headband', shirt: '#059669' },
  'avatar-11': { bgFrom: '#F97316', bgTo: '#7C2D12', skin: '#C68642', hair: '#1E293B', accessory: 'headphones', shirt: '#EA580C' },
  'avatar-12': { bgFrom: '#F59E0B', bgTo: '#78350F', skin: '#FBBF24', hair: '#78350F', accessory: 'tiger', shirt: '#D97706' },
};

export const AvatarGraphic: React.FC<AvatarVisualProps> = ({ avatar, username = 'Player', className = 'w-full h-full' }) => {
  if (avatar?.startsWith('data:image/')) {
    return (
      <img
        src={avatar}
        alt={username}
        className={`${className} object-cover rounded-full`}
        draggable={false}
      />
    );
  }

  if (avatar?.startsWith('jjk-')) {
    return <JjkAvatarGraphic id={avatar} username={username} className={className} />;
  }

  const cfg = AVATAR_STYLES[avatar] || AVATAR_STYLES['avatar-1'];
  const uid = React.useId().replace(/:/g, '');

  return (
    <svg viewBox="0 0 100 100" className={`${className} rounded-full`} aria-label={username}>
      <defs>
        <radialGradient id={`bg-${uid}`} cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor={cfg.bgFrom} />
          <stop offset="100%" stopColor={cfg.bgTo} />
        </radialGradient>
        <linearGradient id={`gold-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
      </defs>

      {/* Background */}
      <circle cx="50" cy="50" r="50" fill={`url(#bg-${uid})`} />
      <circle cx="50" cy="50" r="46" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="2" />

      {/* Shoulders */}
      <path d="M18 96 C22 72, 78 72, 82 96 Z" fill={cfg.shirt} />
      <path d="M36 74 L50 86 L64 74" fill="rgba(255,255,255,0.2)" />

      {/* Ears / Animal Ears */}
      {cfg.accessory === 'fox' && (
        <>
          <polygon points="24,42 20,14 42,28" fill="#EA580C" />
          <polygon points="76,42 80,14 58,28" fill="#EA580C" />
          <polygon points="26,38 23,20 37,29" fill="#FED7AA" />
          <polygon points="74,38 77,20 63,29" fill="#FED7AA" />
        </>
      )}
      {cfg.accessory === 'panda' && (
        <>
          <circle cx="27" cy="28" r="10" fill="#1E293B" />
          <circle cx="73" cy="28" r="10" fill="#1E293B" />
        </>
      )}
      {cfg.accessory === 'tiger' && (
        <>
          <circle cx="26" cy="29" r="9" fill="#D97706" />
          <circle cx="74" cy="29" r="9" fill="#D97706" />
          <circle cx="26" cy="29" r="4.5" fill="#FEF3C7" />
          <circle cx="74" cy="29" r="4.5" fill="#FEF3C7" />
        </>
      )}

      {/* Hair back */}
      {(cfg.accessory === 'crown' || cfg.accessory === 'tiara') && (
        <ellipse cx="50" cy="48" rx="28" ry="27" fill={cfg.hair} />
      )}

      {/* Head */}
      <circle cx="50" cy="50" r="24" fill={cfg.skin} />

      {/* Animal cheek/eye markings */}
      {cfg.accessory === 'fox' && (
        <path d="M27 52 Q50 64 73 52 Q70 73 50 74 Q30 73 27 52 Z" fill="#FFF7ED" />
      )}
      {cfg.accessory === 'panda' && (
        <>
          <ellipse cx="40" cy="49" rx="7" ry="8.5" transform="rotate(-15 40 49)" fill="#1E293B" />
          <ellipse cx="60" cy="49" rx="7" ry="8.5" transform="rotate(15 60 49)" fill="#1E293B" />
        </>
      )}
      {cfg.accessory === 'tiger' && (
        <>
          <path d="M38 30 L42 38 L46 30 M54 30 L58 38 L62 30" stroke="#78350F" strokeWidth="3" fill="none" strokeLinecap="round" />
          <ellipse cx="50" cy="58" rx="11" ry="8" fill="#FEF3C7" />
        </>
      )}

      {/* Hair bangs */}
      {cfg.accessory !== 'fox' && cfg.accessory !== 'panda' && cfg.accessory !== 'tiger' && (
        <path d="M26 44 C28 24, 72 24, 74 44 C64 34, 36 34, 26 44 Z" fill={cfg.hair} />
      )}

      {/* Eyes */}
      {cfg.accessory === 'visor' ? (
        <rect x="29" y="42" width="42" height="12" rx="6" fill="#06B6D4" stroke="#E0F2FE" strokeWidth="2" />
      ) : (
        <>
          <circle cx="40" cy="49" r="3.4" fill={cfg.accessory === 'panda' ? '#FFFFFF' : '#0F172A'} />
          <circle cx="60" cy="49" r="3.4" fill={cfg.accessory === 'panda' ? '#FFFFFF' : '#0F172A'} />
          <circle cx="41" cy="47.8" r="1.1" fill={cfg.accessory === 'panda' ? '#0F172A' : '#FFFFFF'} />
          <circle cx="61" cy="47.8" r="1.1" fill={cfg.accessory === 'panda' ? '#0F172A' : '#FFFFFF'} />
        </>
      )}

      {/* Eyepatch */}
      {cfg.accessory === 'eyepatch' && (
        <>
          <line x1="27" y1="39" x2="73" y2="54" stroke="#0F172A" strokeWidth="2.6" />
          <circle cx="60" cy="49" r="6.5" fill="#0F172A" />
        </>
      )}

      {/* Smile */}
      <path d="M42 60 Q50 67 58 60" stroke="#7C2D12" strokeWidth="2.6" fill="none" strokeLinecap="round" />

      {/* Beard for wizard */}
      {cfg.accessory === 'wizard' && (
        <path d="M32 58 Q50 86 68 58 Q58 66 50 65 Q42 66 32 58 Z" fill="#F1F5F9" />
      )}

      {/* Accessories */}
      {cfg.accessory === 'crown' && (
        <g>
          <polygon points="30,30 33,12 43,22 50,8 57,22 67,12 70,30" fill={`url(#gold-${uid})`} stroke="#FEF08A" strokeWidth="1" />
          <circle cx="50" cy="8" r="2.6" fill="#38BDF8" />
          <circle cx="33" cy="12" r="2.2" fill="#F43F5E" />
          <circle cx="67" cy="12" r="2.2" fill="#22C55E" />
        </g>
      )}
      {cfg.accessory === 'tiara' && (
        <path d="M32 30 L40 18 L50 25 L60 18 L68 30 Z" fill={`url(#gold-${uid})`} />
      )}
      {cfg.accessory === 'helmet' && (
        <path d="M25 42 C25 18, 75 18, 75 42 L68 42 L68 32 L32 32 L32 42 Z" fill="#94A3B8" stroke="#E2E8F0" strokeWidth="1.5" />
      )}
      {cfg.accessory === 'turban' && (
        <g>
          <ellipse cx="50" cy="27" rx="26" ry="13" fill="#A855F7" stroke="#F59E0B" strokeWidth="1.5" />
          <circle cx="50" cy="24" r="4" fill="#FACC15" />
        </g>
      )}
      {cfg.accessory === 'wizard' && (
        <g>
          <polygon points="24,33 50,4 76,33" fill="#4C1D95" stroke="#FACC15" strokeWidth="1.5" />
          <ellipse cx="50" cy="33" rx="29" ry="5" fill="#5B21B6" />
        </g>
      )}
      {cfg.accessory === 'headband' && (
        <rect x="25" y="31" width="50" height="7" rx="3.5" fill="#EF4444" />
      )}
      {cfg.accessory === 'headphones' && (
        <g>
          <path d="M24 49 C24 20, 76 20, 76 49" fill="none" stroke="#FACC15" strokeWidth="5" strokeLinecap="round" />
          <rect x="19" y="42" width="8" height="16" rx="4" fill="#0F172A" stroke="#FACC15" strokeWidth="1.5" />
          <rect x="73" y="42" width="8" height="16" rx="4" fill="#0F172A" stroke="#FACC15" strokeWidth="1.5" />
        </g>
      )}
    </svg>
  );
};
