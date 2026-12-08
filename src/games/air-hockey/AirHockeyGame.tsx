import confetti from 'canvas-confetti';
import { ArrowLeft, Crown, Eye, MessageSquare, RotateCcw, Shield, Users } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { BoardThemeButton } from '../../components/room/BoardThemeButton';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { useBoardTheme } from '../../utils/boardThemes';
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
  const { themeId, theme, cycleTheme } = useBoardTheme();

  const gameState = room?.gameState as AirHockeyGameState | null | undefined;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingRef = useRef(false);
  const lastSyncRef = useRef(0);
  const lastPaddleSyncRef = useRef(0);
  const [showDrawer, setShowDrawer] = useState(false);
  const [goalBanner, setGoalBanner] = useState<string | null>(null);

  // Local mutable physics refs for smooth 60fps rendering without stale closures
  const localPuckRef = useRef<PuckState>({ x: RINK_W / 2, y: RINK_H / 2, vx: 130, vy: 170 });
  const localP1PadRef = useRef<Point2D>({ x: RINK_W / 2, y: RINK_H - 64 });
  const localP2PadRef = useRef<Point2D>({ x: RINK_W / 2, y: 64 });
  const latestGameStateRef = useRef<AirHockeyGameState | null>(null);

  useEffect(() => {
    if (!gameState) return;
    latestGameStateRef.current = gameState;
    const [p1Id, p2Id] = gameState.rotationOrder || [];

    if (!isHost && gameState.puck) {
      localPuckRef.current = { ...gameState.puck };
    }
    if (profile.id !== p1Id && p1Id && gameState.paddles?.[p1Id]) {
      localP1PadRef.current = { ...gameState.paddles[p1Id] };
    }
    if (profile.id !== p2Id && p2Id && gameState.paddles?.[p2Id]) {
      localP2PadRef.current = { ...gameState.paddles[p2Id] };
    }
  }, [gameState, isHost, profile.id]);

  const hockeyPhase = gameState?.phase;
  const hockeyP1Id = gameState?.rotationOrder?.[0];
  const hockeyP2Id = gameState?.rotationOrder?.[1];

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
          navigator.vibrate?.(40);
          setGoalBanner(
            step.p1Scored
              ? `GOAL! 🏒🔥 ${room.players[p1Id]?.name?.split(' ')[0] ?? 'P1'} സ്കോർ ചെയ്തു!`
              : `GOAL! 🏒🔥 ${room.players[p2Id]?.name?.split(' ')[0] ?? 'P2'} സ്കോർ ചെയ്തു!`
          );
          confetti({ particleCount: 45, spread: 55, origin: { y: 0.55 } });
          const nextP1 = gs.p1Score + (step.p1Scored ? 1 : 0);
          const nextP2 = gs.p2Score + (step.p2Scored ? 1 : 0);
          const target = gs.settings.targetScore;
          const finished = nextP1 >= target || nextP2 >= target;
          const winnerId = finished ? (nextP1 >= target ? p1Id : p2Id) : null;

          void mutateRoomState<AirHockeyGameState>((curr) => {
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
                  ...(cgs.paddles || {}),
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
            void mutateRoomState<AirHockeyGameState>((curr) => {
              const cgs = curr.gameState;
              if (!cgs || cgs.phase !== 'playing') return null;
              return {
                ...curr,
                gameState: {
                  ...cgs,
                  puck: localPuckRef.current,
                  paddles: {
                    ...(cgs.paddles || {}),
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

          const grad = ctx.createLinearGradient(0, 0, RINK_W, RINK_H);
          if (themeId === 'neon') {
            grad.addColorStop(0, '#0f172a');
            grad.addColorStop(1, '#1e1b4b');
          } else if (themeId === 'wood') {
            grad.addColorStop(0, '#FEF3C7');
            grad.addColorStop(1, '#FDE68A');
          } else {
            grad.addColorStop(0, '#F5ECD7');
            grad.addColorStop(1, '#E8D5B5');
          }
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, RINK_W, RINK_H);

          ctx.strokeStyle =
            themeId === 'neon'
              ? 'rgba(34, 211, 238, 0.5)'
              : 'rgba(29, 78, 137, 0.35)';
          ctx.lineWidth = 3;
          ctx.strokeRect(6, 6, RINK_W - 12, RINK_H - 12);

          ctx.beginPath();
          ctx.moveTo(6, RINK_H / 2);
          ctx.lineTo(RINK_W - 6, RINK_H / 2);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(RINK_W / 2, RINK_H / 2, 46, 0, Math.PI * 2);
          ctx.stroke();

          const gLeft = (RINK_W - GOAL_W) / 2;
          ctx.fillStyle = themeId === 'neon' ? '#22d3ee' : '#1E2433';
          ctx.fillRect(gLeft, 0, GOAL_W, 8);
          ctx.fillRect(gLeft, RINK_H - 8, GOAL_W, 8);

          const toViewY = (rawY: number) => (mirrorForP2 ? RINK_H - rawY : rawY);

          const drawPaddle = (pos: Point2D, fill: string, ring: string) => {
            const vy = toViewY(pos.y);
            ctx.beginPath();
            ctx.arc(pos.x, vy, PADDLE_R, 0, Math.PI * 2);
            ctx.fillStyle = fill;
            ctx.fill();
            ctx.lineWidth = 3;
            ctx.strokeStyle = themeId === 'neon' ? '#e2e8f0' : '#1E2433';
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(pos.x, vy, PADDLE_R * 0.45, 0, Math.PI * 2);
            ctx.fillStyle = ring;
            ctx.fill();
          };

          drawPaddle(localP1PadRef.current, '#2E6F40', '#E8F3EB');
          drawPaddle(localP2PadRef.current, '#D95D39', '#FCECE7');

          const puck = localPuckRef.current;
          ctx.beginPath();
          ctx.arc(puck.x, toViewY(puck.y), PUCK_R, 0, Math.PI * 2);
          ctx.fillStyle = themeId === 'neon' ? '#facc15' : '#1E2433';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = themeId === 'neon' ? '#ffffff' : '#E5A93B';
          ctx.stroke();
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [hockeyP1Id, hockeyP2Id, hockeyPhase, isHost, mutateRoomState, profile.id, room, sound, themeId]);

  const handlePointer = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!gameState || gameState.phase !== 'playing') return;
    const [p1Id, p2Id] = gameState.rotationOrder || [];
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
      void mutateRoomState<AirHockeyGameState>((curr) => {
        const cgs = curr.gameState;
        if (!cgs || cgs.phase !== 'playing') return null;
        return {
          ...curr,
          gameState: {
            ...cgs,
            paddles: {
              ...(cgs.paddles || {}),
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
      setGoalBanner(null);
      await mutateRoomState<AirHockeyGameState>((curr) => {
        const orderedIds = (Object.values(curr.players || {}) as Player[])
          .sort((a, b) => a.joinedAt - b.joinedAt)
          .map((p) => p.id);
        const currentOrder = (gameState.rotationOrder || []).filter((id) =>
          orderedIds.includes(id)
        );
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

  const rotationOrder = gameState.rotationOrder || [];
  const [p1Id, p2Id, ...spectatorIds] = rotationOrder;
  const p1 = room.players[p1Id];
  const p2 = room.players[p2Id];
  const isDuelist = profile.id === p1Id || profile.id === p2Id;

  return (
    <div className="space-y-2 sm:space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] px-2.5 py-1.5 shadow-[0_3px_0_rgba(30,36,51,0.08)] sm:px-4 sm:py-2">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          {isHost ? (
            <button
              type="button"
              onClick={handleBackToLobby}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] px-2 py-0.5 text-xs font-bold text-[#1E2433]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Lobby
            </button>
          ) : null}
          <div className="min-w-0">
            <p className="truncate font-display text-xs font-bold text-[#1E2433] sm:text-base">
              എയർ ഹോക്കി &bull; 🟢 {p1?.name?.split(' ')[0]}: {gameState.p1Score} — 🟠 {p2?.name?.split(' ')[0]}: {gameState.p2Score}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <BoardThemeButton
            themeId={themeId}
            theme={theme}
            onCycle={() => {
              sound.playPop();
              cycleTheme();
            }}
          />
          <span className="hidden items-center gap-1 text-xs font-bold text-[#1D4E89] sm:inline-flex">
            <Shield className="h-3.5 w-3.5" />
            {room.code}
          </span>
          <button
            type="button"
            onClick={() => setShowDrawer((v) => !v)}
            className={`inline-flex min-h-[34px] items-center gap-1 rounded-xl border px-2 py-0.5 text-xs font-bold lg:hidden ${
              showDrawer
                ? 'border-[#1E2433] bg-[#1E2433] text-white'
                : 'border-[#1E2433]/15 bg-[#FAF7F0] text-[#1E2433]'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            ചാറ്റ്
          </button>
        </div>
      </div>

      {goalBanner ? (
        <div className="rounded-xl border-2 border-[#2E6F40] bg-[#E8F3EB] px-3 py-1 text-center text-xs font-extrabold text-[#2E6F40]">
          {goalBanner}
        </div>
      ) : null}

      {spectatorIds.length > 0 ? (
        <div className="flex items-center gap-2 rounded-xl border border-[#1D4E89]/25 bg-[#E7F0FA]/70 px-3 py-1 text-[11px] font-semibold text-[#1D4E89]">
          <Eye className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">
            കാഴ്ചക്കാർ ({spectatorIds.length}):{' '}
            {spectatorIds.map((id) => room.players[id]?.name).filter(Boolean).join(', ')}
          </span>
        </div>
      ) : null}

      <div className="grid min-w-0 gap-3 lg:grid-cols-[1.55fr_0.95fr]">
        <div className="min-w-0 space-y-2 sm:space-y-3">
          <div className="mx-auto w-full max-w-[260px] overflow-hidden rounded-2xl border-2 border-[#1E2433] shadow-[0_6px_0_#1E2433] sm:max-w-[350px] sm:rounded-3xl">
            <canvas
              ref={canvasRef}
              data-testid="air-hockey-canvas"
              onPointerDown={(e) => {
                if (!isDuelist) return;
                draggingRef.current = true;
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // pointer capture optional
                }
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
              style={{ touchAction: 'none', overscrollBehavior: 'none', userSelect: 'none' }}
              className="aspect-[2/3] w-full cursor-grab touch-none overscroll-none select-none active:cursor-grabbing"
            />
          </div>

          <p className="text-center text-[11px] font-bold text-[#1E2433]/70">
            {isDuelist
              ? 'താഴെ ഭാഗത്ത് വിരൽ നീക്കി പക്ക് അടിക്കൂ! 🏒'
              : '🍿 തത്സമയ കളി കാണൂ — താഴെ റിയാക്ഷൻ അയക്കാം!'}
          </p>

          {gameState.phase === 'finished' ? (
            <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 text-center shadow-[0_8px_0_#1E2433]">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF5E2] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#9B6B0D]">
                <Crown className="h-3.5 w-3.5" />
                ചാമ്പ്യൻ 🏆
              </div>
              <h3 className="font-display mt-2 text-2xl font-bold text-[#1E2433] sm:text-3xl">
                {room.players[gameState.winnerId || '']?.name || 'Winner'} ജയിച്ചു ({gameState.p1Score}–{gameState.p2Score})!
              </h3>

              {isHost ? (
                <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                  {playersList.length > 2 ? (
                    <button
                      type="button"
                      onClick={() => void handleNextMatch(true)}
                      className="btn-tactile inline-flex min-h-[46px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] px-4 py-2 font-display text-sm font-bold text-white"
                    >
                      <Users className="h-4 w-4" />
                      അടുത്ത ആൾ
                    </button>
                  ) : null}
                  <button
                    type="button"
                    data-testid="instant-rematch-btn"
                    onClick={() => void handleNextMatch(false)}
                    className="btn-tactile inline-flex min-h-[46px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#1D4E89] px-5 py-2 font-display text-sm font-bold text-white"
                  >
                    <RotateCcw className="h-4 w-4" />
                    വീണ്ടും കളിക്കാം 🔁 (Rematch)
                  </button>
                  <button
                    type="button"
                    onClick={handleBackToLobby}
                    className="btn-tactile inline-flex min-h-[46px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#FAF7F0] px-4 py-2 font-display text-sm font-bold text-[#1E2433]"
                  >
                    Back to Lobby
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}

          <ReactionBar />
        </div>

        <aside className={`${showDrawer ? 'block' : 'hidden'} min-w-0 space-y-4 lg:block`}>
          <ScoreboardDrawer />
          <MiniChat compact />
        </aside>
      </div>
    </div>
  );
}
