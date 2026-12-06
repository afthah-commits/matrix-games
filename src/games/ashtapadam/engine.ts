import type { Player } from '../../types/room';
import type {
  AshtapadamGameState,
  AshtapadamPlayerMeta,
  AshtapadamSettings,
  AshtapadamToken,
} from './types';

// Base 25-step counter-clockwise spiral starting at bottom home (4,2) and ending at center (2,2)
const BASE_SPIRAL: Array<[number, number]> = [
  [4, 2],
  [4, 3],
  [4, 4],
  [3, 4],
  [2, 4],
  [1, 4],
  [0, 4],
  [0, 3],
  [0, 2],
  [0, 1],
  [0, 0],
  [1, 0],
  [2, 0],
  [3, 0],
  [4, 0],
  [4, 1],
  [3, 1],
  [3, 2],
  [3, 3],
  [2, 3],
  [1, 3],
  [1, 2],
  [1, 1],
  [2, 1],
  [2, 2],
];

const SLOT_PALETTES: Array<{
  slotIndex: 0 | 1 | 2 | 3;
  colorHex: string;
  bgClass: string;
  label: string;
}> = [
  { slotIndex: 0, colorHex: '#2E6F40', bgClass: 'bg-[#2E6F40]', label: 'Green' },
  { slotIndex: 1, colorHex: '#D95D39', bgClass: 'bg-[#D95D39]', label: 'Orange' },
  { slotIndex: 2, colorHex: '#1D4E89', bgClass: 'bg-[#1D4E89]', label: 'Blue' },
  { slotIndex: 3, colorHex: '#C98316', bgClass: 'bg-[#C98316]', label: 'Gold' },
];

export const SAFE_COORDS = new Set(['4:2', '2:4', '0:2', '2:0', '2:2']);

export function rotateCoord(r: number, c: number, times90: number): [number, number] {
  let cr = r;
  let cc = c;
  for (let i = 0; i < times90; i += 1) {
    const nr = 4 - cc;
    const nc = cr;
    cr = nr;
    cc = nc;
  }
  return [cr, cc];
}

export function getCoordForStep(
  slotIndex: 0 | 1 | 2 | 3,
  step: number
): [number, number] {
  const clamped = Math.max(0, Math.min(24, step));
  const [br, bc] = BASE_SPIRAL[clamped];
  return rotateCoord(br, bc, slotIndex);
}

export function createInitialAshtapadamState(
  players: Player[],
  settings?: Partial<AshtapadamSettings>
): AshtapadamGameState {
  const seated = players.slice(0, 4);
  const tokensPerPlayer = settings?.tokensPerPlayer ?? 2;
  const slotsToUse: Array<0 | 1 | 2 | 3> =
    seated.length === 2 ? [0, 2] : [0, 1, 2, 3];

  const playerMeta: Record<string, AshtapadamPlayerMeta> = {};
  const tokens: Record<string, AshtapadamToken[]> = {};

  seated.forEach((p, idx) => {
    const slot = slotsToUse[idx];
    const pal = SLOT_PALETTES[slot];
    playerMeta[p.id] = {
      playerId: p.id,
      slotIndex: pal.slotIndex,
      colorHex: pal.colorHex,
      bgClass: pal.bgClass,
      label: pal.label,
    };
    tokens[p.id] = Array.from({ length: tokensPerPlayer }, (_, tIdx) => ({
      id: tIdx,
      step: 0,
    }));
  });

  return {
    phase: 'roll',
    settings: { tokensPerPlayer },
    activePlayerIds: seated.map((p) => p.id),
    playerMeta,
    currentTurnIndex: 0,
    cowries: [1, 0, 1, 0],
    lastRollValue: null,
    tokens,
    statusBanner: `${seated[0]?.name || 'Player 1'}'s turn — Toss the 4 Cowrie Shells!`,
    winnerId: null,
  };
}

export function getMovableTokenIds(
  state: AshtapadamGameState,
  playerId: string,
  rollValue: number
): number[] {
  const list = state.tokens[playerId] || [];
  return list
    .filter((t) => t.step < 24 && t.step + rollValue <= 24)
    .map((t) => t.id);
}

