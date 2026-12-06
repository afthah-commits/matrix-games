export type VadamvaliFormat = 1 | 3;
export type VadamvaliMode = 'classic' | 'rhythm';
export type VadamvaliTeam = 'banana' | 'laterite';

export interface VadamvaliSettings {
  bestOf: VadamvaliFormat;
  mode: VadamvaliMode;
  teamAssignments: Record<string, VadamvaliTeam>;
}

export type VadamvaliPhase = 'countdown' | 'pulling' | 'round-win' | 'match-win';

export interface VadamvaliGameState {
  phase: VadamvaliPhase;
  settings: VadamvaliSettings;
  roundNumber: number;
  countdownEndsAt: number | null;
  /** -100 = Banana Leaf wins, +100 = Laterite wins */
  ropeOffset: number;
  bananaWins: number;
  lateriteWins: number;
  lastRoundWinner: VadamvaliTeam | null;
  matchWinner: VadamvaliTeam | null;
  pullCounts: Record<string, number>;
  lastPullTeam: VadamvaliTeam | null;
}
