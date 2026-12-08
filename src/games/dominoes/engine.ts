import type { Player } from '../../types/room';
import type {
  DominoEnd,
  DominoTile,
  DominoesGameState,
  DominoesSettings,
  PlacedDomino,
} from './types';

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function buildDoubleSixDeck(): DominoTile[] {
  const deck: DominoTile[] = [];
  for (let a = 0; a <= 6; a++) {
    for (let b = a; b <= 6; b++) {
      deck.push({ id: `${a}-${b}`, a, b });
    }
  }
  return deck;
}

export function tilePips(tile: DominoTile): number {
  return tile.a + tile.b;
}

export function sumHandPips(hand: DominoTile[]): number {
  return hand.reduce((sum, t) => sum + tilePips(t), 0);
}

export function canPlayOnEnd(
  tile: DominoTile,
  end: DominoEnd,
  leftEnd: number | null | undefined,
  rightEnd: number | null | undefined
): boolean {
  if (leftEnd == null || rightEnd == null) return true;
  const target = end === 'left' ? leftEnd : rightEnd;
  return tile.a === target || tile.b === target;
}

export function getPlayableEnds(
  tile: DominoTile,
  leftEnd: number | null | undefined,
  rightEnd: number | null | undefined
): DominoEnd[] {
  if (leftEnd == null || rightEnd == null) return ['right'];
  const ends: DominoEnd[] = [];
  if (tile.a === leftEnd || tile.b === leftEnd) ends.push('left');
  if (tile.a === rightEnd || tile.b === rightEnd) ends.push('right');
  return ends;
}

function findStartingPlayerIdx(
  playerOrder: string[],
  hands: Record<string, DominoTile[]>
): number {
  for (let d = 6; d >= 0; d--) {
    const idx = playerOrder.findIndex((pid) =>
      (hands[pid] || []).some((t) => t.a === d && t.b === d)
    );
    if (idx !== -1) return idx;
  }
  let bestIdx = 0;
  let bestPip = -1;
  playerOrder.forEach((pid, idx) => {
    for (const t of hands[pid] || []) {
      if (tilePips(t) > bestPip) {
        bestPip = tilePips(t);
        bestIdx = idx;
      }
    }
  });
  return bestIdx;
}

export function createDominoRoundState(
  players: Player[],
  settings: DominoesSettings,
  roundNumber = 1,
  prevScores: Record<string, number> = {}
): DominoesGameState {
  const active = players.slice(0, 4);
  const playerOrder = active.map((p) => p.id);
  const deck = shuffle(buildDoubleSixDeck());

  const hands: Record<string, DominoTile[]> = {};
  const scores: Record<string, number> = {};
  let cursor = 0;

  for (const pid of playerOrder) {
    hands[pid] = deck.slice(cursor, cursor + settings.startingTiles);
    cursor += settings.startingTiles;
    scores[pid] = prevScores[pid] ?? 0;
  }

  const boneyard = deck.slice(cursor);
  const starterIdx = findStartingPlayerIdx(playerOrder, hands);
  const starterName = active[starterIdx]?.name ?? 'Player';

  return {
    phase: 'playing',
    settings,
    roundNumber,
    playerOrder,
    hands,
    boneyard,
    chain: [],
    leftEnd: null,
    rightEnd: null,
    currentTurnIdx: starterIdx,
    consecutivePasses: 0,
    scores,
    lastAction: `Round ${roundNumber}: ${starterName} leads first!`,
    roundSummary: null,
  };
}

