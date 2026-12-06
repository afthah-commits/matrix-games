export type FlappySpeed = 'normal' | 'turbo';

export interface FlappySettings {
  speed: FlappySpeed;
}

export interface FlappyBirdState {
  id: string;
  name: string;
  color: string;
  y: number;
  vy: number;
  alive: boolean;
  distance: number;
  score: number;
  flapSeq: number;
  isBot: boolean;
}

export interface FlappyPipe {
  id: number;
  x: number;
  gapY: number;
  gapH: number;
}

export interface FlappyGameState {
  phase: 'playing' | 'podium';
  settings: FlappySettings;
  birds: Record<string, FlappyBirdState>;
  flapInputs: Record<string, number>;
  pipes: FlappyPipe[];
  scrollX: number;
  lastAction: string;
}
