export interface InkBlobSettings {
  durationSec: 90 | 120;
}

export interface BlobInput {
  dx: number;
  dy: number;
  splitSeq: number;
}

export interface BlobCell {
  id: string;
  ownerId: string;
  name: string;
  color: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  mass: number;
  mergeAt: number;
  isBot: boolean;
}

export interface FoodPellet {
  id: number;
  x: number;
  y: number;
  color: string;
}

export interface EraserVirus {
  id: number;
  x: number;
  y: number;
  r: number;
}

export interface InkBlobGameState {
  phase: 'playing' | 'podium';
  settings: InkBlobSettings;
  playerOrder: string[];
  cells: BlobCell[];
  foods: FoodPellet[];
  viruses: EraserVirus[];
  inputs: Record<string, BlobInput>;
  lastSplitSeq: Record<string, number>;
  respawnAt: Record<string, number>;
  bonusPoints: Record<string, number>;
  scores: Record<string, number>;
  endsAt: number;
  lastAction: string;
}
