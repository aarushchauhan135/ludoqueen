import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { HelpCircle, Music, Play, RotateCcw, ShieldCheck, Sparkles, Upload, Volume2, VolumeX, X } from 'lucide-react';
import type { AudioSettings } from '@shared/types';
import { soundEngine } from '@/audio/soundEngine';
import { ModSettingsSection } from '@mod';
import { GlossyButton } from '@/components/ui/GlossyButton';

interface SettingsModalProps {
  settings: AudioSettings;
  onChange: (next: AudioSettings) => void;
  onOpenHelp?: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onChange,
  onOpenHelp,
  onClose,
}) => {
  const [cutError, setCutError] = useState<string | null>(null);
  const [loadingCut, setLoadingCut] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleCutUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCutError(null);
    setLoadingCut(true);
    try {
      const payload = await soundEngine.validateAndEncodeCustomCutSound(file);
      onChange({ ...settings, customCutSound: payload });
      await soundEngine.previewLocalCutSound(payload);
    } catch (err) {
      setCutError(err instanceof Error ? err.message : 'Invalid audio file');
    } finally {
      setLoadingCut(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleResetCut = () => {
    setCutError(null);
    onChange({ ...settings, customCutSound: null });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <motion.div
        initial={{ scale: 0.92, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="w-full max-w-md royal-panel rounded-3xl p-5 max-h-[90vh] overflow-y-auto space-y-5"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display font-bold text-xl text-amber-200">Audio & Game Settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Background Music */}
        <div className="p-3.5 rounded-2xl bg-black/25 border border-white/10 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Music className="w-5 h-5 text-amber-300" />
              <div>
                <div className="text-sm font-bold">Background Music</div>
                <div className="text-[11px] text-indigo-200/75">Royal casual loop</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onChange({ ...settings, bgmEnabled: !settings.bgmEnabled })}
              className={`px-3.5 py-1.5 rounded-full font-bold text-xs border transition ${
                settings.bgmEnabled
                  ? 'bg-emerald-500 border-emerald-200 text-white'
                  : 'bg-slate-800 border-white/20 text-slate-300'
              }`}
            >
              {settings.bgmEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
          <div className="flex items-center gap-3">
            {settings.bgmEnabled ? (
              <Volume2 className="w-4 h-4 text-amber-300 shrink-0" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-400 shrink-0" />
            )}
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.bgmVolume}
              onChange={(e) => onChange({ ...settings, bgmVolume: Number(e.target.value) })}
              className="w-full accent-amber-400 cursor-pointer"
            />
            <span className="text-xs font-bold w-9 text-right text-amber-200">
              {Math.round(settings.bgmVolume * 100)}%
            </span>
          </div>
        </div>

        {/* Sound Effects Volume */}
        <div className="p-3.5 rounded-2xl bg-black/25 border border-white/10 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold">Sound Effects (Dice, Hop Pop, Cut)</span>
            <span className="text-xs font-bold text-amber-200">
              {Math.round(settings.sfxVolume * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.sfxVolume}
            onChange={(e) => onChange({ ...settings, sfxVolume: Number(e.target.value) })}
            className="w-full accent-amber-400 cursor-pointer"
          />
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => soundEngine.playDiceRoll()}
              className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold"
            >
              Test Dice
            </button>
            <button
              type="button"
              onClick={() => soundEngine.playTokenPop(2)}
              className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold"
            >
              Test Hop Pop
            </button>
          </div>
        </div>

        {/* Domain Intro Animations Toggle */}
        <div className="p-3.5 rounded-2xl bg-gradient-to-br from-fuchsia-950/50 to-indigo-950/70 border border-fuchsia-400/35 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-fuchsia-300 shrink-0" />
            <div>
              <div className="text-sm font-bold text-white">Domain Intro Animations</div>
              <div className="text-[11px] text-indigo-200/80">
                Hand-drawn anime intros on JJK board themes (6.5s)
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              onChange({
                ...settings,
                domainIntrosEnabled: !(settings.domainIntrosEnabled ?? true),
              })
            }
            className={`px-3.5 py-1.5 rounded-full font-bold text-xs border transition shrink-0 ${
              (settings.domainIntrosEnabled ?? true)
                ? 'bg-emerald-500 border-emerald-200 text-white'
                : 'bg-slate-800 border-white/20 text-slate-300'
            }`}
          >
            {(settings.domainIntrosEnabled ?? true) ? 'ON' : 'OFF'}
          </button>
        </div>

        {/* Custom Cut / Capture Sound ("Ae Ae Ae Kata") */}
        <div className="p-3.5 rounded-2xl bg-gradient-to-br from-rose-950/60 to-indigo-950/80 border border-amber-400/35 space-y-3">
          <div>
            <div className="text-sm font-bold text-amber-200">
              Token Cut Sound (&quot;Ae Ae Ae Kata&quot;)
            </div>
            <p className="text-[11px] text-indigo-100/80 mt-0.5 leading-relaxed">
              Plays for <strong>everyone in the online room</strong> whenever you cut an opponent&apos;s token!
            </p>
          </div>

          <div className="px-3 py-2 rounded-xl bg-black/35 border border-white/10 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-white truncate">
              {settings.customCutSound ? `Custom: ${settings.customCutSound.name}` : 'Default: Ae Ae Ae Kata (default-cut.mp3)'}
            </span>
            <button
              type="button"
              onClick={() => void soundEngine.previewLocalCutSound(settings.customCutSound)}
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-400 text-indigo-950 text-xs font-extrabold hover:bg-amber-300"
            >
              <Play className="w-3 h-3 fill-current" /> Preview
            </button>
          </div>

          {cutError && (
            <div className="px-3 py-2 rounded-xl bg-rose-500/20 border border-rose-400/60 text-xs text-rose-200">
              {cutError}
            </div>
          )}

          <input
            ref={fileRef}
            type="file"
            accept=".mp3,.wav,.ogg,audio/*"
            className="hidden"
            onChange={handleCutUpload}
          />
          <div className="flex gap-2">
            <GlossyButton
              variant="purple"
              size="sm"
              className="flex-1"
              disabled={loadingCut}
              onClick={() => fileRef.current?.click()}
            >
              <Upload className="w-3.5 h-3.5" />
              {loadingCut ? 'Validating...' : 'Upload Custom (.mp3/.wav/.ogg)'}
            </GlossyButton>
            <GlossyButton
              variant="dark"
              size="sm"
              onClick={handleResetCut}
              disabled={!settings.customCutSound}
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </GlossyButton>
          </div>
          <p className="text-[10px] text-indigo-200/70">Max ~6 seconds & 1.8 MB</p>
        </div>

        {/* Help & All 8 Game Modes Guide */}
        <div className="p-3 rounded-2xl bg-black/25 border border-white/10 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-bold text-amber-300 text-xs">
              <ShieldCheck className="w-4 h-4" /> Rules &amp; Game Modes Guide
            </div>
            {onOpenHelp && (
              <button
                type="button"
                onClick={onOpenHelp}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-400 text-indigo-950 text-[11px] font-extrabold hover:bg-amber-300 transition"
              >
                <HelpCircle className="w-3.5 h-3.5" /> Open Help (?)
              </button>
            )}
          </div>
          <div className="text-[11px] text-indigo-100/85 space-y-0.5">
            <p>• Classic, Reverse Cursed (-6..+6), 2v2 Tag-Team &amp; Culling Mode playable now.</p>
            <p>• Tap Help to inspect all 8 modes, voice chat, emojis &amp; custom cut audio.</p>
          </div>
        </div>

        {ModSettingsSection && <ModSettingsSection />}

        <GlossyButton variant="gold" size="lg" className="w-full" onClick={onClose}>
          Done
        </GlossyButton>
      </motion.div>
    </div>
  );
};
