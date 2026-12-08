import type { Player } from '../../types/room';
import type {
  CellMark,
  MiniStatus,
  UltimateGameState,
  UltimateSettings,
} from './types';

const LINES_3X3 = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
] as const;

export function createInitialUltimateState(
  players: Player[],
  settings?: Partial<UltimateSettings>,
  customRotation?: string[]
): UltimateGameState {
  const turnSeconds = settings?.turnSeconds ?? 20;
  const rotationOrder =
    customRotation && customRotation.length >= 2
      ? customRotation
      : players.map((p) => p.id);

  return {
    phase: 'playing',
    settings: { turnSeconds },
    rotationOrder,
    currentTurn: 0,
    cells: Array.from({ length: 81 }, () => 0),
    miniWinners: Array.from({ length: 9 }, () => 0),
    activeBoard: null,
    lastMove: null,
    winningBoards: [],
    winnerId: null,
    turnEndsAt: turnSeconds > 0 ? Date.now() + turnSeconds * 1000 : null,
  };
}

export function check3x3Winner(
  slice: Array<number>
): { winner: 1 | 2; line: number[] } | null {
  for (const [a, b, c] of LINES_3X3) {
    const m = slice[a];
    if ((m === 1 || m === 2) && slice[b] === m && slice[c] === m) {
      return { winner: m, line: [a, b, c] };
    }
  }
  return null;
}

export function normalizeUltimateCells(raw: CellMark[] | undefined): CellMark[] {
  return Array.from({ length: 81 }, (_, i) => raw?.[i] ?? 0);
}

export function normalizeUltimateMinis(raw: MiniStatus[] | undefined): MiniStatus[] {
  return Array.from({ length: 9 }, (_, i) => raw?.[i] ?? 0);
}

export function playUltimateMove(
  state: UltimateGameState,
  playerId: string,
  boardIdx: number,
  cellIdx: number
): UltimateGameState | null {
  if (state.phase !== 'playing') return null;
  const rotationOrder = state.rotationOrder || [];
  if (rotationOrder[state.currentTurn] !== playerId) return null;
  if (boardIdx < 0 || boardIdx > 8 || cellIdx < 0 || cellIdx > 8) return null;
  const activeBoard = state.activeBoard ?? null;
  const miniWinners = normalizeUltimateMinis(state.miniWinners);
  const cells = normalizeUltimateCells(state.cells);
  if (activeBoard !== null && activeBoard !== boardIdx) return null;
  if (miniWinners[boardIdx] !== 0) return null;

  const flatIdx = boardIdx * 9 + cellIdx;
  if (cells[flatIdx] !== 0) return null;

  const mark: CellMark = state.currentTurn === 0 ? 1 : 2;
  const nextCells = [...cells];
  nextCells[flatIdx] = mark;

  const nextMinis: MiniStatus[] = [...miniWinners];
  const boardSlice = nextCells.slice(boardIdx * 9, boardIdx * 9 + 9);
  const miniWin = check3x3Winner(boardSlice);
  if (miniWin) {
    nextMinis[boardIdx] = miniWin.winner;
  } else if (boardSlice.every((v) => v !== 0)) {
    nextMinis[boardIdx] = 3;
  }

  const metaWin = check3x3Winner(nextMinis);
  const allMinisDone = nextMinis.every((m) => m !== 0);
  const finished = Boolean(metaWin) || allMinisDone;

  let winnerId: string | 'tie' | null = null;
  if (metaWin) {
    winnerId = rotationOrder[metaWin.winner - 1];
  } else if (allMinisDone) {
    const p1Boards = nextMinis.filter((m) => m === 1).length;
    const p2Boards = nextMinis.filter((m) => m === 2).length;
    if (p1Boards > p2Boards) winnerId = rotationOrder[0];
    else if (p2Boards > p1Boards) winnerId = rotationOrder[1];
    else winnerId = 'tie';
  }

  const nextActiveBoard = finished
    ? null
    : nextMinis[cellIdx] === 0
      ? cellIdx
      : null;

  const nextTurn: 0 | 1 = finished
    ? state.currentTurn
    : state.currentTurn === 0
      ? 1
      : 0;

  return {
    ...state,
    rotationOrder,
    phase: finished ? 'finished' : 'playing',
    cells: nextCells,
    miniWinners: nextMinis,
    activeBoard: nextActiveBoard,
    lastMove: { boardIdx, cellIdx },
    winningBoards: metaWin ? metaWin.line : [],
    winnerId,
    currentTurn: nextTurn,
    turnEndsAt:
      !finished && state.settings.turnSeconds > 0
        ? Date.now() + state.settings.turnSeconds * 1000
        : null,
  };
}

export function pickUltimateBotMove(
  state: UltimateGameState,
  botId: string
): { boardIdx: number; cellIdx: number } | null {
  const miniWinners = normalizeUltimateMinis(state.miniWinners);
  const cells = normalizeUltimateCells(state.cells);
  const activeBoard = state.activeBoard ?? null;
  const validBoards =
    activeBoard !== null
      ? [activeBoard]
      : miniWinners
          .map((m, idx) => (m === 0 ? idx : -1))
          .filter((idx) => idx !== -1);

  const candidates: Array<{ boardIdx: number; cellIdx: number; score: number }> = [];
  const botMark: 1 | 2 = state.currentTurn === 0 ? 1 : 2;
  const oppMark: 1 | 2 = botMark === 1 ? 2 : 1;

  for (const bIdx of validBoards) {
    for (let cIdx = 0; cIdx < 9; cIdx += 1) {
      if (cells[bIdx * 9 + cIdx] !== 0) continue;
      const sim = playUltimateMove(state, botId, bIdx, cIdx);
      if (!sim) continue;

      let score = cIdx === 4 ? 4 : cIdx % 2 === 0 ? 2 : 1;
      if (sim.phase === 'finished' && sim.winnerId === botId) score += 1000;
      if (sim.miniWinners[bIdx] === botMark) score += 45;

      // Penalize sending opponent to a free-choice board
      if (sim.activeBoard === null) score -= 12;

      // Check if move blocks opponent from winning this mini-board immediately
      const oppBoardSlice = [...cells.slice(bIdx * 9, bIdx * 9 + 9)];
      oppBoardSlice[cIdx] = oppMark;
      if (check3x3Winner(oppBoardSlice)?.winner === oppMark) score += 28;

      candidates.push({ boardIdx: bIdx, cellIdx: cIdx, score });
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.score - a.score);
  const topScore = candidates[0].score;
  const tiedTop = candidates.filter((c) => c.score === topScore);
  const chosen = tiedTop[Math.floor(Math.random() * tiedTop.length)];
  return { boardIdx: chosen.boardIdx, cellIdx: chosen.cellIdx };
}
