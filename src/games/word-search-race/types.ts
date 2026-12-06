export type WordSearchTheme = 'kerala' | 'food' | 'animals' | 'tech';

export interface WordSearchSettings {
  theme: WordSearchTheme;
  durationSec: 60 | 90;
}

export interface WordPlacement {
  word: string;
  cells: Array<{ r: number; c: number }>;
  claimedBy: string | null;
}

export interface WordSearchGameState {
  phase: 'playing' | 'podium';
  settings: WordSearchSettings;
  grid: string[][];
  words: WordPlacement[];
  playerOrder: string[];
  playerColors: Record<string, string>;
  scores: Record<string, number>;
  endsAt: number;
  lastClaimText: string;
}
