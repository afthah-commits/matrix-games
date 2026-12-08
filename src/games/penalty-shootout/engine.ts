import type { Player } from '../../types/room';
import type {
  GoalZone,
  PenaltyGameState,
  PenaltyKickRecord,
  PenaltySettings,
} from './types';

export const ZONE_LABELS: Record<GoalZone, string> = {
  0: 'Top Left',
  1: 'Top Center',
  2: 'Top Right',
  3: 'Bottom Left',
  4: 'Bottom Center',
  5: 'Bottom Right',
};

export const REVEAL_MS = 3500;

export function createInitialPenaltyState(
  players: Player[],
  settings: PenaltySettings,
  existingRotation?: string[],
  existingScores?: Record<string, number>
): PenaltyGameState {
  const rotationOrder =
    existingRotation && existingRotation.length >= 2
      ? existingRotation
      : players.map((p) => p.id);

  const matchScores: Record<string, number> = {};
  rotationOrder.forEach((pid) => {
    matchScores[pid] = existingScores?.[pid] ?? 0;
  });

  const p0 = rotationOrder[0];
  const p1 = rotationOrder[1];

  return {
    phase: 'aim',
    settings,
    rotationOrder,
    matchScores,
    kickIndex: 0,
    totalBaseKicksPerSide: settings.format === 'bo5' ? 5 : 3,
    shooterChoice: null,
    keeperChoice: null,
    history: [],
    scoresByPlayer: { [p0]: 0, [p1]: 0 },
    lastKick: null,
    winnerId: null,
    phaseEndsAt: 0,
    lastAction: 'Kick 1: Shooter aims, Keeper predicts!',
  };
}

export function getPenaltyRoles(state: PenaltyGameState): {
  shooterId: string;
  keeperId: string;
} {
  const [p0 = '', p1 = ''] = state.rotationOrder || [];
  const p0Shoots = state.kickIndex % 2 === 0;
  return {
    shooterId: p0Shoots ? p0 : p1,
    keeperId: p0Shoots ? p1 : p0,
  };
}

export function submitPenaltyChoice(
  state: PenaltyGameState,
  playerId: string,
  zone: GoalZone,
  power = 2,
  playerNames: Record<string, string> = {},
  now = Date.now()
): PenaltyGameState | null {
  if (state.phase !== 'aim') return null;
  const { shooterId, keeperId } = getPenaltyRoles(state);

  let nextShooterChoice = state.shooterChoice ?? null;
  let nextKeeperChoice = state.keeperChoice ?? null;

  if (playerId === shooterId && nextShooterChoice == null) {
    nextShooterChoice = { zone, power: Math.min(3, Math.max(1, power)) };
  } else if (playerId === keeperId && nextKeeperChoice == null) {
    nextKeeperChoice = zone;
  } else {
    return null;
  }

  if (nextShooterChoice != null && nextKeeperChoice != null) {
    const scored = nextShooterChoice.zone !== nextKeeperChoice;
    const round = Math.floor(state.kickIndex / 2) + 1;
    const record: PenaltyKickRecord = {
      round,
      shooterId,
      keeperId,
      shooterZone: nextShooterChoice.zone,
      keeperZone: nextKeeperChoice,
      power: nextShooterChoice.power,
      scored,
    };

    const nextScoresByPlayer = { ...(state.scoresByPlayer || {}) };
    if (scored) {
      nextScoresByPlayer[shooterId] = (nextScoresByPlayer[shooterId] ?? 0) + 1;
    }

    const shooterName = playerNames[shooterId] ?? 'Shooter';
    const keeperName = playerNames[keeperId] ?? 'Keeper';

    return {
      ...state,
      phase: 'reveal',
      shooterChoice: nextShooterChoice,
      keeperChoice: nextKeeperChoice,
      history: [...(state.history || []), record],
      scoresByPlayer: nextScoresByPlayer,
      lastKick: record,
      phaseEndsAt: now + REVEAL_MS,
      lastAction: scored
        ? `⚽ GOAL! 🔥 ${shooterName} (${ZONE_LABELS[record.shooterZone]})`
        : `🧤 SAVED! തകർപ്പൻ സേവ് by ${keeperName}!`,
    };
  }

  return {
    ...state,
    shooterChoice: nextShooterChoice,
    keeperChoice: nextKeeperChoice,
  };
}

export function advancePenaltyAfterReveal(
  state: PenaltyGameState,
  playerNames: Record<string, string> = {}
): PenaltyGameState {
  if (state.phase !== 'reveal') return state;

  const rotationOrder = state.rotationOrder || [];
  const [p0 = '', p1 = ''] = rotationOrder;
  const history = state.history || [];
  const completedKicks = history.length;
  const p0Kicks = history.filter((k) => k.shooterId === p0).length;
  const p1Kicks = history.filter((k) => k.shooterId === p1).length;
  const s0 = state.scoresByPlayer?.[p0] ?? 0;
  const s1 = state.scoresByPlayer?.[p1] ?? 0;
  const base = state.totalBaseKicksPerSide;

  let winnerId: string | null = null;

  if (p0Kicks <= base && p1Kicks <= base) {
    const rem0 = base - p0Kicks;
    const rem1 = base - p1Kicks;
    if (s0 > s1 + rem1) winnerId = p0;
    else if (s1 > s0 + rem0) winnerId = p1;
  } else if (p0Kicks === p1Kicks && s0 !== s1) {
    // Sudden death pair completed
    winnerId = s0 > s1 ? p0 : p1;
  }

  if (winnerId) {
    const nextMatchScores = { ...(state.matchScores || {}) };
    nextMatchScores[winnerId] = (nextMatchScores[winnerId] ?? 0) + 1;
    return {
      ...state,
      phase: 'finished',
      winnerId,
      matchScores: nextMatchScores,
      lastAction: `🏆 ${playerNames[winnerId] ?? 'Winner'} ജയിച്ചു (${s0}–${s1})!`,
    };
  }

  const nextKickIndex = completedKicks;
  const nextRound = Math.floor(nextKickIndex / 2) + 1;
  const isSuddenDeath = nextRound > base;

  return {
    ...state,
    phase: 'aim',
    kickIndex: nextKickIndex,
    shooterChoice: null,
    keeperChoice: null,
    phaseEndsAt: 0,
    lastAction: isSuddenDeath
      ? `🔥 സഡൻ ഡെത്ത് കിക്ക് #${nextRound}!`
      : `കിക്ക് #${nextKickIndex + 1} (റൗണ്ട് ${nextRound}/${base})`,
  };
}

export function randomGoalZone(): GoalZone {
  return Math.floor(Math.random() * 6) as GoalZone;
}
