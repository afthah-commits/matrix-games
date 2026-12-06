import confetti from 'canvas-confetti';
import { Eye, Flame, RotateCcw, Users } from 'lucide-react';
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
  createInitialNimState,
  pickNimBotMove,
  takeNimSticks,
} from './engine';
import type { NimGameState } from './types';

export function MatchstickNimGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();

  const gameState = room?.gameState as NimGameState | null | undefined;
  const [selectedRow, setSelectedRow] = useState<number | null>(null);
  const [selectedCount, setSelectedCount] = useState<number>(1);

  const playerMap = useMemo(() => {
    const map: Record<string, Player> = {};
    playersList.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [playersList]);

  const phase = gameState?.phase ?? null;
  const turnIdx = gameState?.currentTurnIdx ?? 0;

  useEffect(() => {
    if (phase === 'finished') {
      sound.playFanfare();
      confetti({ particleCount: 70, spread: 65, origin: { y: 0.7 } });
    }
  }, [phase, sound]);

  const submitTake = useCallback(
    async (rowIdx: number, count: number, actorId?: string) => {
      const pid = actorId ?? profile.id;
      setSelectedRow(null);
      const res = await mutateRoomState<NimGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs) return null;
        const names: Record<string, string> = {};
        Object.values(curr.players || {}).forEach((p) => {
          names[p.id] = p.name;
        });
        const nextGs = takeNimSticks(gs, pid, rowIdx, count, names);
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
      if (res) sound.playPop();
    },
    [mutateRoomState, profile.id, sound]
  );

  // Practice Bot turn
  const activePlayerId = gameState
    ? gameState.rotationOrder[gameState.currentTurnIdx]
    : null;
  const activePlayer = activePlayerId ? playerMap[activePlayerId] : undefined;

  useEffect(() => {
    if (!isHost || phase !== 'playing' || !activePlayer?.isBot || !gameState) return;
    const timer = window.setTimeout(() => {
      const mv = pickNimBotMove(gameState);
      void submitTake(mv.rowIdx, mv.count, activePlayer.id);
    }, getBotThinkDelayMs(turnIdx ?? 0));
    return () => window.clearTimeout(timer);
  }, [isHost, phase, turnIdx, activePlayer, gameState, submitTake]);

  const handleNextMatch = async (rotate: boolean) => {
    if (!isHost || !gameState) return;
    sound.playPaperRustle();
    setSelectedRow(null);
    await mutateRoomState<NimGameState>((curr) => {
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
        gameState: createInitialNimState(ordered, gs.settings, nextRotation, gs.matchScores),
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

  const [p0Id, p1Id] = gameState.rotationOrder;
  const p0 = playerMap[p0Id];
  const p1 = playerMap[p1Id];
  const isParticipant = profile.id === p0Id || profile.id === p1Id;
  const isMyTurn =
    gameState.phase === 'playing' &&
    gameState.rotationOrder[gameState.currentTurnIdx] === profile.id;

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-64px)] w-full max-w-6xl flex-col gap-3 px-3 py-3 sm:px-4">
      <div className="paper-card flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-lg bg-[#FCEAEA] px-2.5 py-1 text-xs font-extrabold text-[#C84B31]">
            <Flame className="h-3.5 w-3.5" />
            {gameState.settings.rule === 'misere' ? 'Last Stick Loses' : 'Last Stick Wins'}
          </span>
          <span className="text-xs font-bold text-[#1E3A5F]">{gameState.lastAction}</span>
        </div>

        <div className="flex items-center gap-2">
          {!isParticipant && (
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
        <div className="flex flex-col gap-3 lg:col-span-8">
          <div className="grid grid-cols-2 gap-2">
            {[p0, p1].map((pl, idx) => {
              const av = getAvatarMeta(pl?.avatar || 'chaya');
              const active =
                gameState.phase === 'playing' && gameState.currentTurnIdx === idx;
              return (
                <div
                  key={pl?.id ?? idx}
                  className={`flex items-center gap-2 rounded-2xl border px-3 py-2.5 ${
                    active
                      ? 'border-[#C84B31] bg-[#FCEAEA]/60 shadow-sm'
                      : 'border-[#E2DCD0] bg-white'
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-xl text-base ${av.bgClass}`}
                  >
                    {av.emoji}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-extrabold text-[#1E3A5F]">
                      {pl?.name ?? `Player ${idx + 1}`}
                    </div>
                    <div className="text-[11px] font-bold text-[#64748B]">
                      {active ? 'Picking sticks...' : 'Waiting'}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* 4 Rows of Wooden Matchsticks */}
          <div className="paper-card space-y-3 p-4 sm:p-6">
            {gameState.rows.map((cnt, rIdx) => {
              const isRowSelected = selectedRow === rIdx;
              return (
                <button
                  key={rIdx}
                  type="button"
                  disabled={!isMyTurn || cnt === 0}
                  onClick={() => {
                    sound.playPop();
                    if (selectedRow === rIdx) {
                      setSelectedRow(null);
                    } else {
                      setSelectedRow(rIdx);
                      setSelectedCount(1);
                    }
                  }}
                  className={`flex min-h-[60px] w-full items-center justify-between rounded-2xl border-2 px-4 py-2 transition ${
                    cnt === 0
                      ? 'border-dashed border-slate-200 bg-slate-50 opacity-45'
                      : isRowSelected
                        ? 'border-[#C84B31] bg-[#FFF8F6] shadow-sm'
                        : isMyTurn
                          ? 'border-[#E2DCD0] bg-white hover:border-[#1E3A5F]/40'
                          : 'border-[#E2DCD0] bg-white'
                  }`}
                >
                  <span className="text-xs font-extrabold text-[#64748B]">
                    Row {rIdx + 1}
                  </span>
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    {Array.from({ length: cnt }).map((_, sIdx) => {
                      const highlighted =
                        isRowSelected && sIdx >= cnt - selectedCount;
                      return (
                        <div
                          key={sIdx}
                          className={`flex flex-col items-center transition-transform ${
                            highlighted ? '-translate-y-1.5 scale-110' : ''
                          }`}
                        >
                          <span
                            className={`h-3 w-3 rounded-full border border-[#1E2433] ${
                              highlighted ? 'bg-[#FACC15]' : 'bg-[#C84B31]'
                            }`}
                          />
                          <span className="h-9 w-2 rounded-b bg-[#DEB887] border border-t-0 border-[#8B5A2B]" />
                        </div>
                      );
                    })}
                  </div>
                  <span className="text-xs font-extrabold text-[#1E3A5F]">
                    {cnt}
                  </span>
                </button>
              );
            })}

            {isMyTurn && selectedRow !== null && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#C84B31]/30 bg-[#FFF8F6] p-3">
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3].map((c) => (
                    <button
                      key={c}
                      type="button"
                      disabled={(gameState.rows[selectedRow] ?? 0) < c}
                      onClick={() => setSelectedCount(c)}
                      className={`min-h-[42px] min-w-[44px] rounded-xl border-2 px-3 text-xs font-black transition ${
                        selectedCount === c
                          ? 'border-[#C84B31] bg-[#C84B31] text-white'
                          : 'border-[#E2DCD0] bg-white text-[#1E3A5F] disabled:opacity-40'
                      }`}
                    >
                      Take {c}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => void submitTake(selectedRow, selectedCount)}
                  className="min-h-[46px] rounded-2xl bg-[#2E6F40] px-5 py-2 text-xs font-black text-white shadow hover:bg-[#255933]"
                >
                  Confirm Take ({selectedCount})
                </button>
              </div>
            )}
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
