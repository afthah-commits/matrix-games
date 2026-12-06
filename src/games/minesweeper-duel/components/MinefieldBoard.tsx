import { motion } from 'framer-motion';
import type { MineCell, MinesweeperGridSize } from '../types';

const NUMBER_COLORS: Record<number, string> = {
  1: '#1D4E89',
  2: '#2E6F40',
  3: '#D95D39',
  4: '#7B4B94',
  5: '#9B6B0D',
  6: '#0E7490',
  7: '#1E2433',
  8: '#6D5D4B',
};

interface MinefieldBoardProps {
  cells: MineCell[];
  gridSize: MinesweeperGridSize;
  isMyTurn: boolean;
  onRevealCell: (index: number) => void;
}

export function MinefieldBoard({
  cells,
  gridSize,
  isMyTurn,
  onRevealCell,
}: MinefieldBoardProps) {
  return (
    <div className="notebook-grid mx-auto w-full max-w-[490px] rounded-3xl border-2 border-[#1E2433] p-2.5 shadow-[0_8px_0_#1E2433] sm:p-4">
      <div
        className="grid gap-1"
        style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }}
      >
        {cells.map((cell, idx) => {
          const canClick = isMyTurn && !cell.revealed;
          return (
            <button
              key={idx}
              type="button"
              disabled={!canClick}
              onClick={() => onRevealCell(idx)}
              className={`flex aspect-square min-h-[30px] items-center justify-center rounded-md border font-display text-xs font-bold transition select-none touch-manipulation sm:text-sm ${
                cell.revealed
                  ? cell.bomb
                    ? 'border-[#D95D39] bg-[#FCECE7]'
                    : 'border-[#1D4E89]/15 bg-white'
                  : canClick
                    ? 'border-[#1E2433]/25 bg-[#EADFC8] shadow-[inset_0_-2px_0_rgba(30,36,51,0.16)] hover:bg-[#DFD0B1] active:scale-95'
                    : 'border-[#1E2433]/15 bg-[#EADFC8]/70'
              }`}
            >
              {cell.revealed ? (
                cell.bomb ? (
                  <motion.span
                    initial={{ scale: 1.6, rotate: -12 }}
                    animate={{ scale: 1, rotate: 0 }}
                    className="text-sm leading-none sm:text-base"
                  >
                    💥
                  </motion.span>
                ) : cell.adjacent > 0 ? (
                  <span style={{ color: NUMBER_COLORS[cell.adjacent] ?? '#1E2433' }}>
                    {cell.adjacent}
                  </span>
                ) : null
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
