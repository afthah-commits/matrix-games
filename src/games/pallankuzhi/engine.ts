import type { Player } from '../../types/room';
import type {
  PallankuzhiGameState,
  PallankuzhiSettings,
  SowingStep,
} from './types';

export function createInitialPallankuzhiState(
  players: Player[],
  settings?: Partial<PallankuzhiSettings>,
  customRotation?: string[]
): PallankuzhiGameState {
  const seedsPerPit = settings?.seedsPerPit ?? 5;
  const rotationOrder =
    customRotation && customRotation.length >= 2
      ? customRotation
      : players.map((p) => p.id);

  return {
    phase: 'playing',
    settings: { seedsPerPit },
    rotationOrder,
    currentTurn: 0,
    pits: Array.from({ length: 14 }, () => seedsPerPit),
    stores: [0, 0],
    moveCount: 0,
    lastSteps: [],
    lastCapturedCount: 0,
    winnerId: null,
  };
}

export function isPitOwnedByTurn(pitIndex: number, turn: 0 | 1): boolean {
  return turn === 0 ? pitIndex >= 0 && pitIndex <= 6 : pitIndex >= 7 && pitIndex <= 13;
}

export function applyPallankuzhiMove(
  state: PallankuzhiGameState,
  playerId: string,
  startPit: number
): PallankuzhiGameState | null {
  if (state.phase !== 'playing') return null;
  const activePlayerId = state.rotationOrder[state.currentTurn];
  if (activePlayerId !== playerId) return null;
  if (!isPitOwnedByTurn(startPit, state.currentTurn)) return null;
  if ((state.pits[startPit] || 0) <= 0) return null;

  const pits = [...state.pits];
  const stores: [number, number] = [...state.stores];
  const steps: SowingStep[] = [];
  let capturedTotal = 0;

  let hand = pits[startPit];
  pits[startPit] = 0;
  steps.push({
    activePit: startPit,
    pits: [...pits],
    stores: [...stores],
    action: 'scoop',
  });

  let cursor = startPit;
  let guard = 0;

  while (hand > 0 && guard < 160) {
    guard += 1;
    cursor = (cursor + 1) % 14;
    const wasEmpty = pits[cursor] === 0;
    pits[cursor] += 1;
    hand -= 1;

    steps.push({
      activePit: cursor,
      pits: [...pits],
      stores: [...stores],
      action: 'drop',
    });

    if (hand === 0) {
      if (!wasEmpty) {
        // Chain-continuation: scoop all seeds from this non-empty pit and keep sowing!
        hand = pits[cursor];
        pits[cursor] = 0;
        steps.push({
          activePit: cursor,
          pits: [...pits],
          stores: [...stores],
          action: 'scoop',
        });
      } else {
        // Landed in empty pit -> capture this seed + opposite pit's seeds!
        const opposite = 13 - cursor;
        const captured = pits[cursor] + pits[opposite];
        pits[cursor] = 0;
        pits[opposite] = 0;
        stores[state.currentTurn] += captured;
        capturedTotal += captured;
        steps.push({
          activePit: opposite,
          pits: [...pits],
          stores: [...stores],
          action: 'capture',
        });
      }
    }
  }

  // Check if next turn player has any seeds left
  const nextTurn: 0 | 1 = state.currentTurn === 0 ? 1 : 0;
  const p0Sum = pits.slice(0, 7).reduce((a, b) => a + b, 0);
  const p1Sum = pits.slice(7, 14).reduce((a, b) => a + b, 0);

  let finished = false;
  let finalTurn = nextTurn;

  if (nextTurn === 0 && p0Sum === 0) {
    stores[1] += p1Sum;
    for (let i = 7; i < 14; i += 1) pits[i] = 0;
    finished = true;
  } else if (nextTurn === 1 && p1Sum === 0) {
    stores[0] += p0Sum;
    for (let i = 0; i < 7; i += 1) pits[i] = 0;
    finished = true;
  } else if (p0Sum === 0 && p1Sum === 0) {
    finished = true;
  }

  if (finished) {
    finalTurn = state.currentTurn;
  }

  let winnerId: string | 'tie' | null = null;
  if (finished) {
    if (stores[0] > stores[1]) winnerId = state.rotationOrder[0];
    else if (stores[1] > stores[0]) winnerId = state.rotationOrder[1];
    else winnerId = 'tie';
  }

  return {
    ...state,
    phase: finished ? 'finished' : 'playing',
    currentTurn: finalTurn,
    pits,
    stores,
    moveCount: state.moveCount + 1,
    lastSteps: steps.slice(0, 40),
    lastCapturedCount: capturedTotal,
    winnerId,
  };
}

export function pickPallankuzhiBotPit(
  state: PallankuzhiGameState,
  botId: string
): number | null {
  const start = state.currentTurn === 0 ? 0 : 7;
  const candidates: number[] = [];
  for (let i = start; i < start + 7; i += 1) {
    if ((state.pits[i] || 0) > 0) candidates.push(i);
  }
  if (candidates.length === 0) return null;

  let bestPit = candidates[0];
  let bestGain = -1;

  candidates.forEach((pit) => {
    const sim = applyPallankuzhiMove(state, botId, pit);
    if (!sim) return;
    const gain = sim.lastCapturedCount;
    if (gain > bestGain) {
      bestGain = gain;
      bestPit = pit;
    }
  });

  return bestPit;
}
