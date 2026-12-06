export type SnakeSpeed = 'chill' | 'fast';
export type SnakeMode = 'lms' | 'rush';
export type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export interface SnakeSettings {
  speed: SnakeSpeed;
  mode: SnakeMode;
}

export interface GridPoint {
  x: number;
  y: number;
}

export interface SnakeEntity {
  playerId: string;
  colorHex: string;
  segments: GridPoint[];
  dir: Direction;
  alive: boolean;
  score: number;
}

export interface FruitItem {
  x: number;
  y: number;
  kind: 'mango' | 'banana';
}

export type SnakePhase = 'playing' | 'finished';

export interface SnakeBattleGameState {
  phase: SnakePhase;
  settings: SnakeSettings;
  activePlayerIds: string[];
  snakes: Record<string, SnakeEntity>;
  directions: Record<string, Direction>;
  fruits: FruitItem[];
  endsAt: number | null;
  winnerId: string | 'tie' | null;
}
