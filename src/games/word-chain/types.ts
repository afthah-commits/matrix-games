export type WordChainBaseTimer = 12 | 15 | 20;
export type WordChainLives = 2 | 3;

export interface WordChainSettings {
  baseSeconds: WordChainBaseTimer;
  startingLives: WordChainLives;
}

export interface ChainLink {
  word: string;
  playerId: string;
  playerName: string;
}

export type WordChainPhase = 'playing' | 'podium';

export interface WordChainGameState {
  phase: WordChainPhase;
  settings: WordChainSettings;
  turnOrder: string[];
  currentTurnIndex: number;
  lives: Record<string, number>;
  currentWord: string;
  requiredLetter: string;
  usedWords: string[];
  chainHistory: ChainLink[];
  turnEndsAt: number;
  lastEventMessage: string | null;
  winnerId: string | null;
}
