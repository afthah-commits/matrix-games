import type { Player } from '../../types/room';
import type { PoolBall, PoolGameState, PoolGroup, PoolSettings } from './types';

export const TABLE_W = 560;
export const TABLE_H = 310;
export const RAIL = 26;
export const BALL_R = 9.5;
export const POCKET_R = 16.5;

export const POOL_POCKETS = [
  { x: RAIL + 4, y: RAIL + 4 },
  { x: TABLE_W / 2, y: RAIL - 2 },
  { x: TABLE_W - RAIL - 4, y: RAIL + 4 },
  { x: RAIL + 4, y: TABLE_H - RAIL - 4 },
  { x: TABLE_W / 2, y: TABLE_H - RAIL + 2 },
  { x: TABLE_W - RAIL - 4, y: TABLE_H - RAIL - 4 },
];

export const BALL_COLORS: Record<number, string> = {
  0: '#FFFDF8',
  1: '#EAB308',
  2: '#2563EB',
  3: '#DC2626',
  4: '#7C3AED',
  5: '#EA580C',
  6: '#16A34A',
  7: '#991B1B',
  8: '#1E2433',
  9: '#EAB308',
  10: '#2563EB',
  11: '#DC2626',
  12: '#7C3AED',
  13: '#EA580C',
  14: '#16A34A',
  15: '#991B1B',
};

export function buildInitialPoolBalls(rack: PoolSettings['rack']): PoolBall[] {
  const balls: PoolBall[] = [
    { num: 0, x: TABLE_W * 0.27, y: TABLE_H / 2, vx: 0, vy: 0, pocketed: false },
  ];

  const apexX = TABLE_W * 0.7;
  const centerY = TABLE_H / 2;
  const gapX = BALL_R * 1.78;
  const gapY = BALL_R * 2.08;

  if (rack === '9ball') {
    const diamondOrder = [1, 2, 3, 4, 9, 5, 6, 7, 8];
    const coords: Array<[number, number]> = [
      [0, 0],
      [1, -0.5],
      [1, 0.5],
      [2, -1],
      [2, 0],
      [2, 1],
      [3, -0.5],
      [3, 0.5],
      [4, 0],
    ];
    coords.forEach(([col, rowOffset], idx) => {
      balls.push({
        num: diamondOrder[idx],
        x: apexX + col * gapX,
        y: centerY + rowOffset * gapY,
        vx: 0,
        vy: 0,
        pocketed: false,
      });
    });
    return balls;
  }

  // Standard 15-ball triangle with 8 in center (row 2, middle) and opposing corners 1 & 15
  const triOrder = [1, 9, 2, 10, 8, 3, 11, 4, 12, 5, 13, 6, 14, 7, 15];
  let idx = 0;
  for (let col = 0; col < 5; col++) {
    for (let r = 0; r <= col; r++) {
      const rowOffset = r - col / 2;
      balls.push({
        num: triOrder[idx++],
        x: apexX + col * gapX,
        y: centerY + rowOffset * gapY,
        vx: 0,
        vy: 0,
        pocketed: false,
      });
    }
  }
  return balls;
}

export function createInitialPoolState(
  players: Player[],
  settings: PoolSettings,
  existingRotation?: string[],
  existingScores?: Record<string, number>
): PoolGameState {
  const rotationOrder =
    existingRotation && existingRotation.length >= 2
      ? existingRotation
      : players.map((p) => p.id);

  const matchScores: Record<string, number> = {};
  rotationOrder.forEach((pid) => {
    matchScores[pid] = existingScores?.[pid] ?? 0;
  });

  const [p0, p1] = rotationOrder;

  return {
    phase: 'aim',
    settings,
    rotationOrder,
    matchScores,
    currentTurnIdx: 0,
    playerGroups: { [p0]: null, [p1]: null },
    balls: buildInitialPoolBalls(settings.rack),
    pendingShot: null,
    winnerId: null,
    lastAction:
      settings.rack === '9ball'
        ? 'Break Shot! Hit the lowest ball — sink the 9-Ball to win!'
        : 'Break Shot! Open table — pocket Solids (1–7) or Stripes (9–15).',
  };
}

