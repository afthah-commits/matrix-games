import confetti from 'canvas-confetti';
import { Eye, MessageSquare, RotateCcw, Target, Users, Wind } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { BoardThemeButton } from '../../components/room/BoardThemeButton';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { getAvatarMeta } from '../../utils/avatars';
import { useBoardTheme } from '../../utils/boardThemes';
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
  const { themeId, theme, cycleTheme } = useBoardTheme();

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
  const [showDrawer, setShowDrawer] = useState(false);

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
      navigator.vibrate?.([45, 25, 65]);
      confetti({ particleCount: 70, spread: 65, origin: { y: 0.7 } });
    }
  }, [phase, sound]);

  const looseArrow = useCallback(
    async (ang: number, pow: number, actorId?: string) => {
      const pid = actorId ?? profile.id;
      sound.playHockeyHit();
      if (!actorId) navigator.vibrate?.(15);
      await mutateRoomState<ArcherGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'aim') return null;
        if ((gs.rotationOrder || [])[gs.currentTurnIdx] !== pid) return null;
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
    ? (gameState.rotationOrder || [])[gameState.currentTurnIdx]
    : null;
  const activePlayer = activePlayerId ? playerMap[activePlayerId] : undefined;

  useEffect(() => {
    if (!isHost || phase !== 'aim' || !activePlayer?.isBot || !gameState) return;
    const delayMs = 1100 + (turnIdx % 3) * 180;
    const timer = window.setTimeout(() => {
      const shot = pickArcherBotShot(gameState);
      void looseArrow(shot.angleDeg, shot.power, activePlayer.id);
    }, delayMs);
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
      const shooter = gameState.fighters?.[pendingShot.shooterId];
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
        arrow.vx += (gameState.wind ?? 0) * dt;
        arrow.vy += ARCHER_GRAVITY * dt;
        arrow.x += arrow.vx * dt;
        arrow.y += arrow.vy * dt;
        trail.push({ x: arrow.x, y: arrow.y });

        const [p0 = '', p1 = ''] = gameState.rotationOrder || [];
        const oppId = pendingShot.shooterId === p0 ? p1 : p0;
        const opp = gameState.fighters?.[oppId];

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
          if (hitResult === 'miss') {
            sound.playTick();
          } else {
            sound.playCatchSuccess();
            navigator.vibrate?.(40);
          }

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

        const sky = ctx.createLinearGradient(0, 0, 0, ARCHER_H);
        if (themeId === 'neon') {
          sky.addColorStop(0, '#0f172a');
          sky.addColorStop(1, '#1e1b4b');
        } else if (themeId === 'wood') {
          sky.addColorStop(0, '#FDE68A');
          sky.addColorStop(1, '#FFFBEB');
        } else {
          sky.addColorStop(0, '#E0F2FE');
          sky.addColorStop(1, '#FFFDF8');
        }
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, ARCHER_W, ARCHER_H);

        ctx.fillStyle =
          themeId === 'neon' ? '#0891b2' : themeId === 'wood' ? '#92400e' : '#2E6F40';
        ctx.fillRect(0, ARCHER_H - 22, ARCHER_W, 22);

        const activeId = (gameState.rotationOrder || [])[gameState.currentTurnIdx];
        for (const f of Object.values(gameState.fighters || {})) {
          const isLeft = f.x < ARCHER_W / 2;
          ctx.fillStyle = '#7C4A2D';
          ctx.fillRect(f.x - 28, f.y, 56, ARCHER_H - 22 - f.y);
          ctx.strokeStyle = '#1E2433';
          ctx.lineWidth = 2;
          ctx.strokeRect(f.x - 28, f.y, 56, ARCHER_H - 22 - f.y);

          ctx.strokeStyle = themeId === 'neon' ? '#38bdf8' : f.color;
          ctx.lineWidth = 4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(f.x, f.y - 16);
          ctx.lineTo(f.x - 9, f.y);
          ctx.moveTo(f.x, f.y - 16);
          ctx.lineTo(f.x + 9, f.y);
          ctx.moveTo(f.x, f.y - 16);
          ctx.lineTo(f.x, f.y - 36);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(f.x, f.y - 44, 8.5, 0, Math.PI * 2);
          ctx.fillStyle = '#FFFDF8';
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = themeId === 'neon' ? '#38bdf8' : f.color;
          ctx.stroke();

          if (f.shieldHp > 0) {
            const sx = f.x + (isLeft ? 18 : -18);
            ctx.strokeStyle = '#9B6B0D';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(sx, f.y - 38);
            ctx.lineTo(sx, f.y - 16);
            ctx.stroke();
          }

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
              ctx.fillStyle =
                themeId === 'neon' ? 'rgba(56, 189, 248, 0.75)' : 'rgba(30, 58, 95, 0.45)';
              for (let step = 1; step <= 7; step++) {
                const t = step * 0.09;
                const px = bowX + vx * t + 0.5 * (gameState.wind ?? 0) * t * t;
                const py = bowY + vy * t + 0.5 * ARCHER_GRAVITY * t * t;
                ctx.beginPath();
                ctx.arc(px, py, 2.6, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }
        }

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
          ctx.strokeStyle = themeId === 'neon' ? '#e2e8f0' : '#1E2433';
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
  }, [gameState, phase, pendingShot, angleDeg, power, isHost, mutateRoomState, profile.id, sound, themeId]);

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

      const rawDx = pt.x - dragOriginRef.current.x;
      const rawDy = pt.y - dragOriginRef.current.y;
      const dist = Math.hypot(rawDx, rawDy);
      if (dist < 6) return;

      const isLeft = isLeftTurnRef.current;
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
    if ((gameState.rotationOrder || [])[gameState.currentTurnIdx] !== profile.id) return;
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
      const order = gs.rotationOrder || [];
      const nextRotation = rotate
        ? rotateQueueForNextMatch(order, gs.winnerId)
        : [order[1], order[0], ...order.slice(2)];
      return {
        ...curr,
        gameState: createInitialArcherState(
          ordered,
          gs.settings,
          nextRotation,
          gs.matchScores || {}
        ),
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

  const rotationOrder = gameState.rotationOrder || [];
  const [p0Id, p1Id] = rotationOrder;
  const p0 = playerMap[p0Id];
  const p1 = playerMap[p1Id];
  const f0 = gameState.fighters?.[p0Id];
  const f1 = gameState.fighters?.[p1Id];
  const isParticipant = profile.id === p0Id || profile.id === p1Id;
  const isMyTurn =
    gameState.phase === 'aim' && rotationOrder[gameState.currentTurnIdx] === profile.id;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 sm:gap-3">
      <div className="paper-card flex flex-wrap items-center justify-between gap-1.5 px-2.5 py-1.5 sm:px-4 sm:py-2">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          {isHost && (
            <button
              type="button"
              onClick={handleBackToLobby}
              className="min-h-[34px] rounded-xl border border-[#E2DCD0] bg-white px-2 py-0.5 text-xs font-bold text-[#64748B]"
            >
              Lobby
            </button>
          )}
          <span className="inline-flex items-center gap-1 rounded-lg bg-[#EEF4FB] px-2 py-0.5 text-[11px] font-extrabold text-[#1E3A5F]">
            <Wind className="h-3 w-3" />
            {gameState.wind === 0
              ? 'ശാന്തം'
              : gameState.wind > 0
                ? `${gameState.wind} →`
                : `← ${Math.abs(gameState.wind)}`}
          </span>
          <span className="truncate text-[11px] font-bold text-[#1E3A5F] sm:text-xs">
            {gameState.lastAction}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {!isParticipant && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF5E2] px-2 py-0.5 text-[10px] font-bold text-[#9B6B0D]">
              <Eye className="h-3 w-3" /> കാഴ്ചക്കാർ
            </span>
          )}
          <BoardThemeButton
            themeId={themeId}
            theme={theme}
            onCycle={() => {
              sound.playPop();
              cycleTheme();
            }}
          />
          <button
            type="button"
            onClick={() => setShowDrawer((v) => !v)}
            className={`inline-flex min-h-[34px] items-center gap-1 rounded-xl border px-2 py-0.5 text-xs font-bold lg:hidden ${
              showDrawer
                ? 'border-[#1E2433] bg-[#1E2433] text-white'
                : 'border-[#E2DCD0] bg-white text-[#1E3A5F]'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            ചാറ്റ്
          </button>
        </div>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-2 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-2 sm:gap-3 lg:col-span-8">
          <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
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
                  className={`flex min-w-0 items-center justify-between gap-1.5 rounded-xl border px-2 py-1.5 sm:rounded-2xl sm:px-3 sm:py-2 ${
                    active
                      ? 'border-[#2E6F40] bg-[#E8F3EB] shadow-sm'
                      : 'border-[#E2DCD0] bg-white'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-sm sm:h-8 sm:w-8 ${av.bgClass}`}
                    >
                      {av.emoji}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-[11px] font-extrabold text-[#1E3A5F] sm:text-xs">
                        {pl?.name?.split(' ')[0] ?? `Archer ${idx + 1}`}
                      </div>
                      <div className="text-[10px] font-bold text-[#9B6B0D]">
                        🛡️ {f?.shieldHp ?? 0}
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 font-display text-sm font-black text-[#C84B31] sm:text-lg">
                    {f?.hp ?? 0} HP
                  </span>
                </div>
              );
            })}
          </div>

          <div className="paper-card flex flex-col items-center gap-2 p-2 sm:gap-3 sm:p-3.5">
            <canvas
              ref={canvasRef}
              data-testid="archer-canvas"
              width={ARCHER_W}
              height={ARCHER_H}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{ touchAction: 'none', userSelect: 'none', overscrollBehavior: 'none' }}
              className="aspect-[640/340] w-full max-w-[360px] cursor-crosshair rounded-xl border-2 border-[#1E3A5F]/20 shadow-inner touch-none sm:max-w-[600px] sm:rounded-2xl"
            />

            {isMyTurn ? (
              <div className="w-full max-w-[600px] space-y-2 rounded-xl border border-[#E2DCD0] bg-[#FAF6EE] p-2 sm:rounded-2xl sm:p-3">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <div className="mb-0.5 flex justify-between text-[11px] font-bold text-[#1E3A5F]">
                      <span>വില്ല് കോൺ</span>
                      <span className="font-mono">{angleDeg}°</span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={170}
                      value={angleDeg}
                      onChange={(e) => setAngleDeg(Number(e.target.value))}
                      className="h-2.5 w-full accent-[#1E3A5F] touch-none"
                    />
                  </div>
                  <div>
                    <div className="mb-0.5 flex justify-between text-[11px] font-bold text-[#1E3A5F]">
                      <span>വലി</span>
                      <span className="font-mono text-[#C84B31]">{power}%</span>
                    </div>
                    <input
                      type="range"
                      min={20}
                      max={100}
                      value={power}
                      onChange={(e) => setPower(Number(e.target.value))}
                      className="h-2.5 w-full accent-[#C84B31] touch-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#64748B]">
                    വില്ല് പിന്നോട്ട് വലിച്ച് വിടൂ, അല്ലെങ്കിൽ തൊടൂ!
                  </span>
                  <button
                    type="button"
                    data-testid="archer-fire-btn"
                    onClick={() => void looseArrow(angleDeg, power)}
                    className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#C84B31] px-4 py-1.5 font-display text-xs font-black text-white shadow-md hover:bg-[#B23E26] active:scale-95 sm:text-sm"
                  >
                    <Target className="h-3.5 w-3.5" />
                    അമ്പെയ്യാം 🏹
                  </button>
                </div>
              </div>
            ) : (
              <div className="w-full max-w-[600px] rounded-xl bg-[#E7F0FA] px-3 py-2 text-center text-xs font-bold text-[#1D4E89]">
                {gameState.phase === 'flying'
                  ? '🏹 അമ്പ് പറക്കുന്നു...'
                  : `⏳ ${activePlayer?.name || 'Player'} അമ്പെയ്യുന്നു...`}
              </div>
            )}
          </div>

          {gameState.phase === 'finished' && (
            <div className="paper-card space-y-2.5 border-2 border-[#2E6F40]/40 bg-[#F4FAF5] p-3.5 text-center sm:p-4">
              <h3 className="font-display text-lg font-extrabold text-[#1E3A5F]">
                {gameState.lastAction}
              </h3>

              {isHost ? (
                <div className="flex flex-wrap justify-center gap-2">
                  {rotationOrder.length > 2 && (
                    <button
                      type="button"
                      onClick={() => void handleNextMatch(true)}
                      className="inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-[#2E6F40] px-4 py-2 text-xs font-extrabold text-white shadow"
                    >
                      <Users className="h-4 w-4" /> അടുത്ത ആൾ
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="instant-rematch-btn"
                    onClick={() => void handleNextMatch(false)}
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-[#1E3A5F] px-4 py-2 text-xs font-extrabold text-white shadow"
                  >
                    <RotateCcw className="h-4 w-4" /> വീണ്ടും കളിക്കാം 🔁 (Rematch)
                  </button>
                  <button
                    type="button"
                    onClick={handleBackToLobby}
                    className="min-h-[46px] rounded-2xl border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-bold text-[#475569]"
                  >
                    Back to Lobby
                  </button>
                </div>
              ) : (
                <p className="text-xs font-semibold text-[#64748B]">
                  അടുത്ത കളിക്കായി ഹോസ്റ്റിനെ കാത്തിരിക്കുന്നു...
                </p>
              )}
            </div>
          )}

          <ReactionBar />
        </div>

        <div
          className={`${showDrawer ? 'flex' : 'hidden'} min-w-0 flex-col gap-3 lg:col-span-4 lg:flex`}
        >
          <ScoreboardDrawer />
          <MiniChat compact />
        </div>
      </div>
    </div>
  );
}
