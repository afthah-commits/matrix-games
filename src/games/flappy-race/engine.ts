import type { Player } from '../../types/room';
import type {
  FlappyBirdState,
  FlappyGameState,
  FlappyPipe,
  FlappySettings,
} from './types';

export const FLAPPY_W = 540;
export const FLAPPY_H = 360;
export const BIRD_X = 110;
export const BIRD_R = 13;
export const PIPE_W = 52;
export const PIPE_SPACING = 215;

const BIRD_COLORS = [
  '#EAB308',
  '#2E6F40',
  '#C84B31',
  '#1D4ED8',
  '#7C3AED',
  '#0D9488',
  '#DB2777',
  '#EA580C',
];

function makePipe(id: number, x: number, gapH: number): FlappyPipe {
  const minGapY = 85;
  const maxGapY = FLAPPY_H - 95;
  return {
    id,
    x,
    gapY: minGapY + Math.random() * (maxGapY - minGapY),
    gapH,
  };
}

export function createInitialFlappyState(
  players: Player[],
  settings: FlappySettings
): FlappyGameState {
  const active = players.slice(0, 8);
  const birds: Record<string, FlappyBirdState> = {};
  const flapInputs: Record<string, number> = {};

  active.forEach((p, idx) => {
    birds[p.id] = {
      id: p.id,
      name: p.name,
      color: BIRD_COLORS[idx % BIRD_COLORS.length],
      y: 140 + (idx % 3) * 24,
      vy: 0,
      alive: true,
      distance: 0,
      score: 0,
      flapSeq: 0,
      isBot: Boolean(p.isBot),
    };
    flapInputs[p.id] = 0;
  });

  const gapH = settings.speed === 'turbo' ? 104 : 118;
  const pipes: FlappyPipe[] = [
    makePipe(1, 360, gapH),
    makePipe(2, 360 + PIPE_SPACING, gapH),
    makePipe(3, 360 + PIPE_SPACING * 2, gapH),
    makePipe(4, 360 + PIPE_SPACING * 3, gapH),
  ];

  return {
    phase: 'playing',
    settings,
    birds,
    flapInputs,
    pipes,
    scrollX: 0,
    lastAction: 'Tap anywhere or press Space to flap past pipes!',
  };
}

export function stepFlappyPhysics(
  state: FlappyGameState,
  mergedFlaps: Record<string, number>,
  dt: number
): { nextState: FlappyGameState; anyFlapped: boolean; anyCrashed: boolean } {
  const speedPx = state.settings.speed === 'turbo' ? 178 : 138;
  const gapH = state.settings.speed === 'turbo' ? 104 : 118;
  const gravity = 640;
  const flapVel = -255;

  const birds: Record<string, FlappyBirdState> = {};
  for (const [id, b] of Object.entries(state.birds || {})) {
    birds[id] = { ...b };
  }

  let pipes = (state.pipes || []).map((p) => ({ ...p, x: p.x - speedPx * dt }));
  let nextPipeId = pipes.reduce((m, p) => Math.max(m, p.id), 0) + 1;

  if (pipes.length > 0 && pipes[0].x + PIPE_W < -20) {
    const rightMost = pipes[pipes.length - 1].x;
    pipes = [...pipes.slice(1), makePipe(nextPipeId++, rightMost + PIPE_SPACING, gapH)];
  }

  const nextScrollX = state.scrollX + speedPx * dt;
  const passedPipes = Math.max(0, Math.floor((nextScrollX - 240) / PIPE_SPACING));
  let anyFlapped = false;
  let anyCrashed = false;

  // Next upcoming pipe for bot guidance
  const nextPipe =
    pipes.find((p) => p.x + PIPE_W >= BIRD_X - BIRD_R) ?? pipes[0];

  for (const b of Object.values(birds)) {
    if (!b.alive) continue;

    if (b.isBot) {
      const targetY = (nextPipe?.gapY ?? FLAPPY_H / 2) + 8;
      if (b.y > targetY && b.vy > -40) {
        b.vy = flapVel;
      } else if (b.y > FLAPPY_H - 55) {
        b.vy = flapVel;
      }
    } else {
      const targetSeq = mergedFlaps[b.id] ?? 0;
      if (targetSeq > b.flapSeq) {
        b.flapSeq = targetSeq;
        b.vy = flapVel;
        anyFlapped = true;
      }
    }

    b.vy += gravity * dt;
    b.y += b.vy * dt;
    b.distance = Math.round(nextScrollX / 10);
    b.score = passedPipes * 10 + Math.floor(b.distance / 5);

    // Ceiling clamp
    if (b.y < BIRD_R) {
      b.y = BIRD_R;
      b.vy = 0;
    }

    // Ground hit
    if (b.y + BIRD_R >= FLAPPY_H - 22) {
      b.alive = false;
      anyCrashed = true;
      continue;
    }

    // Pipe collision
    for (const p of pipes) {
      if (BIRD_X + BIRD_R > p.x && BIRD_X - BIRD_R < p.x + PIPE_W) {
        const topLimit = p.gapY - p.gapH / 2;
        const botLimit = p.gapY + p.gapH / 2;
        if (b.y - BIRD_R < topLimit || b.y + BIRD_R > botLimit) {
          b.alive = false;
          anyCrashed = true;
          break;
        }
      }
    }
  }

  const aliveCount = Object.values(birds).filter((b) => b.alive).length;
  const totalCount = Object.keys(birds).length;
  const done = totalCount > 1 ? aliveCount <= 1 : aliveCount === 0;

  if (done && aliveCount === 1) {
    const survivor = Object.values(birds).find((b) => b.alive);
    if (survivor) {
      survivor.score += 50;
    }
  }

  return {
    anyFlapped,
    anyCrashed,
    nextState: {
      ...state,
      phase: done ? 'podium' : 'playing',
      birds,
      pipes,
      scrollX: nextScrollX,
      lastAction: done
        ? '🏁 Race Finished!'
        : `${aliveCount} bird${aliveCount === 1 ? '' : 's'} still flying!`,
    },
  };
}
