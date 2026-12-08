import type { Player } from '../../types/room';
import type {
  SosCell,
  SosGameState,
  SosGridSize,
  SosLetter,
  SosLine,
  SosPlayerMeta,
  SosSettings,
} from './types';

const SOS_PEN_PALETTE = [
  { penColor: '#1D4E89', tintColor: 'rgba(29, 78, 137, 0.14)' },
  { penColor: '#D95D39', tintColor: 'rgba(217, 93, 57, 0.14)' },
  { penColor: '#2E6F40', tintColor: 'rgba(46, 111, 64, 0.14)' },
  { penColor: '#C98316', tintColor: 'rgba(229, 169, 59, 0.2)' },
];

const DIRECTIONS = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
  [0, -1],
  [-1, 0],
  [-1, -1],
  [-1, 1],
] as const;

const AXES = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
] as const;

export function createInitialSosState(
  players: Player[],
  settings?: Partial<SosSettings>
): SosGameState {
  const seated = players.slice(0, 4);
  const gridSize: SosGridSize = settings?.gridSize ?? 6;
  const turnSeconds = settings?.turnSeconds ?? 30;
  const playerMeta: Record<string, SosPlayerMeta> = {};

  seated.forEach((p, idx) => {
    const palette = SOS_PEN_PALETTE[idx % SOS_PEN_PALETTE.length];
    playerMeta[p.id] = {
      playerId: p.id,
      penColor: palette.penColor,
      tintColor: palette.tintColor,
    };
  });

  return {
    phase: 'playing',
    settings: { gridSize, turnSeconds },
    activePlayerIds: seated.map((p) => p.id),
    playerMeta,
    currentTurnIndex: 0,
    turnEndsAt: turnSeconds > 0 ? Date.now() + turnSeconds * 1000 : null,
    cells: {},
    lines: [],
    lastCellKey: null,
  };
}

