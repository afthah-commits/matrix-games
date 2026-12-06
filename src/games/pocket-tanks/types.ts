export type TankWindMode = 'calm' | 'monsoon';

export type TankAmmoType = 'standard' | 'triple' | 'mega' | 'bouncer';

export interface TanksSettings {
  shotsPerPlayer: 5 | 8;
  windMode: TankWindMode;
}

export interface TankState {
  id: string;
  x: number;
  y: number;
  hp: number;
  angleDeg: number;
  power: number;
  shotsFired: number;
  color: string;
  ammoCounts: Record<TankAmmoType, number>;
}

export interface TankPendingShot {
  shotId: number;
  shooterId: string;
  angleDeg: number;
  power: number;
  ammo: TankAmmoType;
}

export interface PocketTanksGameState {
  phase: 'aim' | 'firing' | 'finished';
  settings: TanksSettings;
  rotationOrder: string[];
  matchScores: Record<string, number>;
  currentTurnIdx: 0 | 1;
  heightMap: number[];
  tanks: Record<string, TankState>;
  wind: number;
  pendingShot: TankPendingShot | null;
  winnerId: string | 'tie' | null;
  lastAction: string;
}
