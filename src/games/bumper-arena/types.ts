export type BumperMode = 'royale' | 'knockouts';

export interface BumperSettings {
  mode: BumperMode;
}

export interface BumperInput {
  dx: number; // -1..1
  dy: number; // -1..1
  dashSeq: number;
}

export interface BumperRacer {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  r: number;
  alive: boolean;
  respawnAt: number;
  shieldUntil: number;
  dashCooldownUntil: number;
  lastDashSeq: number;
  lastHitBy: string | null;
  lastHitAt: number;
  kills: number;
  score: number;
  isBot: boolean;
}

export interface BumperGameState {
  phase: 'playing' | 'podium';
  settings: BumperSettings;
  racers: Record<string, BumperRacer>;
  inputs: Record<string, BumperInput>;
  arenaRadius: number;
  endsAt: number;
  lastAction: string;
}
