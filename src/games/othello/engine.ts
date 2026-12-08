import type { Player } from '../../types/room';
import type {
  OthelloBoard,
  OthelloDisc,
  OthelloGameState,
  OthelloSettings,
  OthelloValidMove,
} from './types';

const DIRS: Array<[number, number]> = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

export function normalizeOthelloBoard(raw: unknown): OthelloBoard {
  return Array.from({ length: 8 }, (_, r) => {
    const row = (raw as Record<number, Record<number, OthelloDisc | null>> | undefined)?.[r];
    return Array.from({ length: 8 }, (__, c) => row?.[c] ?? null);
  });
}

export function buildInitialOthelloBoard(): OthelloBoard {
  const board: OthelloBoard = Array.from({ length: 8 }, () =>
    Array.from({ length: 8 }, () => null)
  );
  board[3][3] = 'red';
  board[3][4] = 'green';
  board[4][3] = 'green';
  board[4][4] = 'red';
  return board;
}

export function createInitialOthelloState(
  players: Player[],
  settings: OthelloSettings,
  existingRotation?: string[],
  existingScores?: Record<string, number>,
  now = Date.now()
): OthelloGameState {
  const rotationOrder =
    existingRotation && existingRotation.length >= 2
      ? existingRotation
      : players.map((p) => p.id);

  const matchScores: Record<string, number> = {};
  rotationOrder.forEach((pid) => {
    matchScores[pid] = existingScores?.[pid] ?? 0;
  });

  return {
    phase: 'playing',
    settings,
    board: buildInitialOthelloBoard(),
    turn: 'green',
    rotationOrder,
    matchScores,
    lastMove: null,
    lastFlipped: [],
    turnEndsAt: settings.turnTimerSec > 0 ? now + settings.turnTimerSec * 1000 : 0,
    winnerId: null,
    lastAction: 'Banana Green places first!',
  };
}

export function countDiscs(rawBoard: OthelloBoard): { green: number; red: number } {
  const board = normalizeOthelloBoard(rawBoard);
  let green = 0;
  let red = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c] === 'green') green++;
      else if (board[r][c] === 'red') red++;
    }
  }
  return { green, red };
}

export function getFlipsForSquare(
  rawBoard: OthelloBoard,
  r: number,
  c: number,
  color: OthelloDisc
): Array<{ r: number; c: number }> {
  const board = normalizeOthelloBoard(rawBoard);
  if (board[r][c] !== null) return [];
  const opp: OthelloDisc = color === 'green' ? 'red' : 'green';
  const allFlips: Array<{ r: number; c: number }> = [];

  for (const [dr, dc] of DIRS) {
    const line: Array<{ r: number; c: number }> = [];
    let nr = r + dr;
    let nc = c + dc;
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const cell = board[nr][nc];
      if (cell === opp) {
        line.push({ r: nr, c: nc });
      } else if (cell === color) {
        if (line.length > 0) {
          allFlips.push(...line);
        }
        break;
      } else {
        break;
      }
      nr += dr;
      nc += dc;
    }
  }
  return allFlips;
}

export function getValidOthelloMoves(
  board: OthelloBoard,
  color: OthelloDisc
): OthelloValidMove[] {
  const moves: OthelloValidMove[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const flips = getFlipsForSquare(board, r, c, color);
      if (flips.length > 0) {
        moves.push({ r, c, flips });
      }
    }
  }
  return moves;
}

