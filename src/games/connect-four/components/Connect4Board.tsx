import { motion } from 'framer-motion';
import { ArrowDown } from 'lucide-react';
import { COLS, findAvailableRow, ROWS } from '../engine';
import type { DiscMark } from '../types';
import type { BoardThemeId } from '../../../utils/boardThemes';

interface Connect4BoardProps {
  board: DiscMark[];
  winningCells: number[];
  lastDropIndex: number | null;
  isMyTurn: boolean;
  activeColor: 1 | 2;
  themeId?: BoardThemeId;
  onDropColumn: (col: number) => void;
}

export function Connect4Board({
  board,
  winningCells,
  lastDropIndex,
  isMyTurn,
  activeColor,
  themeId = 'wood',
  onDropColumn,
}: Connect4BoardProps) {
  const winSet = new Set(winningCells);
  const frameBg =
    themeId === 'leaf'
      ? 'linear-gradient(155deg, #2E6F40 0%, #1F5130 60%, #163B22 100%)'
      : themeId === 'neon'
        ? 'linear-gradient(155deg, #1E293B 0%, #0F172A 60%, #090D16 100%)'
        : 'linear-gradient(155deg, #255A9C 0%, #1D4E89 60%, #163C6B 100%)';

  return (
    <div
      data-testid="connect4-board"
      data-board-theme={themeId}
      className="mx-auto w-full max-w-[332px] space-y-1.5 sm:max-w-[490px] sm:space-y-2"
    >
      {/* Top Drop Buttons Row */}
      <div className="grid grid-cols-7 gap-1 px-1.5 sm:gap-2 sm:px-3">
        {Array.from({ length: COLS }).map((_, col) => {
          const canDrop = isMyTurn && findAvailableRow(board, col) !== -1;
          return (
            <button
              key={col}
              type="button"
              disabled={!canDrop}
              onClick={() => onDropColumn(col)}
              aria-label={`Drop disc in column ${col + 1}`}
              className={`flex min-h-[34px] items-center justify-center rounded-xl border-2 transition sm:min-h-[44px] ${
                canDrop
                  ? activeColor === 1
                    ? 'border-[#1E2433] bg-[#FCECE7] text-[#D95D39] hover:bg-[#D95D39] hover:text-white active:scale-95'
                    : 'border-[#1E2433] bg-[#FDF5E2] text-[#9B6B0D] hover:bg-[#E5A93B] hover:text-[#1E2433] active:scale-95'
                  : 'border-[#1E2433]/10 bg-[#FAF7F0] text-[#1E2433]/25'
              }`}
            >
              <ArrowDown className="h-4 w-4" />
            </button>
          );
        })}
      </div>

      {/* Upright Wooden / Ink Frame */}
      <div
        className={`rounded-2xl border-2 p-2 shadow-[0_6px_0_#1E2433] sm:rounded-3xl sm:p-3.5 ${
          themeId === 'neon' ? 'border-[#22D3EE]' : 'border-[#1E2433]'
        }`}
        style={{ background: frameBg }}
      >
        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {Array.from({ length: ROWS }).map((_, r) =>
            Array.from({ length: COLS }).map((__, c) => {
              const idx = r * COLS + c;
              const cell = board[idx] ?? 0;
              const isWin = winSet.has(idx);
              const isNew = lastDropIndex === idx;
              const colOpen = isMyTurn && findAvailableRow(board, c) !== -1;

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={!colOpen}
                  onClick={() => onDropColumn(c)}
                  aria-label={`Column ${c + 1} row ${r + 1}`}
                  className="relative flex aspect-square w-full items-center justify-center rounded-full border-2 border-[#123057] bg-[#FAF7F0] p-1 shadow-[inset_0_4px_8px_rgba(18,48,87,0.35)] touch-manipulation"
                >
                  {cell !== 0 ? (
                    <motion.div
                      initial={isNew ? { y: -(r + 1) * 44, scale: 0.9 } : false}
                      animate={{ y: 0, scale: 1 }}
                      transition={{ type: 'spring', stiffness: 320, damping: 20 }}
                      className={`h-full w-full rounded-full border-2 shadow-inner ${
                        cell === 1
                          ? 'border-[#96361A] bg-gradient-to-br from-[#EE7B5A] via-[#D95D39] to-[#B54322]'
                          : 'border-[#9B6B0D] bg-gradient-to-br from-[#F7CD6B] via-[#E5A93B] to-[#C2851D]'
                      } ${isWin ? 'ring-4 ring-white shadow-[0_0_16px_rgba(255,255,255,0.9)]' : ''}`}
                    />
                  ) : null}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
