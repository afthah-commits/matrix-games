import type { Player } from '../../types/room';
import type {
  CardColor,
  CardValue,
  OruCardGameState,
  OruCardItem,
  OruCardSettings,
} from './types';

export const CARD_COLORS: CardColor[] = ['green', 'red', 'yellow', 'blue'];

export const COLOR_META: Record<
  CardColor | 'wild',
  { label: string; bg: string; border: string; text: string }
> = {
  green: { label: 'Banana Green', bg: '#2E6F40', border: '#1B4928', text: '#FFFFFF' },
  red: { label: 'Laterite Red', bg: '#D95D39', border: '#9E3A1C', text: '#FFFFFF' },
  yellow: { label: 'Turmeric Gold', bg: '#E5A93B', border: '#9B6B0D', text: '#1E2433' },
  blue: { label: 'Royal Blue', bg: '#1D4E89', border: '#123158', text: '#FFFFFF' },
  wild: { label: 'Wild Card', bg: '#1E2433', border: '#0F131D', text: '#FFFFFF' },
};

function shuffleDeck(cards: OruCardItem[]): OruCardItem[] {
  const arr = [...cards];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function buildOruDeck(): OruCardItem[] {
  const deck: OruCardItem[] = [];
  let seq = 0;
  const push = (color: CardColor | 'wild', value: CardValue) => {
    seq += 1;
    deck.push({ id: `c_${seq}_${color}_${value}`, color, value });
  };

  CARD_COLORS.forEach((color) => {
    push(color, '0');
    (['1', '2', '3', '4', '5', '6', '7', '8', '9', 'skip', 'reverse', 'draw2'] as const).forEach(
      (val) => {
        push(color, val);
        push(color, val);
      }
    );
  });

  for (let i = 0; i < 6; i += 1) {
    push('wild', 'wild');
  }

  return shuffleDeck(deck);
}

export function createInitialOruState(
  players: Player[],
  settings?: Partial<OruCardSettings>
): OruCardGameState {
  const seated = players.slice(0, 6);
  const startingCards = settings?.startingCards ?? 7;
  const stackDrawTwo = settings?.stackDrawTwo ?? true;

  const deck = buildOruDeck();
  const hands: Record<string, OruCardItem[]> = {};
  seated.forEach((p) => {
    hands[p.id] = deck.splice(0, startingCards);
  });

  let starterIdx = deck.findIndex((c) => c.color !== 'wild' && c.value !== 'draw2');
  if (starterIdx === -1) starterIdx = 0;
  const [starter] = deck.splice(starterIdx, 1);

  return {
    phase: 'playing',
    settings: { startingCards, stackDrawTwo },
    turnOrder: seated.map((p) => p.id),
    currentTurnIndex: 0,
    direction: 1,
    deck,
    discardPile: [starter],
    activeColor: starter.color === 'wild' ? 'green' : starter.color,
    hands,
    pendingDraw: 0,
    calledOruCard: {},
    statusBanner: `${seated[0]?.name}'s turn! Match color or symbol.`,
    winnerId: null,
  };
}

export function isCardPlayable(
  card: OruCardItem,
  topCard: OruCardItem,
  activeColor: CardColor,
  pendingDraw: number,
  stackDrawTwo: boolean
): boolean {
  if (pendingDraw > 0) {
    return stackDrawTwo && card.value === 'draw2';
  }
  if (card.color === 'wild') return true;
  if (card.color === activeColor) return true;
  return card.value === topCard.value;
}

function advanceIndex(
  curr: number,
  steps: number,
  direction: 1 | -1,
  len: number
): number {
  return (((curr + steps * direction) % len) + len) % len;
}

function drawFromPile(
  deck: OruCardItem[],
  discardPile: OruCardItem[],
  count: number
): { drawn: OruCardItem[]; nextDeck: OruCardItem[]; nextDiscard: OruCardItem[] } {
  let d = [...deck];
  let disc = [...discardPile];
  const drawn: OruCardItem[] = [];

  for (let i = 0; i < count; i += 1) {
    if (d.length === 0 && disc.length > 1) {
      const top = disc[disc.length - 1];
      d = shuffleDeck(disc.slice(0, -1));
      disc = [top];
    }
    const card = d.shift();
    if (card) drawn.push(card);
  }

  return { drawn, nextDeck: d, nextDiscard: disc };
}

export function playOruCard(
  state: OruCardGameState,
  playerId: string,
  playerName: string,
  cardId: string,
  chosenWildColor?: CardColor
): OruCardGameState | null {
  if (state.phase !== 'playing') return null;
  if (state.turnOrder[state.currentTurnIndex] !== playerId) return null;

  const myHand = state.hands[playerId] || [];
  const card = myHand.find((c) => c.id === cardId);
  const topCard = state.discardPile[state.discardPile.length - 1];
  if (!card || !topCard) return null;

  if (
    !isCardPlayable(
      card,
      topCard,
      state.activeColor,
      state.pendingDraw,
      state.settings.stackDrawTwo
    )
  ) {
    return null;
  }

  let nextHand = myHand.filter((c) => c.id !== cardId);
  let nextDeck = [...state.deck];
  let nextDiscard = [...state.discardPile, card];
  const len = state.turnOrder.length;

  let nextDirection = state.direction;
  let stepAdvance = 1;
  let nextPendingDraw = state.pendingDraw;
  const nextActiveColor: CardColor =
    card.color === 'wild' ? chosenWildColor ?? 'green' : card.color;

  if (card.value === 'reverse') {
    if (len === 2) stepAdvance = 2;
    else nextDirection = state.direction === 1 ? -1 : 1;
  } else if (card.value === 'skip') {
    stepAdvance = 2;
  } else if (card.value === 'draw2') {
    nextPendingDraw += 2;
    if (!state.settings.stackDrawTwo) {
      const victimIdx = advanceIndex(state.currentTurnIndex, 1, nextDirection, len);
      const victimId = state.turnOrder[victimIdx];
      const drawnRes = drawFromPile(nextDeck, nextDiscard, nextPendingDraw);
      nextDeck = drawnRes.nextDeck;
      nextDiscard = drawnRes.nextDiscard;
      state.hands[victimId] = [...(state.hands[victimId] || []), ...drawnRes.drawn];
      nextPendingDraw = 0;
      stepAdvance = 2;
    }
  }

  // Penalty check: down to 1 card without calling ORU CARD!
  let penaltyMsg = '';
  const nextCalled = { ...(state.calledOruCard || {}) };
  if (nextHand.length === 1 && !nextCalled[playerId]) {
    const pen = drawFromPile(nextDeck, nextDiscard, 2);
    nextDeck = pen.nextDeck;
    nextDiscard = pen.nextDiscard;
    nextHand = [...nextHand, ...pen.drawn];
    penaltyMsg = ' (Forgot ORU CARD! +2 penalty cards)';
  } else if (nextHand.length !== 1) {
    nextCalled[playerId] = false;
  }

  const nextHands = { ...state.hands, [playerId]: nextHand };
  const won = nextHand.length === 0;
  const nextTurn = won
    ? state.currentTurnIndex
    : advanceIndex(state.currentTurnIndex, stepAdvance, nextDirection, len);

  return {
    ...state,
    phase: won ? 'finished' : 'playing',
    direction: nextDirection,
    deck: nextDeck,
    discardPile: nextDiscard,
    activeColor: nextActiveColor,
    hands: nextHands,
    pendingDraw: nextPendingDraw,
    calledOruCard: nextCalled,
    currentTurnIndex: nextTurn,
    winnerId: won ? playerId : null,
    statusBanner: won
      ? `🎉 ${playerName} emptied their hand and won ORU CARD!`
      : `${playerName} played ${card.value.toUpperCase()} (${COLOR_META[nextActiveColor].label})${penaltyMsg}`,
  };
}

export function drawOruAction(
  state: OruCardGameState,
  playerId: string,
  playerName: string
): OruCardGameState | null {
  if (state.phase !== 'playing') return null;
  if (state.turnOrder[state.currentTurnIndex] !== playerId) return null;

  const count = state.pendingDraw > 0 ? state.pendingDraw : 1;
  const res = drawFromPile(state.deck, state.discardPile, count);
  const nextHand = [...(state.hands[playerId] || []), ...res.drawn];

  return {
    ...state,
    deck: res.nextDeck,
    discardPile: res.nextDiscard,
    hands: { ...state.hands, [playerId]: nextHand },
    pendingDraw: 0,
    calledOruCard: { ...state.calledOruCard, [playerId]: false },
    currentTurnIndex: advanceIndex(
      state.currentTurnIndex,
      1,
      state.direction,
      state.turnOrder.length
    ),
    statusBanner: `${playerName} drew ${count} card${count > 1 ? 's' : ''}.`,
  };
}

export function pickOruBotAction(
  state: OruCardGameState,
  botId: string
): { type: 'play'; cardId: string; wildColor: CardColor } | { type: 'draw' } {
  const hand = state.hands[botId] || [];
  const topCard = state.discardPile[state.discardPile.length - 1];
  if (!topCard) return { type: 'draw' };

  const playable = hand.filter((c) =>
    isCardPlayable(
      c,
      topCard,
      state.activeColor,
      state.pendingDraw,
      state.settings.stackDrawTwo
    )
  );
  if (playable.length === 0) return { type: 'draw' };

  // Prefer colored cards over wild
  const nonWild = playable.find((c) => c.color !== 'wild') ?? playable[0];
  const counts: Record<CardColor, number> = { green: 0, red: 0, yellow: 0, blue: 0 };
  hand.forEach((c) => {
    if (c.color !== 'wild') counts[c.color] += 1;
  });
  const bestColor = (Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ??
    'green') as CardColor;

  return { type: 'play', cardId: nonWild.id, wildColor: bestColor };
}
