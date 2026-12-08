import type { Player } from '../../types/room';
import type { CarromCoin, CarromGameState, CarromMode, CarromSettings } from './types';

export const BOARD_SIZE = 360;
export const FRAME_PAD = 18;
export const POCKET_R = 17;
export const COIN_R = 10;
export const STRIKER_R = 13;

export const POCKETS = [
  { x: FRAME_PAD + 12, y: FRAME_PAD + 12 },
  { x: BOARD_SIZE - FRAME_PAD - 12, y: FRAME_PAD + 12 },
  { x: FRAME_PAD + 12, y: BOARD_SIZE - FRAME_PAD - 12 },
  { x: BOARD_SIZE - FRAME_PAD - 12, y: BOARD_SIZE - FRAME_PAD - 12 },
] as const;

export function getBaselineY(turn: 0 | 1): number {
  return turn === 0 ? BOARD_SIZE - 54 : 54;
}

export function buildInitialCoins(mode: CarromMode): CarromCoin[] {
  const cx = BOARD_SIZE / 2;
  const cy = BOARD_SIZE / 2;
  const coins: CarromCoin[] = [
    { id: 'queen', color: 'queen', x: cx, y: cy, vx: 0, vy: 0, pocketed: false },
  ];

  const countPerSide = mode === 'quick' ? 4 : 6;
  const totalRing = countPerSide * 2;
  const ringR = 25;

  for (let i = 0; i < totalRing; i += 1) {
    const angle = (i / totalRing) * Math.PI * 2;
    const color = i % 2 === 0 ? 'white' : 'black';
    coins.push({
      id: `c_${i}_${color}`,
      color,
      x: cx + Math.cos(angle) * ringR,
      y: cy + Math.sin(angle) * ringR,
      vx: 0,
      vy: 0,
      pocketed: false,
    });
  }

  return coins;
}

export function createInitialCarromState(
  players: Player[],
  settings?: Partial<CarromSettings>,
  customRotation?: string[]
): CarromGameState {
  const mode: CarromMode = settings?.mode ?? 'quick';
  const rotationOrder =
    customRotation && customRotation.length >= 2
      ? customRotation
      : players.map((p) => p.id);

  const [p1, p2] = rotationOrder;

  return {
    phase: 'aim',
    settings: { mode },
    rotationOrder,
    currentTurn: 0,
    coins: buildInitialCoins(mode),
    scores: { [p1]: 0, [p2]: 0 },
    queenOwnerCandidate: null,
    queenCoveredBy: null,
    lastShotSummary: `${players[0]?.name || 'Player 1'}'s break! Slide striker & pull back to shoot.`,
    shotSeq: 0,
    lastShot: null,
    winnerId: null,
  };
}

export interface CarromBody {
  id: string;
  kind: 'coin' | 'striker';
  color?: 'white' | 'black' | 'queen';
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  pocketed: boolean;
}

export interface CarromStepEvents {
  pocketed: Array<'white' | 'black' | 'queen'>;
  strikerFouled: boolean;
  anyMoving: boolean;
  hadCollision: boolean;
}

/**
 * Advances all Carrom bodies (coins + striker) by `dt` seconds with friction,
 * cushion bounces, pocket detection, and elastic circle-circle collisions.
 */
