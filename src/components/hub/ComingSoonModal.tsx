import { AnimatePresence, motion } from 'framer-motion';
import { Bell, Check, Sparkles, Users, X } from 'lucide-react';
import { useState } from 'react';
import { useSound } from '../../context/SoundContext';
import type { GameDefinition } from '../../types/hub';

interface ComingSoonModalProps {
  game: GameDefinition | null;
  onClose: () => void;
}

const VOTES_STORAGE_KEY = 'matrixgames_coming_soon_votes';

function loadVotes(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(VOTES_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export function ComingSoonModal({ game, onClose }: ComingSoonModalProps) {
  const { sound } = useSound();
  const [votes, setVotes] = useState<Record<string, boolean>>(loadVotes);

  if (!game) return null;
  const voted = Boolean(votes[game.id]);

  const handleVote = () => {
    sound.playPop();
    const next = { ...votes, [game.id]: !voted };
    setVotes(next);
    try {
      localStorage.setItem(VOTES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E2433]/50 p-4 backdrop-blur-xs">
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="relative w-full max-w-md rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-6 shadow-[0_10px_0_#1E2433]"
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="absolute right-4 top-4 rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] p-2 text-[#1E2433]/70 hover:text-[#1E2433]"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-3">
            <div
              className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-[#1E2433]/15 text-3xl"
              style={{ backgroundColor: game.badgeBg }}
            >
              {game.icon}
            </div>
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF5E2] px-2.5 py-0.5 text-[11px] font-bold text-[#9B6B0D]">
                <Sparkles className="h-3 w-3" />
                In the Lab
              </span>
              <h3 className="font-display mt-1 text-2xl font-bold text-[#1E2433]">
                {game.title}
              </h3>
              <p className="font-ml text-sm font-semibold text-[#1E2433]/65">
                {game.malayalamTitle}
              </p>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-[#1E2433]/80">
            {game.description}
          </p>

          {game.howToPlay && game.howToPlay.length > 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-[#1D4E89]/30 bg-[#FAF7F0] p-4">
              <p className="font-hand text-lg font-bold text-[#1D4E89]">
                How it&apos;ll play on Matrix Games:
              </p>
              <ul className="mt-1.5 space-y-1.5 text-xs text-[#1E2433]/80 sm:text-sm">
                {game.howToPlay.map((step, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="font-bold text-[#D95D39]">{i + 1}.</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="mt-5 flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E2433]/65">
              <Users className="h-4 w-4 text-[#1D4E89]" />
              {game.minPlayers}–{game.maxPlayers} Players
            </span>

            <button
              type="button"
              onClick={handleVote}
              className={`btn-tactile inline-flex items-center gap-2 rounded-xl border-2 border-[#1E2433] px-4 py-2.5 font-display text-sm font-bold transition ${
                voted
                  ? 'bg-[#E8F3EB] text-[#2E6F40]'
                  : 'bg-[#D95D39] text-white hover:bg-[#c34e2c]'
              }`}
            >
              {voted ? (
                <>
                  <Check className="h-4 w-4" />
                  Requested!
                </>
              ) : (
                <>
                  <Bell className="h-4 w-4" />
                  Build This Next!
                </>
              )}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
