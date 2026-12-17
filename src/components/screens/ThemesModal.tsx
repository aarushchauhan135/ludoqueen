import React from 'react';
import { motion } from 'framer-motion';
import { Check, Palette, X } from 'lucide-react';
import { BOARD_THEMES } from '@shared/constants';
import type { BoardThemeId, PlayerProfile } from '@shared/types';
import { ColorShapePicker } from '@/components/ui/ColorShapePicker';
import { GlossyButton } from '@/components/ui/GlossyButton';

interface ThemesModalProps {
  profile: PlayerProfile;
  onUpdateProfile: (next: PlayerProfile) => void;
  onClose: () => void;
}

export const ThemesModal: React.FC<ThemesModalProps> = ({
  profile,
  onUpdateProfile,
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

        {/* 5 Board Themes */}
        <div>
          <span className="block text-xs font-bold uppercase tracking-wider text-amber-300 mb-2">
            5 Board Themes
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {BOARD_THEMES.map((t) => {
              const active = profile.preferredTheme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => selectTheme(t.id)}
                  className={`relative text-left rounded-2xl p-3 border transition-all ${
                    active
                      ? 'border-amber-300 bg-amber-400/20 ring-2 ring-amber-300/70'
                      : 'border-white/15 bg-black/25 hover:bg-white/10'
                  }`}
                >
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
                        <div className="rounded-sm bg-rose-500" />
                        <div className="rounded-sm bg-emerald-500" />
                        <div className="rounded-sm bg-blue-500" />
                        <div className="rounded-sm bg-amber-400" />
                      </div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-display font-bold text-sm text-white truncate">
                        {t.name}
                      </div>
                      <div className="text-[11px] text-indigo-200/75 leading-tight mt-0.5">
                        {t.tagline}
                      </div>
                    </div>
                  </div>
                  {active && (
                    <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-amber-400 text-indigo-950 flex items-center justify-center">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  )}
                </button>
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
