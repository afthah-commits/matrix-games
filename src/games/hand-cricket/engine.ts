import type { Player } from '../../types/room';
import type {
  BallOutcome,
  FingerValue,
  HandCricketGameState,
  HandCricketSettings,
  InningsScore,
} from './types';

export const FINGER_VALUES: FingerValue[] = [1, 2, 3, 4, 5, 6];

export const FINGER_EMOJI: Record<FingerValue, string> = {
  1: '☝️',
  2: '✌️',
  3: '🤟',
  4: '🖖',
  5: '🖐️',
  6: '🤙',
};

export function randomFinger(): FingerValue {
  return FINGER_VALUES[Math.floor(Math.random() * FINGER_VALUES.length)];
}

export function createEmptyInnings(batterId: string, bowlerId: string): InningsScore {
  return {
    batterId,
    bowlerId,
    runs: 0,
    wickets: 0,
    balls: 0,
    log: [],
  };
}

export function createInitialHandCricketState(
  players: Player[],
  settings?: Partial<HandCricketSettings>,
  customRotation?: string[]
): HandCricketGameState {
  const rotationOrder =
    customRotation && customRotation.length >= 2
      ? customRotation
      : players.map((p) => p.id);

  const p1 = rotationOrder[0];

  return {
    phase: 'toss-call',
    settings: {
      wickets: settings?.wickets ?? 1,
      maxBalls: settings?.maxBalls ?? 6,
    },
    rotationOrder,
    tossCallerId: p1,
    tossCall: null,
    tossPicks: {},
    tossWinnerId: null,
    inningsNumber: 1,
    batterId: null,
    bowlerId: null,
    innings1: null,
    innings2: null,
    target: null,
    shotClockEndsAt: null,
    ballPicks: {},
    lastBall: null,
    winnerId: null,
  };
}

export function isInningsComplete(
  innings: InningsScore,
  settings: HandCricketSettings,
  target: number | null
): boolean {
  if (innings.wickets >= settings.wickets) return true;
  if (settings.maxBalls > 0 && innings.balls >= settings.maxBalls) return true;
  if (target !== null && innings.runs >= target) return true;
  return false;
}

export function resolveBallOutcome(
  state: HandCricketGameState,
  batterPick: FingerValue,
  bowlerPick: FingerValue
): HandCricketGameState {
  if (!state.batterId || !state.bowlerId) return state;

  const isOut = batterPick === bowlerPick;
  const runsScored = isOut ? 0 : batterPick;
  const activeInnings =
    state.inningsNumber === 1
      ? state.innings1 ?? createEmptyInnings(state.batterId, state.bowlerId)
      : state.innings2 ?? createEmptyInnings(state.batterId, state.bowlerId);

  const ballOutcome: BallOutcome = {
    ballNumber: activeInnings.balls + 1,
    innings: state.inningsNumber,
    batterId: state.batterId,
    bowlerId: state.bowlerId,
    batterFinger: batterPick,
    bowlerFinger: bowlerPick,
    isOut,
    runsScored,
  };

  const updatedInnings: InningsScore = {
    ...activeInnings,
    runs: activeInnings.runs + runsScored,
    wickets: activeInnings.wickets + (isOut ? 1 : 0),
    balls: activeInnings.balls + 1,
    log: [...(activeInnings.log || []), ballOutcome],
  };

  return {
    ...state,
    phase: 'clash-reveal',
    innings1: state.inningsNumber === 1 ? updatedInnings : state.innings1,
    innings2: state.inningsNumber === 2 ? updatedInnings : state.innings2,
    lastBall: ballOutcome,
  };
}

export function advanceAfterClash(state: HandCricketGameState): HandCricketGameState {
  const currentInnings = state.inningsNumber === 1 ? state.innings1 : state.innings2;
  if (!currentInnings) return state;

  const done = isInningsComplete(currentInnings, state.settings, state.target);

  if (!done) {
    return {
      ...state,
      phase: 'batting',
      ballPicks: {},
      shotClockEndsAt: Date.now() + 10000,
    };
  }

  if (state.inningsNumber === 1) {
    const target = currentInnings.runs + 1;
    return {
      ...state,
      phase: 'innings-break',
      target,
      ballPicks: {},
      shotClockEndsAt: null,
    };
  }

  // Match finished! Determine winner
  const score1 = state.innings1?.runs ?? 0;
  const score2 = state.innings2?.runs ?? 0;
  const p1 = state.innings1?.batterId ?? state.rotationOrder[0];
  const p2 = state.innings2?.batterId ?? state.rotationOrder[1];

  let winnerId: string | 'tie' = 'tie';
  if (score1 > score2) winnerId = p1;
  else if (score2 > score1) winnerId = p2;

  return {
    ...state,
    phase: 'match-summary',
    ballPicks: {},
    shotClockEndsAt: null,
    winnerId,
  };
}

export function rotateQueueForNextMatch(
  rotationOrder: string[],
  winnerId: string | 'tie' | null
): string[] {
  if (rotationOrder.length <= 2) {
    return [...rotationOrder].reverse();
  }

  const [p1, p2, ...spectators] = rotationOrder;
  const staying = winnerId === p2 ? p2 : p1;
  const leaving = staying === p1 ? p2 : p1;
  const [nextChallenger, ...restSpectators] = spectators;

  return [staying, nextChallenger, ...restSpectators, leaving];
}
