import type { Player } from '../../types/room';
import type {
  BrickBoardSummary,
  BrickBreakerGameState,
  BrickBreakerSettings,
} from './types';

export const BRICK_W = 360;
export const BRICK_H = 420;
export const BRICK_COLS = 7;

export const BRICK_ROW_COLORS = [
  '#C84B31',
  '#D97706',
  '#EAB308',
  '#2E6F40',
  '#1D4ED8',
  '#7C3AED',
];

export interface BrickCell {
  id: number;
  r: number;
  c: number;
  color: string;
  alive: boolean;
}

export function buildBrickGrid(rows: number): BrickCell[] {
  const list: BrickCell[] = [];
  let id = 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < BRICK_COLS; c++) {
      list.push({
        id: id++,
        r,
        c,
        color: BRICK_ROW_COLORS[r % BRICK_ROW_COLORS.length],
        alive: true,
      });
    }
  }
  return list;
}

export function createInitialBrickBreakerState(
  players: Player[],
  settings: BrickBreakerSettings,
  existingRotation?: string[],
  existingScores?: Record<string, number>
): BrickBreakerGameState {
  const rotationOrder =
    existingRotation && existingRotation.length >= 2
      ? existingRotation
      : players.map((p) => p.id);

  const matchScores: Record<string, number> = {};
  rotationOrder.forEach((pid) => {
    matchScores[pid] = existingScores?.[pid] ?? 0;
  });

  const [p0, p1] = rotationOrder;
  const totalBricks = settings.targetRows * BRICK_COLS;

  const stats: Record<string, BrickBoardSummary> = {
    [p0]: { lives: 3, score: 0, bricksLeft: totalBricks, rowsCleared: 0 },
    [p1]: { lives: 3, score: 0, bricksLeft: totalBricks, rowsCleared: 0 },
  };

  return {
    phase: 'playing',
    settings,
    rotationOrder,
    matchScores,
    stats,
    penaltiesFor: { [p0]: 0, [p1]: 0 },
    winnerId: null,
    lastAction: 'Smash full rows to drop extra bricks onto your rival!',
  };
}
