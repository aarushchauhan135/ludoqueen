import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Camera, Check, Upload, X } from 'lucide-react';
import { DEFAULT_AVATARS, JJK_AVATARS } from '@shared/constants';
import type { PlayerProfile } from '@shared/types';
import { AvatarGraphic } from '@/utils/avatars';
import { compressAvatarImage } from '@/utils/storage';
import { GlossyButton } from '@/components/ui/GlossyButton';

interface ProfileModalProps {
  profile: PlayerProfile;
  onSave: (next: PlayerProfile) => void;
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({ profile, onSave, onClose }) => {
  const [username, setUsername] = useState(profile.username);
  const [avatar, setAvatar] = useState(profile.avatar);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const compressed = await compressAvatarImage(file);
      setAvatar(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load avatar');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = username.trim().replace(/\s+/g, ' ').slice(0, 20) || 'RoyalPlayer';
    onSave({ ...profile, username: cleaned, avatar });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <motion.form
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        onSubmit={handleSave}
        className="w-full max-w-md royal-panel rounded-3xl p-5 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display font-bold text-xl text-amber-200">Royal Profile</h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Preview + Upload */}
        <div className="flex items-center gap-4 mb-4 p-3 rounded-2xl bg-black/25 border border-white/10">
          <div className="relative w-16 h-16 rounded-full border-2 border-amber-300 overflow-hidden shrink-0 shadow-lg">
            <AvatarGraphic avatar={avatar} username={username} />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="absolute inset-0 bg-black/40 opacity-0 hover:opacity-100 flex items-center justify-center transition-opacity"
              title="Upload photo"
            >
              <Camera className="w-5 h-5 text-white" />
            </button>
          </div>
          <div className="flex-1 min-w-0">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleUpload}
            />
            <GlossyButton
              variant="sapphire"
              size="sm"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
            >
              <Upload className="w-3.5 h-3.5" />
              {uploading ? 'Processing...' : 'Upload Photo'}
            </GlossyButton>
            <p className="mt-1 text-[11px] text-indigo-200/80">
              Auto-cropped & synced to online rooms
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-3 px-3 py-2 rounded-xl bg-rose-500/20 border border-rose-400/50 text-xs text-rose-200">
            {error}
          </div>
        )}

        {/* Username */}
        <label className="block mb-4">
          <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
            Username
          </span>
          <input
            type="text"
            value={username}
            maxLength={20}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Enter your name"
            className="mt-1.5 w-full rounded-xl bg-black/35 border border-amber-400/35 px-3.5 py-2.5 text-sm font-semibold text-white focus:outline-none focus:border-amber-300"
          />
        </label>

        {/* JJK Collection — 9 Hand-Drawn Anime Portrait SVGs */}
        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-fuchsia-300">
              JJK Collection (9 Anime Portraits)
            </span>
            <span className="px-2 py-0.5 rounded-full bg-fuchsia-500/25 border border-fuchsia-400/50 text-[9px] font-black uppercase tracking-wider text-fuchsia-100">
              New
            </span>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
            {JJK_AVATARS.map((item) => {
              const active = avatar === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setAvatar(item.id)}
                  className={`relative flex flex-col items-center p-1.5 rounded-2xl border transition-all ${
                    active
                      ? 'border-cyan-300 bg-cyan-400/20 ring-2 ring-cyan-300/75 shadow-[0_0_16px_rgba(34,211,238,0.45)]'
                      : 'border-fuchsia-400/25 bg-black/30 hover:bg-white/10'
                  }`}
                >
                  <div className="w-12 h-12 rounded-full overflow-hidden shadow-md">
                    <AvatarGraphic avatar={item.id} username={item.name} />
                  </div>
                  <span className="mt-1 text-[10px] font-bold text-white truncate max-w-full">
                    {item.name}
                  </span>
                  {active && (
                    <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-cyan-300 text-indigo-950 flex items-center justify-center">
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* 12 Default Illustrated Avatars */}
        <div className="mb-5">
          <span className="block text-xs font-bold uppercase tracking-wider text-amber-300 mb-2">
            Royal Avatars (12 Included)
          </span>
          <div className="grid grid-cols-4 gap-2.5">
            {DEFAULT_AVATARS.map((item) => {
              const active = avatar === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setAvatar(item.id)}
                  className={`relative flex flex-col items-center p-1.5 rounded-2xl border transition-all ${
                    active
                      ? 'border-amber-300 bg-amber-400/20 ring-2 ring-amber-300/70'
                      : 'border-white/10 bg-white/5 hover:bg-white/15'
                  }`}
                >
                  <div className="w-12 h-12 rounded-full overflow-hidden">
                    <AvatarGraphic avatar={item.id} username={item.name} />
                  </div>
                  <span className="mt-1 text-[10px] font-semibold text-indigo-100 truncate max-w-full">
                    {item.name.split(' ')[0]}
                  </span>
                  {active && (
                    <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-amber-400 text-indigo-950 flex items-center justify-center">
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <GlossyButton type="submit" variant="gold" size="lg" className="w-full">
          Save Profile
        </GlossyButton>
      </motion.form>
    </div>
  );
};
