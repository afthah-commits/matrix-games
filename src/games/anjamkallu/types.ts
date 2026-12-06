export type AnjamTargetStages = 3 | 5;

export interface AnjamSettings {
  maxStages: AnjamTargetStages;
}

export interface AnjamProgress {
  stage: number; // 1..maxStages
  subStep: number;
  points: number;
}

export type AnjamPhase = 'playing' | 'finished';

export interface AnjamGameState {
  phase: AnjamPhase;
  settings: AnjamSettings;
  activePlayerIds: string[];
  currentTurnIndex: number;
  progress: Record<string, AnjamProgress>;
  statusBanner: string;
  winnerId: string | null;
}