function makeLineId(r1: number, c1: number, r3: number, c3: number): string {
  const a = `${r1}:${c1}`;
  const b = `${r3}:${c3}`;
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

export function findNewSosLines(
  r: number,
  c: number,
  letter: SosLetter,
  gridSize: number,
  cells: Record<string, SosCell>,
  existingLines: SosLine[],
  playerId: string,
  colorHex: string
): SosLine[] {
  const existingIds = new Set(existingLines.map((l) => l.id));
  const found: SosLine[] = [];
  const inBounds = (rr: number, cc: number) =>
    rr >= 0 && rr < gridSize && cc >= 0 && cc < gridSize;

  if (letter === 'S') {
    DIRECTIONS.forEach(([dr, dc]) => {
      const r2 = r + dr;
      const c2 = c + dc;
      const r3 = r + dr * 2;
      const c3 = c + dc * 2;
      if (!inBounds(r2, c2) || !inBounds(r3, c3)) return;
      if (cells[`${r2}:${c2}`]?.letter === 'O' && cells[`${r3}:${c3}`]?.letter === 'S') {
        const id = makeLineId(r, c, r3, c3);
        if (!existingIds.has(id)) {
          existingIds.add(id);
          found.push({ id, r1: r, c1: c, r2, c2, r3, c3, playerId, colorHex });
        }
      }
    });
  } else {
    AXES.forEach(([dr, dc]) => {
      const r1 = r - dr;
      const c1 = c - dc;
      const r3 = r + dr;
      const c3 = c + dc;
      if (!inBounds(r1, c1) || !inBounds(r3, c3)) return;
      if (cells[`${r1}:${c1}`]?.letter === 'S' && cells[`${r3}:${c3}`]?.letter === 'S') {
        const id = makeLineId(r1, c1, r3, c3);
        if (!existingIds.has(id)) {
          existingIds.add(id);
          found.push({ id, r1, c1, r2: r, c2: c, r3, c3, playerId, colorHex });
        }
      }
    });
  }

  return found;
}

export interface SosMoveResult {
  nextState: SosGameState;
  linesFormed: number;
  finished: boolean;
}

export function applySosMove(
  state: SosGameState,
  playerId: string,
  r: number,
  c: number,
  letter: SosLetter
): SosMoveResult | null {
  if (state.phase !== 'playing') return null;
  const activePlayerIds = state.activePlayerIds || [];
  if (activePlayerIds.length === 0) return null;
  if (activePlayerIds[state.currentTurnIndex] !== playerId) return null;

  const key = `${r}:${c}`;
  const currentCells = state.cells || {};
  if (currentCells[key]) return null;

  const nextCells: Record<string, SosCell> = {
    ...currentCells,
    [key]: { letter, playerId },
  };
  const colorHex = state.playerMeta?.[playerId]?.penColor ?? '#1D4E89';
  const existingLines = state.lines || [];
  const newLines = findNewSosLines(
    r,
    c,
    letter,
    state.settings.gridSize,
    nextCells,
    existingLines,
    playerId,
    colorHex
  );

  const totalCells = state.settings.gridSize * state.settings.gridSize;
  const finished = Object.keys(nextCells).length >= totalCells;
  const linesFormed = newLines.length;
  const nextTurnIndex =
    linesFormed > 0 || finished
      ? state.currentTurnIndex
      : (state.currentTurnIndex + 1) % activePlayerIds.length;

  const nextTurnEndsAt =
    !finished && state.settings.turnSeconds > 0
      ? Date.now() + state.settings.turnSeconds * 1000
      : null;

  return {
    nextState: {
      ...state,
      activePlayerIds,
      phase: finished ? 'finished' : 'playing',
      cells: nextCells,
      lines: [...existingLines, ...newLines],
      currentTurnIndex: nextTurnIndex,
      turnEndsAt: nextTurnEndsAt,
      lastCellKey: key,
    },
    linesFormed,
    finished,
  };
}

function createsImmediateTrap(
  r: number,
  c: number,
  letter: SosLetter,
  gridSize: number,
  cells: Record<string, SosCell>
): boolean {
  const nextCells = { ...cells, [`${r}:${c}`]: { letter, playerId: 'sim' } };
  const inBounds = (rr: number, cc: number) =>
    rr >= 0 && rr < gridSize && cc >= 0 && cc < gridSize;

  if (letter === 'S') {
    return DIRECTIONS.some(([dr, dc]) => {
      const r2 = r + dr;
      const c2 = c + dc;
      const r3 = r + dr * 2;
      const c3 = c + dc * 2;
      if (!inBounds(r2, c2) || !inBounds(r3, c3)) return false;
      const mid = nextCells[`${r2}:${c2}`]?.letter;
      const far = nextCells[`${r3}:${c3}`]?.letter;
      return (mid === 'O' && !far) || (!mid && far === 'S');
    });
  }

  return AXES.some(([dr, dc]) => {
    const r1 = r - dr;
    const c1 = c - dc;
    const r3 = r + dr;
    const c3 = c + dc;
    if (!inBounds(r1, c1) || !inBounds(r3, c3)) return false;
    const a = nextCells[`${r1}:${c1}`]?.letter;
    const b = nextCells[`${r3}:${c3}`]?.letter;
    return (a === 'S' && !b) || (!a && b === 'S');
  });
}

export function pickSosBotMove(
  state: SosGameState
): { r: number; c: number; letter: SosLetter } | null {
  const n = state.settings.gridSize;
  const cells = state.cells || {};
  const lines = state.lines || [];
  const empties: Array<{ r: number; c: number }> = [];

  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (!cells[`${r}:${c}`]) {
        empties.push({ r, c });
      }
    }
  }
  if (empties.length === 0) return null;

  // 1. Look for any move that completes 1+ SOS lines immediately
  let bestScoring: { r: number; c: number; letter: SosLetter; score: number } | null = null;
  for (const pos of empties) {
    for (const letter of ['S', 'O'] as const) {
      const tempCells = { ...cells, [`${pos.r}:${pos.c}`]: { letter, playerId: 'bot' } };
      const formed = findNewSosLines(
        pos.r,
        pos.c,
        letter,
        n,
        tempCells,
        lines,
        'bot',
        '#000'
      ).length;
      if (formed > 0 && (!bestScoring || formed > bestScoring.score)) {
        bestScoring = { ...pos, letter, score: formed };
      }
    }
  }
  if (bestScoring) {
    return { r: bestScoring.r, c: bestScoring.c, letter: bestScoring.letter };
  }

  // 2. Otherwise prefer safe moves that do not create an immediate S-O-_ or S-_-S trap
  const safeMoves: Array<{ r: number; c: number; letter: SosLetter }> = [];
  for (const pos of empties) {
    for (const letter of ['S', 'O'] as const) {
      if (!createsImmediateTrap(pos.r, pos.c, letter, n, cells)) {
        safeMoves.push({ ...pos, letter });
      }
    }
  }
  if (safeMoves.length > 0) {
    return safeMoves[Math.floor(Math.random() * safeMoves.length)];
  }

  // 3. Fallback random empty cell
  const fallback = empties[Math.floor(Math.random() * empties.length)];
  return { ...fallback, letter: Math.random() < 0.5 ? 'S' : 'O' };
}
