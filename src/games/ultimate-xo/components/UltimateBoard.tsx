import { motion } from 'framer-motion';
import type { BoardThemeId } from '../../../utils/boardThemes';
import type { CellMark, MiniStatus } from '../types';

interface UltimateBoardProps {
  cells: CellMark[];
  miniWinners: MiniStatus[];
  activeBoard: number | null;
  winningBoards: number[];
  lastMove: { boardIdx: number; cellIdx: number } | null;
  isMyTurn: boolean;
  themeId?: BoardThemeId;
  onPlayCell: (boardIdx: number, cellIdx: number) => void;
}

export function UltimateBoard({
  cells,
  miniWinners,
  activeBoard,
  winningBoards,
  lastMove,
  isMyTurn,
  themeId = 'leaf',
  onPlayCell,
}: UltimateBoardProps) {
  const winSet = new Set(winningBoards || []);

  const frameClass =
    themeId === 'neon'
      ? 'border-cyan-400/60 bg-slate-950 shadow-[0_6px_0_#0f172a]'
      : themeId === 'wood'
        ? 'border-[#5c2d0c] bg-[#FFF8EB] shadow-[0_6px_0_#451a03]'
        : 'notebook-grid border-[#1E2433] shadow-[0_6px_0_#1E2433]';

  return (
    <div
      data-testid="ultimate-xo-board"
      className={`mx-auto w-full max-w-[355px] rounded-2xl border-2 p-2 transition-colors sm:max-w-[450px] sm:rounded-3xl sm:p-3.5 ${frameClass}`}
    >
      <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5">
        {Array.from({ length: 9 }).map((_, bIdx) => {
          const miniStatus = miniWinners?.[bIdx] ?? 0;
          const isTarget =
            miniStatus === 0 && (activeBoard === null || activeBoard === bIdx);
          const isMetaWin = winSet.has(bIdx);

          return (
            <div
              key={bIdx}
              data-testid={`uxo-mini-${bIdx}`}
              data-target={isTarget ? 'true' : 'false'}
              className={`relative min-w-0 rounded-xl border-2 p-1 transition sm:rounded-2xl sm:p-1.5 ${
                isMetaWin
                  ? 'border-[#2E6F40] bg-[#E8F3EB] ring-2 ring-[#2E6F40]/50'
                  : isTarget && isMyTurn
                    ? 'border-[#E5A93B] bg-[#FDF5E2] ring-2 ring-[#E5A93B] shadow-[0_0_12px_rgba(229,169,59,0.55)]'
                    : isTarget
                      ? 'border-[#1D4E89]/55 bg-white/95'
                      : themeId === 'neon'
                        ? 'border-slate-800 bg-slate-900/70 opacity-75'
                        : 'border-[#1E2433]/15 bg-[#FAF7F0]/75 opacity-80'
              }`}
            >
              <div className="grid grid-cols-3 gap-0.5 sm:gap-1">
                {Array.from({ length: 9 }).map((__, cIdx) => {
                  const val = cells?.[bIdx * 9 + cIdx] ?? 0;
                  const canTap = isMyTurn && isTarget && val === 0 && miniStatus === 0;
                  const isLast =
                    lastMove?.boardIdx === bIdx && lastMove?.cellIdx === cIdx;

                  return (
                    <button
                      key={cIdx}
                      type="button"
                      data-testid={`uxo-cell-${bIdx}-${cIdx}`}
                      disabled={!canTap}
                      onClick={() => onPlayCell(bIdx, cIdx)}
                      aria-label={`Board ${bIdx + 1} cell ${cIdx + 1}`}
                      className={`flex aspect-square min-h-[20px] min-w-0 items-center justify-center rounded border font-hand text-sm font-bold transition select-none touch-manipulation sm:rounded-md sm:text-lg ${
                        isLast
                          ? 'border-[#1E2433]/55 bg-[#FDF5E2] ring-1 ring-[#E5A93B]'
                          : canTap
                            ? 'border-[#1D4E89]/30 bg-white hover:border-[#E5A93B] hover:bg-[#FDF5E2] active:scale-95'
                            : themeId === 'neon'
                              ? 'border-slate-700/60 bg-slate-900/80'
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
                  className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-xl bg-[#FFFDF8]/85 backdrop-blur-[1px] sm:rounded-2xl"
                >
                  {miniStatus === 1 ? (
                    <span className="font-hand text-4xl font-bold text-[#1D4E89] sm:text-5xl">
                      X
                    </span>
                  ) : miniStatus === 2 ? (
                    <span className="font-hand text-4xl font-bold text-[#D95D39] sm:text-5xl">
                      O
                    </span>
                  ) : (
                    <span className="font-display text-xs font-bold text-[#1E2433]/65 sm:text-sm">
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
