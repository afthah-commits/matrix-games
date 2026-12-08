import type { Player } from '../../types/room';
import type {
  TambolaGameState,
  TambolaPrizeId,
  TambolaSettings,
  TambolaTicket,
} from './types';

export const PRIZE_META: Record<
  TambolaPrizeId,
  { label: string; points: number; short: string }
> = {
  earlyFive: { label: 'Early Five', points: 15, short: 'Any 5' },
  topLine: { label: 'Top Line', points: 20, short: 'Row 1' },
  middleLine: { label: 'Middle Line', points: 20, short: 'Row 2' },
  bottomLine: { label: 'Bottom Line', points: 20, short: 'Row 3' },
  fullHouse: { label: 'Full House', points: 50, short: 'All 15' },
};

const SPECIAL_CALLOUTS: Record<number, string> = {
  1: "Kelly's Eye — Number 1!",
  2: 'One Little Duck — 2',
  5: 'Man Alive — 5',
  7: 'Lucky Seven — 7!',
  9: "Doctor's Orders — 9",
  10: "Prime Minister's Den — 10",
  11: 'Legs Eleven — 11!',
  13: 'Unlucky for Some — 13',
  16: 'Sweet Sixteen — 16',
  21: 'Key of the Door — 21',
  22: 'Two Little Ducks — 22!',
  33: 'Dirty Knees — 33',
  45: 'Halfway House — 45!',
  50: 'Half a Century — 50!',
  66: 'Clickety Click — 66!',
  77: 'Sunset Strip — 77!',
  88: 'Two Fat Ladies — 88!',
  89: 'Nearly There — 89!',
  90: 'Top of the House — 90!',
};

