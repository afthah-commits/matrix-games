import confetti from 'canvas-confetti';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, MessageSquare, Shield, Timer } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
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
import { FinalPodium } from '../kallanum-policeum/components/FinalPodium';
import {
  createInitial2048State,
  createSeeded2048Board,
  pick2048BotMove,
  slide2048Board,
} from './engine';
import type { SlideDir, Tile2048GameState } from './types';

const TILE_STYLES: Record<number, string> = {
  0: 'bg-[#FAF7F0] text-transparent border-[#1E2433]/10',
  2: 'bg-[#FFFDF8] text-[#1E2433] border-[#1E2433]/20',
  4: 'bg-[#F5ECD7] text-[#1E2433] border-[#1E2433]/25',
  8: 'bg-[#FCECE7] text-[#D95D39] border-[#D95D39]/40',
  16: 'bg-[#F7C5A8] text-[#8C2F13] border-[#D95D39]',
  32: 'bg-[#D95D39] text-white border-[#1E2433]',
  64: 'bg-[#E5A93B] text-[#1E2433] border-[#1E2433]',
  128: 'bg-[#E8F3EB] text-[#2E6F40] border-[#2E6F40]',
  256: 'bg-[#2E6F40] text-white border-[#1E2433]',
  512: 'bg-[#1D4E89] text-white border-[#1E2433]',
  1024: 'bg-[#7B4B94] text-white border-[#1E2433]',
  2048: 'bg-[#1E2433] text-[#E5A93B] border-[#E5A93B]',
};

