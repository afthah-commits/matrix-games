export type MinesweeperGridSize = 8 | 10;
export type MinesweeperTimer = 15 | 25;

export interface MinesweeperSettings {
  gridSize: MinesweeperGridSize;
  turnSeconds: MinesweeperTimer;
}

export interface MineCell {
  bomb: boolean;
  revealed: boolean;
  revealedBy: string | null;
  adjacent: number;
}

export type MinesweeperPhase = 'playing' | 'finished';

export interface MinesweeperGameState {
  phase: MinesweeperPhase;
  settings: MinesweeperSettings;
  rotationOrder: string[];
  currentTurn: 0 | 1;
  bombCount: number;
  cells: MineCell[];
  duelScores: Record<string, number>;
  moveCount: number;
  turnEndsAt: number;
  lastEventMessage: string | null;
  lastEventType: 'safe' | 'bomb' | null;
  winnerId: string | 'tie' | null;
}
