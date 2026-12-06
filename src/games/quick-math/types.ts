export type MathDifficulty = 'arithmetic' | 'brain';

export interface QuickMathSettings {
  difficulty: MathDifficulty;
  durationSec: 45 | 60;
}

export interface MathQuestion {
  prompt: string;
  answer: number;
  options: number[];
}

export interface QuickMathGameState {
  phase: 'playing' | 'podium';
  settings: QuickMathSettings;
  seed: number;
  playerOrder: string[];
  questionIndex: Record<string, number>;
  streaks: Record<string, number>;
  scores: Record<string, number>;
  frozenUntil: Record<string, number>;
  endsAt: number;
  lastAction: string;
}
