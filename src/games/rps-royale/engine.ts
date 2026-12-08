import type { Player } from '../../types/room';
import type {
  RpsGameState,
  RpsRoundOutcome,
  RpsSettings,
  RpsSign,
} from './types';

export const ROUND_PICK_MS = 8000;
export const ROUND_REVEAL_MS = 3500;
export const ALL_SIGNS: RpsSign[] = ['rock', 'paper', 'scissors'];

export function randomRpsSign(): RpsSign {
  return ALL_SIGNS[Math.floor(Math.random() * ALL_SIGNS.length)];
}

export function createInitialRpsState(
  players: Player[],
  settings: RpsSettings,
  now = Date.now()
): RpsGameState {
  const active = players.slice(0, 8);
  const playerOrder = active.map((p) => p.id);
  const lives: Record<string, number> = {};
  const scores: Record<string, number> = {};
  const choices: Record<string, RpsSign | null> = {};

  for (const pid of playerOrder) {
    lives[pid] = 3;
    scores[pid] = 0;
    choices[pid] = null;
  }

  return {
    phase: 'picking',
    settings,
    roundNumber: 1,
    maxRounds: settings.format === 'points' ? 5 : 25,
    playerOrder,
    lives,
    scores,
    choices,
    phaseEndsAt: now + ROUND_PICK_MS,
    outcome: null,
  };
}

export function getAlivePlayerIds(state: RpsGameState): string[] {
  const order = state.playerOrder ?? [];
  if (state.settings.format === 'points') return order;
  return order.filter((pid) => (state.lives?.[pid] ?? 0) > 0);
}

export function submitRpsChoice(
  state: RpsGameState,
  playerId: string,
  sign: RpsSign,
  now = Date.now(),
  playerNames: Record<string, string> = {}
): RpsGameState | null {
  if (state.phase !== 'picking') return null;
  const alive = getAlivePlayerIds(state);
  if (!alive.includes(playerId)) return null;

  const nextChoices = { ...(state.choices || {}), [playerId]: sign };
  const updated: RpsGameState = {
    ...state,
    choices: nextChoices,
  };

  const allPicked = alive.every((pid) => Boolean(nextChoices[pid]));
  if (allPicked) {
    return resolveRpsRound(updated, playerNames, now);
  }
  return updated;
}

function getWinningSign(a: RpsSign, b: RpsSign): RpsSign {
  if (a === 'rock' && b === 'scissors') return 'rock';
  if (a === 'scissors' && b === 'rock') return 'rock';
  if (a === 'scissors' && b === 'paper') return 'scissors';
  if (a === 'paper' && b === 'scissors') return 'scissors';
  return 'paper';
}

export function resolveRpsRound(
  state: RpsGameState,
  playerNames: Record<string, string> = {},
  now = Date.now()
): RpsGameState {
  if (state.phase !== 'picking') return state;

  const alive = getAlivePlayerIds(state);
  const filledChoices: Record<string, RpsSign | null> = { ...(state.choices || {}) };
  for (const pid of alive) {
    if (!filledChoices[pid]) {
      filledChoices[pid] = randomRpsSign();
    }
  }

  const distinct = Array.from(
    new Set(alive.map((pid) => filledChoices[pid]).filter((s): s is RpsSign => Boolean(s)))
  );

  const nextLives = { ...(state.lives || {}) };
  const nextScores = { ...(state.scores || {}) };
  let outcome: RpsRoundOutcome;

  if (distinct.length !== 2) {
    const label =
      distinct.length === 1
        ? `Everyone threw ${distinct[0]}!`
        : 'All 3 signs thrown — Chaotic Draw!';
    if (state.settings.format === 'lives') {
      for (const pid of alive) {
        nextScores[pid] = (nextScores[pid] ?? 0) + 5;
      }
    }
    outcome = {
      headline: 'Chaotic Draw!',
      subline: `${label} No hearts lost.`,
      winningSign: null,
      losingSign: null,
      winners: [],
      losers: [],
      isChaoticDraw: true,
    };
  } else {
    const winningSign = getWinningSign(distinct[0], distinct[1]);
    const losingSign = distinct[0] === winningSign ? distinct[1] : distinct[0];
    const winners = alive.filter((pid) => filledChoices[pid] === winningSign);
    const losers = alive.filter((pid) => filledChoices[pid] === losingSign);

    if (state.settings.format === 'lives') {
      for (const pid of losers) {
        nextLives[pid] = Math.max(0, (nextLives[pid] ?? 3) - 1);
      }
      for (const pid of winners) {
        nextScores[pid] = (nextScores[pid] ?? 0) + 20;
      }
    } else {
      for (const pid of winners) {
        nextScores[pid] = (nextScores[pid] ?? 0) + 10;
      }
    }

    const winnerNames = winners.map((id) => playerNames[id] ?? 'Player').join(', ');
    outcome = {
      headline: `${winningSign.toUpperCase()} crushes ${losingSign.toUpperCase()}!`,
      subline:
        state.settings.format === 'lives'
          ? `${winners.length} safe (${winnerNames}); ${losers.length} lost a heart.`
          : `${winnerNames} scored +10 pts!`,
      winningSign,
      losingSign,
      winners,
      losers,
      isChaoticDraw: false,
    };
  }

  return {
    ...state,
    phase: 'reveal',
    lives: nextLives,
    scores: nextScores,
    choices: filledChoices,
    phaseEndsAt: now + ROUND_REVEAL_MS,
    outcome,
  };
}

export function advanceFromRpsReveal(
  state: RpsGameState,
  now = Date.now()
): RpsGameState {
  if (state.phase !== 'reveal') return state;

  if (state.settings.format === 'lives') {
    const alive = (state.playerOrder ?? []).filter((pid) => (state.lives?.[pid] ?? 0) > 0);
    if (alive.length <= 1) {
      const bonusScores = { ...(state.scores || {}) };
      for (const pid of alive) {
        bonusScores[pid] = (bonusScores[pid] ?? 0) + 50;
      }
      return {
        ...state,
        phase: 'podium',
        scores: bonusScores,
      };
    }
  } else if (state.roundNumber >= state.maxRounds) {
    return {
      ...state,
      phase: 'podium',
    };
  }

  const resetChoices: Record<string, RpsSign | null> = {};
  for (const pid of state.playerOrder ?? []) {
    resetChoices[pid] = null;
  }

  return {
    ...state,
    phase: 'picking',
    roundNumber: state.roundNumber + 1,
    choices: resetChoices,
    phaseEndsAt: now + ROUND_PICK_MS,
    outcome: null,
  };
}
