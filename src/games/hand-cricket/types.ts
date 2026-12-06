export type WicketFormat = 1 | 2 | 3;
export type BallsFormat = 6 | 0; // 6 = 1 Over (6 balls), 0 = Unlimited balls
export type FingerValue = 1 | 2 | 3 | 4 | 5 | 6;
export type OddEvenChoice = 'odd' | 'even';

export interface HandCricketSettings {
  wickets: WicketFormat;
  maxBalls: BallsFormat;
}

export type HandCricketPhase =
  | 'toss-call'
  | 'toss-fingers'
  | 'toss-decision'
  | 'batting'
  | 'clash-reveal'
  | 'innings-break'
  | 'match-summary';

export interface BallOutcome {
  ballNumber: number;
  innings: 1 | 2;
  batterId: string;
  bowlerId: string;
  batterFinger: FingerValue;
  bowlerFinger: FingerValue;
  isOut: boolean;
  runsScored: number;
}

export interface InningsScore {
  batterId: string;
  bowlerId: string;
  runs: number;
  wickets: number;
  balls: number;
  log: BallOutcome[];
}

export interface HandCricketGameState {
  phase: HandCricketPhase;
  settings: HandCricketSettings;
  /** Ordered list of all players for spectator rotation: [0, 1] are active duelists */
  rotationOrder: string[];
  tossCallerId: string;
  tossCall: OddEvenChoice | null;
  tossPicks: Record<string, FingerValue>;
  tossWinnerId: string | null;
  inningsNumber: 1 | 2;
  batterId: string | null;
  bowlerId: string | null;
  innings1: InningsScore | null;
  innings2: InningsScore | null;
  target: number | null;
  shotClockEndsAt: number | null;
  ballPicks: Record<string, FingerValue>;
  lastBall: BallOutcome | null;
  winnerId: string | 'tie' | null;
}
