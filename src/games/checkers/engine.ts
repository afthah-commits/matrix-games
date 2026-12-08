import type { Player } from '../../types/room';
import type {
  CheckerBoard,
  CheckerColor,
  CheckerMove,
  CheckerSquare,
  CheckersGameState,
  CheckersSettings,
} from './types';

export function normalizeCheckersBoard(raw: unknown): CheckerBoard {
  return Array.from({ length: 8 }, (_, r) => {
    const row = (raw as Record<number, Record<number, CheckerBoard[number][number]>> | undefined)?.[r];
    return Array.from({ length: 8 }, (__, c) => row?.[c] ?? null);
  });
}

export function buildInitialCheckersBoard(): CheckerBoard {
  const board: CheckerBoard = Array.from({ length: 8 }, () =>
    Array.from({ length: 8 }, () => null)
  );
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) {
        if (r <= 2) {
          board[r][c] = { color: 'green', isKing: false };
        } else if (r >= 5) {
          board[r][c] = { color: 'red', isKing: false };
        }
      }
    }
  }
  return board;
}

export function createInitialCheckersState(
  players: Player[],
  settings: CheckersSettings,
  existingRotation?: string[],
  existingScores?: Record<string, number>
): CheckersGameState {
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
    board: buildInitialCheckersBoard(),
    turn: 'red',
    rotationOrder,
    matchScores,
    chainSquare: null,
    lastMove: null,
    winnerId: null,
    lastAction: 'Laterite Red moves first!',
  };
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function getMoveDirs(color: CheckerColor, isKing: boolean): Array<[number, number]> {
  if (isKing) {
    return [
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ];
  }
  const dr = color === 'red' ? -1 : 1;
  return [
    [dr, -1],
    [dr, 1],
  ];
}

export function getCaptureMovesForSquare(
  board: CheckerBoard,
  r: number,
  c: number
): CheckerMove[] {
  const pc = board[r][c];
  if (!pc) return [];
  const opp: CheckerColor = pc.color === 'red' ? 'green' : 'red';
  const dirs = getMoveDirs(pc.color, pc.isKing);
  const moves: CheckerMove[] = [];

  for (const [dr, dc] of dirs) {
    const midR = r + dr;
    const midC = c + dc;
    const landR = r + dr * 2;
    const landC = c + dc * 2;
    if (!inBounds(landR, landC)) continue;
    const midPiece = board[midR][midC];
    if (midPiece && midPiece.color === opp && !board[landR][landC]) {
      moves.push({
        from: { r, c },
        to: { r: landR, c: landC },
        captured: { r: midR, c: midC },
      });
    }
  }
  return moves;
}

export function getLegalCheckerMoves(state: CheckersGameState): CheckerMove[] {
  if (state.phase !== 'playing') return [];
  const board = normalizeCheckersBoard(state.board);

  if (state.chainSquare) {
    return getCaptureMovesForSquare(
      board,
      state.chainSquare.r,
      state.chainSquare.c
    );
  }

  const captures: CheckerMove[] = [];
  const steps: CheckerMove[] = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const pc = board[r][c];
      if (!pc || pc.color !== state.turn) continue;

      captures.push(...getCaptureMovesForSquare(board, r, c));

      const dirs = getMoveDirs(pc.color, pc.isKing);
      for (const [dr, dc] of dirs) {
        const nr = r + dr;
        const nc = c + dc;
        if (inBounds(nr, nc) && !board[nr][nc]) {
          steps.push({
            from: { r, c },
            to: { r: nr, c: nc },
            captured: null,
          });
        }
      }
    }
  }

  if (state.settings.mandatoryCapture && captures.length > 0) {
    return captures;
  }
  return [...captures, ...steps];
}

