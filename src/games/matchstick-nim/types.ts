export type NimRuleMode = 'misere' | 'normal';

export interface NimSettings {
  rule: NimRuleMode;
}

export interface NimGameState {
  phase: 'playing' | 'finished';
  settings: NimSettings;
  rotationOrder: string[];
  matchScores: Record<string, number>;
  currentTurnIdx: 0 | 1;
  rows: number[]; // [1, 3, 5, 7] remaining matchsticks per row
  winnerId: string | 'tie' | null;
  lastAction: string;
}