export function stepCarromPhysics(bodies: CarromBody[], dt: number): CarromStepEvents {
  let anyMoving = false;
  let strikerFouled = false;
  let hadCollision = false;
  const pocketed: Array<'white' | 'black' | 'queen'> = [];
  const damping = Math.pow(0.964, dt * 60);

  for (const b of bodies) {
    if (b.pocketed) continue;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vx *= damping;
    b.vy *= damping;

    if (Math.hypot(b.vx, b.vy) < 12) {
      b.vx = 0;
      b.vy = 0;
    } else {
      anyMoving = true;
    }

    // Cushion bounce
    if (b.x - b.r < FRAME_PAD) {
      b.x = FRAME_PAD + b.r;
      b.vx = Math.abs(b.vx) * 0.85;
      hadCollision = true;
    } else if (b.x + b.r > BOARD_SIZE - FRAME_PAD) {
      b.x = BOARD_SIZE - FRAME_PAD - b.r;
      b.vx = -Math.abs(b.vx) * 0.85;
      hadCollision = true;
    }
    if (b.y - b.r < FRAME_PAD) {
      b.y = FRAME_PAD + b.r;
      b.vy = Math.abs(b.vy) * 0.85;
      hadCollision = true;
    } else if (b.y + b.r > BOARD_SIZE - FRAME_PAD) {
      b.y = BOARD_SIZE - FRAME_PAD - b.r;
      b.vy = -Math.abs(b.vy) * 0.85;
      hadCollision = true;
    }

    // Pocket detection
    for (const pk of POCKETS) {
      if (Math.hypot(b.x - pk.x, b.y - pk.y) < POCKET_R) {
        b.pocketed = true;
        b.vx = 0;
        b.vy = 0;
        if (b.kind === 'striker') {
          strikerFouled = true;
        } else if (b.color) {
          pocketed.push(b.color);
        }
        break;
      }
    }
  }

  // Elastic circle-circle collisions
  for (let i = 0; i < bodies.length; i += 1) {
    const a = bodies[i];
    if (a.pocketed) continue;
    for (let j = i + 1; j < bodies.length; j += 1) {
      const b = bodies[j];
      if (b.pocketed) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = a.r + b.r;
      if (dist < minDist && dist > 0.001) {
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = minDist - dist;
        a.x -= nx * overlap * 0.5;
        a.y -= ny * overlap * 0.5;
        b.x += nx * overlap * 0.5;
        b.y += ny * overlap * 0.5;

        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const velAlongNormal = rvx * nx + rvy * ny;
        if (velAlongNormal < 0) {
          hadCollision = true;
          const impulse = -(1 + 0.88) * velAlongNormal * 0.5;
          a.vx -= impulse * nx;
          a.vy -= impulse * ny;
          b.vx += impulse * nx;
          b.vy += impulse * ny;
        }
      }
    }
  }

  return { pocketed, strikerFouled, anyMoving, hadCollision };
}

export function createShotBodies(
  state: CarromGameState,
  strikerX: number,
  vx: number,
  vy: number
): CarromBody[] {
  const strikerY = getBaselineY(state.currentTurn);
  return [
    ...(state.coins ?? [])
      .filter((c) => !c.pocketed)
      .map((c) => ({
        id: c.id,
        kind: 'coin' as const,
        color: c.color,
        x: c.x,
        y: c.y,
        vx: 0,
        vy: 0,
        r: COIN_R,
        pocketed: false,
      })),
    {
      id: 'striker',
      kind: 'striker',
      x: strikerX,
      y: strikerY,
      vx,
      vy,
      r: STRIKER_R,
      pocketed: false,
    },
  ];
}

