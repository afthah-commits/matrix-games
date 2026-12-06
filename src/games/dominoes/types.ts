export type DominoEnd = 'left' | 'right';

export interface DominoTile {
  id: string;
  a: number;
  b: number;
}

export interface PlacedDomino {
  id: string;
  /** Value facing the left/previous connection */
  left: number;
  /** Value facing the right/next connection */
  right: number;
  isDouble: boolean;
  playedBy: string;
}

export interface DominoesSettings {
  startingTiles: 5 | 7;
  targetScore: 50 | 100;
}

export type DominoesPhase = 'playing' | 'roundEnd' | 'podium';

export interface DominoRoundSummary {
  winnerId: string | null;
  winnerName: string;
  reason: 'domino' | 'blocked';
  pointsAwarded: number;
  remainingPipsByPlayer: Record<string, number>;
}

export interface DominoesGameState {
  phase: DominoesPhase;
  settings: DominoesSettings;
  roundNumber: number;
  playerOrder: string[];
  hands: Record<string, DominoTile[]>;
  boneyard: DominoTile[];
  chain: PlacedDomino[];
  leftEnd: number | null;
  rightEnd: number | null;
  currentTurnIdx: number;
  consecutivePasses: number;
  scores: Record<string, number>;
  lastAction: string;
  roundSummary: DominoRoundSummary | null;
}