export function applyOthelloMove(
  state: OthelloGameState,
  playerId: string,
  r: number,
  c: number,
  playerNames: Record<string, string> = {},
  now = Date.now()
): OthelloGameState | null {
  if (state.phase !== 'playing') return null;
  const expectedId =
    state.turn === 'green' ? state.rotationOrder[0] : state.rotationOrder[1];
  if (playerId !== expectedId) return null;

  const board = normalizeOthelloBoard(state.board);
  const flips = getFlipsForSquare(board, r, c, state.turn);
  if (flips.length === 0) return null;

  const nextBoard = board.map((row) => [...row]);
  nextBoard[r][c] = state.turn;
  for (const cell of flips) {
    nextBoard[cell.r][cell.c] = state.turn;
  }

  const opp: OthelloDisc = state.turn === 'green' ? 'red' : 'green';
  const oppMoves = getValidOthelloMoves(nextBoard, opp);
  const myNextMoves = getValidOthelloMoves(nextBoard, state.turn);
  const timerMs =
    state.settings.turnTimerSec > 0 ? state.settings.turnTimerSec * 1000 : 0;

  if (oppMoves.length === 0 && myNextMoves.length === 0) {
    const counts = countDiscs(nextBoard);
    const [gId, rId] = state.rotationOrder;
    const winnerId: string | 'tie' =
      counts.green > counts.red ? gId : counts.red > counts.green ? rId : 'tie';
    const nextMatchScores = { ...state.matchScores };
    if (winnerId !== 'tie') {
      nextMatchScores[winnerId] = (nextMatchScores[winnerId] ?? 0) + 1;
    }
    const winLabel =
      winnerId === 'tie' ? 'Draw' : (playerNames[winnerId] ?? 'Winner');
    return {
      ...state,
      phase: 'finished',
      board: nextBoard,
      lastMove: { r, c },
      lastFlipped: flips,
      turnEndsAt: 0,
      winnerId,
      matchScores: nextMatchScores,
      lastAction:
        winnerId === 'tie'
          ? `Game Over — ${counts.green}–${counts.red} Tie!`
          : `🏆 ${winLabel} wins ${counts.green}–${counts.red}!`,
    };
  }

  if (oppMoves.length === 0) {
    const oppLabel = opp === 'green' ? 'Banana Green' : 'Laterite Red';
    const curLabel = state.turn === 'green' ? 'Banana Green' : 'Laterite Red';
    return {
      ...state,
      board: nextBoard,
      turn: state.turn,
      lastMove: { r, c },
      lastFlipped: flips,
      turnEndsAt: timerMs > 0 ? now + timerMs : 0,
      lastAction: `${oppLabel} has no moves — ${curLabel} plays again!`,
    };
  }

  const oppLabel = opp === 'green' ? 'Banana Green' : 'Laterite Red';
  const moverName = playerNames[playerId] ?? 'Player';
  return {
    ...state,
    board: nextBoard,
    turn: opp,
    lastMove: { r, c },
    lastFlipped: flips,
    turnEndsAt: timerMs > 0 ? now + timerMs : 0,
    lastAction: `${moverName} flipped ${flips.length} disc${flips.length === 1 ? '' : 's'} — ${oppLabel}'s turn`,
  };
}

function isCorner(r: number, c: number): boolean {
  return (r === 0 || r === 7) && (c === 0 || c === 7);
}

function isNearEmptyCorner(board: OthelloBoard, r: number, c: number): boolean {
  const corners = [
    [0, 0],
    [0, 7],
    [7, 0],
    [7, 7],
  ];
  for (const [cr, cc] of corners) {
    if (board[cr][cc] !== null) continue;
    if (Math.abs(r - cr) <= 1 && Math.abs(c - cc) <= 1) return true;
  }
  return false;
}

export function pickOthelloBotMove(
  state: OthelloGameState
): OthelloValidMove | null {
  const board = normalizeOthelloBoard(state.board);
  const moves = getValidOthelloMoves(board, state.turn);
  if (moves.length === 0) return null;

  let bestScore = -Infinity;
  let bestMoves: OthelloValidMove[] = [];

  for (const mv of moves) {
    let score = mv.flips.length * 2;
    if (isCorner(mv.r, mv.c)) score += 120;
    else if (isNearEmptyCorner(board, mv.r, mv.c)) score -= 35;
    else if (mv.r === 0 || mv.r === 7 || mv.c === 0 || mv.c === 7) score += 16;

    if (score > bestScore) {
      bestScore = score;
      bestMoves = [mv];
    } else if (Math.abs(score - bestScore) <= 1) {
      bestMoves.push(mv);
    }
  }

  return bestMoves[Math.floor(Math.random() * bestMoves.length)] ?? moves[0];
}
