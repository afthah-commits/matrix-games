import { motion } from 'framer-motion';
import type { ThumbPosture } from '../types';

interface ThumbArenaProps {
  p1Name: string;
  p2Name: string;
  p1Wins: number;
  p2Wins: number;
  p1Posture: ThumbPosture;
  p2Posture: ThumbPosture;
  pinProgress: number;
  escapeProgress: number;
  isPinHold: boolean;
}

function getThumbMotion(posture: ThumbPosture, isLeft: boolean) {
  switch (posture) {
    case 'dodging':
      return { y: -36, rotate: isLeft ? -14 : 14, scale: 1.05 };
    case 'exposed':
      return { y: 12, rotate: isLeft ? 18 : -18, scale: 0.96 };
    case 'pinning':
      return { x: isLeft ? 28 : -28, y: -6, rotate: isLeft ? 24 : -24, scale: 1.1 };
    case 'pinned':
      return { y: 22, rotate: isLeft ? -8 : 8, scale: 0.92 };
    default:
      return { y: 0, x: 0, rotate: 0, scale: 1 };
  }
}

export function ThumbArena({
  p1Name,
  p2Name,
  p1Wins,
  p2Wins,
  p1Posture,
  p2Posture,
  pinProgress,
  escapeProgress,
  isPinHold,
}: ThumbArenaProps) {
  return (
    <div className="wooden-desk relative overflow-hidden rounded-3xl border-2 border-[#1E2433] p-4 shadow-[0_8px_0_#1E2433] sm:p-6">
      <div className="flex items-center justify-between text-xs font-bold text-[#FFFDF8]">
        <span className="rounded-xl bg-[#2E6F40] px-3 py-1.5 border border-[#1E2433]">
          {p1Name}: {p1Wins}
        </span>
        <span className="font-hand text-lg text-[#FFFDF8]">School Bench Arena</span>
        <span className="rounded-xl bg-[#D95D39] px-3 py-1.5 border border-[#1E2433]">
          {p2Name}: {p2Wins}
        </span>
      </div>

      {/* Duel Thumbs */}
      <div className="relative my-6 flex h-44 items-end justify-center gap-8 sm:gap-14">
        {/* Player 1 Stylized Thumb */}
        <motion.div
          animate={getThumbMotion(p1Posture, true)}
          transition={{ type: 'spring', stiffness: 320, damping: 18 }}
          className="flex flex-col items-center"
        >
          <div className="relative flex h-28 w-16 flex-col items-center rounded-t-full border-2 border-[#1E2433] bg-[#2E6F40] pt-3 shadow-md">
            <div className="h-7 w-10 rounded-t-full border-2 border-[#1E2433]/40 bg-[#FAF7F0]/90" />
            <span className="mt-4 text-xs font-bold text-white uppercase">
              {p1Posture}
            </span>
          </div>
          <span className="mt-1.5 rounded-full bg-[#FFFDF8] px-2.5 py-0.5 text-[11px] font-bold text-[#1E2433]">
            {p1Name}
          </span>
        </motion.div>

        {/* Player 2 Stylized Thumb */}
        <motion.div
          animate={getThumbMotion(p2Posture, false)}
          transition={{ type: 'spring', stiffness: 320, damping: 18 }}
          className="flex flex-col items-center"
        >
          <div className="relative flex h-28 w-16 flex-col items-center rounded-t-full border-2 border-[#1E2433] bg-[#D95D39] pt-3 shadow-md">
            <div className="h-7 w-10 rounded-t-full border-2 border-[#1E2433]/40 bg-[#FAF7F0]/90" />
            <span className="mt-4 text-xs font-bold text-white uppercase">
              {p2Posture}
            </span>
          </div>
          <span className="mt-1.5 rounded-full bg-[#FFFDF8] px-2.5 py-0.5 text-[11px] font-bold text-[#1E2433]">
            {p2Name}
          </span>
        </motion.div>
      </div>

      {/* Pin Hold & Escape Meters */}
      {isPinHold ? (
        <div className="space-y-2 rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] p-3">
          <div>
            <div className="mb-1 flex justify-between text-[11px] font-bold text-[#D95D39]">
              <span>1... 2... 3... PIN COUNT</span>
              <span>{Math.round(pinProgress)}%</span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-[#FAF7F0] border border-[#1E2433]/20">
              <div
                className="h-full bg-[#D95D39] transition-all duration-75"
                style={{ width: `${pinProgress}%` }}
              />
            </div>
          </div>

          <div>
            <div className="mb-1 flex justify-between text-[11px] font-bold text-[#2E6F40]">
              <span>ESCAPE METER</span>
              <span>{Math.round(escapeProgress)}%</span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-[#FAF7F0] border border-[#1E2433]/20">
              <div
                className="h-full bg-[#2E6F40] transition-all duration-75"
                style={{ width: `${escapeProgress}%` }}
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
