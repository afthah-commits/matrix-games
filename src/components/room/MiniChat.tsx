import { MessageCircle, Send } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useRoom } from '../../context/RoomContext';
import { useSound } from '../../context/SoundContext';
import { getAvatarMeta } from '../../utils/avatars';
import { MAX_CHAT_MESSAGE_LENGTH, sanitizeInputLive } from '../../utils/sanitize';

export function MiniChat({ compact = false }: { compact?: boolean }) {
  const { room, sendChatMessage, profile } = useRoom();
  const { sound } = useSound();
  const [text, setText] = useState('');
  const listRef = useRef<HTMLDivElement>(null);

  const messages = room?.chat || [];

  useEffect(() => {
    if (compact) return;
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [compact, messages.length]);

  // Inside active games (`compact`), chat is unified into ReactionBar's compact drawer.
  if (compact) {
    return null;
  }

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    sound.playPop();
    const toSend = text;
    setText('');
    await sendChatMessage(toSend);
  };

  return (
    <div className="flex flex-col rounded-2xl border-2 border-[#1E2433]/15 bg-[#FFFDF8] p-3.5 shadow-xs">
      <div className="mb-2 flex items-center justify-between border-b border-dashed border-[#1E2433]/15 pb-2">
        <div className="flex items-center gap-1.5">
          <MessageCircle className="h-4 w-4 text-[#1D4E89]" />
          <h4 className="font-display text-sm font-bold text-[#1E2433]">
            Table Chat
          </h4>
        </div>
        <span className="text-[11px] font-semibold text-[#1E2433]/50">
          {messages.length}
        </span>
      </div>

      <div ref={listRef} className="h-44 space-y-2 overflow-y-auto pr-1">
        {messages.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#1E2433]/50">
            No messages yet. Say hello to the table!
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
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#1E2433]/15 text-sm ${avatar.bgClass}`}
                >
                  {avatar.emoji}
                </span>
                <div
                  className={`max-w-[78%] rounded-2xl px-3 py-1.5 text-xs ${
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

      <form onSubmit={handleSend} className="mt-2.5 flex gap-2">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(sanitizeInputLive(e.target.value, MAX_CHAT_MESSAGE_LENGTH))}
          maxLength={MAX_CHAT_MESSAGE_LENGTH}
          placeholder="Write a message..."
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
    </div>
  );
}
