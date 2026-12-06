import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { useRoom } from '../../context/RoomContext';
import { useSettings } from '../../context/SettingsContext';
import { useSound } from '../../context/SoundContext';
import type { ReactionEvent } from '../../types/room';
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
  const { room, sendReaction } = useRoom();
  const { settings } = useSettings();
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
                  {item.emoji} {item.label === 'HaHa' || item.label === 'Fire' || item.label === 'Shock' || item.label === 'Clap' ? '' : item.label}
                </p>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Compact 4 Emojis + 4 Malayalam Quick-Chat Bar */}
      <div className="flex flex-col gap-1.5 rounded-2xl border-2 border-[#1E2433]/15 bg-[#FFFDF8] px-2.5 py-2 shadow-xs">
        <div className="flex items-center justify-center gap-1.5">
          {EMOJI_REACTIONS.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => handleReact(item.label, item.emoji)}
              aria-label={`React ${item.emoji}`}
              className="inline-flex min-h-[34px] min-w-[44px] items-center justify-center rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] px-2.5 py-1 text-base transition hover:-translate-y-0.5 hover:bg-[#FDF5E2] active:translate-y-0"
            >
              {item.emoji}
            </button>
          ))}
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
