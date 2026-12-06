export type TokensPerPlayer = 2 | 4;

export interface AshtapadamSettings {
  tokensPerPlayer: TokensPerPlayer;
}

export interface AshtapadamToken {
  id: number;
  /** 0 = home base safe square, 1..23 = spiral path, 24 = central palace goal */
  step: number;
}

export interface AshtapadamPlayerMeta {
  playerId: string;
  slotIndex: 0 | 1 | 2 | 3;
  colorHex: string;
  bgClass: string;
  label: string;
}

export type AshtapadamPhase = 'roll' | 'move' | 'finished';

export interface AshtapadamGameState {
  phase: AshtapadamPhase;
  settings: AshtapadamSettings;
  activePlayerIds: string[];
  playerMeta: Record<string, AshtapadamPlayerMeta>;
  currentTurnIndex: number;
  /** 4 cowrie shells: 1 = mouth up, 0 = mouth down */
  cowries: [number, number, number, number];
  lastRollValue: number | null;
  tokens: Record<string, AshtapadamToken[]>;
  statusBanner: string;
  winnerId: string | null;
}
