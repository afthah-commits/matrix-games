import type { Player } from '../../types/room';
import type {
  BingoGameState,
  BingoLine,
  BingoSettings,
} from './types';

export const BINGO_SIZE = 5;
export const BINGO_MAX_NUMBER = BINGO_SIZE * BINGO_SIZE;
/** Empty cell marker — RTDB removes null array entries, so zero is used. */
export const BINGO_EMPTY = 0;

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

export function isBingoCellFilled(value: number | null | undefined): boolean {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= BINGO_MAX_NUMBER
  );
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** A fresh Fisher-Yates permutation of 1..25. */
export function createShuffledBingoCard(): number[] {
  return shuffle(Array.from({ length: BINGO_MAX_NUMBER }, (_, i) => i + 1));
}

/** A completely empty 5×5 card — every cell starts blank. */
export function createEmptyBingoCard(): number[] {
  return Array.from({ length: BINGO_MAX_NUMBER }, () => BINGO_EMPTY);
}

function sameCard(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((value, idx) => value === b[idx]);
}

/** True when all 25 cells hold unique numbers 1..25. */
export function isBingoCardComplete(card: number[] | undefined): boolean {
  if (!card || card.length !== BINGO_MAX_NUMBER) return false;
  const seen = new Set<number>();
  for (const value of card) {
    if (!isBingoCellFilled(value) || seen.has(value)) return false;
    seen.add(value);
  }
  return seen.size === BINGO_MAX_NUMBER;
}

/** Numbers 1..25 that are not yet placed on this card, lowest first. */
export function getTrayNumbers(card: number[]): number[] {
  const placed = new Set(card.filter(isBingoCellFilled));
  return Array.from({ length: BINGO_MAX_NUMBER }, (_, i) => i + 1).filter(
    (num) => !placed.has(num)
  );
}

/** Lowest number that is still waiting in the tray. */
export function getNextTrayNumber(card: number[]): number | null {
  return getTrayNumbers(card)[0] ?? null;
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

  const out = createEmptyBingoCard();
  const seen = new Set<number>();
  for (let i = 0; i < BINGO_MAX_NUMBER; i += 1) {
    const value = values[i];
    if (isBingoCellFilled(value as number) && !seen.has(value as number)) {
      out[i] = value as number;
      seen.add(value as number);
    }
  }
  return out;
}

export function getCompletedLineIds(card: number[], calledNumbers: number[]): string[] {
  const calledSet = new Set(calledNumbers || []);
  return BINGO_LINES.filter((line) =>
    line.cells.every((idx) => isBingoCellFilled(card[idx]) && calledSet.has(card[idx]))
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

function clearReady(
  readyPlayers: Record<string, boolean> | undefined,
  playerId: string
): Record<string, boolean> {
  return { ...(readyPlayers || {}), [playerId]: false };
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
    // Classic Kerala notebook rule: the grid starts completely blank.
    cards[pid] = createEmptyBingoCard();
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
    lastCallout: 'ഒന്ന് മുതൽ 25 വരെ കളങ്ങളിൽ തട്ടി വയ്ക്കൂ — അല്ലെങ്കിൽ ഷഫിൾ അമർത്തൂ!',
    turnIndex: 0,
    winnerId: null,
  };
}

/**
 * Fills every cell with a fresh shuffle. The new arrangement is guaranteed to
 * differ from the current one, so the button always does something visible.
 */
export function shuffleBingoCard(
  state: BingoGameState,
  playerId: string
): BingoGameState | null {
  if (state.phase !== 'arrange') return null;
  const playerOrder = state.playerOrder || [];
  if (!playerOrder.includes(playerId)) return null;

  const cards = coupleCards(state.cards, playerOrder);
  const current = cards[playerId];
  const rivals = playerOrder
    .filter((pid) => pid !== playerId)
    .map((pid) => cards[pid]);

  let next = createShuffledBingoCard();
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const clashes = rivals.some((rival) => isBingoCardComplete(rival) && sameCard(rival, next));
    if (!sameCard(current, next) && !clashes) break;
    next = createShuffledBingoCard();
  }
  if (isBingoCardComplete(current) && sameCard(current, next)) {
    next = [...current.slice(1), current[0]];
  }

  cards[playerId] = next;
  return { ...state, cards, readyPlayers: clearReady(state.readyPlayers, playerId) };
}

/** Empties all 25 cells back into the 1..25 tray. */
export function clearBingoCard(
  state: BingoGameState,
  playerId: string
): BingoGameState | null {
  if (state.phase !== 'arrange') return null;
  const playerOrder = state.playerOrder || [];
  if (!playerOrder.includes(playerId)) return null;

  const cards = coupleCards(state.cards, playerOrder);
  cards[playerId] = createEmptyBingoCard();
  return { ...state, cards, readyPlayers: clearReady(state.readyPlayers, playerId) };
}

