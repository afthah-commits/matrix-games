export type ScriptMode = 'english' | 'malayalam';

export type NpatCategoryKey = 'name' | 'place' | 'animal' | 'thing';

export interface NpatSettings {
  scriptMode: ScriptMode;
  totalRounds: 3 | 5 | 8;
  roundSeconds: 30 | 45 | 60;
  allowStopButton: boolean;
}

export type NpatAnswers = Record<NpatCategoryKey, string>;

export interface NpatSubmission {
  answers: NpatAnswers;
  locked: boolean;
  submittedAt: number | null;
}

export type NpatPhase = 'wheel' | 'writing' | 'review' | 'podium';

export interface NpatRoundOutcome {
  roundNumber: number;
  letter: string;
  awardedPoints: Record<string, number>;
  cellScores: Record<string, Record<NpatCategoryKey, number>>;
}

export interface NpatGameState {
  roundNumber: number;
  phase: NpatPhase;
  settings: NpatSettings;
  currentLetter: string;
  usedLetters: string[];
  wheelStartedAt: number | null;
  roundStartedAt: number | null;
  roundEndsAt: number | null;
  stoppedByPlayerId: string | null;
  submissions: Record<string, NpatSubmission>;
  /** Keyed as `${playerId}:${category}`, true = forced valid, false = challenged invalid */
  peerOverrides: Record<string, boolean>;
  /** Keyed as `${category}:${normalizedWord}`, verified via optional online Wikipedia lookup */
  onlineValidated?: Record<string, boolean>;
  lastOutcome: NpatRoundOutcome | null;
}
