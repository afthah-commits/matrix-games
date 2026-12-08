import confetti from 'canvas-confetti';
import { Award, Ban, Megaphone, MessageSquare, Sparkles, Ticket } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { BoardThemeButton } from '../../components/room/BoardThemeButton';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { getBotRoutineDelayMs } from '../../utils/botPacing';
import { useBoardTheme } from '../../utils/boardThemes';
import { FinalPodium } from '../kallanum-policeum/components/FinalPodium';
import {
  PRIZE_META,
  attemptTambolaClaim,
  createInitialTambolaState,
  drawNextTambolaNumber,
  isTambolaPrizeSatisfied,
  normalizeTambolaTicket,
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
  const { themeId, theme, cycleTheme } = useBoardTheme();

  const gameState = room?.gameState as TambolaGameState | null | undefined;
  const [showBoardHistory, setShowBoardHistory] = useState(false);
  const [showDrawer, setShowDrawer] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());

  const phase = gameState?.phase ?? null;
  const pace = gameState?.settings.pace ?? 'manual';
  const calledNumbers = gameState?.calledNumbers || [];
  const calledCount = calledNumbers.length;
  const currentNum = gameState?.currentNumber ?? null;

  const syncScoresToRoom = useCallback(
    (currPlayers: Record<string, Player>, scores: Record<string, number>) => {
      const updated = { ...currPlayers };
      for (const [pid, sc] of Object.entries(scores || {})) {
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
    if (currentNum != null) {
      sound.playPop();
    }
  }, [currentNum, sound]);

  useEffect(() => {
    if (phase === 'podium') {
      sound.playFanfare();
      navigator.vibrate?.([45, 25, 65]);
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
    if (!isHost || phase !== 'playing' || currentNum == null || botPlayers.length === 0) {
      return;
    }

    const timer = window.setTimeout(() => {
      void mutateRoomState<TambolaGameState>((curr) => {
        let gs = curr.gameState;
        if (!gs || gs.phase !== 'playing' || gs.currentNumber == null) return null;

        let changed = false;
        const called = gs.currentNumber;

        for (const bot of botPlayers) {
          const ticket = normalizeTambolaTicket(gs.tickets?.[bot.id]);
          if (!ticket) continue;
          const hasCalled = ticket.some((r) => r.includes(called));
          const alreadyDaubed = (gs.daubs?.[bot.id] || []).includes(called);
          if (hasCalled && !alreadyDaubed) {
            const afterDaub = toggleTicketDaub(gs, bot.id, called);
            if (afterDaub) {
              gs = afterDaub;
              changed = true;
            }
          }

          for (const pId of PRIZE_IDS) {
            if (gs.prizes?.[pId] != null) continue;
            if (
              isTambolaPrizeSatisfied(
                ticket,
                gs.daubs?.[bot.id] || [],
                gs.calledNumbers || [],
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
          players: syncScoresToRoom(curr.players, gs.scores || {}),
          gameState: gs,
        };
      });
    }, getBotRoutineDelayMs(0));

    return () => window.clearTimeout(timer);
  }, [isHost, phase, currentNum, botPlayers, mutateRoomState, syncScoresToRoom]);

  const handleToggleNumber = async (num: number) => {
    if (!gameState || gameState.phase !== 'playing') return;
    sound.playInkStroke();
    navigator.vibrate?.(14);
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
        players: syncScoresToRoom(curr.players, out.nextState.scores || {}),
        gameState: out.nextState,
      };
    });

    if (res?.gameState?.prizes?.[prizeId]?.playerId === profile.id) {
      sound.playGuessCorrect();
      navigator.vibrate?.(45);
      confetti({ particleCount: 45, spread: 55, origin: { y: 0.7 } });
    } else if (res) {
      sound.playBombSplat();
      navigator.vibrate?.([20, 40, 20]);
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
      <div className="mx-auto max-w-4xl px-2 py-3 sm:px-4">
        <FinalPodium
          playersList={playersList}
          isHost={isHost}
          onPlayAgain={handlePlayAgain}
          onBackToLobby={handleBackToLobby}
        />
      </div>
    );
  }

  const myTicket = normalizeTambolaTicket(gameState.tickets?.[profile.id]);
  const myDaubs = new Set(gameState.daubs?.[profile.id] || []);
  const calledSet = new Set(calledNumbers);
  const recentBalls = [...calledNumbers].slice(-6).reverse();
  const cooldownRem = Math.max(
    0,
    Math.ceil(((gameState.bogusCooldownUntil?.[profile.id] ?? 0) - nowTick) / 1000)
  );

  const ticketFrameClass =
    themeId === 'neon'
      ? 'border-cyan-400/50 bg-slate-950 text-cyan-100'
      : themeId === 'wood'
        ? 'border-amber-700/45 bg-[#FFF9ED]'
        : 'border-[#9B6B0D]/50 bg-[#FFFDF7]';

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 sm:gap-3">
      {/* Compact Header */}
      <div className="paper-card flex flex-wrap items-center justify-between gap-1.5 px-2.5 py-1.5 sm:px-4 sm:py-2">
        <div className="flex items-center gap-1.5">
          {isHost && (
            <button
              type="button"
              onClick={handleBackToLobby}
              className="min-h-[34px] rounded-xl border border-[#E2DCD0] bg-white px-2 py-1 text-xs font-bold text-[#64748B]"
            >
              Lobby
            </button>
          )}
          <span className="inline-flex items-center gap-1 rounded-lg bg-[#FDF5E2] px-2 py-1 text-[11px] font-extrabold text-[#9B6B0D] sm:text-xs">
            <Ticket className="h-3.5 w-3.5" />
            {calledNumbers.length}/90 വിളിച്ചു
          </span>
          <button
            type="button"
            onClick={() => setShowBoardHistory((v) => !v)}
            className="min-h-[34px] rounded-lg border border-[#E2DCD0] bg-white px-2 py-1 text-[11px] font-bold text-[#1E3A5F]"
          >
            {showBoardHistory ? 'മറയ്ക്കാം' : '1–90'}
          </button>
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
          {isHost && (
            <button
              type="button"
              data-testid="tambola-call-btn"
              onClick={() => void callNextBall()}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-[#2E6F40] px-2.5 py-1 text-xs font-extrabold text-white shadow hover:bg-[#255933]"
            >
              <Megaphone className="h-3.5 w-3.5" />
              വിളിക്കാം
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowDrawer((v) => !v)}
            className={`inline-flex min-h-[34px] items-center gap-1 rounded-xl border px-2 py-1 text-xs font-bold lg:hidden ${
              showDrawer
                ? 'border-[#1E2433] bg-[#1E2433] text-white'
                : 'border-[#E2DCD0] bg-white text-[#1E3A5F]'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            ചാറ്റ്
          </button>
        </div>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-2.5 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-2 sm:gap-3 lg:col-span-8">
          {/* Compact 1-Row Caller Stage */}
          <div
            data-testid="tambola-caller"
            className="paper-card flex items-center justify-between gap-2.5 p-2.5 sm:p-3.5"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <div
                data-testid="tambola-current-ball"
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-3 border-[#9B6B0D] bg-[#FDF5E2] font-display text-xl font-black text-[#1E3A5F] shadow-sm sm:h-14 sm:w-14 sm:text-2xl"
              >
                {currentNum ?? '—'}
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#9B6B0D]">
                  ഇപ്പോഴത്തെ നമ്പർ
                </p>
                <h2 className="truncate font-display text-xs font-extrabold text-[#1E3A5F] sm:text-base">
                  {gameState.lastCallout}
                </h2>
                {gameState.lastClaimBanner && (
                  <p className="truncate text-[11px] font-bold text-[#2E6F40]">
                    {gameState.lastClaimBanner}
                  </p>
                )}
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
              {recentBalls.slice(0, 5).map((num, idx) => (
                <span
                  key={`${num}-${idx}`}
                  className={`flex h-7 w-7 items-center justify-center rounded-full border text-[11px] font-extrabold ${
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
            <div className="paper-card p-2.5">
              <div className="grid grid-cols-10 gap-1">
                {Array.from({ length: 90 }, (_, i) => i + 1).map((n) => {
                  const called = calledSet.has(n);
                  return (
                    <div
                      key={n}
                      className={`flex aspect-square items-center justify-center rounded text-[10px] font-extrabold ${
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
            <div
              data-testid="tambola-ticket"
              className={`paper-card border-2 border-dashed p-2.5 transition-colors sm:p-3.5 ${ticketFrameClass}`}
            >
              <div className="mb-1.5 flex items-center justify-between text-[11px]">
                <span className="truncate font-hand text-base font-bold text-[#1E3A5F]">
                  🎟️ {profile.name.split(' ')[0]} ടിക്കറ്റ്
                </span>
                <span className="font-semibold text-[#64748B]">
                  വിളിച്ച നമ്പറിൽ തൊട്ട് വെട്ടൂ!
                </span>
              </div>

              <div className="grid grid-cols-9 gap-1 rounded-xl border-2 border-[#1E3A5F]/25 bg-[#F4EFE4] p-1 sm:gap-1.5 sm:p-1.5">
                {myTicket.map((row, rIdx) =>
                  row.map((num, cIdx) => {
                    if (num === null) {
                      return (
                        <div
                          key={`${rIdx}-${cIdx}`}
                          className="aspect-square rounded-md bg-[#EAE3D3]/60 sm:rounded-lg"
                        />
                      );
                    }
                    const isDaubed = myDaubs.has(num);
                    const isCalled = calledSet.has(num);
                    return (
                      <button
                        key={`${rIdx}-${cIdx}`}
                        type="button"
                        data-testid={`tambola-cell-${num}`}
                        data-called={isCalled ? 'true' : 'false'}
                        data-daubed={isDaubed ? 'true' : 'false'}
                        onClick={() => void handleToggleNumber(num)}
                        className={`relative flex aspect-square min-w-0 items-center justify-center rounded-md border font-display text-xs font-black transition active:scale-95 sm:rounded-lg sm:text-base ${
                          isDaubed
                            ? 'border-[#C84B31] bg-[#FCEAEA] text-[#C84B31] shadow-inner'
                            : isCalled
                              ? 'border-[#2E6F40] bg-[#E8F3EB] text-[#1E3A5F] ring-1 ring-[#2E6F40]/40'
                              : 'border-[#D9D1C0] bg-white text-[#1E3A5F] hover:border-[#1E3A5F]'
                        }`}
                      >
                        <span>{num}</span>
                        {isDaubed && (
                          <span className="pointer-events-none absolute inset-0.5 rounded-full border-2 border-[#C84B31]/80" />
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          ) : (
            <div className="paper-card p-3 text-center text-xs font-semibold text-[#64748B]">
              കാഴ്ചക്കാർ — പരമാവധി 8 പേർക്ക് ടിക്കറ്റുകൾ ലഭിക്കും.
            </div>
          )}

          {/* Compact Claim Prize Bar */}
          {myTicket && (
            <div className="paper-card space-y-2 p-2.5 sm:p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1 font-bold text-[#1E3A5F]">
                  <Award className="h-3.5 w-3.5 text-[#9B6B0D]" />
                  ക്ലെയിം ചെയ്യാം 🏆
                </span>
                {cooldownRem > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FCEAEA] px-2 py-0.5 text-[11px] font-extrabold text-[#C84B31]">
                    <Ban className="h-3 w-3" /> ബോഗസ്: {cooldownRem}s
                  </span>
                )}
              </div>

              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                {PRIZE_IDS.map((pid) => {
                  const meta = PRIZE_META[pid];
                  const winner = gameState.prizes?.[pid] ?? null;
                  const claimed = Boolean(winner);
                  return (
                    <button
                      key={pid}
                      type="button"
                      data-testid={`tambola-claim-${pid}`}
                      disabled={claimed || cooldownRem > 0}
                      onClick={() => void handleClaim(pid)}
                      className={`flex min-h-[42px] min-w-0 flex-col items-center justify-center rounded-xl border px-1.5 py-1 text-center transition ${
                        claimed
                          ? 'border-[#2E6F40]/30 bg-[#E8F3EB] text-[#2E6F40]'
                          : cooldownRem > 0
                            ? 'border-slate-200 bg-slate-100 text-slate-400'
                            : 'border-[#1E3A5F]/25 bg-white text-[#1E3A5F] shadow-sm hover:border-[#C84B31] hover:bg-[#FFF6F4] active:scale-95'
                      }`}
                    >
                      <span className="flex items-center gap-0.5 truncate text-[11px] font-extrabold">
                        {claimed && <Sparkles className="h-2.5 w-2.5 shrink-0" />}
                        {meta.label}
                      </span>
                      <span className="truncate text-[9px] font-bold opacity-75">
                        {claimed
                          ? `${winner?.playerName?.split(' ')[0] ?? 'Won'} ✓`
                          : `+${meta.points} pts · ${meta.short}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <ReactionBar />
        </div>

        <div
          className={`${showDrawer ? 'flex' : 'hidden'} min-w-0 flex-col gap-3 lg:col-span-4 lg:flex`}
        >
          <ScoreboardDrawer />
          <MiniChat compact />
        </div>
      </div>
    </div>
  );
}