/** Places one tray number into an empty cell. */
export function placeBingoNumber(
  state: BingoGameState,
  playerId: string,
  num: number,
  cellIndex: number
): BingoGameState | null {
  if (state.phase !== 'arrange') return null;
  const playerOrder = state.playerOrder || [];
  if (!playerOrder.includes(playerId)) return null;
  if (!isBingoCellFilled(num)) return null;
  if (!Number.isInteger(cellIndex) || cellIndex < 0 || cellIndex >= BINGO_MAX_NUMBER) {
    return null;
  }

  const cards = coupleCards(state.cards, playerOrder);
  const card = [...cards[playerId]];
  if (isBingoCellFilled(card[cellIndex])) return null;
  if (card.includes(num)) return null;

  card[cellIndex] = num;
  cards[playerId] = card;
  return { ...state, cards, readyPlayers: clearReady(state.readyPlayers, playerId) };
}

/** Takes a placed number off the card and puts it back in the tray. */
export function removeBingoCell(
  state: BingoGameState,
  playerId: string,
  cellIndex: number
): BingoGameState | null {
  if (state.phase !== 'arrange') return null;
  const playerOrder = state.playerOrder || [];
  if (!playerOrder.includes(playerId)) return null;
  if (!Number.isInteger(cellIndex) || cellIndex < 0 || cellIndex >= BINGO_MAX_NUMBER) {
    return null;
  }

  const cards = coupleCards(state.cards, playerOrder);
  const card = [...cards[playerId]];
  if (!isBingoCellFilled(card[cellIndex])) return null;

  card[cellIndex] = BINGO_EMPTY;
  cards[playerId] = card;
  return { ...state, cards, readyPlayers: clearReady(state.readyPlayers, playerId) };
}

/** Swaps two cells (drag between cells, or move into an empty cell). */
export function moveBingoCell(
  state: BingoGameState,
  playerId: string,
  from: number,
  to: number
): BingoGameState | null {
  if (state.phase !== 'arrange') return null;
  if (from === to) return null;
  if (
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    from < 0 ||
    to < 0 ||
    from >= BINGO_MAX_NUMBER ||
    to >= BINGO_MAX_NUMBER
  ) {
    return null;
  }
  const playerOrder = state.playerOrder || [];
  if (!playerOrder.includes(playerId)) return null;

  const cards = coupleCards(state.cards, playerOrder);
  const card = [...cards[playerId]];
  [card[from], card[to]] = [card[to], card[from]];
  cards[playerId] = card;
  return { ...state, cards, readyPlayers: clearReady(state.readyPlayers, playerId) };
}

export function setBingoReady(
  state: BingoGameState,
  playerId: string,
  ready: boolean
): BingoGameState | null {
  if (state.phase !== 'arrange') return null;
  const playerOrder = state.playerOrder || [];
  if (!playerOrder.includes(playerId)) return null;
  if (ready && !isBingoCardComplete(normalizeBingoCard(state.cards?.[playerId]))) {
    return null;
  }
  return {
    ...state,
    readyPlayers: { ...(state.readyPlayers || {}), [playerId]: ready },
  };
}

/** Bots fill their own unique card and mark ready in one step. */
export function readyBotBingoPlayer(
  state: BingoGameState,
  playerId: string
): BingoGameState | null {
  if (state.phase !== 'arrange') return null;
  const playerOrder = state.playerOrder || [];
  if (!playerOrder.includes(playerId)) return null;

  const cards = coupleCards(state.cards, playerOrder);
  const rivals = playerOrder.filter((pid) => pid !== playerId).map((pid) => cards[pid]);
  let next = createShuffledBingoCard();
  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (!rivals.some((rival) => isBingoCardComplete(rival) && sameCard(rival, next))) break;
    next = createShuffledBingoCard();
  }
  cards[playerId] = next;

  return {
    ...state,
    cards,
    readyPlayers: { ...(state.readyPlayers || {}), [playerId]: true },
  };
}

export function isBingoEveryoneReady(state: BingoGameState): boolean {
  const playerOrder = state.playerOrder || [];
  if (playerOrder.length === 0) return false;
  const readyPlayers = state.readyPlayers || {};
  return playerOrder.every(
    (pid) =>
      readyPlayers[pid] === true &&
      isBingoCardComplete(normalizeBingoCard(state.cards?.[pid]))
  );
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