export interface PoolFrameStep {
  balls: PoolBall[];
  moving: boolean;
  pocketedNow: number[];
  hitStrength: number;
  firstHitBallNum: number | null;
}

export function stepPoolPhysicsFrame(
  inputBalls: PoolBall[],
  dt: number,
  existingFirstHit: number | null
): PoolFrameStep {
  const balls = inputBalls.map((b) => ({ ...b }));
  const pocketedNow: number[] = [];
  let hitStrength = 0;
  let firstHitBallNum = existingFirstHit;

  const subSteps = 2;
  const subDt = dt / subSteps;

  for (let s = 0; s < subSteps; s++) {
    for (const b of balls) {
      if (b.pocketed) continue;
      b.x += b.vx * subDt;
      b.y += b.vy * subDt;

      // Felt friction
      const drag = Math.pow(0.24, subDt);
      b.vx *= drag;
      b.vy *= drag;
      if (Math.hypot(b.vx, b.vy) < 7) {
        b.vx = 0;
        b.vy = 0;
      }

      // Cushion bounce
      const minX = RAIL + BALL_R;
      const maxX = TABLE_W - RAIL - BALL_R;
      const minY = RAIL + BALL_R;
      const maxY = TABLE_H - RAIL - BALL_R;

      // Pocket check before wall rebound if close to pocket mouth
      let sunk = false;
      for (const pk of POOL_POCKETS) {
        if (Math.hypot(b.x - pk.x, b.y - pk.y) < POCKET_R) {
          b.pocketed = true;
          b.vx = 0;
          b.vy = 0;
          pocketedNow.push(b.num);
          sunk = true;
          break;
        }
      }
      if (sunk) continue;

      if (b.x < minX) {
        b.x = minX;
        b.vx = Math.abs(b.vx) * 0.84;
      } else if (b.x > maxX) {
        b.x = maxX;
        b.vx = -Math.abs(b.vx) * 0.84;
      }
      if (b.y < minY) {
        b.y = minY;
        b.vy = Math.abs(b.vy) * 0.84;
      } else if (b.y > maxY) {
        b.y = maxY;
        b.vy = -Math.abs(b.vy) * 0.84;
      }
    }

    // Ball-ball elastic collisions
    for (let i = 0; i < balls.length; i++) {
      const a = balls[i];
      if (a.pocketed) continue;
      for (let j = i + 1; j < balls.length; j++) {
        const b = balls[j];
        if (b.pocketed) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = BALL_R * 2;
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
          const velAlong = rvx * nx + rvy * ny;
          if (velAlong < 0) {
            const jImp = -0.96 * velAlong;
            a.vx -= jImp * nx;
            a.vy -= jImp * ny;
            b.vx += jImp * nx;
            b.vy += jImp * ny;
            hitStrength = Math.max(hitStrength, Math.abs(velAlong));

            if (firstHitBallNum === null) {
              if (a.num === 0) firstHitBallNum = b.num;
              else if (b.num === 0) firstHitBallNum = a.num;
            }
          }
        }
      }
    }
  }

  const moving = balls.some(
    (b) => !b.pocketed && (Math.abs(b.vx) > 0.5 || Math.abs(b.vy) > 0.5)
  );

  return { balls, moving, pocketedNow, hitStrength, firstHitBallNum };
}

function findSafeCueSpot(balls: PoolBall[]): { x: number; y: number } {
  const candidates = [
    { x: TABLE_W * 0.27, y: TABLE_H / 2 },
    { x: TABLE_W * 0.27, y: TABLE_H * 0.34 },
    { x: TABLE_W * 0.27, y: TABLE_H * 0.66 },
    { x: TABLE_W * 0.18, y: TABLE_H / 2 },
  ];
  for (const cand of candidates) {
    const clear = balls.every(
      (b) =>
        b.pocketed ||
        b.num === 0 ||
        Math.hypot(b.x - cand.x, b.y - cand.y) > BALL_R * 2.4
    );
    if (clear) return cand;
  }
  return candidates[0];
}

