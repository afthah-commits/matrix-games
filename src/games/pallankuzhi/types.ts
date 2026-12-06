export type SeedsPerPit = 5 | 6;

export interface PallankuzhiSettings {
  seedsPerPit: SeedsPerPit;
}

export interface SowingStep {
  activePit: number;
  pits: number[];
  stores: [number, number];
  action: 'scoop' | 'drop' | 'capture';
}

export type PallankuzhiPhase = 'playing' | 'finished';

export interface PallankuzhiGameState {
  phase: PallankuzhiPhase;
  settings: PallankuzhiSettings;
  /** First 2 entries are Player 1 (bottom 0..6) and Player 2 (top 7..13); rest are spectators */
  rotationOrder: string[];
  /** 0 = Player 1 (bottom), 1 = Player 2 (top) */
  currentTurn: 0 | 1;
  /** 14 pits: 0..6 bottom (left->right), 7..13 top (right->left) */
  pits: number[];
  stores: [number, number];
  moveCount: number;
  lastSteps: SowingStep[];
  lastCapturedCount: number;
  winnerId: string | 'tie' | null;
}
