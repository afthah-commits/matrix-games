export interface FruitSliceSettings {
  durationSec: 45 | 60;
}

export interface FruitSliceGameState {
  phase: 'playing' | 'podium';
  settings: FruitSliceSettings;
  seed: number;
  playerOrder: string[];
  scores: Record<string, number>;
  endsAt: number;
  lastAction: string;
}
