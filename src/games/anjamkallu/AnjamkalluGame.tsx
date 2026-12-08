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
  applyAnjamCatchSuccess,
  applyAnjamMiss,
  createInitialAnjamState,
  getRequiredPickCount,
  getTossDurationMs,
} from './engine';
import type { AnjamGameState } from './types';

const STAGE_LABELS_ML: Record<number, string> = {
  1: 'ഒന്നാം കല്ല്',
  2: 'രണ്ടാം കല്ല്',
  3: 'മൂന്നാം കല്ല്',
  4: 'നാലാം കല്ല്',
  5: 'അഞ്ചാം കല്ല് 🎯',
};

export function AnjamkalluGame(_props: GameComponentProps) {
  const { room, profile, isHost, mutateRoomState, resetScores } = useRoom();
  const { sound } = useSound();

  const gameState = room?.gameState as AnjamGameState | null | undefined;
  const [airborne, setAirborne] = useState(false);
  const [airProgress, setAirProgress] = useState(0); // 0..1
  const [pickedPebbles, setPickedPebbles] = useState<number[]>([]);
  const [showDrawer, setShowDrawer] = useState(false);

  const handleSuccessCatch = useCallback(
    async (actor?: Player) => {
      const p = actor ?? room?.players?.[profile.id];
      if (!p) return;
      sound.playBoxClaim();
      navigator.vibrate?.(30);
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
      navigator.vibrate?.([45, 25, 45]);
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
              അഞ്ചാംകല്ല് &bull; {STAGE_LABELS_ML[activeProg.stage] ?? `ഘട്ടം ${activeProg.stage}`}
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
            {/* Stage Progress Strip */}
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2">
              {gameState.activePlayerIds.map((pid) => {
                const p = room.players[pid];
                const pr = gameState.progress[pid] ?? { stage: 1, subStep: 0, points: 0 };
                if (!p) return null;
                return (
                  <div
                    key={pid}
                    className={`flex items-center justify-between gap-1 rounded-xl border-2 px-2.5 py-1.5 sm:block sm:rounded-2xl sm:px-3 sm:py-2 ${
                      pid === activeId
                        ? 'border-[#1E2433] bg-[#FFFDF8] shadow-[0_3px_0_#1E2433]'
                        : 'border-[#1E2433]/15 bg-[#FAF7F0]/80'
                    }`}
                  >
                    <p className="truncate font-display text-[11px] font-bold text-[#1E2433] sm:text-xs">
                      {p.name}
                    </p>
                    <p className="font-hand shrink-0 text-sm font-bold text-[#D95D39] sm:text-base">
                      ഘട്ടം {pr.stage}/{gameState.settings.maxStages} ({pr.points})
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Laterite Courtyard Canvas */}
            <div
              data-testid="anjam-arena"
              className="relative overflow-hidden rounded-2xl border-2 border-[#1E2433] bg-gradient-to-b from-[#E7F0FA] via-[#FAF7F0] to-[#E6B89C] p-3 shadow-[0_6px_0_#1E2433] sm:rounded-3xl sm:p-5"
            >
              <div className="flex items-center justify-between text-xs font-bold text-[#1E2433]/80">
                <span className="font-ml text-[#1D4E89]">
                  {STAGE_LABELS_ML[activeProg.stage] ?? `ഘട്ടം ${activeProg.stage}`}
                </span>
                <span className="rounded-full bg-[#FFFDF8] px-2.5 py-0.5 text-[#D95D39]">
                  {requiredPicks} കല്ല് എടുത്ത് പിടിക്കൂ!
                </span>
              </div>

              {/* Airborne Mother Stone Zone */}
              <div className="relative my-1.5 h-20 w-full sm:my-4 sm:h-32">
                <div
                  className="absolute left-1/2 -translate-x-1/2 transition-none"
                  style={{ bottom: `${arcHeightPct * 0.78}%` }}
                >
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#1E2433] shadow-md sm:h-12 sm:w-12 ${
                      airborne ? 'bg-[#E5A93B] scale-110' : 'bg-[#C7B299]'
                    }`}
                  >
                    <span className="text-xl">🪨</span>
                  </div>
                </div>
              </div>

              {/* 4 Ground Pebbles */}
              <div className="grid grid-cols-4 gap-2 pt-1 sm:gap-3 sm:pt-2">
                {[0, 1, 2, 3].map((pIdx) => {
                  const picked = pickedPebbles.includes(pIdx);
                  const canTapPebble = isMyTurn && airborne && !picked && !pickedEnough;
                  return (
                    <button
                      key={pIdx}
                      type="button"
                      data-testid={`anjam-pebble-${pIdx}`}
                      disabled={!canTapPebble}
                      onClick={() => {
                        sound.playPop();
                        navigator.vibrate?.(12);
                        setPickedPebbles((prev) => [...prev, pIdx]);
                      }}
                      className={`flex min-h-[52px] flex-col items-center justify-center rounded-2xl border-2 transition select-none touch-manipulation sm:min-h-[60px] ${
                        picked
                          ? 'border-[#2E6F40] bg-[#E8F3EB] opacity-40 scale-90'
                          : canTapPebble
                            ? 'border-[#1E2433] bg-[#FFFDF8] shadow-[0_4px_0_#1E2433] active:scale-95'
                            : 'border-[#1E2433]/20 bg-[#FFFDF8]/75'
                      }`}
                    >
                      <span className="text-xl sm:text-2xl">🪨</span>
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
                  data-testid="anjam-action-btn"
                  onClick={() => {
                    sound.playFlipCard();
                    navigator.vibrate?.(20);
                    setPickedPebbles([]);
                    setAirborne(true);
                  }}
                  className="btn-tactile flex min-h-[52px] w-full items-center justify-center rounded-2xl border-2 border-[#1E2433] bg-[#D95D39] font-display text-base font-bold text-white touch-manipulation sm:min-h-[60px] sm:text-lg"
                >
                  🪨 തള്ളുകല്ല് എറിയാം! (TOSS)
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="anjam-action-btn"
                  disabled={!pickedEnough}
                  onClick={() => handleSuccessCatch()}
                  className="btn-tactile flex min-h-[52px] w-full items-center justify-center rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] font-display text-base font-bold text-white touch-manipulation disabled:opacity-45 sm:min-h-[60px] sm:text-lg"
                >
                  {pickedEnough
                    ? '✊ അമ്മക്കല്ല് പിടിക്കാം! (CATCH)'
                    : `${requiredPicks - pickedPebbles.length} കല്ല് കൂടി തൊടൂ...`}
                </button>
              )
            ) : (
              <div className="rounded-2xl bg-[#E7F0FA] p-3 text-center text-xs font-bold text-[#1D4E89] sm:p-4">
                ⏳ {room.players[activeId]?.name} കല്ലെറിയുന്നു...
              </div>
            )}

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
