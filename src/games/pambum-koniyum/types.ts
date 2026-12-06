export type PambumPhase = 'playing' | 'podium';

export interface PambumJump {
  from: number;
  to: number;
  kind: 'ladder' | 'snake';
}

export interface PambumSettings {
  exactFinish: boolean;
  bonusOnSix: boolean;
}

export interface PambumGameState {
  phase: PambumPhase;
  settings: PambumSettings;
  playerOrder: string[];
  currentTurnIdx: number;
  positions: Record<string, number>;
  lastRoll: number | null;
  lastRollerId: string | null;
  consecutiveSixes: number;
  rollSeq: number;
  lastEvent: string;
  lastMovePath: number[];
  lastJump: PambumJump | null;
  winnerId: string | null;
}