function finalizeRound(
  state: DominoesGameState,
  reason: 'domino' | 'blocked',
  emptierId: string | null,
  playerNames: Record<string, string>,
  nextHands: Record<string, DominoTile[]>,
  nextChain: PlacedDomino[],
  nextLeft: number | null,
  nextRight: number | null,
  nextBoneyard: DominoTile[]
): DominoesGameState {
  const remainingPipsByPlayer: Record<string, number> = {};
  for (const pid of state.playerOrder) {
    remainingPipsByPlayer[pid] = sumHandPips(nextHands[pid] || []);
  }

  let winnerId: string | null = emptierId;
  let pointsAwarded = 0;

  if (reason === 'domino' && emptierId) {
    pointsAwarded = state.playerOrder
      .filter((pid) => pid !== emptierId)
      .reduce((acc, pid) => acc + remainingPipsByPlayer[pid], 0);
  } else {
    const sorted = [...state.playerOrder].sort(
      (a, b) => remainingPipsByPlayer[a] - remainingPipsByPlayer[b]
    );
    const lowest = remainingPipsByPlayer[sorted[0]];
    const tiedLowest = sorted.filter((pid) => remainingPipsByPlayer[pid] === lowest);
    if (tiedLowest.length === 1) {
      winnerId = sorted[0];
      const othersSum = state.playerOrder
        .filter((pid) => pid !== winnerId)
        .reduce((acc, pid) => acc + remainingPipsByPlayer[pid], 0);
      pointsAwarded = Math.max(0, othersSum - lowest);
    } else {
      winnerId = null;
      pointsAwarded = 0;
    }
  }

  const nextScores = { ...state.scores };
  if (winnerId) {
    nextScores[winnerId] = (nextScores[winnerId] ?? 0) + pointsAwarded;
  }

  const winnerName = winnerId ? (playerNames[winnerId] ?? 'Player') : 'Tie';
  const targetReached = Object.values(nextScores).some(
    (s) => s >= state.settings.targetScore
  );

  return {
    ...state,
    phase: targetReached ? 'podium' : 'roundEnd',
    hands: nextHands,
    boneyard: nextBoneyard,
    chain: nextChain,
    leftEnd: nextLeft,
    rightEnd: nextRight,
    consecutivePasses: 0,
    scores: nextScores,
    lastAction: winnerId
      ? `${winnerName} wins Round ${state.roundNumber} (+${pointsAwarded} pts)!`
      : `Round ${state.roundNumber} blocked in a tie!`,
    roundSummary: {
      winnerId,
      winnerName,
      reason,
      pointsAwarded,
      remainingPipsByPlayer,
    },
  };
}

export function playDominoTile(
  state: DominoesGameState,
  playerId: string,
  tileId: string,
  end: DominoEnd,
  playerNames: Record<string, string>
): DominoesGameState | null {
  if (state.phase !== 'playing') return null;
  const playerOrder = state.playerOrder || [];
  if (playerOrder[state.currentTurnIdx] !== playerId) return null;

  const hands = state.hands || {};
  const hand = hands[playerId] || [];
  const tileIdx = hand.findIndex((t) => t.id === tileId);
  if (tileIdx === -1) return null;

  const tile = hand[tileIdx];
  const currentChain = state.chain || [];
  const currentLeft = state.leftEnd ?? null;
  const currentRight = state.rightEnd ?? null;
  const currentBoneyard = state.boneyard || [];
  if (!canPlayOnEnd(tile, end, currentLeft, currentRight)) return null;

  const nextHand = [...hand.slice(0, tileIdx), ...hand.slice(tileIdx + 1)];
  const nextHands = { ...hands, [playerId]: nextHand };

  let placed: PlacedDomino;
  let nextChain: PlacedDomino[];
  let nextLeft = currentLeft;
  let nextRight = currentRight;

  if (currentChain.length === 0 || nextLeft == null || nextRight == null) {
    placed = {
      id: tile.id,
      left: tile.a,
      right: tile.b,
      isDouble: tile.a === tile.b,
      playedBy: playerId,
    };
    nextChain = [placed];
    nextLeft = placed.left;
    nextRight = placed.right;
  } else if (end === 'left') {
    const matchesB = tile.b === nextLeft;
    const leftVal = matchesB ? tile.a : tile.b;
    const rightVal = matchesB ? tile.b : tile.a;
    placed = {
      id: tile.id,
      left: leftVal,
      right: rightVal,
      isDouble: tile.a === tile.b,
      playedBy: playerId,
    };
    nextChain = [placed, ...currentChain];
    nextLeft = placed.left;
  } else {
    const matchesA = tile.a === nextRight;
    const leftVal = matchesA ? tile.a : tile.b;
    const rightVal = matchesA ? tile.b : tile.a;
    placed = {
      id: tile.id,
      left: leftVal,
      right: rightVal,
      isDouble: tile.a === tile.b,
      playedBy: playerId,
    };
    nextChain = [...currentChain, placed];
    nextRight = placed.right;
  }

  if (nextHand.length === 0) {
    return finalizeRound(
      state,
      'domino',
      playerId,
      playerNames,
      nextHands,
      nextChain,
      nextLeft,
      nextRight,
      currentBoneyard
    );
  }

  const nextTurnIdx = (state.currentTurnIdx + 1) % playerOrder.length;
  const pName = playerNames[playerId] ?? 'Player';
  return {
    ...state,
    playerOrder,
    hands: nextHands,
    boneyard: currentBoneyard,
    chain: nextChain,
    leftEnd: nextLeft,
    rightEnd: nextRight,
    currentTurnIdx: nextTurnIdx,
    consecutivePasses: 0,
    lastAction: `${pName} played [${tile.a}|${tile.b}]`,
  };
}

