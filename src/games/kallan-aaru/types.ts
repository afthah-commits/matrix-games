export type ImposterPackId = 'spots' | 'movies' | 'objects';
export type ImposterDiscussionSeconds = 45 | 60 | 90;
export type ImposterRounds = 3 | 5;

export interface KallanAaruSettings {
  packId: ImposterPackId;
  discussionSeconds: ImposterDiscussionSeconds;
  totalRounds: ImposterRounds;
}

export interface SecretWordEntry {
  word: string;
  malayalam: string;
  category: string;
  safeClues: string[];
  imposterClues: string[];
}

export interface ClueRecord {
  playerId: string;
  playerName: string;
  text: string;
}

export type KallanAaruPhase =
  | 'chit-peek'
  | 'clues'
  | 'voting'
  | 'imposter-guess'
  | 'round-result'
  | 'podium';

export interface KallanAaruOutcome {
  roundNumber: number;
  word: string;
  malayalam: string;
  imposterIds: string[];
  votedOutId: string | null;
  imposterCaught: boolean;
  imposterGuessedWord: string | null;
  imposterStoleHalf: boolean;
  awardedPoints: Record<string, number>;
  headline: string;
  subline: string;
}

export interface KallanAaruGameState {
  phase: KallanAaruPhase;
  roundNumber: number;
  settings: KallanAaruSettings;
  turnOrder: string[];
  imposterIds: string[];
  secretEntry: SecretWordEntry;
  usedWords: string[];
  readyPlayerIds: string[];
  clueTurnIndex: number;
  clues: ClueRecord[];
  votes: Record<string, string>;
  votingEndsAt: number | null;
  caughtImposterId: string | null;
  lastOutcome: KallanAaruOutcome | null;
}
