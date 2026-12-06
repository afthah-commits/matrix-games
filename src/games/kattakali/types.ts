export type KattakaliGridSize = 4 | 6 | 8;
export type KattakaliTurnTimer = 0 | 15 | 30;

export interface KattakaliSettings {
  gridSize: KattakaliGridSize;
  turnSeconds: KattakaliTurnTimer;
}

export interface PenStyle {
  name: string;
  hex: string;
  tintHex: string;
}

export interface KattakaliPlayerMeta {
  playerId: string;
  initial: string;
  pen: PenStyle;
}

export type KattakaliPhase = 'playing' | 'finished';

export interface KattakaliGameState {
  phase: KattakaliPhase;
  settings: KattakaliSettings;
  activePlayerIds: string[];
  playerMeta: Record<string, KattakaliPlayerMeta>;
  currentTurnIndex: number;
  turnEndsAt: number | null;
  /** Keyed as "h:r:c" or "v:r:c" -> claiming playerId */
  edges: Record<string, string>;
  /** Keyed as "r:c" -> claiming playerId */
  boxes: Record<string, string>;
  lastEdgeKey: string | null;
  streakCount: number;
}
