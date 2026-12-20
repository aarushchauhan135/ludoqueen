import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { MessageCircle, Send, X } from 'lucide-react';
import { TOKEN_COLOR_MAP } from '@shared/constants';
import type { ChatMessage } from '@shared/types';
import { AvatarGraphic } from '@/utils/avatars';

interface ChatDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  messages: ChatMessage[];
  selfPlayerId: string;
  onSendMessage: (text: string) => void;
}

const QUICK_CHATS = [
  'Good luck! 👑',
  'Nice cut! 😈',
  'Roll a 6! 🎲',
  'Oops! 😂',
  'Wait for me! 😭',
  'Well played! ❤️',
];

export const ChatDrawer: React.FC<ChatDrawerProps> = ({
  isOpen,
  onClose,
  messages,
  selfPlayerId,
  onSendMessage,
}) => {
  const [text, setText] = useState('');
  const [vvStyle, setVvStyle] = useState<{ top: number; height: number } | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  // Track visualViewport so mobile software keyboards never cover the chat input or send button
  useEffect(() => {
    if (!isOpen) {
      setVvStyle(null);
      return;
    }
    const updateViewport = () => {
      const vv = window.visualViewport;
      if (!vv) {
        setVvStyle(null);
        return;
      }
      setVvStyle({
        top: Math.max(0, Math.round(vv.offsetTop)),
        height: Math.max(240, Math.round(vv.height)),
      });
      if (listRef.current) {
        listRef.current.scrollTop = listRef.current.scrollHeight;
      }
    };
    updateViewport();
    const vv = window.visualViewport;
    vv?.addEventListener('resize', updateViewport);
    vv?.addEventListener('scroll', updateViewport);
    window.addEventListener('resize', updateViewport);
    return () => {
      vv?.removeEventListener('resize', updateViewport);
      vv?.removeEventListener('scroll', updateViewport);
      window.removeEventListener('resize', updateViewport);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [isOpen, messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    onSendMessage(trimmed);
    setText('');
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-[2px]"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            style={
              vvStyle
                ? { top: `${vvStyle.top}px`, height: `${vvStyle.height}px` }
                : undefined
            }
            data-testid="chat-drawer"
            className={`fixed right-0 z-[72] w-[min(100vw,24rem)] max-w-[100vw] bg-gradient-to-b from-[#21104a] via-[#150933] to-[#0d0521] border-l border-amber-400/35 shadow-[-16px_0_48px_rgba(0,0,0,0.75)] sm:rounded-l-3xl flex flex-col overflow-hidden pl-[env(safe-area-inset-left,0px)] pr-[env(safe-area-inset-right,0px)] pt-safe pb-safe ${
              vvStyle ? '' : 'top-0 bottom-0 h-[100dvh]'
            }`}
          >
            {/* Header */}
            <div className="shrink-0 flex items-center justify-between px-3.5 py-2.5 border-b border-amber-400/25">
              <div className="flex items-center gap-2 min-w-0">
                <MessageCircle className="w-5 h-5 text-amber-300 shrink-0" />
                <h3 className="font-display font-bold text-base sm:text-lg text-amber-100 truncate">
                  Royal Table Chat
                </h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close chat"
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Messages */}
            <div ref={listRef} className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 space-y-2.5">
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center text-indigo-200/70 text-sm px-6">
                  <MessageCircle className="w-10 h-10 mb-2 opacity-40" />
                  No messages yet. Say hello or tap a quick phrase below!
                </div>
              ) : (
                messages.map((m) => {
                  const isMe = m.senderId === selfPlayerId;
                  const c = TOKEN_COLOR_MAP[m.senderColor] || TOKEN_COLOR_MAP.red;
                  return (
                    <div key={m.id} className={`flex items-end gap-2 ${isMe ? 'flex-row-reverse' : ''}`}>
                      <div className="w-7 h-7 rounded-full overflow-hidden border shrink-0" style={{ borderColor: c.primary }}>
                        <AvatarGraphic avatar={m.senderAvatar} username={m.senderName} />
                      </div>
                      <div
                        className={`max-w-[78%] rounded-2xl px-3 py-2 text-sm shadow ${
                          isMe
                            ? 'bg-gradient-to-br from-amber-400 to-amber-500 text-indigo-950 rounded-br-sm font-semibold'
                            : 'bg-white/10 text-white border border-white/15 rounded-bl-sm'
                        }`}
                      >
                        {!isMe && (
                          <div className="text-[10px] font-bold mb-0.5" style={{ color: c.light }}>
                            {m.senderName}
                          </div>
                        )}
                        <p className="break-words leading-snug">{m.text}</p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Quick-send chips */}
            <div className="shrink-0 min-w-0 px-3 pb-2 flex gap-1.5 overflow-x-auto no-scrollbar">
              {QUICK_CHATS.map((phrase) => (
                <button
                  key={phrase}
                  type="button"
                  onClick={() => onSendMessage(phrase)}
                  className="shrink-0 px-2.5 py-1 rounded-full bg-indigo-800/80 hover:bg-indigo-700 border border-amber-400/35 text-xs font-semibold text-amber-100"
                >
                  {phrase}
                </button>
              ))}
            </div>

            {/* Input (text-base on mobile prevents iOS Safari focus zoom; min-w-0 keeps Send inside screen) */}
            <form onSubmit={handleSubmit} className="shrink-0 p-2.5 sm:p-3 border-t border-amber-400/20 flex items-center gap-2 min-w-0">
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onFocus={() => {
                  window.setTimeout(() => {
                    if (listRef.current) {
                      listRef.current.scrollTop = listRef.current.scrollHeight;
                    }
                  }, 120);
                }}
                maxLength={240}
                placeholder="Type a message..."
                className="flex-1 min-w-0 rounded-xl bg-black/35 border border-white/20 px-3 py-2 text-base sm:text-sm text-white placeholder:text-indigo-200/50 focus:outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                aria-label="Send message"
                className="shrink-0 w-10 h-10 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 text-indigo-950 font-bold flex items-center justify-center shadow"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
};
