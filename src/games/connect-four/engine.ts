import type { Player } from '../../types/room';
import type {
  Connect4GameState,
  Connect4Settings,
  DiscMark,
} from './types';

export const ROWS = 6;
export const COLS = 7;

export function createEmptyBoard(): DiscMark[] {
  return Array.from({ length: ROWS * COLS }, () => 0);
}

export function createInitialConnect4State(
  players: Player[],
  settings?: Partial<Connect4Settings>,
  customRotation?: string[]
): Connect4GameState {
  const bestOf = settings?.bestOf ?? 1;
  const turnSeconds = settings?.turnSeconds ?? 15;
  const rotationOrder =
    customRotation && customRotation.length >= 2
      ? customRotation
      : players.map((p) => p.id);

  return {
    phase: 'playing',
    settings: { bestOf, turnSeconds },
    rotationOrder,
    roundNumber: 1,
    currentTurn: 0,
    board: createEmptyBoard(),
    p1Wins: 0,
    p2Wins: 0,
    winningCells: [],
    lastDropIndex: null,
    lastRoundWinner: null,
    matchWinner: null,
    turnEndsAt: turnSeconds > 0 ? Date.now() + turnSeconds * 1000 : null,
  };
}

export function findAvailableRow(board: DiscMark[], col: number): number {
  for (let r = ROWS - 1; r >= 0; r -= 1) {
    if (board[r * COLS + col] === 0) return r;
  }
  return -1;
}

export function checkConnect4Win(
  board: DiscMark[]
): { winner: 1 | 2; cells: number[] } | null {
  const directions = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ] as const;

  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      const mark = board[r * COLS + c];
      if (mark === 0) continue;

      for (const [dr, dc] of directions) {
        const rEnd = r + dr * 3;
        const cEnd = c + dc * 3;
        if (rEnd < 0 || rEnd >= ROWS || cEnd < 0 || cEnd >= COLS) continue;

        const cells = [
          r * COLS + c,
          (r + dr) * COLS + (c + dc),
          (r + dr * 2) * COLS + (c + dc * 2),
          rEnd * COLS + cEnd,
        ];
        if (cells.every((idx) => board[idx] === mark)) {
          return { winner: mark, cells };
        }
      }
    }
  }

  return null;
}

export function dropConnect4Disc(
  state: Connect4GameState,
  playerId: string,
  col: number
): Connect4GameState | null {
  if (state.phase !== 'playing') return null;
  if (col < 0 || col >= COLS) return null;

  const expectedId = state.rotationOrder[state.currentTurn];
  if (expectedId !== playerId) return null;

  const row = findAvailableRow(state.board, col);
  if (row === -1) return null;

  const mark: DiscMark = state.currentTurn === 0 ? 1 : 2;
  const idx = row * COLS + col;
  const nextBoard = [...state.board];
  nextBoard[idx] = mark;

  const win = checkConnect4Win(nextBoard);
  const boardFull = nextBoard.every((cell) => cell !== 0);

  if (win || boardFull) {
    const winnerId = win ? state.rotationOrder[win.winner - 1] : 'tie';
    const nextP1Wins = state.p1Wins + (win?.winner === 1 ? 1 : 0);
    const nextP2Wins = state.p2Wins + (win?.winner === 2 ? 1 : 0);
    const needed = state.settings.bestOf === 3 ? 2 : 1;

    const matchOver =
      state.settings.bestOf === 1 ||
      nextP1Wins >= needed ||
      nextP2Wins >= needed;

    let matchWinner: string | 'tie' | null = null;
    if (matchOver) {
      if (nextP1Wins > nextP2Wins) matchWinner = state.rotationOrder[0];
      else if (nextP2Wins > nextP1Wins) matchWinner = state.rotationOrder[1];
      else matchWinner = 'tie';
    }

    return {
      ...state,
      phase: matchOver ? 'match-win' : 'round-win',
      board: nextBoard,
      p1Wins: nextP1Wins,
      p2Wins: nextP2Wins,
      winningCells: win ? win.cells : [],
      lastDropIndex: idx,
      lastRoundWinner: winnerId,
      matchWinner,
      turnEndsAt: null,
    };
  }

  const nextTurn: 0 | 1 = state.currentTurn === 0 ? 1 : 0;
  return {
    ...state,
    board: nextBoard,
    currentTurn: nextTurn,
    lastDropIndex: idx,
    turnEndsAt:
      state.settings.turnSeconds > 0
        ? Date.now() + state.settings.turnSeconds * 1000
        : null,
  };
}

