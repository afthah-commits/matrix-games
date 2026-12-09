import type { Player } from '../../types/room';
import type {
  BingoGameState,
  BingoLine,
  BingoSettings,
} from './types';

export const BINGO_SIZE = 5;
export const BINGO_MAX_NUMBER = BINGO_SIZE * BINGO_SIZE;

const MALAYALAM_NUMBERS = [
  'ഒന്ന്',
  'രണ്ട്',
  'മൂന്ന്',
  'നാല്',
  'അഞ്ച്',
  'ആറ്',
  'ഏഴ്',
  'എട്ട്',
  'ഒമ്പത്',
  'പത്ത്',
  'പതിനൊന്ന്',
  'പന്ത്രണ്ട്',
  'പതിമൂന്ന്',
  'പതിനാല്',
  'പതിനഞ്ച്',
  'പതിനാറ്',
  'പതിനേഴ്',
  'പതിനെട്ട്',
  'പത്തൊമ്പത്',
  'ഇരുപത്',
  'ഇരുപത്തിയൊന്ന്',
  'ഇരുപത്തിരണ്ട്',
  'ഇരുപത്തിമൂന്ന്',
  'ഇരുപത്തിനാല്',
  'ഇരുപത്തിയഞ്ച്',
];

const CALL_PHRASES = [
  'തേങ്ങ വീണു 🥥',
  'കോണി കയറാം 🪜',
  'പാമ്പ് വരുന്നു 🐍',
  'ഓണപ്പൂവ് 🌼',
  'കള്ളൻ ഓടി 🏃',
  'ചായ കുടിക്കാം ☕',
  'മാങ്ങ പഴുത്തു 🥭',
  'ബസ് വന്നു 🚌',
];

function buildLines(): BingoLine[] {
  const lines: BingoLine[] = [];
  for (let r = 0; r < BINGO_SIZE; r += 1) {
    lines.push({
      id: `row-${r}`,
      kind: 'row',
      label: `വരി ${r + 1}`,
      cells: Array.from({ length: BINGO_SIZE }, (_, c) => r * BINGO_SIZE + c),
    });
  }
  for (let c = 0; c < BINGO_SIZE; c += 1) {
    lines.push({
      id: `col-${c}`,
      kind: 'col',
      label: `നിര ${c + 1}`,
      cells: Array.from({ length: BINGO_SIZE }, (_, r) => r * BINGO_SIZE + c),
    });
  }
  lines.push({
    id: 'diag-main',
    kind: 'diag',
    label: 'കോൺ 1',
    cells: [0, 6, 12, 18, 24],
  });
  lines.push({
    id: 'diag-anti',
    kind: 'diag',
    label: 'കോൺ 2',
    cells: [4, 8, 12, 16, 20],
  });
  return lines;
}

export const BINGO_LINES: BingoLine[] = buildLines();

export function getBingoCallout(num: number): string {
  const ml = MALAYALAM_NUMBERS[num - 1] ?? `${num}`;
  const phrase = CALL_PHRASES[(num - 1) % CALL_PHRASES.length];
  return `${ml} (${num}) — ${phrase}`;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createShuffledBingoCard(): number[] {
  return shuffle(Array.from({ length: BINGO_MAX_NUMBER }, (_, i) => i + 1));
}

/** Defensive card reader — RTDB can strip or re-key arrays. */
export function normalizeBingoCard(raw: unknown): number[] {
  let values: unknown[] = [];
  if (Array.isArray(raw)) {
    values = raw;
  } else if (raw && typeof raw === 'object') {
    const entries = Object.entries(raw as Record<string, unknown>);
    if (entries.every(([k]) => /^\d+$/.test(k))) {
      values = entries
        .sort((a, b) => Number(a[0]) - Number(b[0]))
        .map(([, v]) => v);
    }
  }

  const numbers = values.map((v) => (typeof v === 'number' && v > 0 ? v : 0));
  const isValid =
    numbers.length === BINGO_MAX_NUMBER &&
    numbers.every((n) => n >= 1 && n <= BINGO_MAX_NUMBER) &&
    new Set(numbers).size === BINGO_MAX_NUMBER;

  if (isValid) return numbers;
  return Array.from({ length: BINGO_MAX_NUMBER }, (_, i) => i + 1);
}

export function getCompletedLineIds(card: number[], calledNumbers: number[]): string[] {
  const calledSet = new Set(calledNumbers || []);
  return BINGO_LINES.filter((line) =>
    line.cells.every((idx) => calledSet.has(card[idx]))
  ).map((line) => line.id);
}

function coupleCards(
  cards: Record<string, number[]> | undefined,
  playerOrder: string[]
): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  for (const pid of playerOrder) {
    out[pid] = normalizeBingoCard(cards?.[pid]);
  }
  return out;
}

