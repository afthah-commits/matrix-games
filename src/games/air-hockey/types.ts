export type HockeyTargetScore = 5 | 7;
export type HockeySpeed = 'normal' | 'turbo';

export interface AirHockeySettings {
  targetScore: HockeyTargetScore;
  speed: HockeySpeed;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface PuckState {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export type AirHockeyPhase = 'playing' | 'finished';

export interface AirHockeyGameState {
  phase: AirHockeyPhase;
  settings: AirHockeySettings;
  rotationOrder: string[];
  p1Score: number;
  p2Score: number;
  puck: PuckState;
  paddles: Record<string, Point2D>;
  lastGoalBy: string | null;
  winnerId: string | null;
}
