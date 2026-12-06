export interface ArcherSettings {
  windEnabled: boolean;
  startingHp: 100 | 150;
}

export interface ArcherFighter {
  id: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  shieldHp: number;
  color: string;
}

export interface ArcherPendingShot {
  shotId: number;
  shooterId: string;
  angleDeg: number;
  power: number;
}

export interface ArcherGameState {
  phase: 'aim' | 'flying' | 'finished';
  settings: ArcherSettings;
  rotationOrder: string[];
  matchScores: Record<string, number>;
  currentTurnIdx: 0 | 1;
  fighters: Record<string, ArcherFighter>;
  wind: number;
  pendingShot: ArcherPendingShot | null;
  winnerId: string | 'tie' | null;
  lastAction: string;
}
