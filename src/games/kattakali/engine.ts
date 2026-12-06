import type { Player } from '../../types/room';
import type {
  KattakaliGameState,
  KattakaliGridSize,
  KattakaliPlayerMeta,
  KattakaliSettings,
  PenStyle,
} from './types';

export const PEN_PALETTE: PenStyle[] = [
  { name: 'Royal Blue', hex: '#1D4E89', tintHex: 'rgba(29, 78, 137, 0.16)' },
  { name: 'Laterite Red', hex: '#D95D39', tintHex: 'rgba(217, 93, 57, 0.17)' },
  { name: 'Banana Green', hex: '#2E6F40', tintHex: 'rgba(46, 111, 64, 0.16)' },
  { name: 'Turmeric Gold', hex: '#C98316', tintHex: 'rgba(229, 169, 59, 0.22)' },
];

export function buildPlayerMeta(players: Player[]): Record<string, KattakaliPlayerMeta> {
  const usedInitials = new Set<string>();
  const meta: Record<string, KattakaliPlayerMeta> = {};

  players.slice(0, 4).forEach((p, idx) => {
    const clean = p.name.trim().toUpperCase().replace(/[^\p{L}\p{N}]/gu, '');
    let initial = clean[0] || String(idx + 1);
    if (usedInitials.has(initial) && clean.length > 1) {
      initial = clean.slice(0, 2);
    } else if (usedInitials.has(initial)) {
      initial = `${initial}${idx + 1}`;
    }
    usedInitials.add(initial);

    meta[p.id] = {
      playerId: p.id,
      initial,
      pen: PEN_PALETTE[idx % PEN_PALETTE.length],
    };
  });

  return meta;
}

export function createInitialKattakaliState(
  players: Player[],
  settings?: Partial<KattakaliSettings>
): KattakaliGameState {
  const seated = players.slice(0, 4);
  const gridSize: KattakaliGridSize = settings?.gridSize ?? 4;
  const turnSeconds = settings?.turnSeconds ?? 30;
  const now = Date.now();

  return {
    phase: 'playing',
    settings: {
      gridSize,
      turnSeconds,
    },
    activePlayerIds: seated.map((p) => p.id),
    playerMeta: buildPlayerMeta(seated),
    currentTurnIndex: 0,
    turnEndsAt: turnSeconds > 0 ? now + turnSeconds * 1000 : null,
    edges: {},
    boxes: {},
    lastEdgeKey: null,
    streakCount: 0,
  };
}

export function getAllEdgeKeys(gridSize: KattakaliGridSize): string[] {
  const keys: string[] = [];
  for (let r = 0; r <= gridSize; r += 1) {
    for (let c = 0; c < gridSize; c += 1) {
      keys.push(`h:${r}:${c}`);
    }
  }
  for (let r = 0; r < gridSize; r += 1) {
    for (let c = 0; c <= gridSize; c += 1) {
      keys.push(`v:${r}:${c}`);
    }
  }
  return keys;
}

function isBoxComplete(
  r: number,
  c: number,
  edges: Record<string, string>
): boolean {
  return Boolean(
    edges[`h:${r}:${c}`] &&
      edges[`h:${r + 1}:${c}`] &&
      edges[`v:${r}:${c}`] &&
      edges[`v:${r}:${c + 1}`]
  );
}

function countBoxSides(
  r: number,
  c: number,
  edges: Record<string, string>
): number {
  let count = 0;
  if (edges[`h:${r}:${c}`]) count += 1;
  if (edges[`h:${r + 1}:${c}`]) count += 1;
  if (edges[`v:${r}:${c}`]) count += 1;
  if (edges[`v:${r}:${c + 1}`]) count += 1;
  return count;
}

function getAdjacentBoxes(
  edgeKey: string,
  gridSize: KattakaliGridSize
): Array<{ r: number; c: number }> {
  const [dir, rStr, cStr] = edgeKey.split(':');
  const r = Number(rStr);
  const c = Number(cStr);
  const result: Array<{ r: number; c: number }> = [];

  if (dir === 'h') {
    if (r > 0) result.push({ r: r - 1, c });
    if (r < gridSize) result.push({ r, c });
  } else {
    if (c > 0) result.push({ r, c: c - 1 });
    if (c < gridSize) result.push({ r, c });
  }
  return result;
}

export interface KattakaliMoveResult {
  nextState: KattakaliGameState;
  claimedBoxesCount: number;
  finished: boolean;
}

export function applyKattakaliMove(
  state: KattakaliGameState,
  playerId: string,
  edgeKey: string
): KattakaliMoveResult | null {
  if (state.phase !== 'playing') return null;
  const activeTurnPlayer = state.activePlayerIds[state.currentTurnIndex];
  if (activeTurnPlayer !== playerId) return null;
  if (state.edges[edgeKey]) return null;

  const gridSize = state.settings.gridSize;
  const nextEdges = { ...(state.edges || {}), [edgeKey]: playerId };
  const nextBoxes = { ...(state.boxes || {}) };
  let claimedBoxesCount = 0;

  const candidates = getAdjacentBoxes(edgeKey, gridSize);
  candidates.forEach(({ r, c }) => {
    const boxKey = `${r}:${c}`;
    if (!nextBoxes[boxKey] && isBoxComplete(r, c, nextEdges)) {
      nextBoxes[boxKey] = playerId;
      claimedBoxesCount += 1;
    }
  });

  const totalBoxes = gridSize * gridSize;
  const finished = Object.keys(nextBoxes).length >= totalBoxes;
  const nextTurnIndex =
    claimedBoxesCount > 0 || finished
      ? state.currentTurnIndex
      : (state.currentTurnIndex + 1) % state.activePlayerIds.length;

  const now = Date.now();
  const nextTurnEndsAt =
    !finished && state.settings.turnSeconds > 0
      ? now + state.settings.turnSeconds * 1000
      : null;

  return {
    nextState: {
      ...state,
      phase: finished ? 'finished' : 'playing',
      edges: nextEdges,
      boxes: nextBoxes,
      currentTurnIndex: nextTurnIndex,
      turnEndsAt: nextTurnEndsAt,
      lastEdgeKey: edgeKey,
      streakCount: claimedBoxesCount > 0 ? state.streakCount + claimedBoxesCount : 0,
    },
    claimedBoxesCount,
    finished,
  };
}

/**
 * Smart Kattakali bot edge selector:
 * 1) Takes any edge that immediately completes a box.
 * 2) Otherwise avoids edges that leave a box with 3 sides.
 * 3) Falls back to any available edge.
 */
export function pickBotEdge(state: KattakaliGameState): string | null {
  const gridSize = state.settings.gridSize;
  const edges = state.edges || {};
  const available = getAllEdgeKeys(gridSize).filter((k) => !edges[k]);
  if (available.length === 0) return null;

  // 1. Completing edge
  const scoringEdges = available.filter((key) =>
    getAdjacentBoxes(key, gridSize).some(({ r, c }) => countBoxSides(r, c, edges) === 3)
  );
  if (scoringEdges.length > 0) {
    return scoringEdges[Math.floor(Math.random() * scoringEdges.length)];
  }

  // 2. Safe edge (doesn't create a 3-sided box)
  const safeEdges = available.filter((key) =>
    getAdjacentBoxes(key, gridSize).every(({ r, c }) => countBoxSides(r, c, edges) < 2)
  );
  if (safeEdges.length > 0) {
    return safeEdges[Math.floor(Math.random() * safeEdges.length)];
  }

  // 3. Random remaining edge
  return available[Math.floor(Math.random() * available.length)];
}