export function normalizePoolBalls(raw: PoolBall[] | undefined): PoolBall[] {
  return (raw || []).filter(Boolean).map((b) => ({
    num: b.num ?? 0,
    x: b.x ?? TABLE_W / 2,
    y: b.y ?? TABLE_H / 2,
    vx: b.vx ?? 0,
    vy: b.vy ?? 0,
    pocketed: Boolean(b.pocketed),
  }));
}

export function resolvePoolShotOutcome(
  state: PoolGameState,
  settledBalls: PoolBall[],
  pocketedAll: number[],
  firstHit: number | null,
  playerNames: Record<string, string>
): PoolGameState {
  const rotationOrder = state.rotationOrder || [];
  const [p0 = '', p1 = ''] = rotationOrder;
  const shooterId = state.currentTurnIdx === 0 ? p0 : p1;
  const oppId = state.currentTurnIdx === 0 ? p1 : p0;
  const shooterName = playerNames[shooterId] ?? 'Player';
  const oppName = playerNames[oppId] ?? 'Opponent';

  const priorBalls = normalizePoolBalls(state.balls);
  const balls = normalizePoolBalls(settledBalls).map((b) => ({ ...b, vx: 0, vy: 0 }));
  const scratched = pocketedAll.includes(0);
  if (scratched) {
    const spot = findSafeCueSpot(balls);
    const cueIdx = balls.findIndex((b) => b.num === 0);
    if (cueIdx !== -1) {
      balls[cueIdx] = {
        ...balls[cueIdx],
        x: spot.x,
        y: spot.y,
        vx: 0,
        vy: 0,
        pocketed: false,
      };
    }
  }

  if (state.settings.rack === '9ball') {
    const nonCuePrior = priorBalls
      .filter((b) => b.num > 0 && !b.pocketed)
      .sort((a, b) => a.num - b.num);
    const lowestRequired = nonCuePrior[0]?.num ?? 9;
    const hitFoul = firstHit == null || firstHit !== lowestRequired;
    const sunkNine = pocketedAll.includes(9);

    if (sunkNine && !scratched && !hitFoul) {
      const nextMatchScores = { ...(state.matchScores || {}) };
      nextMatchScores[shooterId] = (nextMatchScores[shooterId] ?? 0) + 1;
      return {
        ...state,
        phase: 'finished',
        balls,
        pendingShot: null,
        winnerId: shooterId,
        matchScores: nextMatchScores,
        lastAction: `🎱 ${shooterName} 9-Ball പോക്കറ്റ് ചെയ്ത് ജയിച്ചു!`,
      };
    }

    if (sunkNine && (scratched || hitFoul)) {
      // Re-spot 9-ball on foul
      const nineIdx = balls.findIndex((b) => b.num === 9);
      if (nineIdx !== -1) {
        balls[nineIdx] = {
          ...balls[nineIdx],
          x: TABLE_W * 0.72,
          y: TABLE_H / 2,
          pocketed: false,
        };
      }
    }

    const sunkObject = pocketedAll.some((n) => n > 0);
    const keepTurn = !scratched && !hitFoul && sunkObject;
    const nextIdx: 0 | 1 = keepTurn
      ? state.currentTurnIdx
      : state.currentTurnIdx === 0
        ? 1
        : 0;
    const nextName = nextIdx === 0 ? (playerNames[p0] ?? 'P1') : (playerNames[p1] ?? 'P2');

    return {
      ...state,
      phase: 'aim',
      balls,
      pendingShot: null,
      currentTurnIdx: nextIdx,
      lastAction:
        scratched || hitFoul
          ? `ഫൗൾ (${shooterName}) — ഇനി ${nextName} കളിക്കാം`
          : keepTurn
            ? `സൂപ്പർ ഷോട്ട് ${shooterName}! വീണ്ടും അടിക്കാം.`
            : `ഇനി ${nextName}-ന്റെ ഊഴം`,
    };
  }

  // 8-ball Solids & Stripes
  const nextGroups: Record<string, PoolGroup> = {
    [p0]: state.playerGroups?.[p0] ?? null,
    [p1]: state.playerGroups?.[p1] ?? null,
  };
  const sunkEight = pocketedAll.includes(8);
  const myGroupBefore = nextGroups[shooterId] ?? null;

  const myRemainingBefore = myGroupBefore
    ? priorBalls.filter(
        (b) =>
          !b.pocketed &&
          (myGroupBefore === 'solids' ? b.num >= 1 && b.num <= 7 : b.num >= 9 && b.num <= 15)
      ).length
    : 7;

  if (sunkEight) {
    const legalEight = myGroupBefore != null && myRemainingBefore === 0 && !scratched;
    const winnerId = legalEight ? shooterId : oppId;
    const winnerName = legalEight ? shooterName : oppName;
    const nextMatchScores = { ...(state.matchScores || {}) };
    nextMatchScores[winnerId] = (nextMatchScores[winnerId] ?? 0) + 1;
    return {
      ...state,
      phase: 'finished',
      balls,
      pendingShot: null,
      playerGroups: nextGroups,
      winnerId,
      matchScores: nextMatchScores,
      lastAction: legalEight
        ? `🎱 ${shooterName} 8-Ball പോക്കറ്റ് ചെയ്ത് ജയിച്ചു!`
        : `💥 ഫൗൾ 8-Ball! ${winnerName} ജയിച്ചു!`,
    };
  }

  const sunkNonEight = pocketedAll.filter((n) => n >= 1 && n !== 8);
  if (myGroupBefore == null && !scratched && sunkNonEight.length > 0) {
    const firstBall = sunkNonEight[0];
    const assigned: PoolGroup = firstBall <= 7 ? 'solids' : 'stripes';
    nextGroups[shooterId] = assigned;
    nextGroups[oppId] = assigned === 'solids' ? 'stripes' : 'solids';
  }

  const groupNow = nextGroups[shooterId] ?? null;
  const sunkMyGroup =
    sunkNonEight.length > 0 &&
    (groupNow == null ||
      sunkNonEight.some((n) => (groupNow === 'solids' ? n <= 7 : n >= 9)));

  const keepTurn = !scratched && sunkMyGroup;
  const nextIdx: 0 | 1 = keepTurn
    ? state.currentTurnIdx
    : state.currentTurnIdx === 0
      ? 1
      : 0;
  const nextName = nextIdx === 0 ? (playerNames[p0] ?? 'P1') : (playerNames[p1] ?? 'P2');

  return {
    ...state,
    phase: 'aim',
    balls,
    pendingShot: null,
    playerGroups: nextGroups,
    currentTurnIdx: nextIdx,
    lastAction: scratched
      ? `ക്യൂ ബോൾ വീണു! ഇനി ${nextName} കളിക്കാം.`
      : keepTurn
        ? `${shooterName} ബോൾ പോക്കറ്റ് ചെയ്തു — വീണ്ടും അടിക്കാം!`
        : `ഇനി ${nextName}-ന്റെ ഊഴം`,
  };
}

