import type { Player } from '../../types/room';
import type { SlideDir, Tile2048GameState, Tile2048Progress, Tile2048Settings } from './types';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function spawnSeededTile(
  grid: number[],
  seed: number,
  step: number
): { grid: number[]; nextStep: number } {
  const empties: number[] = [];
  grid.forEach((v, idx) => {
    if (v === 0) empties.push(idx);
  });
  if (empties.length === 0) return { grid, nextStep: step };

  const rng = mulberry32(seed + step * 7919);
  const pickIdx = empties[Math.floor(rng() * empties.length)];
  const val = rng() < 0.9 ? 2 : 4;
  const next = [...grid];
  next[pickIdx] = val;
  return { grid: next, nextStep: step + 1 };
}

export function createSeeded2048Board(seed: number): {
  grid: number[];
  spawnStep: number;
} {
  const empty = Array.from({ length: 16 }, () => 0);
  const s1 = spawnSeededTile(empty, seed, 1);
  const s2 = spawnSeededTile(s1.grid, seed, s1.nextStep);
  return { grid: s2.grid, spawnStep: s2.nextStep };
}

function slideLineLeft(line: number[]): { result: number[]; gained: number } {
  const nonZero = line.filter((n) => n !== 0);
  const merged: number[] = [];
  let gained = 0;

  for (let i = 0; i < nonZero.length; i += 1) {
    if (i + 1 < nonZero.length && nonZero[i] === nonZero[i + 1]) {
      const val = nonZero[i] * 2;
      merged.push(val);
      gained += val;
      i += 1;
    } else {
      merged.push(nonZero[i]);
    }
  }

  while (merged.length < 4) merged.push(0);
  return { result: merged, gained };
}

export function isBoardGameOver(grid: number[]): boolean {
  if (grid.some((v) => v === 0)) return false;
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      const v = grid[r * 4 + c];
      if (c < 3 && grid[r * 4 + c + 1] === v) return false;
      if (r < 3 && grid[(r + 1) * 4 + c] === v) return false;
    }
  }
  return true;
}

export function slide2048Board(
  grid: number[],
  dir: SlideDir,
  seed: number,
  spawnStep: number
): {
  nextGrid: number[];
  gainedScore: number;
  moved: boolean;
  nextSpawnStep: number;
  highestTile: number;
  gameOver: boolean;
} {
  const next = Array.from({ length: 16 }, () => 0);
  let gainedScore = 0;

  for (let lineIdx = 0; lineIdx < 4; lineIdx += 1) {
    const line: number[] = [];
    for (let k = 0; k < 4; k += 1) {
      const idx =
        dir === 'LEFT'
          ? lineIdx * 4 + k
          : dir === 'RIGHT'
            ? lineIdx * 4 + (3 - k)
            : dir === 'UP'
              ? k * 4 + lineIdx
              : (3 - k) * 4 + lineIdx;
      line.push(grid[idx]);
    }

    const { result, gained } = slideLineLeft(line);
    gainedScore += gained;

    for (let k = 0; k < 4; k += 1) {
      const idx =
        dir === 'LEFT'
          ? lineIdx * 4 + k
          : dir === 'RIGHT'
            ? lineIdx * 4 + (3 - k)
            : dir === 'UP'
              ? k * 4 + lineIdx
              : (3 - k) * 4 + lineIdx;
      next[idx] = result[k];
    }
  }

  const moved = next.some((v, idx) => v !== grid[idx]);
  if (!moved) {
    return {
      nextGrid: grid,
      gainedScore: 0,
      moved: false,
      nextSpawnStep: spawnStep,
      highestTile: Math.max(...grid),
      gameOver: isBoardGameOver(grid),
    };
  }

  const spawned = spawnSeededTile(next, seed, spawnStep);
  return {
    nextGrid: spawned.grid,
    gainedScore,
    moved: true,
    nextSpawnStep: spawned.nextStep,
    highestTile: Math.max(...spawned.grid),
    gameOver: isBoardGameOver(spawned.grid),
  };
}

export function pick2048BotMove(
  grid: number[],
  seed: number,
  spawnStep: number
): SlideDir | null {
  const dirs: SlideDir[] = ['LEFT', 'DOWN', 'RIGHT', 'UP'];
  let bestDir: SlideDir | null = null;
  let bestEval = -Infinity;

  dirs.forEach((d) => {
    const res = slide2048Board(grid, d, seed, spawnStep);
    if (!res.moved) return;
    const empties = res.nextGrid.filter((v) => v === 0).length;
    const cornerBonus = res.nextGrid[12] === res.highestTile ? 25 : 0;
    const score = res.gainedScore * 2 + empties * 6 + cornerBonus;
    if (score > bestEval) {
      bestEval = score;
      bestDir = d;
    }
  });

  return bestDir;
}

export function createInitial2048State(
  players: Player[],
  settings?: Partial<Tile2048Settings>
): Tile2048GameState {
  const seated = players.slice(0, 4);
  const durationSeconds = settings?.durationSeconds ?? 90;
  const seed = Math.floor(Math.random() * 900000) + 100000;
  const initialBoard = createSeeded2048Board(seed);
  const startHighest = Math.max(...initialBoard.grid);

  const progress: Record<string, Tile2048Progress> = {};
  seated.forEach((p) => {
    progress[p.id] = {
      score: 0,
      highestTile: startHighest,
      gameOver: false,
    };
  });

  return {
    phase: 'playing',
    settings: { durationSeconds },
    seed,
    activePlayerIds: seated.map((p) => p.id),
    endsAt: Date.now() + durationSeconds * 1000,
    progress,
    winnerId: null,
  };
}
