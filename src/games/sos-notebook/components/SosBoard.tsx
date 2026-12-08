import { motion } from 'framer-motion';
import type { BoardThemeId } from '../../../utils/boardThemes';
import type { SosGameState } from '../types';

interface SosBoardProps {
  gameState: SosGameState;
  isMyTurn: boolean;
  themeId?: BoardThemeId;
  onPlaceCell: (r: number, c: number) => void;
}

export function SosBoard({
  gameState,
  isMyTurn,
  themeId = 'leaf',
  onPlaceCell,
}: SosBoardProps) {
  const n = gameState.settings.gridSize;
  const cells = gameState.cells || {};
  const lines = gameState.lines || [];

  const frameClass =
    themeId === 'neon'
      ? 'border-cyan-400/60 bg-slate-950 shadow-[0_6px_0_#0f172a]'
      : themeId === 'wood'
        ? 'border-[#5c2d0c] bg-[#FFF8EB] shadow-[0_6px_0_#451a03]'
        : 'notebook-grid border-[#1E2433] shadow-[0_6px_0_#1E2433]';

  return (
    <div
      data-testid="sos-board"
      className={`relative mx-auto w-full max-w-[310px] rounded-2xl border-2 p-1.5 transition-colors sm:max-w-[430px] sm:rounded-3xl sm:p-3.5 ${frameClass}`}
    >
      <div className="relative aspect-square w-full">
        {/* Cells Grid */}
        <div
          className="grid h-full w-full gap-1"
          style={{
            gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${n}, minmax(0, 1fr))`,
          }}
        >
          {Array.from({ length: n }).map((_, r) =>
            Array.from({ length: n }).map((__, c) => {
              const key = `${r}:${c}`;
              const cell = cells[key];
              const meta = cell ? gameState.playerMeta?.[cell.playerId] : null;
              const isLast = gameState.lastCellKey === key;

              const cellClass = cell
                ? themeId === 'neon'
                  ? isLast
                    ? 'border-cyan-300 bg-slate-800'
                    : 'border-slate-700 bg-slate-900'
                  : isLast
                    ? 'border-[#1E2433]/50 bg-white ring-1 ring-[#E5A93B]'
                    : 'border-[#1D4E89]/15 bg-white/85'
                : themeId === 'neon'
                  ? isMyTurn
                    ? 'border-cyan-500/25 bg-slate-900/75 hover:border-cyan-300 active:scale-95'
                    : 'border-slate-800 bg-slate-900/50'
                  : isMyTurn
                    ? 'border-[#1D4E89]/25 bg-[#FAF7F0]/80 hover:border-[#1D4E89] hover:bg-[#E7F0FA]/60 active:scale-95'
                    : 'border-[#1D4E89]/10 bg-[#FAF7F0]/50';

              return (
                <button
                  key={key}
                  type="button"
                  data-testid={`sos-cell-${r}-${c}`}
                  disabled={!isMyTurn || Boolean(cell)}
                  onClick={() => onPlaceCell(r, c)}
                  className={`flex min-w-0 items-center justify-center rounded-md border transition select-none touch-manipulation sm:rounded-lg ${cellClass}`}
                >
                  {cell ? (
                    <motion.span
                      initial={{ scale: 0.4, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="font-hand font-bold leading-none"
                      style={{
                        color:
                          themeId === 'neon'
                            ? cell.letter === 'S'
                              ? '#38bdf8'
                              : '#fb7185'
                            : (meta?.penColor ?? '#1D4E89'),
                        fontSize: n === 10 ? '1rem' : n === 8 ? '1.25rem' : '1.6rem',
                      }}
                    >
                      {cell.letter}
                    </motion.span>
                  ) : null}
                </button>
              );
            })
          )}
        </div>

        {/* SVG Strike-Through Overlay for completed SOS lines */}
        <svg
          viewBox={`0 0 ${n * 100} ${n * 100}`}
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          {lines.map((line) => (
            <motion.line
              key={line.id}
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.25 }}
              x1={line.c1 * 100 + 50}
              y1={line.r1 * 100 + 50}
              x2={line.c3 * 100 + 50}
              y2={line.r3 * 100 + 50}
              stroke={line.colorHex}
              strokeWidth={n === 10 ? 11 : 9}
              strokeLinecap="round"
              strokeOpacity={0.85}
            />
          ))}
        </svg>
      </div>
    </div>
  );
}
