import confetti from 'canvas-confetti';
import { ArrowLeft, ArrowRight, Layers, RotateCcw, SkipForward, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { getBotThinkDelayMs } from '../../utils/botPacing';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { getAvatarMeta } from '../../utils/avatars';
import { FinalPodium } from '../kallanum-policeum/components/FinalPodium';
import {
  createDominoRoundState,
  drawFromBoneyard,
  getPlayableEnds,
  passDominoTurn,
  pickDominoBotMove,
  playDominoTile,
} from './engine';
import type { DominoEnd, DominoTile, DominoesGameState } from './types';

const PIP_POSITIONS: Record<number, Array<[number, number]>> = {
  0: [],
  1: [[50, 50]],
  2: [
    [25, 25],
    [75, 75],
  ],
  3: [
    [25, 25],
    [50, 50],
    [75, 75],
  ],
  4: [
    [25, 25],
    [75, 25],
    [25, 75],
    [75, 75],
  ],
  5: [
    [25, 25],
    [75, 25],
    [50, 50],
    [25, 75],
    [75, 75],
  ],
  6: [
    [25, 22],
    [75, 22],
    [25, 50],
    [75, 50],
    [25, 78],
    [75, 78],
  ],
};

const PIP_COLOR: Record<number, string> = {
  0: '#1E3A5F',
  1: '#C84B31',
  2: '#1E3A5F',
  3: '#2E6F40',
  4: '#1E3A5F',
  5: '#9B6B0D',
  6: '#1E3A5F',
};

function PipFace({ value, compact = false }: { value: number; compact?: boolean }) {
  const dots = PIP_POSITIONS[value] || [];
  const color = PIP_COLOR[value] || '#1E3A5F';
  const dotSize = compact ? 'h-1.5 w-1.5' : 'h-2 w-2';
  return (
    <div className="relative h-full w-full">
      {dots.map(([x, y], i) => (
        <span
          key={i}
          className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full ${dotSize}`}
          style={{ left: `${x}%`, top: `${y}%`, backgroundColor: color }}
        />
      ))}
    </div>
  );
}

export function DominoesGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();

  const gameState = room?.gameState as DominoesGameState | null | undefined;
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
  const chainScrollRef = useRef<HTMLDivElement | null>(null);

  const playerMap = useMemo(() => {
    const map: Record<string, Player> = {};
    playersList.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [playersList]);

  const playerNames = useMemo(() => {
    const map: Record<string, string> = {};
    playersList.forEach((p) => {
      map[p.id] = p.name;
    });
    return map;
  }, [playersList]);

  const phase = gameState?.phase ?? null;
  const currentTurnId = gameState
    ? gameState.playerOrder[gameState.currentTurnIdx] ?? null
    : null;
  const currentTurnPlayer = currentTurnId ? playerMap[currentTurnId] : undefined;
  const isMyTurn = currentTurnId === profile.id && phase === 'playing';
  const chainLen = gameState?.chain.length ?? 0;

  useEffect(() => {
    if (chainScrollRef.current && chainLen > 0) {
      chainScrollRef.current.scrollLeft = chainScrollRef.current.scrollWidth;
    }
  }, [chainLen]);

  useEffect(() => {
    if (phase === 'podium') {
      sound.playFanfare();
      confetti({ particleCount: 70, spread: 65, origin: { y: 0.7 } });
    }
  }, [phase, sound]);

  const syncScoresToRoom = useCallback(
    (currPlayers: Record<string, Player>, scores: Record<string, number>) => {
      const updated: Record<string, Player> = { ...currPlayers };
      for (const [pid, sc] of Object.entries(scores)) {
        if (updated[pid]) {
          updated[pid] = { ...updated[pid], score: sc };
        }
      }
      return updated;
    },
    []
  );

  const handlePlayTile = useCallback(
    async (tileId: string, end: DominoEnd, actorId?: string) => {
      const pid = actorId ?? profile.id;
      setSelectedTileId(null);
      const res = await mutateRoomState<DominoesGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs) return null;
        const names: Record<string, string> = {};
        Object.values(curr.players || {}).forEach((pl) => {
          names[pl.id] = pl.name;
        });
        const nextGs = playDominoTile(gs, pid, tileId, end, names);
        if (!nextGs) return null;
        return {
          ...curr,
          players: syncScoresToRoom(curr.players, nextGs.scores),
          gameState: nextGs,
        };
      });
      if (res) {
        sound.playDiscDrop();
      }
    },
    [mutateRoomState, profile.id, sound, syncScoresToRoom]
  );

  const handleDrawTile = useCallback(
    async (actorId?: string) => {
      const pid = actorId ?? profile.id;
      setSelectedTileId(null);
      const res = await mutateRoomState<DominoesGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs) return null;
        const names: Record<string, string> = {};
        Object.values(curr.players || {}).forEach((pl) => {
          names[pl.id] = pl.name;
        });
        const nextGs = drawFromBoneyard(gs, pid, names);
        if (!nextGs) return null;
        return { ...curr, gameState: nextGs };
      });
      if (res) {
        sound.playPaperRustle();
      }
    },
    [mutateRoomState, profile.id, sound]
  );

  const handlePassTurn = useCallback(
    async (actorId?: string) => {
      const pid = actorId ?? profile.id;
      setSelectedTileId(null);
      const res = await mutateRoomState<DominoesGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs) return null;
        const names: Record<string, string> = {};
        Object.values(curr.players || {}).forEach((pl) => {
          names[pl.id] = pl.name;
        });
        const nextGs = passDominoTurn(gs, pid, names);
        if (!nextGs) return null;
        return {
          ...curr,
          players: syncScoresToRoom(curr.players, nextGs.scores),
          gameState: nextGs,
        };
      });
      if (res) {
        sound.playTick();
      }
    },
    [mutateRoomState, profile.id, sound, syncScoresToRoom]
  );

  const botHandLen =
    currentTurnId && gameState ? (gameState.hands[currentTurnId] || []).length : 0;
  const botBoneyardLen = gameState?.boneyard.length ?? 0;

  useEffect(() => {
    if (!isHost || phase !== 'playing' || !currentTurnId) return;
    const activePlayer = playerMap[currentTurnId];
    if (!activePlayer?.isBot) return;

    const timer = window.setTimeout(() => {
      if (!gameState) return;
      const move = pickDominoBotMove(gameState, currentTurnId);
      if (move.type === 'play') {
        void handlePlayTile(move.tileId, move.end, currentTurnId);
      } else if (move.type === 'draw') {
        void handleDrawTile(currentTurnId);
      } else {
        void handlePassTurn(currentTurnId);
      }
    }, getBotThinkDelayMs(gameState?.currentTurnIdx ?? 0));

    return () => window.clearTimeout(timer);
  }, [
    isHost,
    phase,
    currentTurnId,
    botHandLen,
    botBoneyardLen,
    playerMap,
    gameState,
    handlePlayTile,
    handleDrawTile,
    handlePassTurn,
  ]);

  const handleNextRound = async () => {
    if (!isHost) return;
    sound.playPaperRustle();
    setSelectedTileId(null);
    await mutateRoomState<DominoesGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs) return null;
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      return {
        ...curr,
        gameState: createDominoRoundState(
          ordered,
          gs.settings,
          gs.roundNumber + 1,
          gs.scores
        ),
      };
    });
  };

  const handlePlayAgain = async () => {
    if (!isHost) return;
    sound.playPaperRustle();
    setSelectedTileId(null);
    await mutateRoomState<DominoesGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs) return null;
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      return {
        ...curr,
        players: syncScoresToRoom(curr.players, {}),
        gameState: createDominoRoundState(ordered, gs.settings, 1, {}),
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

  const myHand: DominoTile[] = gameState.hands[profile.id] || [];
  const isParticipant = gameState.playerOrder.includes(profile.id);
  const myHasPlayable = myHand.some(
    (t) => getPlayableEnds(t, gameState.leftEnd, gameState.rightEnd).length > 0
  );
  const selectedTile = myHand.find((t) => t.id === selectedTileId) || null;
  const selectedEnds = selectedTile
    ? getPlayableEnds(selectedTile, gameState.leftEnd, gameState.rightEnd)
    : [];

  const handleTileTap = (tile: DominoTile) => {
    if (!isMyTurn) return;
    const ends = getPlayableEnds(tile, gameState.leftEnd, gameState.rightEnd);
    if (ends.length === 0) return;

    if (
      ends.length === 1 ||
      gameState.chain.length === 0 ||
      gameState.leftEnd === gameState.rightEnd
    ) {
      void handlePlayTile(tile.id, ends[0]);
    } else {
      sound.playPop();
      setSelectedTileId((prev) => (prev === tile.id ? null : tile.id));
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-64px)] w-full max-w-6xl flex-col gap-3 px-3 py-3 sm:px-4">
      {/* Top Status Bar */}
      <div className="paper-card flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <span className="rounded-lg bg-[#FDF5E2] px-2.5 py-1 text-xs font-extrabold text-[#9B6B0D]">
            Round {gameState.roundNumber}
          </span>
          <span className="text-xs font-bold text-[#1E3A5F]">
            Target: {gameState.settings.targetScore} pts
          </span>
          <span className="hidden text-xs text-[#64748B] sm:inline">
            • {gameState.lastAction}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              isMyTurn
                ? 'bg-[#2E6F40] text-white shadow-sm'
                : 'bg-[#F1ECE1] text-[#1E3A5F]'
            }`}
          >
            {isMyTurn
              ? 'Your Turn!'
              : `${currentTurnPlayer?.name ?? 'Player'}'s Turn`}
          </div>
          {isHost && (
            <button
              type="button"
              onClick={handleBackToLobby}
              className="min-h-[38px] rounded-xl border border-[#E2DCD0] bg-white px-2.5 py-1 text-xs font-bold text-[#64748B] hover:text-[#1E3A5F]"
              title="Return to Lobby"
            >
              Lobby
            </button>
          )}
        </div>
      </div>

      {/* Main Layout */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="flex flex-col gap-3 lg:col-span-8">
          {/* Opponents Strip */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {gameState.playerOrder.map((pid) => {
              const pl = playerMap[pid];
              const av = getAvatarMeta(pl?.avatar || 'chaya');
              const isTurn = pid === currentTurnId && gameState.phase === 'playing';
              const count = (gameState.hands[pid] || []).length;
              const score = gameState.scores[pid] ?? 0;
              return (
                <div
                  key={pid}
                  className={`flex items-center gap-2 rounded-2xl border p-2.5 transition ${
                    isTurn
                      ? 'border-[#2E6F40] bg-[#E8F3EB] shadow-sm'
                      : 'border-[#E2DCD0] bg-white'
                  }`}
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-base ${av.bgClass}`}
                  >
                    {av.emoji}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-bold text-[#1E3A5F]">
                      {pl?.name ?? 'Player'} {pid === profile.id ? '(You)' : ''}
                    </div>
                    <div className="flex items-center gap-2 text-[11px] font-semibold text-[#64748B]">
                      <span>🎴 {count}</span>
                      <span className="font-bold text-[#9B6B0D]">{score} pts</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Board Table */}
          <div className="paper-card flex flex-col gap-3 p-3 sm:p-4">
            <div className="flex items-center justify-between text-xs font-bold text-[#64748B]">
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-[#EEF4FB] px-2 py-0.5 text-[#1E3A5F]">
                  Left End: {gameState.leftEnd ?? '—'}
                </span>
                <span className="rounded-md bg-[#E8F3EB] px-2 py-0.5 text-[#2E6F40]">
                  Right End: {gameState.rightEnd ?? '—'}
                </span>
              </div>
              <div className="inline-flex items-center gap-1 rounded-full bg-[#FBF6EE] px-2.5 py-0.5 text-[#9B6B0D]">
                <Layers className="h-3.5 w-3.5" />
                Draw Pile: {gameState.boneyard.length}
              </div>
            </div>

            {/* Domino Chain Tray */}
            <div
              ref={chainScrollRef}
              className="flex min-h-[140px] w-full items-center gap-1.5 overflow-x-auto rounded-2xl border border-[#DFD8C8] bg-[#F7F3EA] p-4 shadow-inner"
            >
              {gameState.chain.length === 0 ? (
                <div className="mx-auto text-center">
                  <p className="font-handwritten text-xl text-[#64748B]">
                    Board is open!
                  </p>
                  <p className="text-xs text-[#94A3B8]">
                    First player places any domino tile to start the chain.
                  </p>
                </div>
              ) : (
                gameState.chain.map((tile, idx) =>
                  tile.isDouble ? (
                    <div
                      key={`${tile.id}-${idx}`}
                      className="flex h-20 w-10 shrink-0 flex-col rounded-lg border-2 border-[#1E3A5F]/40 bg-[#FFFDF8] shadow-sm"
                    >
                      <div className="flex-1 border-b border-[#CBD5E1]">
                        <PipFace value={tile.left} compact />
                      </div>
                      <div className="flex-1">
                        <PipFace value={tile.right} compact />
                      </div>
                    </div>
                  ) : (
                    <div
                      key={`${tile.id}-${idx}`}
                      className="flex h-10 w-20 shrink-0 flex-row rounded-lg border-2 border-[#1E3A5F]/40 bg-[#FFFDF8] shadow-sm"
                    >
                      <div className="flex-1 border-r border-[#CBD5E1]">
                        <PipFace value={tile.left} compact />
                      </div>
                      <div className="flex-1">
                        <PipFace value={tile.right} compact />
                      </div>
                    </div>
                  )
                )
              )}
            </div>

            <p className="text-center text-xs font-medium text-[#64748B] sm:hidden">
              {gameState.lastAction}
            </p>
          </div>

          {/* Round End Card OR Player Hand */}
          {gameState.phase === 'roundEnd' && gameState.roundSummary ? (
            <div className="paper-card space-y-3 border-2 border-[#2E6F40]/40 bg-[#F4FAF5] p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold uppercase tracking-wider text-[#2E6F40]">
                    <Sparkles className="h-3.5 w-3.5" />
                    {gameState.roundSummary.reason === 'domino'
                      ? 'Domino! Hand Emptied'
                      : 'Blocked Board'}
                  </span>
                  <h3 className="font-display text-lg font-extrabold text-[#1E3A5F]">
                    {gameState.roundSummary.winnerId
                      ? `${gameState.roundSummary.winnerName} wins +${gameState.roundSummary.pointsAwarded} pts!`
                      : 'Round tied — 0 pts awarded'}
                  </h3>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {gameState.playerOrder.map((pid) => (
                  <div
                    key={pid}
                    className="rounded-xl border border-[#DCE8DE] bg-white px-3 py-2 text-xs"
                  >
                    <div className="truncate font-bold text-[#1E3A5F]">
                      {playerNames[pid] ?? 'Player'}
                    </div>
                    <div className="text-[#64748B]">
                      Leftover: {gameState.roundSummary?.remainingPipsByPlayer[pid] ?? 0} pips
                    </div>
                    <div className="font-extrabold text-[#2E6F40]">
                      Total: {gameState.scores[pid] ?? 0} / {gameState.settings.targetScore}
                    </div>
                  </div>
                ))}
              </div>

              {isHost ? (
                <button
                  type="button"
                  onClick={handleNextRound}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#2E6F40] px-4 py-3 font-display text-sm font-extrabold text-white shadow-md hover:bg-[#255933]"
                >
                  <RotateCcw className="h-4 w-4" />
                  Deal Next Round (Round {gameState.roundNumber + 1})
                </button>
              ) : (
                <p className="text-center text-xs font-semibold text-[#64748B]">
                  Waiting for Host to deal the next round...
                </p>
              )}
            </div>
          ) : isParticipant ? (
            <div className="paper-card sticky bottom-2 z-20 space-y-3 p-3.5 sm:static sm:p-4">
              {/* Dual-End Choice Prompt */}
              {selectedTile && selectedEnds.length === 2 && isMyTurn && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2E6F40]/40 bg-[#E8F3EB] p-2.5">
                  <span className="text-xs font-bold text-[#1E3A5F]">
                    Place [{selectedTile.a} | {selectedTile.b}] on which end?
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handlePlayTile(selectedTile.id, 'left')}
                      className="flex min-h-[44px] items-center gap-1 rounded-xl bg-[#1E3A5F] px-3 py-2 text-xs font-extrabold text-white shadow"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      Left ({gameState.leftEnd})
                    </button>
                    <button
                      type="button"
                      onClick={() => void handlePlayTile(selectedTile.id, 'right')}
                      className="flex min-h-[44px] items-center gap-1 rounded-xl bg-[#2E6F40] px-3 py-2 text-xs font-extrabold text-white shadow"
                    >
                      Right ({gameState.rightEnd})
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#1E3A5F]">
                  Your Tiles ({myHand.length})
                </span>
                {isMyTurn && !myHasPlayable && (
                  gameState.boneyard.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => void handleDrawTile()}
                      className="flex min-h-[48px] items-center gap-1.5 rounded-xl bg-[#C84B31] px-4 py-2 text-xs font-extrabold text-white shadow-md hover:bg-[#B23D24]"
                    >
                      <Layers className="h-4 w-4" />
                      Draw from Pile ({gameState.boneyard.length})
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handlePassTurn()}
                      className="flex min-h-[48px] items-center gap-1.5 rounded-xl bg-[#64748B] px-4 py-2 text-xs font-extrabold text-white shadow-md hover:bg-[#475569]"
                    >
                      <SkipForward className="h-4 w-4" />
                      Pass Turn
                    </button>
                  )
                )}
              </div>

              <div className="flex flex-wrap justify-center gap-2">
                {myHand.map((tile) => {
                  const ends = getPlayableEnds(tile, gameState.leftEnd, gameState.rightEnd);
                  const playable = isMyTurn && ends.length > 0;
                  const isSelected = selectedTileId === tile.id;
                  return (
                    <button
                      key={tile.id}
                      type="button"
                      disabled={!playable}
                      onClick={() => handleTileTap(tile)}
                      className={`flex h-24 w-12 flex-col rounded-xl border-2 bg-[#FFFDF8] p-0.5 transition ${
                        isSelected
                          ? ' -translate-y-2 border-[#C84B31] ring-2 ring-[#C84B31]/40 shadow-lg'
                          : playable
                            ? '-translate-y-1 border-[#2E6F40] ring-2 ring-[#2E6F40]/30 shadow-md hover:-translate-y-2'
                            : 'border-[#D9D2C4] opacity-70'
                      }`}
                    >
                      <div className="flex-1 border-b border-[#CBD5E1]">
                        <PipFace value={tile.a} />
                      </div>
                      <div className="flex-1">
                        <PipFace value={tile.b} />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="paper-card p-4 text-center text-xs font-semibold text-[#64748B]">
              Spectator Mode — Dominoes supports up to 4 active players per match.
            </div>
          )}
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
