export type CardColor = 'green' | 'red' | 'yellow' | 'blue';
export type CardValue =
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | 'skip'
  | 'reverse'
  | 'draw2'
  | 'wild';

export interface OruCardItem {
  id: string;
  color: CardColor | 'wild';
  value: CardValue;
}

export type OruStartingCards = 5 | 7;

export interface OruCardSettings {
  startingCards: OruStartingCards;
  stackDrawTwo: boolean;
}

export type OruPhase = 'playing' | 'finished';

export interface OruCardGameState {
  phase: OruPhase;
  settings: OruCardSettings;
  turnOrder: string[];
  currentTurnIndex: number;
  direction: 1 | -1;
  deck: OruCardItem[];
  discardPile: OruCardItem[];
  activeColor: CardColor;
  hands: Record<string, OruCardItem[]>;
  pendingDraw: number;
  calledOruCard: Record<string, boolean>;
  statusBanner: string;
  winnerId: string | null;
}
