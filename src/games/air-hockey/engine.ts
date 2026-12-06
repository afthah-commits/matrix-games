import type { Player } from '../../types/room';
import type { AirHockeyGameState, AirHockeySettings, HockeySpeed, Point2D, PuckState } from './types';

export const RINK_W = 320;
export const RINK_H = 480;
export const GOAL_W = 116;
export const PADDLE_R = 24;
export const PUCK_R = 14;

export function createInitialAirHockeyState(
  players: Player[],
  settings?: Partial<AirHockeySettings>,
  customRotation?: string[]
): AirHockeyGameState {
  const targetScore = settings?.targetScore ?? 5;
  const speed = settings?.speed ?? 'normal';
  const rotationOrder =
    customRotation && customRotation.length >= 2
      ? customRotation
      : players.map((p) => p.id);

  const [p1, p2] = rotationOrder;

  return {
    phase: 'playing',
    settings: { targetScore, speed },
    rotationOrder,
    p1Score: 0,
    p2Score: 0,
    puck: {
      x: RINK_W / 2,
      y: RINK_H / 2,
      vx: (Math.random() < 0.5 ? -1 : 1) * 140,
      vy: (Math.random() < 0.5 ? -1 : 1) * 180,
    },
    paddles: {
      [p1]: { x: RINK_W / 2, y: RINK_H - 64 },
      [p2]: { x: RINK_W / 2, y: 64 },
    },
    lastGoalBy: null,
    winnerId: null,
  };
}

export function clampPaddleForSide(pos: Point2D, isBottomP1: boolean): Point2D {
  const x = Math.max(PADDLE_R + 6, Math.min(RINK_W - PADDLE_R - 6, pos.x));
  const y = isBottomP1
    ? Math.max(RINK_H / 2 + PADDLE_R + 4, Math.min(RINK_H - PADDLE_R - 8, pos.y))
    : Math.max(PADDLE_R + 8, Math.min(RINK_H / 2 - PADDLE_R - 4, pos.y));
  return { x, y };
}

export function stepBotPaddle(
  puck: PuckState,
  current: Point2D,
  isBottomP1: boolean,
  speedMode: HockeySpeed,
  dt: number
): Point2D {
  const maxMove = (speedMode === 'turbo' ? 320 : 240) * dt;
  const homeY = isBottomP1 ? RINK_H - 64 : 64;
  const puckInMyHalf = isBottomP1 ? puck.y > RINK_H / 2 : puck.y < RINK_H / 2;

  const targetX = puck.x;
  const targetY = puckInMyHalf ? puck.y : homeY;

  const dx = targetX - current.x;
  const dy = targetY - current.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return current;

  const scale = Math.min(1, maxMove / dist);
  return clampPaddleForSide(
    { x: current.x + dx * scale, y: current.y + dy * scale },
    isBottomP1
  );
}

export interface PhysicsStepResult {
  puck: PuckState;
  p1Scored: boolean;
  p2Scored: boolean;
  hitOccurred: boolean;
}

export function stepAirHockeyPhysics(
  puck: PuckState,
  p1Paddle: Point2D,
  p2Paddle: Point2D,
  speedMode: HockeySpeed,
  dt: number
): PhysicsStepResult {
  const maxSpeed = speedMode === 'turbo' ? 660 : 500;
  let { x, y, vx, vy } = puck;
  let hitOccurred = false;

  // Mild friction
  const damping = Math.pow(0.985, dt * 60);
  vx *= damping;
  vy *= damping;

  x += vx * dt;
  y += vy * dt;

  // Left / Right wall bounce
  if (x - PUCK_R < 6) {
    x = 6 + PUCK_R;
    vx = Math.abs(vx);
    hitOccurred = true;
  } else if (x + PUCK_R > RINK_W - 6) {
    x = RINK_W - 6 - PUCK_R;
    vx = -Math.abs(vx);
    hitOccurred = true;
  }

  const goalLeft = (RINK_W - GOAL_W) / 2;
  const goalRight = (RINK_W + GOAL_W) / 2;
  const inGoalMouth = x > goalLeft + 4 && x < goalRight - 4;

  // Top / Bottom goals or wall bounces
  if (y - PUCK_R < 6) {
    if (inGoalMouth) {
      return {
        puck: { x: RINK_W / 2, y: RINK_H / 2, vx: 110, vy: 190 },
        p1Scored: true,
        p2Scored: false,
        hitOccurred: true,
      };
    }
    y = 6 + PUCK_R;
    vy = Math.abs(vy);
    hitOccurred = true;
  } else if (y + PUCK_R > RINK_H - 6) {
    if (inGoalMouth) {
      return {
        puck: { x: RINK_W / 2, y: RINK_H / 2, vx: -110, vy: -190 },
        p1Scored: false,
        p2Scored: true,
        hitOccurred: true,
      };
    }
    y = RINK_H - 6 - PUCK_R;
    vy = -Math.abs(vy);
    hitOccurred = true;
  }

  // Elastic paddle collisions
  const resolvePaddle = (pad: Point2D) => {
    const dx = x - pad.x;
    const dy = y - pad.y;
    const dist = Math.hypot(dx, dy);
    const minDist = PUCK_R + PADDLE_R;

    if (dist < minDist && dist > 0.001) {
      const nx = dx / dist;
      const ny = dy / dist;
      x = pad.x + nx * (minDist + 1);
      y = pad.y + ny * (minDist + 1);

      const dot = vx * nx + vy * ny;
      const baseSpeed = Math.max(Math.hypot(vx, vy), speedMode === 'turbo' ? 380 : 300);
      if (dot < 0) {
        vx -= 2 * dot * nx;
        vy -= 2 * dot * ny;
      }
      const boost = speedMode === 'turbo' ? 1.12 : 1.06;
      const newMag = Math.min(maxSpeed, Math.max(baseSpeed, Math.hypot(vx, vy)) * boost);
      const curMag = Math.hypot(vx, vy) || 1;
      vx = (vx / curMag) * newMag + nx * 50;
      vy = (vy / curMag) * newMag + ny * 50;
      hitOccurred = true;
    }
  };

  resolvePaddle(p1Paddle);
  resolvePaddle(p2Paddle);

  // Clamp max puck speed
  const mag = Math.hypot(vx, vy);
  if (mag > maxSpeed) {
    vx = (vx / mag) * maxSpeed;
    vy = (vy / mag) * maxSpeed;
  }

  return {
    puck: { x, y, vx, vy },
    p1Scored: false,
    p2Scored: false,
    hitOccurred,
  };
}
