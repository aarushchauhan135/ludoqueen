import React, { useState } from 'react';
import { CheckCircle2, Crown, Eye, EyeOff, Lock, Pin } from 'lucide-react';
import {
  setModEnabled,
  setModKeyValue,
  setModPin,
  useModState,
  verifyModKey,
} from '@/mod/modStore';

const ModSettingsSection: React.FC = () => {
  const mod = useModState();
  const [showKey, setShowKey] = useState(false);

  const handleKeySubmit = () => {
    verifyModKey(mod.modKey);
  };

  return (
    <div className="p-3.5 rounded-2xl bg-gradient-to-br from-amber-950/45 to-slate-950/80 border border-amber-400/35 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Crown className="w-4 h-4 text-amber-300 shrink-0" />
          <div className="min-w-0">
            <div className="text-sm font-bold text-amber-200 truncate">Loaded Dice (Mod)</div>
            <div className="text-[11px] text-indigo-200/75">
              Online requires server key · Offline works without key
            </div>
          </div>
        </div>
        <span
          className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${
            mod.armed
              ? 'bg-emerald-500/20 border-emerald-300/70 text-emerald-200'
              : 'bg-slate-800/80 border-white/20 text-slate-300'
          }`}
        >
          {mod.armed ? (
            <>
              <CheckCircle2 className="w-3 h-3" /> Armed
            </>
          ) : (
            <>
              <Lock className="w-3 h-3" /> Locked
            </>
          )}
        </span>
      </div>

      {/* Password field for Mod Key */}
      <div className="flex items-center gap-1.5">
        <div className="relative flex-1 min-w-0">
          <input
            type={showKey ? 'text' : 'password'}
            value={mod.modKey}
            onChange={(e) => setModKeyValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleKeySubmit();
            }}
            placeholder="Enter Mod Key"
            autoComplete="off"
            spellCheck={false}
            className="w-full pl-3 pr-8 py-1.5 rounded-xl bg-black/45 border border-white/15 focus:border-amber-300/70 focus:outline-none text-xs text-white placeholder:text-slate-400"
          />
          <button
            type="button"
            onClick={() => setShowKey((s) => !s)}
            aria-label={showKey ? 'Hide mod key' : 'Show mod key'}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
          >
            {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          </button>
        </div>
        <button
          type="button"
          onClick={handleKeySubmit}
          disabled={mod.verifying || !mod.modKey}
          className="shrink-0 px-3 py-1.5 rounded-xl bg-amber-400/90 hover:bg-amber-300 disabled:opacity-45 text-indigo-950 text-xs font-extrabold transition"
        >
          {mod.verifying ? '...' : 'Unlock'}
        </button>
      </div>

      {/* Master ON / OFF toggle */}
      <div className="flex items-center justify-between gap-3 pt-0.5">
        <div>
          <div className="text-xs font-bold text-white">Master Control</div>
          <div className="text-[10px] text-indigo-200/70">
            Shows dice strip on your turn · OFF clears queued roll
          </div>
        </div>
        <button
          type="button"
          onClick={() => setModEnabled(!mod.enabled)}
          className={`px-3.5 py-1.5 rounded-full font-bold text-xs border transition shrink-0 ${
            mod.enabled
              ? 'bg-emerald-500 border-emerald-200 text-white'
              : 'bg-slate-800 border-white/20 text-slate-300'
          }`}
        >
          {mod.enabled ? 'ON' : 'OFF'}
        </button>
      </div>

      {/* Optional Keep Number Pinned toggle */}
      <div className="flex items-center justify-between gap-3 pt-1 border-t border-white/10">
        <div className="flex items-center gap-1.5 min-w-0">
          <Pin className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-bold text-white">Keep Number Pinned</div>
            <div className="text-[10px] text-indigo-200/70">
              OFF = one-shot (clears after each roll)
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setModPin(!mod.pin)}
          className={`px-3 py-1 rounded-full font-bold text-[11px] border transition shrink-0 ${
            mod.pin
              ? 'bg-amber-400 border-amber-100 text-indigo-950'
              : 'bg-slate-800 border-white/20 text-slate-300'
          }`}
        >
          {mod.pin ? 'ON' : 'OFF'}
        </button>
      </div>
    </div>
  );
};

export default ModSettingsSection;
