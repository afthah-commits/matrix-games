import type { Player } from '../../types/room';
import type {
  MemoryBoardSize,
  MemoryCard,
  MemoryGameState,
  MemorySettings,
} from './types';

export const KERALA_CARD_DECK = [
  { pairId: 'chaya', emoji: '☕', label: 'Chaya' },
  { pairId: 'auto', emoji: '🛺', label: 'Auto' },
  { pairId: 'chenda', emoji: '🥁', label: 'Chenda' },
  { pairId: 'snakeboat', emoji: '🛶', label: 'Vallam' },
  { pairId: 'elephant', emoji: '🐘', label: 'Komban' },
  { pairId: 'leaf', emoji: '🌿', label: 'Sadya Leaf' },
  { pairId: 'coconut', emoji: '🌴', label: 'Coconut' },
  { pairId: 'paperboat', emoji: '⛵', label: 'Paper Boat' },
  { pairId: 'kathakali', emoji: '🎭', label: 'Kathakali' },
  { pairId: 'crown', emoji: '👑', label: 'Rajavu' },
  { pairId: 'mango', emoji: '🥭', label: 'Mambazham' },
  { pairId: 'umbrella', emoji: '☂️', label: 'Kuda' },
  { pairId: 'lamp', emoji: '🪔', label: 'Nilavilakku' },
  { pairId: 'pencil', emoji: '✏️', label: 'HB Pencil' },
  { pairId: 'bag', emoji: '🎒', label: 'School Bag' },
  { pairId: 'rain', emoji: '🌧️', label: 'Edavappathi' },
  { pairId: 'parotta', emoji: '🫓', label: 'Parotta' },
  { pairId: 'banana', emoji: '🍌', label: 'Pazham' },
] as const;

export function getPairCountForSize(size: MemoryBoardSize): number {
  if (size === '4x4') return 8;
  if (size === '4x5') return 10;
  return 18;
}

export function createMemoryDeck(boardSize: MemoryBoardSize): MemoryCard[] {
  const pairCount = getPairCountForSize(boardSize);
  const chosen = KERALA_CARD_DECK.slice(0, pairCount);
  const raw = [...chosen, ...chosen];

  for (let i = raw.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [raw[i], raw[j]] = [raw[j], raw[i]];
  }

  return raw.map((item, index) => ({
    index,
    pairId: item.pairId,
    emoji: item.emoji,
    label: item.label,
    matchedBy: null,
  }));
}

export function createInitialMemoryState(
  players: Player[],
  settings?: Partial<MemorySettings>
): MemoryGameState {
  const seated = players.slice(0, 4);
  const boardSize: MemoryBoardSize = settings?.boardSize ?? '4x4';
  const peekSeconds = settings?.peekSeconds ?? 2;

  const pairScores: Record<string, number> = {};
  seated.forEach((p) => {
    pairScores[p.id] = 0;
  });

  return {
    phase: peekSeconds > 0 ? 'peek' : 'playing',
    settings: { boardSize, peekSeconds },
    activePlayerIds: seated.map((p) => p.id),
    currentTurnIndex: 0,
    cards: createMemoryDeck(boardSize),
    flippedIndices: [],
    botMemory: {},
    pairScores,
    peekEndsAt: peekSeconds > 0 ? Date.now() + peekSeconds * 1000 : null,
  };
}

export interface MemoryFlipResult {
  nextState: MemoryGameState;
  matched: boolean;
  mismatch: boolean;
  finished: boolean;
}

export function flipMemoryCard(
  state: MemoryGameState,
  playerId: string,
  cardIndex: number
): MemoryFlipResult | null {
  if (state.phase !== 'playing') return null;
  if (state.activePlayerIds[state.currentTurnIndex] !== playerId) return null;

  const card = state.cards[cardIndex];
  const flipped = state.flippedIndices || [];
  if (!card || Boolean(card.matchedBy)) return null;
  if (flipped.includes(cardIndex)) return null;
  if (flipped.length >= 2) return null;

  const nextFlipped = [...flipped, cardIndex];
  // Bot remembers ~85% of seen cards realistically
  const nextBotMemory = { ...(state.botMemory || {}) };
  if (Math.random() < 0.85) {
    nextBotMemory[cardIndex] = card.pairId;
  }

  if (nextFlipped.length < 2) {
    return {
      nextState: {
        ...state,
        flippedIndices: nextFlipped,
        botMemory: nextBotMemory,
      },
      matched: false,
      mismatch: false,
      finished: false,
    };
  }

  const [firstIdx, secondIdx] = nextFlipped;
  const first = state.cards[firstIdx];
  const second = state.cards[secondIdx];

  if (first.pairId === second.pairId) {
    const nextCards = state.cards.map((c, idx) =>
      idx === firstIdx || idx === secondIdx ? { ...c, matchedBy: playerId } : c
    );
    const nextScores = {
      ...(state.pairScores || {}),
      [playerId]: (state.pairScores?.[playerId] || 0) + 1,
    };
    const finished = nextCards.every((c) => Boolean(c.matchedBy));

    return {
      nextState: {
        ...state,
        phase: finished ? 'finished' : 'playing',
        cards: nextCards,
        flippedIndices: [],
        botMemory: nextBotMemory,
        pairScores: nextScores,
      },
      matched: true,
      mismatch: false,
      finished,
    };
  }

  return {
    nextState: {
      ...state,
      phase: 'mismatch-wait',
      flippedIndices: nextFlipped,
      botMemory: nextBotMemory,
    },
    matched: false,
    mismatch: true,
    finished: false,
  };
}

export function resolveMemoryMismatch(state: MemoryGameState): MemoryGameState {
  if (state.phase !== 'mismatch-wait') return state;
  return {
    ...state,
    phase: 'playing',
    flippedIndices: [],
    currentTurnIndex: (state.currentTurnIndex + 1) % state.activePlayerIds.length,
  };
}

/**
 * Memory-tracking Practice Bot card picker.
 */
export function pickMemoryBotCard(state: MemoryGameState): number | null {
  const flipped = state.flippedIndices || [];
  const unmatched = state.cards.filter(
    (c) => !c.matchedBy && !flipped.includes(c.index)
  );
  if (unmatched.length === 0) return null;

  const memory = state.botMemory || {};

  // If 1 card is already flipped, look up its pair in memory
  if (flipped.length === 1) {
    const targetCard = (state.cards || [])[flipped[0]];
    const rememberedMatch = targetCard
      ? unmatched.find((c) => memory[c.index] === targetCard.pairId)
      : undefined;
    if (rememberedMatch) return rememberedMatch.index;
  }

  // If 0 cards flipped, check if memory holds any known matching pair
  if (flipped.length === 0) {
    const byPair = new Map<string, number[]>();
    unmatched.forEach((c) => {
      const remembered = memory[c.index];
      if (!remembered) return;
      const list = byPair.get(remembered) ?? [];
      list.push(c.index);
      byPair.set(remembered, list);
    });
    for (const indices of byPair.values()) {
      if (indices.length >= 2) return indices[0];
    }
  }

  // Prefer unseen cards over seen-but-unmatched cards
  const unseen = unmatched.filter((c) => !memory[c.index]);
  const pool = unseen.length > 0 ? unseen : unmatched;
  return pool[Math.floor(Math.random() * pool.length)].index;
}
