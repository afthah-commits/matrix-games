import confetti from 'canvas-confetti';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, MessageSquare, RotateCcw, Shield, Zap } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { RopeArena } from './components/RopeArena';
import { applyRopePull, createInitialVadamvaliState } from './engine';
import type { VadamvaliGameState } from './types';

export function VadamvaliGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState, resetScores } = useRoom();
  const { sound } = useSound();

  const gameState = room?.gameState as VadamvaliGameState | null | undefined;
  const [countdownNum, setCountdownNum] = useState(3);
  const [pulsePos, setPulsePos] = useState(50);
  const [pullFeedback, setPullFeedback] = useState<string | null>(null);
  const [showDrawer, setShowDrawer] = useState(false);
  const lastWinRoundRef = useRef<number>(0);

  // Rhythm Pulse oscillating meter (0..100)
  useEffect(() => {
    if (!gameState || gameState.phase !== 'pulling' || gameState.settings.mode !== 'rhythm') {
      return;
    }
    let raf = 0;
    const start = performance.now();
    const loop = (now: number) => {
      const elapsed = (now - start) / 1000;
      const val = 50 + 48 * Math.sin(elapsed * 4.5);
      setPulsePos(val);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [gameState]);

  // Countdown phase -> pulling phase
  useEffect(() => {
    if (!gameState || gameState.phase !== 'countdown' || !gameState.countdownEndsAt) return;
    const tick = () => {
      const rem = Math.max(0, Math.ceil((gameState.countdownEndsAt! - Date.now()) / 800));
      setCountdownNum(rem);
      if (Date.now() >= gameState.countdownEndsAt! && isHost) {
        mutateRoomState<VadamvaliGameState>((curr) => {
          const gs = curr.gameState;
          if (!gs || gs.phase !== 'countdown') return null;
          return {
            ...curr,
            gameState: {
              ...gs,
              phase: 'pulling',
              countdownEndsAt: null,
            },
          };
        });
      }
    };
    tick();
    const interval = setInterval(tick, 150);
    return () => clearInterval(interval);
  }, [gameState?.phase, gameState?.countdownEndsAt, isHost, mutateRoomState]);

  // Round win / Match win celebration & scoreboard commit
  useEffect(() => {
    if (!gameState) return;
    if (
      (gameState.phase === 'round-win' || gameState.phase === 'match-win') &&
      lastWinRoundRef.current !== gameState.roundNumber
    ) {
      lastWinRoundRef.current = gameState.roundNumber;
      sound.playFanfare();
      confetti({
        particleCount: 85,
        spread: 70,
        origin: { y: 0.6 },
        colors:
          gameState.lastRoundWinner === 'banana'
            ? ['#2E6F40', '#E5A93B']
            : ['#D95D39', '#E5A93B'],
      });
    }
  }, [gameState, sound]);

  const handlePull = useCallback(
    async (actorId?: string, multiplier = 1) => {
      await mutateRoomState<VadamvaliGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'pulling') return null;
        const id = actorId ?? profile.id;
        const nextGs = applyRopePull(gs, id, multiplier);
        const nextPlayers: Record<string, Player> = { ...curr.players };

        if (nextGs.phase === 'round-win' || nextGs.phase === 'match-win') {
          const winnerTeam = nextGs.lastRoundWinner;
          Object.entries(nextPlayers).forEach(([pid, p]) => {
            const won = nextGs.settings.teamAssignments[pid] === winnerTeam;
            const pts = won ? 50 : 10;
            nextPlayers[pid] = {
              ...p,
              score: (p.score || 0) + pts,
              roundScores: [...(p.roundScores || []), pts],
            };
          });
        }

        return {
          ...curr,
          players: nextPlayers,
          gameState: nextGs,
        };
      });
    },
    [mutateRoomState, profile.id]
  );

  const vPhase = gameState?.phase;
  const vMode = gameState?.settings.mode;
  const botIdsKey = playersList
    .filter((p) => p.isBot)
    .map((p) => p.id)
    .join(',');

  // Practice Bots tap at realistic human intervals during pulling phase (only on their assigned rival team)
  useEffect(() => {
    if (!isHost || vPhase !== 'pulling' || !botIdsKey) return;
    const botIds = botIdsKey.split(',').filter(Boolean);
    if (botIds.length === 0) return;

    const interval = setInterval(() => {
      const botId = botIds[Math.floor(Math.random() * botIds.length)];
      const mult = vMode === 'rhythm' ? 0.9 + Math.random() * 0.7 : 1;
      handlePull(botId, mult);
    }, 380);

    return () => clearInterval(interval);
  }, [botIdsKey, handlePull, isHost, vMode, vPhase]);

  const handleNextRound = useCallback(async () => {
    sound.playPaperRustle();
    await mutateRoomState<VadamvaliGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs || gs.phase !== 'round-win') return null;
      return {
        ...curr,
        gameState: {
          ...gs,
          phase: 'countdown',
          roundNumber: gs.roundNumber + 1,
          countdownEndsAt: Date.now() + 2400,
          ropeOffset: 0,
          lastRoundWinner: null,
          lastPullTeam: null,
        },
      };
    });
  }, [mutateRoomState, sound]);

  const handlePlayAgain = useCallback(async () => {
    if (!gameState) return;
    sound.playPaperRustle();
    await resetScores();
    await mutateRoomState<VadamvaliGameState>((curr) => ({
      ...curr,
      status: 'playing',
      gameState: createInitialVadamvaliState(playersList, gameState.settings),
    }));
  }, [gameState, mutateRoomState, playersList, resetScores, sound]);

  const handleBackToLobby = useCallback(async () => {
    sound.playPop();
    await mutateRoomState<VadamvaliGameState>((curr) => ({
      ...curr,
      status: 'lobby',
      gameState: null,
    }));
  }, [mutateRoomState, sound]);

  if (!room || !gameState) return null;

  const myTeam = gameState.settings.teamAssignments[profile.id] ?? 'banana';
  const inSweetSpot = pulsePos >= 36 && pulsePos <= 64;

  const onTapPull = () => {
    if (gameState.phase !== 'pulling') return;
    const isPower = gameState.settings.mode === 'rhythm' && inSweetSpot;
    const mult =
      gameState.settings.mode === 'rhythm' ? (isPower ? 2.2 : 0.7) : 1;

    sound.playRopePull(isPower);
    navigator.vibrate?.(isPower ? [30, 20, 30] : 22);
    if (gameState.settings.mode === 'rhythm') {
      setPullFeedback(isPower ? '🔥 MASS PULL! (2.2x)' : 'Light Pull (0.7x)');
      setTimeout(() => setPullFeedback(null), 500);
    }
    handlePull(profile.id, mult);
  };

  return (
    <div className="space-y-2.5 sm:space-y-4">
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
              വടംവലി &bull; R{gameState.roundNumber}/{gameState.settings.bestOf}
            </p>
            <p className="text-[11px] font-semibold text-[#1E2433]/65">
              നിങ്ങളുടെ ടീം:{' '}
              <span className={myTeam === 'banana' ? 'text-[#2E6F40]' : 'text-[#D95D39]'}>
                {myTeam === 'banana' ? '🌿 വാഴയില' : '🧱 ചെങ്കല്ല്'}
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4E89]">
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

      <div className="grid min-w-0 gap-4 lg:grid-cols-[1.55fr_0.95fr]">
        <div className="min-w-0 space-y-2.5 sm:space-y-4">
          <RopeArena
            ropeOffset={gameState.ropeOffset}
            lastPullTeam={gameState.lastPullTeam}
            bananaScore={gameState.bananaWins}
            lateriteScore={gameState.lateriteWins}
          />

          {gameState.phase === 'countdown' ? (
            <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FDF5E2] p-4 text-center shadow-[0_5px_0_#1E2433] sm:p-6">
              <p className="text-xs font-bold uppercase tracking-wider text-[#9B6B0D]">
                കയറിൽ പിടി മുറുക്കൂ! (Hands on Rope!)
              </p>
              <p className="font-display mt-1 text-3xl font-bold text-[#D95D39] sm:text-4xl">
                {countdownNum > 0 ? countdownNum : 'വലിക്കൂ!'}
              </p>
            </div>
          ) : null}

          {gameState.phase === 'pulling' ? (
            <div className="space-y-2 sm:space-y-3">
              {gameState.settings.mode === 'rhythm' ? (
                <div className="rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] p-2.5 sm:p-3">
                  <div className="mb-1 flex items-center justify-between text-xs font-bold">
                    <span className="inline-flex items-center gap-1 text-[#1D4E89]">
                      <Zap className="h-3.5 w-3.5 text-[#E5A93B]" />
                      Rhythm Sweet Spot
                    </span>
                    {pullFeedback ? (
                      <span className="text-[#D95D39]">{pullFeedback}</span>
                    ) : (
                      <span className="text-[#2E6F40]">ഗോൾഡ് സോണിൽ തൊടൂ!</span>
                    )}
                  </div>
                  <div className="relative h-4 w-full overflow-hidden rounded-full border border-[#1E2433]/20 bg-[#FAF7F0] sm:h-5">
                    <div className="absolute inset-y-0 left-[36%] right-[36%] bg-[#E5A93B]/65" />
                    <div
                      className="absolute inset-y-0 w-3 -translate-x-1/2 rounded-full bg-[#1E2433]"
                      style={{ left: `${pulsePos}%` }}
                    />
                  </div>
                </div>
              ) : null}

              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={onTapPull}
                className={`btn-tactile flex min-h-[68px] w-full flex-col items-center justify-center rounded-3xl border-2 border-[#1E2433] py-3 font-display text-white shadow-[0_5px_0_#1E2433] select-none touch-manipulation sm:min-h-[80px] sm:py-4 ${
                  myTeam === 'banana'
                    ? 'bg-[#2E6F40] hover:bg-[#255b34]'
                    : 'bg-[#D95D39] hover:bg-[#c34e2c]'
                }`}
              >
                <span className="text-2xl font-bold tracking-wide sm:text-3xl">
                  PULL! (വലിക്കൂ! 💪)
                </span>
                <span className="text-[11px] font-semibold opacity-90 sm:text-xs">
                  വേഗത്തിൽ തട്ടൂ — {myTeam === 'banana' ? 'ടീം വാഴയിലയ്ക്കായി!' : 'ടീം ചെങ്കല്ലിനായി!'}
                </span>
              </motion.button>
            </div>
          ) : null}

          {(gameState.phase === 'round-win' || gameState.phase === 'match-win') ? (
            <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-6 text-center shadow-[0_8px_0_#1E2433]">
              <span className="text-4xl">
                {gameState.lastRoundWinner === 'banana' ? '🌿' : '🧱'}
              </span>
              <h3 className="font-display mt-2 text-2xl font-bold text-[#1E2433]">
                {gameState.phase === 'match-win'
                  ? `${gameState.matchWinner === 'banana' ? 'Team Banana Leaf' : 'Team Laterite'} Wins the Trophy!`
                  : `${gameState.lastRoundWinner === 'banana' ? 'Team Banana Leaf' : 'Team Laterite'} Takes Round ${gameState.roundNumber}!`}
              </h3>
              <p className="font-hand mt-1 text-xl font-bold text-[#2E6F40]">
                Poli Pull! Score: {gameState.bananaWins} – {gameState.lateriteWins}
              </p>

              {isHost ? (
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  {gameState.phase === 'round-win' ? (
                    <button
                      type="button"
                      onClick={handleNextRound}
                      className="btn-tactile inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] px-6 py-3 font-display text-sm font-bold text-white"
                    >
                      Next Round
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        data-testid="instant-rematch-btn"
                        onClick={handlePlayAgain}
                        className="btn-tactile inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] px-6 py-3 font-display text-sm font-bold text-white"
                      >
                        <RotateCcw className="h-4 w-4" />
                        വീണ്ടും കളിക്കാം 🔁 (Play Again)
                      </button>
                      <button
                        type="button"
                        onClick={handleBackToLobby}
                        className="btn-tactile inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#FAF7F0] px-5 py-3 font-display text-sm font-bold text-[#1E2433]"
                      >
                        Back to Lobby
                      </button>
                    </>
                  )}
                </div>
              ) : (
                <p className="mt-4 text-xs font-bold text-[#1D4E89]">
                  Waiting for Host to continue...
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
