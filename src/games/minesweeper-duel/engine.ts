import type { Player } from '../../types/room';
import type {
  MineCell,
  MinesweeperGameState,
  MinesweeperGridSize,
  MinesweeperSettings,
} from './types';

function getNeighbors(idx: number, size: number): number[] {
  const r = Math.floor(idx / size);
  const c = idx % size;
  const out: number[] = [];
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < size && nc >= 0 && nc < size) {
        out.push(nr * size + nc);
      }
    }
  }
  return out;
}

export function recomputeAdjacency(cells: MineCell[], size: number): MineCell[] {
  return cells.map((cell, idx) => {
    if (cell.bomb) return { ...cell, adjacent: 0 };
    const adj = getNeighbors(idx, size).filter((nIdx) => cells[nIdx]?.bomb).length;
    return { ...cell, adjacent: adj };
  });
}

export function createMinefield(size: MinesweeperGridSize, bombCount: number): MineCell[] {
  const total = size * size;
  const indices = Array.from({ length: total }, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  const bombSet = new Set(indices.slice(0, bombCount));
  const raw: MineCell[] = Array.from({ length: total }, (_, idx) => ({
    bomb: bombSet.has(idx),
    revealed: false,
    revealedBy: null,
    adjacent: 0,
  }));
  return recomputeAdjacency(raw, size);
}

export function createInitialMinesweeperState(
  players: Player[],
  settings?: Partial<MinesweeperSettings>,
  customRotation?: string[]
): MinesweeperGameState {
  const gridSize: MinesweeperGridSize = settings?.gridSize ?? 8;
  const turnSeconds = settings?.turnSeconds ?? 20 === 20 ? 25 : settings?.turnSeconds ?? 15;
  const finalTimer = settings?.turnSeconds ?? 15;
  const bombCount = gridSize === 8 ? 10 : 16;
  const rotationOrder =
    customRotation && customRotation.length >= 2
      ? customRotation
      : players.map((p) => p.id);

  const [p1, p2] = rotationOrder;

  return {
    phase: 'playing',
    settings: {
      gridSize,
      turnSeconds: finalTimer || turnSeconds,
    },
    rotationOrder,
    currentTurn: 0,
    bombCount,
    cells: createMinefield(gridSize, bombCount),
    duelScores: { [p1]: 0, [p2]: 0 },
    moveCount: 0,
    turnEndsAt: Date.now() + (finalTimer || 15) * 1000,
    lastEventMessage: 'Tap a tile on the graph-paper minefield!',
    lastEventType: null,
    winnerId: null,
  };
}

export function revealMineCell(
  state: MinesweeperGameState,
  playerId: string,
  playerName: string,
  index: number
): MinesweeperGameState | null {
  if (state.phase !== 'playing') return null;
  const [p1, p2] = state.rotationOrder || [];
  const activeId = state.currentTurn === 0 ? p1 : p2;
  if (activeId !== playerId) return null;

  const size = state.settings.gridSize;
  let cells = (state.cells || []).map((c) => ({ ...c }));
  if (!cells[index] || cells[index].revealed) return null;

  // Protect very first click of the match
  if (state.moveCount === 0 && cells[index].bomb) {
    const safeIdx = cells.findIndex((c, i) => !c.bomb && i !== index);
    if (safeIdx !== -1) {
      cells[index].bomb = false;
      cells[safeIdx].bomb = true;
      cells = recomputeAdjacency(cells, size);
    }
  }

  const nextScores = { ...(state.duelScores || {}) };
  let eventType: 'safe' | 'bomb' = 'safe';
  let msg = '';

  if (cells[index].bomb) {
    cells[index].revealed = true;
    cells[index].revealedBy = playerId;
    nextScores[playerId] = (nextScores[playerId] ?? 0) - 3;
    eventType = 'bomb';
    msg = `💥 Ink-Splat! ${playerName} hit a hidden bomb (-3 pts)!`;
  } else {
    // Flood-fill BFS for 0-adjacency tiles
    const queue = [index];
    const visited = new Set<number>([index]);
    let openedCount = 0;

    while (queue.length > 0) {
      const curr = queue.shift()!;
      if (cells[curr].revealed || cells[curr].bomb) continue;
      cells[curr].revealed = true;
      cells[curr].revealedBy = playerId;
      openedCount += 1;

      if (cells[curr].adjacent === 0) {
        getNeighbors(curr, size).forEach((nIdx) => {
          if (!visited.has(nIdx) && !cells[nIdx].revealed && !cells[nIdx].bomb) {
            visited.add(nIdx);
            queue.push(nIdx);
          }
        });
      }
    }

    nextScores[playerId] = (nextScores[playerId] ?? 0) + openedCount;
    msg = `${playerName} cleared ${openedCount} safe tile${openedCount === 1 ? '' : 's'} (+${openedCount} pts)!`;
  }

  const allSafeRevealed = cells.every((c) => c.bomb || c.revealed);
  const allBombsRevealed = cells.every((c) => !c.bomb || c.revealed);
  const finished = allSafeRevealed || allBombsRevealed;

  let winnerId: string | 'tie' | null = null;
  if (finished) {
    const s1 = nextScores[p1] ?? 0;
    const s2 = nextScores[p2] ?? 0;
    if (s1 > s2) winnerId = p1;
    else if (s2 > s1) winnerId = p2;
    else winnerId = 'tie';
  }

  return {
    ...state,
    phase: finished ? 'finished' : 'playing',
    cells,
    duelScores: nextScores,
    moveCount: state.moveCount + 1,
    currentTurn: finished ? state.currentTurn : state.currentTurn === 0 ? 1 : 0,
    turnEndsAt: Date.now() + state.settings.turnSeconds * 1000,
    lastEventMessage: msg,
    lastEventType: eventType,
    winnerId,
  };
}

export function pickMinesweeperBotCell(state: MinesweeperGameState): number | null {
  const size = state.settings.gridSize;
  const cells = state.cells || [];
  const deducedBombs = new Set<number>();
  const deducedSafe = new Set<number>();

  // Basic deduction pass around revealed numbers
  cells.forEach((cell, idx) => {
    if (!cell.revealed || cell.bomb || cell.adjacent === 0) return;
    const neighbors = getNeighbors(idx, size);
    const revealedBombs = neighbors.filter(
      (n) => cells[n].revealed && cells[n].bomb
    ).length;
    const hidden = neighbors.filter((n) => !cells[n].revealed);

    if (revealedBombs === cell.adjacent) {
      hidden.forEach((h) => deducedSafe.add(h));
    } else if (revealedBombs + hidden.length === cell.adjacent) {
      hidden.forEach((h) => deducedBombs.add(h));
    }
  });

  if (deducedSafe.size > 0) {
    const list = Array.from(deducedSafe);
    return list[Math.floor(Math.random() * list.length)];
  }

  const nonBombCandidates = cells
    .map((_, idx) => idx)
    .filter((idx) => !cells[idx].revealed && !deducedBombs.has(idx));

  if (nonBombCandidates.length > 0) {
    return nonBombCandidates[Math.floor(Math.random() * nonBombCandidates.length)];
  }

  const anyHidden = cells.findIndex((c) => !c.revealed);
  return anyHidden !== -1 ? anyHidden : null;
}
