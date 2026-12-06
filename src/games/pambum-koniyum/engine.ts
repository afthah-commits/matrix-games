import type { Player } from '../../types/room';
import type { PambumGameState, PambumJump, PambumSettings } from './types';

export const LADDERS: Record<number, number> = {
  4: 14,
  9: 31,
  20: 38,
  28: 84,
  40: 59,
  51: 67,
  63: 81,
  71: 91,
};

export const SNAKES: Record<number, number> = {
  17: 7,
  54: 34,
  62: 19,
  64: 60,
  87: 24,
  93: 73,
  95: 75,
  99: 78,
};

export const TOKEN_PALETTE = [
  '#D95D39',
  '#1D4E89',
  '#2E6F40',
  '#D97706',
  '#7C3AED',
  '#DB2777',
  '#0891B2',
  '#4F46E5',
] as const;

/**
 * Returns (x, y) center coordinates in a 0..100 SVG coordinate space
 * for zig-zag tile numbers 1 (bottom-left) through 100 (top-left).
 */
export function getTileCoords(tile: number): { x: number; y: number } {
  const clamped = Math.max(1, Math.min(100, tile));
  const idx = clamped - 1;
  const rowFromBottom = Math.floor(idx / 10);
  const colInRow = idx % 10;
  const col = rowFromBottom % 2 === 0 ? colInRow : 9 - colInRow;
  const rowFromTop = 9 - rowFromBottom;
  return {
    x: col * 10 + 5,
    y: rowFromTop * 10 + 5,
  };
}

/**
 * Generates the ordered 100 tiles top-left -> bottom-right for rendering a CSS 10x10 grid.
 */
export function getBoardGridTiles(): number[] {
  const tiles: number[] = [];
  for (let rowFromTop = 0; rowFromTop < 10; rowFromTop += 1) {
    const rowFromBottom = 9 - rowFromTop;
    const base = rowFromBottom * 10;
    for (let col = 0; col < 10; col += 1) {
      const num = rowFromBottom % 2 === 0 ? base + col + 1 : base + (10 - col);
      tiles.push(num);
    }
  }
  return tiles;
}

export function createInitialPambumState(
  players: Player[],
  settings?: Partial<PambumSettings>
): PambumGameState {
  const ordered = players.map((p) => p.id);
  const positions: Record<string, number> = {};
  ordered.forEach((pid) => {
    positions[pid] = 1;
  });

  return {
    phase: 'playing',
    settings: {
      exactFinish: settings?.exactFinish ?? true,
      bonusOnSix: settings?.bonusOnSix ?? true,
    },
    playerOrder: ordered,
    currentTurnIdx: 0,
    positions,
    lastRoll: null,
    lastRollerId: null,
    consecutiveSixes: 0,
    rollSeq: 0,
    lastEvent: `${players[0]?.name || 'Player 1'} begins at Tile 1! Tap Roll Dice.`,
    lastMovePath: [],
    lastJump: null,
    winnerId: null,
  };
}

export function rollPambumDice(
  state: PambumGameState,
  rollerId: string,
  rollerName: string,
  forcedRoll?: number
): PambumGameState | null {
  if (state.phase !== 'playing') return null;
  const order = state.playerOrder ?? [];
  if (order.length === 0) return null;
  if (order[state.currentTurnIdx] !== rollerId) return null;

  const dice = forcedRoll ?? Math.floor(Math.random() * 6) + 1;
  const startPos = state.positions?.[rollerId] ?? 1;
  const nextSixes = dice === 6 ? state.consecutiveSixes + 1 : 0;

  // Three consecutive 6s forfeit turn!
  if (state.settings.bonusOnSix && nextSixes >= 3) {
    const nextIdx = (state.currentTurnIdx + 1) % order.length;
    return {
      ...state,
      currentTurnIdx: nextIdx,
      lastRoll: dice,
      lastRollerId: rollerId,
      consecutiveSixes: 0,
      rollSeq: (state.rollSeq || 0) + 1,
      lastMovePath: [],
      lastJump: null,
      lastEvent: `😵 ${rollerName} rolled 6 three times in a row! Turn forfeited.`,
    };
  }

  let target = startPos + dice;
  if (target > 100) {
    if (state.settings.exactFinish) {
      const nextIdx =
        dice === 6 && state.settings.bonusOnSix
          ? state.currentTurnIdx
          : (state.currentTurnIdx + 1) % order.length;
      return {
        ...state,
        currentTurnIdx: nextIdx,
        lastRoll: dice,
        lastRollerId: rollerId,
        consecutiveSixes: dice === 6 && state.settings.bonusOnSix ? nextSixes : 0,
        rollSeq: (state.rollSeq || 0) + 1,
        lastMovePath: [],
        lastJump: null,
        lastEvent: `${rollerName} rolled ${dice} — needs exact ${100 - startPos} to finish!`,
      };
    }
    target = 100;
  }

  const movePath: number[] = [];
  for (let tile = startPos + 1; tile <= target; tile += 1) {
    movePath.push(tile);
  }

  let finalPos = target;
  let jump: PambumJump | null = null;
  let eventText = `${rollerName} rolled ${dice} → Tile ${target}`;

  if (LADDERS[target]) {
    finalPos = LADDERS[target];
    jump = { from: target, to: finalPos, kind: 'ladder' };
    eventText = `🪜 ${rollerName} rolled ${dice} & climbed Ladder ${target} → ${finalPos}!`;
  } else if (SNAKES[target]) {
    finalPos = SNAKES[target];
    jump = { from: target, to: finalPos, kind: 'snake' };
    eventText = `🐍 Ayyo! ${rollerName} stepped on Snake ${target} → slid to ${finalPos}!`;
  }

  const nextPositions = {
    ...(state.positions || {}),
    [rollerId]: finalPos,
  };

  if (finalPos >= 100) {
    return {
      ...state,
      phase: 'podium',
      positions: nextPositions,
      lastRoll: dice,
      lastRollerId: rollerId,
      consecutiveSixes: 0,
      rollSeq: (state.rollSeq || 0) + 1,
      lastMovePath: movePath,
      lastJump: jump,
      winnerId: rollerId,
      lastEvent: `🏆 ${rollerName} reached 100 and won Pambum Koniyum!`,
    };
  }

  const bonusRoll = dice === 6 && state.settings.bonusOnSix;
  const nextTurnIdx = bonusRoll ? state.currentTurnIdx : (state.currentTurnIdx + 1) % order.length;
  if (bonusRoll && !jump) {
    eventText = `🎲 ${rollerName} rolled 6 → Tile ${finalPos} + BONUS ROLL!`;
  }

  return {
    ...state,
    positions: nextPositions,
    currentTurnIdx: nextTurnIdx,
    lastRoll: dice,
    lastRollerId: rollerId,
    consecutiveSixes: bonusRoll ? nextSixes : 0,
    rollSeq: (state.rollSeq || 0) + 1,
    lastMovePath: movePath,
    lastJump: jump,
    lastEvent: eventText,
  };
}
