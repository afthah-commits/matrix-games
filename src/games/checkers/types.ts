export type CheckerColor = 'red' | 'green';

export interface CheckerPiece {
  color: CheckerColor;
  isKing: boolean;
}

export type CheckerBoard = Array<Array<CheckerPiece | null>>;

export interface CheckerSquare {
  r: number;
  c: number;
}

export interface CheckerMove {
  from: CheckerSquare;
  to: CheckerSquare;
  captured: CheckerSquare | null;
}

export interface CheckersSettings {
  mandatoryCapture: boolean;
}

export interface CheckersGameState {
  phase: 'playing' | 'finished';
  settings: CheckersSettings;
  board: CheckerBoard;
  turn: CheckerColor;
  rotationOrder: string[];
  matchScores: Record<string, number>;
  chainSquare: CheckerSquare | null;
  lastMove: { from: CheckerSquare; to: CheckerSquare } | null;
  winnerId: string | 'tie' | null;
  lastAction: string;
}