export function createInitialBingoState(
  players: Player[],
  settings?: Partial<BingoSettings>
): BingoGameState {
  const seated = players.slice(0, 6);
  const playerOrder = seated.map((p) => p.id);
  const cards: Record<string, number[]> = {};
  const readyPlayers: Record<string, boolean> = {};
  const scores: Record<string, number> = {};
  const linesByPlayer: Record<string, string[]> = {};

  for (const pid of playerOrder) {
    cards[pid] = createShuffledBingoCard();
    readyPlayers[pid] = false;
    scores[pid] = 0;
    linesByPlayer[pid] = [];
  }

  return {
    phase: 'arrange',
    settings: { lineTarget: Math.max(1, settings?.lineTarget ?? 5) },
    playerOrder,
    cards,
    readyPlayers,
    scores,
    linesByPlayer,
    calledNumbers: [],
    currentCall: null,
    lastCallout: 'നമ്പറുകൾ കുലുക്കി വയ്ക്കൂ... എല്ലാവരും തയ്യാറാകട്ടെ!',
    turnIndex: 0,
    winnerId: null,
  };
}

export function shuffleBingoCard(
  state: BingoGameState,
  playerId: string
): BingoGameState | null {
  if (state.phase !== 'arrange') return null;
  if (!(state.playerOrder || []).includes(playerId)) return null;
  const playerOrder = state.playerOrder || [];
  const cards = coupleCards(state.cards, playerOrder);
  cards[playerId] = createShuffledBingoCard();
  return {
    ...state,
    cards,
    readyPlayers: { ...(state.readyPlayers || {}), [playerId]: false },
  };
}

export function swapBingoCells(
  state: BingoGameState,
  playerId: string,
  a: number,
  b: number
): BingoGameState | null {
  if (state.phase !== 'arrange') return null;
  if (a === b) return null;
  if (a < 0 || b < 0 || a >= BINGO_MAX_NUMBER || b >= BINGO_MAX_NUMBER) return null;
  const playerOrder = state.playerOrder || [];
  if (!playerOrder.includes(playerId)) return null;

  const cards = coupleCards(state.cards, playerOrder);
  const card = [...cards[playerId]];
  [card[a], card[b]] = [card[b], card[a]];
  cards[playerId] = card;

  return {
    ...state,
    cards,
    readyPlayers: { ...(state.readyPlayers || {}), [playerId]: false },
  };
}

export function setBingoReady(
  state: BingoGameState,
  playerId: string,
  ready: boolean
): BingoGameState | null {
  if (state.phase !== 'arrange') return null;
  if (!(state.playerOrder || []).includes(playerId)) return null;
  return {
    ...state,
    readyPlayers: { ...(state.readyPlayers || {}), [playerId]: ready },
  };
}


export function isBingoEveryoneReady(state: BingoGameState): boolean {
  const playerOrder = state.playerOrder || [];
  if (playerOrder.length === 0) return false;
  const readyPlayers = state.readyPlayers || {};
  return playerOrder.every((pid) => readyPlayers[pid] === true);
}

export function startBingoCalling(state: BingoGameState): BingoGameState | null {
  if (state.phase !== 'arrange') return null;
  if (!isBingoEveryoneReady(state)) return null;
  const playerOrder = state.playerOrder || [];
  return {
    ...state,
    phase: 'playing',
    cards: coupleCards(state.cards, playerOrder),
    turnIndex: 0,
    lastCallout: 'കോൾ തുടങ്ങി! ഊഴം വന്നവർ നമ്പർ വിളിക്കൂ.',
  };
}

