import confetti from 'canvas-confetti';
import { ArrowLeft, Crown, Eye, RotateCcw, Shield, Users } from 'lucide-react';
import { useCallback, useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { rotateQueueForNextMatch } from '../hand-cricket/engine';
import {
  clampPaddleForSide,
  createInitialAirHockeyState,
  GOAL_W,
  PADDLE_R,
  PUCK_R,
  RINK_H,
  RINK_W,
  stepAirHockeyPhysics,
  stepBotPaddle,
} from './engine';
import type { AirHockeyGameState, Point2D, PuckState } from './types';

export function AirHockeyGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();

  const gameState = room?.gameState as AirHockeyGameState | null | undefined;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingRef = useRef(false);
  const lastSyncRef = useRef(0);
  const lastPaddleSyncRef = useRef(0);

  // Local mutable physics refs for smooth 60fps rendering without stale closures
  const localPuckRef = useRef<PuckState>({ x: RINK_W / 2, y: RINK_H / 2, vx: 130, vy: 170 });
  const localP1PadRef = useRef<Point2D>({ x: RINK_W / 2, y: RINK_H - 64 });
  const localP2PadRef = useRef<Point2D>({ x: RINK_W / 2, y: 64 });
  const latestGameStateRef = useRef<AirHockeyGameState | null>(null);

  useEffect(() => {
    if (!gameState) return;
    latestGameStateRef.current = gameState;
    const [p1Id, p2Id] = gameState.rotationOrder;

    // Non-host syncs puck from room; host keeps authoritative local puck unless just reset
    if (!isHost) {
      localPuckRef.current = { ...gameState.puck };
    }
    if (profile.id !== p1Id && gameState.paddles[p1Id]) {
      localP1PadRef.current = { ...gameState.paddles[p1Id] };
    }
    if (profile.id !== p2Id && gameState.paddles[p2Id]) {
      localP2PadRef.current = { ...gameState.paddles[p2Id] };
    }
  }, [gameState, isHost, profile.id]);

  const hockeyPhase = gameState?.phase;
  const hockeyP1Id = gameState?.rotationOrder[0];
  const hockeyP2Id = gameState?.rotationOrder[1];

  // 60fps Canvas Render & Host-authoritative Physics Loop
  useEffect(() => {
    if (!room || !hockeyPhase || !hockeyP1Id || !hockeyP2Id) return;
    const p1Id = hockeyP1Id;
    const p2Id = hockeyP2Id;
    const mirrorForP2 = profile.id === p2Id;
    const p1Bot = Boolean(room.players[p1Id]?.isBot);
    const p2Bot = Boolean(room.players[p2Id]?.isBot);

    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.004, (now - lastTime) / 1000));
      lastTime = now;

      const gs = latestGameStateRef.current;
      if (gs && gs.phase === 'playing' && isHost) {
        if (p1Bot) {
          localP1PadRef.current = stepBotPaddle(
            localPuckRef.current,
            localP1PadRef.current,
            true,
            gs.settings.speed,
            dt
          );
        }
        if (p2Bot) {
          localP2PadRef.current = stepBotPaddle(
            localPuckRef.current,
            localP2PadRef.current,
            false,
            gs.settings.speed,
            dt
          );
        }

        const step = stepAirHockeyPhysics(
          localPuckRef.current,
          localP1PadRef.current,
          localP2PadRef.current,
          gs.settings.speed,
          dt
        );
        localPuckRef.current = step.puck;

        if (step.p1Scored || step.p2Scored) {
          sound.playHockeyGoal();
          confetti({ particleCount: 45, spread: 55, origin: { y: 0.55 } });
          const nextP1 = gs.p1Score + (step.p1Scored ? 1 : 0);
          const nextP2 = gs.p2Score + (step.p2Scored ? 1 : 0);
          const target = gs.settings.targetScore;
          const finished = nextP1 >= target || nextP2 >= target;
          const winnerId = finished ? (nextP1 >= target ? p1Id : p2Id) : null;

          mutateRoomState<AirHockeyGameState>((curr) => {
            const cgs = curr.gameState;
            if (!cgs || cgs.phase !== 'playing') return null;

            const nextPlayers: Record<string, Player> = { ...curr.players };
            if (finished && winnerId && nextPlayers[winnerId]) {
              nextPlayers[winnerId] = {
                ...nextPlayers[winnerId],
                score: (nextPlayers[winnerId].score || 0) + 100,
                roundScores: [...(nextPlayers[winnerId].roundScores || []), 100],
              };
            }

            return {
              ...curr,
              players: nextPlayers,
              gameState: {
                ...cgs,
                p1Score: nextP1,
                p2Score: nextP2,
                puck: step.puck,
                paddles: {
                  ...cgs.paddles,
                  [p1Id]: localP1PadRef.current,
                  [p2Id]: localP2PadRef.current,
                },
                phase: finished ? 'finished' : 'playing',
                winnerId,
              },
            };
          });
        } else {
          if (step.hitOccurred) {
            sound.playHockeyHit();
          }
          // Periodic state sync (~12Hz)
          if (now - lastSyncRef.current > 85) {
            lastSyncRef.current = now;
            mutateRoomState<AirHockeyGameState>((curr) => {
              const cgs = curr.gameState;
              if (!cgs || cgs.phase !== 'playing') return null;
              return {
                ...curr,
                gameState: {
                  ...cgs,
                  puck: localPuckRef.current,
                  paddles: {
                    ...cgs.paddles,
                    ...(p1Bot || profile.id === p1Id ? { [p1Id]: localP1PadRef.current } : {}),
                    ...(p2Bot || profile.id === p2Id ? { [p2Id]: localP2PadRef.current } : {}),
                  },
                },
              };
            });
          }
        }
      }

      // Draw Rink on Canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = window.devicePixelRatio || 1;
          if (canvas.width !== RINK_W * dpr || canvas.height !== RINK_H * dpr) {
            canvas.width = RINK_W * dpr;
            canvas.height = RINK_H * dpr;
          }
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

          // Warm wooden school-desk tabletop
          const grad = ctx.createLinearGradient(0, 0, RINK_W, RINK_H);
          grad.addColorStop(0, '#F5ECD7');
          grad.addColorStop(1, '#E8D5B5');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, RINK_W, RINK_H);

          // Subtle ink border + center line + circle
          ctx.strokeStyle = 'rgba(29, 78, 137, 0.35)';
          ctx.lineWidth = 3;
          ctx.strokeRect(6, 6, RINK_W - 12, RINK_H - 12);

          ctx.beginPath();
          ctx.moveTo(6, RINK_H / 2);
          ctx.lineTo(RINK_W - 6, RINK_H / 2);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(RINK_W / 2, RINK_H / 2, 46, 0, Math.PI * 2);
          ctx.stroke();

          // Goal creases
          const gLeft = (RINK_W - GOAL_W) / 2;
          ctx.fillStyle = '#1E2433';
          ctx.fillRect(gLeft, 0, GOAL_W, 8);
          ctx.fillRect(gLeft, RINK_H - 8, GOAL_W, 8);

          const toViewY = (rawY: number) => (mirrorForP2 ? RINK_H - rawY : rawY);

          // Draw Paddles
          const drawPaddle = (pos: Point2D, fill: string, ring: string) => {
            const vy = toViewY(pos.y);
            ctx.beginPath();
            ctx.arc(pos.x, vy, PADDLE_R, 0, Math.PI * 2);
            ctx.fillStyle = fill;
            ctx.fill();
            ctx.lineWidth = 3;
            ctx.strokeStyle = '#1E2433';
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(pos.x, vy, PADDLE_R * 0.45, 0, Math.PI * 2);
            ctx.fillStyle = ring;
            ctx.fill();
          };

          drawPaddle(localP1PadRef.current, '#2E6F40', '#E8F3EB');
          drawPaddle(localP2PadRef.current, '#D95D39', '#FCECE7');

          // Draw Puck
          const puck = localPuckRef.current;
          ctx.beginPath();
          ctx.arc(puck.x, toViewY(puck.y), PUCK_R, 0, Math.PI * 2);
          ctx.fillStyle = '#1E2433';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#E5A93B';
          ctx.stroke();
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [hockeyP1Id, hockeyP2Id, hockeyPhase, isHost, mutateRoomState, profile.id, room, sound]);

  const handlePointer = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!gameState || gameState.phase !== 'playing') return;
    const [p1Id, p2Id] = gameState.rotationOrder;
    const isP1 = profile.id === p1Id;
    const isP2 = profile.id === p2Id;
    if (!isP1 && !isP2) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const rawX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * RINK_W;
    const viewY = ((e.clientY - rect.top) / Math.max(1, rect.height)) * RINK_H;
    const rawY = isP2 ? RINK_H - viewY : viewY;

    const clamped = clampPaddleForSide({ x: rawX, y: rawY }, isP1);
    if (isP1) localP1PadRef.current = clamped;
    else localP2PadRef.current = clamped;

    const now = performance.now();
    if (now - lastPaddleSyncRef.current > 65) {
      lastPaddleSyncRef.current = now;
      mutateRoomState<AirHockeyGameState>((curr) => {
        const cgs = curr.gameState;
        if (!cgs || cgs.phase !== 'playing') return null;
        return {
          ...curr,
          gameState: {
            ...cgs,
            paddles: {
              ...cgs.paddles,
              [profile.id]: clamped,
            },
          },
        };
      });
    }
  };

  const handleNextMatch = useCallback(
    async (rotateSpectators: boolean) => {
      if (!gameState) return;
      sound.playPaperRustle();
      await mutateRoomState<AirHockeyGameState>((curr) => {
        const orderedIds = (Object.values(curr.players || {}) as Player[])
          .sort((a, b) => a.joinedAt - b.joinedAt)
          .map((p) => p.id);
        const currentOrder = gameState.rotationOrder.filter((id) => orderedIds.includes(id));
        orderedIds.forEach((id) => {
          if (!currentOrder.includes(id)) currentOrder.push(id);
        });
        const nextOrder = rotateSpectators
          ? rotateQueueForNextMatch(currentOrder, gameState.winnerId)
          : currentOrder;

        const nextGs = createInitialAirHockeyState(playersList, gameState.settings, nextOrder);
        localPuckRef.current = { ...nextGs.puck };
        localP1PadRef.current = { ...nextGs.paddles[nextOrder[0]] };
        localP2PadRef.current = { ...nextGs.paddles[nextOrder[1]] };
        return { ...curr, gameState: nextGs };
      });
    },
    [gameState, mutateRoomState, playersList, sound]
  );

  const handleBackToLobby = useCallback(async () => {
    sound.playPop();
    await mutateRoomState<AirHockeyGameState>((curr) => ({
      ...curr,
      status: 'lobby',
      gameState: null,
    }));
  }, [mutateRoomState, sound]);

  if (!room || !gameState) return null;

  const [p1Id, p2Id, ...spectatorIds] = gameState.rotationOrder;
  const p1 = room.players[p1Id];
  const p2 = room.players[p2Id];
  const isDuelist = profile.id === p1Id || profile.id === p2Id;

  return (
    <div className="space-y-4">
      <div className="sticky top-[65px] z-30 flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8]/95 px-3.5 py-2.5 shadow-[0_4px_0_rgba(30,36,51,0.1)] backdrop-blur-sm sm:px-4">
        <div className="flex items-center gap-2.5">
          {isHost ? (
            <button
              type="button"
              onClick={handleBackToLobby}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] px-2.5 py-1 text-xs font-bold text-[#1E2433]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Lobby
            </button>
          ) : null}
          <div>
            <p className="font-display text-sm font-bold text-[#1E2433] sm:text-base">
              Air Hockey (First to {gameState.settings.targetScore})
            </p>
            <p className="text-[11px] font-semibold text-[#1E2433]/60">
              🟢 {p1?.name}: {gameState.p1Score} — 🟠 {p2?.name}: {gameState.p2Score}
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4E89]">
          <Shield className="h-4 w-4" />
          {room.code}
        </span>
      </div>

      {spectatorIds.length > 0 ? (
        <div className="flex items-center gap-2 rounded-2xl border border-[#1D4E89]/25 bg-[#E7F0FA]/70 px-4 py-2 text-xs font-semibold text-[#1D4E89]">
          <Eye className="h-4 w-4 shrink-0" />
          <span>
            Spectators ({spectatorIds.length}):{' '}
            {spectatorIds.map((id) => room.players[id]?.name).filter(Boolean).join(', ')}
          </span>
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[1.55fr_0.95fr]">
        <div className="space-y-4">
          <div className="mx-auto w-full max-w-[360px] overflow-hidden rounded-3xl border-2 border-[#1E2433] shadow-[0_8px_0_#1E2433]">
            <canvas
              ref={canvasRef}
              onPointerDown={(e) => {
                if (!isDuelist) return;
                draggingRef.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                handlePointer(e);
              }}
              onPointerMove={(e) => {
                if (draggingRef.current) handlePointer(e);
              }}
              onPointerUp={() => {
                draggingRef.current = false;
              }}
              onPointerCancel={() => {
                draggingRef.current = false;
              }}
              className="aspect-[2/3] w-full touch-none select-none cursor-grab active:cursor-grabbing"
            />
          </div>

          <p className="text-center text-xs font-bold text-[#1E2433]/65">
            {isDuelist
              ? 'Drag anywhere in your bottom half of the desk to defend & strike!'
              : '🍿 Watching live duel — cheer with reactions below!'}
          </p>

          {gameState.phase === 'finished' ? (
            <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-6 text-center shadow-[0_8px_0_#1E2433]">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF5E2] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#9B6B0D]">
                <Crown className="h-3.5 w-3.5" />
                Tabletop Champion
              </div>
              <h3 className="font-display mt-2 text-2xl font-bold text-[#1E2433] sm:text-3xl">
                {room.players[gameState.winnerId || '']?.name || 'Winner'} Wins {gameState.p1Score}–{gameState.p2Score}!
              </h3>

              {isHost ? (
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  {playersList.length > 2 ? (
                    <button
                      type="button"
                      onClick={() => handleNextMatch(true)}
                      className="btn-tactile inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] px-5 py-3 font-display text-sm font-bold text-white"
                    >
                      <Users className="h-4 w-4" />
                      Next Match (Rotate Spectator)
                    </button>
                  ) : null}
                  <button
                    type="button"
                    data-testid="instant-rematch-btn"
                    onClick={() => handleNextMatch(false)}
                    className="btn-tactile inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#1D4E89] px-5 py-3 font-display text-sm font-bold text-white"
                  >
                    <RotateCcw className="h-4 w-4" />
                    വീണ്ടും കളിക്കാം 🔁 (Rematch)
                  </button>
                  <button
                    type="button"
                    onClick={handleBackToLobby}
                    className="btn-tactile inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#FAF7F0] px-5 py-3 font-display text-sm font-bold text-[#1E2433]"
                  >
                    Back to Lobby
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}

          <ReactionBar />
        </div>

        <aside className="space-y-4">
          <ScoreboardDrawer />
          <MiniChat compact />
        </aside>
      </div>
    </div>
  );
}
