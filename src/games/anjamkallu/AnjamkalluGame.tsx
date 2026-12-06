import confetti from 'canvas-confetti';
import { ArrowLeft, Shield } from 'lucide-react';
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
  applyAnjamCatchSuccess,
  applyAnjamMiss,
  createInitialAnjamState,
  getRequiredPickCount,
  getTossDurationMs,
} from './engine';
import type { AnjamGameState } from './types';

export function AnjamkalluGame(_props: GameComponentProps) {
  const { room, profile, isHost, mutateRoomState, resetScores } = useRoom();
  const { sound } = useSound();

  const gameState = room?.gameState as AnjamGameState | null | undefined;
  const [airborne, setAirborne] = useState(false);
  const [airProgress, setAirProgress] = useState(0); // 0..1
  const [pickedPebbles, setPickedPebbles] = useState<number[]>([]);

  const handleSuccessCatch = useCallback(
    async (actor?: Player) => {
      const p = actor ?? room?.players?.[profile.id];
      if (!p) return;
      sound.playBoxClaim();
      setAirborne(false);
      setPickedPebbles([]);

      await mutateRoomState<AnjamGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs) return null;
        const nextGs = applyAnjamCatchSuccess(gs, p.id, p.name);
        if (!nextGs) return null;

        const nextPlayers: Record<string, Player> = { ...curr.players };
        if (nextPlayers[p.id]) {
          nextPlayers[p.id] = {
            ...nextPlayers[p.id],
            score: nextGs.progress[p.id]?.points ?? 0,
          };
        }
        if (nextGs.phase === 'finished') {
          Object.entries(nextPlayers).forEach(([pid, pl]) => {
            nextPlayers[pid] = {
              ...pl,
              roundScores: [...(pl.roundScores || []), nextGs.progress[pid]?.points ?? 0],
            };
          });
          sound.playFanfare();
          confetti({ particleCount: 85, spread: 70, origin: { y: 0.6 } });
        }

        return { ...curr, players: nextPlayers, gameState: nextGs };
      });
    },
    [mutateRoomState, profile.id, room?.players, sound]
  );

  const handleMiss = useCallback(
    async (actor?: Player) => {
      const p = actor ?? room?.players?.[profile.id];
      if (!p) return;
      sound.playCatchMiss();
      setAirborne(false);
      setPickedPebbles([]);

      await mutateRoomState<AnjamGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs) return null;
        const nextGs = applyAnjamMiss(gs, p.id, p.name);
        return nextGs ? { ...curr, gameState: nextGs } : null;
      });
    },
    [mutateRoomState, profile.id, room?.players, sound]
  );

  // Airborne parabolic stone arc timer
  useEffect(() => {
    if (!airborne || !gameState) return;
    const myProg = gameState.progress[profile.id] ?? { stage: 1, subStep: 0, points: 0 };
    const duration = getTossDurationMs(myProg.stage);
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const t = (now - start) / duration;
      if (t >= 1) {
        setAirProgress(0);
        handleMiss();
        return;
      }
      setAirProgress(t);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [airborne, gameState, handleMiss, profile.id]);

  // Bot turns (executed by Host)
  useEffect(() => {
    if (!isHost || !room || !gameState || gameState.phase !== 'playing') return;
    const turnId = gameState.activePlayerIds[gameState.currentTurnIndex];
    const bot = room.players[turnId];
    if (!bot?.isBot) return;

    const t = setTimeout(() => {
      if (Math.random() < 0.72) handleSuccessCatch(bot);
      else handleMiss(bot);
    }, getBotRoutineDelayMs(gameState.currentTurnIndex));

    return () => clearTimeout(t);
  }, [gameState, handleMiss, handleSuccessCatch, isHost, room]);

  const handlePlayAgain = useCallback(async () => {
    if (!gameState) return;
    sound.playPaperRustle();
    await resetScores();
    await mutateRoomState<AnjamGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialAnjamState(ordered, gameState.settings),
      };
    });
  }, [gameState, mutateRoomState, resetScores, sound]);

  const handleBackToLobby = useCallback(async () => {
    sound.playPop();
    await mutateRoomState<AnjamGameState>((curr) => ({
      ...curr,
      status: 'lobby',
      gameState: null,
    }));
  }, [mutateRoomState, sound]);

  if (!room || !gameState) return null;

  const activeId = gameState.activePlayerIds[gameState.currentTurnIndex];
  const isMyTurn = gameState.phase === 'playing' && activeId === profile.id;
  const activeProg = gameState.progress[activeId] ?? { stage: 1, subStep: 0, points: 0 };
  const requiredPicks = getRequiredPickCount(activeProg.stage, activeProg.subStep);
  const pickedEnough = pickedPebbles.length >= requiredPicks;
  const contestants = gameState.activePlayerIds
    .map((id) => room.players[id])
    .filter(Boolean);

  // Parabolic arc height 0..100%
  const arcHeightPct = airborne ? Math.sin(airProgress * Math.PI) * 100 : 0;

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
              Anjamkallu (Target: Stage {gameState.settings.maxStages})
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
            {/* Stage Progress Strip */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {gameState.activePlayerIds.map((pid) => {
                const p = room.players[pid];
                const pr = gameState.progress[pid] ?? { stage: 1, subStep: 0, points: 0 };
                if (!p) return null;
                return (
                  <div
                    key={pid}
                    className={`rounded-2xl border-2 px-3 py-2 ${
                      pid === activeId
                        ? 'border-[#1E2433] bg-[#FFFDF8] shadow-[0_4px_0_#1E2433]'
                        : 'border-[#1E2433]/15 bg-[#FAF7F0]/80'
                    }`}
                  >
                    <p className="truncate font-display text-xs font-bold text-[#1E2433]">
                      {p.name}
                    </p>
                    <p className="font-hand text-base font-bold text-[#D95D39]">
                      Stage {pr.stage}/{gameState.settings.maxStages} ({pr.points} pts)
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Laterite Courtyard Canvas */}
            <div className="relative overflow-hidden rounded-3xl border-2 border-[#1E2433] bg-gradient-to-b from-[#E7F0FA] via-[#FAF7F0] to-[#E6B89C] p-5 shadow-[0_8px_0_#1E2433]">
              <div className="flex items-center justify-between text-xs font-bold text-[#1E2433]/75">
                <span>Stage {activeProg.stage}</span>
                <span className="rounded-full bg-[#FFFDF8] px-3 py-1 text-[#D95D39]">
                  Pick {requiredPicks} pebble{requiredPicks > 1 ? 's' : ''} &amp; Catch!
                </span>
              </div>

              {/* Airborne Mother Stone Zone */}
              <div className="relative my-4 h-32 w-full">
                <div
                  className="absolute left-1/2 -translate-x-1/2 transition-none"
                  style={{ bottom: `${arcHeightPct * 0.78}%` }}
                >
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#1E2433] shadow-md ${
                      airborne ? 'bg-[#E5A93B] scale-110' : 'bg-[#C7B299]'
                    }`}
                  >
                    <span className="text-xl">🪨</span>
                  </div>
                </div>
              </div>

              {/* 4 Ground Pebbles */}
              <div className="grid grid-cols-4 gap-3 pt-2">
                {[0, 1, 2, 3].map((pIdx) => {
                  const picked = pickedPebbles.includes(pIdx);
                  const canTapPebble = isMyTurn && airborne && !picked && !pickedEnough;
                  return (
                    <button
                      key={pIdx}
                      type="button"
                      disabled={!canTapPebble}
                      onClick={() => {
                        sound.playPop();
                        setPickedPebbles((prev) => [...prev, pIdx]);
                      }}
                      className={`flex min-h-[60px] flex-col items-center justify-center rounded-2xl border-2 transition select-none touch-manipulation ${
                        picked
                          ? 'border-[#2E6F40] bg-[#E8F3EB] opacity-40 scale-90'
                          : canTapPebble
                            ? 'border-[#1E2433] bg-[#FFFDF8] shadow-[0_4px_0_#1E2433] active:scale-95'
                            : 'border-[#1E2433]/20 bg-[#FFFDF8]/75'
                      }`}
                    >
                      <span className="text-2xl">🪨</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Toss / Catch Action Button */}
            {isMyTurn ? (
              !airborne ? (
                <button
                  type="button"
                  onClick={() => {
                    sound.playFlipCard();
                    setPickedPebbles([]);
                    setAirborne(true);
                  }}
                  className="btn-tactile flex min-h-[60px] w-full items-center justify-center rounded-2xl border-2 border-[#1E2433] bg-[#D95D39] font-display text-lg font-bold text-white"
                >
                  🪨 TOSS MOTHER STONE!
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!pickedEnough}
                  onClick={() => handleSuccessCatch()}
                  className="btn-tactile flex min-h-[60px] w-full items-center justify-center rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] font-display text-lg font-bold text-white disabled:opacity-45"
                >
                  {pickedEnough
                    ? '✊ CATCH MOTHER STONE!'
                    : `Tap ${requiredPicks - pickedPebbles.length} more pebble(s)...`}
                </button>
              )
            ) : (
              <div className="rounded-2xl bg-[#E7F0FA] p-4 text-center text-xs font-bold text-[#1D4E89]">
                ⏳ Watching {room.players[activeId]?.name} toss pebbles...
              </div>
            )}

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