export interface BingoCallOutcome {
  nextState: BingoGameState;
  callerNewLines: number;
  finished: boolean;
  winnerId: string | null;
}

function topLinePlayer(
  playerOrder: string[],
  linesByPlayer: Record<string, string[]>
): string | null {
  let best: string | null = null;
  let bestCount = -1;
  for (const pid of playerOrder) {
    const count = (linesByPlayer[pid] || []).length;
    if (count > bestCount) {
      bestCount = count;
      best = pid;
    }
  }
  return best;
}

export function callBingoNumber(
  state: BingoGameState,
  playerId: string,
  num: number
): BingoCallOutcome | null {
  if (state.phase !== 'playing') return null;
  const playerOrder = state.playerOrder || [];
  if (playerOrder.length === 0) return null;
  if (playerOrder[state.turnIndex] !== playerId) return null;
  if (!Number.isInteger(num) || num < 1 || num > BINGO_MAX_NUMBER) return null;

  const calledNumbers = state.calledNumbers || [];
  if (calledNumbers.includes(num)) return null;

  const nextCalled = [...calledNumbers, num];
  const cards = coupleCards(state.cards, playerOrder);
  const linesByPlayer: Record<string, string[]> = {};
  const scores: Record<string, number> = {};

  for (const pid of playerOrder) {
    const completed = getCompletedLineIds(cards[pid], nextCalled);
    linesByPlayer[pid] = completed;
    scores[pid] = completed.length;
  }

  const callerNewLines =
    linesByPlayer[playerId].length - (state.linesByPlayer?.[playerId] || []).length;

  const lineTarget = state.settings?.lineTarget ?? 5;
  const reachedTarget = playerOrder.find(
    (pid) => linesByPlayer[pid].length >= lineTarget
  );

  const deckExhausted = nextCalled.length >= BINGO_MAX_NUMBER;
  let winnerId: string | null = null;
  if (reachedTarget) {
    winnerId = reachedTarget === playerId ? playerId : reachedTarget;
  } else if (deckExhausted) {
    winnerId = topLinePlayer(playerOrder, linesByPlayer);
  }

  const finished = Boolean(winnerId && (reachedTarget || deckExhausted));

  const nextTurnIndex = finished
    ? state.turnIndex
    : (state.turnIndex + 1) % playerOrder.length;

  return {
    callerNewLines,
    finished,
    winnerId: winnerId ?? null,
    nextState: {
      ...state,
      phase: finished ? 'finished' : 'playing',
      cards,
      calledNumbers: nextCalled,
      currentCall: num,
      linesByPlayer,
      scores,
      turnIndex: nextTurnIndex,
      winnerId: winnerId ?? null,
      lastCallout: getBingoCallout(num),
    },
  };
}

/**
 * Smart bot caller: prefers numbers that finish more of its own lines,
 * and lightly avoids feeding the current leader.
 */
export function pickBingoBotCall(
  state: BingoGameState,
  playerId: string
): number | null {
  const playerOrder = state.playerOrder || [];
  if (playerOrder.length === 0) return null;
  const cards = coupleCards(state.cards, playerOrder);
  const calledNumbers = state.calledNumbers || [];
  const uncalled = Array.from({ length: BINGO_MAX_NUMBER }, (_, i) => i + 1).filter(
    (n) => !calledNumbers.includes(n)
  );
  if (uncalled.length === 0) return null;

  const myCard = cards[playerId];
  const leader = topLinePlayer(playerOrder, state.linesByPlayer || {});
  const leaderCard = leader && leader !== playerId ? cards[leader] : null;

  let bestNum = uncalled[0];
  let bestScore = -Infinity;

  for (const num of uncalled) {
    const myGain =
      getCompletedLineIds(myCard, [...calledNumbers, num]).length -
      (state.linesByPlayer?.[playerId] || []).length;
    const rivalGain =
      leaderCard === null
        ? 0
        : getCompletedLineIds(leaderCard, [...calledNumbers, num]).length -
          (state.linesByPlayer?.[leader as string] || []).length;

    const score = myGain * 10 - rivalGain * 3 + Math.random() * 0.6;
    if (score > bestScore) {
      bestScore = score;
      bestNum = num;
    }
  }

  return bestNum;
}
