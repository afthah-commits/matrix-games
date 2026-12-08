import type { Player } from '../../types/room';
import type {
  BlobCell,
  BlobInput,
  EraserVirus,
  FoodPellet,
  InkBlobGameState,
  InkBlobSettings,
} from './types';

export const IO_WORLD_W = 1400;
export const IO_WORLD_H = 1400;
export const VIEW_W = 560;
export const VIEW_H = 420;
export const FOOD_TARGET_COUNT = 65;

const BLOB_COLORS = [
  '#1E3A5F',
  '#2E6F40',
  '#C84B31',
  '#D99B26',
  '#7C3AED',
  '#0D9488',
  '#DB2777',
  '#2563EB',
];

const FOOD_COLORS = ['#EF4444', '#22C55E', '#3B82F6', '#F59E0B', '#A855F7', '#06B6D4'];

export function massToRadius(mass: number): number {
  return Math.max(12, Math.sqrt(mass) * 4.35);
}

function makeFood(id: number): FoodPellet {
  return {
    id,
    x: 40 + Math.random() * (IO_WORLD_W - 80),
    y: 40 + Math.random() * (IO_WORLD_H - 80),
    color: FOOD_COLORS[id % FOOD_COLORS.length],
  };
}

function makeViruses(): EraserVirus[] {
  const coords: Array<[number, number]> = [
    [320, 320],
    [1080, 320],
    [700, 700],
    [320, 1080],
    [1080, 1080],
    [700, 260],
  ];
  return coords.map(([x, y], id) => ({ id, x, y, r: 24 }));
}

export function createInitialInkBlobState(
  players: Player[],
  settings: InkBlobSettings,
  now = Date.now()
): InkBlobGameState {
  const active = players.slice(0, 8);
  const playerOrder = active.map((p) => p.id);
  const cells: BlobCell[] = [];
  const inputs: Record<string, BlobInput> = {};
  const lastSplitSeq: Record<string, number> = {};
  const respawnAt: Record<string, number> = {};
  const bonusPoints: Record<string, number> = {};
  const scores: Record<string, number> = {};

  active.forEach((p, idx) => {
    const angle = (idx / Math.max(1, active.length)) * Math.PI * 2;
    const x = IO_WORLD_W / 2 + Math.cos(angle) * 340;
    const y = IO_WORLD_H / 2 + Math.sin(angle) * 340;
    cells.push({
      id: `${p.id}-0`,
      ownerId: p.id,
      name: p.name,
      color: BLOB_COLORS[idx % BLOB_COLORS.length],
      x,
      y,
      vx: 0,
      vy: 0,
      mass: 24,
      mergeAt: 0,
      isBot: Boolean(p.isBot),
    });
    inputs[p.id] = { dx: 0, dy: 0, splitSeq: 0 };
    lastSplitSeq[p.id] = 0;
    respawnAt[p.id] = 0;
    bonusPoints[p.id] = 0;
    scores[p.id] = 24;
  });

  const foods: FoodPellet[] = [];
  for (let i = 0; i < FOOD_TARGET_COUNT; i++) {
    foods.push(makeFood(i));
  }

  return {
    phase: 'playing',
    settings,
    playerOrder,
    cells,
    foods,
    viruses: makeViruses(),
    inputs,
    lastSplitSeq,
    respawnAt,
    bonusPoints,
    scores,
    endsAt: now + settings.durationSec * 1000,
    lastAction: 'Eat pellets, dodge spiky ink-erasers, and split to swallow rivals!',
  };
}

export interface InkStepEvents {
  eatenEvents: Array<{ eaterId: string; eaterName: string; victimName: string; x: number; y: number }>;
  virusBursts: Array<{ x: number; y: number }>;
}

let nextCellCounter = 1;
let nextFoodId = 1000;

