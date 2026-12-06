import type { Player } from '../../types/room';
import type { ThayamGameState, ThayamSettings } from './types';

export const SHORTCUT_LADDERS: Record<number, number> = {
  4: 11,
  15: 21,
  26: 32,
};

export const MUD_TRAPS: Record<number, number> = {
  9: 5,
  19: 13,
  31: 25,
};

export const SAFE_TEMPLES = new Set([6, 12, 18, 24, 30]);

export const THAYAM_VALUES = [1, 2, 3, 4, 6, 12] as const;

export function rollThayamSticks(): {
  sticks: [number, number, number, number];
  value: number;
} {
  const value = THAYAM_VALUES[Math.floor(Math.random() * THAYAM_VALUES.length)];
  const sticks: [number, number, number, number] =
    value === 12
      ? [0, 0, 0, 0]
      : value === 6
        ? [1, 1, 1, 1]
        : value === 1
          ? [1, 0, 0, 0]
          : value === 2
            ? [1, 1, 0, 0]
            : value === 3
              ? [1, 1, 1, 0]
              : [1, 0, 1, 0];

  return { sticks, value };
}

export function createInitialThayamState(
  players: Player[],
  settings?: Partial<ThayamSettings>
): ThayamGameState {
  const seated = players.slice(0, 4);
  const trackLength = settings?.trackLength ?? 24;
  const positions: Record<string, number> = {};
  seated.forEach((p) => {
    positions[p.id] = 0;
  });

  return {
    phase: 'playing',
    settings: { trackLength },
    activePlayerIds: seated.map((p) => p.id),
    currentTurnIndex: 0,
    positions,
    sticks: [1, 0, 1, 0],
    lastRoll: null,
    statusBanner: `${seated[0]?.name}'s turn — Roll the 4 Thayam sticks!`,
    winnerId: null,
  };
}

export function applyThayamRoll(
  state: ThayamGameState,
  playerId: string,
  playerName: string
): ThayamGameState | null {
  if (state.phase !== 'playing') return null;
  if (state.activePlayerIds[state.currentTurnIndex] !== playerId) return null;

  const { sticks, value } = rollThayamSticks();
  const trackLen = state.settings.trackLength;
  const startPos = state.positions[playerId] ?? 0;
  let nextPos = Math.min(trackLen, startPos + value);
  let extraEvent = '';

  if (nextPos < trackLen && SHORTCUT_LADDERS[nextPos]) {
    const dest = SHORTCUT_LADDERS[nextPos];
    if (dest <= trackLen) {
      nextPos = dest;
      extraEvent = ` 🪜 Climbed shortcut to #${dest}!`;
    }
  } else if (nextPos < trackLen && MUD_TRAPS[nextPos]) {
    nextPos = MUD_TRAPS[nextPos];
    extraEvent = ` 🕳️ Slipped in mud trap back to #${nextPos}!`;
  }

  const nextPositions = { ...state.positions, [playerId]: nextPos };

  // Bump opponent back 4 steps on non-temple squares
  if (nextPos > 0 && nextPos < trackLen && !SAFE_TEMPLES.has(nextPos)) {
    state.activePlayerIds.forEach((otherId) => {
      if (otherId !== playerId && nextPositions[otherId] === nextPos) {
        nextPositions[otherId] = Math.max(0, nextPositions[otherId] - 4);
        extraEvent += ' 💥 Bumped rival back 4 steps!';
      }
    });
  }

  const won = nextPos >= trackLen;
  const bonusRoll = value === 1 || value === 6 || value === 12;
  const nextTurn =
    won || bonusRoll
      ? state.currentTurnIndex
      : (state.currentTurnIndex + 1) % state.activePlayerIds.length;

  return {
    ...state,
    phase: won ? 'finished' : 'playing',
    positions: nextPositions,
    sticks,
    lastRoll: value,
    currentTurnIndex: nextTurn,
    winnerId: won ? playerId : null,
    statusBanner: won
      ? `🏆 ${playerName} rolled ${value} and crossed the Finish Temple!`
      : `${playerName} rolled ${value}${bonusRoll ? ' (Bonus Roll!)' : ''}!${extraEvent}`,
  };
}
