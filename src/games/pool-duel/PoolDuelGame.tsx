import confetti from 'canvas-confetti';
import { Eye, MessageSquare, RotateCcw, Target, Users } from 'lucide-react';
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
  BALL_COLORS,
  BALL_R,
  POOL_POCKETS,
  POCKET_R,
  RAIL,
  TABLE_H,
  TABLE_W,
  computePoolAimPreview,
  createInitialPoolState,
  normalizePoolBalls,
  pickPoolBotShot,
  resolvePoolShotOutcome,
  stepPoolPhysicsFrame,
} from './engine';
import type { PoolBall, PoolGameState } from './types';

export function PoolDuelGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();
  const { themeId, theme, cycleTheme } = useBoardTheme();

  const gameState = room?.gameState as PoolGameState | null | undefined;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simBallsRef = useRef<PoolBall[]>([]);
  const activeShotIdRef = useRef<number>(0);
  const pocketedInShotRef = useRef<number[]>([]);
  const firstHitRef = useRef<number | null>(null);

  const [aimAngle, setAimAngle] = useState(0);
  const [powerPct, setPowerPct] = useState(72);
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
    if (gameState && gameState.phase !== 'shooting') {
      simBallsRef.current = normalizePoolBalls(gameState.balls);
    }
  }, [gameState]);

  useEffect(() => {
    if (phase === 'finished') {
      sound.playFanfare();
      navigator.vibrate?.([40, 25, 65]);
      confetti({ particleCount: 70, spread: 65, origin: { y: 0.7 } });
    }
  }, [phase, sound]);

  const fireShot = useCallback(
    async (angle: number, power: number, actorId?: string) => {
      const pid = actorId ?? profile.id;
      sound.playHockeyHit();
      if (!actorId) navigator.vibrate?.(16);
      await mutateRoomState<PoolGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'aim') return null;
        const activeId = (gs.rotationOrder || [])[gs.currentTurnIdx];
        if (pid !== activeId) return null;

        const speed = 180 + Math.min(1, Math.max(0.15, power)) * 560;
        const nextBalls = normalizePoolBalls(gs.balls).map((b) =>
          b.num === 0
            ? { ...b, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed }
            : { ...b }
        );
        return {
          ...curr,
          gameState: {
            ...gs,
            phase: 'shooting',
            balls: nextBalls,
            pendingShot: {
              shotId: Date.now(),
              shooterId: pid,
              angle,
              power,
            },
          },
        };
      });
    },
    [mutateRoomState, profile.id, sound]
  );

  // Practice Bot automatic aiming & shooting
  const activePlayerId = gameState
    ? (gameState.rotationOrder || [])[gameState.currentTurnIdx]
    : null;
  const activePlayer = activePlayerId ? playerMap[activePlayerId] : undefined;

  useEffect(() => {
    if (!isHost || phase !== 'aim' || !activePlayer?.isBot || !gameState) return;
    const delayMs = 1100 + (turnIdx % 3) * 180;
    const timer = window.setTimeout(() => {
      const shot = pickPoolBotShot(gameState);
      void fireShot(shot.angle, shot.power, activePlayer.id);
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [isHost, phase, turnIdx, activePlayer, gameState, fireShot]);

  // 60fps Canvas Render & Shot Simulation
  useEffect(() => {
    if (!gameState) return;
    const activeShot = pendingShot;
    if (phase === 'shooting' && activeShot && activeShotIdRef.current !== activeShot.shotId) {
      activeShotIdRef.current = activeShot.shotId;
      simBallsRef.current = normalizePoolBalls(gameState.balls);
      pocketedInShotRef.current = [];
      firstHitRef.current = null;
    }

    let rafId = 0;
    let lastTime = performance.now();
    let settledEmitted = false;

    const drawFrame = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.004, (now - lastTime) / 1000));
      lastTime = now;

      if (phase === 'shooting' && !settledEmitted) {
        const step = stepPoolPhysicsFrame(
          simBallsRef.current,
          dt,
          firstHitRef.current
        );
        simBallsRef.current = step.balls;
        firstHitRef.current = step.firstHitBallNum;

        if (step.hitStrength > 25) {
          sound.playPop();
        }
        if (step.pocketedNow.length > 0) {
          pocketedInShotRef.current.push(...step.pocketedNow);
          sound.playDiscDrop();
          navigator.vibrate?.(35);
        }

        if (!step.moving) {
          settledEmitted = true;
          if (isHost) {
            const settled = simBallsRef.current.map((b) => ({ ...b }));
            const pockAll = [...pocketedInShotRef.current];
            const fHit = firstHitRef.current;

            void mutateRoomState<PoolGameState>((curr) => {
              const gs = curr.gameState;
              if (!gs || gs.phase !== 'shooting') return null;
              const names: Record<string, string> = {};
              Object.values(curr.players || {}).forEach((p) => {
                names[p.id] = p.name;
              });
              const resolved = resolvePoolShotOutcome(gs, settled, pockAll, fHit, names);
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
          }
        }
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        ctx.clearRect(0, 0, TABLE_W, TABLE_H);

        // Theme-aware Frame & Felt
        const frameColor =
          themeId === 'neon' ? '#0f172a' : themeId === 'wood' ? '#6b3617' : '#5C341B';
        const feltCenter =
          themeId === 'neon' ? '#1e1b4b' : themeId === 'wood' ? '#0f6a82' : '#1C8549';
        const feltEdge =
          themeId === 'neon' ? '#090d16' : themeId === 'wood' ? '#0a4859' : '#115930';

        ctx.fillStyle = frameColor;
        ctx.beginPath();
        ctx.roundRect(0, 0, TABLE_W, TABLE_H, 16);
        ctx.fill();

        const feltGrad = ctx.createRadialGradient(
          TABLE_W / 2,
          TABLE_H / 2,
          20,
          TABLE_W / 2,
          TABLE_H / 2,
          TABLE_W * 0.65
        );
        feltGrad.addColorStop(0, feltCenter);
        feltGrad.addColorStop(1, feltEdge);
        ctx.fillStyle = feltGrad;
        ctx.beginPath();
        ctx.roundRect(RAIL, RAIL, TABLE_W - RAIL * 2, TABLE_H - RAIL * 2, 6);
        ctx.fill();

        // Break Line
        ctx.strokeStyle =
          themeId === 'neon' ? 'rgba(34,211,238,0.28)' : 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(TABLE_W * 0.27, RAIL);
        ctx.lineTo(TABLE_W * 0.27, TABLE_H - RAIL);
        ctx.stroke();

        // 6 Pockets
        for (const pk of POOL_POCKETS) {
          ctx.beginPath();
          ctx.arc(pk.x, pk.y, POCKET_R, 0, Math.PI * 2);
          ctx.fillStyle = '#0B1310';
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = themeId === 'neon' ? '#22d3ee' : '#D99B26';
          ctx.stroke();
        }

        const ballsToDraw =
          simBallsRef.current.length > 0
            ? simBallsRef.current
            : normalizePoolBalls(gameState.balls);

        // Ghost Ball & Cue Stick Aim Guide when aiming
        const isMyAim =
          phase === 'aim' &&
          (gameState.rotationOrder || [])[gameState.currentTurnIdx] === profile.id;
        if (isMyAim) {
          const cue = ballsToDraw.find((b) => b.num === 0);
          if (cue && !cue.pocketed) {
            const preview = computePoolAimPreview(ballsToDraw, aimAngle);

            // Dotted aim path
            ctx.save();
            ctx.setLineDash([6, 5]);
            ctx.strokeStyle = 'rgba(255,255,255,0.85)';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(cue.x, cue.y);
            ctx.lineTo(preview.endX, preview.endY);
            ctx.stroke();
            ctx.setLineDash([]);

            // Ghost ball
            ctx.beginPath();
            ctx.arc(preview.endX, preview.endY, BALL_R, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(255,255,255,0.8)';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            // Target deflection line
            if (preview.deflectX !== null && preview.deflectY !== null) {
              ctx.strokeStyle = '#FACC15';
              ctx.lineWidth = 2.2;
              ctx.beginPath();
              ctx.moveTo(preview.endX, preview.endY);
              ctx.lineTo(preview.deflectX, preview.deflectY);
              ctx.stroke();
            }

            // Wooden Cue Stick behind cue ball
            const pullback = 14 + (powerPct / 100) * 32;
            const stickLen = 140;
            const bx = cue.x - Math.cos(aimAngle) * pullback;
            const by = cue.y - Math.sin(aimAngle) * pullback;
            const ex = cue.x - Math.cos(aimAngle) * (pullback + stickLen);
            const ey = cue.y - Math.sin(aimAngle) * (pullback + stickLen);
            ctx.strokeStyle = '#E6B98A';
            ctx.lineWidth = 5;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(bx, by);
            ctx.lineTo(ex, ey);
            ctx.stroke();
            ctx.strokeStyle = '#3B82F6';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(bx, by);
            ctx.lineTo(bx - Math.cos(aimAngle) * 5, by - Math.sin(aimAngle) * 5);
            ctx.stroke();
            ctx.restore();
          }
        }

        // Draw Balls
        for (const b of ballsToDraw) {
          if (b.pocketed) continue;
          ctx.save();
          ctx.beginPath();
          ctx.arc(b.x + 1.5, b.y + 2, BALL_R, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(0,0,0,0.28)';
          ctx.fill();

          ctx.beginPath();
          ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2);
          const color = BALL_COLORS[b.num] || '#FFFFFF';
          if (b.num >= 9) {
            ctx.fillStyle = '#FFFDF8';
            ctx.fill();
            ctx.save();
            ctx.clip();
            ctx.fillStyle = color;
            ctx.fillRect(b.x - BALL_R, b.y - BALL_R * 0.52, BALL_R * 2, BALL_R * 1.04);
            ctx.restore();
          } else {
            ctx.fillStyle = color;
            ctx.fill();
          }
          ctx.lineWidth = 1;
          ctx.strokeStyle = 'rgba(0,0,0,0.4)';
          ctx.stroke();

          if (b.num > 0) {
            ctx.beginPath();
            ctx.arc(b.x, b.y, 4.4, 0, Math.PI * 2);
            ctx.fillStyle = '#FFFFFF';
            ctx.fill();
            ctx.font = 'bold 6.5px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#1E2433';
            ctx.fillText(String(b.num), b.x, b.y + 0.5);
          } else {
            ctx.beginPath();
            ctx.arc(b.x - 3, b.y - 3, 2.5, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255,255,255,0.9)';
            ctx.fill();
          }
          ctx.restore();
        }
      }

      if (phase === 'shooting') {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    rafId = window.requestAnimationFrame(drawFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [gameState, phase, pendingShot, aimAngle, powerPct, isHost, mutateRoomState, profile.id, sound, themeId]);

  const handleAimPointer = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!gameState || gameState.phase !== 'aim') return;
    if ((gameState.rotationOrder || [])[gameState.currentTurnIdx] !== profile.id) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * TABLE_W;
    const py = ((e.clientY - rect.top) / rect.height) * TABLE_H;
    const cue = normalizePoolBalls(gameState.balls).find((b) => b.num === 0);
    if (!cue) return;
    setAimAngle(Math.atan2(py - cue.y, px - cue.x));
  };

  const handleNextMatch = async (rotate: boolean) => {
    if (!isHost || !gameState) return;
    sound.playPaperRustle();
    await mutateRoomState<PoolGameState>((curr) => {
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
        gameState: createInitialPoolState(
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
  const isParticipant = profile.id === p0Id || profile.id === p1Id;
  const isMyTurn =
    gameState.phase === 'aim' && rotationOrder[gameState.currentTurnIdx] === profile.id;
  const remainingBalls = normalizePoolBalls(gameState.balls).filter(
    (b) => b.num > 0 && !b.pocketed
  );

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 sm:gap-3">
      {/* Compact Header */}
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
          <span className="rounded-lg bg-[#E8F3EB] px-2 py-0.5 text-[11px] font-extrabold text-[#2E6F40] sm:text-xs">
            🎱 {gameState.settings.rack === '9ball' ? '9-Ball' : '15-Ball'}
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

      <div className="grid min-w-0 grid-cols-1 gap-2.5 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-2 sm:gap-3 lg:col-span-8">
          {/* Players + Assigned Ball Groups */}
          <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
            {[p0, p1].map((pl, idx) => {
              const av = getAvatarMeta(pl?.avatar || 'chaya');
              const active =
                gameState.phase !== 'finished' && gameState.currentTurnIdx === idx;
              const grp = pl ? gameState.playerGroups?.[pl.id] ?? null : null;
              return (
                <div
                  key={pl?.id ?? idx}
                  className={`flex min-w-0 items-center justify-between gap-1.5 rounded-xl border px-2.5 py-1.5 transition sm:rounded-2xl sm:px-3 sm:py-2 ${
                    active
                      ? 'border-[#2E6F40] bg-[#E8F3EB] shadow-sm'
                      : 'border-[#E2DCD0] bg-white'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-sm sm:h-8 sm:w-8 ${av.bgClass}`}
                    >
                      {av.emoji}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-[11px] font-extrabold text-[#1E3A5F] sm:text-xs">
                        {pl?.name?.split(' ')[0] ?? `Player ${idx + 1}`}
                      </div>
                      <div className="truncate text-[10px] font-bold text-[#64748B]">
                        {gameState.settings.rack === '9ball'
                          ? '9-Ball'
                          : grp === 'solids'
                            ? 'Solids (1–7)'
                            : grp === 'stripes'
                              ? 'Stripes (9–15)'
                              : 'Open Table'}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Remaining Balls Strip */}
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E2DCD0] bg-[#FFFDF8] px-2.5 py-1 text-[10px] font-bold text-[#64748B]">
            <span>ബാക്കി ബോളുകൾ ({remainingBalls.length}):</span>
            <div className="flex flex-wrap items-center gap-1">
              {remainingBalls.slice(0, 15).map((b) => (
                <span
                  key={b.num}
                  className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[8px] font-black text-white shadow-xs"
                  style={{ backgroundColor: BALL_COLORS[b.num] || '#1E2433' }}
                >
                  {b.num}
                </span>
              ))}
            </div>
          </div>

          {/* Billiard Canvas & Controls */}
          <div className="paper-card flex flex-col items-center gap-2 p-2 sm:gap-3 sm:p-3.5">
            <canvas
              ref={canvasRef}
              data-testid="pool-canvas"
              width={TABLE_W}
              height={TABLE_H}
              onPointerDown={handleAimPointer}
              onPointerMove={(e) => {
                if (e.buttons > 0 || e.pointerType === 'touch') {
                  handleAimPointer(e);
                }
              }}
              className="aspect-[560/310] w-full max-w-[540px] cursor-crosshair overscroll-none rounded-2xl shadow-lg touch-none"
            />

            {isMyTurn ? (
              <div className="flex w-full max-w-[540px] flex-col gap-2 rounded-2xl border border-[#E2DCD0] bg-[#FAF6EE] p-2.5 sm:flex-row sm:items-center">
                <div className="flex-1 space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-bold text-[#1E3A5F]">
                    <span>ടേബിളിൽ തൊട്ട് ലക്ഷ്യം വെക്കൂ &bull; പവർ</span>
                    <span className="font-mono text-[#C84B31]">{powerPct}%</span>
                  </div>
                  <input
                    type="range"
                    min={18}
                    max={100}
                    value={powerPct}
                    onChange={(e) => setPowerPct(Number(e.target.value))}
                    className="h-2.5 w-full accent-[#C84B31] touch-none"
                  />
                </div>
                <button
                  type="button"
                  data-testid="pool-shoot-btn"
                  onClick={() => void fireShot(aimAngle, powerPct / 100)}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#2E6F40] px-5 py-2 font-display text-sm font-black text-white shadow-md hover:bg-[#255933] active:scale-95"
                >
                  <Target className="h-4 w-4" />
                  അടിക്കാം 🎱 SHOOT!
                </button>
              </div>
            ) : (
              <div className="w-full max-w-[540px] rounded-xl bg-[#E7F0FA] px-3 py-2 text-center text-xs font-bold text-[#1D4E89]">
                {gameState.phase === 'shooting'
                  ? '🎱 ബോളുകൾ ഉരുളുന്നു...'
                  : `⏳ ${activePlayer?.name || 'Player'} ലക്ഷ്യം വെക്കുന്നു...`}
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
                    <RotateCcw className="h-4 w-4" /> വീണ്ടും കളിക്കാം 🔁 (Re-Rack)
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
