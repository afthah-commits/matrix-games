import type { Player } from '../../types/room';
import type { FruitSliceGameState, FruitSliceSettings } from './types';

export const SLICE_W = 540;
export const SLICE_H = 380;

export type FruitKind = 'mango' | 'jackfruit' | 'coconut' | 'banana' | 'watermelon' | 'bomb';

export interface FruitSpec {
  kind: FruitKind;
  emoji: string;
  color: string;
  points: number;
  radius: number;
}

export const FRUIT_CATALOG: FruitSpec[] = [
  { kind: 'mango', emoji: '🥭', color: '#F59E0B', points: 12, radius: 24 },
  { kind: 'banana', emoji: '🍌', color: '#FACC15', points: 10, radius: 22 },
  { kind: 'coconut', emoji: '🥥', color: '#78350F', points: 14, radius: 23 },
  { kind: 'watermelon', emoji: '🍉', color: '#EF4444', points: 12, radius: 25 },
  { kind: 'jackfruit', emoji: '🍈', color: '#84CC16', points: 16, radius: 26 },
  { kind: 'bomb', emoji: '💣', color: '#1E2433', points: -20, radius: 22 },
];

export function createInitialFruitSliceState(
  players: Player[],
  settings: FruitSliceSettings,
  now = Date.now()
): FruitSliceGameState {
  const active = players.slice(0, 4);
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
    lastAction: 'Swipe across flying Kerala fruits — dodge the ink bombs!',
  };
}
