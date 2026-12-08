import type { Player } from '../../types/room';
import type {
  Direction,
  FruitItem,
  GridPoint,
  SnakeBattleGameState,
  SnakeEntity,
  SnakeSettings,
} from './types';

export const ARENA_SIZE = 18;

const SNAKE_COLORS = ['#1D4E89', '#D95D39', '#2E6F40', '#C98316'];

const SPAWNS: Array<{ segments: GridPoint[]; dir: Direction }> = [
  { segments: [{ x: 3, y: 3 }, { x: 2, y: 3 }, { x: 1, y: 3 }], dir: 'RIGHT' },
  { segments: [{ x: 14, y: 14 }, { x: 15, y: 14 }, { x: 16, y: 14 }], dir: 'LEFT' },
  { segments: [{ x: 14, y: 3 }, { x: 14, y: 2 }, { x: 14, y: 1 }], dir: 'DOWN' },
  { segments: [{ x: 3, y: 14 }, { x: 3, y: 15 }, { x: 3, y: 16 }], dir: 'UP' },
];

export function isOppositeDirection(a: Direction, b: Direction): boolean {
  return (
    (a === 'UP' && b === 'DOWN') ||
    (a === 'DOWN' && b === 'UP') ||
    (a === 'LEFT' && b === 'RIGHT') ||
    (a === 'RIGHT' && b === 'LEFT')
  );
}

function stepPoint(p: GridPoint, dir: Direction): GridPoint {
  switch (dir) {
    case 'UP':
      return { x: p.x, y: p.y - 1 };
    case 'DOWN':
      return { x: p.x, y: p.y + 1 };
    case 'LEFT':
      return { x: p.x - 1, y: p.y };
    case 'RIGHT':
      return { x: p.x + 1, y: p.y };
  }
}

export function spawnFruit(occupied: Set<string>): FruitItem {
  for (let i = 0; i < 120; i += 1) {
    const x = Math.floor(Math.random() * ARENA_SIZE);
    const y = Math.floor(Math.random() * ARENA_SIZE);
    if (!occupied.has(`${x}:${y}`)) {
      return { x, y, kind: Math.random() < 0.5 ? 'mango' : 'banana' };
    }
  }
  return { x: 9, y: 9, kind: 'mango' };
}

export function createInitialSnakeState(
  players: Player[],
  settings?: Partial<SnakeSettings>
): SnakeBattleGameState {
  const seated = players.slice(0, 4);
  const speed = settings?.speed ?? 'chill';
  const mode = settings?.mode ?? 'lms';

  const snakes: Record<string, SnakeEntity> = {};
  const directions: Record<string, Direction> = {};
  const occupied = new Set<string>();

  seated.forEach((p, idx) => {
    const spawn = SPAWNS[idx % SPAWNS.length];
    snakes[p.id] = {
      playerId: p.id,
      colorHex: SNAKE_COLORS[idx % SNAKE_COLORS.length],
      segments: spawn.segments.map((s) => ({ ...s })),
      dir: spawn.dir,
      alive: true,
      score: 0,
    };
    directions[p.id] = spawn.dir;
    spawn.segments.forEach((s) => occupied.add(`${s.x}:${s.y}`));
  });

  const f1 = spawnFruit(occupied);
  occupied.add(`${f1.x}:${f1.y}`);
  const f2 = spawnFruit(occupied);

  return {
    phase: 'playing',
    settings: { speed, mode },
    activePlayerIds: seated.map((p) => p.id),
    snakes,
    directions,
    fruits: [f1, f2],
    endsAt: mode === 'rush' ? Date.now() + 60000 : null,
    winnerId: null,
  };
}

export function pickSnakeBotDirection(
  state: SnakeBattleGameState,
  botId: string
): Direction {
  const snakes = state.snakes || {};
  const fruits = state.fruits || [];
  const snake = snakes[botId];
  if (!snake || !snake.alive) return 'RIGHT';

  const occupied = new Set<string>();
  Object.values(snakes).forEach((s) => {
    if (!s.alive) return;
    (s.segments || []).forEach((seg) => occupied.add(`${seg.x}:${seg.y}`));
  });

  const dirs: Direction[] = ['UP', 'DOWN', 'LEFT', 'RIGHT'];
  const validDirs = dirs.filter((d) => {
    if (isOppositeDirection(d, snake.dir)) return false;
    const nxt = stepPoint(snake.segments[0], d);
    if (nxt.x < 0 || nxt.x >= ARENA_SIZE || nxt.y < 0 || nxt.y >= ARENA_SIZE) {
      return false;
    }
    return !occupied.has(`${nxt.x}:${nxt.y}`);
  });

  if (validDirs.length === 0) return snake.dir;
  if (fruits.length === 0) return validDirs[0];

  const target = fruits[0];
  let bestDir = validDirs[0];
  let bestDist = Infinity;

  validDirs.forEach((d) => {
    const nxt = stepPoint(snake.segments[0], d);
    const dist = Math.abs(nxt.x - target.x) + Math.abs(nxt.y - target.y);
    if (dist < bestDist) {
      bestDist = dist;
      bestDir = d;
    }
  });

  return bestDir;
}

