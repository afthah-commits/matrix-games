import type { Player } from '../../types/room';
import type {
  BumperGameState,
  BumperInput,
  BumperRacer,
  BumperSettings,
} from './types';

export const ARENA_SIZE = 560;
export const ARENA_CENTER = ARENA_SIZE / 2;
export const MAX_ARENA_R = 236;
export const MIN_ARENA_R = 88;
export const BASE_CAR_R = 19;

const CAR_COLORS = [
  '#FACC15', // Classic Yellow Auto
  '#2E6F40', // Banana Green
  '#C84B31', // Laterite Red
  '#1D4ED8', // Ink Blue
  '#7C3AED', // Plum
  '#0D9488', // Teal
  '#EA580C', // Sunset Orange
  '#DB2777', // Pink
];

function spawnPosition(idx: number, total: number, arenaR: number) {
  const angle = (idx / Math.max(1, total)) * Math.PI * 2;
  const dist = Math.min(arenaR * 0.56, 130);
  return {
    x: ARENA_CENTER + Math.cos(angle) * dist,
    y: ARENA_CENTER + Math.sin(angle) * dist,
    angle: angle + Math.PI,
  };
}

export function createInitialBumperState(
  players: Player[],
  settings: BumperSettings,
  now = Date.now()
): BumperGameState {
  const active = players.slice(0, 8);
  const racers: Record<string, BumperRacer> = {};
  const inputs: Record<string, BumperInput> = {};

  active.forEach((p, idx) => {
    const pos = spawnPosition(idx, active.length, MAX_ARENA_R);
    racers[p.id] = {
      id: p.id,
      name: p.name,
      color: CAR_COLORS[idx % CAR_COLORS.length],
      x: pos.x,
      y: pos.y,
      vx: 0,
      vy: 0,
      angle: pos.angle,
      r: BASE_CAR_R,
      alive: true,
      respawnAt: 0,
      shieldUntil: now + 1500,
      dashCooldownUntil: 0,
      lastDashSeq: 0,
      lastHitBy: null,
      lastHitAt: 0,
      kills: 0,
      score: 0,
      isBot: Boolean(p.isBot),
    };
    inputs[p.id] = { dx: 0, dy: 0, dashSeq: 0 };
  });

  return {
    phase: 'playing',
    settings,
    racers,
    inputs,
    arenaRadius: MAX_ARENA_R,
    endsAt: now + (settings.mode === 'knockouts' ? 180_000 : 120_000),
    lastAction:
      settings.mode === 'royale'
        ? 'Shrinking Monsoon Courtyard — Bump rivals into the water!'
        : '3-Minute Knockout Clash — Most ring-outs wins!',
  };
}

export interface BumperStepEvents {
  collisions: Array<{ x: number; y: number; color: string; intensity: number }>;
  splashes: Array<{ x: number; y: number; color: string; victimName: string; killerName: string | null }>;
}

