import confetti from 'canvas-confetti';
import { Check, Clock, Heart, Skull } from 'lucide-react';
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
import { FinalPodium } from '../kallanum-policeum/components/FinalPodium';
import {
  advanceFromRpsReveal,
  createInitialRpsState,
  getAlivePlayerIds,
  randomRpsSign,
  resolveRpsRound,
  submitRpsChoice,
} from './engine';
import type { RpsGameState, RpsSign } from './types';

const SIGN_META: Record<
  RpsSign,
  { emoji: string; label: string; malayalam: string; accent: string; bg: string }
> = {
  rock: {
    emoji: '🪨',
    label: 'Stone',
    malayalam: 'കല്ല്',
    accent: '#1E3A5F',
    bg: '#EEF4FB',
  },
  paper: {
    emoji: '📄',
    label: 'Paper',
    malayalam: 'കടലാസ്',
    accent: '#2E6F40',
    bg: '#E8F3EB',
  },
  scissors: {
    emoji: '✂️',
    label: 'Scissors',
    malayalam: 'കത്രിക',
    accent: '#C84B31',
    bg: '#FCEAEA',
  },
};

export function RpsRoyaleGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();

  const gameState = room?.gameState as RpsGameState | null | undefined;
  const [secondsLeft, setSecondsLeft] = useState(8);

  const playerMap = useMemo(() => {
    const map: Record<string, Player> = {};
    playersList.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [playersList]);

  const phase = gameState?.phase ?? null;
  const phaseEndsAt = gameState?.phaseEndsAt ?? 0;
  const roundNumber = gameState?.roundNumber ?? 1;

  const syncScoresToRoom = useCallback(
    (currPlayers: Record<string, Player>, scores: Record<string, number>) => {
      const updated = { ...currPlayers };
      for (const [pid, sc] of Object.entries(scores)) {
        if (updated[pid]) {
          updated[pid] = { ...updated[pid], score: sc };
        }
      }
      return updated;
    },
    []
  );

  // Countdown + host phase progression
  useEffect(() => {
    if (!phase || phase === 'podium' || !phaseEndsAt) return;

    const tick = () => {
      const rem = Math.max(0, Math.ceil((phaseEndsAt - Date.now()) / 1000));
      setSecondsLeft(rem);

      if (rem === 0 && isHost) {
        if (phase === 'picking') {
          void mutateRoomState<RpsGameState>((curr) => {
            const gs = curr.gameState;
            if (!gs || gs.phase !== 'picking') return null;
            const names: Record<string, string> = {};
            Object.values(curr.players || {}).forEach((p) => {
              names[p.id] = p.name;
            });
            const resolved = resolveRpsRound(gs, names, Date.now());
            return {
              ...curr,
              players: syncScoresToRoom(curr.players, resolved.scores),
              gameState: resolved,
            };
          });
        } else if (phase === 'reveal') {
          void mutateRoomState<RpsGameState>((curr) => {
            const gs = curr.gameState;
            if (!gs || gs.phase !== 'reveal') return null;
            const nextGs = advanceFromRpsReveal(gs, Date.now());
            return {
              ...curr,
              players: syncScoresToRoom(curr.players, nextGs.scores),
              gameState: nextGs,
            };
          });
        }
      }
    };

    tick();
    const id = window.setInterval(tick, 300);
    return () => window.clearInterval(id);
  }, [phase, phaseEndsAt, isHost, mutateRoomState, syncScoresToRoom]);

  // Sound cues for reveal & podium
  useEffect(() => {
    if (phase === 'reveal' && gameState?.outcome) {
      if (gameState.outcome.isChaoticDraw) {
        sound.playPop();
      } else if (gameState.outcome.winners.includes(profile.id)) {
        sound.playCatchSuccess();
      } else if (gameState.outcome.losers.includes(profile.id)) {
        sound.playEliminate();
      } else {
        sound.playPaperRustle();
      }
    } else if (phase === 'podium') {
      sound.playFanfare();
      confetti({ particleCount: 75, spread: 70, origin: { y: 0.7 } });
    }
  }, [phase, roundNumber, gameState?.outcome, profile.id, sound]);

  const submitChoice = useCallback(
    async (sign: RpsSign, actorId?: string) => {
      const pid = actorId ?? profile.id;
      if (!actorId) sound.playChitClaim();

      await mutateRoomState<RpsGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs) return null;
        const names: Record<string, string> = {};
        Object.values(curr.players || {}).forEach((p) => {
          names[p.id] = p.name;
        });
        const nextGs = submitRpsChoice(gs, pid, sign, Date.now(), names);
        if (!nextGs) return null;
        return {
          ...curr,
          players: syncScoresToRoom(curr.players, nextGs.scores),
          gameState: nextGs,
        };
      });
    },
    [mutateRoomState, profile.id, sound, syncScoresToRoom]
  );

  // Bot automatic sign selection during picking phase
  const pendingBotId = useMemo(() => {
    if (!gameState || gameState.phase !== 'picking') return null;
    const alive = getAlivePlayerIds(gameState);
    for (const pid of alive) {
      if (playerMap[pid]?.isBot && gameState.choices[pid] === null) {
        return pid;
      }
    }
    return null;
  }, [gameState, playerMap]);

  useEffect(() => {
    if (!isHost || phase !== 'picking' || !pendingBotId || !gameState) return;
    const botIdx = Math.max(0, getAlivePlayerIds(gameState).indexOf(pendingBotId));
    const timer = window.setTimeout(() => {
      void submitChoice(randomRpsSign(), pendingBotId);
    }, getBotThinkDelayMs(botIdx));
    return () => window.clearTimeout(timer);
  }, [gameState, isHost, phase, pendingBotId, submitChoice]);

  const handlePlayAgain = async () => {
    if (!isHost) return;
    sound.playPaperRustle();
    await mutateRoomState<RpsGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs) return null;
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      return {
        ...curr,
        players: syncScoresToRoom(curr.players, {}),
        gameState: createInitialRpsState(ordered, gs.settings),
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

  const aliveIds = getAlivePlayerIds(gameState);
  const amAlive = aliveIds.includes(profile.id);
  const myChoice = gameState.choices[profile.id] ?? null;

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-64px)] w-full max-w-6xl flex-col gap-3 px-3 py-3 sm:px-4">
      {/* Header */}
      <div className="paper-card flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <span className="rounded-lg bg-[#FCEAEA] px-2.5 py-1 text-xs font-extrabold text-[#C84B31]">
            Round {gameState.roundNumber}
            {gameState.settings.format === 'points' ? ` / ${gameState.maxRounds}` : ''}
          </span>
          <span className="text-xs font-bold text-[#1E3A5F]">
            {gameState.settings.format === 'lives'
              ? `${aliveIds.length} Alive`
              : 'Points Mode'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold ${
              gameState.phase === 'picking' && secondsLeft <= 3
                ? 'bg-[#FCEAEA] text-[#C84B31] animate-pulse'
                : 'bg-[#EEF4FB] text-[#1E3A5F]'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            {gameState.phase === 'picking' ? `${secondsLeft}s to Pick` : `Next round in ${secondsLeft}s`}
          </div>
          {isHost && (
            <button
              type="button"
              onClick={handleBackToLobby}
              className="min-h-[38px] rounded-xl border border-[#E2DCD0] bg-white px-2.5 py-1 text-xs font-bold text-[#64748B] hover:text-[#1E3A5F]"
            >
              Lobby
            </button>
          )}
        </div>
      </div>

      {/* Main Arena */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="flex flex-col gap-3 lg:col-span-8">
          {/* Outcome Banner during Reveal */}
          {gameState.phase === 'reveal' && gameState.outcome && (
            <div
              className={`paper-card border-2 p-4 text-center ${
                gameState.outcome.isChaoticDraw
                  ? 'border-[#9B6B0D]/40 bg-[#FDF5E2]'
                  : 'border-[#2E6F40]/40 bg-[#E8F3EB]'
              }`}
            >
              <h2 className="font-display text-xl font-extrabold text-[#1E3A5F]">
                {gameState.outcome.headline}
              </h2>
              <p className="mt-1 text-xs font-semibold text-[#475569]">
                {gameState.outcome.subline}
              </p>
            </div>
          )}

          {/* Players Grid */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {gameState.playerOrder.map((pid) => {
              const pl = playerMap[pid];
              const av = getAvatarMeta(pl?.avatar || 'chaya');
              const livesCount = gameState.lives[pid] ?? 0;
              const isOut = gameState.settings.format === 'lives' && livesCount <= 0;
              const choice = gameState.choices[pid];
              const isWinner =
                gameState.phase === 'reveal' &&
                gameState.outcome?.winners.includes(pid);
              const isLoser =
                gameState.phase === 'reveal' &&
                gameState.outcome?.losers.includes(pid);

              return (
                <div
                  key={pid}
                  className={`flex flex-col items-center gap-2 rounded-2xl border p-3 text-center transition ${
                    isOut
                      ? 'border-dashed border-slate-300 bg-slate-100 opacity-55'
                      : isWinner
                        ? 'border-[#2E6F40] bg-[#E8F3EB] shadow-md'
                        : isLoser
                          ? 'border-[#C84B31] bg-[#FCEAEA] shadow-sm'
                          : 'border-[#E2DCD0] bg-white'
                  }`}
                >
                  <div className="flex w-full items-center justify-between text-[11px] font-bold">
                    {gameState.settings.format === 'lives' ? (
                      <div className="flex items-center gap-0.5 text-[#C84B31]">
                        {isOut ? (
                          <span className="inline-flex items-center gap-0.5 text-slate-500">
                            <Skull className="h-3.5 w-3.5" /> Out
                          </span>
                        ) : (
                          Array.from({ length: 3 }).map((_, idx) => (
                            <Heart
                              key={idx}
                              className={`h-3.5 w-3.5 ${
                                idx < livesCount
                                  ? 'fill-[#C84B31] text-[#C84B31]'
                                  : 'text-slate-300'
                              }`}
                            />
                          ))
                        )}
                      </div>
                    ) : (
                      <span className="text-[#9B6B0D]">
                        {gameState.scores[pid] ?? 0} pts
                      </span>
                    )}
                    <span className="text-[#64748B]">
                      {pid === profile.id ? 'You' : ''}
                    </span>
                  </div>

                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-2xl text-xl ${av.bgClass}`}
                  >
                    {av.emoji}
                  </div>

                  <div className="w-full truncate text-xs font-extrabold text-[#1E3A5F]">
                    {pl?.name ?? 'Player'}
                  </div>

                  {/* Choice Chip */}
                  {isOut ? (
                    <span className="rounded-full bg-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-500">
                      Eliminated
                    </span>
                  ) : gameState.phase === 'reveal' && choice ? (
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold"
                      style={{
                        backgroundColor: SIGN_META[choice].bg,
                        color: SIGN_META[choice].accent,
                      }}
                    >
                      {SIGN_META[choice].emoji} {SIGN_META[choice].label}
                    </span>
                  ) : choice ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F3EB] px-2.5 py-1 text-[11px] font-bold text-[#2E6F40]">
                      <Check className="h-3 w-3" /> Locked!
                    </span>
                  ) : (
                    <span className="rounded-full bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-semibold text-[#94A3B8]">
                      Picking...
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Sign Selector */}
          <div className="paper-card sticky bottom-2 z-20 p-3.5 sm:static sm:p-4">
            {!amAlive ? (
              <div className="py-2 text-center text-xs font-bold text-[#64748B]">
                You are knocked out — cheering from the sidelines!
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="text-center text-xs font-bold text-[#1E3A5F]">
                  {gameState.phase === 'picking'
                    ? myChoice
                      ? `Locked in: ${SIGN_META[myChoice].label} (${SIGN_META[myChoice].malayalam}) — you can switch before time runs out!`
                      : 'Choose your move before the timer hits zero!'
                    : 'Round Revealed — get ready for the next clash!'}
                </p>

                <div className="grid grid-cols-3 gap-2.5">
                  {(['rock', 'paper', 'scissors'] as RpsSign[]).map((sign) => {
                    const meta = SIGN_META[sign];
                    const selected = myChoice === sign;
                    return (
                      <button
                        key={sign}
                        type="button"
                        disabled={gameState.phase !== 'picking'}
                        onClick={() => void submitChoice(sign)}
                        className={`flex min-h-[84px] flex-col items-center justify-center gap-1 rounded-2xl border-2 px-2 py-3 transition active:scale-95 disabled:opacity-60 ${
                          selected
                            ? 'shadow-md ring-2 ring-offset-1'
                            : 'border-[#E2DCD0] bg-white hover:border-[#1E3A5F]/40'
                        }`}
                        style={
                          selected
                            ? {
                                backgroundColor: meta.bg,
                                borderColor: meta.accent,
                                color: meta.accent,
                              }
                            : undefined
                        }
                      >
                        <span className="text-3xl leading-none">{meta.emoji}</span>
                        <span className="text-xs font-extrabold text-[#1E3A5F] sm:text-sm">
                          {meta.label}
                        </span>
                        <span className="text-[11px] font-semibold text-[#64748B]">
                          {meta.malayalam}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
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