export function stepInkBlobPhysics(
  state: InkBlobGameState,
  mergedInputs: Record<string, BlobInput>,
  playerNames: Record<string, string>,
  playerMeta: Record<string, { color: string; isBot: boolean }>,
  dt: number,
  now: number
): { nextState: InkBlobGameState; events: InkStepEvents } {
  const cells = (state.cells || []).map((c) => ({ ...c }));
  const foods = [...(state.foods || [])];
  const lastSplitSeq = { ...(state.lastSplitSeq || {}) };
  const respawnAt = { ...(state.respawnAt || {}) };
  const bonusPoints = { ...(state.bonusPoints || {}) };
  const events: InkStepEvents = { eatenEvents: [], virusBursts: [] };

  // Respawn dead players after brief delay
  for (const pid of state.playerOrder || []) {
    const owned = cells.filter((c) => c.ownerId === pid);
    if (owned.length === 0) {
      if ((respawnAt[pid] ?? 0) === 0) {
        respawnAt[pid] = now + 1800;
      } else if (now >= respawnAt[pid]) {
        respawnAt[pid] = 0;
        const meta = playerMeta[pid] || { color: '#1E3A5F', isBot: false };
        cells.push({
          id: `${pid}-r${nextCellCounter++}`,
          ownerId: pid,
          name: playerNames[pid] ?? 'Player',
          color: meta.color,
          x: 120 + Math.random() * (IO_WORLD_W - 240),
          y: 120 + Math.random() * (IO_WORLD_H - 240),
          vx: 0,
          vy: 0,
          mass: 24,
          mergeAt: 0,
          isBot: meta.isBot,
        });
      }
    }
  }

  // Handle Split Requests
  for (const pid of state.playerOrder) {
    const inp = mergedInputs[pid];
    if (!inp) continue;
    if (inp.splitSeq > (lastSplitSeq[pid] ?? 0)) {
      lastSplitSeq[pid] = inp.splitSeq;
      const owned = cells.filter((c) => c.ownerId === pid);
      if (owned.length > 0 && owned.length < 4) {
        const dirLen = Math.hypot(inp.dx, inp.dy);
        const dirX = dirLen > 0.05 ? inp.dx / dirLen : 1;
        const dirY = dirLen > 0.05 ? inp.dy / dirLen : 0;

        for (const c of owned) {
          if (c.mass >= 36 && cells.filter((x) => x.ownerId === pid).length < 4) {
            const half = c.mass / 2;
            c.mass = half;
            c.mergeAt = now + 9000;
            const r = massToRadius(half);
            cells.push({
              ...c,
              id: `${pid}-s${nextCellCounter++}`,
              x: c.x + dirX * (r * 1.4),
              y: c.y + dirY * (r * 1.4),
              vx: dirX * 360,
              vy: dirY * 360,
              mass: half,
              mergeAt: now + 9000,
            });
          }
        }
      }
    }
  }

  // Move each cell
  for (const c of cells) {
    let dx = 0;
    let dy = 0;

    if (c.isBot) {
      // Bot looks for threats or food/prey
      let fleeX = 0;
      let fleeY = 0;
      let chaseTarget: { x: number; y: number } | null = null;
      let bestChaseDist = Infinity;

      const myR = massToRadius(c.mass);
      for (const other of cells) {
        if (other.ownerId === c.ownerId) continue;
        const otherR = massToRadius(other.mass);
        const d = Math.hypot(other.x - c.x, other.y - c.y);
        if (otherR > myR * 1.16 && d < 220) {
          fleeX += (c.x - other.x) / Math.max(1, d);
          fleeY += (c.y - other.y) / Math.max(1, d);
        } else if (myR > otherR * 1.18 && d < 280 && d < bestChaseDist) {
          bestChaseDist = d;
          chaseTarget = other;
        }
      }

      if (Math.hypot(fleeX, fleeY) > 0.1) {
        dx = fleeX;
        dy = fleeY;
      } else if (chaseTarget) {
        dx = chaseTarget.x - c.x;
        dy = chaseTarget.y - c.y;
      } else {
        let bestFood: FoodPellet | null = null;
        let minFd = Infinity;
        for (const f of foods) {
          const d = Math.hypot(f.x - c.x, f.y - c.y);
          if (d < minFd) {
            minFd = d;
            bestFood = f;
          }
        }
        if (bestFood) {
          dx = bestFood.x - c.x;
          dy = bestFood.y - c.y;
        }
      }
    } else {
      const inp = mergedInputs[c.ownerId];
      if (inp) {
        dx = inp.dx;
        dy = inp.dy;
      }
    }

    const len = Math.hypot(dx, dy);
    const baseSpeed = Math.max(78, 175 - Math.sqrt(c.mass) * 6.5);
    if (len > 0.05) {
      const scale = c.isBot ? 1 : Math.min(1, len);
      c.x += (dx / len) * baseSpeed * scale * dt;
      c.y += (dy / len) * baseSpeed * scale * dt;
    }

    c.x += c.vx * dt;
    c.y += c.vy * dt;
    const damp = Math.pow(0.06, dt);
    c.vx *= damp;
    c.vy *= damp;

    const r = massToRadius(c.mass);
    c.x = Math.max(r, Math.min(IO_WORLD_W - r, c.x));
    c.y = Math.max(r, Math.min(IO_WORLD_H - r, c.y));
  }

  // Eat food pellets
  for (let fi = foods.length - 1; fi >= 0; fi--) {
    const f = foods[fi];
    for (const c of cells) {
      const r = massToRadius(c.mass);
      if (Math.hypot(f.x - c.x, f.y - c.y) < r + 5) {
        c.mass += 2.5;
        foods.splice(fi, 1);
        foods.push(makeFood(nextFoodId++));
        break;
      }
    }
  }

  // Virus pop check
  for (const v of state.viruses) {
    for (const c of [...cells]) {
      if (c.mass < 52) continue;
      const r = massToRadius(c.mass);
      if (Math.hypot(v.x - c.x, v.y - c.y) < r + v.r * 0.4) {
        const ownedCount = cells.filter((x) => x.ownerId === c.ownerId).length;
        if (ownedCount < 4) {
          c.mass = c.mass * 0.55;
          c.mergeAt = now + 10000;
          const shardMass = Math.max(14, c.mass * 0.35);
          for (let k = 0; k < 2; k++) {
            const ang = Math.random() * Math.PI * 2;
            cells.push({
              ...c,
              id: `${c.ownerId}-v${nextCellCounter++}`,
              vx: Math.cos(ang) * 280,
              vy: Math.sin(ang) * 280,
              mass: shardMass,
              mergeAt: now + 10000,
            });
          }
          events.virusBursts.push({ x: c.x, y: c.y });
        }
      }
    }
  }

  // Cell vs Cell (merge friendly OR swallow smaller rivals)
  const deadIds = new Set<string>();
  for (let i = 0; i < cells.length; i++) {
    const a = cells[i];
    if (deadIds.has(a.id)) continue;
    for (let j = i + 1; j < cells.length; j++) {
      const b = cells[j];
      if (deadIds.has(b.id)) continue;

      const rA = massToRadius(a.mass);
      const rB = massToRadius(b.mass);
      const dist = Math.hypot(b.x - a.x, b.y - a.y);

      if (a.ownerId === b.ownerId) {
        if (now >= a.mergeAt && now >= b.mergeAt) {
          if (dist < (rA + rB) * 0.65) {
            a.mass += b.mass;
            deadIds.add(b.id);
          }
        } else if (dist > 0 && dist < rA + rB) {
          const push = (rA + rB - dist) * 0.35;
          const nx = (b.x - a.x) / dist;
          const ny = (b.y - a.y) / dist;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
        continue;
      }

      if (rA > rB * 1.15 && dist < rA - rB * 0.2) {
        a.mass += b.mass * 0.85;
        deadIds.add(b.id);
        bonusPoints[a.ownerId] = (bonusPoints[a.ownerId] ?? 0) + 30;
        events.eatenEvents.push({
          eaterId: a.ownerId,
          eaterName: a.name,
          victimName: b.name,
          x: b.x,
          y: b.y,
        });
      } else if (rB > rA * 1.15 && dist < rB - rA * 0.2) {
        b.mass += a.mass * 0.85;
        deadIds.add(a.id);
        bonusPoints[b.ownerId] = (bonusPoints[b.ownerId] ?? 0) + 30;
        events.eatenEvents.push({
          eaterId: b.ownerId,
          eaterName: b.name,
          victimName: a.name,
          x: a.x,
          y: a.y,
        });
      }
    }
  }

  const remainingCells = cells.filter((c) => !deadIds.has(c.id));
  const scores: Record<string, number> = {};
  for (const pid of state.playerOrder) {
    const massSum = remainingCells
      .filter((c) => c.ownerId === pid)
      .reduce((acc, c) => acc + c.mass, 0);
    scores[pid] = Math.round(massSum + (bonusPoints[pid] ?? 0));
  }

  const lastEat = events.eatenEvents[events.eatenEvents.length - 1];
  return {
    events,
    nextState: {
      ...state,
      cells: remainingCells,
      foods,
      lastSplitSeq,
      respawnAt,
      bonusPoints,
      scores,
      lastAction: lastEat
        ? `🫠 ${lastEat.eaterName} swallowed ${lastEat.victimName}!`
        : state.lastAction,
    },
  };
}
