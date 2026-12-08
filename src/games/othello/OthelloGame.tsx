import confetti from 'canvas-confetti';
import { ArrowLeft, Clock, Eye, MessageSquare, RotateCcw, Users } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { BoardThemeButton } from '../../components/room/BoardThemeButton';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { useBoardTheme } from '../../utils/boardThemes';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { getAvatarMeta } from '../../utils/avatars';
import { rotateQueueForNextMatch } from '../hand-cricket/engine';
import {
  applyOthelloMove,
  countDiscs,
  createInitialOthelloState,
  getValidOthelloMoves,
  normalizeOthelloBoard,
  pickOthelloBotMove,
} from './engine';
import type { OthelloGameState } from './types';

export function OthelloGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();
  const { themeId, theme, cycleTheme } = useBoardTheme();

  const gameState = room?.gameState as OthelloGameState | null | undefined;
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [showDrawer, setShowDrawer] = useState(false);

  const playerMap = useMemo(() => {
    const map: Record<string, Player> = {};
    playersList.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [playersList]);

  const phase = gameState?.phase ?? null;
  const turn = gameState?.turn ?? 'green';
  const turnEndsAt = gameState?.turnEndsAt ?? 0;

  useEffect(() => {
    if (phase === 'finished') {
      sound.playFanfare();
      confetti({ particleCount: 70, spread: 65, origin: { y: 0.7 } });
    }
  }, [phase, sound]);

  const playMove = useCallback(
    async (r: number, c: number, actorId?: string) => {
      const pid = actorId ?? profile.id;
      const res = await mutateRoomState<OthelloGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs) return null;
        const names: Record<string, string> = {};
        Object.values(curr.players || {}).forEach((p) => {
          names[p.id] = p.name;
        });
        const nextGs = applyOthelloMove(gs, pid, r, c, names, Date.now());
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
        sound.playFlipCard();
        const flipsLen = res.gameState?.lastFlipped?.length ?? 0;
        navigator.vibrate?.(flipsLen >= 2 ? 35 : 14);
      }
    },
    [mutateRoomState, profile.id, sound]
  );

  // Turn timer tick & host timeout auto-move
  useEffect(() => {
    if (phase !== 'playing' || !turnEndsAt) return;
    const tick = () => {
      const rem = Math.max(0, Math.ceil((turnEndsAt - Date.now()) / 1000));
      setSecondsLeft(rem);
      if (rem === 0 && isHost && gameState) {
        const mv = pickOthelloBotMove(gameState);
        const curPlayerId =
          gameState.turn === 'green'
            ? gameState.rotationOrder[0]
            : gameState.rotationOrder[1];
        if (mv && curPlayerId) {
          void playMove(mv.r, mv.c, curPlayerId);
        }
      }
    };
    tick();
    const id = window.setInterval(tick, 350);
    return () => window.clearInterval(id);
  }, [phase, turnEndsAt, isHost, gameState, playMove]);

  // Bot turn
  const activePlayerId = gameState
    ? gameState.turn === 'green'
      ? gameState.rotationOrder[0]
      : gameState.rotationOrder[1]
    : null;
  const activePlayer = activePlayerId ? playerMap[activePlayerId] : undefined;

  useEffect(() => {
    if (!isHost || phase !== 'playing' || !activePlayer?.isBot || !gameState) return;
    const timer = window.setTimeout(() => {
      const mv = pickOthelloBotMove(gameState);
      if (mv) {
        void playMove(mv.r, mv.c, activePlayer.id);
      }
    }, 1050 + (gameState.turn === 'green' ? 0 : 350));
    return () => window.clearTimeout(timer);
  }, [isHost, phase, turn, activePlayer, gameState, playMove]);

  const board = useMemo(
    () => (gameState ? normalizeOthelloBoard(gameState.board) : []),
    [gameState]
  );

  const validMoveMap = useMemo(() => {
    const map = new Map<string, number>();
    if (!gameState || gameState.phase !== 'playing') return map;
    for (const mv of getValidOthelloMoves(board, gameState.turn)) {
      map.set(`${mv.r},${mv.c}`, mv.flips.length);
    }
    return map;
  }, [board, gameState]);

  const flippedSet = useMemo(() => {
    const set = new Set<string>();
    (gameState?.lastFlipped || []).forEach((cell) => set.add(`${cell.r},${cell.c}`));
    return set;
  }, [gameState?.lastFlipped]);

  const handleNextMatch = async (rotate: boolean) => {
    if (!isHost || !gameState) return;
    sound.playPaperRustle();
    await mutateRoomState<OthelloGameState>((curr) => {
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
        gameState: createInitialOthelloState(ordered, gs.settings, nextRotation, gs.matchScores),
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

  const greenId = gameState.rotationOrder[0];
  const redId = gameState.rotationOrder[1];
  const greenPlayer = playerMap[greenId];
  const redPlayer = playerMap[redId];
  const myColor =
    profile.id === greenId ? 'green' : profile.id === redId ? 'red' : null;
  const isMyTurn = gameState.phase === 'playing' && myColor === gameState.turn;
  const counts = countDiscs(board);

  const boardFrameClass =
    themeId === 'wood'
      ? 'border-[#6B4423] bg-[#6B4423]'
      : themeId === 'neon'
        ? 'border-[#22D3EE] bg-[#0F172A]'
        : 'border-[#163B20] bg-[#163B20]';
  const cellClassA =
    themeId === 'wood'
      ? 'bg-[#B98B52]'
      : themeId === 'neon'
        ? 'bg-[#1E293B]'
        : 'bg-[#266337]';
  const cellClassB =
    themeId === 'wood'
      ? 'bg-[#9E6F4B]'
      : themeId === 'neon'
        ? 'bg-[#0F172A]'
        : 'bg-[#215730]';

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
              ഒഥല്ലോ 8×8
            </p>
            <p className="truncate text-[11px] font-semibold text-[#2E6F40]">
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
          {gameState.settings.turnTimerSec > 0 && gameState.phase === 'playing' && (
            <span
              className={`inline-flex h-8 items-center gap-1 rounded-xl px-2 text-xs font-extrabold ${
                secondsLeft <= 5
                  ? 'bg-[#FCEAEA] text-[#C84B31] animate-pulse'
                  : 'bg-[#EEF4FB] text-[#1E3A5F]'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              {secondsLeft}s
            </span>
          )}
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
          {/* Live Disc Counter */}
          <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
            {[
              { pl: greenPlayer, color: 'green' as const, count: counts.green, hex: '#52B765' },
              { pl: redPlayer, color: 'red' as const, count: counts.red, hex: '#D94B30' },
            ].map(({ pl, color, count, hex }) => {
              const av = getAvatarMeta(pl?.avatar || 'chaya');
              const active = gameState.phase === 'playing' && gameState.turn === color;
              return (
                <div
                  key={color}
                  className={`flex items-center justify-between gap-1.5 rounded-xl border-2 px-2 py-1 transition sm:rounded-2xl sm:px-3 sm:py-2 ${
                    active
                      ? 'border-[#1E3A5F] bg-[#EEF4FB] shadow-sm'
                      : 'border-[#E2DCD0] bg-white'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-sm sm:h-9 sm:w-9 sm:rounded-xl sm:text-base ${av.bgClass}`}
                    >
                      {av.emoji}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-[11px] font-extrabold text-[#1E3A5F] sm:text-xs">
                        {pl?.name ?? color}
                      </div>
                      <div className="flex items-center gap-1 text-[10px] font-bold text-[#64748B]">
                        <span
                          className="inline-block h-2 w-2 rounded-full border border-black/20"
                          style={{ backgroundColor: hex }}
                        />
                        {color === 'green' ? 'പച്ച' : 'ചുവപ്പ്'}
                      </div>
                    </div>
                  </div>
                  <span className="font-display shrink-0 text-base font-black text-[#1E3A5F] sm:text-xl">
                    {count}
                  </span>
                </div>
              );
            })}
          </div>

          {/* 8x8 Banana-Leaf Board */}
          <div className="flex flex-col items-center">
            <div
              data-testid="othello-board"
              data-board-theme={themeId}
              className={`grid w-full max-w-[292px] grid-cols-8 gap-0.5 overflow-hidden rounded-2xl border-4 p-1 shadow-lg sm:max-w-[430px] ${boardFrameClass}`}
            >
              {board.map((row, r) =>
                row.map((cell, c) => {
                  const key = `${r},${c}`;
                  const flipPreview = validMoveMap.get(key);
                  const canPlay = isMyTurn && flipPreview !== undefined;
                  const justFlipped = flippedSet.has(key);
                  const isPlaced =
                    gameState.lastMove?.r === r && gameState.lastMove?.c === c;

                  return (
                    <button
                      key={key}
                      type="button"
                      data-othello-valid={canPlay ? 'true' : 'false'}
                      disabled={!canPlay}
                      onClick={() => void playMove(r, c)}
                      className={`relative flex aspect-square items-center justify-center rounded-sm transition touch-manipulation ${
                        (r + c) % 2 === 0 ? cellClassA : cellClassB
                      } ${canPlay ? 'hover:bg-[#317A45] cursor-pointer' : 'cursor-default'}`}
                    >
                      {cell && (
                        <div
                          className={`h-[78%] w-[78%] rounded-full border-2 shadow-md transition-all duration-300 ${
                            justFlipped ? 'scale-110 ring-2 ring-[#FDE047]' : ''
                          } ${isPlaced ? 'ring-2 ring-white' : ''}`}
                          style={{
                            backgroundColor:
                              cell === 'green' ? '#52B765' : '#D94B30',
                            borderColor:
                              cell === 'green' ? '#DDFBE2' : '#FDEAEA',
                          }}
                        />
                      )}

                      {!cell && flipPreview !== undefined && isMyTurn && (
                        <span className="flex h-5 w-5 items-center justify-center rounded-full border border-dashed border-[#FDE047]/80 bg-[#FDE047]/20 text-[9px] font-black text-[#FDE047] sm:h-6 sm:w-6 sm:text-[10px]">
                          +{flipPreview}
                        </span>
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
