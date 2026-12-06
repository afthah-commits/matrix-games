import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { useSound } from '../../../context/SoundContext';
import type { ScriptMode } from '../types';
import { ENGLISH_LETTERS, MALAYALAM_LETTERS } from '../wordBank';

interface LetterWheelProps {
  targetLetter: string;
  scriptMode: ScriptMode;
  roundNumber: number;
  totalRounds: number;
}

export function LetterWheel({
  targetLetter,
  scriptMode,
  roundNumber,
  totalRounds,
}: LetterWheelProps) {
  const { sound } = useSound();
  const pool = scriptMode === 'malayalam' ? MALAYALAM_LETTERS : ENGLISH_LETTERS;
  const [displayLetter, setDisplayLetter] = useState<string>(pool[0]);
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    let ticks = 0;
    const maxTicks = 15;

    const timer = setInterval(() => {
      ticks += 1;
      if (ticks >= maxTicks) {
        clearInterval(timer);
        setDisplayLetter(targetLetter);
        setSettled(true);
        sound.playCatchSuccess();
      } else {
        setDisplayLetter(pool[Math.floor(Math.random() * pool.length)]);
        sound.playWheelTick();
      }
    }, 115);

    return () => clearInterval(timer);
  }, [pool, sound, targetLetter]);

  return (
    <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-6 text-center shadow-[0_8px_0_#1E2433] sm:p-10">
      <span className="inline-flex rounded-full bg-[#FDF5E2] px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#9B6B0D]">
        Round {roundNumber} of {totalRounds} &bull;{' '}
        {scriptMode === 'malayalam' ? 'മലയാളം' : 'English'}
      </span>

      <h3 className="font-display mt-3 text-2xl font-bold text-[#1E2433]">
        {settled ? 'Ready, Set, Write!' : 'Spinning the Letter Wheel...'}
      </h3>

      <div className="relative mx-auto my-6 flex h-36 w-36 items-center justify-center rounded-full border-4 border-[#1E2433] bg-[#FAF7F0] shadow-[0_6px_0_#1E2433]">
        <motion.div
          key={displayLetter}
          initial={{ scale: 0.75, rotateX: -70, opacity: 0.5 }}
          animate={{ scale: settled ? 1.1 : 1, rotateX: 0, opacity: 1 }}
          transition={{ duration: 0.12 }}
          className={`font-display text-6xl font-bold ${
            settled ? 'text-[#2E6F40]' : 'text-[#1D4E89]'
          }`}
        >
          {displayLetter}
        </motion.div>
      </div>

      <p className="font-hand text-xl font-bold text-[#D95D39]">
        {settled ? `Every word starts with "${targetLetter}"!` : 'Pens up on the bench...'}
      </p>
    </div>
  );
}