export function getTambolaCallout(num: number): string {
  if (SPECIAL_CALLOUTS[num]) return SPECIAL_CALLOUTS[num];
  if (num < 10) return `Single Number — ${num}`;
  const tens = Math.floor(num / 10);
  const ones = num % 10;
  return `${tens} and ${ones} — Number ${num}`;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Generates an authentic 3x9 Indian Tambola ticket:
 * - 15 numbers total (5 per row)
 * - 1 to 3 numbers per column, sorted ascending vertically
 * - Col 0: 1..9, Col 1..7: 10..79, Col 8: 80..90
 */
export function generateTambolaTicket(): TambolaTicket {
  const colCounts = Array.from({ length: 9 }, () => 1);
  let remainingExtras = 6;
  while (remainingExtras > 0) {
    const c = Math.floor(Math.random() * 9);
    if (colCounts[c] < 3) {
      colCounts[c] += 1;
      remainingExtras -= 1;
    }
  }

  const mask: boolean[][] = [
    Array.from({ length: 9 }, () => false),
    Array.from({ length: 9 }, () => false),
    Array.from({ length: 9 }, () => false),
  ];
  const rowNeed = [5, 5, 5];

  const cols3: number[] = [];
  const cols2: number[] = [];
  const cols1: number[] = [];
  colCounts.forEach((cnt, c) => {
    if (cnt === 3) cols3.push(c);
    else if (cnt === 2) cols2.push(c);
    else cols1.push(c);
  });

  for (const c of cols3) {
    mask[0][c] = true;
    mask[1][c] = true;
    mask[2][c] = true;
    rowNeed[0] -= 1;
    rowNeed[1] -= 1;
    rowNeed[2] -= 1;
  }

  for (const c of shuffle(cols2)) {
    const rowsSorted = shuffle([0, 1, 2]).sort((a, b) => rowNeed[b] - rowNeed[a]);
    const r1 = rowsSorted[0];
    const r2 = rowsSorted[1];
    mask[r1][c] = true;
    mask[r2][c] = true;
    rowNeed[r1] -= 1;
    rowNeed[r2] -= 1;
  }

  for (const c of shuffle(cols1)) {
    const rowsSorted = shuffle([0, 1, 2]).sort((a, b) => rowNeed[b] - rowNeed[a]);
    const r = rowsSorted[0];
    mask[r][c] = true;
    rowNeed[r] -= 1;
  }

  const ticket: TambolaTicket = [
    Array.from({ length: 9 }, () => null),
    Array.from({ length: 9 }, () => null),
    Array.from({ length: 9 }, () => null),
  ];

  for (let c = 0; c < 9; c++) {
    const min = c === 0 ? 1 : c * 10;
    const max = c === 8 ? 90 : c * 10 + 9;
    const pool: number[] = [];
    for (let n = min; n <= max; n++) pool.push(n);
    const chosen = shuffle(pool)
      .slice(0, colCounts[c])
      .sort((a, b) => a - b);

    let idx = 0;
    for (let r = 0; r < 3; r++) {
      if (mask[r][c]) {
        ticket[r][c] = chosen[idx++];
      }
    }
  }

  return ticket;
}

export function createInitialTambolaState(
  players: Player[],
  settings: TambolaSettings
): TambolaGameState {
  const active = players.slice(0, 8);
  const playerOrder = active.map((p) => p.id);
  const tickets: Record<string, TambolaTicket> = {};
  const daubs: Record<string, number[]> = {};
  const scores: Record<string, number> = {};
  const bogusCooldownUntil: Record<string, number> = {};

  for (const pid of playerOrder) {
    tickets[pid] = generateTambolaTicket();
    daubs[pid] = [];
    scores[pid] = 0;
    bogusCooldownUntil[pid] = 0;
  }

  const deck = shuffle(Array.from({ length: 90 }, (_, i) => i + 1));

  return {
    phase: 'playing',
    settings,
    playerOrder,
    tickets,
    daubs,
    drawDeck: deck,
    calledNumbers: [],
    currentNumber: null,
    prizes: {
      earlyFive: null,
      topLine: null,
      middleLine: null,
      bottomLine: null,
      fullHouse: null,
    },
    scores,
    bogusCooldownUntil,
    lastCallout: 'Tickets distributed! Ready for the first number!',
    lastClaimBanner: '',
  };
}

export function normalizeTambolaTicket(
  raw: TambolaTicket | Record<string, unknown> | undefined | null
): TambolaTicket | null {
  if (!raw) return null;
  return Array.from({ length: 3 }, (_, r) => {
    const row = (raw as Record<number, Record<number, number | null> | undefined>)[r];
    return Array.from({ length: 9 }, (__, c) => {
      const val = row?.[c];
      return typeof val === 'number' ? val : null;
    });
  });
}

export function drawNextTambolaNumber(
  state: TambolaGameState
): TambolaGameState | null {
  if (state.phase !== 'playing') return null;
  const drawDeck = state.drawDeck || [];
  const calledNumbers = state.calledNumbers || [];
  if (drawDeck.length === 0) {
    return {
      ...state,
      phase: 'podium',
      calledNumbers,
      lastCallout: 'All 90 numbers called!',
    };
  }

  const nextNum = drawDeck[0];
  const nextDeck = drawDeck.slice(1);
  const nextCalled = [...calledNumbers, nextNum];

  return {
    ...state,
    drawDeck: nextDeck,
    calledNumbers: nextCalled,
    currentNumber: nextNum,
    lastCallout: getTambolaCallout(nextNum),
  };
}

export function toggleTicketDaub(
  state: TambolaGameState,
  playerId: string,
  num: number
): TambolaGameState | null {
  if (state.phase !== 'playing') return null;
  const ticket = normalizeTambolaTicket(state.tickets?.[playerId]);
  if (!ticket) return null;
  const onTicket = ticket.some((row) => row.includes(num));
  if (!onTicket) return null;

  const existing = state.daubs?.[playerId] || [];
  const has = existing.includes(num);
  const nextList = has ? existing.filter((n) => n !== num) : [...existing, num];

  return {
    ...state,
    daubs: {
      ...(state.daubs || {}),
      [playerId]: nextList,
    },
  };
}

export function getTicketNumbers(ticket: TambolaTicket): number[] {
  return ticket.flat().filter((n): n is number => n !== null);
}

export function isTambolaPrizeSatisfied(
  ticket: TambolaTicket,
  daubedNumbers: number[],
  calledNumbers: number[],
  prizeId: TambolaPrizeId
): boolean {
  const norm = normalizeTambolaTicket(ticket);
  if (!norm) return false;
  const calledSet = new Set(calledNumbers || []);
  const daubSet = new Set(daubedNumbers || []);
  const verifiedDaubs = (nums: number[]) =>
    nums.length > 0 && nums.every((n) => calledSet.has(n) && daubSet.has(n));

  if (prizeId === 'earlyFive') {
    const allNums = getTicketNumbers(norm);
    const validCount = allNums.filter(
      (n) => calledSet.has(n) && daubSet.has(n)
    ).length;
    return validCount >= 5;
  }

  if (prizeId === 'topLine') {
    const row0 = norm[0].filter((n): n is number => n !== null);
    return verifiedDaubs(row0);
  }
  if (prizeId === 'middleLine') {
    const row1 = norm[1].filter((n): n is number => n !== null);
    return verifiedDaubs(row1);
  }
  if (prizeId === 'bottomLine') {
    const row2 = norm[2].filter((n): n is number => n !== null);
    return verifiedDaubs(row2);
  }

  const allNums = getTicketNumbers(norm);
  return verifiedDaubs(allNums);
}

export function attemptTambolaClaim(
  state: TambolaGameState,
  playerId: string,
  playerName: string,
  prizeId: TambolaPrizeId,
  now = Date.now()
): { nextState: TambolaGameState; accepted: boolean; reason: string } | null {
  if (state.phase !== 'playing') return null;
  if (state.prizes?.[prizeId] != null) return null;
  if ((state.bogusCooldownUntil?.[playerId] ?? 0) > now) return null;

  const ticket = normalizeTambolaTicket(state.tickets?.[playerId]);
  if (!ticket) return null;

  const ok = isTambolaPrizeSatisfied(
    ticket,
    state.daubs?.[playerId] || [],
    state.calledNumbers || [],
    prizeId
  );

  if (!ok) {
    return {
      accepted: false,
      reason: 'Bogus Claim! Cooldown 5s (-5 pts)',
      nextState: {
        ...state,
        scores: {
          ...(state.scores || {}),
          [playerId]: Math.max(0, (state.scores?.[playerId] ?? 0) - 5),
        },
        bogusCooldownUntil: {
          ...(state.bogusCooldownUntil || {}),
          [playerId]: now + 5000,
        },
        lastClaimBanner: `😅 Bogus ${PRIZE_META[prizeId].label} claim by ${playerName}!`,
      },
    };
  }

  const pts = PRIZE_META[prizeId].points;
  const nextPrizes = {
    ...(state.prizes || {
      earlyFive: null,
      topLine: null,
      middleLine: null,
      bottomLine: null,
      fullHouse: null,
    }),
    [prizeId]: {
      playerId,
      playerName,
      points: pts,
      claimedAtNumber: state.currentNumber ?? 0,
    },
  };
  const nextScores = {
    ...(state.scores || {}),
    [playerId]: (state.scores?.[playerId] ?? 0) + pts,
  };

  const gameOver = prizeId === 'fullHouse';
  return {
    accepted: true,
    reason: `${playerName} claimed ${PRIZE_META[prizeId].label}!`,
    nextState: {
      ...state,
      phase: gameOver ? 'podium' : 'playing',
      prizes: nextPrizes,
      scores: nextScores,
      lastClaimBanner: `🎉 ${playerName} won ${PRIZE_META[prizeId].label} (+${pts} pts)!`,
    },
  };
}
