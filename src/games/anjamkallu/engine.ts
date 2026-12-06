import type { Player } from '../../types/room';
import type { AnjamGameState, AnjamProgress, AnjamSettings } from './types';

// For each stage 1..5, sequence of pebbles to grab per toss
export const STAGE_PATTERNS: Record<number, number[]> = {
  1: [1, 1, 1, 1],
  2: [2, 2],
  3: [3, 1],
  4: [4],
  5: [4], // Grand Finale rapid toss
};

export function getRequiredPickCount(stage: number, subStep: number): number {
  const pattern = STAGE_PATTERNS[stage] ?? [1];
  return pattern[subStep] ?? 1;
}

export function getTossDurationMs(stage: number): number {
  return stage >= 5 ? 2400 : stage === 4 ? 2800 : 3200;
}

export function createInitialAnjamState(
  players: Player[],
  settings?: Partial<AnjamSettings>
): AnjamGameState {
  const seated = players.slice(0, 4);
  const maxStages = settings?.maxStages ?? 5;
  const progress: Record<string, AnjamProgress> = {};
  seated.forEach((p) => {
    progress[p.id] = { stage: 1, subStep: 0, points: 0 };
  });

  return {
    phase: 'playing',
    settings: { maxStages },
    activePlayerIds: seated.map((p) => p.id),
    currentTurnIndex: 0,
    progress,
    statusBanner: `${seated[0]?.name}'s turn — Stage 1 (Pick 1 pebble per toss)!`,
    winnerId: null,
  };
}

export function applyAnjamCatchSuccess(
  state: AnjamGameState,
  playerId: string,
  playerName: string
): AnjamGameState | null {
  if (state.phase !== 'playing') return null;
  if (state.activePlayerIds[state.currentTurnIndex] !== playerId) return null;

  const currProg = state.progress[playerId] ?? { stage: 1, subStep: 0, points: 0 };
  const pattern = STAGE_PATTERNS[currProg.stage] ?? [1];
  const nextSub = currProg.subStep + 1;

  let nextStage = currProg.stage;
  let finalSub = nextSub;
  let earned = 20;

  if (nextSub >= pattern.length) {
    nextStage += 1;
    finalSub = 0;
    earned += 40;
  }

  const won = nextStage > state.settings.maxStages;
  const nextProgress = {
    ...state.progress,
    [playerId]: {
      stage: won ? state.settings.maxStages : nextStage,
      subStep: finalSub,
      points: currProg.points + earned,
    },
  };

  return {
    ...state,
    phase: won ? 'finished' : 'playing',
    progress: nextProgress,
    winnerId: won ? playerId : null,
    statusBanner: won
      ? `🏆 ${playerName} cleared all ${state.settings.maxStages} stages of Anjamkallu!`
      : finalSub === 0
        ? `🌟 ${playerName} cleared Stage ${currProg.stage}! Moving to Stage ${nextStage}!`
        : `✋ Clean catch by ${playerName}! Keep going!`,
  };
}

export function applyAnjamMiss(
  state: AnjamGameState,
  playerId: string,
  playerName: string
): AnjamGameState | null {
  if (state.phase !== 'playing') return null;
  if (state.activePlayerIds[state.currentTurnIndex] !== playerId) return null;

  const currProg = state.progress[playerId] ?? { stage: 1, subStep: 0, points: 0 };
  const nextTurn = (state.currentTurnIndex + 1) % state.activePlayerIds.length;
  const nextName = nextTurn;

  return {
    ...state,
    currentTurnIndex: nextTurn,
    progress: {
      ...state.progress,
      [playerId]: { ...currProg, subStep: 0 },
    },
    statusBanner: `😅 ${playerName} missed the catch! Turn passes to player #${nextName + 1}.`,
  };
}
