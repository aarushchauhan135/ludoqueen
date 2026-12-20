import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown, Pencil, RotateCcw, X } from 'lucide-react';
import {
  DEFAULT_QUICK_EMOJI_IDS,
  EMOJI_CATEGORIES,
  EMOJI_MAP,
  EMOJI_REACTIONS,
  normalizeQuickEmojis,
} from '@shared/constants';
import type { EmojiCategory, EmojiId } from '@shared/types';
import { loadQuickEmojis, saveQuickEmojis } from '@/utils/storage';

interface EmojiReactionBarProps {
  onSendEmoji: (emoji: EmojiId) => void;
  rightAction?: React.ReactNode;
}

type CategoryFilter = 'all' | EmojiCategory;

function arraysEqual(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

export const EmojiReactionBar: React.FC<EmojiReactionBarProps> = ({
  onSendEmoji,
  rightAction,
}) => {
  const [quickIds, setQuickIds] = useState<EmojiId[]>(() => loadQuickEmojis());
  const [isOpen, setIsOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingSlotIdx, setEditingSlotIdx] = useState<number>(0);
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('all');
  const [swapNote, setSwapNote] = useState<string | null>(null);
  const [viewportH, setViewportH] = useState<number>(() =>
    typeof window !== 'undefined' ? (window.visualViewport?.height ?? window.innerHeight) : 812
  );
  const [panelMaxH, setPanelMaxH] = useState<number>(170);
  const [useFixedFallback, setUseFixedFallback] = useState<boolean>(false);
  const [fixedBottomOffset, setFixedBottomOffset] = useState<number>(80);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const quickRowRef = useRef<HTMLDivElement | null>(null);
  const toggleRef = useRef<HTMLButtonElement | null>(null);
  const noteTimerRef = useRef<number | null>(null);
  const baseHeightRef = useRef<number>(640);

  const isCustomLoadout = useMemo(
    () => !arraysEqual(quickIds, DEFAULT_QUICK_EMOJI_IDS),
    [quickIds]
  );

  const filteredEmojis = useMemo(() => {
    if (activeCategory === 'all') return EMOJI_REACTIONS;
    return EMOJI_REACTIONS.filter((e) => e.category === activeCategory);
  }, [activeCategory]);

  const showSwapNote = (msg: string) => {
    if (noteTimerRef.current !== null) window.clearTimeout(noteTimerRef.current);
    setSwapNote(msg);
    noteTimerRef.current = window.setTimeout(() => {
      setSwapNote(null);
      noteTimerRef.current = null;
    }, 1700);
  };

  useEffect(() => {
    return () => {
      if (noteTimerRef.current !== null) window.clearTimeout(noteTimerRef.current);
    };
  }, []);

  // Compute exact remaining viewport height so the panel sits BELOW the 5 quick emojis inside portrait phones.
  // Only on extra-short screens (where free space below < 118px) does it float cleanly ABOVE the quick bar so
  // all 5 quick slots stay 100% visible and tappable during Edit / Swap mode.
  const applyPanelBounds = (h: number) => {
    setViewportH(h);
    const freeBelow = Math.floor(h - baseHeightRef.current - 12);
    if (freeBelow >= 118) {
      setUseFixedFallback(false);
      setPanelMaxH(Math.min(268, freeBelow));
    } else {
      const quickTop = quickRowRef.current?.getBoundingClientRect().top ?? h - 76;
      const bottomOffset = Math.max(70, Math.ceil(h - quickTop + 6));
      setFixedBottomOffset(bottomOffset);
      setUseFixedFallback(true);
      setPanelMaxH(Math.max(156, Math.min(268, Math.floor(quickTop - 56))));
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const recalc = () => applyPanelBounds(window.visualViewport?.height ?? window.innerHeight);
    window.addEventListener('resize', recalc);
    window.visualViewport?.addEventListener('resize', recalc);
    return () => {
      window.removeEventListener('resize', recalc);
      window.visualViewport?.removeEventListener('resize', recalc);
    };
  }, [isOpen]);

  // Close dropdown cleanly when tapping outside or pressing Escape
  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current) return;
      if (!rootRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setIsEditing(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        setIsEditing(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  const handleToggleDrawer = () => {
    if (!isOpen) {
      // Measure the exact collapsed content height of the game screen before mounting the picker panel
      const screen = rootRef.current?.closest('[data-game-screen]') as HTMLElement | null;
      if (screen) {
        let sum = 0;
        const styles = window.getComputedStyle(screen);
        const gap = parseFloat(styles.rowGap || styles.gap || '0') || 0;
        const padTop = parseFloat(styles.paddingTop || '0') || 0;
        const padBottom = parseFloat(styles.paddingBottom || '0') || 0;
        const children = Array.from(screen.children).filter(
          (el): el is HTMLElement =>
            el instanceof HTMLElement &&
            window.getComputedStyle(el).position !== 'fixed' &&
            el.getBoundingClientRect().height > 0
        );
        children.forEach((el, idx) => {
          sum += el.getBoundingClientRect().height;
          if (idx > 0) sum += gap;
        });
        baseHeightRef.current = Math.ceil(sum + padTop + padBottom);
      }
      applyPanelBounds(window.visualViewport?.height ?? window.innerHeight);
      setIsOpen(true);
    } else {
      setIsOpen(false);
      setIsEditing(false);
    }
  };

  const handleQuickSlotTap = (slotIdx: number, emojiId: EmojiId) => {
    if (isEditing && isOpen) {
      setEditingSlotIdx(slotIdx);
      return;
    }
    onSendEmoji(emojiId);
  };

  const handleToggleEdit = () => {
    setIsEditing((prev) => {
      const next = !prev;
      if (next) {
        setEditingSlotIdx(0);
        showSwapNote('Tap a slot (1–5), then an emoji');
      }
      return next;
    });
  };

  const handlePickerEmojiTap = (emojiId: EmojiId) => {
    if (!isEditing) {
      onSendEmoji(emojiId);
      return;
    }
    const existingIdx = quickIds.indexOf(emojiId);
    const next = [...quickIds];
    if (existingIdx === editingSlotIdx) {
      showSwapNote(`Already in Slot ${editingSlotIdx + 1}`);
      return;
    }
    if (existingIdx !== -1) {
      // Smoothly swap positions so the 5 quick slots never hold duplicates
      const temp = next[editingSlotIdx];
      next[editingSlotIdx] = next[existingIdx];
      next[existingIdx] = temp;
      showSwapNote(`Swapped Slot ${editingSlotIdx + 1} ↔ Slot ${existingIdx + 1}`);
    } else {
      next[editingSlotIdx] = emojiId;
      const cfg = EMOJI_MAP[emojiId];
      showSwapNote(`Slot ${editingSlotIdx + 1} set to ${cfg?.char ?? ''}`);
    }
    const normalized = normalizeQuickEmojis(next);
    setQuickIds(normalized);
    saveQuickEmojis(normalized);
  };

  const handleResetDefaults = () => {
    const defaults = normalizeQuickEmojis(DEFAULT_QUICK_EMOJI_IDS);
    setQuickIds(defaults);
    saveQuickEmojis(defaults);
    setEditingSlotIdx(0);
    showSwapNote('Reset to default 5 emojis');
  };

  const pickerPanel = (
    <motion.div
      key="emoji-picker-panel"
      initial={{ opacity: 0, y: -6, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -6, scale: 0.98 }}
      transition={{ duration: 0.16, ease: 'easeOut' }}
      style={
        useFixedFallback
          ? { maxHeight: panelMaxH, bottom: fixedBottomOffset }
          : { maxHeight: panelMaxH }
      }
      className={
        useFixedFallback
          ? 'fixed left-2.5 right-2.5 z-[62] mx-auto w-[min(540px,calc(100vw-20px))] royal-panel rounded-2xl border border-amber-300/55 shadow-2xl flex flex-col overflow-hidden'
          : 'w-full royal-panel rounded-2xl border border-amber-300/55 shadow-2xl flex flex-col overflow-hidden'
      }
      data-testid="emoji-picker-panel"
    >
      {/* Picker Header */}
      <div className="shrink-0 flex items-center justify-between gap-1.5 px-2.5 py-1.5 border-b border-amber-400/20 bg-black/25">
        <div className="min-w-0 flex items-center gap-1.5">
          <span className="text-[11px] font-display font-bold text-amber-200 truncate">
            {swapNote
              ? swapNote
              : isEditing
                ? `Swap into Slot ${editingSlotIdx + 1}`
                : `Reactions (${EMOJI_REACTIONS.length})`}
          </span>
        </div>

        <div className="shrink-0 flex items-center gap-1">
          <button
            type="button"
            onClick={handleToggleEdit}
            data-testid="emoji-edit-toggle"
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold border transition whitespace-nowrap ${
              isEditing
                ? 'bg-amber-400 text-indigo-950 border-white shadow'
                : 'bg-white/10 hover:bg-white/20 text-amber-100 border-amber-300/40'
            }`}
          >
            {isEditing ? <Check className="w-3 h-3" /> : <Pencil className="w-3 h-3" />}
            <span>{isEditing ? 'Done' : 'Edit / Swap'}</span>
          </button>

          {(isEditing || isCustomLoadout) && (
            <button
              type="button"
              onClick={handleResetDefaults}
              data-testid="emoji-reset-defaults"
              title="Reset Defaults"
              className="inline-flex items-center gap-1 px-1.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-[10px] font-bold text-indigo-100 whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" />
              <span className="hidden xs:inline sm:inline">Reset</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setIsOpen(false);
              setIsEditing(false);
            }}
            aria-label="Close emoji picker"
            className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Category Tabs */}
      <div className="shrink-0 flex items-center gap-1 px-2 py-1 border-b border-white/10 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setActiveCategory('all')}
          className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold border transition ${
            activeCategory === 'all'
              ? 'bg-amber-400 text-indigo-950 border-amber-100'
              : 'bg-white/5 text-indigo-100 border-white/15 hover:bg-white/15'
          }`}
        >
          All ({EMOJI_REACTIONS.length})
        </button>
        {EMOJI_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setActiveCategory(cat.id)}
            className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold border transition inline-flex items-center gap-1 ${
              activeCategory === cat.id
                ? 'bg-amber-400 text-indigo-950 border-amber-100'
                : 'bg-white/5 text-indigo-100 border-white/15 hover:bg-white/15'
            }`}
          >
            <span>{cat.icon}</span>
            <span>{cat.label}</span>
          </button>
        ))}
      </div>

      {/* Scrollable Emoji Grid */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-1.5 sm:p-2">
        <div className="grid grid-cols-7 sm:grid-cols-9 gap-1">
          {filteredEmojis.map((e) => {
            const slotIndex = quickIds.indexOf(e.id);
            const inQuickBar = slotIndex !== -1;
            const isTargetSlotEmoji = isEditing && slotIndex === editingSlotIdx;
            return (
              <button
                key={e.id}
                type="button"
                onClick={() => handlePickerEmojiTap(e.id)}
                title={isEditing ? `Put ${e.label} in Slot ${editingSlotIdx + 1}` : e.label}
                aria-label={e.label}
                data-emoji-id={e.id}
                className={`relative h-9 sm:h-10 rounded-xl flex items-center justify-center text-xl transition active:scale-90 ${
                  isTargetSlotEmoji
                    ? 'bg-amber-400/35 border-2 border-amber-200 ring-1 ring-white/80'
                    : inQuickBar
                      ? 'bg-amber-400/15 border border-amber-300/60 hover:bg-amber-400/25'
                      : 'bg-white/5 hover:bg-white/15 border border-transparent'
                }`}
              >
                <span className="leading-none">{e.char}</span>
                {inQuickBar && (
                  <span
                    aria-hidden
                    className="absolute top-0.5 right-0.5 px-1 min-w-[13px] h-[13px] rounded-full bg-amber-400 text-indigo-950 text-[8px] font-black leading-none flex items-center justify-center"
                  >
                    {slotIndex + 1}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Quiet hint if screen is very short */}
      {viewportH < 520 && (
        <div className="shrink-0 px-2 py-0.5 text-center text-[9px] text-indigo-200/75 bg-black/30">
          Scroll to browse all {EMOJI_REACTIONS.length} emojis
        </div>
      )}
    </motion.div>
  );

  return (
    <div ref={rootRef} className="w-full max-w-[540px] flex flex-col gap-1.5 min-w-0">
      {/* Row 1: Fixed 5 Quick-Access Emojis (left) + Roll Action Button (right) */}
      <div ref={quickRowRef} className="w-full flex items-center justify-between gap-2 min-w-0">
        <div className="flex flex-col items-start gap-1 min-w-0">
          <div
            className={`flex items-center gap-1 px-1.5 py-1 rounded-2xl royal-panel transition-all ${
              isEditing && isOpen
                ? 'ring-2 ring-amber-300/90 shadow-[0_0_20px_rgba(251,191,36,0.45)]'
                : ''
            }`}
            data-testid="quick-emoji-bar"
          >
            {quickIds.map((id, idx) => {
              const e = EMOJI_MAP[id] ?? EMOJI_MAP.laugh;
              const isSelectedForSwap = isEditing && isOpen && editingSlotIdx === idx;
              return (
                <motion.button
                  key={`${idx}-${e.id}`}
                  type="button"
                  whileHover={{ scale: 1.12 }}
                  whileTap={{ scale: 0.86 }}
                  onClick={() => handleQuickSlotTap(idx, e.id)}
                  title={isEditing && isOpen ? `Select Slot ${idx + 1} to replace` : e.label}
                  aria-label={isEditing && isOpen ? `Quick slot ${idx + 1}: ${e.label}` : e.label}
                  data-quick-slot={idx + 1}
                  data-emoji-id={e.id}
                  className={`relative w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center text-[19px] sm:text-xl transition shrink-0 ${
                    isSelectedForSwap
                      ? 'bg-amber-400/35 border-2 border-white ring-2 ring-amber-300 shadow-[0_0_14px_rgba(251,191,36,0.9)]'
                      : isEditing && isOpen
                        ? 'bg-amber-500/15 border-2 border-amber-300/80'
                        : e.id === 'revenge'
                          ? 'bg-gradient-to-tr from-rose-600/40 to-fuchsia-600/40 border border-rose-400/60 shadow-[0_0_10px_rgba(244,63,94,0.45)]'
                          : 'bg-white/10 hover:bg-white/20 border border-transparent'
                  }`}
                >
                  <span className="leading-none">{e.char}</span>
                  {isEditing && isOpen && (
                    <span
                      aria-hidden
                      className={`absolute -top-1.5 -left-1 w-4 h-4 rounded-full text-[9px] font-black flex items-center justify-center border shadow ${
                        isSelectedForSwap
                          ? 'bg-amber-300 text-indigo-950 border-white'
                          : 'bg-indigo-950 text-amber-200 border-amber-300/80'
                      }`}
                    >
                      {idx + 1}
                    </span>
                  )}
                </motion.button>
              );
            })}
          </div>

          {/* Row 2: Dropdown Toggle Directly Below the 5 Quick Emojis */}
          <button
            ref={toggleRef}
            type="button"
            onClick={handleToggleDrawer}
            aria-expanded={isOpen}
            data-testid="more-emojis-toggle"
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border transition ${
              isOpen
                ? 'bg-amber-400/25 border-amber-300 text-amber-100'
                : 'bg-black/45 border-amber-300/35 text-amber-200/90 hover:bg-white/10'
            }`}
          >
            <span>{isOpen ? 'Hide Emojis' : 'More Emojis'}</span>
            {isEditing && isOpen && (
              <span className="px-1.5 rounded-full bg-amber-300 text-indigo-950 text-[9px] font-black">
                Slot {editingSlotIdx + 1}
              </span>
            )}
            <ChevronDown
              className={`w-3 h-3 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
            />
          </button>
        </div>

        {rightAction && <div className="shrink-0 flex items-center self-start pt-0.5">{rightAction}</div>}
      </div>

      {/* Expandable Scrollable Emoji Picker Panel Directly Below the Toggle */}
      <AnimatePresence>{isOpen && pickerPanel}</AnimatePresence>
    </div>
  );
};
