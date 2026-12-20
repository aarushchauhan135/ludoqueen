import React from 'react';
import { motion } from 'framer-motion';
import { Edit3, Globe, Palette, Settings, Smartphone, Sparkles, Users } from 'lucide-react';
import { BOARD_THEME_MAP, TOKEN_COLOR_MAP } from '@shared/constants';
import type { PlayerProfile } from '@shared/types';
import { AvatarGraphic } from '@/utils/avatars';
import { CrownLogo } from '@/components/ui/CrownLogo';
import { GlossyButton } from '@/components/ui/GlossyButton';
import { Token3D } from '@/components/ui/Token3D';

interface MainMenuProps {
  profile: PlayerProfile;
  serverOnline: boolean;
  onOpenProfile: () => void;
  onOpenOnline: () => void;
  onOpenOffline: () => void;
  onOpenThemes: () => void;
  onOpenSettings: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  profile,
  serverOnline,
  onOpenProfile,
  onOpenOnline,
  onOpenOffline,
  onOpenThemes,
  onOpenSettings,
}) => {
  const theme = BOARD_THEME_MAP[profile.preferredTheme];
  const colorCfg = TOKEN_COLOR_MAP[profile.preferredColor] || TOKEN_COLOR_MAP.red;

  return (
    <div className="relative min-h-full w-full flex flex-col items-center justify-between px-4 py-4 pt-safe pb-safe overflow-hidden">
      {/* Ambient Royal Sparkle Orbs */}
      <div className="pointer-events-none absolute -top-28 -left-24 w-80 h-80 rounded-full bg-fuchsia-600/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-amber-500/15 blur-3xl" />

      {/* Top Profile & Server Status Bar */}
      <div className="relative z-10 w-full max-w-2xl flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onOpenProfile}
          className="group flex items-center gap-3 px-3 py-2 rounded-2xl royal-panel hover:border-amber-300/70 transition text-left"
        >
          <div className="w-11 h-11 rounded-full border-2 border-amber-300 overflow-hidden shrink-0 shadow">
            <AvatarGraphic avatar={profile.avatar} username={profile.username} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-display font-bold text-base text-amber-100 truncate max-w-[130px] sm:max-w-[180px]">
                {profile.username}
              </span>
              <Edit3 className="w-3.5 h-3.5 text-amber-300 opacity-75 group-hover:opacity-100" />
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-indigo-200/80">
              <span
                className={`inline-block w-2.5 h-2.5 rounded-full ${
                  colorCfg.isRainbow ? 'rainbow-bg-flow' : ''
                }`}
                style={{ backgroundColor: colorCfg.isRainbow ? undefined : colorCfg.primary }}
              />
              <span>{theme.name}</span>
            </div>
          </div>
        </button>

        <div className="flex items-center gap-2">
          <div
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold border flex items-center gap-1.5 ${
              serverOnline
                ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                : 'bg-amber-500/15 border-amber-400/50 text-amber-200'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                serverOnline ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
              }`}
            />
            {serverOnline ? 'Online Ready' : 'Offline Ready'}
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            title="Settings"
            className="w-10 h-10 rounded-2xl royal-panel flex items-center justify-center text-amber-200 hover:text-white hover:scale-105 transition"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Hero Crown Logo + Floating 3D Token Preview */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 flex flex-col items-center my-4 sm:my-6"
      >
        <CrownLogo />
        <div className="mt-4 flex items-center gap-3 px-4 py-2 rounded-2xl bg-black/30 border border-amber-400/25 shadow-inner">
          <Token3D color={profile.preferredColor} shape="pawn" size={36} />
          <Token3D color="arctic-mint" shape="gem" size={36} />
          <Token3D color="rainbow" shape="crown" size={38} />
          <Token3D color="periwinkle-lavender" shape="star" size={36} />
          <Token3D color="yellow" shape="shield" size={36} />
        </div>
      </motion.div>

      {/* Main Play Cards */}
      <div className="relative z-10 w-full max-w-xl grid grid-cols-1 sm:grid-cols-2 gap-3.5 my-auto">
        <motion.div
          whileHover={{ y: -2 }}
          className="royal-panel rounded-3xl p-4 flex flex-col justify-between gap-3 border-2 border-amber-400/45"
        >
          <div className="flex items-start justify-between">
            <div>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-200 text-[10px] font-extrabold uppercase tracking-wider">
                <Sparkles className="w-3 h-3" /> Voice &amp; Live Rooms
              </span>
              <h2 className="font-display font-bold text-xl text-white mt-1.5">
                Online Multiplayer
              </h2>
              <p className="text-xs text-indigo-200/80 mt-0.5">
                Create or join locked/open rooms with WebRTC voice, chat &amp; custom cut audio!
              </p>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center shadow-lg shrink-0">
              <Globe className="w-6 h-6 text-white" />
            </div>
          </div>
          <GlossyButton variant="emerald" size="lg" className="w-full" onClick={onOpenOnline}>
            Play Online (2-4)
          </GlossyButton>
        </motion.div>

        <motion.div
          whileHover={{ y: -2 }}
          className="royal-panel rounded-3xl p-4 flex flex-col justify-between gap-3 border-2 border-amber-400/45"
        >
          <div className="flex items-start justify-between">
            <div>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-400/20 text-sky-200 text-[10px] font-extrabold uppercase tracking-wider">
                <Smartphone className="w-3 h-3" /> Pass &amp; Play / AI
              </span>
              <h2 className="font-display font-bold text-xl text-white mt-1.5">
                Pass &amp; Play / Bots
              </h2>
              <p className="text-xs text-indigo-200/80 mt-0.5">
                Play 1–4 humans on one device or challenge smart Ludo Queen bots offline.
              </p>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-sky-400 to-blue-600 flex items-center justify-center shadow-lg shrink-0">
              <Users className="w-6 h-6 text-white" />
            </div>
          </div>
          <GlossyButton variant="gold" size="lg" className="w-full" onClick={onOpenOffline}>
            Pass &amp; Play / Bots
          </GlossyButton>
        </motion.div>

        <GlossyButton variant="purple" size="lg" onClick={onOpenThemes}>
          <Palette className="w-5 h-5" /> Themes &amp; Tokens
        </GlossyButton>
        <GlossyButton variant="dark" size="lg" onClick={onOpenSettings}>
          <Settings className="w-5 h-5" /> Audio &amp; Cut Sound
        </GlossyButton>
      </div>

      {/* Footer tip for iOS / Android PWA install */}
      <div className="relative z-10 mt-4 text-center text-[11px] text-indigo-200/65">
        Installable PWA for iPhone (Share → Add to Home Screen), Android &amp; Desktop
      </div>
    </div>
  );
};
