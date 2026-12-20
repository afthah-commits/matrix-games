import { AnimatePresence, motion } from 'framer-motion';
import { MessageCircle, Send, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useRoom } from '../../context/RoomContext';
import { useSettings } from '../../context/SettingsContext';
import { useSound } from '../../context/SoundContext';
import type { ReactionEvent } from '../../types/room';
import { getAvatarMeta } from '../../utils/avatars';
import { MAX_CHAT_MESSAGE_LENGTH, sanitizeInputLive } from '../../utils/sanitize';
import { AvatarBadge } from '../common/AvatarBadge';

const EMOJI_REACTIONS = [
  { label: 'HaHa', emoji: '😂' },
  { label: 'Fire', emoji: '🔥' },
  { label: 'Shock', emoji: '😱' },
  { label: 'Clap', emoji: '👏' },
];

const MALAYALAM_CHIPS = [
  { label: 'എടാ കള്ളാ!', emoji: '👀' },
  { label: 'പണി പാളി', emoji: '😂' },
  { label: 'ഞാൻ ജയിച്ചേ!', emoji: '🔥' },
  { label: 'വേഗം കളിക്ക്', emoji: '⏳' },
];

export function ReactionBar() {
  const { room, profile, sendReaction, sendChatMessage } = useRoom();
  const { settings } = useSettings();
  const { sound } = useSound();
  const [floating, setFloating] = useState<ReactionEvent[]>([]);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatText, setChatText] = useState('');
  const [readCount, setReadCount] = useState<number>(() => (room?.chat || []).length);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const listRef = useRef<HTMLDivElement | null>(null);

  const messages = room?.chat || [];
  const unreadCount = chatOpen ? 0 : Math.max(0, messages.length - readCount);

  useEffect(() => {
    const reactions = room?.reactions || [];
    const now = Date.now();
    const fresh = reactions.filter(
      (r) => !seenIdsRef.current.has(r.id) && now - r.createdAt < 5000
    );

    if (fresh.length > 0) {
      fresh.forEach((r) => seenIdsRef.current.add(r.id));
      setFloating((prev) => [...prev.slice(-4), ...fresh]);
      sound.playReactionPop();
      if (settings.vibrationEnabled && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(30);
        } catch {
          // Ignore unsupported vibrate calls
        }
      }

      const timer = setTimeout(() => {
        const freshIds = new Set(fresh.map((f) => f.id));
        setFloating((prev) => prev.filter((item) => !freshIds.has(item.id)));
      }, 2500);

      return () => clearTimeout(timer);
    }
  }, [room?.reactions, settings.vibrationEnabled, sound]);

  useEffect(() => {
    if (chatOpen && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [chatOpen, messages.length]);

  const handleReact = (label: string, emoji: string) => {
    sound.playReactionPop();
    if (settings.vibrationEnabled && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(30);
      } catch {
        // Ignore unsupported vibrate calls
      }
    }
    void sendReaction(label, emoji);
  };

  const handleSendChat = async (e: FormEvent) => {
    e.preventDefault();
    const toSend = chatText.trim();
    if (!toSend) return;
    sound.playPop();
    setChatText('');
    await sendChatMessage(toSend);
    setReadCount(messages.length + 1);
  };

  return (
    <>
      {/* Floating live 2.5s auto-dismissing reaction bubbles */}
      <div className="pointer-events-none fixed bottom-24 right-3 z-50 flex flex-col items-end gap-2 sm:right-8">
        <AnimatePresence>
          {floating.map((item) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 20, scale: 0.85 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -24, scale: 0.9 }}
              transition={{ type: 'spring', stiffness: 360, damping: 24 }}
              className="flex items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] px-3.5 py-2 shadow-[0_4px_0_#1E2433]"
            >
              <AvatarBadge avatar={item.avatar} size="xs" />
              <div className="text-left">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#1E2433]/60">
                  {item.playerName}
                </p>
                <p className="font-display text-sm font-bold text-[#1E2433]">
                  {item.emoji}{' '}
                  {item.label === 'HaHa' ||
                  item.label === 'Fire' ||
                  item.label === 'Shock' ||
                  item.label === 'Clap'
                    ? ''
                    : item.label}
                </p>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Unified Slide-Up Minimal Chat Drawer */}
      <AnimatePresence>
        {chatOpen ? (
          <motion.div
            data-testid="unified-chat-drawer"
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            className="fixed bottom-4 left-3 right-3 z-50 mx-auto max-w-sm rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-3.5 shadow-2xl sm:left-auto sm:right-6 sm:w-80"
          >
            <div className="mb-2 flex items-center justify-between border-b border-dashed border-[#1E2433]/15 pb-2">
              <div className="flex items-center gap-1.5">
                <MessageCircle className="h-4 w-4 text-[#1D4E89]" />
                <h4 className="font-display text-sm font-bold text-[#1E2433]">
                  Table Chat
                </h4>
              </div>
              <button
                type="button"
                aria-label="Close chat"
                onClick={() => {
                  sound.playPop();
                  setReadCount(messages.length);
                  setChatOpen(false);
                }}
                className="rounded-lg p-1 text-[#1E2433]/60 hover:bg-[#FAF7F0] hover:text-[#1E2433]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div ref={listRef} className="h-44 space-y-2 overflow-y-auto pr-1">
              {messages.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#1E2433]/50">
                  No messages yet. Say hello!
                </p>
              ) : (
                messages.map((msg) => {
                  if (msg.system) {
                    return (
                      <div
                        key={msg.id}
                        className="rounded-lg bg-[#FAF7F0] px-2.5 py-1 text-center text-[11px] font-medium text-[#1E2433]/65"
                      >
                        {msg.text}
                      </div>
                    );
                  }
                  const avatar = getAvatarMeta(msg.avatar);
                  const isMe = msg.playerId === profile.id;
                  return (
                    <div
                      key={msg.id}
                      className={`flex items-start gap-2 ${isMe ? 'flex-row-reverse text-right' : ''}`}
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#1E2433]/15 text-xs ${avatar.bgClass}`}
                      >
                        {avatar.emoji}
                      </span>
                      <div
                        className={`max-w-[78%] rounded-2xl px-2.5 py-1.5 text-xs ${
                          isMe
                            ? 'bg-[#1D4E89] text-white'
                            : 'border border-[#1E2433]/10 bg-[#FAF7F0] text-[#1E2433]'
                        }`}
                      >
                        <p
                          className={`text-[10px] font-bold ${
                            isMe ? 'text-white/75' : 'text-[#1E2433]/55'
                          }`}
                        >
                          {msg.playerName}
                        </p>
                        <p className="font-medium leading-snug">{msg.text}</p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <form onSubmit={handleSendChat} className="mt-2.5 flex gap-2">
              <input
                type="text"
                value={chatText}
                onChange={(e) =>
                  setChatText(sanitizeInputLive(e.target.value, MAX_CHAT_MESSAGE_LENGTH))
                }
                maxLength={MAX_CHAT_MESSAGE_LENGTH}
                placeholder="Type a message..."
                autoFocus
                className="flex-1 rounded-xl border border-[#1E2433]/20 bg-white px-3 py-2 text-xs font-medium text-[#1E2433] outline-none focus:border-[#1D4E89]"
              />
              <button
                type="submit"
                aria-label="Send message"
                className="inline-flex items-center justify-center rounded-xl border border-[#1E2433] bg-[#1D4E89] px-3 py-2 text-white transition hover:bg-[#163c6b]"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Primary Quick Reactions + Compact Chat Toggle */}
      <div className="flex flex-col gap-1.5 rounded-2xl border-2 border-[#1E2433]/15 bg-[#FFFDF8] px-2.5 py-2 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {EMOJI_REACTIONS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => handleReact(item.label, item.emoji)}
                aria-label={`React ${item.emoji}`}
                className="inline-flex min-h-[34px] min-w-[40px] items-center justify-center rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] px-2 py-1 text-base transition hover:-translate-y-0.5 hover:bg-[#FDF5E2] active:translate-y-0"
              >
                {item.emoji}
              </button>
            ))}
          </div>

          <button
            type="button"
            data-testid="chat-toggle-btn"
            aria-expanded={chatOpen}
            onClick={() => {
              sound.playPop();
              setReadCount(messages.length);
              setChatOpen((v) => !v);
            }}
            className={`relative inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-bold transition ${
              chatOpen
                ? 'border-[#1E2433] bg-[#1D4E89] text-white'
                : 'border-[#1E2433]/15 bg-[#FAF7F0] text-[#1E2433] hover:bg-[#E7F0FA]'
            }`}
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>Chat</span>
            {unreadCount > 0 ? (
              <span
                data-testid="chat-unread-badge"
                className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#D95D39] px-1 text-[10px] font-extrabold text-white"
              >
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            ) : null}
          </button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {MALAYALAM_CHIPS.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => handleReact(item.label, item.emoji)}
              className="inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-full border border-[#1E2433]/15 bg-[#FAF7F0] px-2.5 py-0.5 text-[11px] font-bold text-[#1E2433] transition hover:border-[#2E6F40]/40 hover:bg-[#E8F3EB]"
            >
              <span>{item.label}</span>
              <span>{item.emoji}</span>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
