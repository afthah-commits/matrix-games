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
  flagMode: boolean;
  flaggedIndices: Set<number>;
  boardBg?: string;
  boardBorder?: string;
  onCellTap: (index: number) => void;
}

export function MinefieldBoard({
  cells,
  gridSize,
  isMyTurn,
  flagMode,
  flaggedIndices,
  boardBg = 'notebook-grid',
  boardBorder = 'border-[#1E2433]',
  onCellTap,
}: MinefieldBoardProps) {
  return (
    <div
      data-testid="minesweeper-board"
      className={`mx-auto w-full max-w-[285px] rounded-3xl border-2 p-2 shadow-[0_6px_0_#1E2433] sm:max-w-[440px] sm:p-4 ${boardBg} ${boardBorder}`}
    >
      <div
        className="grid gap-1"
        style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }}
      >
        {cells.map((cell, idx) => {
          const isFlagged = !cell.revealed && flaggedIndices.has(idx);
          const canClick = !cell.revealed && (flagMode || (isMyTurn && !isFlagged));
          return (
            <button
              key={idx}
              type="button"
              data-testid={`mine-cell-${idx}`}
              disabled={!canClick}
              onClick={() => onCellTap(idx)}
              className={`flex aspect-square min-h-[26px] items-center justify-center rounded-md border font-display text-[11px] font-bold transition select-none touch-manipulation sm:min-h-[32px] sm:text-sm ${
                cell.revealed
                  ? cell.bomb
                    ? 'border-[#D95D39] bg-[#FCECE7]'
                    : 'border-[#1D4E89]/15 bg-white'
                  : isFlagged
                    ? 'border-[#D99B26] bg-[#FDF5E2]'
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
              ) : isFlagged ? (
                <span className="text-xs leading-none sm:text-sm">🚩</span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
