import { motion } from 'framer-motion';
import type { SosGameState } from '../types';

interface SosBoardProps {
  gameState: SosGameState;
  isMyTurn: boolean;
  onPlaceCell: (r: number, c: number) => void;
}

export function SosBoard({ gameState, isMyTurn, onPlaceCell }: SosBoardProps) {
  const n = gameState.settings.gridSize;
  const cells = gameState.cells || {};
  const lines = gameState.lines || [];

  return (
    <div className="notebook-grid relative mx-auto w-full max-w-[490px] rounded-3xl border-2 border-[#1E2433] p-3 shadow-[0_8px_0_#1E2433] sm:p-4">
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
              const meta = cell ? gameState.playerMeta[cell.playerId] : null;
              const isLast = gameState.lastCellKey === key;

              return (
                <button
                  key={key}
                  type="button"
                  disabled={!isMyTurn || Boolean(cell)}
                  onClick={() => onPlaceCell(r, c)}
                  className={`flex items-center justify-center rounded-lg border transition select-none touch-manipulation ${
                    cell
                      ? isLast
                        ? 'border-[#1E2433]/40 bg-white'
                        : 'border-[#1D4E89]/15 bg-white/80'
                      : isMyTurn
                        ? 'border-[#1D4E89]/20 bg-[#FAF7F0]/70 hover:border-[#1D4E89] hover:bg-[#E7F0FA]/55 active:scale-95'
                        : 'border-[#1D4E89]/10 bg-[#FAF7F0]/50'
                  }`}
                >
                  {cell ? (
                    <motion.span
                      initial={{ scale: 0.4, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="font-hand font-bold leading-none"
                      style={{
                        color: meta?.penColor ?? '#1D4E89',
                        fontSize: n === 10 ? '1.15rem' : n === 8 ? '1.45rem' : '1.85rem',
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
              strokeOpacity={0.82}
            />
          ))}
        </svg>
      </div>
    </div>
  );
}
