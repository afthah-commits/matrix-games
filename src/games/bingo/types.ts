export type BingoPhase = 'arrange' | 'playing' | 'finished';

export type BingoLineKind = 'row' | 'col' | 'diag';

export interface BingoSettings {
  /** Number of completed lines needed to win. */
  lineTarget: number;
}

export interface BingoLine {
  id: string;
  kind: BingoLineKind;
  label: string;
  /** Cell indexes (0..24) that make up this line. */
  cells: number[];
}

export interface BingoGameState {
  phase: BingoPhase;
  settings: BingoSettings;
  playerOrder: string[];
  /**
   * Each card is a flat 5×5 = 25 length array holding numbers 1..25.
   * `0` marks an empty cell (Firebase RTDB drops `null` array entries, so a
   * zero is used on the wire instead of null).
   */
  cards: Record<string, number[]>;
  readyPlayers: Record<string, boolean>;
  scores: Record<string, number>;
  /** Completed line ids per player. */
  linesByPlayer: Record<string, string[]>;
  calledNumbers: number[];
  currentCall: number | null;
  lastCallout: string;
  turnIndex: number;
  winnerId: string | null;
}