export function drawFromBoneyard(
  state: DominoesGameState,
  playerId: string,
  playerNames: Record<string, string>
): DominoesGameState | null {
  if (state.phase !== 'playing') return null;
  const playerOrder = state.playerOrder || [];
  if (playerOrder[state.currentTurnIdx] !== playerId) return null;
  const boneyard = state.boneyard || [];
  if (boneyard.length === 0) return null;

  const drawn = boneyard[0];
  const nextBoneyard = boneyard.slice(1);
  const hands = state.hands || {};
  const nextHand = [...(hands[playerId] || []), drawn];
  const pName = playerNames[playerId] ?? 'Player';

  return {
    ...state,
    hands: { ...hands, [playerId]: nextHand },
    boneyard: nextBoneyard,
    lastAction: `${pName} drew a tile (${nextBoneyard.length} left)`,
  };
}

export function passDominoTurn(
  state: DominoesGameState,
  playerId: string,
  playerNames: Record<string, string>
): DominoesGameState | null {
  if (state.phase !== 'playing') return null;
  const playerOrder = state.playerOrder || [];
  if (playerOrder[state.currentTurnIdx] !== playerId) return null;

  const hands = state.hands || {};
  const boneyard = state.boneyard || [];
  const hand = hands[playerId] || [];
  const hasPlayable = hand.some(
    (t) => getPlayableEnds(t, state.leftEnd ?? null, state.rightEnd ?? null).length > 0
  );
  if (hasPlayable || boneyard.length > 0) return null;

  const nextPasses = (state.consecutivePasses || 0) + 1;
  if (nextPasses >= playerOrder.length) {
    return finalizeRound(
      state,
      'blocked',
      null,
      playerNames,
      hands,
      state.chain || [],
      state.leftEnd ?? null,
      state.rightEnd ?? null,
      boneyard
    );
  }

  const nextTurnIdx = (state.currentTurnIdx + 1) % playerOrder.length;
  const pName = playerNames[playerId] ?? 'Player';
  return {
    ...state,
    currentTurnIdx: nextTurnIdx,
    consecutivePasses: nextPasses,
    lastAction: `${pName} passed (no matching tile)`,
  };
}

export function pickDominoBotMove(
  state: DominoesGameState,
  botId: string
):
  | { type: 'play'; tileId: string; end: DominoEnd }
  | { type: 'draw' }
  | { type: 'pass' } {
  const hand = state.hands?.[botId] || [];
  const candidates: Array<{ tile: DominoTile; ends: DominoEnd[] }> = [];

  for (const tile of hand) {
    const ends = getPlayableEnds(tile, state.leftEnd ?? null, state.rightEnd ?? null);
    if (ends.length > 0) {
      candidates.push({ tile, ends });
    }
  }

  if (candidates.length > 0) {
    candidates.sort((x, y) => tilePips(y.tile) - tilePips(x.tile));
    const best = candidates[0];
    return {
      type: 'play',
      tileId: best.tile.id,
      end: best.ends[0],
    };
  }

  if ((state.boneyard || []).length > 0) {
    return { type: 'draw' };
  }
  return { type: 'pass' };
}
