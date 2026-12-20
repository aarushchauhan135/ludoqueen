import React, { useId } from 'react';

interface JjkAvatarProps {
  id: string;
  username?: string;
  className?: string;
}

const INK = '#110D1B';

export const JjkAvatarGraphic: React.FC<JjkAvatarProps> = ({
  id,
  username = 'Sorcerer',
  className = 'w-full h-full',
}) => {
  const uid = useId().replace(/:/g, '');
  const g = (name: string) => `${name}-${uid}`;

  return (
    <svg
      viewBox="0 0 100 100"
      className={`${className} rounded-full`}
      aria-label={username}
      role="img"
    >
      <defs>
        <clipPath id={g('clip')}>
          <circle cx="50" cy="50" r="48.5" />
        </clipPath>
        {/* Gojo */}
        <radialGradient id={g('gojoBg')} cx="50%" cy="42%" r="65%">
          <stop offset="0%" stopColor="#67E8F9" />
          <stop offset="48%" stopColor="#0284C7" />
          <stop offset="100%" stopColor="#091534" />
        </radialGradient>
        <linearGradient id={g('gojoHair')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="65%" stopColor="#E0F2FE" />
          <stop offset="100%" stopColor="#93C5FD" />
        </linearGradient>
        {/* Sukuna */}
        <radialGradient id={g('sukunaBg')} cx="50%" cy="38%" r="68%">
          <stop offset="0%" stopColor="#FF4D6D" />
          <stop offset="52%" stopColor="#9F1239" />
          <stop offset="100%" stopColor="#1D030A" />
        </radialGradient>
        <linearGradient id={g('sukunaHair')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFB3BA" />
          <stop offset="55%" stopColor="#FB7185" />
          <stop offset="100%" stopColor="#BE123C" />
        </linearGradient>
        {/* Yuji */}
        <radialGradient id={g('yujiBg')} cx="50%" cy="45%" r="68%">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="50%" stopColor="#1D4ED8" />
          <stop offset="100%" stopColor="#0B112B" />
        </radialGradient>
        <linearGradient id={g('yujiHair')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FBCFE8" />
          <stop offset="55%" stopColor="#F472B6" />
          <stop offset="100%" stopColor="#DB2777" />
        </linearGradient>
        {/* Megumi */}
        <radialGradient id={g('megumiBg')} cx="50%" cy="42%" r="68%">
          <stop offset="0%" stopColor="#22D3EE" />
          <stop offset="48%" stopColor="#1E3A8A" />
          <stop offset="100%" stopColor="#050A1F" />
        </radialGradient>
        {/* Toji */}
        <radialGradient id={g('tojiBg')} cx="50%" cy="42%" r="68%">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="48%" stopColor="#6D28D9" />
          <stop offset="100%" stopColor="#071516" />
        </radialGradient>
        {/* Naoya */}
        <radialGradient id={g('naoyaBg')} cx="50%" cy="40%" r="68%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="50%" stopColor="#D97706" />
          <stop offset="100%" stopColor="#271203" />
        </radialGradient>
        <linearGradient id={g('naoyaHair')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4A2E14" />
          <stop offset="28%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#FEF08A" />
        </linearGradient>
        {/* Maki */}
        <radialGradient id={g('makiBg')} cx="50%" cy="42%" r="68%">
          <stop offset="0%" stopColor="#4ADE80" />
          <stop offset="45%" stopColor="#065F46" />
          <stop offset="100%" stopColor="#2A0810" />
        </radialGradient>
        {/* Nobara */}
        <radialGradient id={g('nobaraBg')} cx="50%" cy="44%" r="68%">
          <stop offset="0%" stopColor="#FDA4AF" />
          <stop offset="50%" stopColor="#BE185D" />
          <stop offset="100%" stopColor="#2C0A22" />
        </radialGradient>
        <linearGradient id={g('nobaraHair')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E07A4B" />
          <stop offset="58%" stopColor="#A84A24" />
          <stop offset="100%" stopColor="#6B2711" />
        </linearGradient>
        {/* Kenjaku */}
        <radialGradient id={g('kenjakuBg')} cx="50%" cy="40%" r="68%">
          <stop offset="0%" stopColor="#C084FC" />
          <stop offset="52%" stopColor="#5B21B6" />
          <stop offset="100%" stopColor="#120526" />
        </radialGradient>
        {/* Shared skin tones */}
        <linearGradient id={g('skinWarm')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFE7D1" />
          <stop offset="100%" stopColor="#F2BA93" />
        </linearGradient>
        <linearGradient id={g('skinCool')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFF0E5" />
          <stop offset="100%" stopColor="#EBC0A5" />
        </linearGradient>
        <linearGradient id={g('skinTan')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F5CBA8" />
          <stop offset="100%" stopColor="#D6996E" />
        </linearGradient>
      </defs>

      <g clipPath={`url(#${g('clip')})`}>
        {/* =================== GOJO SATORU =================== */}
        {id === 'jjk-gojo' && (
          <g>
            <rect width="100" height="100" fill={`url(#${g('gojoBg')})`} />
            {/* Limitless concentric cosmic rings */}
            <circle cx="50" cy="48" r="41" fill="none" stroke="#E0F2FE" strokeWidth="1.2" opacity="0.45" strokeDasharray="8 5" />
            <circle cx="50" cy="48" r="32" fill="none" stroke="#67E8F9" strokeWidth="2.2" opacity="0.65" />
            <circle cx="20" cy="24" r="3" fill="#FFFFFF" opacity="0.85" />
            <circle cx="81" cy="26" r="2.2" fill="#E0F2FE" opacity="0.9" />
            <circle cx="83" cy="64" r="2.8" fill="#67E8F9" opacity="0.7" />
            {/* Back spiky white hair flare */}
            <path
              d="M22 46 L14 31 L27 32 L24 14 L38 23 L42 6 L51 20 L60 7 L64 23 L78 14 L74 31 L88 28 L79 47 L77 62 L24 62 Z"
              fill="#BFDBFE"
              stroke={INK}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            {/* High dark sorcerer uniform collar */}
            <path d="M12 102 C18 76, 82 76, 88 102 Z" fill="#111827" stroke={INK} strokeWidth="2" />
            <path d="M29 73 L50 86 L71 73 L66 64 L34 64 Z" fill="#1E293B" stroke={INK} strokeWidth="1.8" />
            <path d="M31 74 L50 80 L69 74" fill="none" stroke="#38BDF8" strokeWidth="1.3" opacity="0.7" />
            <circle cx="50" cy="88" r="2.4" fill="#FBBF24" stroke={INK} strokeWidth="0.9" />
            {/* Neck */}
            <path d="M41 64 L41 77 L59 77 L59 64 Z" fill={`url(#${g('skinCool')})`} stroke={INK} strokeWidth="1.6" />
            <path d="M41 67 Q50 72 59 67 L59 64 L41 64 Z" fill="#D4A184" opacity="0.7" />
            {/* Anime face */}
            <path
              d="M29 44 C29 61, 41 71, 50 72 C59 71, 71 61, 71 44 L70 34 L30 34 Z"
              fill={`url(#${g('skinCool')})`}
              stroke={INK}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            {/* Ears */}
            <path d="M29 47 C24 46, 24 56, 30 57" fill="#F2C8AE" stroke={INK} strokeWidth="1.5" />
            <path d="M71 47 C76 46, 76 56, 70 57" fill="#F2C8AE" stroke={INK} strokeWidth="1.5" />
            {/* Sleek black blindfold with glowing cyan Six Eyes shining through */}
            <path
              d="M24 39 C38 35, 62 35, 76 39 L74 52 C61 48, 39 48, 26 52 Z"
              fill="#0B1120"
              stroke={INK}
              strokeWidth="1.8"
            />
            <path d="M27 42 Q50 38 73 42" fill="none" stroke="#334155" strokeWidth="1.4" opacity="0.75" />
            {/* Electric cyan Six Eyes peeking luminous slit glow */}
            <ellipse cx="40" cy="46.5" rx="7" ry="3.2" fill="#0EA5E9" opacity="0.45" />
            <ellipse cx="60" cy="46.5" rx="7" ry="3.2" fill="#0EA5E9" opacity="0.45" />
            <path d="M34 46.5 Q40 43.2 46 46.5 Q40 49.4 34 46.5 Z" fill="#E0F2FE" stroke="#00F0FF" strokeWidth="1.2" />
            <path d="M54 46.5 Q60 43.2 66 46.5 Q60 49.4 54 46.5 Z" fill="#E0F2FE" stroke="#00F0FF" strokeWidth="1.2" />
            <circle cx="40" cy="46.5" r="2.1" fill="#0284C7" />
            <circle cx="60" cy="46.5" r="2.1" fill="#0284C7" />
            <circle cx="40.8" cy="45.8" r="0.9" fill="#FFFFFF" />
            <circle cx="60.8" cy="45.8" r="0.9" fill="#FFFFFF" />
            {/* Nose shadow & confident grin */}
            <path d="M49 54 L51 57 L48.5 58" fill="none" stroke="#BA8567" strokeWidth="1.2" strokeLinecap="round" />
            <path d="M42 63 Q50 67.5 59 61.5" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
            <path d="M45 64 Q51 66.2 57 62.6" fill="none" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round" />
            {/* Lush spiky silver-white foreground hair */}
            <path
              d="M21 43 L16 28 L30 29 L29 12 L42 22 L49 5 L56 21 L67 9 L69 24 L82 17 L78 33 L87 34 L73 41 L64 31 L56 39 L49 28 L42 40 L34 31 L27 42 Z"
              fill={`url(#${g('gojoHair')})`}
              stroke={INK}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path d="M35 23 Q49 17 65 23" fill="none" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" opacity="0.9" />
            {/* Limitless spark */}
            <path d="M18 68 L22 60 L26 68 L22 76 Z" fill="#E0F2FE" opacity="0.85" />
            <path d="M76 74 L79 68 L82 74 L79 80 Z" fill="#67E8F9" opacity="0.9" />
          </g>
        )}

        {/* =================== SUKUNA =================== */}
        {id === 'jjk-sukuna' && (
          <g>
            <rect width="100" height="100" fill={`url(#${g('sukunaBg')})`} />
            {/* Blazing crimson slash rays */}
            <path d="M5 18 L95 72" stroke="#FF2A55" strokeWidth="2.5" opacity="0.55" />
            <path d="M90 12 L10 68" stroke="#FCA5A5" strokeWidth="1.5" opacity="0.4" />
            <path d="M50 4 L50 96" stroke="#F59E0B" strokeWidth="1" opacity="0.22" strokeDasharray="6 6" />
            {/* White/crimson kimono collar */}
            <path d="M10 102 C16 74, 84 74, 90 102 Z" fill="#F8FAFC" stroke={INK} strokeWidth="2" />
            <path d="M27 72 L50 98 L73 72 L64 67 L50 86 L36 67 Z" fill="#1E1B24" stroke={INK} strokeWidth="1.8" />
            <path d="M33 74 L50 92 L67 74" fill="none" stroke="#E11D48" strokeWidth="2.5" />
            {/* Neck with dark curse marks */}
            <path d="M40 62 L40 78 L60 78 L60 62 Z" fill={`url(#${g('skinWarm')})`} stroke={INK} strokeWidth="1.7" />
            <path d="M42 70 Q50 74 58 70" fill="none" stroke={INK} strokeWidth="2.3" strokeLinecap="round" />
            {/* Hair back spikes */}
            <path
              d="M23 49 L14 31 L27 29 L24 14 L39 20 L48 6 L57 19 L72 13 L71 29 L87 30 L76 49 Z"
              fill="#BE123C"
              stroke={INK}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            {/* Sharp jawline face */}
            <path
              d="M28 41 C28 60, 40 71, 50 73 C60 71, 72 60, 72 41 L71 31 L29 31 Z"
              fill={`url(#${g('skinWarm')})`}
              stroke={INK}
              strokeWidth="2"
            />
            {/* Ears */}
            <path d="M28 45 C23 44, 23 55, 29 56" fill="#F2B892" stroke={INK} strokeWidth="1.5" />
            <path d="M72 45 C77 44, 77 55, 71 56" fill="#F2B892" stroke={INK} strokeWidth="1.5" />
            {/* Iconic Sukuna Facial Tattoos */}
            <path d="M44 33 L56 33 L53 38 L47 38 Z" fill={INK} />
            <path d="M31 44 L36 44 M64 44 L69 44" stroke={INK} strokeWidth="2" />
            <path d="M33 56 Q37 59 41 56 M67 56 Q63 59 59 56" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
            <path d="M47 50 L53 50" stroke={INK} strokeWidth="2.1" strokeLinecap="round" />
            <path d="M41 68 L44 72 M59 68 L56 72" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
            {/* Menacing Crimson Upper Eyes + Lower Slit Eyes */}
            <path d="M33 43 Q40 39 46 44 Q40 46.5 33 43 Z" fill="#FFFFFF" stroke={INK} strokeWidth="1.4" />
            <path d="M67 43 Q60 39 54 44 Q60 46.5 67 43 Z" fill="#FFFFFF" stroke={INK} strokeWidth="1.4" />
            <circle cx="40.5" cy="43.5" r="2.2" fill="#E11D48" />
            <circle cx="59.5" cy="43.5" r="2.2" fill="#E11D48" />
            <circle cx="40.5" cy="43.5" r="0.9" fill="#0B0305" />
            <circle cx="59.5" cy="43.5" r="0.9" fill="#0B0305" />
            {/* Under-eyes */}
            <path d="M35 49.5 Q40 48.2 44 50 Q40 52 35 49.5 Z" fill="#FF1E42" stroke={INK} strokeWidth="1.1" />
            <path d="M65 49.5 Q60 48.2 56 50 Q60 52 65 49.5 Z" fill="#FF1E42" stroke={INK} strokeWidth="1.1" />
            {/* Fierce eyebrows */}
            <path d="M32 37 L46 40.5" stroke={INK} strokeWidth="2.3" strokeLinecap="round" />
            <path d="M68 37 L54 40.5" stroke={INK} strokeWidth="2.3" strokeLinecap="round" />
            {/* Nose */}
            <path d="M50 47 L51.5 55 L48.5 55.5" fill="none" stroke="#BA7D5A" strokeWidth="1.2" strokeLinecap="round" />
            {/* Menacing wide smirk with sharp teeth */}
            <path
              d="M39 60.5 Q50 67.5 62 59.5 Q58 66.5 50 66.5 Q42 66.5 39 60.5 Z"
              fill="#7F1D1D"
              stroke={INK}
              strokeWidth="1.7"
              strokeLinejoin="round"
            />
            <path d="M41.5 61.5 L44 63.5 L46 61.8 L50 63.5 L54 61.8 L56 63.5 L59.5 60.8" fill="#FFFFFF" stroke={INK} strokeWidth="0.6" />
            {/* Swept-back coral-pink hair */}
            <path
              d="M22 41 L18 26 L31 27 L31 12 L42 22 L50 7 L58 21 L69 11 L70 26 L83 25 L78 41 L69 30 L61 32 L54 25 L46 25 L39 32 L30 30 Z"
              fill={`url(#${g('sukunaHair')})`}
              stroke={INK}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path d="M36 22 Q50 16 64 22" fill="none" stroke="#FFE4E6" strokeWidth="2" strokeLinecap="round" opacity="0.85" />
          </g>
        )}

        {/* =================== YUJI ITADORI =================== */}
        {id === 'jjk-yuji' && (
          <g>
            <rect width="100" height="100" fill={`url(#${g('yujiBg')})`} />
            {/* Divergent Fist blue cursed aura waves */}
            <circle cx="50" cy="52" r="39" fill="none" stroke="#38BDF8" strokeWidth="2.5" opacity="0.55" strokeDasharray="16 8" />
            <path d="M12 68 Q22 52 18 36" fill="none" stroke="#7DD3FC" strokeWidth="3.5" strokeLinecap="round" opacity="0.7" />
            <path d="M88 68 Q78 52 82 36" fill="none" stroke="#60A5FA" strokeWidth="3.5" strokeLinecap="round" opacity="0.7" />
            {/* Dark uniform + Iconic Crimson Hoodie */}
            <path d="M10 102 C16 74, 84 74, 90 102 Z" fill="#172038" stroke={INK} strokeWidth="2" />
            <path d="M25 78 C31 66, 69 66, 75 78 L68 88 Q50 92 32 88 Z" fill="#E11D48" stroke={INK} strokeWidth="2" />
            <path d="M36 81 L50 86 L64 81" fill="none" stroke="#FB7185" strokeWidth="1.8" strokeLinecap="round" />
            {/* Neck */}
            <path d="M41 64 L41 76 L59 76 L59 64 Z" fill={`url(#${g('skinWarm')})`} stroke={INK} strokeWidth="1.6" />
            {/* Darker undercut back hair */}
            <path d="M25 48 C25 22, 75 22, 75 48 L72 60 L28 60 Z" fill="#3B1D2A" stroke={INK} strokeWidth="1.8" />
            {/* Expressive Face */}
            <path
              d="M29 44 C29 61, 40 71, 50 72 C60 71, 71 61, 71 44 L70 33 L30 33 Z"
              fill={`url(#${g('skinWarm')})`}
              stroke={INK}
              strokeWidth="2"
            />
            <path d="M29 46 C24 45, 24 55, 30 56" fill="#F2BA93" stroke={INK} strokeWidth="1.5" />
            <path d="M71 46 C76 45, 76 55, 70 56" fill="#F2BA93" stroke={INK} strokeWidth="1.5" />
            {/* Bright determined amber-brown eyes */}
            <ellipse cx="39.5" cy="48.5" rx="5.5" ry="5" fill="#FFFFFF" stroke={INK} strokeWidth="1.5" />
            <ellipse cx="60.5" cy="48.5" rx="5.5" ry="5" fill="#FFFFFF" stroke={INK} strokeWidth="1.5" />
            <circle cx="39.5" cy="49" r="3.4" fill="#B45309" />
            <circle cx="60.5" cy="49" r="3.4" fill="#B45309" />
            <circle cx="39.5" cy="49" r="1.7" fill={INK} />
            <circle cx="60.5" cy="49" r="1.7" fill={INK} />
            <circle cx="41" cy="47.2" r="1.3" fill="#FFFFFF" />
            <circle cx="62" cy="47.2" r="1.3" fill="#FFFFFF" />
            {/* Under-eye scars/lines */}
            <path d="M35 55.5 Q39 57 42 55.5" fill="none" stroke="#9A5C44" strokeWidth="1.3" strokeLinecap="round" />
            <path d="M58 55.5 Q61 57 65 55.5" fill="none" stroke="#9A5C44" strokeWidth="1.3" strokeLinecap="round" />
            {/* Brows */}
            <path d="M33 41 L45 43" stroke={INK} strokeWidth="2.3" strokeLinecap="round" />
            <path d="M67 41 L55 43" stroke={INK} strokeWidth="2.3" strokeLinecap="round" />
            {/* Nose & bright grin */}
            <path d="M50 52 L51 56 L49 56.5" fill="none" stroke="#B47654" strokeWidth="1.2" strokeLinecap="round" />
            <path d="M41 61.5 Q50 68 59 61.5 Q55 64 50 64 Q45 64 41 61.5 Z" fill="#FFFFFF" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
            {/* Spiky pink hair */}
            <path
              d="M22 44 L17 29 L29 29 L27 14 L40 23 L48 8 L56 22 L68 11 L69 25 L82 22 L77 38 L83 42 L70 43 L62 31 L55 40 L48 29 L41 40 L33 31 L27 42 Z"
              fill={`url(#${g('yujiHair')})`}
              stroke={INK}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path d="M34 25 Q49 18 64 24" fill="none" stroke="#FCE7F3" strokeWidth="2.3" strokeLinecap="round" />
          </g>
        )}

        {/* =================== MEGUMI FUSHIGURO =================== */}
        {id === 'jjk-megumi' && (
          <g>
            <rect width="100" height="100" fill={`url(#${g('megumiBg')})`} />
            {/* Ten Shadows glowing cyan wolf silhouette behind */}
            <path
              d="M8 70 L18 42 L13 24 L27 34 L34 29 L30 48 L22 72 Z"
              fill="#0F172A"
              stroke="#22D3EE"
              strokeWidth="1.8"
              opacity="0.88"
            />
            <circle cx="23" cy="40" r="1.8" fill="#67E8F9" />
            <path
              d="M92 70 L82 42 L87 24 L73 34 L66 29 L70 48 L78 72 Z"
              fill="#0F172A"
              stroke="#22D3EE"
              strokeWidth="1.8"
              opacity="0.88"
            />
            <circle cx="77" cy="40" r="1.8" fill="#67E8F9" />
            {/* High dark navy uniform */}
            <path d="M12 102 C18 76, 82 76, 88 102 Z" fill="#0F172A" stroke={INK} strokeWidth="2" />
            <path d="M32 72 L50 84 L68 72 L64 65 L36 65 Z" fill="#1E293B" stroke={INK} strokeWidth="1.6" />
            {/* Neck */}
            <path d="M41 64 L41 76 L59 76 L59 64 Z" fill={`url(#${g('skinCool')})`} stroke={INK} strokeWidth="1.6" />
            {/* Spiky navy hair backdrop */}
            <path
              d="M17 53 L8 42 L22 39 L12 24 L28 27 L25 9 L41 20 L49 5 L58 19 L74 8 L72 26 L88 22 L79 38 L92 43 L80 54 Z"
              fill="#0C1736"
              stroke={INK}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            {/* Calm chiseled face */}
            <path
              d="M30 43 C30 60, 41 70, 50 72 C59 70, 70 60, 70 43 L69 32 L31 32 Z"
              fill={`url(#${g('skinCool')})`}
              stroke={INK}
              strokeWidth="2"
            />
            <path d="M30 46 C25 45, 25 55, 31 56" fill="#E9BEA1" stroke={INK} strokeWidth="1.5" />
            <path d="M70 46 C75 45, 75 55, 69 56" fill="#E9BEA1" stroke={INK} strokeWidth="1.5" />
            {/* Cool slate-teal slanted eyes */}
            <path d="M33 47 Q40 44 46 47.5 Q40 52 33 47 Z" fill="#FFFFFF" stroke={INK} strokeWidth="1.5" />
            <path d="M67 47 Q60 44 54 47.5 Q60 52 67 47 Z" fill="#FFFFFF" stroke={INK} strokeWidth="1.5" />
            <circle cx="40" cy="48" r="2.8" fill="#0E7490" />
            <circle cx="60" cy="48" r="2.8" fill="#0E7490" />
            <circle cx="40" cy="48" r="1.3" fill={INK} />
            <circle cx="60" cy="48" r="1.3" fill={INK} />
            <circle cx="41" cy="46.8" r="1" fill="#E0F2FE" />
            <circle cx="61" cy="46.8" r="1" fill="#E0F2FE" />
            {/* Serious flat brows */}
            <path d="M33 42.5 L45 44" stroke={INK} strokeWidth="2.1" strokeLinecap="round" />
            <path d="M67 42.5 L55 44" stroke={INK} strokeWidth="2.1" strokeLinecap="round" />
            {/* Nose & calm line mouth */}
            <path d="M50 51 L51 56 L49 56.5" fill="none" stroke="#B68368" strokeWidth="1.2" strokeLinecap="round" />
            <path d="M44 63 L56 62.5" stroke={INK} strokeWidth="1.9" strokeLinecap="round" />
            {/* Signature sharp navy front bangs */}
            <path
              d="M19 42 L26 24 L37 15 L50 11 L63 15 L74 24 L82 41 L71 39 L65 29 L61 43 L54 31 L49 46 L43 32 L36 44 L31 32 L24 46 Z"
              fill="#172554"
              stroke={INK}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path d="M34 21 Q50 15 66 21" fill="none" stroke="#38BDF8" strokeWidth="1.6" strokeLinecap="round" opacity="0.65" />
          </g>
        )}

        {/* =================== TOJI FUSHIGURO =================== */}
        {id === 'jjk-toji' && (
          <g>
            <rect width="100" height="100" fill={`url(#${g('tojiBg')})`} />
            {/* Cursed emerald-purple chain arcing across background */}
            <path d="M4 72 Q26 42 52 54 T96 28" fill="none" stroke="#A855F7" strokeWidth="5" opacity="0.55" strokeDasharray="8 4" />
            <path d="M4 72 Q26 42 52 54 T96 28" fill="none" stroke="#34D399" strokeWidth="2" opacity="0.85" strokeDasharray="6 6" />
            {/* Tight dark compression shirt & broad shoulders */}
            <path d="M6 102 C10 73, 90 73, 94 102 Z" fill="#18181B" stroke={INK} strokeWidth="2.2" />
            <path d="M31 76 Q50 86 69 76" fill="none" stroke="#34D399" strokeWidth="1.5" opacity="0.6" />
            {/* Muscular neck */}
            <path d="M39 62 L38 78 L62 78 L61 62 Z" fill={`url(#${g('skinTan')})`} stroke={INK} strokeWidth="1.8" />
            <path d="M45 68 L44 76 M55 68 L56 76" stroke="#B67A52" strokeWidth="1.2" opacity="0.8" />
            {/* Sleek black hair back */}
            <path d="M26 46 C25 18, 75 18, 74 46 L72 56 L28 56 Z" fill="#09090B" stroke={INK} strokeWidth="1.8" />
            {/* Sharp chiseled jaw */}
            <path
              d="M28 41 C28 58, 39 70, 50 72 C61 70, 72 58, 72 41 L71 30 L29 30 Z"
              fill={`url(#${g('skinTan')})`}
              stroke={INK}
              strokeWidth="2"
            />
            <path d="M28 44 C23 44, 23 54, 29 55" fill="#D6996E" stroke={INK} strokeWidth="1.5" />
            <path d="M72 44 C77 44, 77 54, 71 55" fill="#D6996E" stroke={INK} strokeWidth="1.5" />
            {/* Piercing narrow dark-emerald eyes */}
            <path d="M33 45.5 Q40 42.5 46 46 Q40 49.5 33 45.5 Z" fill="#FFFFFF" stroke={INK} strokeWidth="1.5" />
            <path d="M67 45.5 Q60 42.5 54 46 Q60 49.5 67 45.5 Z" fill="#FFFFFF" stroke={INK} strokeWidth="1.5" />
            <circle cx="40.5" cy="46" r="2.2" fill="#059669" />
            <circle cx="59.5" cy="46" r="2.2" fill="#059669" />
            <circle cx="40.5" cy="46" r="1.1" fill={INK} />
            <circle cx="59.5" cy="46" r="1.1" fill={INK} />
            <circle cx="41.5" cy="45" r="0.8" fill="#A7F3D0" />
            <circle cx="60.5" cy="45" r="0.8" fill="#A7F3D0" />
            <path d="M32 40.5 L46 42.5" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
            <path d="M68 40.5 L54 42.5" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
            {/* Nose */}
            <path d="M50 48 L51.5 55 L48.5 55.8" fill="none" stroke="#9F6742" strokeWidth="1.3" strokeLinecap="round" />
            {/* Cocky grin + iconic lip corner scar */}
            <path d="M40 62.5 Q51 66 61 60.5" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
            <path d="M60.5 59.5 L64.5 63.5" stroke="#7F1D1D" strokeWidth="1.8" strokeLinecap="round" />
            {/* Sleek parted jet-black hair */}
            <path
              d="M23 44 C20 20, 42 10, 54 12 C69 13, 81 24, 77 45 L71 39 C68 29, 57 25, 51 28 L47 38 L44 27 C37 26, 31 32, 29 44 Z"
              fill="#111827"
              stroke={INK}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path d="M34 22 Q48 16 64 21" fill="none" stroke="#6EE7B7" strokeWidth="1.5" strokeLinecap="round" opacity="0.55" />
          </g>
        )}

        {/* =================== NAOYA ZENIN =================== */}
        {id === 'jjk-naoya' && (
          <g>
            <rect width="100" height="100" fill={`url(#${g('naoyaBg')})`} />
            {/* Projection Sorcery amber speed-frame panels */}
            <rect x="6" y="14" width="24" height="30" rx="2" fill="none" stroke="#FEF08A" strokeWidth="1.4" opacity="0.5" transform="rotate(-10 18 29)" />
            <rect x="70" y="16" width="24" height="32" rx="2" fill="none" stroke="#FBBF24" strokeWidth="1.6" opacity="0.55" transform="rotate(10 82 32)" />
            <path d="M6 68 L94 46" stroke="#FEF9C3" strokeWidth="1.6" opacity="0.45" />
            {/* Traditional dark Zenin kimono collar */}
            <path d="M10 102 C16 74, 84 74, 90 102 Z" fill="#1C1917" stroke={INK} strokeWidth="2" />
            <path d="M28 73 L50 96 L72 73 L64 68 L50 86 L36 68 Z" fill="#44403C" stroke={INK} strokeWidth="1.6" />
            <path d="M35 76 L50 91 L65 76" fill="none" stroke="#FBBF24" strokeWidth="1.8" />
            {/* Neck */}
            <path d="M42 64 L42 77 L58 77 L58 64 Z" fill={`url(#${g('skinCool')})`} stroke={INK} strokeWidth="1.6" />
            {/* Sharp jawline face */}
            <path
              d="M30 43 C30 60, 41 70, 50 72 C59 70, 70 60, 70 43 L69 32 L31 32 Z"
              fill={`url(#${g('skinCool')})`}
              stroke={INK}
              strokeWidth="2"
            />
            {/* Ears + silver ear stud */}
            <path d="M30 46 C25 45, 25 55, 31 56" fill="#EBC0A5" stroke={INK} strokeWidth="1.5" />
            <path d="M70 46 C75 45, 75 55, 69 56" fill="#EBC0A5" stroke={INK} strokeWidth="1.5" />
            <circle cx="27" cy="54" r="1.4" fill="#FDE047" stroke={INK} strokeWidth="0.6" />
            {/* Narrow sly fox-like eyes */}
            <path d="M33 46 Q40 43.5 46 47.5 Q40 49.5 33 46 Z" fill="#FFFFFF" stroke={INK} strokeWidth="1.5" />
            <path d="M67 46 Q60 43.5 54 47.5 Q60 49.5 67 46 Z" fill="#FFFFFF" stroke={INK} strokeWidth="1.5" />
            <circle cx="40.5" cy="46.5" r="2.1" fill="#92400E" />
            <circle cx="59.5" cy="46.5" r="2.1" fill="#92400E" />
            <circle cx="40.5" cy="46.5" r="0.9" fill={INK} />
            <circle cx="59.5" cy="46.5" r="0.9" fill={INK} />
            <circle cx="41.2" cy="45.8" r="0.7" fill="#FEF9C3" />
            <circle cx="60.2" cy="45.8" r="0.7" fill="#FEF9C3" />
            <path d="M32 41.5 L45 43.5" stroke="#451A03" strokeWidth="1.9" strokeLinecap="round" />
            <path d="M68 41 L55 43.5" stroke="#451A03" strokeWidth="1.9" strokeLinecap="round" />
            {/* Smug smirk */}
            <path d="M50 49 L51.2 55.5 L49 56" fill="none" stroke="#BA8666" strokeWidth="1.1" strokeLinecap="round" />
            <path d="M41 62.5 Q51 66.5 60 60" fill="none" stroke={INK} strokeWidth="1.9" strokeLinecap="round" />
            {/* Razor-sharp golden blond hair with dark roots */}
            <path
              d="M23 47 C21 26, 33 12, 50 11 C67 12, 79 26, 77 47 L73 41 C68 29, 60 32, 56 41 L52 28 L46 43 L40 29 L33 43 L28 36 Z"
              fill={`url(#${g('naoyaHair')})`}
              stroke={INK}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path d="M35 16 Q50 10 65 16" fill="none" stroke="#3B1D0A" strokeWidth="4.5" strokeLinecap="round" opacity="0.65" />
            <path d="M33 27 Q50 21 67 27" fill="none" stroke="#FEF9C3" strokeWidth="2.2" strokeLinecap="round" opacity="0.8" />
          </g>
        )}

        {/* =================== MAKI ZENIN =================== */}
        {id === 'jjk-maki' && (
          <g>
            <rect width="100" height="100" fill={`url(#${g('makiBg')})`} />
            {/* Emerald & crimson cursed-tool blade slash glow */}
            <path d="M10 86 L92 14" stroke="#4ADE80" strokeWidth="4" opacity="0.45" />
            <path d="M14 90 L94 18" stroke="#FB7185" strokeWidth="1.8" opacity="0.8" />
            {/* Flowing high dark ponytail */}
            <path
              d="M57 18 C75 10, 92 24, 88 52 C85 40, 77 32, 70 30 C77 39, 80 54, 77 66 L67 48 L56 26 Z"
              fill="#064E3B"
              stroke={INK}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            {/* Dark uniform collar */}
            <path d="M12 102 C18 76, 82 76, 88 102 Z" fill="#111827" stroke={INK} strokeWidth="2" />
            <path d="M32 73 L50 85 L68 73 L64 66 L36 66 Z" fill="#1F2937" stroke={INK} strokeWidth="1.6" />
            {/* Neck */}
            <path d="M42 64 L42 76 L58 76 L58 64 Z" fill={`url(#${g('skinWarm')})`} stroke={INK} strokeWidth="1.6" />
            {/* Hair tie */}
            <ellipse cx="64" cy="22" rx="4" ry="3" fill="#E11D48" stroke={INK} strokeWidth="1" />
            {/* Sharp determined face */}
            <path
              d="M30 43 C30 60, 41 70, 50 72 C59 70, 70 60, 70 43 L69 32 L31 32 Z"
              fill={`url(#${g('skinWarm')})`}
              stroke={INK}
              strokeWidth="2"
            />
            {/* Battle scar across right cheek/brow */}
            <path d="M56 38 L66 60" stroke="#9F1239" strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
            <path d="M59 42 L61 48 M62 51 L65 55" stroke="#BE123C" strokeWidth="1.2" opacity="0.55" />
            {/* Fierce eyes behind sharp glasses */}
            <path d="M33 46.5 Q39.5 43.5 45.5 47 Q39.5 50.5 33 46.5 Z" fill="#FFFFFF" stroke={INK} strokeWidth="1.3" />
            <path d="M67 46.5 Q60.5 43.5 54.5 47 Q60.5 50.5 67 46.5 Z" fill="#FFFFFF" stroke={INK} strokeWidth="1.3" />
            <circle cx="40" cy="47" r="2.3" fill="#065F46" />
            <circle cx="60" cy="47" r="2.3" fill="#065F46" />
            <circle cx="40" cy="47" r="1.1" fill={INK} />
            <circle cx="60" cy="47" r="1.1" fill={INK} />
            {/* Sharp crimson-tinted rectangular glasses with specular shine */}
            <rect x="30" y="42.5" width="17.5" height="9.5" rx="2.5" fill="rgba(225,29,72,0.12)" stroke="#F43F5E" strokeWidth="1.8" />
            <rect x="52.5" y="42.5" width="17.5" height="9.5" rx="2.5" fill="rgba(225,29,72,0.12)" stroke="#F43F5E" strokeWidth="1.8" />
            <line x1="47.5" y1="46.5" x2="52.5" y2="46.5" stroke="#F43F5E" strokeWidth="1.8" />
            <line x1="33" y1="44" x2="38" y2="50" stroke="#FFFFFF" strokeWidth="1.3" opacity="0.55" />
            <line x1="56" y1="44" x2="61" y2="50" stroke="#FFFFFF" strokeWidth="1.3" opacity="0.55" />
            {/* Determined smirk */}
            <path d="M50 51 L51 56 L49 56.5" fill="none" stroke="#B67C5A" strokeWidth="1.1" strokeLinecap="round" />
            <path d="M42 62.5 Q50 65.5 58 61.5" fill="none" stroke={INK} strokeWidth="1.9" strokeLinecap="round" />
            {/* Dark green-black side-swept bangs */}
            <path
              d="M23 47 C22 23, 36 12, 52 13 C67 13, 76 23, 75 43 L68 38 L61 28 L55 39 L47 26 L38 38 L31 32 L26 48 Z"
              fill="#064E3B"
              stroke={INK}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path d="M34 22 Q50 17 65 23" fill="none" stroke="#6EE7B7" strokeWidth="1.8" strokeLinecap="round" opacity="0.6" />
          </g>
        )}

        {/* =================== NOBARA KUGISAKI =================== */}
        {id === 'jjk-nobara' && (
          <g>
            <rect width="100" height="100" fill={`url(#${g('nobaraBg')})`} />
            {/* Rose-pink & gold cursed nail/petal glow accents */}
            <circle cx="50" cy="48" r="39" fill="none" stroke="#FBCFE8" strokeWidth="1.5" opacity="0.45" />
            <path d="M16 32 L26 46" stroke="#FDE047" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="15" cy="31" r="2.2" fill="#FDE047" stroke={INK} strokeWidth="0.7" />
            <path d="M84 30 L75 45" stroke="#FDE047" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="85" cy="29" r="2.2" fill="#FDE047" stroke={INK} strokeWidth="0.7" />
            {/* Auburn bob hair back framing chin */}
            <path
              d="M20 44 C19 18, 81 18, 80 44 L78 68 C73 72, 66 73, 62 67 L38 67 C34 73, 27 72, 22 68 Z"
              fill={`url(#${g('nobaraHair')})`}
              stroke={INK}
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            {/* Dark jujutsu jacket with gold button */}
            <path d="M12 102 C18 76, 82 76, 88 102 Z" fill="#171726" stroke={INK} strokeWidth="2" />
            <path d="M33 73 L50 86 L67 73 L63 66 L37 66 Z" fill="#272742" stroke={INK} strokeWidth="1.6" />
            <circle cx="50" cy="84" r="2.6" fill="#FBBF24" stroke={INK} strokeWidth="0.9" />
            {/* Neck */}
            <path d="M42 64 L42 75 L58 75 L58 64 Z" fill={`url(#${g('skinCool')})`} stroke={INK} strokeWidth="1.6" />
            {/* Face */}
            <path
              d="M31 44 C31 60, 41 70, 50 71 C59 70, 69 60, 69 44 L68 33 L32 33 Z"
              fill={`url(#${g('skinCool')})`}
              stroke={INK}
              strokeWidth="2"
            />
            {/* Soft blush */}
            <ellipse cx="36" cy="56" rx="4" ry="2.2" fill="#FDA4AF" opacity="0.45" />
            <ellipse cx="64" cy="56" rx="4" ry="2.2" fill="#FDA4AF" opacity="0.45" />
            {/* Bold expressive orange-amber eyes */}
            <ellipse cx="40" cy="48.5" rx="5.3" ry="5" fill="#FFFFFF" stroke={INK} strokeWidth="1.5" />
            <ellipse cx="60" cy="48.5" rx="5.3" ry="5" fill="#FFFFFF" stroke={INK} strokeWidth="1.5" />
            <circle cx="40" cy="48.8" r="3.3" fill="#EA580C" />
            <circle cx="60" cy="48.8" r="3.3" fill="#EA580C" />
            <circle cx="40" cy="48.8" r="1.6" fill={INK} />
            <circle cx="60" cy="48.8" r="1.6" fill={INK} />
            <circle cx="41.4" cy="47.2" r="1.3" fill="#FFFFFF" />
            <circle cx="61.4" cy="47.2" r="1.3" fill="#FFFFFF" />
            {/* Confident curved lashes & brows */}
            <path d="M33.5 42.5 Q40 39.5 45.5 43" stroke={INK} strokeWidth="2" strokeLinecap="round" fill="none" />
            <path d="M66.5 42.5 Q60 39.5 54.5 43" stroke={INK} strokeWidth="2" strokeLinecap="round" fill="none" />
            {/* Nose & fierce confident grin */}
            <path d="M50 52 L51 55.5 L49 56" fill="none" stroke="#C58B6F" strokeWidth="1.1" strokeLinecap="round" />
            <path d="M42 61.5 Q50 67.5 58 60.5" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
            {/* Crisp layered bob bangs */}
            <path
              d="M23 44 C22 21, 36 12, 50 12 C64 12, 78 21, 77 44 L70 38 L66 28 L60 40 L53 27 L46 39 L39 28 L33 41 L27 36 Z"
              fill={`url(#${g('nobaraHair')})`}
              stroke={INK}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path d="M34 23 Q50 18 66 23" fill="none" stroke="#FED7AA" strokeWidth="2.4" strokeLinecap="round" opacity="0.7" />
          </g>
        )}

        {/* =================== KENJAKU =================== */}
        {id === 'jjk-kenjaku' && (
          <g>
            <rect width="100" height="100" fill={`url(#${g('kenjakuBg')})`} />
            {/* Violet cursed energy wisps */}
            <circle cx="50" cy="48" r="40" fill="none" stroke="#E879F9" strokeWidth="1.8" opacity="0.5" strokeDasharray="10 6" />
            <path d="M16 66 Q12 42 24 22" fill="none" stroke="#C084FC" strokeWidth="3" strokeLinecap="round" opacity="0.65" />
            <path d="M84 66 Q88 42 76 22" fill="none" stroke="#A855F7" strokeWidth="3" strokeLinecap="round" opacity="0.65" />
            {/* Long cascading black hair */}
            <path
              d="M20 40 C19 13, 81 13, 80 40 L84 96 L16 96 Z"
              fill="#0F0A1A"
              stroke={INK}
              strokeWidth="2"
            />
            {/* Monk kesa gold-and-violet collar */}
            <path d="M10 102 C16 74, 84 74, 90 102 Z" fill="#2E1065" stroke={INK} strokeWidth="2" />
            <path d="M27 76 L50 97 L73 76 L64 70 L50 86 L36 70 Z" fill="#D97706" stroke={INK} strokeWidth="1.7" />
            <path d="M33 78 L50 92 L67 78" fill="none" stroke="#FEF08A" strokeWidth="1.4" />
            {/* Neck */}
            <path d="M42 64 L42 77 L58 77 L58 64 Z" fill={`url(#${g('skinCool')})`} stroke={INK} strokeWidth="1.6" />
            {/* Serene face */}
            <path
              d="M30 43 C30 60, 41 70, 50 72 C59 70, 70 60, 70 43 L69 31 L31 31 Z"
              fill={`url(#${g('skinCool')})`}
              stroke={INK}
              strokeWidth="2"
            />
            {/* Iconic Horizontal Forehead Stitches */}
            <path d="M31 36.5 Q50 35 69 36.5" fill="none" stroke="#3F1228" strokeWidth="1.8" />
            {[35, 41, 47, 53, 59, 65].map((sx) => (
              <line key={sx} x1={sx} y1="33.5" x2={sx} y2="39.2" stroke="#2D0C1D" strokeWidth="1.4" strokeLinecap="round" />
            ))}
            {/* Half-lidded eerie violet-glinted calm eyes */}
            <path d="M33 48.5 Q40 46 46 48.5 Q40 51.5 33 48.5 Z" fill="#FFFFFF" stroke={INK} strokeWidth="1.5" />
            <path d="M67 48.5 Q60 46 54 48.5 Q60 51.5 67 48.5 Z" fill="#FFFFFF" stroke={INK} strokeWidth="1.5" />
            <circle cx="40" cy="48.8" r="2.1" fill="#6D28D9" />
            <circle cx="60" cy="48.8" r="2.1" fill="#6D28D9" />
            <circle cx="40" cy="48.8" r="1" fill={INK} />
            <circle cx="60" cy="48.8" r="1" fill={INK} />
            <path d="M33 44 Q40 42.5 45 44.5" stroke={INK} strokeWidth="1.7" fill="none" strokeLinecap="round" />
            <path d="M67 44 Q60 42.5 55 44.5" stroke={INK} strokeWidth="1.7" fill="none" strokeLinecap="round" />
            {/* Enigmatic gentle smile */}
            <path d="M50 51 L51 55.5 L49 56" fill="none" stroke="#BF8B70" strokeWidth="1.1" strokeLinecap="round" />
            <path d="M42 62.5 Q50 66.5 58 62.5" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
            {/* Sleek parted top hair & stray signature front lock */}
            <path
              d="M23 44 C22 18, 36 10, 50 11 C64 10, 78 18, 77 44 L70 36 C65 25, 56 22, 50 24 C44 22, 35 25, 30 36 Z"
              fill="#1E1430"
              stroke={INK}
              strokeWidth="1.8"
            />
            <path d="M49 23 C45 31, 47 38, 43 43" fill="none" stroke="#0F0A1A" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M34 21 Q50 15 66 21" fill="none" stroke="#C084FC" strokeWidth="1.6" strokeLinecap="round" opacity="0.6" />
          </g>
        )}
      </g>

      {/* Crisp luminous outer ink ring */}
      <circle cx="50" cy="50" r="48.5" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="2.2" />
    </svg>
  );
};
