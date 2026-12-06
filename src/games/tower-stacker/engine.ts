import type { Player } from '../../types/room';
import type { TowerStackerGameState, TowerStackerSettings } from './types';

export const TOWER_W = 360;
export const TOWER_H = 440;
export const BLOCK_H = 22;
export const BASE_BLOCK_W = 160;

export const STACK_COLORS = [
  '#2E6F40',
  '#1D4E89',
  '#D97706',
  '#C84B31',
  '#7C3AED',
  '#0D9488',
];

export interface PlacedBlock {
  x: number;
  y: number;
  w: number;
  color: string;
}

export function createInitialTowerStackerState(
  players: Player[],
  settings: TowerStackerSettings
): TowerStackerGameState {
  const active = players.slice(0, 6);
  const playerOrder = active.map((p) => p.id);
  const heights: Record<string, number> = {};
  const finished: Record<string, boolean> = {};
  const scores: Record<string, number> = {};

  for (const pid of playerOrder) {
    heights[pid] = 1;
    finished[pid] = false;
    scores[pid] = 0;
  }

  return {
    phase: 'playing',
    settings,
    playerOrder,
    heights,
    finished,
    scores,
    lastAction: `Tap to drop swinging blocks cleanly — reach ${settings.targetBlocks} blocks first!`,
  };
}
