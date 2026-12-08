import { motion } from 'framer-motion';
import type { MemoryBoardSize, MemoryCard } from '../types';

interface MemoryGridProps {
  cards: MemoryCard[];
  boardSize: MemoryBoardSize;
  flippedIndices: number[];
  showAll: boolean;
  canFlip: boolean;
  boardBg?: string;
  boardBorder?: string;
  onFlipCard: (index: number) => void;
}

export function MemoryGrid({
  cards,
  boardSize,
  flippedIndices,
  showAll,
  canFlip,
  boardBg = 'bg-[#FAF4E8]',
  boardBorder = 'border-[#1E2433]',
  onFlipCard,
}: MemoryGridProps) {
  const colsClass =
    boardSize === '6x6'
      ? 'grid-cols-6 gap-1 sm:gap-2'
      : boardSize === '4x5'
        ? 'grid-cols-4 sm:grid-cols-5 gap-1.5 sm:gap-2'
        : 'grid-cols-4 gap-1.5 sm:gap-2.5';

  return (
    <div
      data-testid="memory-grid"
      className={`mx-auto w-full max-w-[300px] rounded-3xl border-2 p-2 shadow-[0_6px_0_#1E2433] sm:max-w-[480px] sm:p-4 ${boardBg} ${boardBorder}`}
    >
      <div className={`grid ${colsClass}`}>
        {cards.map((card) => {
          const isMatched = Boolean(card.matchedBy);
          const isFaceUp =
            showAll || isMatched || flippedIndices.includes(card.index);

          return (
            <button
              key={card.index}
              type="button"
              data-testid={`memory-card-${card.index}`}
              disabled={!canFlip || isFaceUp}
              onClick={() => onFlipCard(card.index)}
              className="perspective-1000 aspect-square min-h-[42px] w-full select-none touch-manipulation sm:min-h-[48px]"
            >
              <motion.div
                animate={{ rotateY: isFaceUp ? 180 : 0 }}
                transition={{ type: 'spring', stiffness: 260, damping: 22 }}
                className="preserve-3d relative h-full w-full"
              >
                {/* Back (Folded Sticker) */}
                <div className="backface-hidden paper-chit-crease absolute inset-0 flex items-center justify-center rounded-xl border-2 border-[#1E2433]/35 bg-[#FAF0DC] shadow-sm">
                  <span className="font-hand text-xl font-bold text-[#1D4E89]">?</span>
                </div>

                {/* Front (Kerala Sticker Icon) */}
                <div
                  style={{ transform: 'rotateY(180deg)' }}
                  className={`backface-hidden absolute inset-0 flex flex-col items-center justify-center rounded-xl border-2 p-1 ${
                    isMatched
                      ? 'border-[#2E6F40] bg-[#E8F3EB]'
                      : 'border-[#1E2433] bg-[#FFFDF8]'
                  }`}
                >
                  <span
                    className={
                      boardSize === '6x6' ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl'
                    }
                  >
                    {card.emoji}
                  </span>
                  {boardSize !== '6x6' ? (
                    <span className="mt-0.5 line-clamp-1 text-[9px] font-bold text-[#1E2433]/75 sm:text-[10px]">
                      {card.label}
                    </span>
                  ) : null}
                </div>
              </motion.div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
