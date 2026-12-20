import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  BookOpen,
  Bot,
  CheckCircle2,
  Clock,
  Globe,
  HelpCircle,
  Lock,
  Mic,
  Smile,
  Sparkles,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import { CULLING_LAWS, CULLING_TASKS, EMOJI_REACTIONS, GAME_MODES } from '@shared/constants';
import type { GameModeId } from '@shared/types';
import { GlossyButton } from '@/components/ui/GlossyButton';
import { ModeIcon } from '@/components/ui/ModeBadge';

type HelpTabId = 'basics' | GameModeId;

interface HelpModalProps {
  initialTab?: HelpTabId;
  onClose: () => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({ initialTab = 'basics', onClose }) => {
  const [activeTab, setActiveTab] = useState<HelpTabId>(initialTab);
  const selectedMode = activeTab === 'basics' ? null : GAME_MODES.find((m) => m.id === activeTab);

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm">
      <motion.div
        initial={{ scale: 0.92, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="w-full max-w-2xl royal-panel rounded-3xl p-4 sm:p-5 max-h-[90vh] flex flex-col gap-3.5 overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-amber-300 to-amber-500 text-indigo-950 flex items-center justify-center shadow">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-bold text-lg sm:text-xl text-amber-200 leading-tight">
                Help &amp; Game Modes Guide
              </h2>
              <p className="text-[11px] text-indigo-200/75">
                Basics, controls &amp; complete rules for all 8 Ludo Queen modes
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0"
            aria-label="Close help"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Tabs Strip: Basics + All 8 Modes */}
        <div className="flex gap-1.5 overflow-x-auto pb-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('basics')}
            className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition ${
              activeTab === 'basics'
                ? 'bg-amber-400 text-indigo-950 border-amber-100 shadow'
                : 'bg-black/30 border-white/15 text-indigo-100 hover:bg-white/10'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Basics &amp; Controls
          </button>
          {GAME_MODES.map((m) => {
            const active = activeTab === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setActiveTab(m.id)}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition ${
                  active
                    ? 'bg-amber-400 text-indigo-950 border-amber-100 shadow'
                    : 'bg-black/30 border-white/15 text-indigo-100 hover:bg-white/10'
                }`}
              >
                <ModeIcon icon={m.icon} className="w-3.5 h-3.5" />
                <span>{m.shortName}</span>
                {m.availability === 'online-only' && (
                  <span className="px-1 rounded bg-sky-500/30 text-[9px] font-black uppercase text-sky-200">
                    Online
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Scrollable Tab Body */}
        <div className="flex-1 overflow-y-auto pr-1 space-y-3">
          {activeTab === 'basics' && (
            <div className="space-y-3">
              <div className="p-3.5 rounded-2xl bg-black/30 border border-white/10 space-y-2">
                <div className="flex items-center gap-2 font-display font-bold text-sm text-amber-200">
                  <Mic className="w-4 h-4 text-emerald-300" /> Voice Chat (Online Rooms)
                </div>
                <p className="text-xs text-indigo-100/85 leading-relaxed">
                  Online lobbies and matches support live WebRTC voice chat with an automatic
                  Socket.io audio relay fallback if strict mobile/NAT firewalls block peer links.
                  Tap the <strong>Mic</strong> button to mute/unmute, and the <strong>Speaker</strong>{' '}
                  button to deafen incoming voices. Avatars glow emerald while speaking!
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-black/30 border border-white/10 space-y-2">
                <div className="flex items-center gap-2 font-display font-bold text-sm text-amber-200">
                  <Smile className="w-4 h-4 text-yellow-300" /> 5 Animated Emoji Reactions
                </div>
                <div className="flex flex-wrap gap-2">
                  {EMOJI_REACTIONS.map((e) => (
                    <span
                      key={e.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/10 border border-white/15 text-xs font-semibold"
                    >
                      <span className="text-base">{e.char}</span>
                      <span>{e.label}</span>
                    </span>
                  ))}
                </div>
                <p className="text-[11px] text-indigo-200/80">
                  Tap any emoji during play to float it above your avatar across every player&apos;s
                  screen.
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-black/30 border border-white/10 space-y-2">
                <div className="flex items-center gap-2 font-display font-bold text-sm text-amber-200">
                  <Volume2 className="w-4 h-4 text-rose-300" /> Custom Cut Sound (&quot;Ae Ae Ae Kata&quot;)
                </div>
                <p className="text-xs text-indigo-100/85 leading-relaxed">
                  Open <strong>Settings → Token Cut Sound</strong> to upload your own short{' '}
                  <code>.mp3</code>, <code>.wav</code>, or <code>.ogg</code> clip (max ~6.5s &amp;
                  1.8 MB). Whenever you cut an opponent—even on Reverse Cursed backward cuts or 2v2
                  Partner Carry—<strong>everyone in the room hears your sound!</strong>
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-black/30 border border-white/10 space-y-2">
                <div className="flex items-center gap-2 font-display font-bold text-sm text-amber-200">
                  <Lock className="w-4 h-4 text-rose-300" /> Room Codes &amp; Host Locks
                </div>
                <p className="text-xs text-indigo-100/85 leading-relaxed">
                  Creating an online room generates a unique 6-character mixed code (e.g.{' '}
                  <strong>A7K92X</strong>). Toggle <strong>Locked</strong> so players must type the
                  code instead of one-tap joining from the Active Rooms list. Every room card shows
                  its Mode Badge and live player count.
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-black/30 border border-emerald-400/30 space-y-2">
                <div className="flex items-center gap-2 font-display font-bold text-sm text-emerald-200">
                  <Sparkles className="w-4 h-4 text-emerald-300" /> Anti-Stuck Base Boost (All Modes)
                </div>
                <p className="text-xs text-indigo-100/85 leading-relaxed">
                  Whenever all of your unfinished tokens are locked in base (0 tokens on the board),
                  your odds to roll a <strong>6</strong> automatically double from 16.7% to{' '}
                  <strong>33.3%</strong> (and <strong>±6</strong> doubles to 30.8% combined in
                  Reverse Cursed). The instant 1 token is out on the board, odds revert back to
                  standard fair <strong>1/6</strong>!
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-black/30 border border-white/10 space-y-2">
                <div className="flex items-center gap-2 font-display font-bold text-sm text-amber-200">
                  <Sparkles className="w-4 h-4 text-fuchsia-300" /> JJK Themes &amp; Avatar Pack
                </div>
                <p className="text-xs text-indigo-100/85 leading-relaxed">
                  Customize your profile with <strong>9 JJK anime portrait avatars</strong> (synced
                  online!), 12 Royal Avatars, or your own photo. Try the 3 vibrant JJK board themes
                  in <strong>Themes &amp; Tokens</strong>: <em>Shibuya Incident</em>,{' '}
                  <em>Infinite Void</em>, and <em>Malevolent Shrine</em>—playable in any mode!
                </p>
              </div>
            </div>
          )}

          {selectedMode && (
            <div className="space-y-3">
              {/* Title + Status Pills */}
              <div className="p-3.5 rounded-2xl bg-black/35 border border-white/15 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-8 h-8 rounded-xl flex items-center justify-center text-white border border-white/25"
                      style={{ backgroundColor: `${selectedMode.accentHex}33` }}
                    >
                      <ModeIcon icon={selectedMode.icon} className="w-4 h-4" />
                    </span>
                    <div>
                      <h3 className="font-display font-bold text-lg text-white leading-tight">
                        {selectedMode.name}
                      </h3>
                      <p className="text-xs text-indigo-200/80">{selectedMode.tagline}</p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 text-[11px] font-bold">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border ${
                      selectedMode.availability === 'both'
                        ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-100'
                        : 'bg-sky-500/20 border-sky-400/60 text-sky-100'
                    }`}
                  >
                    <Globe className="w-3 h-3" />
                    {selectedMode.availability === 'both' ? 'Online & Offline' : 'Online Only'}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border ${
                      selectedMode.implemented
                        ? 'bg-amber-400/20 border-amber-300/60 text-amber-100'
                        : 'bg-purple-500/20 border-purple-400/60 text-purple-100'
                    }`}
                  >
                    {selectedMode.implemented ? (
                      <CheckCircle2 className="w-3 h-3" />
                    ) : (
                      <Clock className="w-3 h-3" />
                    )}
                    {selectedMode.implemented ? 'Playable Now' : 'Coming Next Update'}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 border border-white/20 text-white">
                    <Users className="w-3 h-3" />
                    {selectedMode.playerReqLabel}
                  </span>
                </div>
              </div>

              {/* Bot Rules */}
              <div className="p-3 rounded-2xl bg-black/25 border border-white/10 flex items-start gap-2.5">
                <Bot className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                    Bot Rules
                  </div>
                  <p className="text-xs text-indigo-100/85 mt-0.5">{selectedMode.botRules}</p>
                </div>
              </div>

              {/* Exact Rules */}
              <div className="p-3.5 rounded-2xl bg-black/25 border border-white/10 space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  Exact Rules
                </div>
                <ul className="space-y-1.5 text-xs text-indigo-100/90 leading-relaxed">
                  {selectedMode.exactRules.map((rule, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-amber-300 font-black mt-0.5">•</span>
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Extra Reference Tables for Culling Mode */}
              {selectedMode.id === 'culling' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="p-3 rounded-2xl bg-black/25 border border-rose-400/30 space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-rose-300">
                      7 Public Tasks
                    </div>
                    {CULLING_TASKS.map((t) => (
                      <div key={t.id} className="text-[11px] text-indigo-100/85">
                        <strong className="text-white">{t.title}:</strong> {t.description}
                      </div>
                    ))}
                  </div>
                  <div className="p-3 rounded-2xl bg-black/25 border border-amber-400/30 space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                      12 Rule Decree Laws (Max 5 Active)
                    </div>
                    {CULLING_LAWS.map((l) => (
                      <div key={l.id} className="text-[11px] text-indigo-100/85">
                        <strong style={{ color: l.accentHex }}>{l.name}:</strong> {l.shortDesc}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* How to Play */}
              <div className="p-3.5 rounded-2xl bg-black/25 border border-white/10 space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                  How to Play
                </div>
                <ol className="space-y-1.5 text-xs text-indigo-100/90 leading-relaxed">
                  {selectedMode.howToPlay.map((step, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-emerald-500/25 border border-emerald-400/50 text-[10px] font-black text-emerald-200 shrink-0 mt-0.5">
                        {i + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}
        </div>

        <GlossyButton variant="gold" size="lg" className="w-full shrink-0" onClick={onClose}>
          Got It!
        </GlossyButton>
      </motion.div>
    </div>
  );
};
