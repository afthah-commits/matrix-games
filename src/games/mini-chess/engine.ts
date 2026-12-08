import type { Player } from '../../types/room';
import type {
  ChessBoard,
  ChessCastlingRights,
  ChessColor,
  ChessGameState,
  ChessMove,
  ChessPieceType,
  ChessSettings,
  ChessSquare,
  ChessVariant,
} from './types';

export function normalizeChessBoard(
  raw: unknown,
  size: 6 | 8
): ChessBoard {
  return Array.from({ length: size }, (_, r) => {
    const row = (raw as Record<number, Record<number, ChessBoard[number][number]>> | undefined)?.[r];
    return Array.from({ length: size }, (__, c) => row?.[c] ?? null);
  });
}

function emptyBoard(size: number): ChessBoard {
  return Array.from({ length: size }, () =>
    Array.from({ length: size }, () => null)
  );
}

export function buildInitialChessBoard(variant: ChessVariant): {
  board: ChessBoard;
  size: 6 | 8;
} {
  if (variant === 'los-alamos-6x6') {
    const size = 6 as const;
    const board = emptyBoard(size);
    const back: ChessPieceType[] = ['r', 'n', 'q', 'k', 'n', 'r'];
    for (let c = 0; c < 6; c++) {
      board[0][c] = { color: 'b', type: back[c] };
      board[1][c] = { color: 'b', type: 'p' };
      board[4][c] = { color: 'w', type: 'p' };
      board[5][c] = { color: 'w', type: back[c] };
    }
    return { board, size };
  }

  const size = 8 as const;
  const board = emptyBoard(size);
  const back: ChessPieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  for (let c = 0; c < 8; c++) {
    board[0][c] = { color: 'b', type: back[c] };
    board[1][c] = { color: 'b', type: 'p' };
    board[6][c] = { color: 'w', type: 'p' };
    board[7][c] = { color: 'w', type: back[c] };
  }
  return { board, size };
}

export function createInitialChessState(
  players: Player[],
  settings: ChessSettings,
  existingRotation?: string[],
  existingScores?: Record<string, number>,
  now = Date.now()
): ChessGameState {
  const rotationOrder =
    existingRotation && existingRotation.length >= 2
      ? existingRotation
      : players.map((p) => p.id);

  const matchScores: Record<string, number> = {};
  rotationOrder.forEach((pid) => {
    matchScores[pid] = existingScores?.[pid] ?? 0;
  });

  const { board, size } = buildInitialChessBoard(settings.variant);
  const clockMs = settings.clockMode === '3min' ? 180_000 : 300_000;

  return {
    phase: 'playing',
    settings,
    boardSize: size,
    board,
    turn: 'w',
    rotationOrder,
    matchScores,
    castling:
      size === 8
        ? { wK: true, wQ: true, bK: true, bQ: true }
        : { wK: false, wQ: false, bK: false, bQ: false },
    enPassantTarget: null,
    clocksMs: { w: clockMs, b: clockMs },
    turnStartedAt: now,
    captured: { w: [], b: [] },
    lastMove: null,
    inCheck: null,
    winnerId: null,
    endReason: null,
    lastAction: 'White to move — Tap a piece!',
  };
}

function cloneBoard(board: ChessBoard): ChessBoard {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

function inBounds(size: number, r: number, c: number): boolean {
  return r >= 0 && r < size && c >= 0 && c < size;
}

export function oppositeColor(color: ChessColor): ChessColor {
  return color === 'w' ? 'b' : 'w';
}

export function findKingSquare(
  board: ChessBoard,
  size: number,
  color: ChessColor
): ChessSquare | null {
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const pc = board[r][c];
      if (pc && pc.color === color && pc.type === 'k') {
        return { r, c };
      }
    }
  }
  return null;
}

