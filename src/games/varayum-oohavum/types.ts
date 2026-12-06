export type VarayumWordPack = 'nostalgia' | 'movies' | 'mixed';
export type VarayumDrawTime = 45 | 60 | 80;
export type VarayumRoundsPerPlayer = 2 | 3;

export interface VarayumSettings {
  wordPack: VarayumWordPack;
  drawSeconds: VarayumDrawTime;
  turnsPerPlayer: VarayumRoundsPerPlayer;
}

export interface WordPrompt {
  word: string;
  hint: string;
}

export interface StrokePoint {
  x: number;
  y: number;
}

export interface DrawingStroke {
  color: string;
  width: number;
  points: StrokePoint[];
}

export interface GuessEntry {
  id: string;
  playerId: string;
  playerName: string;
  text: string;
  correct: boolean;
}

export type VarayumPhase = 'pick-word' | 'drawing' | 'turn-result' | 'podium';

export interface VarayumGameState {
  phase: VarayumPhase;
  settings: VarayumSettings;
  turnOrder: string[];
  turnIndex: number;
  totalTurns: number;
  drawerId: string;
  wordChoices: WordPrompt[];
  activePrompt: WordPrompt | null;
  strokes: DrawingStroke[];
  guessedPlayerIds: string[];
  guesses: GuessEntry[];
  turnEndsAt: number | null;
  turnPoints: Record<string, number>;
}
