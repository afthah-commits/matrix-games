import confetti from 'canvas-confetti';
import { MessageSquare } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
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
  applySlideMove,
  countCorrectTiles,
  createInitialSlidePuzzleState,
} from './engine';
import type { SlidePuzzleGameState } from './types';

export function SlidePuzzleGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();
  const { themeId, theme, cycleTheme } = useBoardTheme();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const gameState = room?.gameState as SlidePuzzleGameState | null | undefined;
  const phase = gameState?.phase ?? null;

  const playerMap = useMemo(() => {
    const map: Record<string, Player> = {};
    playersList.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [playersList]);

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

  useEffect(() => {
    if (phase === 'podium') {
      sound.playFanfare();
      confetti({ particleCount: 70, spread: 65, origin: { y: 0.7 } });
    }
  }, [phase, sound]);

  const botPlayers = useMemo(() => playersList.filter((p) => p.isBot), [playersList]);

  useEffect(() => {
    if (!isHost || phase !== 'playing' || botPlayers.length === 0) return;
    const nextActAt: Record<string, number> = {};
    const startNow = Date.now();
    botPlayers.forEach((b, idx) => {
      nextActAt[b.id] = getInitialBotNextActAt(idx, startNow);
    });

    const id = window.setInterval(() => {
      const now = Date.now();
      const dueBots = botPlayers.filter((b) => now >= (nextActAt[b.id] ?? 0));
      if (dueBots.length === 0) return;

      dueBots.forEach((b, idx) => {
        nextActAt[b.id] = now + getBotThinkDelayMs(idx);
      });

      void mutateRoomState<SlidePuzzleGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'playing') return null;
        let updated = gs;
        let changed = false;

        for (const bot of dueBots) {
          const bBoard = updated.boards[bot.id];
          if (!bBoard) continue;
          const size = updated.settings.size;
          const zIdx = bBoard.indexOf(0);
          const zr = Math.floor(zIdx / size);
          const zc = zIdx % size;
          const neighbors: number[] = [];
          if (zr > 0) neighbors.push(zIdx - size);
          if (zr < size - 1) neighbors.push(zIdx + size);
          if (zc > 0) neighbors.push(zIdx - 1);
          if (zc < size - 1) neighbors.push(zIdx + 1);

          // Greedy move favoring tiles placed closer to home
          let bestPick = neighbors[Math.floor(Math.random() * neighbors.length)];
          let bestScore = -Infinity;
          for (const n of neighbors) {
            const tmp = applySlideMove(updated, bot.id, n, bot.name);
            if (!tmp) continue;
            const sc = countCorrectTiles(tmp.boards[bot.id]) + Math.random() * 0.4;
            if (sc > bestScore) {
              bestScore = sc;
              bestPick = n;
            }
          }
          const applied = applySlideMove(updated, bot.id, bestPick, bot.name);
          if (applied) {
            updated = applied;
            changed = true;
          }
          if (updated.phase === 'podium') break;
        }

        if (!changed) return null;
        return {
          ...curr,
          players: syncScoresToRoom(curr.players, updated.scores),
          gameState: updated,
        };
      });
    }, 400);
    return () => window.clearInterval(id);
  }, [isHost, phase, botPlayers, mutateRoomState, syncScoresToRoom]);

  const handleTileTap = async (tileIdx: number) => {
    if (!gameState || gameState.phase !== 'playing') return;
    sound.playPop();
    navigator.vibrate?.(20);
    await mutateRoomState<SlidePuzzleGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs) return null;
      const nextGs = applySlideMove(gs, profile.id, tileIdx, profile.name);
      if (!nextGs) return null;
      return {
        ...curr,
        players: syncScoresToRoom(curr.players, nextGs.scores),
        gameState: nextGs,
      };
    });
  };

  const handlePlayAgain = async () => {
    if (!isHost || !gameState) return;
    sound.playPaperRustle();
    await mutateRoomState<SlidePuzzleGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs) return null;
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      return {
        ...curr,
        players: syncScoresToRoom(curr.players, {}),
        gameState: createInitialSlidePuzzleState(ordered, gs.settings),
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

  const size = gameState.settings.size;
  const boards = gameState.boards || {};
  const movesMap = gameState.moves || {};
  const playerOrder = gameState.playerOrder || [];
  const rawBoard = boards[profile.id] || gameState.initialBoard || [];
  const totalCells = size * size;
  const myBoard = Array.from({ length: totalCells }, (_, i) => rawBoard[i] ?? 0);
  const totalNonEmpty = totalCells - 1;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-2.5 py-2 sm:gap-3 sm:px-4 sm:py-3">
      <div className="paper-card flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 sm:px-3.5 sm:py-2">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <span className="shrink-0 rounded-lg bg-[#EEF4FB] px-2 py-0.5 text-[11px] font-extrabold text-[#1E3A5F] sm:text-xs">
            നീക്കം: {movesMap[profile.id] ?? 0}
          </span>
          <span className="truncate text-xs font-bold text-[#1E3A5F]">
            1–{totalNonEmpty} ക്രമത്തിലാക്കൂ!
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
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
        <div className="flex flex-col gap-2 lg:col-span-8">
          {/* Progress Strip */}
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2">
            {playerOrder.map((pid) => {
              const pl = playerMap[pid];
              const b = boards[pid] || [];
              const pct = Math.round((countCorrectTiles(b) / totalNonEmpty) * 100);
              return (
                <div
                  key={pid}
                  className="rounded-xl border border-[#E2DCD0] bg-white px-2.5 py-1 sm:rounded-2xl sm:px-3 sm:py-2"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-[11px] font-extrabold text-[#1E3A5F] sm:text-xs">
                      {pl?.name ?? 'Player'}
                    </span>
                    <span className="text-[10px] font-bold text-[#2E6F40]">{pct}%</span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#F1ECE1] sm:h-2">
                    <div
                      className="h-full bg-[#2E6F40] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Slide Board */}
          <div className="paper-card flex flex-col items-center p-2.5 sm:p-6">
            <div
              data-testid="slide-board"
              className={`grid w-full max-w-[295px] gap-1.5 rounded-2xl border-4 p-2 shadow-lg sm:max-w-[360px] sm:gap-2 sm:p-2.5 ${theme.boardBg} ${theme.boardBorder}`}
              style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
            >
              {myBoard.map((val, idx) => {
                if (val === 0) {
                  return (
                    <div
                      key="blank"
                      data-testid={`slide-tile-${idx}`}
                      data-slide-val="0"
                      className="aspect-square rounded-xl bg-black/25"
                    />
                  );
                }
                const isInPlace = val === idx + 1;
                return (
                  <button
                    key={val}
                    type="button"
                    data-testid={`slide-tile-${idx}`}
                    data-slide-val={val}
                    onClick={() => void handleTileTap(idx)}
                    className={`flex aspect-square touch-manipulation select-none items-center justify-center rounded-xl border-2 font-display text-xl font-black shadow transition active:scale-95 sm:text-2xl ${
                      isInPlace
                        ? 'border-[#2E6F40] bg-[#E8F3EB] text-[#2E6F40]'
                        : 'border-[#1E3A5F]/20 bg-[#FFFDF8] text-[#1E3A5F]'
                    }`}
                  >
                    {val}
                  </button>
                );
              })}
            </div>
          </div>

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
