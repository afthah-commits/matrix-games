import type { Player } from '../../types/room';
import type { NimGameState, NimSettings } from './types';

export const INITIAL_NIM_ROWS = [1, 3, 5, 7];

export function createInitialNimState(
  players: Player[],
  settings: NimSettings,
  existingRotation?: string[],
  existingScores?: Record<string, number>
): NimGameState {
  const rotationOrder =
    existingRotation && existingRotation.length >= 2
      ? existingRotation
      : players.map((p) => p.id);

  const matchScores: Record<string, number> = {};
  rotationOrder.forEach((pid) => {
    matchScores[pid] = existingScores?.[pid] ?? 0;
  });

  return {
    phase: 'playing',
    settings,
    rotationOrder,
    matchScores,
    currentTurnIdx: 0,
    rows: [...INITIAL_NIM_ROWS],
    winnerId: null,
    lastAction:
      settings.rule === 'misere'
        ? 'Pick 1–3 sticks from one row — force your rival to take the last stick!'
        : 'Pick 1–3 sticks from one row — grab the very last stick to win!',
  };
}

export function takeNimSticks(
  state: NimGameState,
  playerId: string,
  rowIdx: number,
  count: number,
  playerNames: Record<string, string>
): NimGameState | null {
  if (state.phase !== 'playing') return null;
  const rotationOrder = state.rotationOrder || [];
  const rows = [0, 1, 2, 3].map((i) => state.rows?.[i] ?? 0);
  const expectedId = rotationOrder[state.currentTurnIdx];
  if (playerId !== expectedId) return null;
  if (rowIdx < 0 || rowIdx >= rows.length) return null;
  if (count < 1 || count > 3) return null;

  const avail = rows[rowIdx] ?? 0;
  if (avail < count) return null;

  const nextRows = rows.map((v, i) => (i === rowIdx ? v - count : v));
  const totalLeft = nextRows.reduce((a, b) => a + b, 0);
  const [p0, p1] = rotationOrder;
  const oppId = playerId === p0 ? p1 : p0;
  const moverName = playerNames[playerId] ?? 'Player';
  const oppName = playerNames[oppId] ?? 'Opponent';

  if (totalLeft === 0) {
    const winnerId = state.settings.rule === 'misere' ? oppId : playerId;
    const winnerName = playerNames[winnerId] ?? 'Winner';
    const nextScores = { ...(state.matchScores || {}) };
    nextScores[winnerId] = (nextScores[winnerId] ?? 0) + 1;
    return {
      ...state,
      phase: 'finished',
      rows: nextRows,
      winnerId,
      matchScores: nextScores,
      lastAction:
        state.settings.rule === 'misere'
          ? `🔥 ${moverName} അവസാന കൊള്ളി എടുത്തു — ${winnerName} ജയിച്ചു!`
          : `🔥 ${moverName} അവസാന കൊള്ളി എടുത്തു ജയിച്ചു!`,
    };
  }

  const nextIdx: 0 | 1 = state.currentTurnIdx === 0 ? 1 : 0;
  return {
    ...state,
    rows: nextRows,
    currentTurnIdx: nextIdx,
    lastAction: `${moverName} (${count} എണ്ണം) — ഇനി ${oppName}`,
  };
}

export function pickNimBotMove(state: NimGameState): {
  rowIdx: number;
  count: number;
} {
  const rows = [0, 1, 2, 3].map((i) => state.rows?.[i] ?? 0);
  const nonEmpty = rows
    .map((cnt, idx) => ({ cnt, idx }))
    .filter((r) => r.cnt > 0);
  if (nonEmpty.length === 0) return { rowIdx: 0, count: 1 };

  const total = nonEmpty.reduce((s, r) => s + r.cnt, 0);
  // Look for winning / clever move among (rowIdx, count 1..3)
  for (const r of nonEmpty) {
    const maxTake = Math.min(3, r.cnt);
    for (let c = 1; c <= maxTake; c++) {
      const rem = total - c;
      if (state.settings.rule === 'normal' && rem === 0) {
        return { rowIdx: r.idx, count: c };
      }
      if (state.settings.rule === 'misere' && rem === 1) {
        return { rowIdx: r.idx, count: c };
      }
    }
  }

  // Fallback avoiding self-trap when possible
  for (const r of nonEmpty) {
    const maxTake = Math.min(3, r.cnt);
    for (let c = 1; c <= maxTake; c++) {
      if (state.settings.rule === 'misere' && total - c === 0) continue;
      return { rowIdx: r.idx, count: c };
    }
  }

  return { rowIdx: nonEmpty[0].idx, count: 1 };
}
