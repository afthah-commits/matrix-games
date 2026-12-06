import type { Player } from '../../types/room';
import type { VadamvaliGameState, VadamvaliSettings, VadamvaliTeam } from './types';

export function autoBalanceTeams(players: Player[]): Record<string, VadamvaliTeam> {
  const assignments: Record<string, VadamvaliTeam> = {};
  const humans = players.filter((p) => !p.isBot);
  const bots = players.filter((p) => p.isBot);

  // Solo human vs AI: human is always Banana Team and ALL bots are Laterite rivals
  // so bots never pull the rope for an idle human!
  if (humans.length === 1 && bots.length >= 1) {
    assignments[humans[0].id] = 'banana';
    bots.forEach((b) => {
      assignments[b.id] = 'laterite';
    });
    return assignments;
  }

  players.forEach((p, idx) => {
    assignments[p.id] = idx % 2 === 0 ? 'banana' : 'laterite';
  });
  return assignments;
}

export function createInitialVadamvaliState(
  players: Player[],
  settings?: Partial<VadamvaliSettings>
): VadamvaliGameState {
  const teamAssignments =
    settings?.teamAssignments && Object.keys(settings.teamAssignments).length >= 2
      ? settings.teamAssignments
      : autoBalanceTeams(players);

  const pullCounts: Record<string, number> = {};
  players.forEach((p) => {
    pullCounts[p.id] = 0;
  });

  return {
    phase: 'countdown',
    settings: {
      bestOf: settings?.bestOf ?? 3,
      mode: settings?.mode ?? 'classic',
      teamAssignments,
    },
    roundNumber: 1,
    countdownEndsAt: Date.now() + 2400,
    ropeOffset: 0,
    bananaWins: 0,
    lateriteWins: 0,
    lastRoundWinner: null,
    matchWinner: null,
    pullCounts,
    lastPullTeam: null,
  };
}

export function applyRopePull(
  state: VadamvaliGameState,
  playerId: string,
  powerMultiplier = 1
): VadamvaliGameState {
  if (state.phase !== 'pulling') return state;
  const team = state.settings.teamAssignments[playerId];
  if (!team) return state;

  const teamMembers = Object.values(state.settings.teamAssignments).filter(
    (t) => t === team
  ).length;
  const baseStep = Math.max(2.0, 4.2 / Math.max(1, Math.sqrt(teamMembers)));
  const delta = baseStep * powerMultiplier * (team === 'banana' ? -1 : 1);
  const nextOffset = Math.max(-100, Math.min(100, state.ropeOffset + delta));

  const nextPullCounts = {
    ...(state.pullCounts || {}),
    [playerId]: (state.pullCounts?.[playerId] || 0) + 1,
  };

  if (nextOffset <= -100 || nextOffset >= 100) {
    const winner: VadamvaliTeam = nextOffset <= -100 ? 'banana' : 'laterite';
    const nextBanana = state.bananaWins + (winner === 'banana' ? 1 : 0);
    const nextLaterite = state.lateriteWins + (winner === 'laterite' ? 1 : 0);
    const needed = state.settings.bestOf === 3 ? 2 : 1;
    const matchOver = nextBanana >= needed || nextLaterite >= needed;

    return {
      ...state,
      phase: matchOver ? 'match-win' : 'round-win',
      ropeOffset: nextOffset,
      bananaWins: nextBanana,
      lateriteWins: nextLaterite,
      lastRoundWinner: winner,
      matchWinner: matchOver ? winner : null,
      pullCounts: nextPullCounts,
      lastPullTeam: team,
    };
  }

  return {
    ...state,
    ropeOffset: nextOffset,
    pullCounts: nextPullCounts,
    lastPullTeam: team,
  };
}
