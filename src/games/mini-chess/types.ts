export type ChessVariant = 'los-alamos-6x6' | 'standard-8x8';

export type ChessClockMode = '3min' | '5min';

export type ChessColor = 'w' | 'b';

export type ChessPieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

export interface ChessPiece {
  color: ChessColor;
  type: ChessPieceType;
}

export type ChessBoard = Array<Array<ChessPiece | null>>;

export interface ChessSquare {
  r: number;
  c: number;
}

export interface ChessCastlingRights {
  wK: boolean;
  wQ: boolean;
  bK: boolean;
  bQ: boolean;
}

export interface ChessMove {
  from: ChessSquare;
  to: ChessSquare;
  promotion?: ChessPieceType;
  isCastling?: 'K' | 'Q';
  isEnPassant?: boolean;
}

export interface ChessSettings {
  variant: ChessVariant;
  clockMode: ChessClockMode;
}

export interface ChessGameState {
  phase: 'playing' | 'finished';
  settings: ChessSettings;
  boardSize: 6 | 8;
  board: ChessBoard;
  turn: ChessColor;
  rotationOrder: string[];
  matchScores: Record<string, number>;
  castling: ChessCastlingRights;
  enPassantTarget: ChessSquare | null;
  clocksMs: { w: number; b: number };
  turnStartedAt: number;
  captured: { w: ChessPieceType[]; b: ChessPieceType[] };
  lastMove: { from: ChessSquare; to: ChessSquare } | null;
  inCheck: ChessColor | null;
  winnerId: string | 'tie' | null;
  endReason: 'checkmate' | 'stalemate' | 'timeout' | 'resign' | null;
  lastAction: string;
}