export function finalizeCarromOutcome(
  state: CarromGameState,
  shooterId: string,
  shooterName: string,
  strikerX: number,
  vx: number,
  vy: number,
  bodies: CarromBody[],
  pocketedThisShot: Array<'white' | 'black' | 'queen'>,
  strikerFouled: boolean
): CarromGameState {
  const strikerY = getBaselineY(state.currentTurn);
  const nextCoins = (state.coins ?? []).map((orig) => {
    const sim = bodies.find((b) => b.id === orig.id);
    if (!sim) return orig;
    return {
      ...orig,
      x: sim.x,
      y: sim.y,
      vx: 0,
      vy: 0,
      pocketed: sim.pocketed,
    };
  });

  const [p1, p2] = state.rotationOrder ?? [];
  const myColor = state.currentTurn === 0 ? 'white' : 'black';
  const nextScores = { ...(state.scores || {}) };
  let nextQueenCand = state.queenOwnerCandidate ?? null;
  let nextQueenCovered = state.queenCoveredBy ?? null;

  const pocketedRegular = pocketedThisShot.filter((c) => c !== 'queen');
  const pocketedQueen = pocketedThisShot.includes('queen');
  const pocketedOwn = pocketedThisShot.includes(myColor);

  pocketedRegular.forEach((c) => {
    const owner = c === 'white' ? p1 : p2;
    nextScores[owner] = (nextScores[owner] ?? 0) + 10;
  });

  if (pocketedQueen) {
    if (state.settings.mode === 'quick') {
      nextScores[shooterId] = (nextScores[shooterId] ?? 0) + 25;
      nextQueenCovered = shooterId;
    } else if (pocketedOwn) {
      nextScores[shooterId] = (nextScores[shooterId] ?? 0) + 25;
      nextQueenCovered = shooterId;
    } else {
      nextQueenCand = shooterId;
    }
  } else if (nextQueenCand === shooterId && !nextQueenCovered) {
    if (pocketedOwn && !strikerFouled) {
      nextScores[shooterId] = (nextScores[shooterId] ?? 0) + 25;
      nextQueenCovered = shooterId;
      nextQueenCand = null;
    } else {
      // Failed to cover Queen -> return Queen to center
      nextQueenCand = null;
      const qIdx = nextCoins.findIndex((c) => c.id === 'queen');
      if (qIdx !== -1) {
        nextCoins[qIdx] = {
          ...nextCoins[qIdx],
          x: BOARD_SIZE / 2,
          y: BOARD_SIZE / 2,
          pocketed: false,
        };
      }
    }
  }

  if (strikerFouled) {
    nextScores[shooterId] = Math.max(0, (nextScores[shooterId] ?? 0) - 5);
  }

  const whiteRemaining = nextCoins.filter((c) => c.color === 'white' && !c.pocketed).length;
  const blackRemaining = nextCoins.filter((c) => c.color === 'black' && !c.pocketed).length;
  const allCoinsDone = nextCoins.every((c) => c.pocketed);
  const finished = whiteRemaining === 0 || blackRemaining === 0 || allCoinsDone;

  const keepTurn =
    !finished &&
    !strikerFouled &&
    (pocketedOwn || (pocketedQueen && state.settings.mode === 'queen'));
  const nextTurn: 0 | 1 = keepTurn
    ? state.currentTurn
    : state.currentTurn === 0
      ? 1
      : 0;

  let winnerId: string | 'tie' | null = null;
  if (finished) {
    const s1 = nextScores[p1] ?? 0;
    const s2 = nextScores[p2] ?? 0;
    winnerId = s1 > s2 ? p1 : s2 > s1 ? p2 : 'tie';
  }

  let summary = `${shooterName} അടിച്ചു`;
  if (strikerFouled) summary = `😅 ഫൗൾ! ${shooterName} സ്ട്രൈക്കർ പോക്കറ്റിലാക്കി (-5 pts)`;
  else if (pocketedThisShot.length > 0) {
    summary = `🎯 ${shooterName} ${pocketedThisShot.join(', ')} പോക്കറ്റ് ചെയ്തു!`;
  } else {
    summary = `${shooterName} മിസ്സ് — അടുത്ത ഊഴം`;
  }

  return {
    ...state,
    phase: finished ? 'finished' : 'aim',
    currentTurn: nextTurn,
    coins: nextCoins,
    scores: nextScores,
    queenOwnerCandidate: nextQueenCand,
    queenCoveredBy: nextQueenCovered,
    lastShotSummary: summary,
    shotSeq: state.shotSeq + 1,
    lastShot: {
      strikerX,
      strikerY,
      vx,
      vy,
      shooterId,
    },
    winnerId,
  };
}

export function simulateCarromShot(
  state: CarromGameState,
  shooterId: string,
  shooterName: string,
  strikerX: number,
  vx: number,
  vy: number
): CarromGameState {
  const bodies = createShotBodies(state, strikerX, vx, vy);
  const dt = 1 / 60;
  const maxSteps = 260;
  const pocketedThisShot: Array<'white' | 'black' | 'queen'> = [];
  let strikerFouled = false;

  for (let step = 0; step < maxSteps; step += 1) {
    const ev = stepCarromPhysics(bodies, dt);
    if (ev.pocketed.length > 0) pocketedThisShot.push(...ev.pocketed);
    if (ev.strikerFouled) strikerFouled = true;
    if (!ev.anyMoving) break;
  }

  return finalizeCarromOutcome(
    state,
    shooterId,
    shooterName,
    strikerX,
    vx,
    vy,
    bodies,
    pocketedThisShot,
    strikerFouled
  );
}

export function pickCarromBotShot(state: CarromGameState): {
  strikerX: number;
  vx: number;
  vy: number;
} {
  const myColor = state.currentTurn === 0 ? 'white' : 'black';
  const targets = state.coins.filter((c) => !c.pocketed && c.color === myColor);
  const fallback = state.coins.filter((c) => !c.pocketed);
  const target = (targets.length > 0 ? targets : fallback)[0];

  const strikerY = getBaselineY(state.currentTurn);
  if (!target) {
    return { strikerX: BOARD_SIZE / 2, vx: 0, vy: state.currentTurn === 0 ? -420 : 420 };
  }

  const strikerX = Math.max(72, Math.min(BOARD_SIZE - 72, target.x));
  const dx = target.x - strikerX;
  const dy = target.y - strikerY;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = 520;

  return {
    strikerX,
    vx: (dx / dist) * speed + (Math.random() * 40 - 20),
    vy: (dy / dist) * speed,
  };
}
