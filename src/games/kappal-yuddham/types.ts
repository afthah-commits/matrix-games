export type KappalGridSize = 6 | 8;

export interface KappalSettings {
  gridSize: KappalGridSize;
}

export interface ShipTemplate {
  id: string;
  name: string;
  malayalam: string;
  length: number;
}

export interface PlacedShip extends ShipTemplate {
  cells: string[]; // "r:c"
}

export interface PlayerFleet {
  ships: PlacedShip[];
  ready: boolean;
  /** Keyed as "r:c" -> 'hit' | 'miss' */
  shotsReceived: Record<string, 'hit' | 'miss'>;
}

export type KappalPhase = 'setup' | 'battle' | 'finished';

export interface KappalGameState {
  phase: KappalPhase;
  settings: KappalSettings;
  rotationOrder: string[];
  currentTurn: 0 | 1;
  fleets: Record<string, PlayerFleet>;
  lastShotMessage: string | null;
  lastShotResult: 'hit' | 'miss' | 'sunk' | null;
  winnerId: string | null;
}
