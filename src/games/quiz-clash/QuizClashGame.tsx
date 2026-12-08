import { ArrowLeft, ArrowRight, CheckCircle2, MessageSquare, Shield, Timer, XCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { BoardThemeButton } from '../../components/room/BoardThemeButton';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { getBotThinkDelayMs } from '../../utils/botPacing';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { useBoardTheme } from '../../utils/boardThemes';
import { FinalPodium } from '../kallanum-policeum/components/FinalPodium';
import {
  computeQuizPoints,
  createInitialQuizState,
  QUESTION_DURATION_MS,
} from './engine';
import type { QuizClashGameState } from './types';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;
const OPTION_COLORS = [
  'bg-[#E7F0FA] border-[#1D4E89]/35 text-[#1D4E89]',
  'bg-[#FCECE7] border-[#D95D39]/35 text-[#D95D39]',
  'bg-[#E8F3EB] border-[#2E6F40]/35 text-[#2E6F40]',
  'bg-[#FDF5E2] border-[#E5A93B]/60 text-[#9B6B0D]',
];

export function QuizClashGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState, resetScores } = useRoom();
  const { sound } = useSound();
  const { themeId, theme, cycleTheme } = useBoardTheme();

  const gameState = room?.gameState as QuizClashGameState | null | undefined;
  const [secondsLeft, setSecondsLeft] = useState(12);
  const [progressPct, setProgressPct] = useState(100);
  const [streak, setStreak] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const submitAnswer = useCallback(
    async (optionIndex: number, actorId?: string) => {
      const id = actorId ?? profile.id;
      const now = Date.now();
      let wasCorrect = false;

      await mutateRoomState<QuizClashGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'question') return null;
        if (gs.answers?.[id]) return null;

        const q = gs.questions[gs.currentIndex];
        if (!q) return null;

        const correct = optionIndex === q.correctIndex;
        wasCorrect = correct;
        const pts = computeQuizPoints(correct, now, gs.questionEndsAt);

        const nextAnswers = {
          ...(gs.answers || {}),
          [id]: {
            optionIndex,
            answeredAt: now,
            points: pts,
            correct,
          },
        };

        const nextTotalPoints = {
          ...(gs.totalPoints || {}),
          [id]: (gs.totalPoints?.[id] || 0) + pts,
        };

        const playerIds = Object.keys(curr.players || {});
        const allAnswered =
          playerIds.length > 0 && playerIds.every((pid) => Boolean(nextAnswers[pid]));

        const nextPlayers: Record<string, Player> = { ...curr.players };
        if (allAnswered) {
          Object.entries(nextPlayers).forEach(([pid, p]) => {
            const earned = nextAnswers[pid]?.points ?? 0;
            nextPlayers[pid] = {
              ...p,
              score: (p.score || 0) + earned,
              roundScores: [...(p.roundScores || []), earned],
            };
          });
        }

        return {
          ...curr,
          players: nextPlayers,
          gameState: {
            ...gs,
            answers: nextAnswers,
            totalPoints: nextTotalPoints,
            phase: allAnswered ? 'reveal' : 'question',
          },
        };
      });

      if (id === profile.id) {
        if (wasCorrect) {
          sound.playPop();
          navigator.vibrate?.(25);
          setStreak((s) => s + 1);
        } else {
          sound.playFlipCard();
          navigator.vibrate?.(45);
          setStreak(0);
        }
      }
    },
    [mutateRoomState, profile.id, sound]
  );

  // Countdown bar + Host timeout reveal
  useEffect(() => {
    if (!gameState || gameState.phase !== 'question') return;

    const tick = () => {
      const remMs = Math.max(0, gameState.questionEndsAt - Date.now());
      setSecondsLeft(Math.ceil(remMs / 1000));
      setProgressPct((remMs / QUESTION_DURATION_MS) * 100);

      if (remMs <= 0 && isHost) {
        mutateRoomState<QuizClashGameState>((curr) => {
          const gs = curr.gameState;
          if (!gs || gs.phase !== 'question') return null;
          if (Date.now() < gs.questionEndsAt - 300) return null;

          const nextPlayers: Record<string, Player> = { ...curr.players };
          Object.entries(nextPlayers).forEach(([pid, p]) => {
            const earned = gs.answers?.[pid]?.points ?? 0;
            nextPlayers[pid] = {
              ...p,
              score: (p.score || 0) + earned,
              roundScores: [...(p.roundScores || []), earned],
            };
          });

          return {
            ...curr,
            players: nextPlayers,
            gameState: {
              ...gs,
              phase: 'reveal',
            },
          };
        });
      }
    };

    tick();
    const interval = setInterval(tick, 120);
    return () => clearInterval(interval);
  }, [gameState, isHost, mutateRoomState]);

  // Practice Bot answers with realistic staggered delays
  useEffect(() => {
    if (!isHost || !room || !gameState || gameState.phase !== 'question') return;
    const pendingBot = playersList.find(
      (p) => p.isBot && !gameState.answers?.[p.id]
    );
    if (!pendingBot) return;

    const q = gameState.questions[gameState.currentIndex];
    const botIdx = playersList.findIndex((p) => p.id === pendingBot.id);
    const delay = getBotThinkDelayMs(Math.max(0, botIdx));
    const t = setTimeout(() => {
      if (!q) return;
      const pickCorrect = Math.random() < 0.75;
      const choice = pickCorrect
        ? q.correctIndex
        : ((q.correctIndex + 1 + Math.floor(Math.random() * 3)) % 4);
      submitAnswer(choice, pendingBot.id);
    }, delay);

    return () => clearTimeout(t);
  }, [gameState, isHost, playersList, room, submitAnswer]);

  const handleNextQuestion = useCallback(async () => {
    sound.playPaperRustle();
    await mutateRoomState<QuizClashGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs || gs.phase !== 'reveal') return null;

      const nextIdx = gs.currentIndex + 1;
      if (nextIdx >= gs.questions.length) {
        return {
          ...curr,
          gameState: { ...gs, phase: 'podium' },
        };
      }

      const now = Date.now();
      return {
        ...curr,
        gameState: {
          ...gs,
          phase: 'question',
          currentIndex: nextIdx,
          questionStartedAt: now,
          questionEndsAt: now + QUESTION_DURATION_MS,
          answers: {},
        },
      };
    });
  }, [mutateRoomState, sound]);

  const handlePlayAgain = useCallback(async () => {
    if (!gameState) return;
    sound.playPaperRustle();
    setStreak(0);
    await resetScores();
    await mutateRoomState<QuizClashGameState>((curr) => ({
      ...curr,
      status: 'playing',
      gameState: createInitialQuizState(gameState.settings),
    }));
  }, [gameState, mutateRoomState, resetScores, sound]);

  const handleBackToLobby = useCallback(async () => {
    sound.playPop();
    await mutateRoomState<QuizClashGameState>((curr) => ({
      ...curr,
      status: 'lobby',
      gameState: null,
    }));
  }, [mutateRoomState, sound]);

  if (!room || !gameState) return null;

  const questions = gameState.questions || [];
  const q = questions[gameState.currentIndex];
  const answersMap = gameState.answers || {};
  const myAnswer = answersMap[profile.id];
  const myPts = (gameState.totalPoints || {})[profile.id] ?? 0;

  return (
    <div className="space-y-2 sm:space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] px-3 py-1.5 shadow-[0_3px_0_rgba(30,36,51,0.1)] sm:px-4 sm:py-2">
        <div className="flex min-w-0 items-center gap-2">
          {isHost ? (
            <button
              type="button"
              onClick={handleBackToLobby}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] px-2 py-1 text-xs font-bold text-[#1E2433]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Lobby
            </button>
          ) : null}
          <div className="min-w-0">
            <p className="truncate font-display text-xs font-bold text-[#1E2433] sm:text-sm">
              ക്വിസ് ക്ലാഷ് · {gameState.currentIndex + 1}/{questions.length} · {myPts} pts
              {streak >= 2 ? ` · 🔥${streak}` : ''}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {gameState.phase === 'question' ? (
            <span
              className={`inline-flex h-9 items-center gap-1 rounded-xl border-2 border-[#1E2433] px-2.5 font-display text-xs font-bold sm:text-sm ${
                secondsLeft <= 4
                  ? 'animate-pulse bg-[#D95D39] text-white'
                  : 'bg-[#E7F0FA] text-[#1D4E89]'
              }`}
            >
              <Timer className="h-3.5 w-3.5" />
              {secondsLeft}s
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4E89]">
              <Shield className="h-3.5 w-3.5" />
              {room.code}
            </span>
          )}
          <BoardThemeButton
            themeId={themeId}
            theme={theme}
            onCycle={() => {
              sound.playPop();
              cycleTheme();
            }}
          />
          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[#1E2433]/20 bg-[#FAF7F0] px-2 py-1 text-xs font-bold text-[#1E2433] lg:hidden"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            ചാറ്റ്
          </button>
        </div>
      </div>

      {gameState.phase === 'podium' ? (
        <FinalPodium
          playersList={playersList}
          isHost={isHost}
          onPlayAgain={handlePlayAgain}
          onBackToLobby={handleBackToLobby}
        />
      ) : (
        <div className="grid gap-3 lg:grid-cols-[1.55fr_0.95fr]">
          <div className="space-y-2 sm:space-y-3">
            {q ? (
              <div
                data-testid="quiz-card"
                className={`rounded-3xl border-2 bg-[#FFFDF8] p-3.5 shadow-[0_6px_0_#1E2433] sm:p-6 ${theme.boardBorder}`}
              >
                {gameState.phase === 'question' ? (
                  <div className="mb-2.5 h-2 w-full overflow-hidden rounded-full border border-[#1E2433]/15 bg-[#FAF7F0] sm:mb-3 sm:h-2.5">
                    <div
                      className="h-full bg-[#2E6F40] transition-all duration-100"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                ) : null}

                <span className="inline-block rounded-full bg-[#FDF5E2] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#9B6B0D] sm:text-[11px]">
                  {q.topic}
                </span>

                <h3 className="font-display mt-1.5 text-base font-bold leading-snug text-[#1E2433] sm:mt-2 sm:text-2xl">
                  {q.prompt}
                </h3>

                <div className="mt-3 grid gap-2 sm:mt-5 sm:grid-cols-2 sm:gap-3">
                  {q.options.map((opt, idx) => {
                    const isSelected = myAnswer?.optionIndex === idx;
                    const isCorrectOpt = q.correctIndex === idx;
                    const isReveal = gameState.phase === 'reveal';

                    let cardStyle = OPTION_COLORS[idx];
                    if (isReveal) {
                      if (isCorrectOpt) {
                        cardStyle = 'bg-[#E8F3EB] border-[#2E6F40] text-[#2E6F40] ring-2 ring-[#2E6F40]/35';
                      } else if (isSelected) {
                        cardStyle = 'bg-[#FCECE7] border-[#D95D39] text-[#D95D39]';
                      } else {
                        cardStyle = 'bg-[#FAF7F0] border-[#1E2433]/10 text-[#1E2433]/45';
                      }
                    } else if (isSelected) {
                      cardStyle = 'bg-[#1D4E89] border-[#1E2433] text-white ring-2 ring-[#1D4E89]/30';
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        data-testid={`quiz-opt-${idx}`}
                        disabled={gameState.phase !== 'question' || Boolean(myAnswer)}
                        onClick={() => submitAnswer(idx)}
                        className={`btn-tactile flex min-h-[48px] touch-manipulation items-center justify-between gap-2 rounded-2xl border-2 px-3 py-2 text-left transition sm:min-h-[58px] sm:px-4 sm:py-3 ${cardStyle}`}
                      >
                        <div className="flex items-center gap-2.5 sm:gap-3">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-current/25 bg-white/80 font-display text-xs font-bold text-[#1E2433] sm:h-8 sm:w-8 sm:text-sm">
                            {OPTION_LETTERS[idx]}
                          </span>
                          <span className="font-display text-xs font-bold sm:text-base">
                            {opt}
                          </span>
                        </div>

                        {isReveal && isCorrectOpt ? (
                          <CheckCircle2 className="h-5 w-5 shrink-0 text-[#2E6F40]" />
                        ) : isReveal && isSelected && !isCorrectOpt ? (
                          <XCircle className="h-5 w-5 shrink-0 text-[#D95D39]" />
                        ) : null}
                      </button>
                    );
                  })}
                </div>

                {gameState.phase === 'question' && myAnswer ? (
                  <p className="mt-3 text-center text-xs font-bold text-[#1D4E89]">
                    ഉത്തരം ലോക്ക് ചെയ്തു! ({Object.keys(answersMap).length}/{playersList.length})
                  </p>
                ) : null}

                {gameState.phase === 'reveal' ? (
                  <div className="mt-3 space-y-2 border-t border-dashed border-[#1E2433]/15 pt-3 sm:mt-5 sm:space-y-3 sm:pt-4">
                    <div className="rounded-xl bg-[#FAF7F0] p-2.5 text-xs font-medium text-[#1E2433]/85 sm:rounded-2xl sm:p-3.5">
                      <strong className="text-[#2E6F40]">അറിയാമോ?</strong> {q.fact}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-hand text-lg font-bold text-[#1D4E89] sm:text-xl">
                        {myAnswer?.correct
                          ? `ശരിയുത്തരം! +${myAnswer.points}${streak >= 2 ? ` 🔥 ${streak}x` : ''}`
                          : 'അടുത്ത ചോദ്യത്തിൽ നോക്കാം!'}
                      </span>

                      {isHost ? (
                        <button
                          type="button"
                          data-testid="quiz-next-btn"
                          onClick={handleNextQuestion}
                          className="btn-tactile inline-flex min-h-[44px] touch-manipulation items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] px-4 py-2 font-display text-xs font-bold text-white sm:min-h-[48px] sm:px-5 sm:text-sm"
                        >
                          {gameState.currentIndex + 1 >= questions.length
                            ? 'ഫലം കാണാം 🏆'
                            : 'അടുത്ത ചോദ്യം'}
                          <ArrowRight className="h-4 w-4" />
                        </button>
                      ) : (
                        <span className="text-xs font-bold text-[#1D4E89]">
                          ഹോസ്റ്റിനായി കാത്തിരിക്കുന്നു...
                        </span>
                      )}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}

            <ReactionBar />
          </div>

          <aside className={`${drawerOpen ? 'block' : 'hidden'} space-y-4 lg:block`}>
            <ScoreboardDrawer />
            <MiniChat compact />
          </aside>
        </div>
      )}
    </div>
  );
}
