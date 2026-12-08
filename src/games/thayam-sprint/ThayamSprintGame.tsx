import confetti from 'canvas-confetti';
import { ArrowLeft, MessageSquare, Shield } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { getBotRoutineDelayMs } from '../../utils/botPacing';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { FinalPodium } from '../kallanum-policeum/components/FinalPodium';
import {
  applyThayamRoll,
  createInitialThayamState,
  MUD_TRAPS,
  SAFE_TEMPLES,
  SHORTCUT_LADDERS,
} from './engine';
import type { ThayamGameState } from './types';

const TOKEN_COLORS = ['#2E6F40', '#D95D39', '#1D4E89', '#C98316'];

export function ThayamSprintGame(_props: GameComponentProps) {
  const { room, profile, isHost, mutateRoomState, resetScores } = useRoom();
  const { sound } = useSound();

  const gameState = room?.gameState as ThayamGameState | null | undefined;
  const [showDrawer, setShowDrawer] = useState(false);

  const handleRoll = useCallback(
    async (actor?: Player) => {
      const p = actor ?? room?.players?.[profile.id];
      if (!p) return;
      sound.playCowrieToss();
      navigator.vibrate?.(22);

      await mutateRoomState<ThayamGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs) return null;
        const nextGs = applyThayamRoll(gs, p.id, p.name);
        if (!nextGs) return null;

        const nextPlayers: Record<string, Player> = { ...curr.players };
        if (nextGs.phase === 'finished' && nextGs.winnerId) {
          Object.entries(nextPlayers).forEach(([pid, pl]) => {
            const pos = nextGs.positions[pid] ?? 0;
            const pts = pos * 3 + (pid === nextGs.winnerId ? 50 : 0);
            nextPlayers[pid] = {
              ...pl,
              score: (pl.score || 0) + pts,
              roundScores: [...(pl.roundScores || []), pts],
            };
          });
          sound.playFanfare();
          confetti({ particleCount: 85, spread: 70, origin: { y: 0.6 } });
        }

        return {
          ...curr,
          players: nextPlayers,
          gameState: nextGs,
        };
      });
    },
    [mutateRoomState, profile.id, room?.players, sound]
  );

  // Bot rolls (executed by Host)
  useEffect(() => {
    if (!isHost || !room || !gameState || gameState.phase !== 'playing') return;
    const turnId = gameState.activePlayerIds[gameState.currentTurnIndex];
    const bot = room.players[turnId];
    if (!bot?.isBot) return;

    const t = setTimeout(() => handleRoll(bot), getBotRoutineDelayMs(gameState.currentTurnIndex));
    return () => clearTimeout(t);
  }, [gameState, handleRoll, isHost, room]);

  const handlePlayAgain = useCallback(async () => {
    if (!gameState) return;
    sound.playPaperRustle();
    await resetScores();
    await mutateRoomState<ThayamGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialThayamState(ordered, gameState.settings),
      };
    });
  }, [gameState, mutateRoomState, resetScores, sound]);

  const handleBackToLobby = useCallback(async () => {
    sound.playPop();
    await mutateRoomState<ThayamGameState>((curr) => ({
      ...curr,
      status: 'lobby',
      gameState: null,
    }));
  }, [mutateRoomState, sound]);

  if (!room || !gameState) return null;

  const activeId = gameState.activePlayerIds[gameState.currentTurnIndex];
  const isMyTurn = gameState.phase === 'playing' && activeId === profile.id;
  const trackLen = gameState.settings.trackLength;
  const contestants = gameState.activePlayerIds
    .map((id) => room.players[id])
    .filter(Boolean);

  return (
    <div className="space-y-2 sm:space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] px-2.5 py-1.5 shadow-[0_3px_0_rgba(30,36,51,0.08)] sm:px-4 sm:py-2">
        <div className="flex min-w-0 items-center gap-2">
          {isHost ? (
            <button
              type="button"
              onClick={handleBackToLobby}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] px-2 py-1 text-xs font-bold text-[#1E2433]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Lobby
            </button>
          ) : null}
          <div className="min-w-0">
            <p className="truncate font-display text-xs font-bold text-[#1E2433] sm:text-base">
              തായം സ്പ്രിന്റ് ({trackLen} കളം)
            </p>
            <p className="truncate text-[11px] font-semibold text-[#2E6F40]">
              {gameState.statusBanner}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="hidden items-center gap-1 text-xs font-bold text-[#1D4E89] sm:inline-flex">
            <Shield className="h-3.5 w-3.5" />
            {room.code}
          </span>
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

      {gameState.phase === 'finished' ? (
        <FinalPodium
          playersList={contestants}
          isHost={isHost}
          onPlayAgain={handlePlayAgain}
          onBackToLobby={handleBackToLobby}
        />
      ) : (
        <div className="grid min-w-0 gap-4 lg:grid-cols-[1.55fr_0.95fr]">
          <div className="min-w-0 space-y-2 sm:space-y-3.5">
            {/* Compact Player Sprint Strip */}
            <div className="grid grid-cols-4 gap-1 sm:gap-2">
              {gameState.activePlayerIds.map((pid, idx) => {
                const p = room.players[pid];
                if (!p) return null;
                const pos = gameState.positions[pid] ?? 0;
                const isTurn = pid === activeId;

                return (
                  <div
                    key={pid}
                    className={`flex min-w-0 items-center justify-between gap-1 rounded-xl border-2 px-1.5 py-1 text-xs sm:px-2.5 ${
                      isTurn
                        ? 'border-[#1E2433] bg-[#FFFDF8] shadow-[0_3px_0_#1E2433]'
                        : 'border-[#1E2433]/15 bg-[#FAF7F0]/80'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-1">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full sm:h-3 sm:w-3"
                        style={{ backgroundColor: TOKEN_COLORS[idx % TOKEN_COLORS.length] }}
                      />
                      <span className="truncate font-display text-[10px] font-bold text-[#1E2433] sm:text-[11px]">
                        {p.name}
                      </span>
                    </div>
                    <span className="font-hand shrink-0 text-xs font-bold text-[#2E6F40] sm:text-sm">
                      {pos}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Winding Track Grid */}
            <div
              data-testid="thayam-board"
              className="notebook-paper rounded-2xl border-2 border-[#1E2433] p-2 shadow-[0_6px_0_#1E2433] sm:rounded-3xl sm:p-4"
            >
              <div className="grid grid-cols-6 gap-1 sm:gap-1.5">
                {Array.from({ length: trackLen + 1 }, (_, step) => {
                  const isFinish = step === trackLen;
                  const ladder = !isFinish ? SHORTCUT_LADDERS[step] : undefined;
                  const trap = !isFinish ? MUD_TRAPS[step] : undefined;
                  const safe = SAFE_TEMPLES.has(step);
                  const herePlayers = gameState.activePlayerIds
                    .map((pid, idx) => ({ pid, idx, pos: gameState.positions[pid] ?? 0 }))
                    .filter((item) => item.pos === step);

                  return (
                    <div
                      key={step}
                      className={`relative flex h-10 flex-col items-center justify-between rounded-lg border p-0.5 text-center sm:aspect-square sm:h-auto sm:min-h-[44px] sm:rounded-xl sm:p-1 ${
                        isFinish
                          ? 'border-2 border-[#9B6B0D] bg-[#FDF5E2]'
                          : ladder
                            ? 'border-[#2E6F40]/45 bg-[#E8F3EB]'
                            : trap
                              ? 'border-[#D95D39]/45 bg-[#FCECE7]'
                              : safe
                                ? 'border-[#1D4E89]/35 bg-[#E7F0FA]'
                                : 'border-[#1E2433]/15 bg-[#FFFDF8]'
                      }`}
                    >
                      <span className="text-[8px] font-bold text-[#1E2433]/60 sm:text-[9px]">
                        {step === 0 ? 'START' : isFinish ? '🏁' : step}
                      </span>

                      <div className="flex flex-wrap justify-center gap-0.5">
                        {herePlayers.map((hp) => (
                          <span
                            key={hp.pid}
                            className="h-3 w-3 rounded-full border border-white shadow-xs sm:h-3.5 sm:w-3.5"
                            style={{ backgroundColor: TOKEN_COLORS[hp.idx % TOKEN_COLORS.length] }}
                            title={room.players[hp.pid]?.name}
                          />
                        ))}
                      </div>

                      <span className="text-[8px] leading-none sm:text-[9px]">
                        {ladder ? '🪜' : trap ? '🕳️' : safe && !isFinish ? '🛕' : ''}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 4-Stick Thayam Roll Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] p-2.5 shadow-[0_5px_0_#1E2433] sm:rounded-3xl sm:p-4">
              <div className="flex items-center gap-1.5">
                {gameState.sticks.map((up, idx) => (
                  <div
                    key={idx}
                    className={`flex h-9 w-3.5 items-center justify-center rounded-full border-2 border-[#1E2433] sm:h-12 sm:w-4 ${
                      up ? 'bg-[#E5A93B]' : 'bg-[#6D5D4B]'
                    }`}
                  />
                ))}
                {gameState.lastRoll !== null ? (
                  <span className="ml-1 font-display text-base font-bold text-[#D95D39] sm:ml-2 sm:text-lg">
                    {gameState.lastRoll}
                  </span>
                ) : null}
              </div>

              <button
                type="button"
                data-testid="thayam-roll-btn"
                disabled={!isMyTurn}
                onClick={() => handleRoll()}
                className="btn-tactile min-h-[46px] flex-1 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] px-4 font-display text-sm font-bold text-white disabled:opacity-45 sm:min-h-[54px] sm:flex-initial sm:px-6 sm:text-base"
              >
                {isMyTurn
                  ? 'തായം ഉരുട്ടാം 🎲'
                  : `${room.players[activeId]?.name}...`}
              </button>
            </div>

            <ReactionBar />
          </div>

          <aside className={`${showDrawer ? 'block' : 'hidden'} min-w-0 space-y-4 lg:block`}>
            <ScoreboardDrawer />
            <MiniChat compact />
          </aside>
        </div>
      )}
    </div>
  );
}
