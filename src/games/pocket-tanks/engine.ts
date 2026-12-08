import type { Player } from '../../types/room';
import type {
  PocketTanksGameState,
  TankAmmoType,
  TankState,
  TanksSettings,
} from './types';

export const WORLD_W = 640;
export const WORLD_H = 360;
export const TERRAIN_STEP = 4;
export const GRAVITY = 280;

export const AMMO_META: Record<
  TankAmmoType,
  { label: string; short: string; maxDmg: number; blastR: number; craterR: number }
> = {
  standard: { label: 'Standard Shell', short: 'Shell', maxDmg: 30, blastR: 34, craterR: 25 },
  triple: { label: 'Triple Scatter', short: '3× Split', maxDmg: 18, blastR: 24, craterR: 18 },
  mega: { label: 'Big Crater Bomb', short: 'Crater', maxDmg: 46, blastR: 54, craterR: 44 },
  bouncer: { label: 'Bouncer Shell', short: 'Bounce', maxDmg: 34, blastR: 38, craterR: 28 },
};

export function generateRollingTerrain(): number[] {
  const count = Math.floor(WORLD_W / TERRAIN_STEP) + 1;
  const p1 = Math.random() * Math.PI * 2;
  const p2 = Math.random() * Math.PI * 2;
  const map: number[] = [];
  for (let i = 0; i < count; i++) {
    const x = i * TERRAIN_STEP;
    const h =
      235 -
      Math.sin((x / WORLD_W) * Math.PI * 2.2 + p1) * 44 -
      Math.cos((x / WORLD_W) * Math.PI * 4.5 + p2) * 18;
    map.push(Math.round(Math.max(150, Math.min(315, h))));
  }
  return map;
}

export function getTerrainY(heightMap: number[], x: number): number {
  const clamped = Math.max(0, Math.min(WORLD_W, x));
  const idxF = clamped / TERRAIN_STEP;
  const i0 = Math.floor(idxF);
  const i1 = Math.min(heightMap.length - 1, i0 + 1);
  const t = idxF - i0;
  return (heightMap[i0] ?? 260) * (1 - t) + (heightMap[i1] ?? 260) * t;
}

export function carveTerrainCrater(
  heightMap: number[],
  impactX: number,
  impactY: number,
  craterR: number
): number[] {
  return heightMap.map((yVal, idx) => {
    const x = idx * TERRAIN_STEP;
    const dx = x - impactX;
    if (Math.abs(dx) >= craterR) return yVal;
    const dy = Math.sqrt(craterR * craterR - dx * dx);
    const craterFloorY = Math.min(WORLD_H - 12, impactY + dy);
    return Math.max(yVal, Math.round(craterFloorY));
  });
}

function nextWindValue(mode: TanksSettings['windMode']): number {
  if (mode === 'calm') return 0;
  return Math.round((Math.random() * 2 - 1) * 65);
}

export function createInitialTanksState(
  players: Player[],
  settings: TanksSettings,
  existingRotation?: string[],
  existingScores?: Record<string, number>
): PocketTanksGameState {
  const rotationOrder =
    existingRotation && existingRotation.length >= 2
      ? existingRotation
      : players.map((p) => p.id);

  const matchScores: Record<string, number> = {};
  rotationOrder.forEach((pid) => {
    matchScores[pid] = existingScores?.[pid] ?? 0;
  });

  const heightMap = generateRollingTerrain();
  const [p0, p1] = rotationOrder;
  const x0 = 112;
  const x1 = 528;

  const tanks: Record<string, TankState> = {
    [p0]: {
      id: p0,
      x: x0,
      y: getTerrainY(heightMap, x0),
      hp: 100,
      angleDeg: 45,
      power: 65,
      shotsFired: 0,
      color: '#2E6F40',
      ammoCounts: { standard: 99, triple: 2, mega: 2, bouncer: 2 },
    },
    [p1]: {
      id: p1,
      x: x1,
      y: getTerrainY(heightMap, x1),
      hp: 100,
      angleDeg: 135,
      power: 65,
      shotsFired: 0,
      color: '#C84B31',
      ammoCounts: { standard: 99, triple: 2, mega: 2, bouncer: 2 },
    },
  };

  return {
    phase: 'aim',
    settings,
    rotationOrder,
    matchScores,
    currentTurnIdx: 0,
    heightMap,
    tanks,
    wind: nextWindValue(settings.windMode),
    pendingShot: null,
    winnerId: null,
    lastAction: 'Dial Angle & Power — Fire your first shell!',
  };
}

