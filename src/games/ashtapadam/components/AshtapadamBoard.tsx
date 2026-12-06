import { motion } from 'framer-motion';
import { getCoordForStep, SAFE_COORDS } from '../engine';
import type { AshtapadamGameState } from '../types';
import type { BoardThemeId } from '../../../utils/boardThemes';

interface AshtapadamBoardProps {
  gameState: AshtapadamGameState;
  movableTokenIds: number[];
  myPlayerId: string;
  themeId?: BoardThemeId;
  onMoveToken: (tokenId: number) => void;
}

export function AshtapadamBoard({
  gameState,
  movableTokenIds,
  myPlayerId,
  themeId = 'wood',
  onMoveToken,
}: AshtapadamBoardProps) {
  const movableSet = new Set(movableTokenIds);

  // Group all tokens onto their board coordinates
  const cellTokens = new Map<
    string,
    Array<{ playerId: string; tokenId: number; colorHex: string; step: number }>
  >();

  gameState.activePlayerIds.forEach((pid) => {
    const meta = gameState.playerMeta[pid];
    const list = gameState.tokens[pid] || [];
    list.forEach((token) => {
      const [r, c] = getCoordForStep(meta.slotIndex, token.step);
      const key = `${r}:${c}`;
      const arr = cellTokens.get(key) ?? [];
      arr.push({
        playerId: pid,
        tokenId: token.id,
        colorHex: meta.colorHex,
        step: token.step,
      });
      cellTokens.set(key, arr);
    });
  });

  const boardSurfaceClass =
    themeId === 'leaf'
      ? 'border-[#166534] bg-[#ECFDF5]'
      : themeId === 'neon'
        ? 'border-[#22D3EE] bg-[#0F172A]'
        : 'border-[#1E2433] bg-[#F5ECD7]';

  return (
    <div
      data-board-theme={themeId}
      className={`mx-auto w-full max-w-[460px] rounded-3xl border-2 p-3 shadow-[0_8px_0_#1E2433] sm:p-4 ${boardSurfaceClass}`}
    >
      <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
        {Array.from({ length: 5 }).map((_, r) =>
          Array.from({ length: 5 }).map((__, c) => {
            const key = `${r}:${c}`;
            const isGoal = r === 2 && c === 2;
            const isSafe = SAFE_COORDS.has(key);
            const items = cellTokens.get(key) ?? [];

            return (
              <div
                key={key}
                className={`relative flex aspect-square min-h-[54px] flex-wrap items-center justify-center gap-1 rounded-xl border-2 p-1 ${
                  isGoal
                    ? 'border-[#9B6B0D] bg-[#FDF5E2]'
                    : isSafe
                      ? 'border-[#1E2433]/35 bg-[#EFE2C6]'
                      : 'border-[#1E2433]/20 bg-[#FFFDF8]'
                }`}
              >
                {/* Safe Crossed Mark or Palace Crown */}
                {isGoal ? (
                  <span className="pointer-events-none absolute text-xl opacity-35">
                    👑
                  </span>
                ) : isSafe ? (
                  <span className="pointer-events-none absolute font-display text-2xl font-bold text-[#1E2433]/15">
                    ✕
                  </span>
                ) : null}

                {items.map((item) => {
                  const isMine = item.playerId === myPlayerId;
                  const canMove = isMine && movableSet.has(item.tokenId);

                  return (
                    <motion.button
                      key={`${item.playerId}-${item.tokenId}`}
                      type="button"
                      disabled={!canMove}
                      onClick={() => onMoveToken(item.tokenId)}
                      animate={canMove ? { scale: [1, 1.15, 1] } : undefined}
                      transition={
                        canMove ? { duration: 0.9, repeat: Infinity } : undefined
                      }
                      className={`relative z-10 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white text-[10px] font-bold text-white shadow-sm sm:h-7 sm:w-7 ${
                        canMove ? 'ring-3 ring-[#E5A93B] cursor-pointer' : 'cursor-default'
                      }`}
                      style={{ backgroundColor: item.colorHex }}
                      title={`Token ${item.tokenId + 1} (Step ${item.step}/24)`}
                    >
                      {item.tokenId + 1}
                    </motion.button>
                  );
                })}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
