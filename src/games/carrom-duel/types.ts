export type CarromMode = 'quick' | 'queen';
export type CarromCoinColor = 'white' | 'black' | 'queen';

export interface CarromSettings {
  mode: CarromMode;
}

export interface CarromCoin {
  id: string;
  color: CarromCoinColor;
  x: number;
  y: number;
  vx: number;
  vy: number;
  pocketed: boolean;
}

export type CarromPhase = 'aim' | 'finished';

export interface CarromGameState {
  phase: CarromPhase;
  settings: CarromSettings;
  rotationOrder: string[];
  currentTurn: 0 | 1;
  coins: CarromCoin[];
  scores: Record<string, number>;
  queenOwnerCandidate: string | null;
  queenCoveredBy: string | null;
  lastShotSummary: string;
  shotSeq: number;
  /** Latest shot impulse to animate locally on all clients */
  lastShot: {
    strikerX: number;
    strikerY: number;
    vx: number;
    vy: number;
    shooterId: string;
  } | null;
  winnerId: string | 'tie' | null;
}
