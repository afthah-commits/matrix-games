export type Connect4Series = 1 | 3;
export type Connect4TurnTimer = 0 | 15 | 25;
export type DiscMark = 0 | 1 | 2;

export interface Connect4Settings {
  bestOf: Connect4Series;
  turnSeconds: Connect4TurnTimer;
}

export type Connect4Phase = 'playing' | 'round-win' | 'match-win';

export interface Connect4GameState {
  phase: Connect4Phase;
  settings: Connect4Settings;
  rotationOrder: string[];
  roundNumber: number;
  currentTurn: 0 | 1;
  /** Flat 6x7 board (42 cells: row * 7 + col) */
  board: DiscMark[];
  p1Wins: number;
  p2Wins: number;
  winningCells: number[];
  lastDropIndex: number | null;
  lastRoundWinner: string | 'tie' | null;
  matchWinner: string | 'tie' | null;
  turnEndsAt: number | null;
}
