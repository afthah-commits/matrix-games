export type ThayamTrackLength = 24 | 36;

export interface ThayamSettings {
  trackLength: ThayamTrackLength;
}

export type ThayamPhase = 'playing' | 'finished';

export interface ThayamGameState {
  phase: ThayamPhase;
  settings: ThayamSettings;
  activePlayerIds: string[];
  currentTurnIndex: number;
  positions: Record<string, number>;
  /** 4 sticks: 1 = marked face up */
  sticks: [number, number, number, number];
  lastRoll: number | null;
  statusBanner: string;
  winnerId: string | null;
}
