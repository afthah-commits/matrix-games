export type HangmanMode = 'coop' | 'competitive';

export type HangmanCategory = 'cinema' | 'kerala' | 'sports' | 'mixed';

export interface HangmanSettings {
  mode: HangmanMode;
  category: HangmanCategory;
}

export type HangmanPhase = 'playing' | 'roundEnd' | 'podium';

export interface HangmanGameState {
  phase: HangmanPhase;
  settings: HangmanSettings;
  roundNumber: number;
  totalRounds: number;
  playerOrder: string[];
  currentTurnIdx: number;
  secretWord: string;
  hint: string;
  usedWords: string[];
  guessedLetters: string[];
  wrongLetters: string[];
  livesLeft: number;
  maxLives: number;
  scores: Record<string, number>;
  roundWon: boolean;
  lastAction: string;
}
