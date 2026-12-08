import { ArrowLeft, ArrowRight, CheckCircle2, MessageSquare, Palette, Send, Shield, Timer } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { getBotThinkDelayMs } from '../../utils/botPacing';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { FinalPodium } from '../kallanum-policeum/components/FinalPodium';
import { DrawingCanvas } from './components/DrawingCanvas';
import {
  buildMaskedWordHint,
  createInitialVarayumState,
  isGuessCorrect,
} from './engine';
import type { DrawingStroke, VarayumGameState, WordPrompt } from './types';
import { getBotDoodleStrokes, sampleThreeWords } from './wordPacks';

export function VarayumGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState, resetScores } = useRoom();
  const { sound } = useSound();

  const gameState = room?.gameState as VarayumGameState | null | undefined;
  const [guessInput, setGuessInput] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [showDrawer, setShowDrawer] = useState(false);
  const botStrokeIndexRef = useRef<number>(0);

  const handlePickWord = useCallback(
    async (prompt: WordPrompt) => {
      sound.playPop();
      await mutateRoomState<VarayumGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'pick-word') return null;
        return {
          ...curr,
          gameState: {
            ...gs,
            phase: 'drawing',
            activePrompt: prompt,
            strokes: [],
            guessedPlayerIds: [],
            guesses: [],
            turnPoints: {},
            turnEndsAt: Date.now() + gs.settings.drawSeconds * 1000,
          },
        };
      });
    },
    [mutateRoomState, sound]
  );

  const handleAddStroke = useCallback(
    async (stroke: DrawingStroke) => {
      await mutateRoomState<VarayumGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'drawing') return null;
        return {
          ...curr,
          gameState: {
            ...gs,
            strokes: [...(gs.strokes || []), stroke],
          },
        };
      });
    },
    [mutateRoomState]
  );

  const handleClearCanvas = useCallback(async () => {
    sound.playPaperRustle();
    await mutateRoomState<VarayumGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs || gs.phase !== 'drawing') return null;
      return {
        ...curr,
        gameState: {
          ...gs,
          strokes: [],
        },
      };
    });
  }, [mutateRoomState, sound]);

  const submitGuess = useCallback(
    async (rawGuess: string, actor?: Player) => {
      const clean = rawGuess.trim();
      if (!clean) return;
      const player = actor ?? room?.players?.[profile.id];
      if (!player) return;

      const resultRoom = await mutateRoomState<VarayumGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'drawing' || !gs.activePrompt) return null;
        if (player.id === gs.drawerId) return null;
        if (gs.guessedPlayerIds?.includes(player.id)) return null;

        const correct = isGuessCorrect(clean, gs.activePrompt.word);
        const nextGuesses = [
          ...(gs.guesses || []),
          {
            id: `${Date.now()}-${Math.random()}`,
            playerId: player.id,
            playerName: player.name,
            text: correct ? '🎉 Guessed the word!' : clean,
            correct,
          },
        ].slice(-20);

        if (!correct) {
          return {
            ...curr,
            gameState: {
              ...gs,
              guesses: nextGuesses,
            },
          };
        }

        const rank = (gs.guessedPlayerIds || []).length;
        const guesserPts = Math.max(50, 120 - rank * 20);
        const drawerPts = 35;

        const nextGuessed = [...(gs.guessedPlayerIds || []), player.id];
        const nextTurnPoints = {
          ...(gs.turnPoints || {}),
          [player.id]: guesserPts,
          [gs.drawerId]: (gs.turnPoints?.[gs.drawerId] || 0) + drawerPts,
        };

        const nonDrawers = Object.keys(curr.players || {}).filter(
          (pid) => pid !== gs.drawerId
        );
        const everyoneGuessed =
          nonDrawers.length > 0 && nonDrawers.every((pid) => nextGuessed.includes(pid));

        const nextPlayers: Record<string, Player> = { ...curr.players };
        if (everyoneGuessed) {
          Object.entries(nextPlayers).forEach(([pid, p]) => {
            const earned = nextTurnPoints[pid] ?? 0;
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
            guessedPlayerIds: nextGuessed,
            guesses: nextGuesses,
            turnPoints: nextTurnPoints,
            phase: everyoneGuessed ? 'turn-result' : 'drawing',
          },
        };
      });

      if (resultRoom?.gameState?.guessedPlayerIds?.includes(player.id)) {
        sound.playGuessCorrect();
        navigator.vibrate?.(35);
      }
    },
    [mutateRoomState, profile.id, room?.players, sound]
  );

  // Timer & Host turn-end commit
  useEffect(() => {
    if (!gameState || gameState.phase !== 'drawing' || !gameState.turnEndsAt) return;

    const tick = () => {
      const rem = Math.max(0, Math.ceil((gameState.turnEndsAt! - Date.now()) / 1000));
      setSecondsLeft(rem);

      if (rem <= 0 && isHost) {
        if (Date.now() < (gameState.turnEndsAt || 0) - 300) return;
        mutateRoomState<VarayumGameState>((curr) => {
          const gs = curr.gameState;
          if (!gs || gs.phase !== 'drawing') return null;

          const nextPlayers: Record<string, Player> = { ...curr.players };
          Object.entries(nextPlayers).forEach(([pid, p]) => {
            const earned = gs.turnPoints?.[pid] ?? 0;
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
              phase: 'turn-result',
            },
          };
        });
      }
    };

    tick();
    const interval = setInterval(tick, 300);
    return () => clearInterval(interval);
  }, [gameState, isHost, mutateRoomState]);

  // Reset bot stroke index on turn change
  useEffect(() => {
    botStrokeIndexRef.current = 0;
  }, [gameState?.turnIndex]);

  // Bot automation (Bot picks word, draws doodle strokes, or guesses)
  useEffect(() => {
    if (!isHost || !room || !gameState) return;
    const drawer = room.players[gameState.drawerId];

    if (gameState.phase === 'pick-word' && drawer?.isBot) {
      const t = setTimeout(() => {
        const choice = gameState.wordChoices[0];
        if (choice) handlePickWord(choice);
      }, getBotThinkDelayMs(0));
      return () => clearTimeout(t);
    }

    if (gameState.phase === 'drawing' && gameState.activePrompt) {
      if (drawer?.isBot) {
        const template = getBotDoodleStrokes(gameState.activePrompt.word);
        if (botStrokeIndexRef.current < template.length) {
          const t = setTimeout(() => {
            const stroke = template[botStrokeIndexRef.current];
            botStrokeIndexRef.current += 1;
            if (stroke) handleAddStroke(stroke);
          }, getBotThinkDelayMs(botStrokeIndexRef.current));
          return () => clearTimeout(t);
        }
      } else {
        // Bots guess occasionally when a human draws
        const unguessedBots = playersList.filter(
          (p) =>
            p.isBot &&
            p.id !== gameState.drawerId &&
            !gameState.guessedPlayerIds?.includes(p.id)
        );
        if (unguessedBots.length > 0 && (gameState.strokes?.length || 0) >= 2) {
          const botIdx = playersList.findIndex((p) => p.id === unguessedBots[0].id);
          const t = setTimeout(() => {
            const bot = unguessedBots[0];
            const shouldSolve = Math.random() < 0.45 || secondsLeft < 18;
            if (shouldSolve && gameState.activePrompt) {
              submitGuess(gameState.activePrompt.word, bot);
            } else {
              const silly = ['Chaya?', 'Elephant?', 'Parotta?', 'Houseboat?'];
              submitGuess(silly[Math.floor(Math.random() * silly.length)], bot);
            }
          }, getBotThinkDelayMs(Math.max(0, botIdx)));
          return () => clearTimeout(t);
        }
      }
    }
  }, [
    gameState,
    handleAddStroke,
    handlePickWord,
    isHost,
    playersList,
    room,
    secondsLeft,
    submitGuess,
  ]);

  const handleNextTurn = useCallback(async () => {
    sound.playPaperRustle();
    await mutateRoomState<VarayumGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs || gs.phase !== 'turn-result') return null;

      const nextIdx = gs.turnIndex + 1;
      if (nextIdx >= gs.totalTurns) {
        return {
          ...curr,
          gameState: {
            ...gs,
            phase: 'podium',
          },
        };
      }

      const nextDrawer = gs.turnOrder[nextIdx % gs.turnOrder.length];
      return {
        ...curr,
        gameState: {
          ...gs,
          phase: 'pick-word',
          turnIndex: nextIdx,
          drawerId: nextDrawer,
          wordChoices: sampleThreeWords(gs.settings.wordPack),
          activePrompt: null,
          strokes: [],
          guessedPlayerIds: [],
          guesses: [],
          turnPoints: {},
          turnEndsAt: null,
        },
      };
    });
  }, [mutateRoomState, sound]);

  const handlePlayAgain = useCallback(async () => {
    if (!gameState) return;
    sound.playPaperRustle();
    await resetScores();
    await mutateRoomState<VarayumGameState>((curr) => ({
      ...curr,
      status: 'playing',
      gameState: createInitialVarayumState(playersList, gameState.settings),
    }));
  }, [gameState, mutateRoomState, playersList, resetScores, sound]);

  const handleBackToLobby = useCallback(async () => {
    sound.playPop();
    await mutateRoomState<VarayumGameState>((curr) => ({
      ...curr,
      status: 'lobby',
      gameState: null,
    }));
  }, [mutateRoomState, sound]);

  if (!room || !gameState) return null;

  const isDrawer = profile.id === gameState.drawerId;
  const drawer = room.players[gameState.drawerId];
  const alreadyGuessed = gameState.guessedPlayerIds?.includes(profile.id);

  const revealLevel: 0 | 1 | 2 =
    secondsLeft <= gameState.settings.drawSeconds * 0.25
      ? 2
      : secondsLeft <= gameState.settings.drawSeconds * 0.55
        ? 1
        : 0;

  const handleGuessSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!guessInput.trim()) return;
    const text = guessInput;
    setGuessInput('');
    await submitGuess(text);
  };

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
              വരയും ഊഹവും &bull; T{gameState.turnIndex + 1}/{gameState.totalTurns}
            </p>
            <p className="truncate text-[11px] font-semibold text-[#1E2433]/65">
              ചിത്രകാരൻ: {drawer?.name}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {gameState.phase === 'drawing' && gameState.activePrompt ? (
            <>
              <span className="rounded-xl border border-[#1E2433]/15 bg-[#FDF5E2] px-2 py-1 font-display text-xs font-bold tracking-wider text-[#1E2433] sm:px-3 sm:py-1.5 sm:text-sm">
                {isDrawer || alreadyGuessed
                  ? gameState.activePrompt.word
                  : buildMaskedWordHint(gameState.activePrompt.word, revealLevel)}
              </span>
              <span
                className={`inline-flex h-8 items-center gap-1 rounded-xl border-2 border-[#1E2433] px-2 font-display text-xs font-bold sm:h-10 sm:px-3 sm:text-sm ${
                  secondsLeft <= 10
                    ? 'animate-pulse bg-[#D95D39] text-white'
                    : 'bg-[#E7F0FA] text-[#1D4E89]'
                }`}
              >
                <Timer className="h-3.5 w-3.5" />
                {secondsLeft}s
              </span>
            </>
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

      {gameState.phase === 'podium' ? (
        <FinalPodium
          playersList={playersList}
          isHost={isHost}
          onPlayAgain={handlePlayAgain}
          onBackToLobby={handleBackToLobby}
        />
      ) : (
        <div className="grid min-w-0 gap-4 lg:grid-cols-[1.55fr_0.95fr]">
          <div className="min-w-0 space-y-2 sm:space-y-3.5">
            {gameState.phase === 'pick-word' ? (
              <div className="rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] p-4 text-center shadow-[0_5px_0_#1E2433] sm:rounded-3xl sm:p-6">
                <Palette className="mx-auto h-8 w-8 text-[#D95D39] sm:h-9 sm:w-9" />
                <h3 className="font-display mt-1.5 text-lg font-bold text-[#1E2433] sm:text-2xl">
                  {isDrawer ? 'വരയ്ക്കാൻ ഒരു വാക്ക് തിരഞ്ഞെടുക്കൂ!' : `${drawer?.name} വാക്ക് തിരഞ്ഞെടുക്കുന്നു...`}
                </h3>

                {isDrawer ? (
                  <div className="mt-4 grid gap-2.5 sm:mt-5 sm:grid-cols-3 sm:gap-3">
                    {(gameState.wordChoices ?? []).map((choice) => (
                      <button
                        key={choice.word}
                        type="button"
                        data-varayum-word="true"
                        onClick={() => handlePickWord(choice)}
                        className="btn-tactile min-h-[64px] rounded-2xl border-2 border-[#1E2433] bg-[#FDF5E2] p-2.5 text-left hover:bg-[#fae9c3] sm:min-h-[76px] sm:p-3"
                      >
                        <p className="font-display text-base font-bold text-[#1E2433]">
                          {choice.word}
                        </p>
                        <p className="font-ml mt-0.5 text-xs text-[#2E6F40]">{choice.hint}</p>
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}

            {gameState.phase === 'drawing' ? (
              <>
                {gameState.activePrompt ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#1E2433]/15 bg-[#FFFDF8] px-3 py-1 text-xs sm:rounded-2xl sm:px-4 sm:py-2">
                    <span className="font-ml font-bold text-[#2E6F40]">
                      സൂചന: {gameState.activePrompt.hint}
                    </span>
                    <span className="font-bold text-[#1D4E89]">
                      {(gameState.guessedPlayerIds ?? []).length} പേർ കണ്ടെത്തി!
                    </span>
                  </div>
                ) : null}

                <DrawingCanvas
                  strokes={gameState.strokes || []}
                  canDraw={isDrawer}
                  onAddStroke={handleAddStroke}
                  onClearCanvas={handleClearCanvas}
                />

                {/* Mobile-Safe Guess Input & Feed */}
                <div className="rounded-2xl border-2 border-[#1E2433]/15 bg-[#FFFDF8] p-2.5 sm:p-3.5">
                  {!isDrawer ? (
                    alreadyGuessed ? (
                      <div className="flex items-center justify-center gap-2 rounded-xl bg-[#E8F3EB] py-2 text-xs font-bold text-[#2E6F40] sm:py-3 sm:text-sm">
                        <CheckCircle2 className="h-4 w-4" />
                        ശരിയുത്തരം &ldquo;{gameState.activePrompt?.word}&rdquo;! (+
                        {gameState.turnPoints?.[profile.id] ?? 0} pts)
                      </div>
                    ) : (
                      <form onSubmit={handleGuessSubmit} className="flex gap-2">
                        <input
                          type="text"
                          value={guessInput}
                          onChange={(e) => setGuessInput(e.target.value)}
                          enterKeyHint="send"
                          placeholder="നിങ്ങളുടെ ഉത്തരം എഴുതൂ..."
                          className="min-h-[42px] flex-1 rounded-xl border-2 border-[#1E2433]/20 bg-white px-3 text-sm font-semibold text-[#1E2433] outline-none focus:border-[#2E6F40] sm:min-h-[48px]"
                        />
                        <button
                          type="submit"
                          className="btn-tactile inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border-2 border-[#1E2433] bg-[#2E6F40] px-3.5 font-display text-xs font-bold text-white sm:min-h-[48px] sm:px-4 sm:text-sm"
                        >
                          <Send className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                          ഊഹിക്കൂ
                        </button>
                      </form>
                    )
                  ) : (
                    <p className="text-center text-xs font-bold text-[#1D4E89]">
                      &ldquo;{gameState.activePrompt?.word}&rdquo; മുകളിൽ വരയ്ക്കൂ — അക്ഷരങ്ങൾ എഴുതരുത്!
                    </p>
                  )}

                  {(gameState.guesses ?? []).length > 0 ? (
                    <div className="mt-2.5 flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
                      {(gameState.guesses ?? []).slice(-8).map((g) => (
                        <span
                          key={g.id}
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                            g.correct
                              ? 'bg-[#E8F3EB] text-[#2E6F40]'
                              : 'bg-[#FAF7F0] text-[#1E2433]/80'
                          }`}
                        >
                          <strong>{g.playerName}:</strong> {g.text}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
              </>
            ) : null}

            {gameState.phase === 'turn-result' ? (
              <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-6 text-center shadow-[0_6px_0_#1E2433]">
                <span className="text-3xl">🎨</span>
                <p className="mt-2 text-xs font-bold uppercase tracking-wider text-[#1E2433]/60">
                  The Word Was
                </p>
                <h3 className="font-display mt-1 text-3xl font-bold text-[#2E6F40]">
                  {gameState.activePrompt?.word}
                </h3>
                <p className="font-ml text-sm font-semibold text-[#1E2433]/70">
                  {gameState.activePrompt?.hint}
                </p>

                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {playersList.map((p) => {
                    const pts = gameState.turnPoints?.[p.id] ?? 0;
                    return (
                      <span
                        key={p.id}
                        className="rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] px-3 py-1.5 text-xs font-bold"
                      >
                        {p.name}:{' '}
                        <span className={pts > 0 ? 'text-[#2E6F40]' : 'text-[#1E2433]/50'}>
                          +{pts}
                        </span>
                      </span>
                    );
                  })}
                </div>

                {isHost ? (
                  <button
                    type="button"
                    onClick={handleNextTurn}
                    className="btn-tactile mt-5 inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] px-6 py-3 font-display text-sm font-bold text-white"
                  >
                    {gameState.turnIndex + 1 >= gameState.totalTurns
                      ? 'Open Final Podium 🏆'
                      : 'Next Artist'}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : (
                  <p className="mt-4 text-xs font-bold text-[#1D4E89]">
                    Waiting for Host to advance...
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
      )}
    </div>
  );
}