export function Tile2048Game(_props: GameComponentProps) {
  const { room, profile, isHost, mutateRoomState, resetScores } = useRoom();
  const { sound } = useSound();
  const { themeId, theme, cycleTheme } = useBoardTheme();

  const gameState = room?.gameState as Tile2048GameState | null | undefined;
  const seed = gameState?.seed ?? 1;

  const [localBoard, setLocalBoard] = useState<{
    seed: number;
    grid: number[];
    spawnStep: number;
    score: number;
    highestTile: number;
    gameOver: boolean;
  }>(() => {
    const init = createSeeded2048Board(seed);
    return {
      seed,
      grid: init.grid,
      spawnStep: init.spawnStep,
      score: 0,
      highestTile: Math.max(...init.grid),
      gameOver: false,
    };
  });

  const [secondsLeft, setSecondsLeft] = useState(90);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const swipeRef = useRef<{ x: number; y: number } | null>(null);
  const botBoardsRef = useRef<
    Record<string, { grid: number[]; spawnStep: number; score: number; highestTile: number; gameOver: boolean }>
  >({});

  // Re-initialize local + bot boards whenever match seed changes
  useEffect(() => {
    if (!gameState) return;
    if (localBoard.seed !== gameState.seed) {
      const init = createSeeded2048Board(gameState.seed);
      setLocalBoard({
        seed: gameState.seed,
        grid: init.grid,
        spawnStep: init.spawnStep,
        score: 0,
        highestTile: Math.max(...init.grid),
        gameOver: false,
      });
    }
    if (isHost && room) {
      gameState.activePlayerIds.forEach((pid) => {
        if (room.players[pid]?.isBot && !botBoardsRef.current[pid]) {
          const init = createSeeded2048Board(gameState.seed);
          botBoardsRef.current[pid] = {
            grid: init.grid,
            spawnStep: init.spawnStep,
            score: 0,
            highestTile: Math.max(...init.grid),
            gameOver: false,
          };
        }
      });
    }
  }, [gameState, isHost, localBoard.seed, room]);

  const handleSlide = useCallback(
    (dir: SlideDir) => {
      if (!gameState || gameState.phase !== 'playing' || localBoard.gameOver) return;
      const res = slide2048Board(
        localBoard.grid,
        dir,
        gameState.seed,
        localBoard.spawnStep
      );
      if (!res.moved) return;

      if (res.gainedScore > 0) {
        sound.playPop();
        navigator.vibrate?.(res.gainedScore >= 16 ? 25 : 12);
      } else {
        sound.playFlipCard();
      }

      const nextScore = localBoard.score + res.gainedScore;
      setLocalBoard({
        seed: gameState.seed,
        grid: res.nextGrid,
        spawnStep: res.nextSpawnStep,
        score: nextScore,
        highestTile: res.highestTile,
        gameOver: res.gameOver,
      });

      mutateRoomState<Tile2048GameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'playing') return null;
        return {
          ...curr,
          gameState: {
            ...gs,
            progress: {
              ...(gs.progress || {}),
              [profile.id]: {
                score: nextScore,
                highestTile: res.highestTile,
                gameOver: res.gameOver,
              },
            },
          },
        };
      });
    },
    [gameState, localBoard, mutateRoomState, profile.id, sound]
  );

  // Keyboard arrow / WASD support
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w') {
        e.preventDefault();
        handleSlide('UP');
      } else if (e.key === 'ArrowDown' || e.key === 's') {
        e.preventDefault();
        handleSlide('DOWN');
      } else if (e.key === 'ArrowLeft' || e.key === 'a') {
        e.preventDefault();
        handleSlide('LEFT');
      } else if (e.key === 'ArrowRight' || e.key === 'd') {
        e.preventDefault();
        handleSlide('RIGHT');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleSlide]);

  // Timer & Host end-of-match scoring
  const gamePhase = gameState?.phase;
  const endsAt = gameState?.endsAt ?? 0;

  useEffect(() => {
    if (gamePhase !== 'playing' || !endsAt) return;

    const tick = () => {
      const rem = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setSecondsLeft(rem);

      if (rem <= 0 && isHost) {
        if (Date.now() < endsAt - 300) return;
        mutateRoomState<Tile2048GameState>((curr) => {
          const gs = curr.gameState;
          if (!gs || gs.phase !== 'playing') return null;

          const sorted = Object.entries(gs.progress || {}).sort((a, b) => b[1].score - a[1].score);
          const winnerId =
            sorted.length >= 2 && sorted[0][1].score === sorted[1][1].score
              ? 'tie'
              : sorted[0]?.[0] ?? 'tie';

          const nextPlayers: Record<string, Player> = { ...curr.players };
          Object.entries(nextPlayers).forEach(([pid, pl]) => {
            const pts = (gs.progress || {})[pid]?.score ?? 0;
            nextPlayers[pid] = {
              ...pl,
              score: (pl.score || 0) + pts,
              roundScores: [...(pl.roundScores || []), pts],
            };
          });

          sound.playFanfare();
          confetti({ particleCount: 85, spread: 70, origin: { y: 0.6 } });

          return {
            ...curr,
            players: nextPlayers,
            gameState: {
              ...gs,
              phase: 'finished',
              winnerId,
            },
          };
        });
      }
    };

    tick();
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [endsAt, gamePhase, isHost, mutateRoomState, sound]);

  // Practice Bots execute real greedy-corner 2048 moves with staggered 2.0-3.5s pacing
  useEffect(() => {
    if (!isHost || !room || gamePhase !== 'playing') return;

    const nextActAt: Record<string, number> = {};
    const startNow = Date.now();
    Object.values(room.players || {})
      .filter((p) => p.isBot)
      .forEach((p, idx) => {
        nextActAt[p.id] = getInitialBotNextActAt(idx, startNow);
      });

    const interval = setInterval(() => {
      const now = Date.now();
      mutateRoomState<Tile2048GameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'playing') return null;

        let changed = false;
        const nextProgress = { ...gs.progress };

        gs.activePlayerIds.forEach((pid, idx) => {
          if (!curr.players[pid]?.isBot) return;
          if (now < (nextActAt[pid] ?? 0)) return;
          nextActAt[pid] = now + getBotThinkDelayMs(idx);
          const b = botBoardsRef.current[pid];
          if (!b || b.gameOver) return;
          const dir = pick2048BotMove(b.grid, gs.seed, b.spawnStep);
          if (!dir) {
            b.gameOver = true;
            return;
          }
          const res = slide2048Board(b.grid, dir, gs.seed, b.spawnStep);
          if (res.moved) {
            b.grid = res.nextGrid;
            b.spawnStep = res.nextSpawnStep;
            b.score += res.gainedScore;
            b.highestTile = res.highestTile;
            b.gameOver = res.gameOver;
            nextProgress[pid] = {
              score: b.score,
              highestTile: b.highestTile,
              gameOver: b.gameOver,
            };
            changed = true;
          }
        });

        return changed ? { ...curr, gameState: { ...gs, progress: nextProgress } } : null;
      });
    }, 400);

    return () => clearInterval(interval);
  }, [gamePhase, isHost, mutateRoomState, room]);

  const handlePlayAgain = useCallback(async () => {
    if (!gameState) return;
    sound.playPaperRustle();
    botBoardsRef.current = {};
    await resetScores();
    await mutateRoomState<Tile2048GameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      return {
        ...curr,
        status: 'playing',
        gameState: createInitial2048State(ordered, gameState.settings),
      };
    });
  }, [gameState, mutateRoomState, resetScores, sound]);

  const handleBackToLobby = useCallback(async () => {
    sound.playPop();
    await mutateRoomState<Tile2048GameState>((curr) => ({
      ...curr,
      status: 'lobby',
      gameState: null,
    }));
  }, [mutateRoomState, sound]);

  if (!room || !gameState) return null;

  const contestants = (gameState.activePlayerIds || [])
    .map((id) => room.players[id])
    .filter(Boolean);

  const onSwipeStart = (e: ReactPointerEvent<HTMLDivElement>) => {
    swipeRef.current = { x: e.clientX, y: e.clientY };
  };

  const onSwipeEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!swipeRef.current) return;
    const dx = e.clientX - swipeRef.current.x;
    const dy = e.clientY - swipeRef.current.y;
    swipeRef.current = null;
    if (Math.hypot(dx, dy) < 20) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      handleSlide(dx > 0 ? 'RIGHT' : 'LEFT');
    } else {
      handleSlide(dy > 0 ? 'DOWN' : 'UP');
    }
  };

  return (
    <div className="space-y-2 sm:space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] px-3 py-1.5 shadow-[0_3px_0_rgba(30,36,51,0.1)] sm:px-4 sm:py-2">
        <div className="flex min-w-0 items-center gap-2">
          {isHost ? (
            <button
              type="button"
              onClick={handleBackToLobby}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] px-2 py-1 text-xs font-bold text-[#1E2433]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Lobby
            </button>
          ) : null}
          <div className="min-w-0">
            <p className="truncate font-display text-xs font-bold text-[#1E2433] sm:text-sm">
              2048 ഡ്യുവൽ · സ്കോർ: {localBoard.score}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {gameState.phase === 'playing' ? (
            <span
              className={`inline-flex h-9 items-center gap-1 rounded-xl border-2 border-[#1E2433] px-2.5 font-display text-xs font-bold sm:text-sm ${
                secondsLeft <= 10
                  ? 'animate-pulse bg-[#D95D39] text-white'
                  : 'bg-[#E7F0FA] text-[#1D4E89]'
              }`}
            >
              <Timer className="h-3.5 w-3.5" />
              {secondsLeft}s
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4E89]">
              <Shield className="h-3.5 w-3.5" />
              {room.code}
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
            className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[#1E2433]/20 bg-[#FAF7F0] px-2 py-1 text-xs font-bold text-[#1E2433] lg:hidden"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            ചാറ്റ്
          </button>
        </div>
      </div>

      {gameState.phase === 'finished' ? (
        <FinalPodium
          playersList={contestants}
          isHost={isHost}
          onPlayAgain={handlePlayAgain}
          onBackToLobby={handleBackToLobby}
        />
      ) : (
        <div className="grid gap-2 lg:grid-cols-[1.55fr_0.95fr]">
          <div className="space-y-1.5 sm:space-y-3">
            {/* Live Mini-Leaderboard Strip */}
            <div className="grid grid-cols-2 gap-1 sm:grid-cols-4 sm:gap-2">
              {(gameState.activePlayerIds || []).map((pid) => {
                const p = room.players[pid];
                const prog = (gameState.progress || {})[pid] ?? { score: 0, highestTile: 2, gameOver: false };
                if (!p) return null;
                return (
                  <div
                    key={pid}
                    className={`flex items-center justify-between rounded-xl border-2 px-2 py-0.5 sm:px-2.5 sm:py-1 ${
                      pid === profile.id
                        ? 'border-[#2E6F40] bg-[#E8F3EB]/60'
                        : 'border-[#1E2433]/15 bg-[#FFFDF8]'
                    }`}
                  >
                    <p className="truncate font-display text-[11px] font-bold text-[#1E2433] sm:text-xs">
                      {p.name}
                    </p>
                    <div className="flex shrink-0 items-baseline gap-1">
                      <span className="font-hand text-sm font-bold text-[#2E6F40] sm:text-lg">
                        {prog.score}
                      </span>
                      <span className="rounded bg-[#FDF5E2] px-1 text-[10px] font-bold text-[#9B6B0D]">
                        {prog.highestTile}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 4x4 Tile Grid (Swipe Enabled) */}
            <div
              data-testid="tile-2048-board"
              onPointerDown={onSwipeStart}
              onPointerUp={onSwipeEnd}
              className={`mx-auto w-full max-w-[260px] rounded-3xl border-2 p-2 shadow-[0_5px_0_#1E2433] touch-none overscroll-none select-none sm:max-w-[360px] sm:p-3 ${theme.boardBg} ${theme.boardBorder}`}
            >
              <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
                {localBoard.grid.map((val, idx) => (
                  <div
                    key={idx}
                    className={`flex aspect-square items-center justify-center rounded-xl border-2 font-display text-base font-bold sm:rounded-2xl sm:text-2xl ${
                      TILE_STYLES[val] ?? 'bg-[#1E2433] text-[#E5A93B] border-[#E5A93B]'
                    }`}
                  >
                    {val > 0 ? val : ''}
                  </div>
                ))}
              </div>
            </div>

            {/* Mobile D-Pad */}
            <div className="mx-auto grid w-44 grid-cols-3 gap-1 sm:w-52 sm:gap-2">
              <div />
              <button
                type="button"
                data-testid="tile-dir-UP"
                aria-label="Slide Up"
                onClick={() => handleSlide('UP')}
                className="btn-tactile flex min-h-[38px] items-center justify-center rounded-xl border-2 border-[#1E2433] bg-[#FFFDF8] sm:min-h-[50px] sm:rounded-2xl"
              >
                <ArrowUp className="h-5 w-5" />
              </button>
              <div />
              <button
                type="button"
                data-testid="tile-dir-LEFT"
                aria-label="Slide Left"
                onClick={() => handleSlide('LEFT')}
                className="btn-tactile flex min-h-[38px] items-center justify-center rounded-xl border-2 border-[#1E2433] bg-[#FFFDF8] sm:min-h-[50px] sm:rounded-2xl"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                data-testid="tile-dir-DOWN"
                aria-label="Slide Down"
                onClick={() => handleSlide('DOWN')}
                className="btn-tactile flex min-h-[38px] items-center justify-center rounded-xl border-2 border-[#1E2433] bg-[#FFFDF8] sm:min-h-[50px] sm:rounded-2xl"
              >
                <ArrowDown className="h-5 w-5" />
              </button>
              <button
                type="button"
                data-testid="tile-dir-RIGHT"
                aria-label="Slide Right"
                onClick={() => handleSlide('RIGHT')}
                className="btn-tactile flex min-h-[38px] items-center justify-center rounded-xl border-2 border-[#1E2433] bg-[#FFFDF8] sm:min-h-[50px] sm:rounded-2xl"
              >
                <ArrowRight className="h-5 w-5" />
              </button>
            </div>

            <ReactionBar />
          </div>

          <aside className={`${drawerOpen ? 'block' : 'hidden'} space-y-4 lg:block`}>
            <ScoreboardDrawer />
            <MiniChat compact />
          </aside>
        </div>
      )}
    </div>
  );
}