export function isSquareAttacked(
  board: ChessBoard,
  size: number,
  r: number,
  c: number,
  byColor: ChessColor
): boolean {
  // Pawn attacks (from attacker's perspective)
  const pawnFromRow = byColor === 'w' ? r + 1 : r - 1;
  for (const dc of [-1, 1]) {
    const pc = c + dc;
    if (inBounds(size, pawnFromRow, pc)) {
      const piece = board[pawnFromRow][pc];
      if (piece && piece.color === byColor && piece.type === 'p') return true;
    }
  }

  // Knight attacks
  const knightOffsets = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [dr, dc] of knightOffsets) {
    const nr = r + dr;
    const nc = c + dc;
    if (inBounds(size, nr, nc)) {
      const piece = board[nr][nc];
      if (piece && piece.color === byColor && piece.type === 'n') return true;
    }
  }

  // King attacks
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (inBounds(size, nr, nc)) {
        const piece = board[nr][nc];
        if (piece && piece.color === byColor && piece.type === 'k') return true;
      }
    }
  }

  // Orthogonal rays (rook / queen)
  const ortho = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (const [dr, dc] of ortho) {
    let nr = r + dr;
    let nc = c + dc;
    while (inBounds(size, nr, nc)) {
      const piece = board[nr][nc];
      if (piece) {
        if (piece.color === byColor && (piece.type === 'r' || piece.type === 'q')) {
          return true;
        }
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  // Diagonal rays (bishop / queen)
  const diag = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  for (const [dr, dc] of diag) {
    let nr = r + dr;
    let nc = c + dc;
    while (inBounds(size, nr, nc)) {
      const piece = board[nr][nc];
      if (piece) {
        if (piece.color === byColor && (piece.type === 'b' || piece.type === 'q')) {
          return true;
        }
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  return false;
}

export function isKingInCheck(
  board: ChessBoard,
  size: number,
  color: ChessColor
): boolean {
  const king = findKingSquare(board, size, color);
  if (!king) return false;
  return isSquareAttacked(board, size, king.r, king.c, oppositeColor(color));
}

function generatePseudoMoves(
  board: ChessBoard,
  size: 6 | 8,
  color: ChessColor,
  castling: ChessCastlingRights,
  enPassantTarget: ChessSquare | null
): ChessMove[] {
  const moves: ChessMove[] = [];
  const opp = oppositeColor(color);

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const piece = board[r][c];
      if (!piece || piece.color !== color) continue;
      const from = { r, c };

      if (piece.type === 'p') {
        const dir = color === 'w' ? -1 : 1;
        const promoRow = color === 'w' ? 0 : size - 1;
        const oneR = r + dir;

        if (inBounds(size, oneR, c) && !board[oneR][c]) {
          moves.push({
            from,
            to: { r: oneR, c },
            promotion: oneR === promoRow ? 'q' : undefined,
          });
          // Standard 8x8 double pawn step from start rank
          if (size === 8) {
            const startRow = color === 'w' ? 6 : 1;
            const twoR = r + dir * 2;
            if (r === startRow && !board[twoR][c]) {
              moves.push({ from, to: { r: twoR, c } });
            }
          }
        }

        // Diagonal captures + en passant
        for (const dc of [-1, 1]) {
          const capR = r + dir;
          const capC = c + dc;
          if (!inBounds(size, capR, capC)) continue;
          const target = board[capR][capC];
          if (target && target.color === opp) {
            moves.push({
              from,
              to: { r: capR, c: capC },
              promotion: capR === promoRow ? 'q' : undefined,
            });
          } else if (
            size === 8 &&
            enPassantTarget &&
            enPassantTarget.r === capR &&
            enPassantTarget.c === capC
          ) {
            moves.push({
              from,
              to: { r: capR, c: capC },
              isEnPassant: true,
            });
          }
        }
      } else if (piece.type === 'n') {
        const offsets = [
          [-2, -1], [-2, 1], [-1, -2], [-1, 2],
          [1, -2], [1, 2], [2, -1], [2, 1],
        ];
        for (const [dr, dc] of offsets) {
          const nr = r + dr;
          const nc = c + dc;
          if (!inBounds(size, nr, nc)) continue;
          const t = board[nr][nc];
          if (!t || t.color === opp) moves.push({ from, to: { r: nr, c: nc } });
        }
      } else if (piece.type === 'b' || piece.type === 'r' || piece.type === 'q') {
        const dirs =
          piece.type === 'b'
            ? [[-1, -1], [-1, 1], [1, -1], [1, 1]]
            : piece.type === 'r'
              ? [[-1, 0], [1, 0], [0, -1], [0, 1]]
              : [
                  [-1, -1], [-1, 1], [1, -1], [1, 1],
                  [-1, 0], [1, 0], [0, -1], [0, 1],
                ];
        for (const [dr, dc] of dirs) {
          let nr = r + dr;
          let nc = c + dc;
          while (inBounds(size, nr, nc)) {
            const t = board[nr][nc];
            if (!t) {
              moves.push({ from, to: { r: nr, c: nc } });
            } else {
              if (t.color === opp) moves.push({ from, to: { r: nr, c: nc } });
              break;
            }
            nr += dr;
            nc += dc;
          }
        }
      } else if (piece.type === 'k') {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr;
            const nc = c + dc;
            if (!inBounds(size, nr, nc)) continue;
            const t = board[nr][nc];
            if (!t || t.color === opp) moves.push({ from, to: { r: nr, c: nc } });
          }
        }

        // Castling (8x8 only)
        if (size === 8) {
          const homeRow = color === 'w' ? 7 : 0;
          if (r === homeRow && c === 4 && !isSquareAttacked(board, size, r, c, opp)) {
            const canK = color === 'w' ? castling.wK : castling.bK;
            if (
              canK &&
              !board[homeRow][5] &&
              !board[homeRow][6] &&
              board[homeRow][7]?.type === 'r' &&
              board[homeRow][7]?.color === color &&
              !isSquareAttacked(board, size, homeRow, 5, opp) &&
              !isSquareAttacked(board, size, homeRow, 6, opp)
            ) {
              moves.push({ from, to: { r: homeRow, c: 6 }, isCastling: 'K' });
            }
            const canQ = color === 'w' ? castling.wQ : castling.bQ;
            if (
              canQ &&
              !board[homeRow][3] &&
              !board[homeRow][2] &&
              !board[homeRow][1] &&
              board[homeRow][0]?.type === 'r' &&
              board[homeRow][0]?.color === color &&
              !isSquareAttacked(board, size, homeRow, 3, opp) &&
              !isSquareAttacked(board, size, homeRow, 2, opp)
            ) {
              moves.push({ from, to: { r: homeRow, c: 2 }, isCastling: 'Q' });
            }
          }
        }
      }
    }
  }

  return moves;
}

function applyRawMove(
  board: ChessBoard,
  size: 6 | 8,
  move: ChessMove,
  castling: ChessCastlingRights
): {
  nextBoard: ChessBoard;
  nextCastling: ChessCastlingRights;
  nextEnPassant: ChessSquare | null;
  capturedType: ChessPieceType | null;
} {
  const nextBoard = cloneBoard(board);
  const moving = nextBoard[move.from.r][move.from.c]!;
  let capturedType: ChessPieceType | null = nextBoard[move.to.r][move.to.c]?.type ?? null;

  nextBoard[move.from.r][move.from.c] = null;

  if (move.isEnPassant) {
    const capRow = move.from.r;
    capturedType = nextBoard[capRow][move.to.c]?.type ?? 'p';
    nextBoard[capRow][move.to.c] = null;
  }

  if (move.isCastling === 'K') {
    const row = move.from.r;
    nextBoard[row][5] = nextBoard[row][7];
    nextBoard[row][7] = null;
  } else if (move.isCastling === 'Q') {
    const row = move.from.r;
    nextBoard[row][3] = nextBoard[row][0];
    nextBoard[row][0] = null;
  }

  nextBoard[move.to.r][move.to.c] = move.promotion
    ? { color: moving.color, type: move.promotion }
    : { ...moving };

  const nextCastling = { ...castling };
  if (size === 8) {
    if (moving.type === 'k') {
      if (moving.color === 'w') {
        nextCastling.wK = false;
        nextCastling.wQ = false;
      } else {
        nextCastling.bK = false;
        nextCastling.bQ = false;
      }
    }
    if (moving.type === 'r') {
      if (move.from.r === 7 && move.from.c === 0) nextCastling.wQ = false;
      if (move.from.r === 7 && move.from.c === 7) nextCastling.wK = false;
      if (move.from.r === 0 && move.from.c === 0) nextCastling.bQ = false;
      if (move.from.r === 0 && move.from.c === 7) nextCastling.bK = false;
    }
    if (move.to.r === 7 && move.to.c === 0) nextCastling.wQ = false;
    if (move.to.r === 7 && move.to.c === 7) nextCastling.wK = false;
    if (move.to.r === 0 && move.to.c === 0) nextCastling.bQ = false;
    if (move.to.r === 0 && move.to.c === 7) nextCastling.bK = false;
  }

  let nextEnPassant: ChessSquare | null = null;
  if (size === 8 && moving.type === 'p' && Math.abs(move.to.r - move.from.r) === 2) {
    nextEnPassant = {
      r: (move.from.r + move.to.r) / 2,
      c: move.from.c,
    };
  }

  return { nextBoard, nextCastling, nextEnPassant, capturedType };
}

export function getLegalChessMoves(
  rawBoard: ChessBoard,
  size: 6 | 8,
  color: ChessColor,
  castling: ChessCastlingRights,
  enPassantTarget: ChessSquare | null
): ChessMove[] {
  const board = normalizeChessBoard(rawBoard, size);
  const safeCastling = castling ?? {
    wK: false,
    wQ: false,
    bK: false,
    bQ: false,
  };
  const pseudo = generatePseudoMoves(board, size, color, safeCastling, enPassantTarget ?? null);
  return pseudo.filter((mv) => {
    const { nextBoard } = applyRawMove(board, size, mv, safeCastling);
    return !isKingInCheck(nextBoard, size, color);
  });
}

export function applyChessMove(
  state: ChessGameState,
  playerId: string,
  move: ChessMove,
  playerNames: Record<string, string>,
  now = Date.now()
): ChessGameState | null {
  if (state.phase !== 'playing') return null;
  const expectedId = state.turn === 'w' ? state.rotationOrder[0] : state.rotationOrder[1];
  if (playerId !== expectedId) return null;

  const board = normalizeChessBoard(state.board, state.boardSize);
  const elapsed = Math.max(0, now - state.turnStartedAt);
  const nextClocks = { ...(state.clocksMs ?? { w: 180_000, b: 180_000 }) };
  nextClocks[state.turn] = Math.max(0, nextClocks[state.turn] - elapsed);

  if (nextClocks[state.turn] <= 0) {
    const oppId = state.turn === 'w' ? state.rotationOrder[1] : state.rotationOrder[0];
    const nextScores = { ...(state.matchScores ?? {}) };
    nextScores[oppId] = (nextScores[oppId] ?? 0) + 1;
    return {
      ...state,
      board,
      phase: 'finished',
      clocksMs: nextClocks,
      winnerId: oppId,
      endReason: 'timeout',
      matchScores: nextScores,
      lastAction: `Flag fall! ${playerNames[oppId] ?? 'Opponent'} wins on time!`,
    };
  }

  const legal = getLegalChessMoves(
    board,
    state.boardSize,
    state.turn,
    state.castling,
    state.enPassantTarget
  );
  const matched = legal.find(
    (m) =>
      m.from.r === move.from.r &&
      m.from.c === move.from.c &&
      m.to.r === move.to.r &&
      m.to.c === move.to.c
  );
  if (!matched) return null;

  const { nextBoard, nextCastling, nextEnPassant, capturedType } = applyRawMove(
    board,
    state.boardSize,
    matched,
    state.castling
  );

  const nextCaptured = {
    w: [...(state.captured?.w ?? [])],
    b: [...(state.captured?.b ?? [])],
  };
  if (capturedType) {
    nextCaptured[state.turn].push(capturedType);
  }

  const nextTurn = oppositeColor(state.turn);
  const nextInCheck = isKingInCheck(nextBoard, state.boardSize, nextTurn)
    ? nextTurn
    : null;
  const oppMoves = getLegalChessMoves(
    nextBoard,
    state.boardSize,
    nextTurn,
    nextCastling,
    nextEnPassant
  );

  const moverName = playerNames[playerId] ?? (state.turn === 'w' ? 'White' : 'Black');
  const nextScores = { ...state.matchScores };

  if (oppMoves.length === 0) {
    if (nextInCheck) {
      nextScores[playerId] = (nextScores[playerId] ?? 0) + 1;
      return {
        ...state,
        phase: 'finished',
        board: nextBoard,
        turn: nextTurn,
        castling: nextCastling,
        enPassantTarget: nextEnPassant,
        clocksMs: nextClocks,
        turnStartedAt: now,
        captured: nextCaptured,
        lastMove: { from: matched.from, to: matched.to },
        inCheck: nextInCheck,
        winnerId: playerId,
        endReason: 'checkmate',
        matchScores: nextScores,
        lastAction: `Checkmate! ${moverName} wins!`,
      };
    }

    return {
      ...state,
      phase: 'finished',
      board: nextBoard,
      turn: nextTurn,
      castling: nextCastling,
      enPassantTarget: nextEnPassant,
      clocksMs: nextClocks,
      turnStartedAt: now,
      captured: nextCaptured,
      lastMove: { from: matched.from, to: matched.to },
      inCheck: null,
      winnerId: 'tie',
      endReason: 'stalemate',
      lastAction: 'Stalemate! Match ends in a draw.',
    };
  }

  const oppName = nextTurn === 'w' ? 'White' : 'Black';
  return {
    ...state,
    board: nextBoard,
    turn: nextTurn,
    castling: nextCastling,
    enPassantTarget: nextEnPassant,
    clocksMs: nextClocks,
    turnStartedAt: now,
    captured: nextCaptured,
    lastMove: { from: matched.from, to: matched.to },
    inCheck: nextInCheck,
    lastAction: nextInCheck
      ? `Check! ${oppName} king under attack`
      : capturedType
        ? `${moverName} captured a piece!`
        : `${oppName} to move`,
  };
}

const PIECE_VALUES: Record<ChessPieceType, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

function evaluateBoard(board: ChessBoard, size: 6 | 8, perspective: ChessColor): number {
  const center = (size - 1) / 2;
  let score = 0;

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const pc = board[r][c];
      if (!pc) continue;
      const dist = Math.abs(r - center) + Math.abs(c - center);
      const centerBonus = (size - dist) * 5;
      const pawnAdvance =
        pc.type === 'p' ? (pc.color === 'w' ? size - 1 - r : r) * 8 : 0;
      const val = PIECE_VALUES[pc.type] + centerBonus + pawnAdvance;
      score += pc.color === perspective ? val : -val;
    }
  }
  return score;
}

