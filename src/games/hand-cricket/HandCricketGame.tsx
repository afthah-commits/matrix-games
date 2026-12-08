import confetti from 'canvas-confetti';
import { ArrowLeft, Crown, Eye, MessageSquare, RotateCcw, Shield, Timer, Users } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { getBotRoutineDelayMs } from '../../utils/botPacing';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { getAvatarMeta } from '../../utils/avatars';
import { ClashStage } from './components/ClashStage';
import { FingerThumbBar } from './components/FingerThumbBar';
import {
  advanceAfterClash,
  createEmptyInnings,
  createInitialHandCricketState,
  randomFinger,
  resolveBallOutcome,
  rotateQueueForNextMatch,
} from './engine';
import type { FingerValue, HandCricketGameState, OddEvenChoice } from './types';

export function HandCricketGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();

  const gameState = room?.gameState as HandCricketGameState | null | undefined;
  const [secondsLeft, setSecondsLeft] = useState<number>(10);
  const [showDrawer, setShowDrawer] = useState(false);
  const lastBallKeyRef = useRef<string>('');
  const lastWinnerRef = useRef<string | null>(null);

  // Sound + confetti on ball clash & match win
  useEffect(() => {
    if (!gameState) return;
    if (gameState.phase === 'clash-reveal' && gameState.lastBall) {
      const key = `${gameState.lastBall.innings}:${gameState.lastBall.ballNumber}`;
      if (lastBallKeyRef.current !== key) {
        lastBallKeyRef.current = key;
        const timer = setTimeout(() => {
          if (gameState.lastBall?.isOut) {
            sound.playWicketOut();
            navigator.vibrate?.([55, 35, 55]);
          } else {
            const runs = gameState.lastBall?.runsScored ?? 0;
            sound.playCricketHit(runs);
            if (runs === 4 || runs === 6) {
              navigator.vibrate?.(35);
              confetti({
                particleCount: runs === 6 ? 70 : 40,
                spread: 60,
                origin: { y: 0.65 },
                colors: ['#2E6F40', '#E5A93B', '#D95D39'],
              });
            }
          }
        }, 780);
        return () => clearTimeout(timer);
      }
    }

    if (
      gameState.phase === 'match-summary' &&
      gameState.winnerId &&
      lastWinnerRef.current !== `${gameState.winnerId}-${gameState.innings2?.balls}`
    ) {
      lastWinnerRef.current = `${gameState.winnerId}-${gameState.innings2?.balls}`;
      sound.playFanfare();
      confetti({
        particleCount: 90,
        spread: 75,
        origin: { y: 0.6 },
        colors: ['#2E6F40', '#E5A93B', '#1D4E89'],
      });
    }
  }, [gameState, sound]);

  const handleTossCall = useCallback(
    async (choice: OddEvenChoice) => {
      sound.playPop();
      await mutateRoomState<HandCricketGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'toss-call') return null;
        return {
          ...curr,
          gameState: {
            ...gs,
            tossCall: choice,
            phase: 'toss-fingers',
            tossPicks: {},
          },
        };
      });
    },
    [mutateRoomState, sound]
  );

  const handleTossFinger = useCallback(
    async (val: FingerValue, actorId?: string) => {
      sound.playPop();
      await mutateRoomState<HandCricketGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'toss-fingers') return null;
        const id = actorId ?? profile.id;
        const [p1, p2] = gs.rotationOrder;
        if (id !== p1 && id !== p2) return null;

        const nextPicks = { ...(gs.tossPicks || {}), [id]: val };
        if (nextPicks[p1] && nextPicks[p2]) {
          const sum = nextPicks[p1] + nextPicks[p2];
          const isEven = sum % 2 === 0;
          const callerWon =
            (gs.tossCall === 'even' && isEven) || (gs.tossCall === 'odd' && !isEven);
          const winnerId = callerWon ? gs.tossCallerId : gs.tossCallerId === p1 ? p2 : p1;
          return {
            ...curr,
            gameState: {
              ...gs,
              tossPicks: nextPicks,
              tossWinnerId: winnerId,
              phase: 'toss-decision',
            },
          };
        }

        return {
          ...curr,
          gameState: {
            ...gs,
            tossPicks: nextPicks,
          },
        };
      });
    },
    [mutateRoomState, profile.id, sound]
  );

  const handleTossDecision = useCallback(
    async (decision: 'bat' | 'bowl') => {
      sound.playPop();
      await mutateRoomState<HandCricketGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'toss-decision' || !gs.tossWinnerId) return null;
        const [p1, p2] = gs.rotationOrder;
        const other = gs.tossWinnerId === p1 ? p2 : p1;
        const batterId = decision === 'bat' ? gs.tossWinnerId : other;
        const bowlerId = decision === 'bat' ? other : gs.tossWinnerId;

        return {
          ...curr,
          gameState: {
            ...gs,
            phase: 'batting',
            inningsNumber: 1,
            batterId,
            bowlerId,
            innings1: createEmptyInnings(batterId, bowlerId),
            innings2: null,
            ballPicks: {},
            shotClockEndsAt: Date.now() + 10000,
          },
        };
      });
    },
    [mutateRoomState, sound]
  );

  const handleBallFinger = useCallback(
    async (val: FingerValue, actorId?: string) => {
      sound.playPop();
      await mutateRoomState<HandCricketGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'batting' || !gs.batterId || !gs.bowlerId) return null;
        const id = actorId ?? profile.id;
        if (id !== gs.batterId && id !== gs.bowlerId) return null;
        if (gs.ballPicks?.[id]) return null;

        const nextPicks = { ...(gs.ballPicks || {}), [id]: val };
        if (nextPicks[gs.batterId] && nextPicks[gs.bowlerId]) {
          return {
            ...curr,
            gameState: resolveBallOutcome(
              { ...gs, ballPicks: nextPicks },
              nextPicks[gs.batterId],
              nextPicks[gs.bowlerId]
            ),
          };
        }

        return {
          ...curr,
          gameState: {
            ...gs,
            ballPicks: nextPicks,
          },
        };
      });
    },
    [mutateRoomState, profile.id, sound]
  );

  const hcPhase = gameState?.phase;
  const hcInnings = gameState?.inningsNumber;
  const hcLastBallNum = gameState?.lastBall?.ballNumber;

  // Host advances clash-reveal -> next ball / innings-break / match-summary (and commits match points)
  useEffect(() => {
    if (!isHost || hcPhase !== 'clash-reveal') return;
    const timer = setTimeout(() => {
      mutateRoomState<HandCricketGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'clash-reveal') return null;
        const nextGs = advanceAfterClash(gs);

        const nextPlayers: Record<string, Player> = { ...curr.players };
        if (nextGs.phase === 'match-summary') {
          const i1Batter = nextGs.innings1?.batterId;
          const i2Batter = nextGs.innings2?.batterId;
          if (i1Batter && nextPlayers[i1Batter]) {
            const r1 = nextGs.innings1?.runs ?? 0;
            nextPlayers[i1Batter] = {
              ...nextPlayers[i1Batter],
              score: (nextPlayers[i1Batter].score || 0) + r1,
              roundScores: [...(nextPlayers[i1Batter].roundScores || []), r1],
            };
          }
          if (i2Batter && nextPlayers[i2Batter]) {
            const r2 = nextGs.innings2?.runs ?? 0;
            nextPlayers[i2Batter] = {
              ...nextPlayers[i2Batter],
              score: (nextPlayers[i2Batter].score || 0) + r2,
              roundScores: [...(nextPlayers[i2Batter].roundScores || []), r2],
            };
          }
        }

        return {
          ...curr,
          players: nextPlayers,
          gameState: nextGs,
        };
      });
    }, 2400);
    return () => clearTimeout(timer);
  }, [hcPhase, hcInnings, hcLastBallNum, isHost, mutateRoomState]);

  // Host transitions innings-break -> 2nd innings batting after 2.6s
  useEffect(() => {
    if (!isHost || hcPhase !== 'innings-break') return;
    const timer = setTimeout(() => {
      mutateRoomState<HandCricketGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'innings-break' || !gs.innings1) return null;
        const nextBatter = gs.innings1.bowlerId;
        const nextBowler = gs.innings1.batterId;

        return {
          ...curr,
          gameState: {
            ...gs,
            phase: 'batting',
            inningsNumber: 2,
            batterId: nextBatter,
            bowlerId: nextBowler,
            innings2: createEmptyInnings(nextBatter, nextBowler),
            ballPicks: {},
            shotClockEndsAt: Date.now() + 10000,
          },
        };
      });
    }, 2600);
    return () => clearTimeout(timer);
  }, [hcPhase, isHost, mutateRoomState]);

  // 10-second shot clock during batting & auto-pick on timeout
  const hcShotClock = gameState?.shotClockEndsAt ?? null;
  const hcBatterId = gameState?.batterId ?? null;
  const hcBowlerId = gameState?.bowlerId ?? null;
  useEffect(() => {
    if (hcPhase !== 'batting' || !hcShotClock) return;

    const tick = () => {
      const rem = Math.max(0, Math.ceil((hcShotClock - Date.now()) / 1000));
      setSecondsLeft(rem);

      if (rem <= 0 && isHost && hcBatterId && hcBowlerId) {
        if (Date.now() < hcShotClock - 300) return;
        mutateRoomState<HandCricketGameState>((curr) => {
          const gs = curr.gameState;
          if (!gs || gs.phase !== 'batting' || !gs.batterId || !gs.bowlerId) return null;
          const bPick = gs.ballPicks?.[gs.batterId] ?? randomFinger();
          const bwPick = gs.ballPicks?.[gs.bowlerId] ?? randomFinger();
          return {
            ...curr,
            gameState: resolveBallOutcome(
              { ...gs, ballPicks: { [gs.batterId]: bPick, [gs.bowlerId]: bwPick } },
              bPick,
              bwPick
            ),
          };
        });
      }
    };

    tick();
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [hcPhase, hcShotClock, hcBatterId, hcBowlerId, isHost, mutateRoomState]);

  // Practice Bot automation (executed by Host)
  useEffect(() => {
    if (!isHost || !room || !gameState) return;

    if (gameState.phase === 'toss-call' && room.players[gameState.tossCallerId]?.isBot) {
      const t = setTimeout(() => {
        handleTossCall(Math.random() < 0.5 ? 'odd' : 'even');
      }, getBotRoutineDelayMs(0));
      return () => clearTimeout(t);
    }

    if (gameState.phase === 'toss-fingers') {
      const [p1, p2] = gameState.rotationOrder;
      const pendingBot = [p1, p2].find(
        (id) => room.players[id]?.isBot && !gameState.tossPicks?.[id]
      );
      if (pendingBot) {
        const botIdx = [p1, p2].indexOf(pendingBot);
        const t = setTimeout(() => {
          handleTossFinger(randomFinger(), pendingBot);
        }, getBotRoutineDelayMs(Math.max(0, botIdx)));
        return () => clearTimeout(t);
      }
    }

    if (
      gameState.phase === 'toss-decision' &&
      gameState.tossWinnerId &&
      room.players[gameState.tossWinnerId]?.isBot
    ) {
      const t = setTimeout(() => {
        handleTossDecision(Math.random() < 0.6 ? 'bat' : 'bowl');
      }, getBotRoutineDelayMs(0));
      return () => clearTimeout(t);
    }

    if (gameState.phase === 'batting' && gameState.batterId && gameState.bowlerId) {
      const pendingBot = [gameState.batterId, gameState.bowlerId].find(
        (id) => room.players[id]?.isBot && !gameState.ballPicks?.[id]
      );
      if (pendingBot) {
        const botIdx = [gameState.batterId, gameState.bowlerId].indexOf(pendingBot);
        const t = setTimeout(() => {
          handleBallFinger(randomFinger(), pendingBot);
        }, getBotRoutineDelayMs(Math.max(0, botIdx)));
        return () => clearTimeout(t);
      }
    }
  }, [
    gameState,
    handleBallFinger,
    handleTossCall,
    handleTossDecision,
    handleTossFinger,
    isHost,
    room,
  ]);

  const handleNextMatch = useCallback(
    async (rotateSpectators: boolean) => {
      if (!gameState) return;
      sound.playPaperRustle();
      await mutateRoomState<HandCricketGameState>((curr) => {
        const orderedIds = Object.values(curr.players || {})
          .sort((a, b) => a.joinedAt - b.joinedAt)
          .map((p) => p.id);

        // Merge any newly joined players cleanly
        const currentOrder = gameState.rotationOrder.filter((id) => orderedIds.includes(id));
        orderedIds.forEach((id) => {
          if (!currentOrder.includes(id)) currentOrder.push(id);
        });

        const nextOrder = rotateSpectators
          ? rotateQueueForNextMatch(currentOrder, gameState.winnerId)
          : currentOrder;

        return {
          ...curr,
          gameState: createInitialHandCricketState(
            playersList,
            gameState.settings,
            nextOrder
          ),
        };
      });
    },
    [gameState, mutateRoomState, playersList, sound]
  );

  const handleBackToLobby = useCallback(async () => {
    sound.playPop();
    await mutateRoomState<HandCricketGameState>((curr) => ({
      ...curr,
      status: 'lobby',
      gameState: null,
    }));
  }, [mutateRoomState, sound]);

  if (!room || !gameState) return null;

  const [p1Id, p2Id, ...spectatorIds] = gameState.rotationOrder;
  const p1 = room.players[p1Id];
  const p2 = room.players[p2Id];
  const isDuelist = profile.id === p1Id || profile.id === p2Id;
  const isBatter = profile.id === gameState.batterId;
  const isBowler = profile.id === gameState.bowlerId;

  const activeInnings =
    gameState.inningsNumber === 1 ? gameState.innings1 : gameState.innings2;
  const batter = gameState.batterId ? room.players[gameState.batterId] : null;
  const bowler = gameState.bowlerId ? room.players[gameState.bowlerId] : null;

  const runsNeeded =
    gameState.inningsNumber === 2 && gameState.target !== null && activeInnings
      ? Math.max(0, gameState.target - activeInnings.runs)
      : null;
  const ballsRemaining =
    gameState.settings.maxBalls > 0 && activeInnings
      ? Math.max(0, gameState.settings.maxBalls - activeInnings.balls)
      : null;

  return (
    <div className="space-y-2.5 sm:space-y-4">
      {/* Compact Header */}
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
              ഹാൻഡ് ക്രിക്കറ്റ് &bull; {gameState.settings.wickets} വിക്കറ്റ്
            </p>
            <p className="truncate text-[11px] font-semibold text-[#1E2433]/65">
              {p1 ? getAvatarMeta(p1.avatar).emoji : '🏏'} {p1?.name} vs {p2 ? getAvatarMeta(p2.avatar).emoji : '⚾'} {p2?.name}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {gameState.phase === 'batting' ? (
            <span
              className={`inline-flex h-8 items-center gap-1 rounded-xl border-2 border-[#1E2433] px-2.5 font-display text-xs font-bold ${
                secondsLeft <= 4
                  ? 'animate-pulse bg-[#D95D39] text-white'
                  : 'bg-[#E7F0FA] text-[#1D4E89]'
              }`}
            >
              <Timer className="h-3.5 w-3.5" />
              {secondsLeft}s
            </span>
          ) : (
            <span className="hidden items-center gap-1 text-xs font-bold text-[#1D4E89] sm:inline-flex">
              <Shield className="h-3.5 w-3.5" />
              {room.code}
            </span>
          )}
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

      {spectatorIds.length > 0 ? (
        <div className="flex items-center gap-1.5 rounded-2xl border border-[#1D4E89]/25 bg-[#E7F0FA] px-3 py-1.5 text-[11px] font-semibold text-[#1D4E89]">
          <Eye className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">
            കാഴ്ചക്കാർ ({spectatorIds.length}):{' '}
            {spectatorIds
              .map((id) => room.players[id]?.name)
              .filter(Boolean)
              .join(', ')}
          </span>
        </div>
      ) : null}

      <div className="grid min-w-0 gap-4 lg:grid-cols-[1.55fr_0.95fr]">
        <div className="min-w-0 space-y-2.5 sm:space-y-4">
          {/* TOSS PHASES */}
          {gameState.phase === 'toss-call' ? (
            <div className="rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] p-4 text-center shadow-[0_5px_0_#1E2433] sm:rounded-3xl sm:p-6">
              <span className="text-3xl">🪙</span>
              <h3 className="font-display mt-1.5 text-xl font-bold text-[#1E2433] sm:text-2xl">
                ഒറ്റയോ ഇരട്ടയോ? (Odd or Even Toss!)
              </h3>
              <p className="mt-1 text-xs text-[#1E2433]/75 sm:text-sm">
                {profile.id === gameState.tossCallerId
                  ? 'നിങ്ങളുടെ കോൾ! Odd അല്ലെങ്കിൽ Even തിരഞ്ഞെടുക്കൂ.'
                  : `${room.players[gameState.tossCallerId]?.name || 'Player 1'} ടോസ് വിളിക്കുന്നു...`}
              </p>

              {profile.id === gameState.tossCallerId ? (
                <div className="mx-auto mt-4 grid max-w-xs grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleTossCall('odd')}
                    className="btn-tactile min-h-[48px] rounded-2xl border-2 border-[#1E2433] bg-[#D95D39] font-display text-base font-bold text-white"
                  >
                    ഒറ്റ (Odd)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTossCall('even')}
                    className="btn-tactile min-h-[48px] rounded-2xl border-2 border-[#1E2433] bg-[#1D4E89] font-display text-base font-bold text-white"
                  >
                    ഇരട്ട (Even)
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}

          {gameState.phase === 'toss-fingers' ? (
            <div className="space-y-2.5 sm:space-y-4">
              <div className="rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] p-4 text-center shadow-[0_5px_0_#1E2433] sm:rounded-3xl sm:p-5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#1D4E89]">
                  {room.players[gameState.tossCallerId]?.name} വിളിച്ചത്{' '}
                  <span className="text-[#D95D39]">{gameState.tossCall?.toUpperCase()}</span>
                </p>
                <h3 className="font-display mt-1 text-lg font-bold text-[#1E2433] sm:text-xl">
                  ടോസ് വിരൽ കാണിക്കൂ (1–6)!
                </h3>
              </div>

              {isDuelist ? (
                <FingerThumbBar
                  selectedFinger={gameState.tossPicks?.[profile.id] ?? null}
                  disabled={Boolean(gameState.tossPicks?.[profile.id])}
                  label="ടോസ് വിരൽ തിരഞ്ഞെടുക്കൂ"
                  onSelect={(val) => handleTossFinger(val)}
                />
              ) : (
                <div className="rounded-2xl border border-[#1D4E89]/25 bg-[#E7F0FA] p-4 text-center text-xs font-bold text-[#1D4E89]">
                  Spectating Toss: Waiting for {p1?.name} &amp; {p2?.name} to throw fingers...
                </div>
              )}
            </div>
          ) : null}

          {gameState.phase === 'toss-decision' ? (
            <div className="rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] p-4 text-center shadow-[0_5px_0_#1E2433] sm:rounded-3xl sm:p-6">
              <span className="text-3xl">🏆</span>
              <h3 className="font-display mt-1.5 text-xl font-bold text-[#1E2433] sm:text-2xl">
                {room.players[gameState.tossWinnerId || '']?.name} ടോസ് ജയിച്ചു!
              </h3>
              <p className="mt-1 text-xs font-semibold text-[#1E2433]/65">
                {p1?.name} ({gameState.tossPicks?.[p1Id]}) + {p2?.name} (
                {gameState.tossPicks?.[p2Id]}) ={' '}
                {(gameState.tossPicks?.[p1Id] || 0) + (gameState.tossPicks?.[p2Id] || 0)}
              </p>

              {profile.id === gameState.tossWinnerId ? (
                <div className="mx-auto mt-4 grid max-w-sm grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleTossDecision('bat')}
                    className="btn-tactile min-h-[48px] rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] font-display text-sm font-bold text-white sm:text-base"
                  >
                    🏏 ബാറ്റിംഗ് (Bat First)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTossDecision('bowl')}
                    className="btn-tactile min-h-[48px] rounded-2xl border-2 border-[#1E2433] bg-[#1D4E89] font-display text-sm font-bold text-white sm:text-base"
                  >
                    ⚾ ബൗളിംഗ് (Bowl First)
                  </button>
                </div>
              ) : (
                <p className="mt-4 text-xs font-bold text-[#1D4E89]">
                  ടോസ് ജേതാവ് Bat/Bowl തീരുമാനിക്കുന്നു...
                </p>
              )}
            </div>
          ) : null}

          {/* LIVE SCOREBOARD & BATTING / CLASH */}
          {(gameState.phase === 'batting' ||
            gameState.phase === 'clash-reveal' ||
            gameState.phase === 'innings-break') &&
          activeInnings ? (
            <div className="space-y-2.5 sm:space-y-4">
              {/* Broadcast-style Cricket Score Strip */}
              <div className="rounded-2xl border-2 border-[#1E2433] bg-[#1E2433] p-3 text-[#FFFDF8] shadow-[0_5px_0_rgba(30,36,51,0.28)] sm:rounded-3xl sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="rounded-full bg-[#2E6F40] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                      ഇന്നിംഗ്സ് {gameState.inningsNumber}/2
                    </span>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="font-display text-2xl font-bold text-[#E5A93B] sm:text-4xl">
                        {activeInnings.runs}/{activeInnings.wickets}
                      </span>
                      <span className="text-xs font-semibold text-white/75">
                        ({activeInnings.balls}
                        {gameState.settings.maxBalls > 0
                          ? `/${gameState.settings.maxBalls}`
                          : ''}{' '}
                        പന്ത്)
                      </span>
                    </div>
                  </div>

                  <div className="text-right text-[11px] sm:text-xs">
                    <p className="font-bold text-[#E8F3EB]">
                      🏏 ബാറ്റിംഗ്: {batter?.name}
                    </p>
                    <p className="font-bold text-[#E7F0FA]">
                      ⚾ ബൗളിംഗ്: {bowler?.name}
                    </p>
                  </div>
                </div>

                {gameState.inningsNumber === 2 && runsNeeded !== null ? (
                  <div className="mt-2 rounded-xl bg-white/10 px-2.5 py-1 text-center font-display text-xs font-bold text-[#E5A93B] sm:text-sm">
                    {runsNeeded === 0
                      ? 'ലക്ഷ്യം നേടി!'
                      : ballsRemaining !== null
                        ? `ടാർഗറ്റ് ${gameState.target}: ${ballsRemaining} പന്തിൽ ${runsNeeded} റൺസ് വേണം`
                        : `ടാർഗറ്റ് ${gameState.target}: ജയിക്കാൻ ${runsNeeded} റൺസ് കൂടി വേണം`}
                  </div>
                ) : null}

                {/* Recent Ball Chips */}
                {activeInnings.log.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {activeInnings.log.map((b, i) => (
                      <span
                        key={i}
                        className={`flex h-6 min-w-[24px] items-center justify-center rounded-md px-1 font-display text-[11px] font-bold ${
                          b.isOut
                            ? 'bg-[#D95D39] text-white'
                            : b.runsScored >= 4
                              ? 'bg-[#E5A93B] text-[#1E2433]'
                              : 'bg-white/15 text-white'
                        }`}
                      >
                        {b.isOut ? 'W' : b.runsScored}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>

              {gameState.phase === 'innings-break' ? (
                <div className="rounded-2xl border-2 border-[#1E2433] bg-[#FDF5E2] p-4 text-center shadow-[0_5px_0_#1E2433] sm:rounded-3xl sm:p-6">
                  <span className="text-3xl">🔄</span>
                  <h3 className="font-display mt-1.5 text-xl font-bold text-[#1E2433] sm:text-2xl">
                    ഇന്നിംഗ്സ് ഇടവേള! (Innings Break)
                  </h3>
                  <p className="mt-1 text-sm font-bold text-[#D95D39]">
                    {bowler?.name}-ന് ജയിക്കാൻ {gameState.target} റൺസ് വേണം!
                  </p>
                </div>
              ) : null}

              {gameState.phase === 'clash-reveal' && gameState.lastBall ? (
                <ClashStage
                  key={`${gameState.lastBall.innings}:${gameState.lastBall.ballNumber}`}
                  ball={gameState.lastBall}
                  batterName={batter?.name || 'Batter'}
                  bowlerName={bowler?.name || 'Bowler'}
                />
              ) : null}

              {gameState.phase === 'batting' ? (
                isBatter || isBowler ? (
                  <FingerThumbBar
                    selectedFinger={gameState.ballPicks?.[profile.id] ?? null}
                    disabled={Boolean(gameState.ballPicks?.[profile.id])}
                    label={
                      isBatter
                        ? '🏏 ബാറ്റിംഗ് — റൺസ് തിരഞ്ഞെടുക്കൂ (1–6)'
                        : '⚾ ബൗളിംഗ് — ഔട്ടാക്കാൻ നമ്പർ ഇടൂ!'
                    }
                    onSelect={(val) => handleBallFinger(val)}
                  />
                ) : (
                  <div className="rounded-2xl border border-[#1D4E89]/25 bg-[#E7F0FA] p-4 text-center text-xs font-bold text-[#1D4E89]">
                    🍿 ലൈവ് കളി: {batter?.name} vs {bowler?.name} — റിയാക്ഷൻ അയക്കൂ!
                  </div>
                )
              ) : null}
            </div>
          ) : null}

          {/* MATCH SUMMARY */}
          {gameState.phase === 'match-summary' ? (
            <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-6 text-center shadow-[0_8px_0_#1E2433]">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF5E2] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#9B6B0D]">
                <Crown className="h-3.5 w-3.5" />
                Match Summary
              </div>
              <h2 className="font-display mt-2 text-3xl font-bold text-[#1E2433]">
                {gameState.winnerId === 'tie'
                  ? "It's a Super Tie!"
                  : `${room.players[gameState.winnerId || '']?.name || 'Winner'} Wins the Match!`}
              </h2>

              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {gameState.innings1 ? (
                  <div className="rounded-2xl border border-[#1E2433]/15 bg-[#FAF7F0] p-4 text-left">
                    <p className="text-xs font-bold uppercase text-[#1E2433]/55">1st Innings</p>
                    <p className="font-display text-lg font-bold text-[#1E2433]">
                      {room.players[gameState.innings1.batterId]?.name}
                    </p>
                    <p className="font-hand text-2xl font-bold text-[#2E6F40]">
                      {gameState.innings1.runs}/{gameState.innings1.wickets} ({gameState.innings1.balls} balls)
                    </p>
                  </div>
                ) : null}

                {gameState.innings2 ? (
                  <div className="rounded-2xl border border-[#1E2433]/15 bg-[#FAF7F0] p-4 text-left">
                    <p className="text-xs font-bold uppercase text-[#1E2433]/55">2nd Innings</p>
                    <p className="font-display text-lg font-bold text-[#1E2433]">
                      {room.players[gameState.innings2.batterId]?.name}
                    </p>
                    <p className="font-hand text-2xl font-bold text-[#1D4E89]">
                      {gameState.innings2.runs}/{gameState.innings2.wickets} ({gameState.innings2.balls} balls)
                    </p>
                  </div>
                ) : null}
              </div>

              {isHost ? (
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  {playersList.length > 2 ? (
                    <button
                      type="button"
                      onClick={() => handleNextMatch(true)}
                      className="btn-tactile inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] px-5 py-3 font-display text-sm font-bold text-white"
                    >
                      <Users className="h-4 w-4" />
                      Next Match (Rotate Spectator)
                    </button>
                  ) : null}
                  <button
                    type="button"
                    data-testid="instant-rematch-btn"
                    onClick={() => handleNextMatch(false)}
                    className="btn-tactile inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#1D4E89] px-5 py-3 font-display text-sm font-bold text-white"
                  >
                    <RotateCcw className="h-4 w-4" />
                    വീണ്ടും കളിക്കാം 🔁 (Rematch)
                  </button>
                  <button
                    type="button"
                    onClick={handleBackToLobby}
                    className="btn-tactile inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#FAF7F0] px-5 py-3 font-display text-sm font-bold text-[#1E2433]"
                  >
                    Back to Lobby
                  </button>
                </div>
              ) : (
                <p className="mt-5 text-xs font-bold text-[#1D4E89]">
                  Host can start the next match or rotate spectators!
                </p>
              )}
            </div>
          ) : null}

          <ReactionBar />
        </div>

        <aside className={`${showDrawer ? 'block' : 'hidden'} min-w-0 space-y-4 lg:block`}>
          <ScoreboardDrawer />
          <MiniChat compact />
        </aside>
      </div>
    </div>
  );
}
