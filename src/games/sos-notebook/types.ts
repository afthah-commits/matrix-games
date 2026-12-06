export type SosGridSize = 6 | 8 | 10;
export type SosTurnTimer = 0 | 15 | 30;
export type SosLetter = 'S' | 'O';

export interface SosSettings {
  gridSize: SosGridSize;
  turnSeconds: SosTurnTimer;
}

export interface SosCell {
  letter: SosLetter;
  playerId: string;
}

export interface SosLine {
  id: string;
  r1: number;
  c1: number;
  r2: number;
  c2: number;
  r3: number;
  c3: number;
  playerId: string;
  colorHex: string;
}

export interface SosPlayerMeta {
  playerId: string;
  penColor: string;
  tintColor: string;
}

export type SosPhase = 'playing' | 'finished';

export interface SosGameState {
  phase: SosPhase;
  settings: SosSettings;
  activePlayerIds: string[];
  playerMeta: Record<string, SosPlayerMeta>;
  currentTurnIndex: number;
  turnEndsAt: number | null;
  /** Keyed as "r:c" */
  cells: Record<string, SosCell>;
  lines: SosLine[];
  lastCellKey: string | null;
}
