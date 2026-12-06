export type PoolRackMode = '9ball' | '8ball';

export type PoolGroup = 'solids' | 'stripes' | null;

export interface PoolSettings {
  rack: PoolRackMode;
}

export interface PoolBall {
  num: number; // 0 = cue, 1..7 = solids, 8 = eight, 9..15 = stripes
  x: number;
  y: number;
  vx: number;
  vy: number;
  pocketed: boolean;
}

export interface PoolPendingShot {
  shotId: number;
  shooterId: string;
  angle: number;
  power: number; // 0.15 .. 1.0
}

export interface PoolGameState {
  phase: 'aim' | 'shooting' | 'finished';
  settings: PoolSettings;
  rotationOrder: string[];
  matchScores: Record<string, number>;
  currentTurnIdx: 0 | 1;
  playerGroups: Record<string, PoolGroup>;
  balls: PoolBall[];
  pendingShot: PoolPendingShot | null;
  winnerId: string | 'tie' | null;
  lastAction: string;
}
