import type { Player } from '../../types/room';
import type { WhackGameState, WhackSettings } from './types';

export const WHACK_DURATION_SEC = 45;

export function createInitialWhackState(
  players: Player[],
  settings: WhackSettings,
  now = Date.now()
): WhackGameState {
  const active = players.slice(0, 6);
  const playerOrder = active.map((p) => p.id);
  const scores: Record<string, number> = {};
  playerOrder.forEach((pid) => {
    scores[pid] = 0;
  });

  return {
    phase: 'playing',
    settings,
    playerOrder,
    scores,
    endsAt: now + WHACK_DURATION_SEC * 1000,
    lastAction: 'Whack popping Kokkachis fast — avoid tapping helmets!',
  };
}
