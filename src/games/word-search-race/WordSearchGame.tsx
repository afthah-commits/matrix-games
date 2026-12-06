import confetti from 'canvas-confetti';
import { Check, Clock } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { FinalPodium } from '../kallanum-policeum/components/FinalPodium';
import {
  GRID_SIZE,
  claimWordByIndex,
  computeRaySelection,
  createInitialWordSearchState,
  matchWordSelection,
  pickBotWordIndex,
} from './engine';
import type { WordSearchGameState } from './types';
import { WORD_THEMES } from './wordThemes';

export function WordSearchGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();

  const gameState = room?.gameState as WordSearchGameState | null | undefined;
  const gridRef = useRef<HTMLDivElement | null>(null);
  const [dragStart, setDragStart] = useState<{ r: number; c: number } | null>(null);
  const [dragCurrent, setDragCurrent] = useState<{ r: number; c: number } | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(60);

  const playerMap = useMemo(() => {
    const map: Record<string, Player> = {};
    playersList.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [playersList]);

  const phase = gameState?.phase ?? null;
  const endsAt = gameState?.endsAt ?? 0;

  const syncScoresToRoom = useCallback(
    (currPlayers: Record<string, Player>, scores: Record<string, number>) => {
      const updated = { ...currPlayers };
      for (const [pid, sc] of Object.entries(scores)) {
        if (updated[pid]) {
          updated[pid] = { ...updated[pid], score: sc };
        }
      }
      return updated;
    },
    []
  );

  // Countdown tick & host timeout completion
  useEffect(() => {
    if (phase !== 'playing' || !endsAt) return;

    const tick = () => {
      const rem = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setSecondsLeft(rem);
      if (rem === 0 && isHost) {
        void mutateRoomState<WordSearchGameState>((curr) => {
          const gs = curr.gameState;
          if (!gs || gs.phase !== 'playing') return null;
          return {
            ...curr,
            players: syncScoresToRoom(curr.players, gs.scores),
            gameState: { ...gs, phase: 'podium' },
          };
        });
      }
    };

    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [phase, endsAt, isHost, mutateRoomState, syncScoresToRoom]);

  useEffect(() => {
    if (phase === 'podium') {
      sound.playFanfare();
      confetti({ particleCount: 70, spread: 65, origin: { y: 0.7 } });
    }
  }, [phase, sound]);

  const attemptClaim = useCallback(
    async (wordIdx: number, actorId: string, actorName: string) => {
      const res = await mutateRoomState<WordSearchGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs) return null;
        const nextGs = claimWordByIndex(gs, wordIdx, actorId, actorName);
        if (!nextGs) return null;
        return {
          ...curr,
          players: syncScoresToRoom(curr.players, nextGs.scores),
          gameState: nextGs,
        };
      });
      if (res) {
        sound.playGuessCorrect();
      }
    },
    [mutateRoomState, sound, syncScoresToRoom]
  );

  // Practice bot periodic word claims
  const unclaimedCount = gameState
    ? gameState.words.filter((w) => w.claimedBy === null).length
    : 0;

  useEffect(() => {
    if (!isHost || phase !== 'playing' || unclaimedCount === 0) return;
    const bots = playersList.filter((p) => p.isBot);
    if (bots.length === 0) return;

    const delay = 4800 + Math.floor(Math.random() * 2400);
    const timer = window.setTimeout(() => {
      if (!gameState) return;
      const idx = pickBotWordIndex(gameState);
      if (idx === null) return;
      const bot = bots[Math.floor(Math.random() * bots.length)];
      void attemptClaim(idx, bot.id, bot.name);
    }, delay);

    return () => window.clearTimeout(timer);
  }, [isHost, phase, unclaimedCount, playersList, gameState, attemptClaim]);

  const getCellFromClient = (clientX: number, clientY: number): { r: number; c: number } | null => {
    const el = gridRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const relX = clientX - rect.left;
    const relY = clientY - rect.top;
    if (relX < 0 || relY < 0 || relX > rect.width || relY > rect.height) return null;
    const c = Math.min(GRID_SIZE - 1, Math.max(0, Math.floor((relX / rect.width) * GRID_SIZE)));
    const r = Math.min(GRID_SIZE - 1, Math.max(0, Math.floor((relY / rect.height) * GRID_SIZE)));
    return { r, c };
  };

  const selectedCells = useMemo(() => {
    if (!dragStart || !dragCurrent) return [];
    return computeRaySelection(dragStart, dragCurrent);
  }, [dragStart, dragCurrent]);

  const selectedKeys = useMemo(() => {
    const set = new Set<string>();
    selectedCells.forEach((cell) => set.add(`${cell.r},${cell.c}`));
    return set;
  }, [selectedCells]);

  const claimedCellColorMap = useMemo(() => {
    const map = new Map<string, string>();
    if (!gameState) return map;
    for (const wp of gameState.words) {
      if (!wp.claimedBy) continue;
      const color = gameState.playerColors[wp.claimedBy] || '#2E6F40';
      for (const cell of wp.cells) {
        map.set(`${cell.r},${cell.c}`, color);
      }
    }
    return map;
  }, [gameState]);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!gameState || gameState.phase !== 'playing') return;
    const cell = getCellFromClient(e.clientX, e.clientY);
    if (!cell) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragStart(cell);
    setDragCurrent(cell);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragStart) return;
    const cell = getCellFromClient(e.clientX, e.clientY);
    if (cell) {
      setDragCurrent(cell);
    }
  };

  const finishDrag = () => {
    if (dragStart && dragCurrent && gameState) {
      const ray = computeRaySelection(dragStart, dragCurrent);
      const matchedIdx = matchWordSelection(gameState, ray);
      if (matchedIdx !== -1) {
        void attemptClaim(matchedIdx, profile.id, profile.name);
      } else if (ray.length >= 3) {
        sound.playTick();
      }
    }
    setDragStart(null);
    setDragCurrent(null);
  };

  const handlePlayAgain = async () => {
    if (!isHost) return;
    sound.playPaperRustle();
    await mutateRoomState<WordSearchGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs) return null;
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      return {
        ...curr,
        players: syncScoresToRoom(curr.players, {}),
        gameState: createInitialWordSearchState(ordered, gs.settings),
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

  if (gameState.phase === 'podium') {
    return (
      <div className="mx-auto max-w-4xl px-3 py-4 sm:px-4">
        <FinalPodium
          playersList={playersList}
          isHost={isHost}
          onPlayAgain={handlePlayAgain}
          onBackToLobby={handleBackToLobby}
        />
      </div>
    );
  }

  const pack = WORD_THEMES[gameState.settings.theme] ?? WORD_THEMES.kerala;
  const foundCount = gameState.words.filter((w) => w.claimedBy !== null).length;
  const myColor = gameState.playerColors[profile.id] || '#1E3A5F';
  const liveWord = selectedCells
    .map((cell) => gameState.grid[cell.r]?.[cell.c] ?? '')
    .join('');

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-64px)] w-full max-w-6xl flex-col gap-3 px-3 py-3 sm:px-4">
      {/* Header */}
      <div className="paper-card flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <span className="rounded-lg bg-[#E8F3EB] px-2.5 py-1 text-xs font-extrabold text-[#2E6F40]">
            {pack.label}
          </span>
          <span className="text-xs font-bold text-[#1E3A5F]">
            {foundCount} / {gameState.words.length} Found
          </span>
          <span className="hidden text-xs text-[#64748B] sm:inline">
            • {gameState.lastClaimText}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold ${
              secondsLeft <= 10
                ? 'bg-[#FCEAEA] text-[#C84B31] animate-pulse'
                : 'bg-[#EEF4FB] text-[#1E3A5F]'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            {secondsLeft}s
          </div>
          {isHost && (
            <button
              type="button"
              onClick={handleBackToLobby}
              className="min-h-[38px] rounded-xl border border-[#E2DCD0] bg-white px-2.5 py-1 text-xs font-bold text-[#64748B] hover:text-[#1E3A5F]"
            >
              Lobby
            </button>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="flex flex-col gap-3 lg:col-span-8">
          {/* Interactive 10x10 Grid */}
          <div className="paper-card flex flex-col items-center gap-2.5 p-3 sm:p-4">
            <div className="flex w-full items-center justify-between text-xs">
              <span className="font-semibold text-[#64748B]">
                Swipe or drag across letters to claim a word
              </span>
              <span
                className="min-h-[22px] rounded-md px-2 py-0.5 font-mono text-xs font-extrabold text-white"
                style={{ backgroundColor: liveWord ? myColor : 'transparent' }}
              >
                {liveWord}
              </span>
            </div>

            <div
              ref={gridRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={finishDrag}
              onPointerCancel={finishDrag}
              className="grid w-full max-w-[420px] select-none grid-cols-10 gap-1 rounded-2xl border-2 border-[#1E3A5F]/20 bg-[#FAF6EE] p-2 shadow-inner touch-none"
            >
              {gameState.grid.map((row, r) =>
                row.map((letter, c) => {
                  const key = `${r},${c}`;
                  const isSelected = selectedKeys.has(key);
                  const claimedColor = claimedCellColorMap.get(key);
                  return (
                    <div
                      key={key}
                      className="flex aspect-square items-center justify-center rounded-lg border text-sm font-extrabold transition-transform sm:text-base"
                      style={{
                        backgroundColor: isSelected
                          ? myColor
                          : claimedColor
                            ? `${claimedColor}24`
                            : '#FFFFFF',
                        borderColor: isSelected
                          ? myColor
                          : claimedColor
                            ? claimedColor
                            : '#E2DCD0',
                        color: isSelected
                          ? '#FFFFFF'
                          : claimedColor
                            ? claimedColor
                            : '#1E3A5F',
                        transform: isSelected ? 'scale(1.06)' : undefined,
                      }}
                    >
                      {letter}
                    </div>
                  );
                })
              )}
            </div>

            <p className="text-center text-xs font-semibold text-[#64748B] sm:hidden">
              {gameState.lastClaimText}
            </p>
          </div>

          {/* Shared Word Bank */}
          <div className="paper-card p-3 sm:p-4">
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[#64748B]">
              Hidden Words ({foundCount}/{gameState.words.length})
            </p>
            <div className="flex flex-wrap gap-2">
              {gameState.words.map((wp) => {
                const claimer = wp.claimedBy ? playerMap[wp.claimedBy] : null;
                const color = wp.claimedBy
                  ? gameState.playerColors[wp.claimedBy] || '#2E6F40'
                  : undefined;
                return (
                  <div
                    key={wp.word}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition ${
                      claimer
                        ? 'border-transparent line-through opacity-80'
                        : 'border-[#E2DCD0] bg-white text-[#1E3A5F]'
                    }`}
                    style={
                      color
                        ? {
                            backgroundColor: `${color}1A`,
                            color,
                            borderColor: `${color}44`,
                          }
                        : undefined
                    }
                  >
                    {claimer && <Check className="h-3.5 w-3.5 shrink-0" />}
                    <span>{wp.word}</span>
                    {claimer && (
                      <span className="ml-0.5 text-[10px] font-bold no-underline opacity-85">
                        ({claimer.name.split(' ')[0]})
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <div className="flex flex-col gap-3 lg:col-span-4">
          <ScoreboardDrawer />
          <ReactionBar />
          <MiniChat compact />
        </div>
      </div>
    </div>
  );
}