export interface AimPreviewResult {
  endX: number;
  endY: number;
  hitBallNum: number | null;
  deflectX: number | null;
  deflectY: number | null;
}

export function computePoolAimPreview(
  balls: PoolBall[],
  angle: number
): AimPreviewResult {
  const cue = balls.find((b) => b.num === 0);
  if (!cue || cue.pocketed) {
    return { endX: 0, endY: 0, hitBallNum: null, deflectX: null, deflectY: null };
  }

  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  let bestT = Infinity;
  let hitBall: PoolBall | null = null;

  // Cushion raycast
  if (dx > 0.0001) bestT = Math.min(bestT, (TABLE_W - RAIL - BALL_R - cue.x) / dx);
  else if (dx < -0.0001) bestT = Math.min(bestT, (RAIL + BALL_R - cue.x) / dx);
  if (dy > 0.0001) bestT = Math.min(bestT, (TABLE_H - RAIL - BALL_R - cue.y) / dy);
  else if (dy < -0.0001) bestT = Math.min(bestT, (RAIL + BALL_R - cue.y) / dy);

  const hitDistSq = (BALL_R * 2) * (BALL_R * 2);
  for (const b of balls) {
    if (b.num === 0 || b.pocketed) continue;
    const ocX = cue.x - b.x;
    const ocY = cue.y - b.y;
    const proj = ocX * dx + ocY * dy;
    const cVal = ocX * ocX + ocY * ocY - hitDistSq;
    const disc = proj * proj - cVal;
    if (disc >= 0) {
      const t = -proj - Math.sqrt(disc);
      if (t > 1 && t < bestT) {
        bestT = t;
        hitBall = b;
      }
    }
  }

  const endX = cue.x + dx * bestT;
  const endY = cue.y + dy * bestT;
  let deflectX: number | null = null;
  let deflectY: number | null = null;

  if (hitBall) {
    const nx = hitBall.x - endX;
    const ny = hitBall.y - endY;
    const len = Math.max(0.001, Math.hypot(nx, ny));
    deflectX = hitBall.x + (nx / len) * 44;
    deflectY = hitBall.y + (ny / len) * 44;
  }

  return {
    endX,
    endY,
    hitBallNum: hitBall?.num ?? null,
    deflectX,
    deflectY,
  };
}

