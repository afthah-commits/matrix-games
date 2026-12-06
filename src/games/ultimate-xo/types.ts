export type UltimateTimer = 0 | 20 | 35;
export type CellMark = 0 | 1 | 2;
export type MiniStatus = 0 | 1 | 2 | 3; // 3 = full draw

export interface UltimateSettings {
  turnSeconds: UltimateTimer;
}

export type UltimatePhase = 'playing' | 'finished';

export interface UltimateGameState {
  phase: UltimatePhase;
  settings: UltimateSettings;
  rotationOrder: string[];
  currentTurn: 0 | 1;
  /** 81 cells: boardIdx * 9 + cellIdx */
  cells: CellMark[];
  /** 9 mini-board statuses */
  miniWinners: MiniStatus[];
  /** 0..8 or null for free choice */
  activeBoard: number | null;
  lastMove: { boardIdx: number; cellIdx: number } | null;
  winningBoards: number[];
  winnerId: string | 'tie' | null;
  turnEndsAt: number | null;
}
