import type { Player } from '../../types/room';
import type { ThumbState, ThumbWarGameState, ThumbWarSettings } from './types';

export function createInitialThumbWarState(
  players: Player[],
  settings?: Partial<ThumbWarSettings>,
  customRotation?: string[]
): ThumbWarGameState {
  const bestOf = settings?.bestOf ?? 3;
  const pinHoldMs = settings?.pinHoldMs ?? 2500;
  const rotationOrder =
    customRotation && customRotation.length >= 2
      ? customRotation
      : players.map((p) => p.id);

  const [p1, p2] = rotationOrder;
  const thumbs: Record<string, ThumbState> = {
    [p1]: { posture: 'ready', postureUntil: 0 },
    [p2]: { posture: 'ready', postureUntil: 0 },
  };

  return {
    phase: 'duel',
    settings: { bestOf, pinHoldMs },
    rotationOrder,
    roundNumber: 1,
    thumbs,
    pinnerId: null,
    pinnedId: null,
    pinStartedAt: null,
    pinEndsAt: null,
    escapeProgress: 0,
    p1Wins: 0,
    p2Wins: 0,
    lastRoundWinner: null,
    matchWinner: null,
    statusBanner: 'Lock thumbs! Dodge incoming strikes or pin when open!',
  };
}

export function getEffectivePosture(
  thumb: ThumbState | undefined,
  now: number
): ThumbState['posture'] {
  if (!thumb) return 'ready';
  if (thumb.posture === 'dodging' || thumb.posture === 'exposed') {
    return now < thumb.postureUntil ? thumb.posture : 'ready';
  }
  return thumb.posture;
}

export function applyThumbDodge(
  state: ThumbWarGameState,
  playerId: string,
  playerName: string,
  now = Date.now()
): ThumbWarGameState | null {
  if (state.phase !== 'duel') return null;
  const [p1, p2] = state.rotationOrder;
  if (playerId !== p1 && playerId !== p2) return null;

  const currPosture = getEffectivePosture(state.thumbs[playerId], now);
  if (currPosture === 'exposed') return null;

  return {
    ...state,
    thumbs: {
      ...state.thumbs,
      [playerId]: { posture: 'dodging', postureUntil: now + 1150 },
    },
    statusBanner: `${playerName} popped up to dodge!`,
  };
}

export function applyThumbStrike(
  state: ThumbWarGameState,
  strikerId: string,
  strikerName: string,
  now = Date.now()
): { nextState: ThumbWarGameState; outcome: 'pinned' | 'whiff' } | null {
  if (state.phase !== 'duel') return null;
  const [p1, p2] = state.rotationOrder;
  if (strikerId !== p1 && strikerId !== p2) return null;

  const strikerPosture = getEffectivePosture(state.thumbs[strikerId], now);
  if (strikerPosture === 'exposed') return null;

  const targetId = strikerId === p1 ? p2 : p1;
  const targetPosture = getEffectivePosture(state.thumbs[targetId], now);

  if (targetPosture === 'dodging') {
    return {
      outcome: 'whiff',
      nextState: {
        ...state,
        thumbs: {
          ...state.thumbs,
          [strikerId]: { posture: 'exposed', postureUntil: now + 950 },
        },
        statusBanner: `${strikerName} whiffed! Exposed for a counter-pin!`,
      },
    };
  }

  return {
    outcome: 'pinned',
    nextState: {
      ...state,
      phase: 'pin-hold',
      pinnerId: strikerId,
      pinnedId: targetId,
      pinStartedAt: now,
      pinEndsAt: now + state.settings.pinHoldMs,
      escapeProgress: 0,
      thumbs: {
        [strikerId]: { posture: 'pinning', postureUntil: 0 },
        [targetId]: { posture: 'pinned', postureUntil: 0 },
      },
      statusBanner: `🔥 ${strikerName} landed a PIN! Count 1... 2... 3...!`,
    },
  };
}

export function applyThumbEscapeTap(
  state: ThumbWarGameState,
  playerId: string,
  pinnedName: string
): ThumbWarGameState | null {
  if (state.phase !== 'pin-hold' || state.pinnedId !== playerId) return null;
  const nextProgress = Math.min(100, state.escapeProgress + 18);

  if (nextProgress >= 100) {
    const [p1, p2] = state.rotationOrder;
    return {
      ...state,
      phase: 'duel',
      pinnerId: null,
      pinnedId: null,
      pinStartedAt: null,
      pinEndsAt: null,
      escapeProgress: 0,
      thumbs: {
        [p1]: { posture: 'ready', postureUntil: 0 },
        [p2]: { posture: 'ready', postureUntil: 0 },
      },
      statusBanner: `💨 ${pinnedName} BROKE FREE! Back in the duel!`,
    };
  }

  return {
    ...state,
    escapeProgress: nextProgress,
  };
}

export function resolvePinWin(
  state: ThumbWarGameState,
  pinnerName: string
): ThumbWarGameState {
  if (state.phase !== 'pin-hold' || !state.pinnerId) return state;
  const [p1] = state.rotationOrder;
  const p1Won = state.pinnerId === p1;
  const nextP1Wins = state.p1Wins + (p1Won ? 1 : 0);
  const nextP2Wins = state.p2Wins + (p1Won ? 0 : 1);
  const needed = state.settings.bestOf === 3 ? 2 : 1;
  const matchOver = nextP1Wins >= needed || nextP2Wins >= needed;

  return {
    ...state,
    phase: matchOver ? 'match-win' : 'round-win',
    p1Wins: nextP1Wins,
    p2Wins: nextP2Wins,
    lastRoundWinner: state.pinnerId,
    matchWinner: matchOver ? state.pinnerId : null,
    statusBanner: `☝️ 1... 2... 3... PINNED! ${pinnerName} takes the round!`,
  };
}
