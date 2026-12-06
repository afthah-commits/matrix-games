export type PenaltyFormat = 'bo5' | 'blitz3';

export type GoalZone = 0 | 1 | 2 | 3 | 4 | 5;
// 0: Top-Left, 1: Top-Center, 2: Top-Right
// 3: Bottom-Left, 4: Bottom-Center, 5: Bottom-Right

export interface PenaltySettings {
  format: PenaltyFormat;
}

export interface PenaltyKickRecord {
  round: number;
  shooterId: string;
  keeperId: string;
  shooterZone: GoalZone;
  keeperZone: GoalZone;
  power: number; // 1..3 visual power
  scored: boolean;
}

export type PenaltyPhase = 'aim' | 'reveal' | 'finished';

export interface PenaltyGameState {
  phase: PenaltyPhase;
  settings: PenaltySettings;
  rotationOrder: string[];
  matchScores: Record<string, number>;
  kickIndex: number; // 0-based overall kick count (even=P0 shoots, odd=P1 shoots)
  totalBaseKicksPerSide: number;
  shooterChoice: { zone: GoalZone; power: number } | null;
  keeperChoice: GoalZone | null;
  history: PenaltyKickRecord[];
  scoresByPlayer: Record<string, number>;
  lastKick: PenaltyKickRecord | null;
  winnerId: string | 'tie' | null;
  phaseEndsAt: number;
  lastAction: string;
}