export function pickChessBotMove(state: ChessGameState): ChessMove | null {
  const board = normalizeChessBoard(state.board, state.boardSize);
  const botColor = state.turn;
  const moves = getLegalChessMoves(
    board,
    state.boardSize,
    botColor,
    state.castling,
    state.enPassantTarget
  );
  if (moves.length === 0) return null;

  let bestScore = -Infinity;
  let bestMoves: ChessMove[] = [];
  const opp = oppositeColor(botColor);

  for (const mv of moves) {
    const { nextBoard, nextCastling, nextEnPassant } = applyRawMove(
      board,
      state.boardSize,
      mv,
      state.castling
    );
    const oppMoves = getLegalChessMoves(
      nextBoard,
      state.boardSize,
      opp,
      nextCastling,
      nextEnPassant
    );

    let evalScore: number;
    if (oppMoves.length === 0) {
      evalScore = isKingInCheck(nextBoard, state.boardSize, opp) ? 999_999 : 0;
    } else {
      let worstReply = Infinity;
      for (const reply of oppMoves) {
        const afterReply = applyRawMove(nextBoard, state.boardSize, reply, nextCastling);
        const s = evaluateBoard(afterReply.nextBoard, state.boardSize, botColor);
        if (s < worstReply) worstReply = s;
      }
      evalScore = worstReply;
    }

    if (evalScore > bestScore) {
      bestScore = evalScore;
      bestMoves = [mv];
    } else if (Math.abs(evalScore - bestScore) <= 4) {
      bestMoves.push(mv);
    }
  }

  return bestMoves[Math.floor(Math.random() * bestMoves.length)] ?? moves[0];
}
