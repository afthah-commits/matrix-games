export type StackSpeed = 'normal' | 'turbo';

export interface TowerStackerSettings {
  speed: StackSpeed;
  targetBlocks: 15 | 20;
}

export interface TowerStackerGameState {
  phase: 'playing' | 'podium';
  settings: TowerStackerSettings;
  playerOrder: string[];
  heights: Record<string, number>;
  finished: Record<string, boolean>;
  scores: Record<string, number>;
  lastAction: string;
}
