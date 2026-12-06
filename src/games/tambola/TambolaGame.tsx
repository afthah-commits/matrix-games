import confetti from 'canvas-confetti';
import { Award, Ban, Megaphone, Sparkles, Ticket } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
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
  PRIZE_META,
  attemptTambolaClaim,
  createInitialTambolaState,
  drawNextTambolaNumber,
  isTambolaPrizeSatisfied,
  toggleTicketDaub,
} from './engine';
import type { TambolaGameState, TambolaPrizeId } from './types';

const PRIZE_IDS: TambolaPrizeId[] = [
  'earlyFive',
  'topLine',
  'middleLine',
  'bottomLine',
  'fullHouse',
];

export function TambolaGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();

  const gameState = room?.gameState as TambolaGameState | null | undefined;
  const [showBoardHistory, setShowBoardHistory] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());

  const phase = gameState?.phase ?? null;
  const pace = gameState?.settings.pace ?? 'manual';
  const calledCount = gameState?.calledNumbers.length ?? 0;
  const currentNum = gameState?.currentNumber ?? null;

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

  // Cooldown tick
  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);

  // Sound when new ball called
  useEffect(() => {
    if (currentNum !== null) {
      sound.playPop();
    }
  }, [currentNum, sound]);

  useEffect(() => {
    if (phase === 'podium') {
      sound.playFanfare();
      confetti({ particleCount: 75, spread: 70, origin: { y: 0.7 } });
    }
  }, [phase, sound]);

  const callNextBall = useCallback(async () => {
    await mutateRoomState<TambolaGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs || gs.phase !== 'playing') return null;
      const nextGs = drawNextTambolaNumber(gs);
      if (!nextGs) return null;
      return { ...curr, gameState: nextGs };
    });
  }, [mutateRoomState]);

  // Auto-call timer for host in auto4s mode
  useEffect(() => {
    if (!isHost || phase !== 'playing' || pace !== 'auto4s') return;
    const delay = calledCount === 0 ? getBotRoutineDelayMs(0) : 4000;
    const timer = window.setTimeout(() => {
      void callNextBall();
    }, delay);
    return () => window.clearTimeout(timer);
  }, [isHost, phase, pace, calledCount, callNextBall]);

  // Practice bots automatically daub newly called numbers & claim earned prizes
  const botPlayers = useMemo(
    () => playersList.filter((p) => p.isBot),
    [playersList]
  );

  useEffect(() => {
    if (!isHost || phase !== 'playing' || currentNum === null || botPlayers.length === 0) {
      return;
    }

    const timer = window.setTimeout(() => {
      void mutateRoomState<TambolaGameState>((curr) => {
        let gs = curr.gameState;
        if (!gs || gs.phase !== 'playing' || gs.currentNumber === null) return null;

        let changed = false;
        const called = gs.currentNumber;

        for (const bot of botPlayers) {
          const ticket = gs.tickets[bot.id];
          if (!ticket) continue;
          const hasCalled = ticket.some((r) => r.includes(called));
          const alreadyDaubed = (gs.daubs[bot.id] || []).includes(called);
          if (hasCalled && !alreadyDaubed) {
            const afterDaub = toggleTicketDaub(gs, bot.id, called);
            if (afterDaub) {
              gs = afterDaub;
              changed = true;
            }
          }

          for (const pId of PRIZE_IDS) {
            if (gs.prizes[pId] !== null) continue;
            if (
              isTambolaPrizeSatisfied(
                ticket,
                gs.daubs[bot.id] || [],
                gs.calledNumbers,
                pId
              )
            ) {
              const claimRes = attemptTambolaClaim(gs, bot.id, bot.name, pId, Date.now());
              if (claimRes && claimRes.accepted) {
                gs = claimRes.nextState;
                changed = true;
                break;
              }
            }
          }
          if (gs.phase === 'podium') break;
        }

        if (!changed) return null;
        return {
          ...curr,
          players: syncScoresToRoom(curr.players, gs.scores),
          gameState: gs,
        };
      });
    }, getBotRoutineDelayMs(0));

    return () => window.clearTimeout(timer);
  }, [isHost, phase, currentNum, botPlayers, mutateRoomState, syncScoresToRoom]);

  const handleToggleNumber = async (num: number) => {
    if (!gameState || gameState.phase !== 'playing') return;
    sound.playInkStroke();
    await mutateRoomState<TambolaGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs) return null;
      const nextGs = toggleTicketDaub(gs, profile.id, num);
      if (!nextGs) return null;
      return { ...curr, gameState: nextGs };
    });
  };

  const handleClaim = async (prizeId: TambolaPrizeId) => {
    if (!gameState || gameState.phase !== 'playing') return;
    const res = await mutateRoomState<TambolaGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs) return null;
      const out = attemptTambolaClaim(gs, profile.id, profile.name, prizeId, Date.now());
      if (!out) return null;
      return {
        ...curr,
        players: syncScoresToRoom(curr.players, out.nextState.scores),
        gameState: out.nextState,
      };
    });

    if (res?.gameState?.prizes[prizeId]?.playerId === profile.id) {
      sound.playGuessCorrect();
    } else if (res) {
      sound.playBombSplat();
    }
  };

  const handlePlayAgain = async () => {
    if (!isHost) return;
    sound.playPaperRustle();
    await mutateRoomState<TambolaGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs) return null;
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      return {
        ...curr,
        players: syncScoresToRoom(curr.players, {}),
        gameState: createInitialTambolaState(ordered, gs.settings),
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

  const myTicket = gameState.tickets[profile.id];
  const myDaubs = new Set(gameState.daubs[profile.id] || []);
  const calledSet = new Set(gameState.calledNumbers);
  const recentBalls = [...gameState.calledNumbers].slice(-8).reverse();
  const cooldownRem = Math.max(
    0,
    Math.ceil(((gameState.bogusCooldownUntil[profile.id] ?? 0) - nowTick) / 1000)
  );

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-64px)] w-full max-w-6xl flex-col gap-3 px-3 py-3 sm:px-4">
      {/* Header */}
      <div className="paper-card flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-lg bg-[#FDF5E2] px-2.5 py-1 text-xs font-extrabold text-[#9B6B0D]">
            <Ticket className="h-3.5 w-3.5" />
            {gameState.calledNumbers.length} / 90 Called
          </span>
          <button
            type="button"
            onClick={() => setShowBoardHistory((v) => !v)}
            className="rounded-lg border border-[#E2DCD0] bg-white px-2.5 py-1 text-xs font-bold text-[#1E3A5F]"
          >
            {showBoardHistory ? 'Hide 1–90 Board' : '1–90 Board'}
          </button>
        </div>

        <div className="flex items-center gap-2">
          {isHost && (
            <>
              <button
                type="button"
                onClick={() => void callNextBall()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#2E6F40] px-3 py-1.5 text-xs font-extrabold text-white shadow hover:bg-[#255933]"
              >
                <Megaphone className="h-3.5 w-3.5" />
                Call Next
              </button>
              <button
                type="button"
                onClick={handleBackToLobby}
                className="min-h-[38px] rounded-xl border border-[#E2DCD0] bg-white px-2.5 py-1 text-xs font-bold text-[#64748B]"
              >
                Lobby
              </button>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="flex flex-col gap-3 lg:col-span-8">
          {/* Caller Stage */}
          <div className="paper-card flex flex-col items-center gap-3 p-4 sm:flex-row sm:justify-between">
            <div className="flex items-center gap-3.5">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-4 border-[#9B6B0D] bg-[#FDF5E2] font-display text-2xl font-black text-[#1E3A5F] shadow-md">
                {gameState.currentNumber ?? '—'}
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#9B6B0D]">
                  Latest Callout
                </p>
                <h2 className="font-display text-base font-extrabold text-[#1E3A5F] sm:text-lg">
                  {gameState.lastCallout}
                </h2>
                {gameState.lastClaimBanner && (
                  <p className="mt-0.5 text-xs font-bold text-[#2E6F40]">
                    {gameState.lastClaimBanner}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {recentBalls.map((num, idx) => (
                <span
                  key={`${num}-${idx}`}
                  className={`flex h-8 w-8 items-center justify-center rounded-full border text-xs font-extrabold ${
                    idx === 0
                      ? 'border-[#C84B31] bg-[#C84B31] text-white'
                      : 'border-[#E2DCD0] bg-[#FAF6EE] text-[#1E3A5F]'
                  }`}
                >
                  {num}
                </span>
              ))}
            </div>
          </div>

          {showBoardHistory && (
            <div className="paper-card p-3">
              <div className="grid grid-cols-10 gap-1">
                {Array.from({ length: 90 }, (_, i) => i + 1).map((n) => {
                  const called = calledSet.has(n);
                  return (
                    <div
                      key={n}
                      className={`flex aspect-square items-center justify-center rounded text-[11px] font-extrabold ${
                        called
                          ? 'bg-[#2E6F40] text-white'
                          : 'bg-[#FAF6EE] text-[#94A3B8]'
                      }`}
                    >
                      {n}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Raffle Ticket Card */}
          {myTicket ? (
            <div className="paper-card border-2 border-dashed border-[#9B6B0D]/50 bg-[#FFFDF7] p-3 sm:p-4">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-handwritten text-lg font-bold text-[#1E3A5F]">
                  🎟️ {profile.name}&apos;s Tambola Ticket
                </span>
                <span className="font-semibold text-[#64748B]">
                  Tap numbers to daub!
                </span>
              </div>

              <div className="grid grid-cols-9 gap-1 rounded-xl border-2 border-[#1E3A5F]/25 bg-[#F4EFE4] p-1.5 sm:gap-1.5 sm:p-2">
                {myTicket.map((row, rIdx) =>
                  row.map((num, cIdx) => {
                    if (num === null) {
                      return (
                        <div
                          key={`${rIdx}-${cIdx}`}
                          className="aspect-[4/5] rounded-lg bg-[#EAE3D3]/60 sm:aspect-square"
                        />
                      );
                    }
                    const isDaubed = myDaubs.has(num);
                    return (
                      <button
                        key={`${rIdx}-${cIdx}`}
                        type="button"
                        onClick={() => void handleToggleNumber(num)}
                        className={`relative flex aspect-[4/5] items-center justify-center rounded-lg border font-display text-sm font-black transition active:scale-95 sm:aspect-square sm:text-base ${
                          isDaubed
                            ? 'border-[#C84B31] bg-[#FCEAEA] text-[#C84B31] shadow-inner'
                            : 'border-[#D9D1C0] bg-white text-[#1E3A5F] hover:border-[#1E3A5F]'
                        }`}
                      >
                        <span>{num}</span>
                        {isDaubed && (
                          <span className="pointer-events-none absolute inset-1 rounded-full border-2 border-[#C84B31]/75" />
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          ) : (
            <div className="paper-card p-4 text-center text-xs font-semibold text-[#64748B]">
              Spectator View — up to 8 players hold raffle tickets.
            </div>
          )}

          {/* Claim Prize Bar */}
          {myTicket && (
            <div className="paper-card sticky bottom-2 z-20 space-y-2.5 p-3 sm:static sm:p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1 font-bold text-[#1E3A5F]">
                  <Award className="h-4 w-4 text-[#9B6B0D]" />
                  Claim Prizes
                </span>
                {cooldownRem > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FCEAEA] px-2.5 py-0.5 font-extrabold text-[#C84B31]">
                    <Ban className="h-3 w-3" /> Bogus Penalty: {cooldownRem}s
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {PRIZE_IDS.map((pid) => {
                  const meta = PRIZE_META[pid];
                  const winner = gameState.prizes[pid];
                  const claimed = winner !== null;
                  return (
                    <button
                      key={pid}
                      type="button"
                      disabled={claimed || cooldownRem > 0}
                      onClick={() => void handleClaim(pid)}
                      className={`flex min-h-[50px] flex-col items-center justify-center rounded-xl border px-2 py-2 text-center transition ${
                        claimed
                          ? 'border-[#2E6F40]/30 bg-[#E8F3EB] text-[#2E6F40]'
                          : cooldownRem > 0
                            ? 'border-slate-200 bg-slate-100 text-slate-400'
                            : 'border-[#1E3A5F]/25 bg-white text-[#1E3A5F] shadow-sm hover:border-[#C84B31] hover:bg-[#FFF6F4] active:scale-95'
                      }`}
                    >
                      <span className="flex items-center gap-1 text-xs font-extrabold">
                        {claimed && <Sparkles className="h-3 w-3" />}
                        {meta.label}
                      </span>
                      <span className="text-[10px] font-bold opacity-75">
                        {claimed
                          ? `${winner.playerName.split(' ')[0]} ✓`
                          : `+${meta.points} pts · ${meta.short}`}
                      </span>
                    </button>
                  );
                })}
              </div>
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
