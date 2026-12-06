export type ThumbWarFormat = 1 | 3;
export type PinHoldDuration = 2500 | 3500;
export type ThumbPosture = 'ready' | 'dodging' | 'exposed' | 'pinning' | 'pinned';

export interface ThumbWarSettings {
  bestOf: ThumbWarFormat;
  pinHoldMs: PinHoldDuration;
}

export interface ThumbState {
  posture: ThumbPosture;
  postureUntil: number;
}

export type ThumbWarPhase = 'duel' | 'pin-hold' | 'round-win' | 'match-win';

export interface ThumbWarGameState {
  phase: ThumbWarPhase;
  settings: ThumbWarSettings;
  rotationOrder: string[];
  roundNumber: number;
  thumbs: Record<string, ThumbState>;
  pinnerId: string | null;
  pinnedId: string | null;
  pinStartedAt: number | null;
  pinEndsAt: number | null;
  escapeProgress: number; // 0..100
  p1Wins: number;
  p2Wins: number;
  lastRoundWinner: string | null;
  matchWinner: string | null;
  statusBanner: string;
}
