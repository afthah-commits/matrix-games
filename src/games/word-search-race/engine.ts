import type { Player } from '../../types/room';
import type {
  WordPlacement,
  WordSearchGameState,
  WordSearchSettings,
} from './types';
import { WORD_THEMES } from './wordThemes';

export const GRID_SIZE = 10;
export const WORD_COUNT = 10;

export const PLAYER_INK_COLORS = [
  '#1E3A5F',
  '#2E6F40',
  '#C84B31',
  '#9B6B0D',
  '#7C3AED',
  '#0D9488',
];

const DIRECTIONS: Array<[number, number]> = [
  [0, 1], // right
  [1, 0], // down
  [1, 1], // down-right
  [1, -1], // down-left
  [0, -1], // left
  [-1, 0], // up
  [-1, 1], // up-right
  [-1, -1], // up-left
];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function generateWordSearchBoard(wordPool: string[]): {
  grid: string[][];
  words: WordPlacement[];
} {
  const candidates = shuffle(
    wordPool
      .map((w) => w.toUpperCase().replace(/[^A-Z]/g, ''))
      .filter((w) => w.length >= 3 && w.length <= GRID_SIZE)
  );

  for (let attempt = 0; attempt < 25; attempt++) {
    const grid: Array<Array<string | null>> = Array.from({ length: GRID_SIZE }, () =>
      Array.from({ length: GRID_SIZE }, () => null)
    );
    const placed: WordPlacement[] = [];
    const orderedWords = shuffle(candidates);

    for (const word of orderedWords) {
      if (placed.length >= WORD_COUNT) break;

      const dirs = shuffle(DIRECTIONS);
      let didPlace = false;

      const starts = shuffle(
        Array.from({ length: GRID_SIZE * GRID_SIZE }, (_, idx) => ({
          r: Math.floor(idx / GRID_SIZE),
          c: idx % GRID_SIZE,
        }))
      );

      for (const [dr, dc] of dirs) {
        if (didPlace) break;
        for (const start of starts) {
          const endR = start.r + dr * (word.length - 1);
          const endC = start.c + dc * (word.length - 1);
          if (endR < 0 || endR >= GRID_SIZE || endC < 0 || endC >= GRID_SIZE) {
            continue;
          }

          let fits = true;
          const cells: Array<{ r: number; c: number }> = [];
          for (let i = 0; i < word.length; i++) {
            const rr = start.r + dr * i;
            const cc = start.c + dc * i;
            const existing = grid[rr][cc];
            if (existing !== null && existing !== word[i]) {
              fits = false;
              break;
            }
            cells.push({ r: rr, c: cc });
          }

          if (fits) {
            cells.forEach((cell, i) => {
              grid[cell.r][cell.c] = word[i];
            });
            placed.push({ word, cells, claimedBy: null });
            didPlace = true;
            break;
          }
        }
      }
    }

    if (placed.length === WORD_COUNT || attempt === 24) {
      const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      const finalGrid = grid.map((row) =>
        row.map((ch) => ch ?? alphabet[Math.floor(Math.random() * alphabet.length)])
      );
      return { grid: finalGrid, words: placed };
    }
  }

  return { grid: [], words: [] };
}

export function createInitialWordSearchState(
  players: Player[],
  settings: WordSearchSettings,
  now = Date.now()
): WordSearchGameState {
  const active = players.slice(0, 6);
  const playerOrder = active.map((p) => p.id);
  const playerColors: Record<string, string> = {};
  const scores: Record<string, number> = {};

  active.forEach((p, idx) => {
    playerColors[p.id] = PLAYER_INK_COLORS[idx % PLAYER_INK_COLORS.length];
    scores[p.id] = 0;
  });

  const pack = WORD_THEMES[settings.theme] ?? WORD_THEMES.kerala;
  const { grid, words } = generateWordSearchBoard(pack.words);

  return {
    phase: 'playing',
    settings,
    grid,
    words,
    playerOrder,
    playerColors,
    scores,
    endsAt: now + settings.durationSec * 1000,
    lastClaimText: `Find all ${words.length} hidden ${pack.label} words!`,
  };
}

/**
 * Snap a pointer drag from `start` to `current` onto the closest 8-way straight line.
 */
export function computeRaySelection(
  start: { r: number; c: number },
  current: { r: number; c: number }
): Array<{ r: number; c: number }> {
  const dr = current.r - start.r;
  const dc = current.c - start.c;
  if (dr === 0 && dc === 0) return [start];

  const absR = Math.abs(dr);
  const absC = Math.abs(dc);

  let stepR = 0;
  let stepC = 0;
  let steps = 0;

  if (absR === absC) {
    stepR = Math.sign(dr);
    stepC = Math.sign(dc);
    steps = absR;
  } else if (absR > absC * 1.8) {
    stepR = Math.sign(dr);
    stepC = 0;
    steps = absR;
  } else if (absC > absR * 1.8) {
    stepR = 0;
    stepC = Math.sign(dc);
    steps = absC;
  } else {
    stepR = Math.sign(dr);
    stepC = Math.sign(dc);
    steps = Math.max(absR, absC);
  }

  const cells: Array<{ r: number; c: number }> = [];
  for (let i = 0; i <= steps; i++) {
    const rr = start.r + stepR * i;
    const cc = start.c + stepC * i;
    if (rr < 0 || rr >= GRID_SIZE || cc < 0 || cc >= GRID_SIZE) break;
    cells.push({ r: rr, c: cc });
  }
  return cells;
}

export function matchWordSelection(
  state: WordSearchGameState,
  selectedCells: Array<{ r: number; c: number }>
): number {
  if (selectedCells.length < 3) return -1;
  const forward = selectedCells.map((cell) => `${cell.r},${cell.c}`).join('|');
  const reverse = [...selectedCells]
    .reverse()
    .map((cell) => `${cell.r},${cell.c}`)
    .join('|');

  return state.words.findIndex((wp) => {
    if (wp.claimedBy !== null) return false;
    const key = wp.cells.map((cell) => `${cell.r},${cell.c}`).join('|');
    return key === forward || key === reverse;
  });
}

export function claimWordByIndex(
  state: WordSearchGameState,
  wordIdx: number,
  playerId: string,
  playerName: string
): WordSearchGameState | null {
  if (state.phase !== 'playing') return null;
  const target = state.words[wordIdx];
  if (!target || target.claimedBy !== null) return null;

  const nextWords = state.words.map((wp, idx) =>
    idx === wordIdx ? { ...wp, claimedBy: playerId } : wp
  );
  const nextScores = {
    ...state.scores,
    [playerId]: (state.scores[playerId] ?? 0) + 10,
  };
  const allClaimed = nextWords.every((wp) => wp.claimedBy !== null);

  return {
    ...state,
    phase: allClaimed ? 'podium' : 'playing',
    words: nextWords,
    scores: nextScores,
    lastClaimText: `${playerName} found ${target.word}! (+10 pts)`,
  };
}

export function pickBotWordIndex(state: WordSearchGameState): number | null {
  const unclaimed = state.words
    .map((wp, idx) => ({ wp, idx }))
    .filter((entry) => entry.wp.claimedBy === null);
  if (unclaimed.length === 0) return null;
  const pick = unclaimed[Math.floor(Math.random() * unclaimed.length)];
  return pick.idx;
}
