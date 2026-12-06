export type TambolaPace = 'manual' | 'auto4s';

export type TambolaPrizeId =
  | 'earlyFive'
  | 'topLine'
  | 'middleLine'
  | 'bottomLine'
  | 'fullHouse';

export type TambolaTicket = Array<Array<number | null>>; // 3 rows x 9 cols

export interface TambolaPrizeClaim {
  playerId: string;
  playerName: string;
  points: number;
  claimedAtNumber: number;
}

export interface TambolaSettings {
  pace: TambolaPace;
}

export interface TambolaGameState {
  phase: 'playing' | 'podium';
  settings: TambolaSettings;
  playerOrder: string[];
  tickets: Record<string, TambolaTicket>;
  daubs: Record<string, number[]>;
  drawDeck: number[];
  calledNumbers: number[];
  currentNumber: number | null;
  prizes: Record<TambolaPrizeId, TambolaPrizeClaim | null>;
  scores: Record<string, number>;
  bogusCooldownUntil: Record<string, number>;
  lastCallout: string;
  lastClaimBanner: string;
}
