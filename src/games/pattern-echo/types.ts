export type EchoPadCount = 4 | 6;

export type EchoSpeed = 'normal' | 'turbo';

export type EchoPlayerStatus = 'alive' | 'cleared' | 'eliminated';

export interface PatternEchoSettings {
  padCount: EchoPadCount;
  speed: EchoSpeed;
}

export type EchoPhase = 'watching' | 'input' | 'podium';

export interface PatternEchoGameState {
  phase: EchoPhase;
  settings: PatternEchoSettings;
  roundNumber: number;
  sequence: number[];
  playerOrder: string[];
  playerStatus: Record<string, EchoPlayerStatus>;
  progress: Record<string, number>;
  scores: Record<string, number>;
  phaseStartedAt: number;
  phaseEndsAt: number;
  lastAction: string;
}
