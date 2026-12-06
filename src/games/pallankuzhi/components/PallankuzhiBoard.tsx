import { motion } from 'framer-motion';
import { isPitOwnedByTurn } from '../engine';
import type { BoardThemeId } from '../../../utils/boardThemes';

interface PallankuzhiBoardProps {
  pits: number[];
  stores: [number, number];
  currentTurn: 0 | 1;
  activePit: number | null;
  mySide: 0 | 1 | null;
  p1Name: string;
  p2Name: string;
  animating: boolean;
  themeId?: BoardThemeId;
  onPickPit: (pitIndex: number) => void;
}

function ManjadiSeeds({ count }: { count: number }) {
  const visible = Math.min(count, 10);
  return (
    <div className="flex max-w-[38px] flex-wrap items-center justify-center gap-0.5">
      {Array.from({ length: visible }).map((_, i) => (
        <span
          key={i}
          className="h-2 w-2 rounded-full bg-gradient-to-br from-[#EF4444] via-[#B91C1C] to-[#7F1D1D] shadow-[inset_0_1px_1px_rgba(255,255,255,0.45)]"
        />
      ))}
    </div>
  );
}

export function PallankuzhiBoard({
  pits,
  stores,
  currentTurn,
  activePit,
  mySide,
  p1Name,
  p2Name,
  animating,
  themeId = 'wood',
  onPickPit,
}: PallankuzhiBoardProps) {
  // Top row displays P2 pits right-to-left: [13, 12, 11, 10, 9, 8, 7]
  const topRowIndices = [13, 12, 11, 10, 9, 8, 7];
  // Bottom row displays P1 pits left-to-right: [0, 1, 2, 3, 4, 5, 6]
  const bottomRowIndices = [0, 1, 2, 3, 4, 5, 6];

  const renderPit = (idx: number) => {
    const count = pits[idx] ?? 0;
    const isMyPit = mySide !== null && isPitOwnedByTurn(idx, mySide);
    const canTap =
      !animating && mySide === currentTurn && isMyPit && count > 0;
    const isHighlighted = activePit === idx;

    return (
      <motion.button
        key={idx}
        type="button"
        disabled={!canTap}
        whileTap={canTap ? { scale: 0.92 } : undefined}
        onClick={() => onPickPit(idx)}
        data-pit-index={idx}
        aria-label={`Pit ${idx + 1} with ${count} seeds`}
        className={`relative flex aspect-square min-h-[44px] w-full flex-col items-center justify-center rounded-full border-2 p-1 transition select-none touch-manipulation ${
          isHighlighted
            ? 'border-[#E5A93B] bg-[#5C3A1E] ring-4 ring-[#E5A93B]/60'
            : canTap
              ? 'border-[#FBBF24] bg-[#523318] shadow-[0_0_12px_rgba(251,191,36,0.45)] hover:border-[#FDE68A] hover:bg-[#5E3A1B]'
              : 'border-[#3A220F] bg-[#432913]/90 opacity-85'
        }`}
        style={{
          boxShadow: 'inset 0 4px 10px rgba(0,0,0,0.48)',
        }}
      >
        <ManjadiSeeds count={count} />
        <span className="mt-0.5 rounded-full bg-[#FAF7F0]/90 px-1.5 text-[10px] font-bold text-[#1E2433] shadow-xs">
          {count}
        </span>
      </motion.button>
    );
  };

  const boardGradient =
    themeId === 'leaf'
      ? 'linear-gradient(145deg, #166534 0%, #14532d 50%, #064e3b 100%)'
      : themeId === 'neon'
        ? 'linear-gradient(145deg, #0f172a 0%, #1e1b4b 55%, #090d16 100%)'
        : 'linear-gradient(145deg, #8B5A2B 0%, #6F451E 50%, #5B3716 100%)';

  return (
    <div
      data-board-theme={themeId}
      className="rounded-3xl border-2 border-[#1E2433] p-3 shadow-[0_8px_0_#1E2433] sm:p-5"
      style={{
        background: boardGradient,
      }}
    >
      {/* Top Player Label */}
      <div className="mb-2 flex items-center justify-between px-1 text-xs font-bold text-[#FDF5E2]">
        <span className="inline-flex items-center gap-1.5">
          {currentTurn === 1 ? '👉 ' : ''}
          {p2Name} {mySide === 1 ? '(നിങ്ങളുടെ കുഴികൾ)' : '(Opponent Top)'}
        </span>
        <span className="rounded-full bg-[#3A220F]/65 px-2.5 py-0.5 font-hand text-base text-[#E5A93B]">
          Store: {stores[1]}
        </span>
      </div>

      {/* Board Body: Left Store (P2) | 2x7 Pits | Right Store (P1) */}
      <div className="grid grid-cols-[44px_1fr_44px] items-stretch gap-2 sm:grid-cols-[58px_1fr_58px] sm:gap-3">
        {/* Player 2 Side Store */}
        <div
          className="flex flex-col items-center justify-center rounded-2xl border-2 border-[#3A220F] bg-[#432913] p-1 text-center"
          style={{ boxShadow: 'inset 0 4px 12px rgba(0,0,0,0.5)' }}
        >
          <span className="text-[10px] font-bold uppercase text-[#E5A93B]/80">P2</span>
          <span className="font-hand text-2xl font-bold text-[#FAF7F0]">
            {stores[1]}
          </span>
          <span className="mt-1 h-2.5 w-2.5 rounded-full bg-[#DC2626]" />
        </div>

        {/* 14 Pits */}
        <div className="space-y-2.5 sm:space-y-3">
          <div className="grid grid-cols-7 gap-1 sm:gap-2">
            {topRowIndices.map(renderPit)}
          </div>
          <div className="h-0.5 rounded-full bg-[#3A220F]/55" />
          <div className="grid grid-cols-7 gap-1 sm:gap-2">
            {bottomRowIndices.map(renderPit)}
          </div>
        </div>

        {/* Player 1 Side Store */}
        <div
          className="flex flex-col items-center justify-center rounded-2xl border-2 border-[#3A220F] bg-[#432913] p-1 text-center"
          style={{ boxShadow: 'inset 0 4px 12px rgba(0,0,0,0.5)' }}
        >
          <span className="text-[10px] font-bold uppercase text-[#E5A93B]/80">P1</span>
          <span className="font-hand text-2xl font-bold text-[#FAF7F0]">
            {stores[0]}
          </span>
          <span className="mt-1 h-2.5 w-2.5 rounded-full bg-[#DC2626]" />
        </div>
      </div>

      {/* Bottom Player Label */}
      <div className="mt-2 flex items-center justify-between px-1 text-xs font-bold text-[#FDF5E2]">
        <span className="inline-flex items-center gap-1.5">
          {currentTurn === 0 ? '👉 ' : ''}
          {p1Name} {mySide === 0 ? '(നിങ്ങളുടെ കുഴികൾ — ഇവിടെ തൊടുക)' : '(Bottom Side)'}
        </span>
        <span className="rounded-full bg-[#3A220F]/65 px-2.5 py-0.5 font-hand text-base text-[#E5A93B]">
          Store: {stores[0]}
        </span>
      </div>
    </div>
  );
}
