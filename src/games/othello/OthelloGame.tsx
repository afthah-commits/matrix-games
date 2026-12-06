import confetti from 'canvas-confetti';
import { Clock, Eye, RotateCcw, Users } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { getBotThinkDelayMs } from '../../utils/botPacing';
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
  pickOthelloBotMove,
} from './engine';
import type { OthelloGameState } from './types';

export function OthelloGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();

  const gameState = room?.gameState as OthelloGameState | null | undefined;
  const [secondsLeft, setSecondsLeft] = useState(0);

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
    }, getBotThinkDelayMs(gameState.turn === 'green' ? 0 : 1));
    return () => window.clearTimeout(timer);
  }, [isHost, phase, turn, activePlayer, gameState, playMove]);

  const validMoveMap = useMemo(() => {
    const map = new Map<string, number>();
    if (!gameState || gameState.phase !== 'playing') return map;
    for (const mv of getValidOthelloMoves(gameState.board, gameState.turn)) {
      map.set(`${mv.r},${mv.c}`, mv.flips.length);
    }
    return map;
  }, [gameState]);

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
  const counts = countDiscs(gameState.board);

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-64px)] w-full max-w-6xl flex-col gap-3 px-3 py-3 sm:px-4">
      <div className="paper-card flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <span className="rounded-lg bg-[#E8F3EB] px-2.5 py-1 text-xs font-extrabold text-[#2E6F40]">
            Othello 8×8
          </span>
          <span className="text-xs font-bold text-[#1E3A5F]">
            {gameState.lastAction}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {gameState.settings.turnTimerSec > 0 && gameState.phase === 'playing' && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-extrabold ${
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
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF5E2] px-2.5 py-1 text-[11px] font-bold text-[#9B6B0D]">
              <Eye className="h-3.5 w-3.5" /> Spectator
            </span>
          )}
          {isHost && (
            <button
              type="button"
              onClick={handleBackToLobby}
              className="min-h-[38px] rounded-xl border border-[#E2DCD0] bg-white px-2.5 py-1 text-xs font-bold text-[#64748B]"
            >
              Lobby
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="flex flex-col gap-2.5 lg:col-span-8">
          {/* Live Disc Counter */}
          <div className="grid grid-cols-2 gap-2">
            {[
              { pl: greenPlayer, color: 'green' as const, count: counts.green, hex: '#52B765' },
              { pl: redPlayer, color: 'red' as const, count: counts.red, hex: '#D94B30' },
            ].map(({ pl, color, count, hex }) => {
              const av = getAvatarMeta(pl?.avatar || 'chaya');
              const active = gameState.phase === 'playing' && gameState.turn === color;
              return (
                <div
                  key={color}
                  className={`flex items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 transition ${
                    active
                      ? 'border-[#1E3A5F] bg-[#EEF4FB] shadow-sm'
                      : 'border-[#E2DCD0] bg-white'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-base ${av.bgClass}`}
                    >
                      {av.emoji}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-extrabold text-[#1E3A5F]">
                        {pl?.name ?? color} {pl?.id === profile.id ? '(You)' : ''}
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#64748B]">
                        <span
                          className="inline-block h-2.5 w-2.5 rounded-full border border-black/20"
                          style={{ backgroundColor: hex }}
                        />
                        {color === 'green' ? 'Banana Green' : 'Laterite Red'}
                      </div>
                    </div>
                  </div>
                  <span className="font-display text-xl font-black text-[#1E3A5F]">
                    {count}
                  </span>
                </div>
              );
            })}
          </div>

          {/* 8x8 Banana-Leaf Board */}
          <div className="paper-card flex flex-col items-center p-2.5 sm:p-4">
            <div className="grid w-full max-w-[430px] grid-cols-8 gap-0.5 overflow-hidden rounded-2xl border-4 border-[#163B20] bg-[#163B20] p-1 shadow-lg">
              {gameState.board.map((row, r) =>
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
                      disabled={!canPlay}
                      onClick={() => void playMove(r, c)}
                      className={`relative flex aspect-square items-center justify-center rounded-sm transition ${
                        (r + c) % 2 === 0 ? 'bg-[#266337]' : 'bg-[#215730]'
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
                        <span className="flex h-6 w-6 items-center justify-center rounded-full border border-dashed border-[#FDE047]/80 bg-[#FDE047]/20 text-[10px] font-black text-[#FDE047]">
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
        </div>

        <div className="flex flex-col gap-3 lg:col-span-4">
          <ScoreboardDrawer />
          <ReactionBar />
          <MiniChat compact />
        </div>
      </div>
    </div>
  );
}
