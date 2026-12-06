export type MemoryBoardSize = '4x4' | '4x5' | '6x6';
export type MemoryPeekSeconds = 0 | 2;

export interface MemorySettings {
  boardSize: MemoryBoardSize;
  peekSeconds: MemoryPeekSeconds;
}

export interface MemoryCard {
  index: number;
  pairId: string;
  emoji: string;
  label: string;
  matchedBy: string | null;
}

export type MemoryPhase = 'peek' | 'playing' | 'mismatch-wait' | 'finished';

export interface MemoryGameState {
  phase: MemoryPhase;
  settings: MemorySettings;
  activePlayerIds: string[];
  currentTurnIndex: number;
  cards: MemoryCard[];
  flippedIndices: number[];
  /** Memory map for Practice Bots: cardIndex -> pairId */
  botMemory: Record<number, string>;
  pairScores: Record<string, number>;
  peekEndsAt: number | null;
}
