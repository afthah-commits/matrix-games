export type Duel2048Duration = 60 | 90 | 120;
export type SlideDir = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export interface Tile2048Settings {
  durationSeconds: Duel2048Duration;
}

export interface Tile2048Progress {
  score: number;
  highestTile: number;
  gameOver: boolean;
}

export type Tile2048Phase = 'playing' | 'finished';

export interface Tile2048GameState {
  phase: Tile2048Phase;
  settings: Tile2048Settings;
  seed: number;
  activePlayerIds: string[];
  endsAt: number;
  progress: Record<string, Tile2048Progress>;
  winnerId: string | 'tie' | null;
}
