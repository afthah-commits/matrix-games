export interface LaneRunnerSettings {
  durationSec: 45 | 60;
}

export interface LaneRunnerGameState {
  phase: 'playing' | 'podium';
  settings: LaneRunnerSettings;
  seed: number;
  playerOrder: string[];
  scores: Record<string, number>;
  endsAt: number;
  lastAction: string;
}
