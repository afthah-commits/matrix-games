import { sampleQuizQuestions } from './questionBank';
import type { QuizClashGameState, QuizSettings } from './types';

export const QUESTION_DURATION_MS = 12000;

export function createInitialQuizState(
  settings?: Partial<QuizSettings>
): QuizClashGameState {
  const category = settings?.category ?? 'mixed';
  const questionCount = settings?.questionCount ?? 5;
  const questions = sampleQuizQuestions(category, questionCount);
  const now = Date.now();

  return {
    phase: 'question',
    settings: { category, questionCount },
    questions,
    currentIndex: 0,
    questionStartedAt: now,
    questionEndsAt: now + QUESTION_DURATION_MS,
    answers: {},
    totalPoints: {},
  };
}

export function computeQuizPoints(
  correct: boolean,
  answeredAt: number,
  questionEndsAt: number
): number {
  if (!correct) return 0;
  const remaining = Math.max(0, Math.min(QUESTION_DURATION_MS, questionEndsAt - answeredAt));
  const speedBonus = Math.round((remaining / QUESTION_DURATION_MS) * 500);
  return 500 + speedBonus;
}
