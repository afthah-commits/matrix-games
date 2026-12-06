export type OthelloDisc = 'green' | 'red';

export type OthelloBoard = Array<Array<OthelloDisc | null>>;

export interface OthelloSettings {
  turnTimerSec: 0 | 20 | 35;
}

export interface OthelloValidMove {
  r: number;
  c: number;
  flips: Array<{ r: number; c: number }>;
}

export interface OthelloGameState {
  phase: 'playing' | 'finished';
  settings: OthelloSettings;
  board: OthelloBoard;
  turn: OthelloDisc;
  rotationOrder: string[];
  matchScores: Record<string, number>;
  lastMove: { r: number; c: number } | null;
  lastFlipped: Array<{ r: number; c: number }>;
  turnEndsAt: number;
  winnerId: string | 'tie' | null;
  lastAction: string;
}
