import type { Player } from '../../types/room';
import type { SlidePuzzleGameState, SlidePuzzleSettings, SlideSize } from './types';

export function isPuzzleSolved(board: number[]): boolean {
  for (let i = 0; i < board.length - 1; i++) {
    if (board[i] !== i + 1) return false;
  }
  return board[board.length - 1] === 0;
}

export function countCorrectTiles(board: number[]): number {
  let ok = 0;
  for (let i = 0; i < board.length - 1; i++) {
    if (board[i] === i + 1) ok++;
  }
  return ok;
}

export function generateSolvableBoard(size: SlideSize): number[] {
  const total = size * size;
  const board = Array.from({ length: total }, (_, i) => (i === total - 1 ? 0 : i + 1));
  let zeroIdx = total - 1;
  let prevZero = -1;
  const shuffles = size === 3 ? 65 : 130;

  for (let s = 0; s < shuffles; s++) {
    const zr = Math.floor(zeroIdx / size);
    const zc = zeroIdx % size;
    const neighbors: number[] = [];
    if (zr > 0) neighbors.push(zeroIdx - size);
    if (zr < size - 1) neighbors.push(zeroIdx + size);
    if (zc > 0) neighbors.push(zeroIdx - 1);
    if (zc < size - 1) neighbors.push(zeroIdx + 1);
    const valid = neighbors.filter((n) => n !== prevZero);
    const pick = valid[Math.floor(Math.random() * valid.length)];
    [board[zeroIdx], board[pick]] = [board[pick], board[zeroIdx]];
    prevZero = zeroIdx;
    zeroIdx = pick;
  }

  return board;
}

export function createInitialSlidePuzzleState(
  players: Player[],
  settings: SlidePuzzleSettings
): SlidePuzzleGameState {
  const active = players.slice(0, 4);
  const playerOrder = active.map((p) => p.id);
  const initialBoard = generateSolvableBoard(settings.size);
  const boards: Record<string, number[]> = {};
  const moves: Record<string, number> = {};
  const scores: Record<string, number> = {};

  for (const pid of playerOrder) {
    boards[pid] = [...initialBoard];
    moves[pid] = 0;
    scores[pid] = countCorrectTiles(initialBoard) * 5;
  }

  return {
    phase: 'playing',
    settings,
    initialBoard,
    playerOrder,
    boards,
    moves,
    scores,
    winnerId: null,
    lastAction: `First player to arrange 1–${settings.size * settings.size - 1} in order wins!`,
  };
}

export function slideTileAt(
  board: number[],
  size: SlideSize,
  tileIdx: number
): number[] | null {
  const zeroIdx = board.indexOf(0);
  if (zeroIdx === -1 || tileIdx === zeroIdx) return null;

  const tr = Math.floor(tileIdx / size);
  const tc = tileIdx % size;
  const zr = Math.floor(zeroIdx / size);
  const zc = zeroIdx % size;

  if (tr !== zr && tc !== zc) return null;

  const next = [...board];
  if (tr === zr) {
    const step = tileIdx < zeroIdx ? -1 : 1;
    for (let pos = zeroIdx; pos !== tileIdx; pos += step) {
      next[pos] = next[pos + step];
    }
    next[tileIdx] = 0;
  } else {
    const step = tileIdx < zeroIdx ? -size : size;
    for (let pos = zeroIdx; pos !== tileIdx; pos += step) {
      next[pos] = next[pos + step];
    }
    next[tileIdx] = 0;
  }

  return next;
}

export function applySlideMove(
  state: SlidePuzzleGameState,
  playerId: string,
  tileIdx: number,
  playerName: string
): SlidePuzzleGameState | null {
  if (state.phase !== 'playing') return null;
  const boards = state.boards || {};
  const movesMap = state.moves || {};
  const scoresMap = state.scores || {};
  const board = boards[playerId];
  if (!board) return null;

  const nextBoard = slideTileAt(board, state.settings.size, tileIdx);
  if (!nextBoard) return null;

  const nextMoves = (movesMap[playerId] ?? 0) + 1;
  const solved = isPuzzleSolved(nextBoard);
  const nextScore = countCorrectTiles(nextBoard) * 5 + (solved ? 100 : 0);

  return {
    ...state,
    phase: solved ? 'podium' : 'playing',
    boards: { ...boards, [playerId]: nextBoard },
    moves: { ...movesMap, [playerId]: nextMoves },
    scores: { ...scoresMap, [playerId]: nextScore },
    winnerId: solved ? playerId : null,
    lastAction: solved
      ? `🎉 ${playerName} ${nextMoves} നീക്കത്തിൽ പൂർത്തിയാക്കി!`
      : state.lastAction,
  };
}