export function applyCheckerMove(
  state: CheckersGameState,
  playerId: string,
  from: CheckerSquare,
  to: CheckerSquare,
  playerNames: Record<string, string>
): CheckersGameState | null {
  if (state.phase !== 'playing') return null;
  const expectedId =
    state.turn === 'red' ? state.rotationOrder[0] : state.rotationOrder[1];
  if (playerId !== expectedId) return null;

  const legal = getLegalCheckerMoves(state);
  const move = legal.find(
    (m) =>
      m.from.r === from.r &&
      m.from.c === from.c &&
      m.to.r === to.r &&
      m.to.c === to.c
  );
  if (!move) return null;

  const board = normalizeCheckersBoard(state.board);
  const nextBoard = board.map((row) =>
    row.map((cell) => (cell ? { ...cell } : null))
  );
  const moving = nextBoard[move.from.r][move.from.c]!;
  nextBoard[move.from.r][move.from.c] = null;

  if (move.captured) {
    nextBoard[move.captured.r][move.captured.c] = null;
  }

  const promotedNow =
    !moving.isKing &&
    ((moving.color === 'red' && move.to.r === 0) ||
      (moving.color === 'green' && move.to.r === 7));

  nextBoard[move.to.r][move.to.c] = {
    color: moving.color,
    isKing: moving.isKing || promotedNow,
  };

  // Multi-jump chain check (stops immediately if piece just promoted to King)
  if (move.captured && !promotedNow) {
    const moreJumps = getCaptureMovesForSquare(nextBoard, move.to.r, move.to.c);
    if (moreJumps.length > 0) {
      const moverName = playerNames[playerId] ?? 'Player';
      return {
        ...state,
        board: nextBoard,
        chainSquare: move.to,
        lastMove: { from: move.from, to: move.to },
        lastAction: `${moverName} captured — jump again!`,
      };
    }
  }

  const nextTurn: CheckerColor = state.turn === 'red' ? 'green' : 'red';
  const probeState: CheckersGameState = {
    ...state,
    board: nextBoard,
    turn: nextTurn,
    chainSquare: null,
  };

  const oppMoves = getLegalCheckerMoves(probeState);
  let oppCount = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (nextBoard[r][c]?.color === nextTurn) oppCount++;
    }
  }

  const moverName = playerNames[playerId] ?? 'Player';
  if (oppCount === 0 || oppMoves.length === 0) {
    const nextScores = { ...state.matchScores };
    nextScores[playerId] = (nextScores[playerId] ?? 0) + 1;
    return {
      ...probeState,
      phase: 'finished',
      lastMove: { from: move.from, to: move.to },
      winnerId: playerId,
      matchScores: nextScores,
      lastAction: `Victory! ${moverName} clears the board!`,
    };
  }

  const nextLabel = nextTurn === 'red' ? 'Laterite Red' : 'Banana Green';
  return {
    ...probeState,
    lastMove: { from: move.from, to: move.to },
    lastAction: promotedNow
      ? `👑 King crowned! ${nextLabel}'s turn.`
      : move.captured
        ? `${moverName} jumped a piece! ${nextLabel}'s turn.`
        : `${nextLabel}'s turn`,
  };
}

export function pickCheckersBotMove(state: CheckersGameState): CheckerMove | null {
  const board = normalizeCheckersBoard(state.board);
  const legal = getLegalCheckerMoves(state);
  if (legal.length === 0) return null;

  let bestScore = -Infinity;
  let bestMoves: CheckerMove[] = [];

  for (const mv of legal) {
    let score = 0;
    if (mv.captured) score += 100;
    const pc = board[mv.from.r][mv.from.c];
    if (pc && !pc.isKing) {
      if ((pc.color === 'red' && mv.to.r === 0) || (pc.color === 'green' && mv.to.r === 7)) {
        score += 80;
      }
      score += pc.color === 'green' ? mv.to.r * 4 : (7 - mv.to.r) * 4;
    }
    // Slight preference for center columns
    score += 3 - Math.abs(3.5 - mv.to.c);

    if (score > bestScore) {
      bestScore = score;
      bestMoves = [mv];
    } else if (Math.abs(score - bestScore) < 1) {
      bestMoves.push(mv);
    }
  }

  return bestMoves[Math.floor(Math.random() * bestMoves.length)] ?? legal[0];
}
