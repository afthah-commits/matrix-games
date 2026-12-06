import type { Player } from '../../types/room';
import type {
  MathDifficulty,
  MathQuestion,
  QuickMathGameState,
  QuickMathSettings,
} from './types';

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function generateMathQuestion(
  baseSeed: number,
  qIdx: number,
  difficulty: MathDifficulty
): MathQuestion {
  const rng = seededRand(baseSeed + (qIdx + 1) * 7919);
  const pickInt = (min: number, max: number) =>
    min + Math.floor(rng() * (max - min + 1));

  let prompt = '';
  let answer = 0;

  if (difficulty === 'arithmetic') {
    const opRoll = Math.floor(rng() * 3);
    if (opRoll === 0) {
      const a = pickInt(11, 79);
      const b = pickInt(12, 68);
      answer = a + b;
      prompt = `${a} + ${b} = ?`;
    } else if (opRoll === 1) {
      const b = pickInt(9, 45);
      const ans = pickInt(8, 60);
      const a = b + ans;
      answer = ans;
      prompt = `${a} − ${b} = ?`;
    } else {
      const a = pickInt(4, 15);
      const b = pickInt(3, 12);
      answer = a * b;
      prompt = `${a} × ${b} = ?`;
    }
  } else {
    const opRoll = Math.floor(rng() * 4);
    if (opRoll === 0) {
      const a = pickInt(7, 19);
      const b = pickInt(6, 14);
      answer = a * b;
      prompt = `${a} × ${b} = ?`;
    } else if (opRoll === 1) {
      const b = pickInt(4, 14);
      const ans = pickInt(4, 18);
      const a = b * ans;
      answer = ans;
      prompt = `${a} ÷ ${b} = ?`;
    } else if (opRoll === 2) {
      const mod = pickInt(4, 11);
      const q = pickInt(2, 9);
      const rem = pickInt(1, mod - 1);
      const a = q * mod + rem;
      answer = rem;
      prompt = `${a} % ${mod} = ?`;
    } else {
      const x = pickInt(3, 15);
      const mult = pickInt(3, 9);
      const extra = pickInt(2, 18);
      const rhs = x * mult + extra;
      answer = x;
      prompt = `(□ × ${mult}) + ${extra} = ${rhs}`;
    }
  }

  const distractors = new Set<number>();
  const offsets = [-10, -4, -3, -2, -1, 1, 2, 3, 4, 5, 8, 10, 12];
  let safety = 0;
  while (distractors.size < 3 && safety < 50) {
    safety++;
    const delta = offsets[Math.floor(rng() * offsets.length)];
    const cand = answer + delta;
    if (cand >= 0 && cand !== answer) {
      distractors.add(cand);
    }
  }
  while (distractors.size < 3) {
    distractors.add(answer + distractors.size + 1);
  }

  const options = [answer, ...Array.from(distractors)];
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }

  return { prompt, answer, options };
}

export function getComboMultiplier(streak: number): 1 | 2 | 3 {
  if (streak >= 6) return 3;
  if (streak >= 3) return 2;
  return 1;
}

export function createInitialQuickMathState(
  players: Player[],
  settings: QuickMathSettings,
  now = Date.now()
): QuickMathGameState {
  const active = players.slice(0, 8);
  const playerOrder = active.map((p) => p.id);
  const questionIndex: Record<string, number> = {};
  const streaks: Record<string, number> = {};
  const scores: Record<string, number> = {};
  const frozenUntil: Record<string, number> = {};

  for (const pid of playerOrder) {
    questionIndex[pid] = 0;
    streaks[pid] = 0;
    scores[pid] = 0;
    frozenUntil[pid] = 0;
  }

  return {
    phase: 'playing',
    settings,
    seed: Math.floor(10000 + Math.random() * 89999),
    playerOrder,
    questionIndex,
    streaks,
    scores,
    frozenUntil,
    endsAt: now + settings.durationSec * 1000,
    lastAction: 'Race on! Solve fast to build your 3× streak!',
  };
}

export function submitMathAnswer(
  state: QuickMathGameState,
  playerId: string,
  chosenOption: number,
  playerName: string,
  now = Date.now()
): { nextState: QuickMathGameState; correct: boolean } | null {
  if (state.phase !== 'playing') return null;
  if ((state.frozenUntil[playerId] ?? 0) > now) return null;

  const qIdx = state.questionIndex[playerId] ?? 0;
  const q = generateMathQuestion(state.seed, qIdx, state.settings.difficulty);

  if (chosenOption === q.answer) {
    const nextStreak = (state.streaks[playerId] ?? 0) + 1;
    const mult = getComboMultiplier(nextStreak);
    const pts = 10 * mult;
    return {
      correct: true,
      nextState: {
        ...state,
        questionIndex: { ...state.questionIndex, [playerId]: qIdx + 1 },
        streaks: { ...state.streaks, [playerId]: nextStreak },
        scores: { ...state.scores, [playerId]: (state.scores[playerId] ?? 0) + pts },
        lastAction:
          mult > 1
            ? `🔥 ${playerName} hit ${mult}× streak (+${pts} pts)!`
            : `${playerName} solved #${qIdx + 1} (+${pts} pts)`,
      },
    };
  }

  return {
    correct: false,
    nextState: {
      ...state,
      streaks: { ...state.streaks, [playerId]: 0 },
      frozenUntil: { ...state.frozenUntil, [playerId]: now + 1500 },
      lastAction: `💦 Ink blot! ${playerName} got frozen for 1.5s`,
    },
  };
}
