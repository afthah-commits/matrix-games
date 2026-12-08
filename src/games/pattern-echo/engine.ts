import type { Player } from '../../types/room';
import type {
  EchoPadCount,
  EchoPlayerStatus,
  EchoSpeed,
  PatternEchoGameState,
  PatternEchoSettings,
} from './types';

export interface EchoPadMeta {
  index: number;
  label: string;
  color: string;
  glow: string;
  freq: number;
}

export const ECHO_PADS: EchoPadMeta[] = [
  { index: 0, label: 'Banana', color: '#2E6F40', glow: '#4ADE80', freq: 261.63 },
  { index: 1, label: 'Laterite', color: '#C84B31', glow: '#FB7185', freq: 293.66 },
  { index: 2, label: 'Turmeric', color: '#D99B26', glow: '#FACC15', freq: 329.63 },
  { index: 3, label: 'Ink Blue', color: '#1E3A5F', glow: '#60A5FA', freq: 392.0 },
  { index: 4, label: 'Plum', color: '#7C3AED', glow: '#C084FC', freq: 440.0 },
  { index: 5, label: 'Backwater', color: '#0D9488', glow: '#2DD4BF', freq: 523.25 },
];

export function getWatchStepMs(speed: EchoSpeed): number {
  return speed === 'turbo' ? 380 : 620;
}

export function getWatchDurationMs(seqLen: number, speed: EchoSpeed): number {
  return seqLen * getWatchStepMs(speed) + 450;
}

export function getInputDurationMs(seqLen: number, speed: EchoSpeed): number {
  return (speed === 'turbo' ? 4000 : 5500) + seqLen * (speed === 'turbo' ? 650 : 950);
}

function randomPad(padCount: EchoPadCount): number {
  return Math.floor(Math.random() * padCount);
}

export function createInitialPatternEchoState(
  players: Player[],
  settings: PatternEchoSettings,
  now = Date.now()
): PatternEchoGameState {
  const active = players.slice(0, 6);
  const playerOrder = active.map((p) => p.id);
  const playerStatus: Record<string, EchoPlayerStatus> = {};
  const progress: Record<string, number> = {};
  const scores: Record<string, number> = {};

  for (const pid of playerOrder) {
    playerStatus[pid] = 'alive';
    progress[pid] = 0;
    scores[pid] = 0;
  }

  const sequence = [randomPad(settings.padCount), randomPad(settings.padCount)];
  const watchMs = getWatchDurationMs(sequence.length, settings.speed);

  return {
    phase: 'watching',
    settings,
    roundNumber: 1,
    sequence,
    playerOrder,
    playerStatus,
    progress,
    scores,
    phaseStartedAt: now,
    phaseEndsAt: now + watchMs,
    lastAction: 'Watch carefully & listen to the 2-note pattern!',
  };
}

export function transitionWatchToInput(
  state: PatternEchoGameState,
  now = Date.now()
): PatternEchoGameState | null {
  if (state.phase !== 'watching') return null;
  const inputMs = getInputDurationMs(state.sequence.length, state.settings.speed);
  return {
    ...state,
    phase: 'input',
    phaseStartedAt: now,
    phaseEndsAt: now + inputMs,
    lastAction: `Your turn! Repeat the ${state.sequence.length}-note echo!`,
  };
}

function maybeAdvanceEchoRound(
  state: PatternEchoGameState,
  now: number
): PatternEchoGameState {
  const activeSurvivors = state.playerOrder.filter(
    (pid) => state.playerStatus[pid] !== 'eliminated'
  );

  if (activeSurvivors.length <= 1) {
    const bonusScores = { ...state.scores };
    if (activeSurvivors.length === 1) {
      const winnerId = activeSurvivors[0];
      bonusScores[winnerId] = (bonusScores[winnerId] ?? 0) + 30;
    }
    return {
      ...state,
      phase: 'podium',
      scores: bonusScores,
      lastAction:
        activeSurvivors.length === 1
          ? 'Last player standing takes the crown!'
          : 'Everyone missed! Final scores tallied.',
    };
  }

  const anyoneStillTyping = activeSurvivors.some(
    (pid) => state.playerStatus[pid] === 'alive'
  );
  if (anyoneStillTyping) return state;

  // All remaining non-eliminated players cleared this round -> grow sequence!
  const nextSeq = [...state.sequence, randomPad(state.settings.padCount)];
  const nextStatus: Record<string, EchoPlayerStatus> = { ...state.playerStatus };
  const nextProgress: Record<string, number> = { ...state.progress };
  for (const pid of state.playerOrder) {
    if (nextStatus[pid] === 'cleared') {
      nextStatus[pid] = 'alive';
    }
    nextProgress[pid] = 0;
  }

  const watchMs = getWatchDurationMs(nextSeq.length, state.settings.speed);
  return {
    ...state,
    phase: 'watching',
    roundNumber: state.roundNumber + 1,
    sequence: nextSeq,
    playerStatus: nextStatus,
    progress: nextProgress,
    phaseStartedAt: now,
    phaseEndsAt: now + watchMs,
    lastAction: `Round ${state.roundNumber + 1}: Watch the ${nextSeq.length}-note echo!`,
  };
}

export function submitEchoTap(
  state: PatternEchoGameState,
  playerId: string,
  padIdx: number,
  playerName: string,
  now = Date.now()
): { nextState: PatternEchoGameState; correct: boolean; completedRound: boolean } | null {
  const statusMap = state.playerStatus || {};
  const progressMap = state.progress || {};
  const scoresMap = state.scores || {};
  const sequence = state.sequence || [];
  if (state.phase !== 'input') return null;
  if (statusMap[playerId] !== 'alive') return null;

  const idx = progressMap[playerId] ?? 0;
  const expected = sequence[idx];

  if (padIdx !== expected) {
    const failedState: PatternEchoGameState = {
      ...state,
      playerStatus: { ...statusMap, [playerId]: 'eliminated' },
      lastAction: `💥 ${playerName} തെറ്റിപ്പോയി!`,
    };
    return {
      correct: false,
      completedRound: false,
      nextState: maybeAdvanceEchoRound(failedState, now),
    };
  }

  const nextIdx = idx + 1;
  const completedRound = nextIdx >= sequence.length;
  const nextStatus: Record<string, EchoPlayerStatus> = {
    ...statusMap,
    [playerId]: completedRound ? 'cleared' : 'alive',
  };
  const nextScores = {
    ...scoresMap,
    [playerId]:
      (scoresMap[playerId] ?? 0) + (completedRound ? sequence.length * 10 : 0),
  };

  const steppedState: PatternEchoGameState = {
    ...state,
    playerStatus: nextStatus,
    progress: { ...progressMap, [playerId]: nextIdx },
    scores: nextScores,
    lastAction: completedRound
      ? `✅ ${playerName} ${sequence.length} സ്വരങ്ങളും ശരിയാക്കി!`
      : state.lastAction,
  };

  return {
    correct: true,
    completedRound,
    nextState: maybeAdvanceEchoRound(steppedState, now),
  };
}

export function resolveEchoTimeout(
  state: PatternEchoGameState,
  now = Date.now()
): PatternEchoGameState | null {
  if (state.phase !== 'input') return null;
  const nextStatus = { ...state.playerStatus };
  for (const pid of state.playerOrder) {
    if (nextStatus[pid] === 'alive') {
      nextStatus[pid] = 'eliminated';
    }
  }
  const updated: PatternEchoGameState = {
    ...state,
    playerStatus: nextStatus,
    lastAction: "Time's up for un-cleared players!",
  };
  return maybeAdvanceEchoRound(updated, now);
}
