import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { useRoom } from '../../context/RoomContext';
import { useSound } from '../../context/SoundContext';
import type { ReactionEvent } from '../../types/room';
import { getAvatarMeta } from '../../utils/avatars';

const QUICK_REACTIONS = [
  { label: 'Ayyo!', emoji: '😱' },
  { label: 'Kitti!', emoji: '🎯' },
  { label: 'Suspicious...', emoji: '🤨' },
  { label: 'Mass!', emoji: '🔥' },
  { label: 'Pavam!', emoji: '🥹' },
];

export function ReactionBar() {
  const { room, sendReaction } = useRoom();
  const { sound } = useSound();
  const [floating, setFloating] = useState<ReactionEvent[]>([]);
  const seenIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const reactions = room?.reactions || [];
    const now = Date.now();
    const fresh = reactions.filter(
      (r) => !seenIdsRef.current.has(r.id) && now - r.createdAt < 5000
    );

    if (fresh.length > 0) {
      fresh.forEach((r) => seenIdsRef.current.add(r.id));
      setFloating((prev) => [...prev.slice(-6), ...fresh]);
      sound.playReaction();

      const timer = setTimeout(() => {
        const freshIds = new Set(fresh.map((f) => f.id));
        setFloating((prev) => prev.filter((item) => !freshIds.has(item.id)));
      }, 2800);

      return () => clearTimeout(timer);
    }
  }, [room?.reactions, sound]);

  const handleReact = (label: string, emoji: string) => {
    sendReaction(label, emoji);
  };

  return (
    <>
      {/* Floating live reaction toasts */}
      <div className="pointer-events-none fixed bottom-24 right-4 z-50 flex flex-col items-end gap-2 sm:right-8">
        <AnimatePresence>
          {floating.map((item) => {
            const avatar = getAvatarMeta(item.avatar);
            return (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 20, scale: 0.85 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -24, scale: 0.9 }}
                transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                className="flex items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] px-3.5 py-2 shadow-[0_4px_0_#1E2433]"
              >
                <span className="text-lg">{avatar.emoji}</span>
                <div className="text-left">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#1E2433]/60">
                    {item.playerName}
                  </p>
                  <p className="font-display text-sm font-bold text-[#1E2433]">
                    {item.emoji} {item.label}
                  </p>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Quick Reaction Bar */}
      <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border-2 border-[#1E2433]/15 bg-[#FFFDF8] px-3 py-2 shadow-xs sm:gap-2">
        <span className="mr-1 hidden text-[11px] font-bold uppercase tracking-wider text-[#1E2433]/50 sm:inline">
          React:
        </span>
        {QUICK_REACTIONS.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => handleReact(item.label, item.emoji)}
            className="inline-flex items-center gap-1 rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] px-2.5 py-1.5 text-xs font-bold text-[#1E2433] transition hover:-translate-y-0.5 hover:border-[#1E2433]/40 hover:bg-[#FDF5E2] active:translate-y-0"
          >
            <span>{item.emoji}</span>
            <span>{item.label}</span>
          </button>
        ))}
      </div>
    </>
  );
}
