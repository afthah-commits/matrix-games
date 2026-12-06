import confetti from 'canvas-confetti';
import { Eye, RotateCcw, Target, Users, Wind } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { getBotThinkDelayMs } from '../../utils/botPacing';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { getAvatarMeta } from '../../utils/avatars';
import { rotateQueueForNextMatch } from '../hand-cricket/engine';
import {
  ARCHER_GRAVITY,
  ARCHER_H,
  ARCHER_W,
  createInitialArcherState,
  pickArcherBotShot,
  resolveArcherImpact,
  spawnArrowVelocity,
} from './engine';
import type { ArcherGameState } from './types';

export function ArcherDuelGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();

  const gameState = room?.gameState as ArcherGameState | null | undefined;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragOriginRef = useRef<{ x: number; y: number } | null>(null);
  const isDraggingRef = useRef<boolean>(false);
  const angleRef = useRef<number>(38);
  const powerRef = useRef<number>(68);
  const isLeftTurnRef = useRef<boolean>(true);
  const animShotIdRef = useRef<number>(0);

  const [angleDeg, setAngleDeg] = useState(38);
  const [power, setPower] = useState(68);

  const playerMap = useMemo(() => {
    const map: Record<string, Player> = {};
    playersList.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [playersList]);

  const phase = gameState?.phase ?? null;
  const turnIdx = gameState?.currentTurnIdx ?? 0;
  const pendingShot = gameState?.pendingShot ?? null;

  useEffect(() => {
    if (phase === 'finished') {
      sound.playFanfare();
      confetti({ particleCount: 70, spread: 65, origin: { y: 0.7 } });
    }
  }, [phase, sound]);

  const looseArrow = useCallback(
    async (ang: number, pow: number, actorId?: string) => {
      const pid = actorId ?? profile.id;
      sound.playHockeyHit();
      await mutateRoomState<ArcherGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'aim') return null;
        if (gs.rotationOrder[gs.currentTurnIdx] !== pid) return null;
        return {
          ...curr,
          gameState: {
            ...gs,
            phase: 'flying',
            pendingShot: {
              shotId: Date.now(),
              shooterId: pid,
              angleDeg: ang,
              power: pow,
            },
          },
        };
      });
    },
    [mutateRoomState, profile.id, sound]
  );

  // Bot turn
  const activePlayerId = gameState
    ? gameState.rotationOrder[gameState.currentTurnIdx]
    : null;
  const activePlayer = activePlayerId ? playerMap[activePlayerId] : undefined;

  useEffect(() => {
    if (!isHost || phase !== 'aim' || !activePlayer?.isBot || !gameState) return;
    const timer = window.setTimeout(() => {
      const shot = pickArcherBotShot(gameState);
      void looseArrow(shot.angleDeg, shot.power, activePlayer.id);
    }, getBotThinkDelayMs(gameState.currentTurnIdx));
    return () => window.clearTimeout(timer);
  }, [isHost, phase, turnIdx, activePlayer, gameState, looseArrow]);

  // 60fps Render + Arrow Flight Simulation
  useEffect(() => {
    if (!gameState) return;

    const arrow = { x: 0, y: 0, vx: 0, vy: 0, active: false };
    const trail: Array<{ x: number; y: number }> = [];
    let resolvedSent = false;

    if (phase === 'flying' && pendingShot && animShotIdRef.current !== pendingShot.shotId) {
      animShotIdRef.current = pendingShot.shotId;
      const shooter = gameState.fighters[pendingShot.shooterId];
      if (shooter) {
        const { vx, vy } = spawnArrowVelocity(pendingShot.angleDeg, pendingShot.power);
        const facingLeft = shooter.x > ARCHER_W / 2;
        arrow.x = shooter.x + (facingLeft ? -16 : 16);
        arrow.y = shooter.y - 34;
        arrow.vx = vx;
        arrow.vy = vy;
        arrow.active = true;
      }
    }

    let rafId = 0;
    let lastPerf = performance.now();

    const frame = (perfNow: number) => {
      const dt = Math.min(0.033, Math.max(0.004, (perfNow - lastPerf) / 1000));
      lastPerf = perfNow;

      if (phase === 'flying' && pendingShot && arrow.active && !resolvedSent) {
        arrow.vx += gameState.wind * dt;
        arrow.vy += ARCHER_GRAVITY * dt;
        arrow.x += arrow.vx * dt;
        arrow.y += arrow.vy * dt;
        trail.push({ x: arrow.x, y: arrow.y });

        const [p0, p1] = gameState.rotationOrder;
        const oppId = pendingShot.shooterId === p0 ? p1 : p0;
        const opp = gameState.fighters[oppId];

        let hitResult: 'head' | 'body' | 'shield' | 'miss' | null = null;
        if (opp) {
          const headDist = Math.hypot(arrow.x - opp.x, arrow.y - (opp.y - 44));
          const bodyDist = Math.hypot(arrow.x - opp.x, arrow.y - (opp.y - 24));
          const shieldX = opp.x + (opp.x > ARCHER_W / 2 ? -18 : 18);
          const shieldDist = Math.hypot(arrow.x - shieldX, arrow.y - (opp.y - 28));

          if (opp.shieldHp > 0 && shieldDist < 15) hitResult = 'shield';
          else if (headDist < 12) hitResult = 'head';
          else if (bodyDist < 17) hitResult = 'body';
        }

        if (!hitResult && (arrow.y >= ARCHER_H - 20 || arrow.x < -20 || arrow.x > ARCHER_W + 20)) {
          hitResult = 'miss';
        }

        if (hitResult) {
          arrow.active = false;
          resolvedSent = true;
          if (hitResult === 'miss') sound.playTick();
          else sound.playCatchSuccess();

          if (isHost) {
            const finalHit = hitResult;
            const shooterId = pendingShot.shooterId;
            window.setTimeout(() => {
              void mutateRoomState<ArcherGameState>((curr) => {
                const gs = curr.gameState;
                if (!gs || gs.phase !== 'flying') return null;
                const names: Record<string, string> = {};
                Object.values(curr.players || {}).forEach((p) => {
                  names[p.id] = p.name;
                });
                const resolved = resolveArcherImpact(gs, shooterId, finalHit, names);
                const nextPlayers = { ...curr.players };
                if (
                  resolved.phase === 'finished' &&
                  resolved.winnerId &&
                  resolved.winnerId !== 'tie'
                ) {
                  const wId = resolved.winnerId;
                  if (nextPlayers[wId]) {
                    nextPlayers[wId] = {
                      ...nextPlayers[wId],
                      score: (nextPlayers[wId].score ?? 0) + 25,
                    };
                  }
                }
                return {
                  ...curr,
                  players: nextPlayers,
                  gameState: resolved,
                };
              });
            }, 260);
          }
        }
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        ctx.clearRect(0, 0, ARCHER_W, ARCHER_H);

        // Sky & Meadow
        const sky = ctx.createLinearGradient(0, 0, 0, ARCHER_H);
        sky.addColorStop(0, '#E0F2FE');
        sky.addColorStop(1, '#FFFDF8');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, ARCHER_W, ARCHER_H);

        ctx.fillStyle = '#2E6F40';
        ctx.fillRect(0, ARCHER_H - 22, ARCHER_W, 22);

        // Fighters + Platforms + Stickmen + Bows
        const activeId = gameState.rotationOrder[gameState.currentTurnIdx];
        for (const f of Object.values(gameState.fighters)) {
          const isLeft = f.x < ARCHER_W / 2;
          // Wooden pillar platform
          ctx.fillStyle = '#7C4A2D';
          ctx.fillRect(f.x - 28, f.y, 56, ARCHER_H - 22 - f.y);
          ctx.strokeStyle = '#1E2433';
          ctx.lineWidth = 2;
          ctx.strokeRect(f.x - 28, f.y, 56, ARCHER_H - 22 - f.y);

          // Stickman Body
          ctx.strokeStyle = f.color;
          ctx.lineWidth = 4;
          ctx.lineCap = 'round';
          // Legs
          ctx.beginPath();
          ctx.moveTo(f.x, f.y - 16);
          ctx.lineTo(f.x - 9, f.y);
          ctx.moveTo(f.x, f.y - 16);
          ctx.lineTo(f.x + 9, f.y);
          // Torso
          ctx.moveTo(f.x, f.y - 16);
          ctx.lineTo(f.x, f.y - 36);
          ctx.stroke();

          // Head
          ctx.beginPath();
          ctx.arc(f.x, f.y - 44, 8.5, 0, Math.PI * 2);
          ctx.fillStyle = '#FFFDF8';
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = f.color;
          ctx.stroke();

          // Wooden Shield
          if (f.shieldHp > 0) {
            const sx = f.x + (isLeft ? 18 : -18);
            ctx.strokeStyle = '#9B6B0D';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(sx, f.y - 38);
            ctx.lineTo(sx, f.y - 16);
            ctx.stroke();
          }

          // Bow + Trajectory dots if active player
          if (f.id === activeId && gameState.phase === 'aim') {
            const aimRad = ((f.id === profile.id ? angleDeg : isLeft ? 40 : 140) * Math.PI) / 180;
            const bowX = f.x + Math.cos(aimRad) * 14;
            const bowY = f.y - 32 - Math.sin(aimRad) * 14;

            ctx.strokeStyle = '#9B6B0D';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(f.x, f.y - 32, 16, -aimRad - 0.9, -aimRad + 0.9);
            ctx.stroke();

            if (f.id === profile.id) {
              const { vx, vy } = spawnArrowVelocity(angleDeg, power);
              ctx.fillStyle = 'rgba(30, 58, 95, 0.45)';
              for (let step = 1; step <= 7; step++) {
                const t = step * 0.09;
                const px = bowX + vx * t + 0.5 * gameState.wind * t * t;
                const py = bowY + vy * t + 0.5 * ARCHER_GRAVITY * t * t;
                ctx.beginPath();
                ctx.arc(px, py, 2.6, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }
        }

        // Flying Arrow & Trail
        if (trail.length > 1) {
          ctx.beginPath();
          trail.slice(-16).forEach((pt, i) => {
            if (i === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          });
          ctx.strokeStyle = 'rgba(200, 75, 49, 0.35)';
          ctx.lineWidth = 2;
          ctx.stroke();
        }

        if (arrow.active) {
          ctx.save();
          ctx.translate(arrow.x, arrow.y);
          ctx.rotate(Math.atan2(arrow.vy, arrow.vx));
          ctx.strokeStyle = '#1E2433';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-14, 0);
          ctx.lineTo(12, 0);
          ctx.stroke();
          ctx.fillStyle = '#C84B31';
          ctx.beginPath();
          ctx.moveTo(14, 0);
          ctx.lineTo(7, -4);
          ctx.lineTo(7, 4);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }

      if (phase === 'flying') {
        rafId = window.requestAnimationFrame(frame);
      }
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [gameState, phase, pendingShot, angleDeg, power, isHost, mutateRoomState, profile.id, sound]);

  const toCanvasFromClient = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * ARCHER_W,
      y: ((clientY - rect.top) / rect.height) * ARCHER_H,
    };
  }, []);

  const updateAimFromClient = useCallback(
    (clientX: number, clientY: number) => {
      if (!dragOriginRef.current || !isDraggingRef.current) return;
      const pt = toCanvasFromClient(clientX, clientY);
      if (!pt) return;

      // Support both pull-back sling AND drag-forward near screen edges cleanly
      const rawDx = pt.x - dragOriginRef.current.x;
      const rawDy = pt.y - dragOriginRef.current.y;
      const dist = Math.hypot(rawDx, rawDy);
      if (dist < 6) return;

      const isLeft = isLeftTurnRef.current;
      // Pull-back feels natural toward opposite side; if pulling past screen edge toward enemy, aim directly
      const isPullingBack = isLeft ? rawDx <= 6 : rawDx >= -6;
      const aimDx = isPullingBack ? -rawDx : rawDx;
      const aimDy = isPullingBack ? rawDy : -rawDy;

      const rad = Math.atan2(aimDy, aimDx);
      const rawDeg = Math.round((rad * 180) / Math.PI);
      const clampedDeg = isLeft
        ? Math.max(12, Math.min(82, rawDeg))
        : Math.max(98, Math.min(168, rawDeg < 0 ? 180 + rawDeg : rawDeg));
      const pow = Math.max(25, Math.min(100, Math.round((dist / 100) * 100)));

      angleRef.current = clampedDeg;
      powerRef.current = pow;
      setAngleDeg(clampedDeg);
      setPower(pow);
    },
    [toCanvasFromClient]
  );

  const finishBowRelease = useCallback(() => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    dragOriginRef.current = null;
    void looseArrow(angleRef.current, powerRef.current);
  }, [looseArrow]);

  useEffect(() => {
    const onWinMove = (e: PointerEvent) => updateAimFromClient(e.clientX, e.clientY);
    const onWinTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        updateAimFromClient(e.touches[0].clientX, e.touches[0].clientY);
      }
    };
    const onWinEnd = () => finishBowRelease();

    window.addEventListener('pointermove', onWinMove);
    window.addEventListener('pointerup', onWinEnd);
    window.addEventListener('pointercancel', onWinEnd);
    window.addEventListener('touchmove', onWinTouchMove, { passive: true });
    window.addEventListener('touchend', onWinEnd);
    window.addEventListener('touchcancel', onWinEnd);
    return () => {
      window.removeEventListener('pointermove', onWinMove);
      window.removeEventListener('pointerup', onWinEnd);
      window.removeEventListener('pointercancel', onWinEnd);
      window.removeEventListener('touchmove', onWinTouchMove);
      window.removeEventListener('touchend', onWinEnd);
      window.removeEventListener('touchcancel', onWinEnd);
    };
  }, [updateAimFromClient, finishBowRelease]);

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!gameState || gameState.phase !== 'aim') return;
    if (gameState.rotationOrder[gameState.currentTurnIdx] !== profile.id) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Window fallback listeners handle release everywhere
    }
    const isLeft = gameState.currentTurnIdx === 0;
    isLeftTurnRef.current = isLeft;
    angleRef.current = isLeft ? 40 : 140;
    powerRef.current = 68;
    setAngleDeg(angleRef.current);
    setPower(powerRef.current);

    dragOriginRef.current = toCanvasFromClient(e.clientX, e.clientY) ?? {
      x: isLeft ? 52 : ARCHER_W - 52,
      y: ARCHER_H - 96,
    };
    isDraggingRef.current = true;
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    updateAimFromClient(e.clientX, e.clientY);
  };

  const handlePointerUp = () => {
    finishBowRelease();
  };

  const handleNextMatch = async (rotate: boolean) => {
    if (!isHost || !gameState) return;
    sound.playPaperRustle();
    await mutateRoomState<ArcherGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs) return null;
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      const nextRotation = rotate
        ? rotateQueueForNextMatch(gs.rotationOrder, gs.winnerId)
        : [gs.rotationOrder[1], gs.rotationOrder[0], ...gs.rotationOrder.slice(2)];
      return {
        ...curr,
        gameState: createInitialArcherState(ordered, gs.settings, nextRotation, gs.matchScores),
      };
    });
  };

  const handleBackToLobby = async () => {
    if (!isHost) return;
    await mutateRoomState((curr) => ({
      ...curr,
      status: 'lobby',
      gameState: null,
    }));
  };

  if (!room || !gameState) return null;

  const [p0Id, p1Id] = gameState.rotationOrder;
  const p0 = playerMap[p0Id];
  const p1 = playerMap[p1Id];
  const f0 = gameState.fighters[p0Id];
  const f1 = gameState.fighters[p1Id];
  const isParticipant = profile.id === p0Id || profile.id === p1Id;
  const isMyTurn =
    gameState.phase === 'aim' &&
    gameState.rotationOrder[gameState.currentTurnIdx] === profile.id;

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-64px)] w-full max-w-6xl flex-col gap-3 px-3 py-3 sm:px-4">
      <div className="paper-card flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-lg bg-[#EEF4FB] px-2.5 py-1 text-xs font-extrabold text-[#1E3A5F]">
            <Wind className="h-3.5 w-3.5" />
            Wind: {gameState.wind === 0 ? 'Calm' : gameState.wind > 0 ? `${gameState.wind} →` : `← ${Math.abs(gameState.wind)}`}
          </span>
          <span className="text-xs font-bold text-[#1E3A5F]">{gameState.lastAction}</span>
        </div>

        <div className="flex items-center gap-2">
          {!isParticipant && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF5E2] px-2.5 py-1 text-[11px] font-bold text-[#9B6B0D]">
              <Eye className="h-3.5 w-3.5" /> Spectator
            </span>
          )}
          {isHost && (
            <button
              type="button"
              onClick={handleBackToLobby}
              className="min-h-[38px] rounded-xl border border-[#E2DCD0] bg-white px-2.5 py-1 text-xs font-bold text-[#64748B]"
            >
              Lobby
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="flex flex-col gap-3 lg:col-span-8">
          <div className="grid grid-cols-2 gap-2">
            {[
              { pl: p0, f: f0, idx: 0 },
              { pl: p1, f: f1, idx: 1 },
            ].map(({ pl, f, idx }) => {
              const av = getAvatarMeta(pl?.avatar || 'chaya');
              const active =
                gameState.phase !== 'finished' && gameState.currentTurnIdx === idx;
              return (
                <div
                  key={pl?.id ?? idx}
                  className={`flex items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 ${
                    active
                      ? 'border-[#2E6F40] bg-[#E8F3EB] shadow-sm'
                      : 'border-[#E2DCD0] bg-white'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-base ${av.bgClass}`}
                    >
                      {av.emoji}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-extrabold text-[#1E3A5F]">
                        {pl?.name ?? `Archer ${idx + 1}`}
                      </div>
                      <div className="text-[11px] font-bold text-[#9B6B0D]">
                        🛡️ Shield: {f?.shieldHp ?? 0}
                      </div>
                    </div>
                  </div>
                  <span className="font-display text-lg font-black text-[#C84B31]">
                    {f?.hp ?? 0} HP
                  </span>
                </div>
              );
            })}
          </div>

          <div className="paper-card flex flex-col items-center gap-3 p-2.5 sm:p-4">
            <canvas
              ref={canvasRef}
              width={ARCHER_W}
              height={ARCHER_H}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{ touchAction: 'none', userSelect: 'none', overscrollBehaviorX: 'none' }}
              className="aspect-[640/340] w-full max-w-[640px] rounded-2xl border-2 border-[#1E3A5F]/20 shadow-inner touch-none cursor-crosshair"
            />

            {isMyTurn && (
              <div className="w-full max-w-[640px] space-y-2.5 rounded-2xl border border-[#E2DCD0] bg-[#FAF6EE] p-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <div className="mb-1 flex justify-between text-xs font-bold text-[#1E3A5F]">
                      <span>Bow Angle</span>
                      <span className="font-mono">{angleDeg}°</span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={170}
                      value={angleDeg}
                      onChange={(e) => setAngleDeg(Number(e.target.value))}
                      className="h-3 w-full accent-[#1E3A5F]"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-xs font-bold text-[#1E3A5F]">
                      <span>Draw Power</span>
                      <span className="font-mono text-[#C84B31]">{power}%</span>
                    </div>
                    <input
                      type="range"
                      min={20}
                      max={100}
                      value={power}
                      onChange={(e) => setPower(Number(e.target.value))}
                      className="h-3 w-full accent-[#C84B31]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#64748B]">
                    Pull back on canvas to shoot, or dial sliders &amp; tap Fire!
                  </span>
                  <button
                    type="button"
                    onClick={() => void looseArrow(angleDeg, power)}
                    className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl bg-[#C84B31] px-5 py-2 font-display text-sm font-black text-white shadow-md hover:bg-[#B23E26] active:scale-95"
                  >
                    <Target className="h-4 w-4" />
                    LOOSE ARROW!
                  </button>
                </div>
              </div>
            )}
          </div>

          {gameState.phase === 'finished' && (
            <div className="paper-card space-y-3 border-2 border-[#2E6F40]/40 bg-[#F4FAF5] p-4 text-center">
              <h3 className="font-display text-lg font-extrabold text-[#1E3A5F]">
                {gameState.lastAction}
              </h3>

              {isHost ? (
                <div className="flex flex-wrap justify-center gap-2">
                  {gameState.rotationOrder.length > 2 && (
                    <button
                      type="button"
                      onClick={() => void handleNextMatch(true)}
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[#2E6F40] px-4 py-2.5 text-xs font-extrabold text-white shadow"
                    >
                      <Users className="h-4 w-4" /> Rotate Challenger
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="instant-rematch-btn"
                    onClick={() => void handleNextMatch(false)}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[#1E3A5F] px-4 py-2.5 text-xs font-extrabold text-white shadow"
                  >
                    <RotateCcw className="h-4 w-4" /> വീണ്ടും കളിക്കാം 🔁 (Rematch)
                  </button>
                  <button
                    type="button"
                    onClick={handleBackToLobby}
                    className="min-h-[48px] rounded-2xl border border-[#CBD5E1] bg-white px-4 py-2.5 text-xs font-bold text-[#475569]"
                  >
                    Back to Lobby
                  </button>
                </div>
              ) : (
                <p className="text-xs font-semibold text-[#64748B]">
                  Waiting for Host to start the next duel...
                </p>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3 lg:col-span-4">
          <ScoreboardDrawer />
          <ReactionBar />
          <MiniChat compact />
        </div>
      </div>
    </div>
  );
}
