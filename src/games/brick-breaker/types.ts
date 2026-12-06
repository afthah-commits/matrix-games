export interface BrickBreakerSettings {
  targetRows: 4 | 6;
}

export interface BrickBoardSummary {
  lives: number;
  score: number;
  bricksLeft: number;
  rowsCleared: number;
}

export interface BrickBreakerGameState {
  phase: 'playing' | 'finished';
  settings: BrickBreakerSettings;
  rotationOrder: string[];
  matchScores: Record<string, number>;
  stats: Record<string, BrickBoardSummary>;
  penaltiesFor: Record<string, number>; // total rows sent to this player
  winnerId: string | 'tie' | null;
  lastAction: string;
}
