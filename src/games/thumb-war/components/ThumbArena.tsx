import { motion } from 'framer-motion';
import type { BoardThemeId } from '../../../utils/boardThemes';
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
  themeId?: BoardThemeId;
}

function getThumbMotion(posture: ThumbPosture, isLeft: boolean) {
  switch (posture) {
    case 'dodging':
      return { y: -32, rotate: isLeft ? -14 : 14, scale: 1.05 };
    case 'exposed':
      return { y: 12, rotate: isLeft ? 18 : -18, scale: 0.96 };
    case 'pinning':
      return { x: isLeft ? 26 : -26, y: -6, rotate: isLeft ? 22 : -22, scale: 1.08 };
    case 'pinned':
      return { y: 20, rotate: isLeft ? -8 : 8, scale: 0.92 };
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
  themeId = 'leaf',
}: ThumbArenaProps) {
  const arenaThemeClass =
    themeId === 'neon'
      ? 'border-cyan-400/60 bg-slate-950 shadow-[0_6px_0_#0f172a]'
      : themeId === 'wood'
        ? 'border-[#5c2d0c] bg-[#92400e] shadow-[0_6px_0_#451a03]'
        : 'wooden-desk border-[#1E2433] shadow-[0_6px_0_#1E2433]';

  return (
    <div
      data-testid="thumb-arena"
      className={`relative overflow-hidden rounded-2xl border-2 p-3 transition-colors sm:rounded-3xl sm:p-5 ${arenaThemeClass}`}
    >
      <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-[#FFFDF8] sm:text-xs">
        <span className="truncate rounded-xl border border-[#1E2433] bg-[#2E6F40] px-2.5 py-1">
          {p1Name.split(' ')[0]}: {p1Wins}
        </span>
        <span className="font-hand text-base text-[#FFFDF8] sm:text-lg">School Bench</span>
        <span className="truncate rounded-xl border border-[#1E2433] bg-[#D95D39] px-2.5 py-1">
          {p2Name.split(' ')[0]}: {p2Wins}
        </span>
      </div>

      {/* Duel Thumbs */}
      <div className="relative my-3 flex h-36 items-end justify-center gap-8 sm:my-5 sm:h-44 sm:gap-14">
        {/* Player 1 Stylized Thumb */}
        <motion.div
          animate={getThumbMotion(p1Posture, true)}
          transition={{ type: 'spring', stiffness: 320, damping: 18 }}
          className="flex flex-col items-center"
        >
          <div className="relative flex h-24 w-14 flex-col items-center rounded-t-full border-2 border-[#1E2433] bg-[#2E6F40] pt-2.5 shadow-md sm:h-28 sm:w-16 sm:pt-3">
            <div className="h-6 w-9 rounded-t-full border-2 border-[#1E2433]/40 bg-[#FAF7F0]/90 sm:h-7 sm:w-10" />
            <span className="mt-3 text-[10px] font-bold uppercase text-white sm:mt-4 sm:text-xs">
              {p1Posture}
            </span>
          </div>
          <span className="mt-1 rounded-full bg-[#FFFDF8] px-2.5 py-0.5 text-[10px] font-bold text-[#1E2433] sm:text-[11px]">
            {p1Name.split(' ')[0]}
          </span>
        </motion.div>

        {/* Player 2 Stylized Thumb */}
        <motion.div
          animate={getThumbMotion(p2Posture, false)}
          transition={{ type: 'spring', stiffness: 320, damping: 18 }}
          className="flex flex-col items-center"
        >
          <div className="relative flex h-24 w-14 flex-col items-center rounded-t-full border-2 border-[#1E2433] bg-[#D95D39] pt-2.5 shadow-md sm:h-28 sm:w-16 sm:pt-3">
            <div className="h-6 w-9 rounded-t-full border-2 border-[#1E2433]/40 bg-[#FAF7F0]/90 sm:h-7 sm:w-10" />
            <span className="mt-3 text-[10px] font-bold uppercase text-white sm:mt-4 sm:text-xs">
              {p2Posture}
            </span>
          </div>
          <span className="mt-1 rounded-full bg-[#FFFDF8] px-2.5 py-0.5 text-[10px] font-bold text-[#1E2433] sm:text-[11px]">
            {p2Name.split(' ')[0]}
          </span>
        </motion.div>
      </div>

      {/* Pin Hold & Escape Meters */}
      {isPinHold ? (
        <div
          data-testid="thumb-pin-meter"
          className="space-y-1.5 rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] p-2.5 sm:p-3"
        >
          <div>
            <div className="mb-0.5 flex justify-between text-[11px] font-bold text-[#D95D39]">
              <span>1... 2... 3... PIN COUNT</span>
              <span>{Math.round(pinProgress)}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full border border-[#1E2433]/20 bg-[#FAF7F0]">
              <div
                className="h-full bg-[#D95D39] transition-all duration-75"
                style={{ width: `${pinProgress}%` }}
              />
            </div>
          </div>

          <div>
            <div className="mb-0.5 flex justify-between text-[11px] font-bold text-[#2E6F40]">
              <span>ESCAPE METER</span>
              <span>{Math.round(escapeProgress)}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full border border-[#1E2433]/20 bg-[#FAF7F0]">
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
