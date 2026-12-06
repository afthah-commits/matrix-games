import confetti from 'canvas-confetti';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Shield, Timer } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { FinalPodium } from '../kallanum-policeum/components/FinalPodium';
import {
  ARENA_SIZE,
  createInitialSnakeState,
  pickSnakeBotDirection,
  stepSnakeWorld,
} from './engine';
import type { Direction, SnakeBattleGameState } from './types';

export function SnakeBattleGame(_props: GameComponentProps) {
  const { room, profile, isHost, mutateRoomState, resetScores } = useRoom();
  const { sound } = useSound();

  const gameState = room?.gameState as SnakeBattleGameState | null | undefined;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(60);

  const sendDirection = useCallback(
    async (dir: Direction) => {
      await mutateRoomState<SnakeBattleGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'playing') return null;
        if (!gs.snakes[profile.id]?.alive) return null;
        return {
          ...curr,
          gameState: {
            ...gs,
            directions: {
              ...(gs.directions || {}),
              [profile.id]: dir,
            },
          },
        };
      });
    },
    [mutateRoomState, profile.id]
  );

  // Keyboard arrow / WASD support
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w') sendDirection('UP');
      else if (e.key === 'ArrowDown' || e.key === 's') sendDirection('DOWN');
      else if (e.key === 'ArrowLeft' || e.key === 'a') sendDirection('LEFT');
      else if (e.key === 'ArrowRight' || e.key === 'd') sendDirection('RIGHT');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sendDirection]);

  const gamePhase = gameState?.phase;
  const gameSpeed = gameState?.settings.speed;

  // Host simulation tick loop
  useEffect(() => {
    if (!isHost || !room || gamePhase !== 'playing') return;
    const intervalMs = gameSpeed === 'fast' ? 150 : 225;

    const timer = setInterval(() => {
      mutateRoomState<SnakeBattleGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'playing') return null;

        const botDirs: Record<string, Direction> = {};
        gs.activePlayerIds.forEach((pid) => {
          if (curr.players[pid]?.isBot && gs.snakes[pid]?.alive) {
            botDirs[pid] = pickSnakeBotDirection(gs, pid);
          }
        });

        const step = stepSnakeWorld(gs, botDirs);
        if (step.ateFruit) sound.playFruitEat();
        if (step.crashOccurred) sound.playEliminate();

        const nextPlayers: Record<string, Player> = { ...curr.players };
        if (step.nextState.phase === 'finished') {
          Object.entries(step.nextState.snakes).forEach(([pid, s]) => {
            if (nextPlayers[pid]) {
              const pts = s.score + (step.nextState.winnerId === pid ? 40 : 0);
              nextPlayers[pid] = {
                ...nextPlayers[pid],
                score: (nextPlayers[pid].score || 0) + pts,
                roundScores: [...(nextPlayers[pid].roundScores || []), pts],
              };
            }
          });
          sound.playFanfare();
          confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
        }

        return {
          ...curr,
          players: nextPlayers,
          gameState: step.nextState,
        };
      });
    }, intervalMs);

    return () => clearInterval(timer);
  }, [gamePhase, gameSpeed, isHost, mutateRoomState, room, sound]);

  // Rush countdown display
  useEffect(() => {
    if (!gameState || gameState.phase !== 'playing' || !gameState.endsAt) return;
    const t = setInterval(() => {
      setSecondsLeft(Math.max(0, Math.ceil((gameState.endsAt! - Date.now()) / 1000)));
    }, 300);
    return () => clearInterval(t);
  }, [gameState]);

  // Render graph-paper snake arena onto Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !gameState) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 360;
    const cell = size / ARENA_SIZE;
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
      canvas.width = size * dpr;
      canvas.height = size * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Graph-paper fill
    ctx.fillStyle = '#FFFDF8';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(29, 78, 137, 0.1)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= ARENA_SIZE; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * cell, 0);
      ctx.lineTo(i * cell, size);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, i * cell);
      ctx.lineTo(size, i * cell);
      ctx.stroke();
    }

    // Fruits
    ctx.font = `${Math.floor(cell * 0.85)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    gameState.fruits.forEach((f) => {
      ctx.fillText(
        f.kind === 'mango' ? '🥭' : '🍌',
        f.x * cell + cell / 2,
        f.y * cell + cell / 2 + 1
      );
    });

    // Snakes
    Object.values(gameState.snakes).forEach((snake) => {
      if (!snake.alive) return;
      snake.segments.forEach((seg, idx) => {
        const px = seg.x * cell + 2;
        const py = seg.y * cell + 2;
        const w = cell - 4;
        ctx.fillStyle = snake.colorHex;
        ctx.globalAlpha = idx === 0 ? 1 : 0.82;
        ctx.beginPath();
        ctx.roundRect(px, py, w, w, idx === 0 ? 6 : 4);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
    });
  }, [gameState]);

  const handlePlayAgain = useCallback(async () => {
    if (!gameState) return;
    sound.playPaperRustle();
    await resetScores();
    await mutateRoomState<SnakeBattleGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialSnakeState(ordered, gameState.settings),
      };
    });
  }, [gameState, mutateRoomState, resetScores, sound]);

  const handleBackToLobby = useCallback(async () => {
    sound.playPop();
    await mutateRoomState<SnakeBattleGameState>((curr) => ({
      ...curr,
      status: 'lobby',
      gameState: null,
    }));
  }, [mutateRoomState, sound]);

  if (!room || !gameState) return null;

  const contestants = gameState.activePlayerIds
    .map((id) => room.players[id])
    .filter(Boolean);

  const onSwipeStart = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    swipeStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const onSwipeEnd = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!swipeStartRef.current) return;
    const dx = e.clientX - swipeStartRef.current.x;
    const dy = e.clientY - swipeStartRef.current.y;
    swipeStartRef.current = null;
    if (Math.hypot(dx, dy) < 18) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      sendDirection(dx > 0 ? 'RIGHT' : 'LEFT');
    } else {
      sendDirection(dy > 0 ? 'DOWN' : 'UP');
    }
  };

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
              Snake Battle ({gameState.settings.mode === 'rush' ? 'Fruit Rush' : 'Last Standing'})
            </p>
          </div>
        </div>

        {gameState.phase === 'playing' && gameState.settings.mode === 'rush' ? (
          <span className="inline-flex h-10 items-center gap-1 rounded-xl border-2 border-[#1E2433] bg-[#E7F0FA] px-3 font-display text-sm font-bold text-[#1D4E89]">
            <Timer className="h-4 w-4" />
            {secondsLeft}s
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4E89]">
            <Shield className="h-4 w-4" />
            {room.code}
          </span>
        )}
      </div>

      {gameState.phase === 'finished' ? (
        <FinalPodium
          playersList={contestants}
          isHost={isHost}
          onPlayAgain={handlePlayAgain}
          onBackToLobby={handleBackToLobby}
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1.55fr_0.95fr]">
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {gameState.activePlayerIds.map((pid) => {
                const p = room.players[pid];
                const s = gameState.snakes[pid];
                if (!p || !s) return null;
                return (
                  <div
                    key={pid}
                    className={`flex items-center justify-between rounded-2xl border-2 px-3 py-2 ${
                      s.alive ? 'border-[#1E2433]/20 bg-[#FFFDF8]' : 'border-[#1E2433]/10 bg-[#FAF7F0] opacity-50'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-full"
                        style={{ backgroundColor: s.colorHex }}
                      />
                      <span className="truncate font-display text-xs font-bold">{p.name}</span>
                    </div>
                    <span className="font-hand text-lg font-bold text-[#2E6F40]">{s.score}</span>
                  </div>
                );
              })}
            </div>

            <div className="mx-auto w-full max-w-[400px] overflow-hidden rounded-3xl border-2 border-[#1E2433] shadow-[0_8px_0_#1E2433]">
              <canvas
                ref={canvasRef}
                onPointerDown={onSwipeStart}
                onPointerUp={onSwipeEnd}
                className="aspect-square w-full touch-none select-none"
              />
            </div>

            {/* Mobile 4-Way D-Pad */}
            <div className="mx-auto grid w-52 grid-cols-3 gap-2">
              <div />
              <button
                type="button"
                aria-label="Move Up"
                onClick={() => sendDirection('UP')}
                className="btn-tactile flex min-h-[52px] items-center justify-center rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] text-[#1E2433]"
              >
                <ArrowUp className="h-5 w-5" />
              </button>
              <div />
              <button
                type="button"
                aria-label="Move Left"
                onClick={() => sendDirection('LEFT')}
                className="btn-tactile flex min-h-[52px] items-center justify-center rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] text-[#1E2433]"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Move Down"
                onClick={() => sendDirection('DOWN')}
                className="btn-tactile flex min-h-[52px] items-center justify-center rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] text-[#1E2433]"
              >
                <ArrowDown className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Move Right"
                onClick={() => sendDirection('RIGHT')}
                className="btn-tactile flex min-h-[52px] items-center justify-center rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] text-[#1E2433]"
              >
                <ArrowRight className="h-5 w-5" />
              </button>
            </div>

            <ReactionBar />
          </div>

          <aside className="space-y-4">
            <ScoreboardDrawer />
            <MiniChat compact />
          </aside>
        </div>
      )}
    </div>
  );
}
