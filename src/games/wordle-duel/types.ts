export type WordleLetterStatus = 'correct' | 'present' | 'absent';

export interface WordleSettings {
  rounds: 1 | 3;
}

export interface WordleGuessRow {
  word: string;
  statuses: WordleLetterStatus[];
}

export interface WordleGameState {
  phase: 'playing' | 'roundEnd' | 'podium';
  settings: WordleSettings;
  roundNumber: number;
  secretWord: string;
  usedWords: string[];
  playerOrder: string[];
  guesses: Record<string, WordleGuessRow[]>;
  finishedPlayers: Record<string, boolean>;
  solvedBy: Record<string, boolean>;
  scores: Record<string, number>;
  lastAction: string;
}