export function stepBumperPhysics(
  racersMap: Record<string, BumperRacer>,
  inputs: Record<string, BumperInput>,
  arenaRadius: number,
  mode: BumperSettings['mode'],
  dt: number,
  now: number
): { racers: Record<string, BumperRacer>; events: BumperStepEvents; nextArenaRadius: number } {
  const racers: Record<string, BumperRacer> = {};
  for (const [id, r] of Object.entries(racersMap || {})) {
    racers[id] = { ...r };
  }

  const events: BumperStepEvents = { collisions: [], splashes: [] };
  const list = Object.values(racers);
  const nextArenaRadius =
    mode === 'royale'
      ? Math.max(MIN_ARENA_R, arenaRadius - 2.1 * dt)
      : arenaRadius;

  // 1. Apply player / bot steering & boost
  for (const car of list) {
    if (!car.alive) {
      if (mode === 'knockouts' && car.respawnAt > 0 && now >= car.respawnAt) {
        const ang = Math.random() * Math.PI * 2;
        const dist = nextArenaRadius * 0.35;
        car.x = ARENA_CENTER + Math.cos(ang) * dist;
        car.y = ARENA_CENTER + Math.sin(ang) * dist;
        car.vx = 0;
        car.vy = 0;
        car.alive = true;
        car.respawnAt = 0;
        car.shieldUntil = now + 1500;
        car.lastHitBy = null;
      }
      continue;
    }

    let ix = 0;
    let iy = 0;
    let wantsDash = false;

    if (car.isBot) {
      const toCenterX = ARENA_CENTER - car.x;
      const toCenterY = ARENA_CENTER - car.y;
      const distCenter = Math.hypot(toCenterX, toCenterY);

      if (distCenter > nextArenaRadius * 0.68) {
        ix = toCenterX / Math.max(1, distCenter);
        iy = toCenterY / Math.max(1, distCenter);
      } else {
        let nearest: BumperRacer | null = null;
        let bestDist = Infinity;
        for (const other of list) {
          if (other.id === car.id || !other.alive) continue;
          const d = Math.hypot(other.x - car.x, other.y - car.y);
          if (d < bestDist) {
            bestDist = d;
            nearest = other;
          }
        }
        if (nearest) {
          ix = (nearest.x - car.x) / Math.max(1, bestDist);
          iy = (nearest.y - car.y) / Math.max(1, bestDist);
          if (bestDist < 130 && now >= car.dashCooldownUntil && Math.random() < 0.08) {
            wantsDash = true;
          }
        }
      }
    } else {
      const inp = inputs[car.id];
      if (inp) {
        const mag = Math.hypot(inp.dx, inp.dy);
        if (mag > 0.08) {
          const clamp = Math.min(1, mag);
          ix = (inp.dx / mag) * clamp;
          iy = (inp.dy / mag) * clamp;
        }
        if (inp.dashSeq > car.lastDashSeq) {
          car.lastDashSeq = inp.dashSeq;
          if (now >= car.dashCooldownUntil) wantsDash = true;
        }
      }
    }

    const accel = 620;
    car.vx += ix * accel * dt;
    car.vy += iy * accel * dt;

    if (wantsDash) {
      const dashAng = Math.hypot(ix, iy) > 0.1 ? Math.atan2(iy, ix) : car.angle;
      car.vx += Math.cos(dashAng) * 340;
      car.vy += Math.sin(dashAng) * 340;
      car.dashCooldownUntil = now + 2600;
    }

    // Damping
    const drag = Math.pow(0.08, dt);
    car.vx *= drag;
    car.vy *= drag;

    const speed = Math.hypot(car.vx, car.vy);
    if (speed > 18) {
      car.angle = Math.atan2(car.vy, car.vx);
    }

    car.x += car.vx * dt;
    car.y += car.vy * dt;
  }

  // 2. Pairwise elastic knockback collisions
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (!a.alive) continue;
    for (let j = i + 1; j < list.length; j++) {
      const b = list[j];
      if (!b.alive) continue;

      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = a.r + b.r;
      if (dist > 0 && dist < minDist) {
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = minDist - dist;

        a.x -= nx * (overlap * 0.5);
        a.y -= ny * (overlap * 0.5);
        b.x += nx * (overlap * 0.5);
        b.y += ny * (overlap * 0.5);

        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const velAlongNormal = rvx * nx + rvy * ny;
        if (velAlongNormal < 0) {
          const massA = 1 + a.kills * 0.16;
          const massB = 1 + b.kills * 0.16;
          const restitution = 1.38;
          const impulse =
            (-(1 + restitution) * velAlongNormal) / (1 / massA + 1 / massB);

          a.vx -= (impulse / massA) * nx;
          a.vy -= (impulse / massA) * ny;
          b.vx += (impulse / massB) * nx;
          b.vy += (impulse / massB) * ny;

          a.lastHitBy = b.id;
          a.lastHitAt = now;
          b.lastHitBy = a.id;
          b.lastHitAt = now;

          events.collisions.push({
            x: (a.x + b.x) / 2,
            y: (a.y + b.y) / 2,
            color: '#FACC15',
            intensity: Math.min(10, Math.abs(velAlongNormal) / 35),
          });
        }
      }
    }
  }

  // 3. Check ring-outs
  for (const car of list) {
    if (!car.alive) continue;
    const distFromCenter = Math.hypot(car.x - ARENA_CENTER, car.y - ARENA_CENTER);
    if (distFromCenter > nextArenaRadius + car.r * 0.2) {
      if (now < car.shieldUntil) {
        // Spawn shield bounces gently inward
        const ang = Math.atan2(ARENA_CENTER - car.y, ARENA_CENTER - car.x);
        car.x = ARENA_CENTER - Math.cos(ang) * (nextArenaRadius - car.r);
        car.y = ARENA_CENTER - Math.sin(ang) * (nextArenaRadius - car.r);
        car.vx = Math.cos(ang) * 160;
        car.vy = Math.sin(ang) * 160;
        continue;
      }

      car.alive = false;
      car.respawnAt = mode === 'knockouts' ? now + 2200 : 0;

      let killerName: string | null = null;
      if (car.lastHitBy && now - car.lastHitAt <= 4000 && racers[car.lastHitBy]) {
        const killer = racers[car.lastHitBy];
        killer.kills += 1;
        killer.score += 30;
        killer.r = Math.min(31, BASE_CAR_R + killer.kills * 2);
        killerName = killer.name;
      }

      events.splashes.push({
        x: car.x,
        y: car.y,
        color: car.color,
        victimName: car.name,
        killerName,
      });
    }
  }

  return { racers, events, nextArenaRadius };
}
