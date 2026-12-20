import React from 'react';
import { motion } from 'framer-motion';
import { Check, Palette, Play, X } from 'lucide-react';
import { BOARD_THEMES, isDomainIntroTheme, type DomainIntroThemeId } from '@shared/constants';
import type { BoardThemeId, PlayerProfile } from '@shared/types';
import { ColorShapePicker } from '@/components/ui/ColorShapePicker';
import { GlossyButton } from '@/components/ui/GlossyButton';
import { unlockDomainAudio } from '@/utils/domainIntroAudio';

interface ThemesModalProps {
  profile: PlayerProfile;
  onUpdateProfile: (next: PlayerProfile) => void;
  onPreviewIntro: (theme: DomainIntroThemeId) => void;
  onClose: () => void;
}

export const ThemesModal: React.FC<ThemesModalProps> = ({
  profile,
  onUpdateProfile,
  onPreviewIntro,
  onClose,
}) => {
  const selectTheme = (theme: BoardThemeId) => {
    onUpdateProfile({ ...profile, preferredTheme: theme });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <motion.div
        initial={{ scale: 0.92, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="w-full max-w-2xl royal-panel rounded-3xl p-5 max-h-[90vh] overflow-y-auto space-y-5"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Palette className="w-5 h-5 text-amber-300" />
            <h2 className="font-display font-bold text-xl text-amber-200">
              Themes &amp; Royal Customization
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 8 Board Themes (5 Royal + 3 JJK) */}
        <div>
          <span className="block text-xs font-bold uppercase tracking-wider text-amber-300 mb-2">
            {BOARD_THEMES.length} Board Themes (Includes 3 JJK Themes)
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {BOARD_THEMES.map((t) => {
              const active = profile.preferredTheme === t.id;
              const isJjk = t.category === 'jjk';
              const hasIntro = isDomainIntroTheme(t.id);
              return (
                <div
                  key={t.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => selectTheme(t.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      selectTheme(t.id);
                    }
                  }}
                  className={`relative text-left rounded-2xl p-3 border transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                    active
                      ? 'border-amber-300 bg-amber-400/20 ring-2 ring-amber-300/70'
                      : isJjk
                        ? 'border-fuchsia-400/40 bg-black/35 hover:bg-white/10'
                        : 'border-white/15 bg-black/25 hover:bg-white/10'
                  }`}
                >
                  {isJjk && !active && (
                    <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-full bg-fuchsia-500/30 border border-fuchsia-300/60 text-[8px] font-black uppercase tracking-wider text-fuchsia-100">
                      JJK
                    </span>
                  )}
                  <div className="flex items-center gap-3">
                    {/* Mini Theme Swatch Board */}
                    <div
                      className="w-11 h-11 rounded-xl p-1 shrink-0 shadow-md"
                      style={{ background: t.boardFrame }}
                    >
                      <div
                        className="w-full h-full rounded-lg grid grid-cols-2 grid-rows-2 gap-0.5 p-0.5"
                        style={{ backgroundColor: t.boardSurface }}
                      >
                        <div
                          className="rounded-sm"
                          style={{
                            backgroundColor:
                              t.ambientStyle === 'shibuya'
                                ? '#FF2BD6'
                                : t.ambientStyle === 'void'
                                  ? '#00E5FF'
                                  : t.ambientStyle === 'shrine'
                                    ? '#E11D48'
                                    : '#F43F5E',
                          }}
                        />
                        <div
                          className="rounded-sm"
                          style={{
                            backgroundColor:
                              t.ambientStyle === 'shibuya'
                                ? '#00F5FF'
                                : t.ambientStyle === 'void'
                                  ? '#3B82F6'
                                  : t.ambientStyle === 'shrine'
                                    ? '#F59E0B'
                                    : '#10B981',
                          }}
                        />
                        <div
                          className="rounded-sm"
                          style={{
                            backgroundColor:
                              t.ambientStyle === 'shibuya'
                                ? '#7C3AED'
                                : t.ambientStyle === 'void'
                                  ? '#E0F2FE'
                                  : t.ambientStyle === 'shrine'
                                    ? '#991B1B'
                                    : '#3B82F6',
                          }}
                        />
                        <div
                          className="rounded-sm"
                          style={{
                            backgroundColor:
                              t.ambientStyle === 'shibuya'
                                ? '#A855F7'
                                : t.ambientStyle === 'void'
                                  ? '#0284C7'
                                  : t.ambientStyle === 'shrine'
                                    ? '#FB7185'
                                    : '#FBBF24',
                          }}
                        />
                      </div>
                    </div>
                    <div className="min-w-0 flex-1 pr-5">
                      <div className="font-display font-bold text-sm text-white truncate">
                        {t.name}
                      </div>
                      <div className="text-[11px] text-indigo-200/75 leading-tight mt-0.5">
                        {t.tagline}
                      </div>
                    </div>
                  </div>
                  {hasIntro && isDomainIntroTheme(t.id) && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void unlockDomainAudio();
                        onPreviewIntro(t.id as DomainIntroThemeId);
                      }}
                      className={`w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-black tracking-wide border transition active:scale-[0.98] ${
                        t.id === 'malevolent-shrine'
                          ? 'bg-gradient-to-r from-rose-600/80 to-red-700/80 border-amber-300/60 text-amber-100 hover:from-rose-500 hover:to-red-600'
                          : t.id === 'infinite-void'
                            ? 'bg-gradient-to-r from-sky-500/80 to-indigo-600/80 border-cyan-200/70 text-white hover:from-sky-400 hover:to-indigo-500'
                            : 'bg-gradient-to-r from-fuchsia-600/80 to-purple-700/80 border-cyan-300/65 text-white hover:from-fuchsia-500 hover:to-purple-600'
                      }`}
                    >
                      <Play className="w-3 h-3 fill-current" />
                      Preview Intro
                    </button>
                  )}
                  {active && (
                    <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-amber-400 text-indigo-950 flex items-center justify-center">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Default Preferred Token Color & Shape */}
        <div className="p-3.5 rounded-2xl bg-black/25 border border-white/10">
          <ColorShapePicker
            selectedColor={profile.preferredColor}
            selectedShape={profile.preferredShape}
            takenColors={{}}
            onSelectColor={(preferredColor) => onUpdateProfile({ ...profile, preferredColor })}
            onSelectShape={(preferredShape) => onUpdateProfile({ ...profile, preferredShape })}
          />
        </div>

        <GlossyButton variant="gold" size="lg" className="w-full" onClick={onClose}>
          Apply Preferences
        </GlossyButton>
      </motion.div>
    </div>
  );
};