export interface ProjectileEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  bouncesLeft: number;
  ammo: TankAmmoType;
  alive: boolean;
}

export function spawnShotProjectiles(
  shooter: TankState,
  angleDeg: number,
  power: number,
  ammo: TankAmmoType
): ProjectileEntity[] {
  const baseRad = (angleDeg * Math.PI) / 180;
  const speed = 165 + power * 4.25;
  const muzzleX = shooter.x + Math.cos(baseRad) * 20;
  const muzzleY = shooter.y - 11 - Math.sin(baseRad) * 20;

  if (ammo === 'triple') {
    return [-6, 0, 6].map((offsetDeg) => {
      const r = ((angleDeg + offsetDeg) * Math.PI) / 180;
      return {
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(r) * speed,
        vy: -Math.sin(r) * speed,
        bouncesLeft: 0,
        ammo,
        alive: true,
      };
    });
  }

  return [
    {
      x: muzzleX,
      y: muzzleY,
      vx: Math.cos(baseRad) * speed,
      vy: -Math.sin(baseRad) * speed,
      bouncesLeft: ammo === 'bouncer' ? 2 : 0,
      ammo,
      alive: true,
    },
  ];
}

export function normalizeHeightMap(raw: number[] | undefined): number[] {
  const expectedLen = Math.floor(WORLD_W / TERRAIN_STEP) + 1;
  if (!raw || raw.length === 0) {
    return Array.from({ length: expectedLen }, () => 250);
  }
  return Array.from({ length: expectedLen }, (_, i) => raw[i] ?? 250);
}

export function resolveTankShotOutcome(
  state: PocketTanksGameState,
  finalHeightMap: number[],
  impacts: Array<{ x: number; y: number; ammo: TankAmmoType }>,
  shooterId: string,
  angleDeg: number,
  power: number,
  ammo: TankAmmoType,
  playerNames: Record<string, string>
): PocketTanksGameState {
  const rotationOrder = state.rotationOrder || [];
  const [p0 = '', p1 = ''] = rotationOrder;
  const normMap = normalizeHeightMap(finalHeightMap);
  const nextTanks: Record<string, TankState> = {};
  for (const [id, t] of Object.entries(state.tanks || {})) {
    nextTanks[id] = {
      ...t,
      y: getTerrainY(normMap, t.x),
      ammoCounts: {
        standard: t.ammoCounts?.standard ?? 99,
        triple: t.ammoCounts?.triple ?? 0,
        mega: t.ammoCounts?.mega ?? 0,
        bouncer: t.ammoCounts?.bouncer ?? 0,
      },
    };
  }

  const shooterTank = nextTanks[shooterId];
  if (shooterTank) {
    shooterTank.angleDeg = angleDeg;
    shooterTank.power = power;
    shooterTank.shotsFired += 1;
    if (ammo !== 'standard' && shooterTank.ammoCounts[ammo] > 0) {
      shooterTank.ammoCounts[ammo] -= 1;
    }
  }

  let totalEnemyDmg = 0;
  for (const imp of impacts) {
    const meta = AMMO_META[imp.ammo];
    for (const id of [p0, p1]) {
      const t = nextTanks[id];
      if (!t) continue;
      const d = Math.hypot(t.x - imp.x, t.y - 8 - imp.y);
      if (d <= meta.blastR) {
        const dmg = Math.max(4, Math.round(meta.maxDmg * (1 - d / (meta.blastR * 1.15))));
        t.hp = Math.max(0, t.hp - dmg);
        if (id !== shooterId) totalEnemyDmg += dmg;
      }
    }
  }

  const t0 = nextTanks[p0];
  const t1 = nextTanks[p1];
  const bothOutOfShots =
    (t0?.shotsFired ?? 0) >= state.settings.shotsPerPlayer &&
    (t1?.shotsFired ?? 0) >= state.settings.shotsPerPlayer;

  if ((t0?.hp ?? 0) <= 0 || (t1?.hp ?? 0) <= 0 || bothOutOfShots) {
    let winnerId: string | 'tie' = 'tie';
    if ((t0?.hp ?? 0) !== (t1?.hp ?? 0)) winnerId = (t0?.hp ?? 0) > (t1?.hp ?? 0) ? p0 : p1;
    const nextMatchScores = { ...(state.matchScores || {}) };
    if (winnerId !== 'tie') {
      nextMatchScores[winnerId] = (nextMatchScores[winnerId] ?? 0) + 1;
    }
    const wName = winnerId === 'tie' ? 'സമനില' : (playerNames[winnerId] ?? 'Winner');
    return {
      ...state,
      phase: 'finished',
      heightMap: normMap,
      tanks: nextTanks,
      pendingShot: null,
      winnerId,
      matchScores: nextMatchScores,
      lastAction:
        winnerId === 'tie'
          ? 'ഷെല്ലുകൾ തീർന്നു — സമനില!'
          : `💥 വിജയം! ${wName} ടാങ്ക് യുദ്ധം ജയിച്ചു!`,
    };
  }

  const nextIdx: 0 | 1 = state.currentTurnIdx === 0 ? 1 : 0;
  const shooterName = playerNames[shooterId] ?? 'Tank';
  const nextName = playerNames[nextIdx === 0 ? p0 : p1] ?? 'Opponent';

  return {
    ...state,
    phase: 'aim',
    heightMap: normMap,
    tanks: nextTanks,
    currentTurnIdx: nextIdx,
    wind: nextWindValue(state.settings.windMode),
    pendingShot: null,
    lastAction:
      totalEnemyDmg > 0
        ? `💥 നേരിട്ടുള്ള ഹിറ്റ്! ${shooterName} -${totalEnemyDmg} HP — ഇനി ${nextName}`
        : `${shooterName} മിസ്സായി — ഇനി ${nextName}-ന്റെ ഊഴം`,
  };
}