const COL_ORDER = [3, 2, 4, 1, 5, 0, 6];

function scoreWindow(window: DiscMark[], botMark: 1 | 2): number {
  const oppMark: 1 | 2 = botMark === 1 ? 2 : 1;
  const botCount = window.filter((c) => c === botMark).length;
  const oppCount = window.filter((c) => c === oppMark).length;
  const emptyCount = window.filter((c) => c === 0).length;

  if (botCount === 4) return 1000;
  if (oppCount === 4) return -1000;
  if (botCount === 3 && emptyCount === 1) return 12;
  if (botCount === 2 && emptyCount === 2) return 3;
  if (oppCount === 3 && emptyCount === 1) return -16;
  return 0;
}

function evaluateBoard(board: DiscMark[], botMark: 1 | 2): number {
  let score = 0;
  // Center column preference
  for (let r = 0; r < ROWS; r += 1) {
    if (board[r * COLS + 3] === botMark) score += 4;
  }

  const directions = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ] as const;

  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      for (const [dr, dc] of directions) {
        const rEnd = r + dr * 3;
        const cEnd = c + dc * 3;
        if (rEnd < 0 || rEnd >= ROWS || cEnd < 0 || cEnd >= COLS) continue;
        const win: DiscMark[] = [
          board[r * COLS + c],
          board[(r + dr) * COLS + (c + dc)],
          board[(r + dr * 2) * COLS + (c + dc * 2)],
          board[rEnd * COLS + cEnd],
        ];
        score += scoreWindow(win, botMark);
      }
    }
  }
  return score;
}

function minimax(
  board: DiscMark[],
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  botMark: 1 | 2
): { col: number; score: number } {
  const validCols = COL_ORDER.filter((c) => findAvailableRow(board, c) !== -1);
  const win = checkConnect4Win(board);

  if (win) {
    return {
      col: -1,
      score: win.winner === botMark ? 100000 + depth : -100000 - depth,
    };
  }
  if (validCols.length === 0 || depth === 0) {
    return { col: -1, score: evaluateBoard(board, botMark) };
  }

  const oppMark: 1 | 2 = botMark === 1 ? 2 : 1;

  if (maximizing) {
    let bestScore = -Infinity;
    let bestCol = validCols[0];
    for (const col of validCols) {
      const row = findAvailableRow(board, col);
      const next = [...board];
      next[row * COLS + col] = botMark;
      const res = minimax(next, depth - 1, alpha, beta, false, botMark).score;
      if (res > bestScore) {
        bestScore = res;
        bestCol = col;
      }
      alpha = Math.max(alpha, bestScore);
      if (alpha >= beta) break;
    }
    return { col: bestCol, score: bestScore };
  }

  let bestScore = Infinity;
  let bestCol = validCols[0];
  for (const col of validCols) {
    const row = findAvailableRow(board, col);
    const next = [...board];
    next[row * COLS + col] = oppMark;
    const res = minimax(next, depth - 1, alpha, beta, true, botMark).score;
    if (res < bestScore) {
      bestScore = res;
      bestCol = col;
    }
    beta = Math.min(beta, bestScore);
    if (alpha >= beta) break;
  }
  return { col: bestCol, score: bestScore };
}

/**
 * Minimax-lite Connect 4 Practice Bot (depth 3 with alpha-beta pruning).
 */
export function pickConnect4BotColumn(board: DiscMark[], botMark: 1 | 2): number | null {
  const validCols = COL_ORDER.filter((c) => findAvailableRow(board, c) !== -1);
  if (validCols.length === 0) return null;
  const { col } = minimax(board, 3, -Infinity, Infinity, true, botMark);
  return col !== -1 ? col : validCols[0];
}