export function pickPoolBotShot(state: PoolGameState): { angle: number; power: number } {
  const balls = normalizePoolBalls(state.balls);
  const cue = balls.find((b) => b.num === 0);
  if (!cue) return { angle: 0, power: 0.65 };

  const activeId = (state.rotationOrder || [])[state.currentTurnIdx];
  const group = activeId ? state.playerGroups?.[activeId] ?? null : null;

  let targets = balls.filter((b) => b.num > 0 && !b.pocketed);
  if (state.settings.rack === '9ball') {
    targets.sort((a, b) => a.num - b.num);
    targets = targets.slice(0, 1);
  } else if (group) {
    const groupBalls = targets.filter((b) =>
      group === 'solids' ? b.num >= 1 && b.num <= 7 : b.num >= 9 && b.num <= 15
    );
    targets = groupBalls.length > 0 ? groupBalls : targets.filter((b) => b.num === 8);
  } else {
    targets = targets.filter((b) => b.num !== 8);
  }

  const target = targets[0] ?? balls.find((b) => b.num > 0 && !b.pocketed);
  if (!target) return { angle: 0, power: 0.7 };

  // Find pocket alignment with best cut angle
  let bestAngle = Math.atan2(target.y - cue.y, target.x - cue.x);
  let bestAlign = -Infinity;

  for (const pk of POOL_POCKETS) {
    const toPkX = pk.x - target.x;
    const toPkY = pk.y - target.y;
    const dPk = Math.hypot(toPkX, toPkY);
    if (dPk < 1) continue;
    const ghostX = target.x - (toPkX / dPk) * (BALL_R * 2);
    const ghostY = target.y - (toPkY / dPk) * (BALL_R * 2);
    const toGhostX = ghostX - cue.x;
    const toGhostY = ghostY - cue.y;
    const dGhost = Math.hypot(toGhostX, toGhostY);
    if (dGhost < 1) continue;
    const dot = (toGhostX / dGhost) * (toPkX / dPk) + (toGhostY / dGhost) * (toPkY / dPk);
    if (dot > bestAlign) {
      bestAlign = dot;
      bestAngle = Math.atan2(toGhostY, toGhostX);
    }
  }

  return {
    angle: bestAngle + (Math.random() - 0.5) * 0.04,
    power: 0.68,
  };
}
