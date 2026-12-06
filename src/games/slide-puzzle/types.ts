export type SlideSize = 3 | 4;

export interface SlidePuzzleSettings {
  size: SlideSize;
}

export interface SlidePuzzleGameState {
  phase: 'playing' | 'podium';
  settings: SlidePuzzleSettings;
  initialBoard: number[];
  playerOrder: string[];
  boards: Record<string, number[]>;
  moves: Record<string, number>;
  scores: Record<string, number>;
  winnerId: string | null;
  lastAction: string;
}
