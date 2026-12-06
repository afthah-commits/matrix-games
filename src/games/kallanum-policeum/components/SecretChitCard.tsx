import { motion } from 'framer-motion';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { useState } from 'react';
import { useSound } from '../../../context/SoundContext';
import type { ChitItem } from '../types';

interface SecretChitCardProps {
  chit: ChitItem;
}

export function SecretChitCard({ chit }: SecretChitCardProps) {
  const { sound } = useSound();
  const [hidden, setHidden] = useState(false);

  const toggleHide = () => {
    sound.playPaperRustle();
    setHidden((h) => !h);
  };

  const roleAccent =
    chit.kind === 'police'
      ? 'border-[#1D4E89] bg-[#E7F0FA]'
      : chit.kind === 'thief'
        ? 'border-[#D95D39] bg-[#FCECE7]'
        : 'border-[#E5A93B] bg-[#FDF5E2]';

  return (
    <div className="perspective-1000 mx-auto w-full max-w-sm">
      <div className="mb-2 flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/65">
          <Lock className="h-3.5 w-3.5 text-[#D95D39]" />
          Your Secret Chit
        </span>
        <button
          type="button"
          onClick={toggleHide}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#1E2433]/20 bg-[#FFFDF8] px-3 py-1.5 text-xs font-bold text-[#1E2433] transition hover:bg-[#F3ECE0]"
        >
          {hidden ? (
            <>
              <Eye className="h-3.5 w-3.5 text-[#2E6F40]" />
              Peek Chit
            </>
          ) : (
            <>
              <EyeOff className="h-3.5 w-3.5 text-[#D95D39]" />
              Hide Chit
            </>
          )}
        </button>
      </div>

      <motion.div
        animate={{ rotateX: hidden ? 180 : 0 }}
        transition={{ type: 'spring', stiffness: 220, damping: 20 }}
        className="preserve-3d relative h-48 w-full cursor-pointer"
        onClick={toggleHide}
      >
        {/* Front (Unfolded Secret Role) */}
        <div
          className={`backface-hidden paper-chit absolute inset-0 flex flex-col items-center justify-center rounded-3xl border-2 p-5 text-center ${roleAccent}`}
        >
          <span className="text-4xl">{chit.emoji}</span>
          <h4 className="font-display mt-2 text-2xl font-bold text-[#1E2433]">
            {chit.label}
          </h4>
          <p className="font-ml text-sm font-bold text-[#1E2433]/70">
            {chit.malayalamLabel}
          </p>
          <span className="mt-2 rounded-full border border-[#1E2433]/15 bg-white/85 px-3 py-0.5 font-hand text-lg font-bold text-[#2E6F40]">
            {chit.kind === 'thief'
              ? 'Act innocent! Don’t get caught!'
              : `${chit.points} Points`}
          </span>
        </div>

        {/* Back (Folded Privacy Shield) */}
        <div
          style={{ transform: 'rotateX(180deg)' }}
          className="backface-hidden paper-chit paper-chit-crease absolute inset-0 flex flex-col items-center justify-center rounded-3xl border-2 border-[#1E2433]/30 p-5 text-center"
        >
          <span className="text-3xl">🤫</span>
          <p className="font-display mt-2 text-lg font-bold text-[#1E2433]">
            Chit Folded &amp; Hidden
          </p>
          <p className="mt-1 text-xs text-[#1E2433]/65">
            Tap anywhere or click &ldquo;Peek Chit&rdquo; when nobody is looking.
          </p>
        </div>
      </motion.div>
    </div>
  );
}
