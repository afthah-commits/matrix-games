import type { Player } from '../../types/room';
import type {
  ArcherFighter,
  ArcherGameState,
  ArcherSettings,
} from './types';

export const ARCHER_W = 640;
export const ARCHER_H = 340;
export const ARCHER_GRAVITY = 310;

function randomElevation(): number {
  return 225 + Math.round((Math.random() - 0.5) * 70);
}

function nextWind(enabled: boolean): number {
  if (!enabled) return 0;
  return Math.round((Math.random() * 2 - 1) * 55);
}

export function createInitialArcherState(
  players: Player[],
  settings: ArcherSettings,
  existingRotation?: string[],
  existingScores?: Record<string, number>
): ArcherGameState {
  const rotationOrder =
    existingRotation && existingRotation.length >= 2
      ? existingRotation
      : players.map((p) => p.id);

  const matchScores: Record<string, number> = {};
  rotationOrder.forEach((pid) => {
    matchScores[pid] = existingScores?.[pid] ?? 0;
  });

  const [p0, p1] = rotationOrder;
  const fighters: Record<string, ArcherFighter> = {
    [p0]: {
      id: p0,
      x: 92,
      y: randomElevation(),
      hp: settings.startingHp,
      maxHp: settings.startingHp,
      shieldHp: 30,
      color: '#2E6F40',
    },
    [p1]: {
      id: p1,
      x: ARCHER_W - 92,
      y: randomElevation(),
      hp: settings.startingHp,
      maxHp: settings.startingHp,
      shieldHp: 30,
      color: '#C84B31',
    },
  };

  return {
    phase: 'aim',
    settings,
    rotationOrder,
    matchScores,
    currentTurnIdx: 0,
    fighters,
    wind: nextWind(settings.windEnabled),
    pendingShot: null,
    winnerId: null,
    lastAction: 'Pull back your bow on canvas or dial sliders to loose an arrow!',
  };
}

export function spawnArrowVelocity(angleDeg: number, power: number) {
  const rad = (angleDeg * Math.PI) / 180;
  const speed = 220 + power * 4.4;
  return {
    vx: Math.cos(rad) * speed,
    vy: -Math.sin(rad) * speed,
  };
}

export function resolveArcherImpact(
  state: ArcherGameState,
  shooterId: string,
  hitType: 'head' | 'body' | 'shield' | 'miss',
  playerNames: Record<string, string>
): ArcherGameState {
  const rotationOrder = state.rotationOrder || [];
  const [p0 = '', p1 = ''] = rotationOrder;
  const oppId = shooterId === p0 ? p1 : p0;
  const nextFighters: Record<string, ArcherFighter> = {
    ...(state.fighters?.[p0] ? { [p0]: { ...state.fighters[p0] } } : {}),
    ...(state.fighters?.[p1] ? { [p1]: { ...state.fighters[p1] } } : {}),
  };
  const target = nextFighters[oppId];

  let dmg = 0;
  if (hitType === 'head') dmg = 42;
  else if (hitType === 'body') dmg = 26;
  else if (hitType === 'shield') {
    const absorbed = Math.min(target?.shieldHp ?? 0, 18);
    if (target) target.shieldHp -= absorbed;
    dmg = 12;
  }

  if (target) target.hp = Math.max(0, (target.hp ?? 0) - dmg);
  const shooterName = playerNames[shooterId] ?? 'Archer';

  if (target && target.hp <= 0) {
    const nextMatchScores = { ...(state.matchScores || {}) };
    nextMatchScores[shooterId] = (nextMatchScores[shooterId] ?? 0) + 1;
    return {
      ...state,
      phase: 'finished',
      fighters: nextFighters,
      pendingShot: null,
      winnerId: shooterId,
      matchScores: nextMatchScores,
      lastAction: `🏹 Bullseye! ${shooterName} ജയിച്ചു!`,
    };
  }

  const nextIdx: 0 | 1 = state.currentTurnIdx === 0 ? 1 : 0;
  const nextName = playerNames[nextIdx === 0 ? p0 : p1] ?? 'Opponent';
  const hitLabel =
    hitType === 'head'
      ? `🎯 ഹെഡ്‌ഷോട്ട് (-${dmg} HP)!`
      : hitType === 'body'
        ? `🏹 നേരിട്ടുള്ള ഏറ് (-${dmg} HP)!`
        : hitType === 'shield'
          ? `🛡️ ഷീൽഡിൽ തട്ടി (-${dmg} HP)!`
          : `${shooterName} മിസ്സായി!`;

  return {
    ...state,
    phase: 'aim',
    fighters: nextFighters,
    currentTurnIdx: nextIdx,
    wind: nextWind(state.settings.windEnabled),
    pendingShot: null,
    lastAction: `${hitLabel} ഇനി ${nextName}-ന്റെ ഊഴം!`,
  };
}

export function pickArcherBotShot(state: ArcherGameState): {
  angleDeg: number;
  power: number;
} {
  const rotationOrder = state.rotationOrder || [];
  const shooterId = rotationOrder[state.currentTurnIdx];
  const oppId = rotationOrder[state.currentTurnIdx === 0 ? 1 : 0];
  const s = state.fighters?.[shooterId];
  const t = state.fighters?.[oppId];
  if (!s || !t) return { angleDeg: 140, power: 70 };

  const facingLeft = s.x > t.x;
  const minAng = facingLeft ? 115 : 18;
  const maxAng = facingLeft ? 162 : 65;

  let bestDist = Infinity;
  let bestAng = facingLeft ? 140 : 40;
  let bestPow = 70;

  for (let ang = minAng; ang <= maxAng; ang += 5) {
    for (let pow = 40; pow <= 96; pow += 7) {
      const { vx: ivx, vy: ivy } = spawnArrowVelocity(ang, pow);
      let x = s.x + (facingLeft ? -14 : 14);
      let y = s.y - 32;
      let vx = ivx;
      let vy = ivy;
      for (let step = 0; step < 200; step++) {
        const dt = 0.02;
        vx += state.wind * dt;
        vy += ARCHER_GRAVITY * dt;
        x += vx * dt;
        y += vy * dt;
        const d = Math.hypot(x - t.x, y - (t.y - 30));
        if (d < bestDist) {
          bestDist = d;
          bestAng = ang;
          bestPow = pow;
        }
        if (y > ARCHER_H || x < 0 || x > ARCHER_W) break;
      }
    }
  }

  return {
    angleDeg: Math.round(bestAng + (Math.random() * 6 - 3)),
    power: Math.min(100, Math.max(20, Math.round(bestPow + (Math.random() * 6 - 3)))),
  };
}