export function stepSnakeWorld(
  state: SnakeBattleGameState,
  botDirs: Record<string, Direction> = {}
): { nextState: SnakeBattleGameState; ateFruit: boolean; crashOccurred: boolean } {
  if (state.phase !== 'playing') {
    return { nextState: state, ateFruit: false, crashOccurred: false };
  }

  let ateFruit = false;
  let crashOccurred = false;

  const nextSnakes: Record<string, SnakeEntity> = {};
  Object.entries(state.snakes || {}).forEach(([pid, s]) => {
    nextSnakes[pid] = { ...s, segments: (s.segments || []).map((pt) => ({ ...pt })) };
  });

  const activeIds = state.activePlayerIds || [];
  const dirMap = state.directions || {};
  let nextFruits = [...(state.fruits || [])];
  const proposedHeads: Record<string, { point: GridPoint; dir: Direction; grow: boolean }> = {};

  activeIds.forEach((pid) => {
    const snake = nextSnakes[pid];
    if (!snake || !snake.alive) return;

    const requested = botDirs[pid] ?? dirMap[pid] ?? snake.dir;
    const dir = isOppositeDirection(requested, snake.dir) ? snake.dir : requested;
    const head = stepPoint(snake.segments[0], dir);
    const hitFruitIdx = nextFruits.findIndex((f) => f.x === head.x && f.y === head.y);
    const grow = hitFruitIdx !== -1;

    if (grow) {
      ateFruit = true;
      nextFruits.splice(hitFruitIdx, 1);
      snake.score += 10;
    }

    proposedHeads[pid] = { point: head, dir, grow };
  });

  // Apply movement & check collisions
  const bodyOccupied = new Set<string>();
  Object.entries(nextSnakes).forEach(([pid, s]) => {
    if (!s.alive) return;
    const prop = proposedHeads[pid];
    const segsToKeep = prop?.grow ? s.segments : s.segments.slice(0, -1);
    segsToKeep.forEach((seg) => bodyOccupied.add(`${seg.x}:${seg.y}`));
  });

  activeIds.forEach((pid, idx) => {
    const snake = nextSnakes[pid];
    const prop = proposedHeads[pid];
    if (!snake || !snake.alive || !prop) return;

    const { point, dir, grow } = prop;
    const hitWall =
      point.x < 0 || point.x >= ARENA_SIZE || point.y < 0 || point.y >= ARENA_SIZE;
    const hitBody = bodyOccupied.has(`${point.x}:${point.y}`);

    if (hitWall || hitBody) {
      crashOccurred = true;
      if (state.settings.mode === 'lms') {
        snake.alive = false;
      } else {
        const respawn = SPAWNS[idx % SPAWNS.length];
        snake.segments = respawn.segments.map((s) => ({ ...s }));
        snake.dir = respawn.dir;
        snake.score = Math.max(0, snake.score - 10);
      }
      return;
    }

    snake.dir = dir;
    snake.segments = grow
      ? [point, ...snake.segments]
      : [point, ...snake.segments.slice(0, -1)];
  });

  // Replenish fruits up to 2
  const allOcc = new Set<string>();
  Object.values(nextSnakes).forEach((s) => {
    if (s.alive) s.segments.forEach((seg) => allOcc.add(`${seg.x}:${seg.y}`));
  });
  nextFruits.forEach((f) => allOcc.add(`${f.x}:${f.y}`));

  while (nextFruits.length < 2) {
    const f = spawnFruit(allOcc);
    allOcc.add(`${f.x}:${f.y}`);
    nextFruits.push(f);
  }

  // Check end condition
  const aliveSnakes = Object.values(nextSnakes).filter((s) => s.alive);
  const rushOver =
    state.settings.mode === 'rush' && state.endsAt !== null && Date.now() >= state.endsAt;
  const lmsOver = state.settings.mode === 'lms' && aliveSnakes.length <= 1;
  const finished = rushOver || lmsOver;

  let winnerId: string | 'tie' | null = null;
  if (finished) {
    if (state.settings.mode === 'lms' && aliveSnakes.length === 1) {
      winnerId = aliveSnakes[0].playerId;
    } else {
      const sorted = Object.values(nextSnakes).sort((a, b) => b.score - a.score);
      if (sorted.length >= 2 && sorted[0].score === sorted[1].score) winnerId = 'tie';
      else winnerId = sorted[0]?.playerId ?? 'tie';
    }
  }

  return {
    ateFruit,
    crashOccurred,
    nextState: {
      ...state,
      phase: finished ? 'finished' : 'playing',
      snakes: nextSnakes,
      fruits: nextFruits,
      winnerId,
    },
  };
}
