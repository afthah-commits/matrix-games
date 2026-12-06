export type RpsSign = 'rock' | 'paper' | 'scissors';

export type RpsFormat = 'lives' | 'points';

export interface RpsSettings {
  format: RpsFormat;
}

export type RpsPhase = 'picking' | 'reveal' | 'podium';

export interface RpsRoundOutcome {
  headline: string;
  subline: string;
  winningSign: RpsSign | null;
  losingSign: RpsSign | null;
  winners: string[];
  losers: string[];
  isChaoticDraw: boolean;
}

export interface RpsGameState {
  phase: RpsPhase;
  settings: RpsSettings;
  roundNumber: number;
  maxRounds: number;
  playerOrder: string[];
  lives: Record<string, number>;
  scores: Record<string, number>;
  choices: Record<string, RpsSign | null>;
  phaseEndsAt: number;
  outcome: RpsRoundOutcome | null;
}
