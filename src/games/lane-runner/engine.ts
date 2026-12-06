import type { Player } from '../../types/room';
import type { LaneRunnerGameState, LaneRunnerSettings } from './types';

export const TRACK_W = 420;
export const TRACK_H = 440;
export const LANE_CENTERS = [TRACK_W * 0.22, TRACK_W * 0.5, TRACK_W * 0.78];

export function createInitialLaneRunnerState(
  players: Player[],
  settings: LaneRunnerSettings,
  now = Date.now()
): LaneRunnerGameState {
  const active = players.slice(0, 6);
  const playerOrder = active.map((p) => p.id);
  const scores: Record<string, number> = {};
  playerOrder.forEach((pid) => {
    scores[pid] = 0;
  });

  return {
    phase: 'playing',
    settings,
    seed: Math.floor(10000 + Math.random() * 89999),
    playerOrder,
    scores,
    endsAt: now + settings.durationSec * 1000,
    lastAction: 'Swipe or tap lanes to dodge barricades and grab coins!',
  };
}
