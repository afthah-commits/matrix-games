import confetti from 'canvas-confetti';
import { CheckCircle2, MessageSquare, Shuffle, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  clearBingoCard,
  createInitialBingoState,
  getNextTrayNumber,
  getTrayNumbers,
  isBingoCardComplete,
  isBingoEveryoneReady,
  moveBingoCell,
  normalizeBingoCard,
  pickBingoBotCall,
  placeBingoNumber,
  readyBotBingoPlayer,
  removeBingoCell,
  setBingoReady,
  shuffleBingoCard,
  startBingoCalling,
} from './engine';
import type { BingoGameState } from './types';

const BINGO_LETTERS = ['B', 'I', 'N', 'G', 'O'];
/** Pointer travel (px) that turns a tap into a drag. */
const DRAG_THRESHOLD = 8;

function lineCells(lineId: string): number[] {
  return BINGO_LINES.find((l) => l.id === lineId)?.cells ?? [];
}

function cellIndexAtPoint(x: number, y: number): number | null {
  const el = document.elementFromPoint(x, y) as HTMLElement | null;
  const cell = el?.closest('[data-bingo-idx]') as HTMLElement | null;
  if (!cell) return null;
  const idx = Number(cell.getAttribute('data-bingo-idx'));
  return Number.isInteger(idx) ? idx : null;
}

function isPointInTray(x: number, y: number): boolean {
  const el = document.elementFromPoint(x, y) as HTMLElement | null;
  return Boolean(el?.closest('[data-testid="bingo-tray"]'));
}

interface Gesture {
  source: 'chip' | 'cell';
  num: number;
  from: number | null;
  startX: number;
  startY: number;
  moved: boolean;
}

