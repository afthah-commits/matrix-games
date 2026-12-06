import confetti from 'canvas-confetti';
import { ArrowLeft, Shield } from 'lucide-react';
import { useCallback, useEffect } from 'react';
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

  const handleRoll = useCallback(
    async (actor?: Player) => {
      const p = actor ?? room?.players?.[profile.id];
      if (!p) return;
      sound.playCowrieToss();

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
    <div className="space-y-4">
      <div className="sticky top-[65px] z-30 flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8]/95 px-3.5 py-2.5 shadow-[0_4px_0_rgba(30,36,51,0.1)] backdrop-blur-sm sm:px-4">
        <div className="flex items-center gap-2.5">
          {isHost ? (
            <button
              type="button"
              onClick={handleBackToLobby}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] px-2.5 py-1 text-xs font-bold text-[#1E2433]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Lobby
            </button>
          ) : null}
          <div>
            <p className="font-display text-sm font-bold text-[#1E2433] sm:text-base">
              Thayam Sprint ({trackLen} Steps)
            </p>
            <p className="text-[11px] font-semibold text-[#1E2433]/60">
              {gameState.statusBanner}
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4E89]">
          <Shield className="h-4 w-4" />
          {room.code}
        </span>
      </div>

      {gameState.phase === 'finished' ? (
        <FinalPodium
          playersList={contestants}
          isHost={isHost}
          onPlayAgain={handlePlayAgain}
          onBackToLobby={handleBackToLobby}
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1.55fr_0.95fr]">
          <div className="space-y-4">
            {/* Winding Track Grid */}
            <div className="notebook-paper rounded-3xl border-2 border-[#1E2433] p-3 shadow-[0_8px_0_#1E2433] sm:p-4">
              <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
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
                      className={`relative flex aspect-square min-h-[44px] flex-col items-center justify-between rounded-xl border p-1 text-center ${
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
                      <span className="text-[9px] font-bold text-[#1E2433]/60">
                        {step === 0 ? 'START' : isFinish ? '🏁' : step}
                      </span>

                      <div className="flex flex-wrap justify-center gap-0.5">
                        {herePlayers.map((hp) => (
                          <span
                            key={hp.pid}
                            className="h-3.5 w-3.5 rounded-full border border-white shadow-xs"
                            style={{ backgroundColor: TOKEN_COLORS[hp.idx % TOKEN_COLORS.length] }}
                            title={room.players[hp.pid]?.name}
                          />
                        ))}
                      </div>

                      <span className="text-[9px] leading-none">
                        {ladder ? '🪜' : trap ? '🕳️' : safe && !isFinish ? '🛕' : ''}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 4-Stick Thayam Roll Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-4 shadow-[0_6px_0_#1E2433]">
              <div className="flex items-center gap-2">
                {gameState.sticks.map((up, idx) => (
                  <div
                    key={idx}
                    className={`flex h-12 w-4 items-center justify-center rounded-full border-2 border-[#1E2433] ${
                      up ? 'bg-[#E5A93B]' : 'bg-[#6D5D4B]'
                    }`}
                  />
                ))}
                {gameState.lastRoll !== null ? (
                  <span className="ml-2 font-display text-lg font-bold text-[#D95D39]">
                    Rolled: {gameState.lastRoll}
                  </span>
                ) : null}
              </div>

              <button
                type="button"
                disabled={!isMyTurn}
                onClick={() => handleRoll()}
                className="btn-tactile min-h-[54px] flex-1 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] px-6 font-display text-base font-bold text-white disabled:opacity-45 sm:flex-initial"
              >
                {isMyTurn
                  ? '🎲 Roll Thayam Sticks!'
                  : `Waiting for ${room.players[activeId]?.name}...`}
              </button>
            </div>

            <ReactionBar />
          </div>

          <aside className="space-y-4">
            <ScoreboardDrawer />
            <MiniChat compact />
          </aside>
        </div>
      )}
    </div>
  );
}
