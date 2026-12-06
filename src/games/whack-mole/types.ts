export type WhackSpeed = 'normal' | 'turbo';

export interface WhackSettings {
  speed: WhackSpeed;
}

export type BurrowEntity = 'none' | 'kokkachi' | 'golden' | 'helmet';

export interface WhackGameState {
  phase: 'playing' | 'podium';
  settings: WhackSettings;
  playerOrder: string[];
  scores: Record<string, number>;
  endsAt: number;
  lastAction: string;
}
