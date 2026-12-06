export type QuizCategoryId = 'mixed' | 'cinema' | 'sports' | 'science';
export type QuizQuestionCount = 5 | 8 | 10;

export interface QuizSettings {
  category: QuizCategoryId;
  questionCount: QuizQuestionCount;
}

export interface QuizQuestion {
  id: string;
  topic: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  fact: string;
}

export interface QuizAnswer {
  optionIndex: number;
  answeredAt: number;
  points: number;
  correct: boolean;
}

export type QuizPhase = 'question' | 'reveal' | 'podium';

export interface QuizClashGameState {
  phase: QuizPhase;
  settings: QuizSettings;
  questions: QuizQuestion[];
  currentIndex: number;
  questionStartedAt: number;
  questionEndsAt: number;
  answers: Record<string, QuizAnswer>;
  totalPoints: Record<string, number>;
}