export function pickTankBotShot(state: PocketTanksGameState): {
  angleDeg: number;
  power: number;
  ammo: TankAmmoType;
} {
  const rotationOrder = state.rotationOrder || [];
  const heightMap = normalizeHeightMap(state.heightMap);
  const shooterId = rotationOrder[state.currentTurnIdx];
  const oppId = rotationOrder[state.currentTurnIdx === 0 ? 1 : 0];
  const shooter = state.tanks?.[shooterId];
  const target = state.tanks?.[oppId];
  if (!shooter || !target) return { angleDeg: 135, power: 65, ammo: 'standard' };

  const isRightSide = shooter.x > target.x;
  const minAng = isRightSide ? 110 : 20;
  const maxAng = isRightSide ? 162 : 72;

  let bestDist = Infinity;
  let bestAng = isRightSide ? 135 : 45;
  let bestPow = 65;

  for (let ang = minAng; ang <= maxAng; ang += 6) {
    for (let pow = 35; pow <= 95; pow += 8) {
      const proj = spawnShotProjectiles(shooter, ang, pow, 'standard')[0];
      let x = proj.x;
      let y = proj.y;
      let vx = proj.vx;
      let vy = proj.vy;
      for (let step = 0; step < 260; step++) {
        const dt = 0.025;
        vx += state.wind * dt;
        vy += GRAVITY * dt;
        x += vx * dt;
        y += vy * dt;
        if (x < 0 || x > WORLD_W || y > WORLD_H) break;
        if (y >= getTerrainY(heightMap, x)) {
          const d = Math.hypot(x - target.x, y - target.y);
          if (d < bestDist) {
            bestDist = d;
            bestAng = ang;
            bestPow = pow;
          }
          break;
        }
      }
    }
  }

  let ammo: TankAmmoType = 'standard';
  if (shooter.ammoCounts.mega > 0 && bestDist < 36) ammo = 'mega';
  else if (shooter.ammoCounts.triple > 0 && Math.random() < 0.4) ammo = 'triple';

  return {
    angleDeg: Math.round(bestAng + (Math.random() * 4 - 2)),
    power: Math.min(100, Math.max(18, Math.round(bestPow + (Math.random() * 4 - 2)))),
    ammo,
  };
}
