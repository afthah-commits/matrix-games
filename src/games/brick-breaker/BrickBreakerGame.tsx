import confetti from 'canvas-confetti';
import { Eye, Heart, MessageSquare, RotateCcw, Users } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { BoardThemeButton } from '../../components/room/BoardThemeButton';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { getBotThinkDelayMs, getInitialBotNextActAt } from '../../utils/botPacing';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { useBoardTheme } from '../../utils/boardThemes';
import { rotateQueueForNextMatch } from '../hand-cricket/engine';
import {
  BRICK_COLS,
  BRICK_H,
  BRICK_W,
  buildBrickGrid,
  createInitialBrickBreakerState,
  type BrickCell,
} from './engine';
import type { BrickBreakerGameState } from './types';

export function BrickBreakerGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();
  const { themeId, theme, cycleTheme } = useBoardTheme();
  const themeRef = useRef(theme);
  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  const gameState = room?.gameState as BrickBreakerGameState | null | undefined;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const paddleXRef = useRef<number>(BRICK_W / 2);
  const bricksRef = useRef<BrickCell[]>([]);
  const ballRef = useRef({ x: BRICK_W / 2, y: BRICK_H - 60, vx: 165, vy: -220 });
  const livesRef = useRef(3);
  const scoreRef = useRef(0);
  const rowsClearedRef = useRef(0);
  const appliedPenaltiesRef = useRef(0);
  const lastSyncRef = useRef(0);
  const keysRef = useRef<Set<string>>(new Set());

  const [myLives, setMyLives] = useState(3);
  const [myScore, setMyScore] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const playerMap = useMemo(() => {
    const map: Record<string, Player> = {};
    playersList.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [playersList]);

  const phase = gameState?.phase ?? null;
  const targetRows = gameState?.settings.targetRows ?? 4;

  useEffect(() => {
    if (phase === 'finished') {
      sound.playFanfare();
      confetti({ particleCount: 70, spread: 65, origin: { y: 0.7 } });
    }
  }, [phase, sound]);

  const p0Id = gameState?.rotationOrder?.[0];
  const p1Id = gameState?.rotationOrder?.[1];
  const isParticipant = profile.id === p0Id || profile.id === p1Id;
  const oppId = profile.id === p0Id ? p1Id : p0Id;

  // Bot simulation on host with staggered 2.0-3.5s pacing
  useEffect(() => {
    if (!isHost || phase !== 'playing' || !p0Id || !p1Id) return;
    const bots = [p0Id, p1Id].filter((id) => playerMap[id]?.isBot);
    if (bots.length === 0) return;

    const nextActAt: Record<string, number> = {};
    const startNow = Date.now();
    bots.forEach((bId, idx) => {
      nextActAt[bId] = getInitialBotNextActAt(idx, startNow);
    });

    const id = window.setInterval(() => {
      const now = Date.now();
      const dueBots = bots.filter((bId) => now >= (nextActAt[bId] ?? 0));
      if (dueBots.length === 0) return;

      dueBots.forEach((bId, idx) => {
        nextActAt[bId] = now + getBotThinkDelayMs(idx);
      });

      void mutateRoomState<BrickBreakerGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'playing') return null;
        const nextStats = { ...gs.stats };
        for (const bId of dueBots) {
          const cur = nextStats[bId];
          if (!cur || cur.lives <= 0) continue;
          const drop = Math.random() < 0.08 ? 1 : 0;
          const smash = 1 + Math.floor(Math.random() * 2);
          const nextBricks = Math.max(0, cur.bricksLeft - smash);
          const nextLives = Math.max(0, cur.lives - drop);
          nextStats[bId] = {
            ...cur,
            bricksLeft: nextBricks,
            lives: nextLives,
            score: cur.score + smash * 15,
          };
          if (nextBricks === 0 || nextLives === 0) {
            const other = bId === p0Id ? p1Id : p0Id;
            const winId = nextBricks === 0 ? bId : other;
            return {
              ...curr,
              gameState: {
                ...gs,
                phase: 'finished',
                stats: nextStats,
                winnerId: winId,
                lastAction: `${curr.players?.[winId]?.name ?? 'Winner'} won the Brick Duel!`,
              },
            };
          }
        }
        return { ...curr, gameState: { ...gs, stats: nextStats } };
      });
    }, 400);
    return () => window.clearInterval(id);
  }, [isHost, phase, p0Id, p1Id, playerMap, mutateRoomState]);

  // Apply incoming penalty rows pushed from opponent
  const incomingPenalties = gameState?.penaltiesFor[profile.id] ?? 0;
  useEffect(() => {
    if (phase !== 'playing' || !isParticipant) return;
    while (appliedPenaltiesRef.current < incomingPenalties) {
      appliedPenaltiesRef.current += 1;
      bricksRef.current = bricksRef.current.map((b) => ({ ...b, r: b.r + 1 }));
      let nextId = Date.now();
      for (let c = 0; c < BRICK_COLS; c++) {
        bricksRef.current.push({
          id: nextId++,
          r: 0,
          c,
          color: '#64748B',
          alive: true,
        });
      }
      sound.playTick();
    }
  }, [incomingPenalties, isParticipant, phase, sound]);

  useEffect(() => {
    if (phase !== 'playing') return;
    const onDown = (e: KeyboardEvent) => keysRef.current.add(e.code);
    const onUp = (e: KeyboardEvent) => keysRef.current.delete(e.code);
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [phase]);

  const reportProgress = useCallback(
    (rowsClearedDelta: number, force = false) => {
      if (!isParticipant || !oppId) return;
      const now = Date.now();
      if (!force && rowsClearedDelta === 0 && now - lastSyncRef.current < 320) return;
      lastSyncRef.current = now;

      const curLives = livesRef.current;
      const curScore = scoreRef.current;
      const left = bricksRef.current.filter((b) => b.alive).length;
      const clearedTotal = rowsClearedRef.current;

      void mutateRoomState<BrickBreakerGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'playing') return null;

        const nextStats = {
          ...(gs.stats || {}),
          [profile.id]: {
            lives: curLives,
            score: curScore,
            bricksLeft: left,
            rowsCleared: clearedTotal,
          },
        };
        const nextPenalties = { ...(gs.penaltiesFor || {}) };
        if (rowsClearedDelta > 0) {
          nextPenalties[oppId] = (nextPenalties[oppId] ?? 0) + rowsClearedDelta;
        }

        const nextPlayers = { ...curr.players };
        if (nextPlayers[profile.id]) {
          nextPlayers[profile.id] = { ...nextPlayers[profile.id], score: curScore };
        }

        if (left === 0 || curLives <= 0) {
          const winnerId = left === 0 ? profile.id : oppId;
          const wName = curr.players?.[winnerId]?.name ?? 'Winner';
          if (nextPlayers[winnerId]) {
            nextPlayers[winnerId] = {
              ...nextPlayers[winnerId],
              score: (nextPlayers[winnerId].score ?? 0) + 50,
            };
          }
          return {
            ...curr,
            players: nextPlayers,
            gameState: {
              ...gs,
              phase: 'finished',
              stats: nextStats,
              penaltiesFor: nextPenalties,
              winnerId,
              lastAction:
                left === 0
                  ? `🧱 ${profile.name} smashed every brick to win!`
                  : `💔 Out of lives — ${wName} wins!`,
            },
          };
        }

        return {
          ...curr,
          players: nextPlayers,
          gameState: {
            ...gs,
            stats: nextStats,
            penaltiesFor: nextPenalties,
            lastAction:
              rowsClearedDelta > 0
                ? `🔥 ${profile.name} cleared a row & dropped bricks on rival!`
                : gs.lastAction,
          },
        };
      });
    },
    [isParticipant, oppId, mutateRoomState, profile.id, profile.name]
  );

  // 60fps Canvas Loop
  useEffect(() => {
    if (phase !== 'playing') return;
    bricksRef.current = buildBrickGrid(targetRows);
    ballRef.current = { x: BRICK_W / 2, y: BRICK_H - 70, vx: 160, vy: -225 };
    livesRef.current = 3;
    scoreRef.current = 0;
    rowsClearedRef.current = 0;
    appliedPenaltiesRef.current = 0;
    paddleXRef.current = BRICK_W / 2;

    const clearedRowSet = new Set<number>();
    const padW = 78;
    const padH = 12;
    const padY = BRICK_H - 28;
    const ballR = 7;
    const brickW = (BRICK_W - 24) / BRICK_COLS;
    const brickH = 20;

    let rafId = 0;
    let lastPerf = performance.now();

    const loop = (perfNow: number) => {
      const dt = Math.min(0.033, Math.max(0.004, (perfNow - lastPerf) / 1000));
      lastPerf = perfNow;

      if (isParticipant) {
        if (keysRef.current.has('ArrowLeft') || keysRef.current.has('KeyA')) {
          paddleXRef.current -= 340 * dt;
        }
        if (keysRef.current.has('ArrowRight') || keysRef.current.has('KeyD')) {
          paddleXRef.current += 340 * dt;
        }
        paddleXRef.current = Math.max(padW / 2, Math.min(BRICK_W - padW / 2, paddleXRef.current));

        const b = ballRef.current;
        b.x += b.vx * dt;
        b.y += b.vy * dt;

        if (b.x - ballR < 0) {
          b.x = ballR;
          b.vx = Math.abs(b.vx);
          sound.playPop();
        } else if (b.x + ballR > BRICK_W) {
          b.x = BRICK_W - ballR;
          b.vx = -Math.abs(b.vx);
          sound.playPop();
        }
        if (b.y - ballR < 0) {
          b.y = ballR;
          b.vy = Math.abs(b.vy);
          sound.playPop();
        }

        // Paddle bounce
        if (
          b.vy > 0 &&
          b.y + ballR >= padY &&
          b.y - ballR <= padY + padH &&
          b.x >= paddleXRef.current - padW / 2 - 4 &&
          b.x <= paddleXRef.current + padW / 2 + 4
        ) {
          const hitOffset = (b.x - paddleXRef.current) / (padW / 2);
          const speed = Math.min(360, Math.hypot(b.vx, b.vy) * 1.01);
          const ang = hitOffset * (Math.PI * 0.36) - Math.PI / 2;
          b.vx = Math.cos(ang) * speed;
          b.vy = Math.sin(ang) * speed;
          b.y = padY - ballR;
          sound.playHockeyHit();
        }

        // Brick collisions
        let rowClearedNow = 0;
        for (const br of bricksRef.current) {
          if (!br.alive) continue;
          const bx = 12 + br.c * brickW + 2;
          const by = 24 + br.r * (brickH + 4);
          const bw = brickW - 4;
          if (
            b.x + ballR > bx &&
            b.x - ballR < bx + bw &&
            b.y + ballR > by &&
            b.y - ballR < by + brickH
          ) {
            br.alive = false;
            b.vy = -b.vy;
            scoreRef.current += 15;
            setMyScore(scoreRef.current);
            sound.playFruitEat();
            navigator.vibrate?.(15);

            if (!clearedRowSet.has(br.r)) {
              const rowAlive = bricksRef.current.some(
                (other) => other.r === br.r && other.alive
              );
              if (!rowAlive) {
                clearedRowSet.add(br.r);
                rowClearedNow += 1;
                rowsClearedRef.current += 1;
              }
            }
            break;
          }
        }

        if (b.y > BRICK_H + 10) {
          livesRef.current = Math.max(0, livesRef.current - 1);
          setMyLives(livesRef.current);
          sound.playEliminate();
          navigator.vibrate?.(45);
          if (livesRef.current > 0) {
            b.x = paddleXRef.current;
            b.y = padY - 18;
            b.vx = 155;
            b.vy = -225;
          }
          reportProgress(0, true);
        } else if (rowClearedNow > 0 || bricksRef.current.every((x) => !x.alive)) {
          reportProgress(rowClearedNow, true);
        } else {
          reportProgress(0, false);
        }
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        const activeTheme = themeRef.current;
        ctx.clearRect(0, 0, BRICK_W, BRICK_H);
        ctx.fillStyle = activeTheme.surfacePrimary;
        ctx.fillRect(0, 0, BRICK_W, BRICK_H);

        for (const br of bricksRef.current) {
          if (!br.alive) continue;
          const bx = 12 + br.c * brickW + 2;
          const by = 24 + br.r * (brickH + 4);
          ctx.fillStyle = br.color;
          ctx.beginPath();
          ctx.roundRect(bx, by, brickW - 4, brickH, 4);
          ctx.fill();
        }

        // Paddle
        ctx.fillStyle = activeTheme.frameInner;
        ctx.beginPath();
        ctx.roundRect(paddleXRef.current - padW / 2, padY, padW, padH, 6);
        ctx.fill();

        // Ball
        ctx.beginPath();
        ctx.arc(ballRef.current.x, ballRef.current.y, ballR, 0, Math.PI * 2);
        ctx.fillStyle = '#C84B31';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = activeTheme.lineColor;
        ctx.stroke();
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [phase, targetRows, isParticipant, reportProgress, sound]);

  const handlePointerPaddle = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!isParticipant || phase !== 'playing') return;
    if (e.type === 'pointerdown') {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Synthetic events may lack pointer capture
      }
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * BRICK_W;
    paddleXRef.current = x;
  };

  const handleNextMatch = async (rotate: boolean) => {
    if (!isHost || !gameState) return;
    sound.playPaperRustle();
    await mutateRoomState<BrickBreakerGameState>((curr) => {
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
        gameState: createInitialBrickBreakerState(
          ordered,
          gs.settings,
          nextRotation,
          gs.matchScores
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

  const oppPlayer = oppId ? playerMap[oppId] : undefined;
  const oppStats = oppId ? (gameState.stats || {})[oppId] : undefined;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-2.5 py-2 sm:gap-3 sm:px-4 sm:py-3">
      <div className="paper-card flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 sm:px-3.5 sm:py-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-lg bg-[#FCEAEA] px-2 py-0.5 text-xs font-extrabold text-[#C84B31]">
            <Heart className="h-3.5 w-3.5 fill-current" /> {myLives}
          </span>
          <span className="text-xs font-bold text-[#1E3A5F]">
            സ്കോർ: {myScore} · എതിരാളി: {oppStats?.bricksLeft ?? 0}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {!isParticipant && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF5E2] px-2 py-0.5 text-[11px] font-bold text-[#9B6B0D]">
              <Eye className="h-3 w-3" /> Spectator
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
            onClick={() => setDrawerOpen((v) => !v)}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[#E2DCD0] bg-white px-2 py-1 text-xs font-bold text-[#1E3A5F] lg:hidden"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            ചാറ്റ്
          </button>
          {isHost && (
            <button
              type="button"
              onClick={handleBackToLobby}
              className="min-h-[36px] rounded-xl border border-[#E2DCD0] bg-white px-2.5 py-1 text-xs font-bold text-[#64748B]"
            >
              Lobby
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 lg:grid-cols-12 lg:gap-3">
        <div className="flex flex-col items-center gap-2 lg:col-span-8">
          <div className="paper-card flex w-full flex-col items-center gap-1.5 p-2 sm:gap-2.5 sm:p-4">
            <div className="flex w-full max-w-[285px] items-center justify-between text-[11px] font-bold text-[#64748B] sm:max-w-[360px] sm:text-xs">
              <span>വലിച്ചു നീക്കൂ · കട്ട പൊട്ടിക്കൂ!</span>
              <span>
                {oppPlayer?.name ?? 'എതിരാളി'}: {oppStats?.lives ?? 0} ❤️
              </span>
            </div>

            <canvas
              ref={canvasRef}
              data-testid="brick-canvas"
              width={BRICK_W}
              height={BRICK_H}
              onPointerDown={handlePointerPaddle}
              onPointerMove={handlePointerPaddle}
              className="aspect-[360/420] w-full max-w-[285px] rounded-2xl border-2 border-[#1E3A5F]/20 shadow-inner touch-none overscroll-none cursor-ew-resize sm:max-w-[360px]"
            />
          </div>

          {gameState.phase === 'finished' && (
            <div className="paper-card w-full space-y-3 border-2 border-[#2E6F40]/40 bg-[#F4FAF5] p-3 text-center sm:p-4">
              <h3 className="font-display text-base font-extrabold text-[#1E3A5F] sm:text-lg">
                {gameState.lastAction}
              </h3>

              {isHost ? (
                <div className="flex flex-wrap justify-center gap-2">
                  {(gameState.rotationOrder || []).length > 2 && (
                    <button
                      type="button"
                      onClick={() => void handleNextMatch(true)}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-[#2E6F40] px-4 py-2 text-xs font-extrabold text-white shadow"
                    >
                      <Users className="h-4 w-4" /> Rotate Challenger
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="instant-rematch-btn"
                    onClick={() => void handleNextMatch(false)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-[#1E3A5F] px-4 py-2 text-xs font-extrabold text-white shadow"
                  >
                    <RotateCcw className="h-4 w-4" /> വീണ്ടും കളിക്കാം 🔁 (Rematch)
                  </button>
                  <button
                    type="button"
                    onClick={handleBackToLobby}
                    className="min-h-[44px] rounded-2xl border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-bold text-[#475569]"
                  >
                    Back to Lobby
                  </button>
                </div>
              ) : (
                <p className="text-xs font-semibold text-[#64748B]">
                  Waiting for Host to start the next match...
                </p>
              )}
            </div>
          )}

          <ReactionBar />
        </div>

        <div className={`${drawerOpen ? 'flex' : 'hidden'} flex-col gap-3 lg:col-span-4 lg:flex`}>
          <ScoreboardDrawer />
          <MiniChat compact />
        </div>
      </div>
    </div>
  );
}
