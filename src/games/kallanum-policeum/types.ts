export type RoleKind = 'royal' | 'police' | 'thief';

export interface RoleDefinition {
  id: string;
  label: string;
  malayalamLabel: string;
  emoji: string;
  points: number;
  kind: RoleKind;
}

export interface KallanSettings {
  totalRounds: 3 | 5 | 10;
  turnSeconds: 15 | 30 | 45;
  twoThievesMode: boolean;
  customRoles: RoleDefinition[];
}

export interface ChitItem {
  chitIndex: number;
  roleId: string;
  label: string;
  malayalamLabel: string;
  emoji: string;
  points: number;
  kind: RoleKind;
  claimedBy: string | null;
  rotation: number;
  offsetX: number;
  offsetY: number;
}

export type KallanPhase =
  | 'chit-toss'
  | 'reveal-wait'
  | 'investigation'
  | 'round-result'
  | 'podium';

export interface RoundOutcome {
  roundNumber: number;
  policePlayerId: string;
  thiefPlayerIds: string[];
  accusedPlayerIds: string[];
  caughtPlayerIds: string[];
  allThievesCaught: boolean;
  partialCatch: boolean;
  timedOut: boolean;
  awardedPoints: Record<string, number>;
  rolesByPlayer: Record<string, RoleDefinition>;
  headline: string;
  subline: string;
}

export interface KallanGameState {
  roundNumber: number;
  phase: KallanPhase;
  settings: KallanSettings;
  chits: ChitItem[];
  policePlayerId: string | null;
  policeRevealedAt: number | null;
  investigationEndsAt: number | null;
  selectedSuspectIds: string[];
  lastOutcome: RoundOutcome | null;
  roundHistory: RoundOutcome[];
}
