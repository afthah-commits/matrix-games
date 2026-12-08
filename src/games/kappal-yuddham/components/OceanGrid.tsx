import { motion } from 'framer-motion';
import { isShipSunk } from '../engine';
import type { KappalGridSize, PlacedShip } from '../types';

interface OceanGridProps {
  gridSize: KappalGridSize;
  ships: PlacedShip[];
  shotsReceived: Record<string, 'hit' | 'miss'>;
  hideShips: boolean;
  interactive: boolean;
  title: string;
  onCellClick: (r: number, c: number) => void;
}

export function OceanGrid({
  gridSize,
  ships,
  shotsReceived,
  hideShips,
  interactive,
  title,
  onCellClick,
}: OceanGridProps) {
  const shipCellMap = new Map<string, PlacedShip>();
  const safeShips = ships ?? [];
  const safeShots = shotsReceived ?? {};
  safeShips.forEach((ship) => {
    (ship.cells ?? []).forEach((cell) => shipCellMap.set(cell, ship));
  });

  return (
    <div
      data-testid={hideShips ? 'kappal-radar-grid' : 'kappal-fleet-grid'}
      className="mx-auto w-full max-w-[266px] rounded-2xl border-2 border-[#1E2433] bg-[#EFF6FC] p-2 shadow-[0_5px_0_#1E2433] sm:max-w-none sm:rounded-3xl sm:p-4"
    >
      <div className="mb-1.5 flex items-center justify-between sm:mb-2.5">
        <h4 className="font-display text-xs font-bold text-[#1D4E89] sm:text-base">
          {title}
        </h4>
        <span className="text-[11px] font-bold text-[#1E2433]/65">
          {safeShips.filter((s) => !isShipSunk(s, safeShots)).length}/{safeShips.length} Afloat
        </span>
      </div>

      {/* Column Headers */}
      <div
        className="mb-1 grid gap-1 pl-5 text-center text-[10px] font-bold text-[#1D4E89]/70"
        style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: gridSize }).map((_, c) => (
          <span key={c}>{String.fromCharCode(65 + c)}</span>
        ))}
      </div>

      <div className="space-y-1">
        {Array.from({ length: gridSize }).map((_, r) => (
          <div key={r} className="flex items-center gap-1">
            <span className="w-4 text-right text-[10px] font-bold text-[#1D4E89]/70">
              {r + 1}
            </span>
            <div
              className="grid flex-1 gap-1"
              style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: gridSize }).map((__, c) => {
                const key = `${r}:${c}`;
                const shot = safeShots[key];
                const ship = shipCellMap.get(key);
                const sunk = ship ? isShipSunk(ship, safeShots) : false;
                const showShip = Boolean(ship) && (!hideShips || sunk);
                const disabled = !interactive || Boolean(shot && hideShips);

                return (
                  <button
                    key={key}
                    type="button"
                    disabled={disabled}
                    onClick={() => onCellClick(r, c)}
                    data-kappal-cell={key}
                    data-shot={shot ?? 'empty'}
                    className={`flex aspect-square min-h-[28px] items-center justify-center rounded-lg border text-sm font-bold transition select-none touch-manipulation sm:min-h-[34px] ${
                      shot === 'hit'
                        ? 'border-[#D95D39] bg-[#FCECE7]'
                        : shot === 'miss'
                          ? 'border-[#1D4E89]/30 bg-[#DCEAF8]'
                          : showShip
                            ? 'border-[#1E2433] bg-[#C89B6E]/65'
                            : interactive
                              ? 'border-[#1D4E89]/25 bg-white/85 hover:border-[#D95D39] hover:bg-[#FDF5E2]'
                              : 'border-[#1D4E89]/15 bg-white/70'
                    }`}
                  >
                    {shot === 'hit' ? (
                      <motion.span
                        initial={{ scale: 1.5 }}
                        animate={{ scale: 1 }}
                        className="text-base leading-none"
                      >
                        {sunk ? '🔥' : '💥'}
                      </motion.span>
                    ) : shot === 'miss' ? (
                      <motion.span
                        initial={{ scale: 0.5, opacity: 0.4 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="text-sm leading-none"
                      >
                        🌊
                      </motion.span>
                    ) : showShip ? (
                      <span className="text-xs">⛵</span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
