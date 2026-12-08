import confetti from 'canvas-confetti';
import { ArrowLeft, Crown, Eye, MessageSquare, RotateCcw, Users } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { BoardThemeButton } from '../../components/room/BoardThemeButton';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { useBoardTheme } from '../../utils/boardThemes';
import { getBotThinkDelayMs } from '../../utils/botPacing';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { getAvatarMeta } from '../../utils/avatars';
import { rotateQueueForNextMatch } from '../hand-cricket/engine';
import {
  applyCheckerMove,
  createInitialCheckersState,
  getLegalCheckerMoves,
  normalizeCheckersBoard,
  pickCheckersBotMove,
} from './engine';
import type { CheckerSquare, CheckersGameState } from './types';

export function CheckersGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();
  const { themeId, theme, cycleTheme } = useBoardTheme();

  const gameState = room?.gameState as CheckersGameState | null | undefined;
  const [selectedSq, setSelectedSq] = useState<CheckerSquare | null>(null);
  const [showDrawer, setShowDrawer] = useState(false);

  const playerMap = useMemo(() => {
    const map: Record<string, Player> = {};
    playersList.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [playersList]);

  const phase = gameState?.phase ?? null;
  const turn = gameState?.turn ?? 'red';
  const chainKey = gameState?.chainSquare
    ? `${gameState.chainSquare.r},${gameState.chainSquare.c}`
    : '';

  useEffect(() => {
    if (phase === 'finished') {
      sound.playFanfare();
      confetti({ particleCount: 70, spread: 65, origin: { y: 0.7 } });
    }
  }, [phase, sound]);

  const submitMove = useCallback(
    async (from: CheckerSquare, to: CheckerSquare, actorId?: string) => {
      const pid = actorId ?? profile.id;
      setSelectedSq(null);

      const res = await mutateRoomState<CheckersGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'playing') return null;
        const names: Record<string, string> = {};
        Object.values(curr.players || {}).forEach((p) => {
          names[p.id] = p.name;
        });
        const nextGs = applyCheckerMove(gs, pid, from, to, names);
        if (!nextGs) return null;

        const nextPlayers = { ...curr.players };
        if (nextGs.phase === 'finished' && nextGs.winnerId && nextGs.winnerId !== 'tie') {
          const wId = nextGs.winnerId;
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
          gameState: nextGs,
        };
      });

      if (res) {
        sound.playDiscDrop();
        const isJumpOrCrown = Math.abs(to.r - from.r) >= 2 || Boolean(res.gameState?.chainSquare);
        navigator.vibrate?.(isJumpOrCrown ? 35 : 14);
      }
    },
    [mutateRoomState, profile.id, sound]
  );

  // Bot turn execution
  const activePlayerId = gameState
    ? gameState.turn === 'red'
      ? gameState.rotationOrder[0]
      : gameState.rotationOrder[1]
    : null;
  const activePlayer = activePlayerId ? playerMap[activePlayerId] : undefined;

  useEffect(() => {
    if (!isHost || phase !== 'playing' || !activePlayer?.isBot || !gameState) return;
    const timer = window.setTimeout(() => {
      const mv = pickCheckersBotMove(gameState);
      if (mv) {
        void submitMove(mv.from, mv.to, activePlayer.id);
      }
    }, getBotThinkDelayMs(gameState.turn === 'red' ? 0 : 1));
    return () => window.clearTimeout(timer);
  }, [isHost, phase, turn, chainKey, activePlayer, gameState, submitMove]);

  const legalMoves = useMemo(() => {
    if (!gameState || gameState.phase !== 'playing') return [];
    return getLegalCheckerMoves(gameState);
  }, [gameState]);

  const activeSelection = gameState?.chainSquare ?? selectedSq;

  const legalDestinations = useMemo(() => {
    if (!activeSelection) return new Set<string>();
    const set = new Set<string>();
    for (const m of legalMoves) {
      if (m.from.r === activeSelection.r && m.from.c === activeSelection.c) {
        set.add(`${m.to.r},${m.to.c}`);
      }
    }
    return set;
  }, [activeSelection, legalMoves]);

  const movableSources = useMemo(() => {
    const set = new Set<string>();
    for (const m of legalMoves) {
      set.add(`${m.from.r},${m.from.c}`);
    }
    return set;
  }, [legalMoves]);

  const handleNextMatch = async (rotate: boolean) => {
    if (!isHost || !gameState) return;
    sound.playPaperRustle();
    setSelectedSq(null);
    await mutateRoomState<CheckersGameState>((curr) => {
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
        gameState: createInitialCheckersState(ordered, gs.settings, nextRotation, gs.matchScores),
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

  const redId = gameState.rotationOrder[0];
  const greenId = gameState.rotationOrder[1];
  const redPlayer = playerMap[redId];
  const greenPlayer = playerMap[greenId];
  const myColor =
    profile.id === redId ? 'red' : profile.id === greenId ? 'green' : null;
  const isMyTurn = gameState.phase === 'playing' && myColor === gameState.turn;
  const flipped = myColor === 'green';

  const board = normalizeCheckersBoard(gameState.board);

  let redCount = 0;
  let greenCount = 0;
  if (board.length === 8) {
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const pc = board[r][c];
        if (pc?.color === 'red') redCount++;
        else if (pc?.color === 'green') greenCount++;
      }
    }
  }

  const indices = [0, 1, 2, 3, 4, 5, 6, 7];
  const rowIndices = flipped ? [...indices].reverse() : indices;
  const colIndices = flipped ? [...indices].reverse() : indices;

  const handleSquareTap = (r: number, c: number) => {
    if (!isMyTurn) return;

    if (activeSelection && legalDestinations.has(`${r},${c}`)) {
      void submitMove(activeSelection, { r, c });
      return;
    }

    if (gameState.chainSquare) return;

    const pc = board[r][c];
    if (pc && pc.color === myColor && movableSources.has(`${r},${c}`)) {
      sound.playPop();
      setSelectedSq((prev) =>
        prev?.r === r && prev?.c === c ? null : { r, c }
      );
      return;
    }

    setSelectedSq(null);
  };

  const renderPlayerCard = (
    pl: Player | undefined,
    color: 'red' | 'green',
    count: number
  ) => {
    const av = getAvatarMeta(pl?.avatar || 'chaya');
    const active = gameState.phase === 'playing' && gameState.turn === color;
    return (
      <div
        className={`flex items-center justify-between gap-1.5 rounded-xl border-2 px-2 py-1 transition sm:rounded-2xl sm:px-3 sm:py-2 ${
          active
            ? color === 'red'
              ? 'border-[#C84B31] bg-[#FCEAEA]/70 shadow-sm'
              : 'border-[#2E6F40] bg-[#E8F3EB] shadow-sm'
            : 'border-[#E2DCD0] bg-white'
        }`}
      >
        <div className="flex min-w-0 items-center gap-1.5">
          <div
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-sm sm:h-9 sm:w-9 sm:rounded-xl sm:text-base ${av.bgClass}`}
          >
            {av.emoji}
          </div>
          <div className="min-w-0">
            <div className="truncate text-[11px] font-extrabold text-[#1E3A5F] sm:text-xs">
              {pl?.name ?? (color === 'red' ? 'Red' : 'Green')}
            </div>
            <div className="flex items-center gap-1 text-[10px] font-bold text-[#64748B]">
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{
                  backgroundColor: color === 'red' ? '#C84B31' : '#2E6F40',
                }}
              />
              <span>{color === 'red' ? 'ചുവപ്പ്' : 'പച്ച'}</span>
            </div>
          </div>
        </div>
        <span className="shrink-0 rounded-lg bg-[#FAF6EE] px-2 py-0.5 text-[11px] font-extrabold text-[#1E3A5F]">
          {count}
        </span>
      </div>
    );
  };

  const darkSqClass =
    themeId === 'leaf'
      ? 'bg-[#2E6F40]'
      : themeId === 'neon'
        ? 'bg-[#0F172A]'
        : 'bg-[#8D6242]';
  const lightSqClass =
    themeId === 'leaf'
      ? 'bg-[#ECFDF5]'
      : themeId === 'neon'
        ? 'bg-[#334155]'
        : 'bg-[#F5ECD7]';

  return (
    <div className="space-y-2 sm:space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] px-2.5 py-1.5 shadow-[0_3px_0_rgba(30,36,51,0.08)] sm:px-4 sm:py-2">
        <div className="flex min-w-0 items-center gap-1.5">
          {isHost && (
            <button
              type="button"
              onClick={handleBackToLobby}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] px-2 py-1 text-xs font-bold text-[#1E2433]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Lobby
            </button>
          )}
          <div className="min-w-0">
            <p className="truncate font-display text-xs font-bold text-[#1E2433] sm:text-base">
              ചെക്കേഴ്സ് &bull; {gameState.settings.mandatoryCapture ? 'നിർബന്ധ ചാട്ടം' : 'സാധാരണ'}
            </p>
            <p className="truncate text-[11px] font-semibold text-[#2E6F40]">
              {gameState.chainSquare ? 'ചാടണം! 🎯 (Double Jump!) ' : ''}
              {gameState.lastAction}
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
          {!myColor && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF5E2] px-2 py-0.5 text-[10px] font-bold text-[#9B6B0D]">
              <Eye className="h-3 w-3" /> കാഴ്ച
            </span>
          )}
          <button
            type="button"
            onClick={() => setShowDrawer((v) => !v)}
            className={`inline-flex min-h-[34px] items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-bold lg:hidden ${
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

      <div className="grid min-w-0 gap-4 lg:grid-cols-[1.55fr_0.95fr]">
        <div className="flex min-w-0 flex-col gap-2">
          <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
            {renderPlayerCard(redPlayer, 'red', redCount)}
            {renderPlayerCard(greenPlayer, 'green', greenCount)}
          </div>

          {/* 8x8 Checkerboard */}
          <div className="flex flex-col items-center">
            <div
              data-testid="checkers-board"
              data-board-theme={themeId}
              className={`grid w-full max-w-[292px] grid-cols-8 overflow-hidden rounded-2xl border-4 shadow-lg sm:max-w-[430px] ${
                themeId === 'neon'
                  ? 'border-[#22D3EE]'
                  : themeId === 'leaf'
                    ? 'border-[#166534]'
                    : 'border-[#6B4423]'
              }`}
            >
              {rowIndices.map((r) =>
                colIndices.map((c) => {
                  const isDark = (r + c) % 2 === 1;
                  const pc = board[r][c];
                  const key = `${r},${c}`;
                  const isSelected =
                    activeSelection?.r === r && activeSelection?.c === c;
                  const isDest = legalDestinations.has(key);
                  const canHint = isMyTurn && movableSources.has(key) && !isSelected;

                  return (
                    <button
                      key={key}
                      type="button"
                      data-checker-square={`${r}-${c}`}
                      data-checker-dest={isDest ? 'true' : 'false'}
                      onClick={() => handleSquareTap(r, c)}
                      className={`relative flex aspect-square items-center justify-center transition touch-manipulation ${
                        isSelected
                          ? 'bg-[#D99B26]/75'
                          : isDark
                            ? darkSqClass
                            : lightSqClass
                      }`}
                    >
                      {pc && (
                        <div
                          className={`flex h-[76%] w-[76%] items-center justify-center rounded-full border-2 shadow-md transition-transform ${
                            isSelected ? 'scale-110 ring-2 ring-white' : ''
                          } ${canHint ? 'ring-2 ring-[#FDE047]/80' : ''}`}
                          style={{
                            backgroundColor:
                              pc.color === 'red' ? '#C84B31' : '#2E6F40',
                            borderColor:
                              pc.color === 'red' ? '#7F2312' : '#184425',
                          }}
                        >
                          {pc.isKing && (
                            <Crown className="h-3.5 w-3.5 text-[#FDE047] drop-shadow sm:h-4 sm:w-4" />
                          )}
                        </div>
                      )}

                      {isDest && (
                        <span className="pointer-events-none absolute h-4 w-4 rounded-full bg-[#2E6F40] ring-2 ring-[#FDE047] shadow" />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {gameState.phase === 'finished' && (
            <div className="paper-card space-y-3 border-2 border-[#2E6F40]/40 bg-[#F4FAF5] p-4 text-center">
              <h3 className="font-display text-lg font-extrabold text-[#1E3A5F]">
                {gameState.lastAction}
              </h3>

              {isHost ? (
                <div className="flex flex-wrap justify-center gap-2">
                  {gameState.rotationOrder.length > 2 && (
                    <button
                      type="button"
                      onClick={() => void handleNextMatch(true)}
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[#2E6F40] px-4 py-2.5 text-xs font-extrabold text-white shadow"
                    >
                      <Users className="h-4 w-4" /> Rotate Challenger
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="instant-rematch-btn"
                    onClick={() => void handleNextMatch(false)}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[#1E3A5F] px-4 py-2.5 text-xs font-extrabold text-white shadow"
                  >
                    <RotateCcw className="h-4 w-4" /> വീണ്ടും കളിക്കാം 🔁 (Rematch)
                  </button>
                  <button
                    type="button"
                    onClick={handleBackToLobby}
                    className="min-h-[48px] rounded-2xl border border-[#CBD5E1] bg-white px-4 py-2.5 text-xs font-bold text-[#475569]"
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

        <aside className={`${showDrawer ? 'flex' : 'hidden'} min-w-0 flex-col gap-3 lg:flex`}>
          <ScoreboardDrawer />
          <MiniChat compact />
        </aside>
      </div>
    </div>
  );
}