export function tossCowries(
  state: AshtapadamGameState,
  playerId: string,
  playerName: string
): AshtapadamGameState | null {
  if (state.phase !== 'roll') return null;
  if (state.activePlayerIds[state.currentTurnIndex] !== playerId) return null;

  const cowries: [number, number, number, number] = [
    Math.random() < 0.5 ? 1 : 0,
    Math.random() < 0.5 ? 1 : 0,
    Math.random() < 0.5 ? 1 : 0,
    Math.random() < 0.5 ? 1 : 0,
  ];
  const upCount = cowries[0] + cowries[1] + cowries[2] + cowries[3];
  const rollValue = upCount === 0 ? 8 : upCount;
  const rollName =
    rollValue === 8 ? 'ASHTA (8)!' : rollValue === 4 ? 'CHALLAS (4)!' : `${rollValue}`;

  const movable = getMovableTokenIds(state, playerId, rollValue);
  if (movable.length === 0) {
    const nextTurn = (state.currentTurnIndex + 1) % state.activePlayerIds.length;
    return {
      ...state,
      phase: 'roll',
      cowries,
      lastRollValue: rollValue,
      currentTurnIndex: nextTurn,
      statusBanner: `${playerName} rolled ${rollName} — no exact moves! Passing turn.`,
    };
  }

  return {
    ...state,
    phase: 'move',
    cowries,
    lastRollValue: rollValue,
    statusBanner: `${playerName} rolled ${rollName} — Tap a glowing token to move!`,
  };
}

export function moveAshtapadamToken(
  state: AshtapadamGameState,
  playerId: string,
  playerName: string,
  tokenId: number
): { nextState: AshtapadamGameState; captured: boolean; reachedGoal: boolean } | null {
  if (state.phase !== 'move' || state.lastRollValue === null) return null;
  if (state.activePlayerIds[state.currentTurnIndex] !== playerId) return null;

  const roll = state.lastRollValue;
  const myTokens = state.tokens[playerId] || [];
  const targetToken = myTokens.find((t) => t.id === tokenId);
  if (!targetToken || targetToken.step + roll > 24) return null;

  const nextStep = targetToken.step + roll;
  const nextTokens: Record<string, AshtapadamToken[]> = {};
  Object.entries(state.tokens).forEach(([pid, list]) => {
    nextTokens[pid] = list.map((t) => ({ ...t }));
  });

  nextTokens[playerId] = nextTokens[playerId].map((t) =>
    t.id === tokenId ? { ...t, step: nextStep } : t
  );

  const mySlot = state.playerMeta[playerId].slotIndex;
  const [landR, landC] = getCoordForStep(mySlot, nextStep);
  const landKey = `${landR}:${landC}`;
  const isSafe = SAFE_COORDS.has(landKey);

  let captured = false;
  if (!isSafe && nextStep < 24) {
    state.activePlayerIds.forEach((otherId) => {
      if (otherId === playerId) return;
      const otherSlot = state.playerMeta[otherId].slotIndex;
      nextTokens[otherId] = nextTokens[otherId].map((ot) => {
        if (ot.step === 0 || ot.step === 24) return ot;
        const [or, oc] = getCoordForStep(otherSlot, ot.step);
        if (`${or}:${oc}` === landKey) {
          captured = true;
          return { ...ot, step: 0 };
        }
        return ot;
      });
    });
  }

  const reachedGoal = nextStep === 24;
  const won = nextTokens[playerId].every((t) => t.step === 24);
  const bonusRoll = roll === 4 || roll === 8 || captured || reachedGoal;
  const nextTurn =
    won || bonusRoll
      ? state.currentTurnIndex
      : (state.currentTurnIndex + 1) % state.activePlayerIds.length;

  let banner = `${playerName} moved!`;
  if (won) banner = `👑 ${playerName} brought all tokens to the Central Palace!`;
  else if (captured) banner = `⚔️ ${playerName} captured an opponent & earned a Bonus Roll!`;
  else if (reachedGoal) banner = `🏰 ${playerName}'s token reached the Palace! Bonus Roll!`;
  else if (bonusRoll) banner = `🐚 Bonus Roll for ${playerName}!`;

  return {
    captured,
    reachedGoal,
    nextState: {
      ...state,
      phase: won ? 'finished' : 'roll',
      tokens: nextTokens,
      currentTurnIndex: nextTurn,
      lastRollValue: null,
      winnerId: won ? playerId : null,
      statusBanner: banner,
    },
  };
}

export function pickAshtapadamBotToken(
  state: AshtapadamGameState,
  botId: string
): number | null {
  if (state.lastRollValue === null) return null;
  const movable = getMovableTokenIds(state, botId, state.lastRollValue);
  if (movable.length === 0) return null;

  // Prefer goal or capture, else furthest token
  let bestId = movable[0];
  let bestScore = -1;

  movable.forEach((tid) => {
    const sim = moveAshtapadamToken(state, botId, 'Bot', tid);
    const token = state.tokens[botId].find((t) => t.id === tid);
    let score = token ? token.step : 0;
    if (sim?.reachedGoal) score += 100;
    if (sim?.captured) score += 80;
    if (score > bestScore) {
      bestScore = score;
      bestId = tid;
    }
  });

  return bestId;
}
