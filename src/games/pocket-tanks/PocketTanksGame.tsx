import confetti from 'canvas-confetti';
import { Eye, Flame, RotateCcw, Users, Wind } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  AMMO_META,
  GRAVITY,
  TERRAIN_STEP,
  WORLD_H,
  WORLD_W,
  carveTerrainCrater,
  createInitialTanksState,
  getTerrainY,
  pickTankBotShot,
  resolveTankShotOutcome,
  spawnShotProjectiles,
} from './engine';
import type { PocketTanksGameState, TankAmmoType } from './types';

interface ExplosionRing {
  x: number;
  y: number;
  maxR: number;
  life: number;
}

interface FloatingDmg {
  x: number;
  y: number;
  text: string;
  life: number;
}

const AMMO_LIST: TankAmmoType[] = ['standard', 'triple', 'mega', 'bouncer'];

export function PocketTanksGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();

  const gameState = room?.gameState as PocketTanksGameState | null | undefined;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [angleDeg, setAngleDeg] = useState(45);
  const [power, setPower] = useState(65);
  const [ammo, setAmmo] = useState<TankAmmoType>('standard');

  const animShotIdRef = useRef<number>(0);
  const liveHeightMapRef = useRef<number[]>([]);
  const explosionsRef = useRef<ExplosionRing[]>([]);
  const popupsRef = useRef<FloatingDmg[]>([]);
  const shakeRef = useRef<number>(0);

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
    if (gameState && gameState.phase !== 'firing') {
      liveHeightMapRef.current = [...gameState.heightMap];
    }
  }, [gameState]);

  useEffect(() => {
    if (phase === 'finished') {
      sound.playFanfare();
      confetti({ particleCount: 70, spread: 65, origin: { y: 0.7 } });
    }
  }, [phase, sound]);

  const fireShot = useCallback(
    async (ang: number, pow: number, selectedAmmo: TankAmmoType, actorId?: string) => {
      const pid = actorId ?? profile.id;
      sound.playCannonHit();
      await mutateRoomState<PocketTanksGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'aim') return null;
        if (gs.rotationOrder[gs.currentTurnIdx] !== pid) return null;
        return {
          ...curr,
          gameState: {
            ...gs,
            phase: 'firing',
            pendingShot: {
              shotId: Date.now(),
              shooterId: pid,
              angleDeg: ang,
              power: pow,
              ammo: selectedAmmo,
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
      const botShot = pickTankBotShot(gameState);
      void fireShot(botShot.angleDeg, botShot.power, botShot.ammo, activePlayer.id);
    }, getBotThinkDelayMs(turnIdx ?? 0));
    return () => window.clearTimeout(timer);
  }, [isHost, phase, turnIdx, activePlayer, gameState, fireShot]);

  // 60fps Canvas Render & Projectile Animation Loop
  useEffect(() => {
    if (!gameState) return;

    const projectiles =
      phase === 'firing' && pendingShot && animShotIdRef.current !== pendingShot.shotId
        ? (() => {
            animShotIdRef.current = pendingShot.shotId;
            liveHeightMapRef.current = [...gameState.heightMap];
            const shooter = gameState.tanks[pendingShot.shooterId];
            return shooter
              ? spawnShotProjectiles(
                  shooter,
                  pendingShot.angleDeg,
                  pendingShot.power,
                  pendingShot.ammo
                )
              : [];
          })()
        : [];

    const trailPoints: Array<{ x: number; y: number; life: number }> = [];
    const impacts: Array<{ x: number; y: number; ammo: TankAmmoType }> = [];
    let resolvedSent = false;
    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.004, (now - lastTime) / 1000));
      lastTime = now;

      if (phase === 'firing' && pendingShot && !resolvedSent) {
        for (const pr of projectiles) {
          if (!pr.alive) continue;
          pr.vx += gameState.wind * dt;
          pr.vy += GRAVITY * dt;
          pr.x += pr.vx * dt;
          pr.y += pr.vy * dt;

          trailPoints.push({ x: pr.x, y: pr.y, life: 0.45 });

          if (pr.x < 0 || pr.x > WORLD_W) {
            if (pr.bouncesLeft > 0) {
              pr.bouncesLeft -= 1;
              pr.vx *= -0.75;
              pr.x = Math.max(2, Math.min(WORLD_W - 2, pr.x));
            } else {
              pr.alive = false;
            }
            continue;
          }

          if (pr.y > WORLD_H + 20) {
            pr.alive = false;
            continue;
          }

          const groundY = getTerrainY(liveHeightMapRef.current, pr.x);
          const hitTank = Object.values(gameState.tanks).some(
            (t) =>
              Math.hypot(t.x - pr.x, t.y - 8 - pr.y) < 16 &&
              t.id !== pendingShot.shooterId
          );

          if (hitTank || pr.y >= groundY) {
            if (pr.bouncesLeft > 0 && !hitTank) {
              pr.bouncesLeft -= 1;
              pr.y = groundY - 2;
              pr.vy = -Math.abs(pr.vy) * 0.62;
              pr.vx *= 0.82;
              sound.playPop();
            } else {
              pr.alive = false;
              const meta = AMMO_META[pr.ammo];
              const impY = hitTank ? pr.y : groundY;
              impacts.push({ x: pr.x, y: impY, ammo: pr.ammo });
              liveHeightMapRef.current = carveTerrainCrater(
                liveHeightMapRef.current,
                pr.x,
                impY,
                meta.craterR
              );
              explosionsRef.current.push({
                x: pr.x,
                y: impY,
                maxR: meta.blastR,
                life: 0.45,
              });
              shakeRef.current = Math.min(14, meta.blastR * 0.28);
              sound.playBombSplat();

              for (const t of Object.values(gameState.tanks)) {
                const d = Math.hypot(t.x - pr.x, t.y - 8 - impY);
                if (d <= meta.blastR) {
                  const dmg = Math.max(
                    4,
                    Math.round(meta.maxDmg * (1 - d / (meta.blastR * 1.15)))
                  );
                  popupsRef.current.push({
                    x: t.x,
                    y: t.y - 26,
                    text: `-${dmg}`,
                    life: 1.0,
                  });
                }
              }
            }
          }
        }

        const anyAlive = projectiles.some((p) => p.alive);
        if (!anyAlive && !resolvedSent) {
          resolvedSent = true;
          if (isHost) {
            const finalMap = [...liveHeightMapRef.current];
            const finalImpacts = [...impacts];
            const shotSnapshot = { ...pendingShot };

            window.setTimeout(() => {
              void mutateRoomState<PocketTanksGameState>((curr) => {
                const gs = curr.gameState;
                if (!gs || gs.phase !== 'firing') return null;
                const names: Record<string, string> = {};
                Object.values(curr.players || {}).forEach((p) => {
                  names[p.id] = p.name;
                });
                const resolved = resolveTankShotOutcome(
                  gs,
                  finalMap,
                  finalImpacts,
                  shotSnapshot.shooterId,
                  shotSnapshot.angleDeg,
                  shotSnapshot.power,
                  shotSnapshot.ammo,
                  names
                );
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
            }, 350);
          }
        }
      }

      // Decay VFX
      shakeRef.current *= Math.pow(0.02, dt);
      explosionsRef.current = explosionsRef.current
        .map((ex) => ({ ...ex, life: ex.life - dt }))
        .filter((ex) => ex.life > 0);
      popupsRef.current = popupsRef.current
        .map((pp) => ({ ...pp, y: pp.y - 24 * dt, life: pp.life - dt }))
        .filter((pp) => pp.life > 0);

      for (let i = trailPoints.length - 1; i >= 0; i--) {
        trailPoints[i].life -= dt;
        if (trailPoints[i].life <= 0) trailPoints.splice(i, 1);
      }

      // Render World
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        ctx.save();
        ctx.clearRect(0, 0, WORLD_W, WORLD_H);
        const sx = (Math.random() - 0.5) * shakeRef.current;
        const sy = (Math.random() - 0.5) * shakeRef.current;
        ctx.translate(sx, sy);

        // Sky
        const skyGrad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
        skyGrad.addColorStop(0, '#DBEAFE');
        skyGrad.addColorStop(1, '#FEF9C3');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(-15, -15, WORLD_W + 30, WORLD_H + 30);

        // Rolling Hills Terrain
        const hMap =
          liveHeightMapRef.current.length > 0
            ? liveHeightMapRef.current
            : gameState.heightMap;
        ctx.beginPath();
        ctx.moveTo(0, WORLD_H);
        hMap.forEach((yVal, idx) => {
          ctx.lineTo(idx * TERRAIN_STEP, yVal);
        });
        ctx.lineTo(WORLD_W, WORLD_H);
        ctx.closePath();
        ctx.fillStyle = '#5C4033';
        ctx.fill();

        // Lush Grass Top Stroke
        ctx.beginPath();
        hMap.forEach((yVal, idx) => {
          if (idx === 0) ctx.moveTo(0, yVal);
          else ctx.lineTo(idx * TERRAIN_STEP, yVal);
        });
        ctx.lineWidth = 7;
        ctx.strokeStyle = '#2E6F40';
        ctx.stroke();

        // Draw Tanks
        const activeId = gameState.rotationOrder[gameState.currentTurnIdx];
        for (const t of Object.values(gameState.tanks)) {
          const yGround = getTerrainY(hMap, t.x);
          const isMyActive =
            t.id === profile.id && gameState.phase === 'aim' && activeId === profile.id;
          const barrelAng = ((isMyActive ? angleDeg : t.angleDeg) * Math.PI) / 180;

          // Barrel
          ctx.save();
          ctx.strokeStyle = '#1E2433';
          ctx.lineWidth = 5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(t.x, yGround - 11);
          ctx.lineTo(
            t.x + Math.cos(barrelAng) * 20,
            yGround - 11 - Math.sin(barrelAng) * 20
          );
          ctx.stroke();

          // Turret & Hull
          ctx.fillStyle = t.color;
          ctx.beginPath();
          ctx.roundRect(t.x - 14, yGround - 12, 28, 11, 5);
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#1E2433';
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(t.x, yGround - 12, 8, Math.PI, 0);
          ctx.fillStyle = t.color;
          ctx.fill();
          ctx.stroke();

          // HP bar above tank
          ctx.fillStyle = '#E2E8F0';
          ctx.fillRect(t.x - 18, yGround - 30, 36, 5);
          ctx.fillStyle = t.hp > 40 ? '#2E6F40' : '#C84B31';
          ctx.fillRect(t.x - 18, yGround - 30, (36 * Math.max(0, t.hp)) / 100, 5);
          ctx.restore();
        }

        // Projectile trails & shells
        for (const tr of trailPoints) {
          ctx.globalAlpha = Math.max(0, tr.life * 2);
          ctx.beginPath();
          ctx.arc(tr.x, tr.y, 2.5, 0, Math.PI * 2);
          ctx.fillStyle = '#94A3B8';
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        for (const pr of projectiles) {
          if (!pr.alive) continue;
          ctx.beginPath();
          ctx.arc(pr.x, pr.y, 4.5, 0, Math.PI * 2);
          ctx.fillStyle = '#1E2433';
          ctx.fill();
        }

        // Explosions
        for (const ex of explosionsRef.current) {
          const progress = 1 - ex.life / 0.45;
          ctx.beginPath();
          ctx.arc(ex.x, ex.y, ex.maxR * progress, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(251, 146, 60, ${1 - progress})`;
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = `rgba(239, 68, 68, ${1 - progress})`;
          ctx.stroke();
        }

        // Damage Popups
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        for (const pp of popupsRef.current) {
          ctx.globalAlpha = Math.max(0, pp.life);
          ctx.fillStyle = '#C84B31';
          ctx.fillText(pp.text, pp.x, pp.y);
        }
        ctx.globalAlpha = 1;

        ctx.restore();
      }

      if (
        phase === 'firing' ||
        explosionsRef.current.length > 0 ||
        popupsRef.current.length > 0
      ) {
        rafId = window.requestAnimationFrame(frame);
      }
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [gameState, phase, pendingShot, angleDeg, isHost, mutateRoomState, profile.id, sound]);

  const handleNextMatch = async (rotate: boolean) => {
    if (!isHost || !gameState) return;
    sound.playPaperRustle();
    await mutateRoomState<PocketTanksGameState>((curr) => {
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
        gameState: createInitialTanksState(ordered, gs.settings, nextRotation, gs.matchScores),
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
  const t0 = gameState.tanks[p0Id];
  const t1 = gameState.tanks[p1Id];
  const isParticipant = profile.id === p0Id || profile.id === p1Id;
  const isMyTurn =
    gameState.phase === 'aim' &&
    gameState.rotationOrder[gameState.currentTurnIdx] === profile.id;
  const myTank = gameState.tanks[profile.id];

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-64px)] w-full max-w-6xl flex-col gap-3 px-3 py-3 sm:px-4">
      <div className="paper-card flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-lg bg-[#EEF4FB] px-2.5 py-1 text-xs font-extrabold text-[#1E3A5F]">
            <Wind className="h-3.5 w-3.5" />
            Wind: {gameState.wind === 0 ? 'Calm' : gameState.wind > 0 ? `${gameState.wind} →` : `← ${Math.abs(gameState.wind)}`}
          </span>
          <span className="text-xs font-bold text-[#1E3A5F]">
            {gameState.lastAction}
          </span>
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
          {/* Tank HP Cards */}
          <div className="grid grid-cols-2 gap-2">
            {[
              { pl: p0, t: t0, idx: 0 },
              { pl: p1, t: t1, idx: 1 },
            ].map(({ pl, t, idx }) => {
              const av = getAvatarMeta(pl?.avatar || 'chaya');
              const active =
                gameState.phase !== 'finished' && gameState.currentTurnIdx === idx;
              return (
                <div
                  key={pl?.id ?? idx}
                  className={`flex items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 ${
                    active
                      ? 'border-[#C84B31] bg-[#FFF7F5] shadow-sm'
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
                        {pl?.name ?? `Player ${idx + 1}`}
                      </div>
                      <div className="text-[11px] font-bold text-[#64748B]">
                        Shots: {t?.shotsFired ?? 0}/{gameState.settings.shotsPerPlayer}
                      </div>
                    </div>
                  </div>
                  <span className="font-display text-lg font-black text-[#2E6F40]">
                    {t?.hp ?? 0} HP
                  </span>
                </div>
              );
            })}
          </div>

          {/* Rolling Hills Canvas */}
          <div className="paper-card flex flex-col items-center gap-3 p-2.5 sm:p-4">
            <canvas
              ref={canvasRef}
              width={WORLD_W}
              height={WORLD_H}
              className="aspect-[16/9] w-full max-w-[640px] rounded-2xl border-2 border-[#1E3A5F]/20 shadow-inner"
            />

            {isMyTurn && myTank && (
              <div className="w-full max-w-[640px] space-y-3 rounded-2xl border border-[#E2DCD0] bg-[#FAF6EE] p-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <div className="mb-1 flex justify-between text-xs font-bold text-[#1E3A5F]">
                      <span>Turret Angle</span>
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
                      <span>Shot Power</span>
                      <span className="font-mono text-[#C84B31]">{power}%</span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={100}
                      value={power}
                      onChange={(e) => setPower(Number(e.target.value))}
                      className="h-3 w-full accent-[#C84B31]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {AMMO_LIST.map((aId) => {
                      const cnt = myTank.ammoCounts[aId] ?? 0;
                      const active = ammo === aId;
                      return (
                        <button
                          key={aId}
                          type="button"
                          disabled={cnt <= 0}
                          onClick={() => setAmmo(aId)}
                          className={`min-h-[40px] rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                            active
                              ? 'border-[#1E3A5F] bg-[#1E3A5F] text-white'
                              : cnt <= 0
                                ? 'border-slate-200 bg-slate-100 text-slate-400'
                                : 'border-[#CBD5E1] bg-white text-[#1E3A5F]'
                          }`}
                        >
                          {AMMO_META[aId].short}
                          {aId !== 'standard' ? ` (${cnt})` : ''}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => void fireShot(angleDeg, power, ammo)}
                    className="flex min-h-[50px] min-w-[130px] items-center justify-center gap-1.5 rounded-2xl bg-[#C84B31] px-5 py-2.5 font-display text-base font-black text-white shadow-md hover:bg-[#B23E26] active:scale-95"
                  >
                    <Flame className="h-4 w-4 fill-current" />
                    FIRE!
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
                  Waiting for Host to deploy the next duel...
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
