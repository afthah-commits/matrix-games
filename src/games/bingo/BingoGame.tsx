import confetti from 'canvas-confetti';
import { CheckCircle2, MessageSquare, Shuffle } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { BoardThemeButton } from '../../components/room/BoardThemeButton';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { getAvatarMeta } from '../../utils/avatars';
import { getBotRoutineDelayMs, getBotThinkDelayMs } from '../../utils/botPacing';
import { useBoardTheme } from '../../utils/boardThemes';
import { FinalPodium } from '../kallanum-policeum/components/FinalPodium';
import {
  BINGO_LINES,
  BINGO_MAX_NUMBER,
  BINGO_SIZE,
  callBingoNumber,
  createInitialBingoState,
  isBingoEveryoneReady,
  normalizeBingoCard,
  pickBingoBotCall,
  setBingoReady,
  shuffleBingoCard,
  startBingoCalling,
  swapBingoCells,
} from './engine';
import type { BingoGameState } from './types';

function lineCells(lineId: string): number[] {
  return BINGO_LINES.find((l) => l.id === lineId)?.cells ?? [];
}

export function BingoGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();
  const { themeId, theme, cycleTheme } = useBoardTheme();

  const gameState = room?.gameState as BingoGameState | null | undefined;
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [swapPick, setSwapPick] = useState<number | null>(null);

  const playerMap = useMemo(() => {
    const map: Record<string, Player> = {};
    playersList.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [playersList]);

  const phase = gameState?.phase ?? null;
  const playerOrder = useMemo(() => gameState?.playerOrder || [], [gameState]);
  const calledNumbers = useMemo(() => gameState?.calledNumbers || [], [gameState]);
  const botPlayers = useMemo(() => playersList.filter((p) => p.isBot), [playersList]);

  const syncScoresToRoom = useCallback(
    (currPlayers: Record<string, Player>, scores: Record<string, number>) => {
      const updated = { ...currPlayers };
      for (const [pid, sc] of Object.entries(scores || {})) {
        if (updated[pid]) {
          updated[pid] = { ...updated[pid], score: sc };
        }
      }
      return updated;
    },
    []
  );

  useEffect(() => {
    if (phase === 'finished') {
      sound.playFanfare();
      navigator.vibrate?.([45, 30, 70]);
      confetti({
        particleCount: 90,
        spread: 70,
        origin: { y: 0.68 },
        colors: ['#2E6F40', '#D95D39', '#E5A93B', '#1D4E89'],
      });
    }
  }, [phase, sound]);

  // Bots shuffle once and mark themselves ready.
  useEffect(() => {
    if (!isHost || phase !== 'arrange' || botPlayers.length === 0) return;
    const timer = window.setTimeout(() => {
      void mutateRoomState<BingoGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'arrange') return null;
        const readyPlayers = { ...(gs.readyPlayers || {}) };
        let changed = false;
        for (const bot of botPlayers) {
          if (!readyPlayers[bot.id]) {
            readyPlayers[bot.id] = true;
            changed = true;
          }
        }
        if (!changed) return null;
        return { ...curr, gameState: { ...gs, readyPlayers } };
      });
    }, getBotRoutineDelayMs(0));
    return () => window.clearTimeout(timer);
  }, [isHost, phase, botPlayers, mutateRoomState]);

  // Host launches calling once everyone is ready.
  useEffect(() => {
    if (!isHost || phase !== 'arrange' || !gameState) return;
    if (!isBingoEveryoneReady(gameState)) return;
    const timer = window.setTimeout(() => {
      void mutateRoomState<BingoGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'arrange') return null;
        const started = startBingoCalling(gs);
        if (!started) return null;
        return { ...curr, gameState: started };
      });
    }, 450);
    return () => window.clearTimeout(timer);
  }, [isHost, phase, gameState, mutateRoomState]);

  const handleCall = useCallback(
    async (num: number, actorId?: string) => {
      const pid = actorId ?? profile.id;
      const res = await mutateRoomState<BingoGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs) return null;
        const out = callBingoNumber(gs, pid, num);
        if (!out) return null;
        return {
          ...curr,
          players: syncScoresToRoom(curr.players, out.nextState.scores || {}),
          gameState: out.nextState,
        };
      });

      if (res?.gameState?.currentCall != null) {
        sound.playPop();
        if (res.gameState.phase === 'finished') {
          navigator.vibrate?.([45, 30, 70]);
        } else {
          navigator.vibrate?.(22);
        }
      }
    },
    [mutateRoomState, profile.id, sound, syncScoresToRoom]
  );

  const turnId = phase === 'playing' ? playerOrder[gameState?.turnIndex ?? 0] : null;
  const isBotTurn = Boolean(turnId && playerMap[turnId]?.isBot);

  // Smart bot caller pacing.
  useEffect(() => {
    if (!isHost || phase !== 'playing' || !gameState || !turnId || !isBotTurn) return;
    const timer = window.setTimeout(() => {
      const pick = pickBingoBotCall(gameState, turnId);
      if (pick != null) {
        void handleCall(pick, turnId);
      }
    }, getBotThinkDelayMs(0));
    return () => window.clearTimeout(timer);
  }, [isHost, phase, gameState, turnId, isBotTurn, handleCall]);

  const handleShuffle = async () => {
    sound.playPaperRustle();
    navigator.vibrate?.(18);
    setSwapPick(null);
    await mutateRoomState<BingoGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs) return null;
      const next = shuffleBingoCard(gs, profile.id);
      if (!next) return null;
      return { ...curr, gameState: next };
    });
  };

  const handleCardTap = async (cellIdx: number) => {
    if (phase !== 'arrange') return;
    if (swapPick === null) {
      sound.playPop();
      setSwapPick(cellIdx);
      return;
    }
    if (swapPick === cellIdx) {
      setSwapPick(null);
      return;
    }
    sound.playTick();
    navigator.vibrate?.(12);
    const first = swapPick;
    setSwapPick(null);
    await mutateRoomState<BingoGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs) return null;
      const next = swapBingoCells(gs, profile.id, first, cellIdx);
      if (!next) return null;
      return { ...curr, gameState: next };
    });
  };

  const handleReadyToggle = async () => {
    if (!gameState || phase !== 'arrange') return;
    const nextReady = !(gameState.readyPlayers?.[profile.id] ?? false);
    sound.playChitClaim();
    navigator.vibrate?.(nextReady ? 30 : 15);
    await mutateRoomState<BingoGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs) return null;
      const next = setBingoReady(gs, profile.id, nextReady);
      if (!next) return null;
      return { ...curr, gameState: next };
    });
  };

  const handlePlayAgain = async () => {
    if (!isHost || !gameState) return;
    sound.playPaperRustle();
    setSwapPick(null);
    await mutateRoomState<BingoGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs) return null;
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      return {
        ...curr,
        players: syncScoresToRoom(curr.players, {}),
        gameState: createInitialBingoState(ordered, gs.settings),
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

  if (gameState.phase === 'finished') {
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

  const myCard = normalizeBingoCard(gameState.cards?.[profile.id]);
  const calledSet = new Set(calledNumbers);
  const myLineIds = gameState.linesByPlayer?.[profile.id] || [];
  const lineTarget = gameState.settings?.lineTarget ?? 5;
  const myTurn = phase === 'playing' && turnId === profile.id;
  const activePlayer = turnId ? playerMap[turnId] : undefined;
  const myReady = gameState.readyPlayers?.[profile.id] ?? false;

  const completedCells = new Set<number>();
  myLineIds.forEach((lineId) => {
    lineCells(lineId).forEach((idx) => completedCells.add(idx));
  });

  const recentCalls = [...calledNumbers].slice(-5).reverse();

  const cardBgClass = theme.boardBg;
  const cardBorderClass = theme.boardBorder;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-2.5 py-2 sm:gap-3 sm:px-4 sm:py-3">
      <div className="paper-card flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 sm:px-3.5 sm:py-2">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <span className="shrink-0 rounded-lg bg-[#FDF5E2] px-2 py-0.5 text-[11px] font-extrabold text-[#9B6B0D] sm:text-xs">
            BINGO {myLineIds.length}/{lineTarget}
          </span>
          <span className="truncate text-xs font-bold text-[#1E3A5F]">
            {phase === 'arrange'
              ? 'നമ്പറുകൾ കുലുക്കി തയ്യാറാകൂ!'
              : myTurn
                ? 'നിങ്ങളുടെ ഊഴം — ഒരു നമ്പർ വിളിക്കൂ!'
                : `${activePlayer?.name ?? 'Player'} വിളിക്കുന്നു...`}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span className="rounded-full bg-[#E8F3EB] px-2 py-0.5 text-[11px] font-extrabold text-[#2E6F40] sm:text-xs">
            🔔 {calledNumbers.length}/{BINGO_MAX_NUMBER}
          </span>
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
          {/* Caller strip */}
          <div
            data-testid="bingo-caller"
            className="paper-card flex items-center justify-between gap-2 p-2 sm:p-3"
          >
            <div className="flex min-w-0 items-center gap-2">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-2 border-[#9B6B0D]/40 bg-[#FDF5E2] font-display text-base font-black text-[#1E3A5F] sm:h-14 sm:w-14 sm:text-2xl">
                {gameState.currentCall ?? '—'}
              </div>
              <div className="min-w-0">
                <p className="line-clamp-1 text-[11px] font-bold text-[#1E3A5F] sm:text-sm">
                  {gameState.lastCallout}
                </p>
                <p className="line-clamp-1 text-[10px] font-semibold text-[#64748B] sm:text-xs">
                  {phase === 'arrange'
                    ? 'എല്ലാവരും തയ്യാറായാൽ കോൾ തുടങ്ങും'
                    : `വരികൾ: ${myLineIds.length}/${lineTarget} · ലക്ഷ്യം 5 വരി`}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {recentCalls.map((num, idx) => (
                <span
                  key={`${num}-${idx}`}
                  className={`flex h-7 w-7 items-center justify-center rounded-full border text-[11px] font-extrabold ${
                    idx === 0
                      ? 'border-[#C84B31] bg-[#C84B31] text-white'
                      : 'border-[#E2DCD0] bg-[#FAF6EE] text-[#1E3A5F]'
                  }`}
                >
                  {num}
                </span>
              ))}
            </div>
          </div>

          {/* Player line progress strip */}
          <div
            className="hidden gap-1.5 sm:grid sm:gap-2"
            style={{
              gridTemplateColumns: `repeat(${Math.min(4, Math.max(2, playerOrder.length))}, minmax(0, 1fr))`,
            }}
          >
            {playerOrder.map((pid) => {
              const pl = playerMap[pid];
              const av = getAvatarMeta(pl?.avatar || 'chaya');
              const lines = (gameState.linesByPlayer?.[pid] || []).length;
              const isTurn = pid === turnId;
              return (
                <div
                  key={pid}
                  className={`flex min-w-0 items-center justify-between gap-1 rounded-xl border px-2 py-1 ${
                    isTurn
                      ? 'border-[#1E3A5F] bg-[#EEF4FB]'
                      : 'border-[#E2DCD0] bg-white'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-1 text-[11px] font-bold text-[#1E3A5F]">
                    <span className="text-xs">{av.emoji}</span>
                    <span className="truncate">{pl?.name.split(' ')[0] ?? 'Player'}</span>
                  </span>
                  <span className="shrink-0 font-display text-xs font-black text-[#2E6F40]">
                    {lines}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Notebook 5×5 card */}
          <div className="paper-card flex flex-col items-center p-2 sm:p-3">
            <div
              data-testid="bingo-card"
              className={`grid w-full max-w-[212px] gap-1 rounded-2xl border-2 p-1.5 shadow-sm sm:max-w-[330px] sm:gap-1.5 sm:p-2 ${cardBgClass} ${cardBorderClass}`}
              style={{ gridTemplateColumns: `repeat(${BINGO_SIZE}, minmax(0, 1fr))` }}
            >
              {myCard.map((num, idx) => {
                const isCalled = calledSet.has(num);
                const inLine = completedCells.has(idx);
                const isSwapPick = swapPick === idx;
                return (
                  <button
                    key={`${idx}-${num}`}
                    type="button"
                    data-testid={`bingo-cell-${num}`}
                    data-bingo-called={isCalled ? 'true' : 'false'}
                    data-bingo-line={inLine ? 'true' : 'false'}
                    onClick={() => void handleCardTap(idx)}
                    disabled={phase !== 'arrange'}
                    className={`relative flex aspect-square min-w-0 touch-manipulation select-none items-center justify-center rounded-xl border-2 font-display text-base font-black transition active:scale-95 sm:text-lg ${
                      inLine
                        ? 'border-[#2E6F40] bg-[#2E6F40] text-white'
                        : isCalled
                          ? 'border-[#86EFAC] bg-[#E8F3EB] text-[#2E6F40]'
                          : 'border-[#1E3A5F]/20 bg-[#FFFDF8] text-[#1E3A5F]'
                    } ${isSwapPick ? 'ring-2 ring-[#C84B31]' : ''}`}
                  >
                    <span className={isCalled && !inLine ? 'opacity-55 line-through' : ''}>
                      {num}
                    </span>
                    {isCalled && (
                      <span className="pointer-events-none absolute inset-1.5 rounded-full border-2 border-[#C84B31]/70" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Arrange controls or caller pad */}
          {phase === 'arrange' ? (
            <div className="paper-card flex items-center gap-2 p-2 sm:p-2.5">
              <button
                type="button"
                data-testid="bingo-shuffle-btn"
                onClick={() => void handleShuffle()}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-[#1E3A5F]/20 bg-white px-3 text-xs font-extrabold text-[#1E3A5F] active:scale-95"
              >
                <Shuffle className="h-4 w-4" />
                കുലുക്കൂ
              </button>
              <button
                type="button"
                data-testid="bingo-ready-btn"
                onClick={() => void handleReadyToggle()}
                className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border-2 px-3 text-xs font-extrabold active:scale-95 ${
                  myReady
                    ? 'border-[#2E6F40] bg-[#2E6F40] text-white'
                    : 'border-[#2E6F40] bg-[#E8F3EB] text-[#2E6F40]'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                {myReady ? 'തയ്യാർ ✓' : 'തയ്യാറാണ്'}
              </button>
            </div>
          ) : (
            <div
              data-testid="bingo-number-pad"
              className="paper-card p-1.5 sm:p-2.5"
            >
              <div className="grid grid-cols-5 gap-1 sm:gap-1.5">
                {Array.from({ length: BINGO_MAX_NUMBER }, (_, i) => i + 1).map((num) => {
                  const isCalled = calledSet.has(num);
                  return (
                    <button
                      key={num}
                      type="button"
                      data-testid={`bingo-call-${num}`}
                      disabled={!myTurn || isCalled}
                      onClick={() => void handleCall(num)}
                      className={`flex min-h-[26px] touch-manipulation select-none items-center justify-center rounded-lg border text-[11px] font-extrabold transition sm:min-h-[38px] sm:text-sm ${
                        isCalled
                          ? 'border-[#E2DCD0] bg-[#F1ECE1] text-[#94A3B8] line-through'
                          : myTurn
                            ? 'border-[#1E3A5F]/25 bg-white text-[#1E3A5F] shadow-sm active:scale-90'
                            : 'border-[#E2DCD0] bg-[#F8FAFC] text-[#94A3B8]'
                      }`}
                    >
                      {num}
                    </button>
                  );
                })}
              </div>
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