export function BingoGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();
  const { themeId, theme, cycleTheme } = useBoardTheme();

  const gameState = room?.gameState as BingoGameState | null | undefined;
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedNum, setSelectedNum] = useState<number | null>(null);
  const [dragGhost, setDragGhost] = useState<{
    num: number;
    x: number;
    y: number;
    over: number | null;
  } | null>(null);

  const gestureRef = useRef<Gesture | null>(null);
  const gameStateRef = useRef(gameState);
  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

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

  const applyArrange = useCallback(
    async (fn: (gs: BingoGameState) => BingoGameState | null) => {
      await mutateRoomState<BingoGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs) return null;
        const next = fn(gs);
        if (!next) return null;
        return { ...curr, gameState: next };
      });
    },
    [mutateRoomState]
  );

  const myCardNow = useCallback(
    () => normalizeBingoCard(gameStateRef.current?.cards?.[profile.id]),
    [profile.id]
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

  // Bots fill their own unique card and mark themselves ready.
  useEffect(() => {
    if (!isHost || phase !== 'arrange' || botPlayers.length === 0) return;
    const timer = window.setTimeout(() => {
      void mutateRoomState<BingoGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'arrange') return null;
        let next: BingoGameState | null = gs;
        let changed = false;
        for (const bot of botPlayers) {
          const ready = gs.readyPlayers?.[bot.id] === true;
          const full = isBingoCardComplete(normalizeBingoCard(gs.cards?.[bot.id]));
          if (ready && full) continue;
          next = next ? readyBotBingoPlayer(next, bot.id) : null;
          if (next) changed = true;
        }
        if (!changed || !next) return null;
        return { ...curr, gameState: next };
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

  const finishGesture = useCallback(
    async (g: Gesture, endX: number, endY: number) => {
      if (phase !== 'arrange') return;
      const card = myCardNow();
      const target = cellIndexAtPoint(endX, endY);

      if (g.source === 'chip') {
        if (!g.moved) {
          setSelectedNum((prev) => (prev === g.num ? null : g.num));
          sound.playPop();
          navigator.vibrate?.(10);
          return;
        }
        if (target === null || card[target] !== 0) {
          setSelectedNum(g.num);
          return;
        }
        sound.playTick();
        navigator.vibrate?.(14);
        setSelectedNum(null);
        await applyArrange((gs) => placeBingoNumber(gs, profile.id, g.num, target));
        return;
      }

      if (g.from === null) return;
      const from = g.from;

      if (!g.moved) {
        // Tap on a filled cell takes the number back to the tray.
        if (g.num > 0) {
          sound.playTick();
          navigator.vibrate?.(12);
          await applyArrange((gs) => removeBingoCell(gs, profile.id, from));
          return;
        }
        // Tap on an empty cell drops the selected (or the lowest) tray number.
        const tray = getTrayNumbers(card);
        const pick =
          selectedNum !== null && tray.includes(selectedNum)
            ? selectedNum
            : getNextTrayNumber(card);
        if (pick == null) return;
        sound.playTick();
        navigator.vibrate?.(12);
        await applyArrange((gs) => placeBingoNumber(gs, profile.id, pick, from));
        return;
      }

      if (g.num <= 0) return;
      if (target === null) {
        if (isPointInTray(endX, endY)) {
          sound.playTick();
          navigator.vibrate?.(12);
          await applyArrange((gs) => removeBingoCell(gs, profile.id, from));
        }
        return;
      }
      if (target === from) return;
      sound.playTick();
      navigator.vibrate?.(14);
      await applyArrange((gs) => moveBingoCell(gs, profile.id, from, target));
    },
    [applyArrange, myCardNow, phase, profile.id, selectedNum, sound]
  );

  const startGesture = useCallback(
    (g: Gesture) => {
      if (phase !== 'arrange') return;
      gestureRef.current = g;
      const onMove = (ev: PointerEvent) => {
        const cur = gestureRef.current;
        if (!cur) return;
        if (!cur.moved) {
          const travel = Math.hypot(ev.clientX - cur.startX, ev.clientY - cur.startY);
          if (travel < DRAG_THRESHOLD) return;
          cur.moved = true;
        }
        if (cur.num <= 0) return;
        setDragGhost({
          num: cur.num,
          x: ev.clientX,
          y: ev.clientY,
          over: cellIndexAtPoint(ev.clientX, ev.clientY),
        });
      };
      const onUp = (ev: PointerEvent) => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        const cur = gestureRef.current;
        gestureRef.current = null;
        setDragGhost(null);
        if (cur) void finishGesture(cur, ev.clientX, ev.clientY);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    },
    [finishGesture, phase]
  );

  const handleShuffle = useCallback(async () => {
    sound.playPaperRustle();
    navigator.vibrate?.(18);
    setSelectedNum(null);
    await applyArrange((gs) => shuffleBingoCard(gs, profile.id));
    navigator.vibrate?.(14);
  }, [applyArrange, profile.id, sound]);

  const handleClear = useCallback(async () => {
    sound.playPop();
    navigator.vibrate?.(16);
    setSelectedNum(null);
    await applyArrange((gs) => clearBingoCard(gs, profile.id));
  }, [applyArrange, profile.id, sound]);

  const handleReadyToggle = useCallback(async () => {
    if (!gameState || phase !== 'arrange') return;
    const nextReady = !(gameState.readyPlayers?.[profile.id] ?? false);
    sound.playChitClaim();
    navigator.vibrate?.(nextReady ? 30 : 15);
    await applyArrange((gs) => setBingoReady(gs, profile.id, nextReady));
  }, [applyArrange, gameState, phase, profile.id, sound]);

  const handlePlayAgain = async () => {
    if (!isHost || !gameState) return;
    sound.playPaperRustle();
    setSelectedNum(null);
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
  const filledCount = myCard.filter((n) => n > 0).length;
  const trayNumbers = getTrayNumbers(myCard);
  const cardComplete = isBingoCardComplete(myCard);
  const calledSet = new Set(calledNumbers);
  const myLineIds = gameState.linesByPlayer?.[profile.id] || [];
  const lineTarget = gameState.settings?.lineTarget ?? 5;
  const myTurn = phase === 'playing' && turnId === profile.id;
  const activePlayer = turnId ? playerMap[turnId] : undefined;
  const myReady = gameState.readyPlayers?.[profile.id] ?? false;
  const litLetters = Math.min(BINGO_LETTERS.length, myLineIds.length);

  const completedCells = new Set<number>();
  myLineIds.forEach((lineId) => {
    lineCells(lineId).forEach((idx) => completedCells.add(idx));
  });
  const strikeLines = myLineIds
    .map((lineId) => BINGO_LINES.find((l) => l.id === lineId))
    .filter((line): line is (typeof BINGO_LINES)[number] => Boolean(line));

  const recentCalls = [...calledNumbers].slice(-5).reverse();

  const cardBgClass = theme.boardBg;
  const cardBorderClass = theme.boardBorder;
  const arrange = phase === 'arrange';
  const highlightTarget = dragGhost?.over ?? null;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-2.5 py-2 sm:gap-3 sm:px-4 sm:py-3">
      <div className="paper-card flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 sm:px-3.5 sm:py-2">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <span className="shrink-0 rounded-lg bg-[#FDF5E2] px-2 py-0.5 text-[11px] font-extrabold text-[#9B6B0D] sm:text-xs">
            BINGO {myLineIds.length}/{lineTarget}
          </span>
          <span className="truncate text-xs font-bold text-[#1E3A5F]">
            {arrange
              ? 'നമ്പറുകൾ കളങ്ങളിൽ തട്ടി വയ്ക്കൂ!'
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
          {/* Caller strip — hidden on phone while placing numbers to save height */}
          <div
            data-testid="bingo-caller"
            className={`paper-card items-center justify-between gap-2 p-2 sm:p-3 ${
              arrange ? 'hidden sm:flex' : 'flex'
            }`}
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
                  {arrange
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

          {/* Notebook 5×5 card + B-I-N-G-O letters */}
          <div className="paper-card flex flex-col items-center gap-1.5 p-2 sm:gap-2 sm:p-3">
            <div data-testid="bingo-letters" className="flex items-center gap-1">
              {BINGO_LETTERS.map((letter, idx) => (
                <span
                  key={letter}
                  data-testid={`bingo-letter-${letter.toLowerCase()}`}
                  data-bingo-lit={idx < litLetters ? 'true' : 'false'}
                  className={`flex h-6 w-6 items-center justify-center rounded-lg border-2 font-display text-xs font-black ${
                    idx < litLetters
                      ? 'border-[#2E6F40] bg-[#2E6F40] text-white'
                      : 'border-[#E2DCD0] bg-white text-[#CBD5E1]'
                  }`}
                >
                  {letter}
                </span>
              ))}
            </div>

            <div className="relative w-full max-w-[176px] sm:max-w-[330px]">
              <div
                data-testid="bingo-card"
                data-bingo-filled-count={filledCount}
                className={`grid w-full gap-1 rounded-2xl border-2 p-1 shadow-sm sm:gap-1.5 sm:p-1.5 ${cardBgClass} ${cardBorderClass}`}
                style={{ gridTemplateColumns: `repeat(${BINGO_SIZE}, minmax(0, 1fr))` }}
              >
                {myCard.map((num, idx) => {
                  const isCalled = num > 0 && calledSet.has(num);
                  const inLine = num > 0 && completedCells.has(idx);
                  const isDropTarget = highlightTarget === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      data-bingo-idx={idx}
                      data-bingo-num={num}
                      data-testid={num > 0 ? `bingo-cell-${num}` : `bingo-cell-empty-${idx}`}
                      data-bingo-called={isCalled ? 'true' : 'false'}
                      data-bingo-line={inLine ? 'true' : 'false'}
                      data-bingo-filled={num > 0 ? 'true' : 'false'}
                      onPointerDown={
                        arrange
                          ? (e) => {
                              e.preventDefault();
                              startGesture({
                                source: 'cell',
                                num,
                                from: idx,
                                startX: e.clientX,
                                startY: e.clientY,
                                moved: false,
                              });
                            }
                          : undefined
                      }
                      disabled={!arrange}
                      className={`relative flex aspect-square min-w-0 select-none items-center justify-center rounded-lg border-2 font-display text-sm font-black transition active:scale-95 sm:rounded-xl sm:text-lg ${
                        arrange ? 'touch-none' : ''
                      } ${
                        inLine
                          ? 'border-[#2E6F40] bg-[#2E6F40] text-white'
                          : isCalled
                            ? 'border-[#86EFAC] bg-[#E8F3EB] text-[#2E6F40]'
                            : num > 0
                              ? 'border-[#1E3A5F]/20 bg-[#FFFDF8] text-[#1E3A5F]'
                              : 'border-dashed border-[#1E3A5F]/25 bg-[#FFFDF8]/70 text-[#1E3A5F]/40'
                      } ${isDropTarget ? 'ring-2 ring-[#C84B31]' : ''}`}
                    >
                      <span className={isCalled && !inLine ? 'opacity-55 line-through' : ''}>
                        {num > 0 ? num : ''}
                      </span>
                      {isCalled && (
                        <span className="pointer-events-none absolute inset-1 rounded-full border-2 border-[#C84B31]/70" />
                      )}
                    </button>
                  );
                })}
              </div>

              <svg
                className="pointer-events-none absolute inset-[6px] h-[calc(100%-12px)] w-[calc(100%-12px)]"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                {strikeLines.map((line) => {
                  const first = line.cells[0];
                  const last = line.cells[line.cells.length - 1];
                  return (
                    <line
                      key={line.id}
                      data-bingo-strike={line.id}
                      x1={10 + (first % BINGO_SIZE) * 20}
                      y1={10 + Math.floor(first / BINGO_SIZE) * 20}
                      x2={10 + (last % BINGO_SIZE) * 20}
                      y2={10 + Math.floor(last / BINGO_SIZE) * 20}
                      stroke="#FFFDF8"
                      strokeWidth={3}
                      strokeLinecap="round"
                      opacity={0.92}
                    />
                  );
                })}
              </svg>
            </div>

            {arrange ? (
              <p className="text-[10px] font-bold text-[#64748B] sm:text-xs">
                {filledCount}/25 കളങ്ങൾ നിറഞ്ഞു · കളം തൊട്ടാൽ നമ്പർ വീഴും, വീണ്ടും തൊട്ടാൽ തിരികെ പോകും
              </p>
            ) : null}
          </div>

          {/* Arrange controls or caller pad */}
          {arrange ? (
            <>
              <div
                data-testid="bingo-tray"
                className="paper-card p-1.5 sm:p-2.5"
              >
                <div className="grid grid-cols-10 gap-1">
                  {Array.from({ length: BINGO_MAX_NUMBER }, (_, i) => i + 1).map((num) => {
                    const inTray = trayNumbers.includes(num);
                    const isSelected = selectedNum === num;
                    return (
                      <button
                        key={num}
                        type="button"
                        data-testid={`bingo-chip-${num}`}
                        data-bingo-num={num}
                        data-bingo-in-tray={inTray ? 'true' : 'false'}
                        disabled={!inTray}
                        onPointerDown={(e) => {
                          if (!inTray) return;
                          e.preventDefault();
                          startGesture({
                            source: 'chip',
                            num,
                            from: null,
                            startX: e.clientX,
                            startY: e.clientY,
                            moved: false,
                          });
                        }}
                        className={`flex aspect-square min-h-[26px] touch-none select-none items-center justify-center rounded-lg border text-[11px] font-extrabold transition sm:min-h-[34px] sm:text-sm ${
                          inTray
                            ? isSelected
                              ? 'border-[#C84B31] bg-[#FCECE7] text-[#C84B31] ring-2 ring-[#C84B31]/40'
                              : 'border-[#1E3A5F]/25 bg-white text-[#1E3A5F] active:scale-90'
                            : 'border-dashed border-[#E2DCD0] bg-[#F1ECE1] text-transparent'
                        }`}
                      >
                        {inTray ? num : '·'}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="paper-card flex items-center gap-1.5 p-1.5 sm:gap-2 sm:p-2.5">
                <button
                  type="button"
                  data-testid="bingo-shuffle-btn"
                  onClick={() => void handleShuffle()}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1 rounded-xl border-2 border-[#1E3A5F]/20 bg-white px-1.5 text-[11px] font-extrabold text-[#1E3A5F] active:scale-95 sm:gap-1.5 sm:px-3 sm:text-xs"
                >
                  <Shuffle className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  ഷഫിൾ 🎲
                </button>
                <button
                  type="button"
                  data-testid="bingo-clear-btn"
                  onClick={() => void handleClear()}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1 rounded-xl border-2 border-[#C84B31]/30 bg-white px-1.5 text-[11px] font-extrabold text-[#C84B31] active:scale-95 sm:gap-1.5 sm:px-3 sm:text-xs"
                >
                  <Trash2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  ക്ലിയർ 🗑️
                </button>
                <button
                  type="button"
                  data-testid="bingo-ready-btn"
                  data-bingo-ready={myReady ? 'true' : 'false'}
                  disabled={!myReady && !cardComplete}
                  onClick={() => void handleReadyToggle()}
                  className={`inline-flex min-h-[42px] flex-1 items-center justify-center gap-1 rounded-xl border-2 px-1.5 text-[11px] font-extrabold active:scale-95 sm:gap-1.5 sm:px-3 sm:text-xs ${
                    myReady
                      ? 'border-[#2E6F40] bg-[#2E6F40] text-white'
                      : cardComplete
                        ? 'border-[#2E6F40] bg-[#E8F3EB] text-[#2E6F40]'
                        : 'cursor-not-allowed border-[#E2DCD0] bg-[#F1ECE1] text-[#94A3B8]'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  {myReady ? 'തയ്യാർ ✅' : 'റെഡി ✅'}
                </button>
              </div>
            </>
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

          {/* Reaction bar is hidden on phones while placing numbers so the
              tray, card and buttons stay inside one screen. */}
          <div className={arrange ? 'hidden sm:block' : 'block'}>
            <ReactionBar />
          </div>
        </div>

        <div className={`${drawerOpen ? 'flex' : 'hidden'} flex-col gap-3 lg:col-span-4 lg:flex`}>
          <ScoreboardDrawer />
          <MiniChat compact />
        </div>
      </div>

      {dragGhost && dragGhost.num > 0 ? (
        <div
          data-testid="bingo-drag-ghost"
          className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 rounded-lg border-2 border-[#1E3A5F] bg-white px-2.5 py-1 font-display text-sm font-black text-[#1E3A5F] shadow-lg"
          style={{ left: dragGhost.x, top: dragGhost.y }}
        >
          {dragGhost.num}
        </div>
      ) : null}
    </div>
  );
}
