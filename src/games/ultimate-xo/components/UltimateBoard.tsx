import { motion } from 'framer-motion';
import type { CellMark, MiniStatus } from '../types';

interface UltimateBoardProps {
  cells: CellMark[];
  miniWinners: MiniStatus[];
  activeBoard: number | null;
  winningBoards: number[];
  lastMove: { boardIdx: number; cellIdx: number } | null;
  isMyTurn: boolean;
  onPlayCell: (boardIdx: number, cellIdx: number) => void;
}

export function UltimateBoard({
  cells,
  miniWinners,
  activeBoard,
  winningBoards,
  lastMove,
  isMyTurn,
  onPlayCell,
}: UltimateBoardProps) {
  const winSet = new Set(winningBoards);

  return (
    <div className="notebook-grid mx-auto w-full max-w-[500px] rounded-3xl border-2 border-[#1E2433] p-2.5 shadow-[0_8px_0_#1E2433] sm:p-4">
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {Array.from({ length: 9 }).map((_, bIdx) => {
          const miniStatus = miniWinners[bIdx];
          const isTarget =
            miniStatus === 0 && (activeBoard === null || activeBoard === bIdx);
          const isMetaWin = winSet.has(bIdx);

          return (
            <div
              key={bIdx}
              className={`relative rounded-2xl border-2 p-1.5 transition sm:p-2 ${
                isMetaWin
                  ? 'border-[#2E6F40] bg-[#E8F3EB] ring-2 ring-[#2E6F40]/40'
                  : isTarget && isMyTurn
                    ? 'border-[#E5A93B] bg-[#FDF5E2]/80 ring-2 ring-[#E5A93B]/60'
                    : isTarget
                      ? 'border-[#1D4E89]/45 bg-white/90'
                      : 'border-[#1E2433]/15 bg-[#FAF7F0]/75 opacity-85'
              }`}
            >
              <div className="grid grid-cols-3 gap-1">
                {Array.from({ length: 9 }).map((__, cIdx) => {
                  const val = cells[bIdx * 9 + cIdx] ?? 0;
                  const canTap = isMyTurn && isTarget && val === 0 && miniStatus === 0;
                  const isLast =
                    lastMove?.boardIdx === bIdx && lastMove?.cellIdx === cIdx;

                  return (
                    <button
                      key={cIdx}
                      type="button"
                      disabled={!canTap}
                      onClick={() => onPlayCell(bIdx, cIdx)}
                      aria-label={`Board ${bIdx + 1} cell ${cIdx + 1}`}
                      className={`flex aspect-square min-h-[24px] items-center justify-center rounded-md border font-hand text-base font-bold transition select-none touch-manipulation sm:text-xl ${
                        isLast
                          ? 'border-[#1E2433]/45 bg-[#FDF5E2]'
                          : canTap
                            ? 'border-[#1D4E89]/25 bg-white hover:border-[#E5A93B] hover:bg-[#FDF5E2]'
                            : 'border-[#1D4E89]/10 bg-white/75'
                      }`}
                    >
                      {val === 1 ? (
                        <span className="text-[#1D4E89]">X</span>
                      ) : val === 2 ? (
                        <span className="text-[#D95D39]">O</span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {/* Won / Draw Overlay Stamp */}
              {miniStatus !== 0 ? (
                <motion.div
                  initial={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-2xl bg-[#FFFDF8]/80 backdrop-blur-[1px]"
                >
                  {miniStatus === 1 ? (
                    <span className="font-hand text-5xl font-bold text-[#1D4E89] sm:text-6xl">
                      X
                    </span>
                  ) : miniStatus === 2 ? (
                    <span className="font-hand text-5xl font-bold text-[#D95D39] sm:text-6xl">
                      O
                    </span>
                  ) : (
                    <span className="font-display text-sm font-bold text-[#1E2433]/60">
                      TIE
                    </span>
                  )}
                </motion.div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
