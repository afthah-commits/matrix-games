import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Send,
  Shield,
  Timer,
  Vote,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { getBotRoutineDelayMs, getBotThinkDelayMs } from '../../utils/botPacing';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { getAvatarMeta } from '../../utils/avatars';
import { FinalPodium } from '../kallanum-policeum/components/FinalPodium';
import {
  createInitialKallanAaruState,
  getBotWordChoicesForImposter,
  resolveKallanAaruRound,
  tallyVotes,
} from './engine';
import type { KallanAaruGameState } from './types';

export function KallanAaruGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState, resetScores } = useRoom();
  const { sound } = useSound();

  const gameState = room?.gameState as KallanAaruGameState | null | undefined;
  const [chitHidden, setChitHidden] = useState(false);
  const [clueInput, setClueInput] = useState('');
  const [guessWordInput, setGuessWordInput] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(60);

  const handleMarkReady = useCallback(
    async (actorId?: string) => {
      const id = actorId ?? profile.id;
      await mutateRoomState<KallanAaruGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'chit-peek') return null;
        const readyIds = gs.readyPlayerIds ?? [];
        const turnOrder = gs.turnOrder ?? [];
        if (readyIds.includes(id)) return null;
        const nextReady = [...readyIds, id];
        const allReady = turnOrder.length > 0 && turnOrder.every((pid) => nextReady.includes(pid));
        return {
          ...curr,
          gameState: {
            ...gs,
            readyPlayerIds: nextReady,
            phase: allReady ? 'clues' : 'chit-peek',
            clueTurnIndex: 0,
          },
        };
      });
    },
    [mutateRoomState, profile.id]
  );

  const handleSubmitClue = useCallback(
    async (rawClue: string, actor?: Player) => {
      const clean = rawClue.trim().split(/\s+/).slice(0, 3).join(' ');
      if (!clean) return;
      const p = actor ?? room?.players?.[profile.id];
      if (!p) return;

      sound.playPop();
      await mutateRoomState<KallanAaruGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'clues') return null;
        const turnOrder = gs.turnOrder ?? [];
        const activeDrawer = turnOrder[gs.clueTurnIndex];
        if (activeDrawer !== p.id) return null;

        const nextClues = [
          ...(gs.clues || []),
          { playerId: p.id, playerName: p.name, text: clean },
        ];
        const nextIdx = gs.clueTurnIndex + 1;
        const doneClues = nextIdx >= turnOrder.length;

        return {
          ...curr,
          gameState: {
            ...gs,
            clues: nextClues,
            clueTurnIndex: doneClues ? gs.clueTurnIndex : nextIdx,
            phase: doneClues ? 'voting' : 'clues',
            votingEndsAt: doneClues
              ? Date.now() + gs.settings.discussionSeconds * 1000
              : null,
          },
        };
      });
    },
    [mutateRoomState, profile.id, room?.players, sound]
  );

  const finishVoting = useCallback(
    async (gs: KallanAaruGameState, players: Record<string, Player>) => {
      const votedOutId = tallyVotes(gs.votes || {});
      if (votedOutId && gs.imposterIds.includes(votedOutId)) {
        return {
          players,
          gameState: {
            ...gs,
            phase: 'imposter-guess' as const,
            caughtImposterId: votedOutId,
          },
        };
      }

      const outcome = resolveKallanAaruRound(gs, players, votedOutId, null);
      const nextPlayers: Record<string, Player> = {};
      Object.entries(players).forEach(([pid, p]) => {
        const pts = outcome.awardedPoints[pid] ?? 0;
        nextPlayers[pid] = {
          ...p,
          score: (p.score || 0) + pts,
          roundScores: [...(p.roundScores || []), pts],
        };
      });

      return {
        players: nextPlayers,
        gameState: {
          ...gs,
          phase: 'round-result' as const,
          lastOutcome: outcome,
        },
      };
    },
    []
  );

  const handleCastVote = useCallback(
    async (targetId: string, voterId?: string) => {
      const id = voterId ?? profile.id;
      sound.playPop();
      await mutateRoomState<KallanAaruGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'voting') return null;
        if (targetId === id) return null;

        const nextVotes = { ...(gs.votes || {}), [id]: targetId };
        const allVoted = gs.turnOrder.every((pid) => Boolean(nextVotes[pid]));

        if (allVoted) {
          const votedOutId = tallyVotes(nextVotes);
          if (votedOutId && gs.imposterIds.includes(votedOutId)) {
            return {
              ...curr,
              gameState: {
                ...gs,
                votes: nextVotes,
                phase: 'imposter-guess',
                caughtImposterId: votedOutId,
              },
            };
          }
          const outcome = resolveKallanAaruRound(
            { ...gs, votes: nextVotes },
            curr.players,
            votedOutId,
            null
          );
          const nextPlayers: Record<string, Player> = {};
          Object.entries(curr.players).forEach(([pid, p]) => {
            const pts = outcome.awardedPoints[pid] ?? 0;
            nextPlayers[pid] = {
              ...p,
              score: (p.score || 0) + pts,
              roundScores: [...(p.roundScores || []), pts],
            };
          });
          return {
            ...curr,
            players: nextPlayers,
            gameState: {
              ...gs,
              votes: nextVotes,
              phase: 'round-result',
              lastOutcome: outcome,
            },
          };
        }

        return {
          ...curr,
          gameState: {
            ...gs,
            votes: nextVotes,
          },
        };
      });
    },
    [mutateRoomState, profile.id, sound]
  );

  const handleImposterGuess = useCallback(
    async (guessedWord: string) => {
      await mutateRoomState<KallanAaruGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'imposter-guess') return null;

        const outcome = resolveKallanAaruRound(
          gs,
          curr.players,
          gs.caughtImposterId,
          guessedWord
        );

        const nextPlayers: Record<string, Player> = {};
        Object.entries(curr.players).forEach(([pid, p]) => {
          const pts = outcome.awardedPoints[pid] ?? 0;
          nextPlayers[pid] = {
            ...p,
            score: (p.score || 0) + pts,
            roundScores: [...(p.roundScores || []), pts],
          };
        });

        return {
          ...curr,
          players: nextPlayers,
          gameState: {
            ...gs,
            phase: 'round-result',
            lastOutcome: outcome,
          },
        };
      });
    },
    [mutateRoomState]
  );

  // Voting timer countdown & Host timeout
  useEffect(() => {
    if (!gameState || gameState.phase !== 'voting' || !gameState.votingEndsAt) return;
    const tick = () => {
      const rem = Math.max(0, Math.ceil((gameState.votingEndsAt! - Date.now()) / 1000));
      setSecondsLeft(rem);

      if (rem <= 0 && isHost) {
        if (Date.now() < (gameState.votingEndsAt || 0) - 300) return;
        mutateRoomState<KallanAaruGameState>((curr) => {
          const gs = curr.gameState;
          if (!gs || gs.phase !== 'voting') return null;
          const votedOutId = tallyVotes(gs.votes || {});
          if (votedOutId && gs.imposterIds.includes(votedOutId)) {
            return {
              ...curr,
              gameState: {
                ...gs,
                phase: 'imposter-guess',
                caughtImposterId: votedOutId,
              },
            };
          }
          const outcome = resolveKallanAaruRound(gs, curr.players, votedOutId, null);
          const nextPlayers: Record<string, Player> = {};
          Object.entries(curr.players).forEach(([pid, p]) => {
            const pts = outcome.awardedPoints[pid] ?? 0;
            nextPlayers[pid] = {
              ...p,
              score: (p.score || 0) + pts,
              roundScores: [...(p.roundScores || []), pts],
            };
          });
          return {
            ...curr,
            players: nextPlayers,
            gameState: {
              ...gs,
              phase: 'round-result',
              lastOutcome: outcome,
            },
          };
        });
      }
    };
    tick();
    const interval = setInterval(tick, 300);
    return () => clearInterval(interval);
  }, [finishVoting, gameState, isHost, mutateRoomState]);

  // Bot automation (ready, clues, voting, imposter last guess)
  useEffect(() => {
    if (!isHost || !room || !gameState) return;

    if (gameState.phase === 'chit-peek') {
      const pendingBot = gameState.turnOrder.find(
        (id) => room.players[id]?.isBot && !gameState.readyPlayerIds.includes(id)
      );
      if (pendingBot) {
        const botIdx = gameState.turnOrder.indexOf(pendingBot);
        const t = setTimeout(
          () => handleMarkReady(pendingBot),
          getBotRoutineDelayMs(Math.max(0, botIdx))
        );
        return () => clearTimeout(t);
      }
    }

    if (gameState.phase === 'clues') {
      const activeId = gameState.turnOrder[gameState.clueTurnIndex];
      const activeBot = room.players[activeId];
      if (activeBot?.isBot) {
        const t = setTimeout(() => {
          const isImp = gameState.imposterIds.includes(activeId);
          const pool = isImp
            ? gameState.secretEntry.imposterClues
            : gameState.secretEntry.safeClues;
          const clue = pool[Math.floor(Math.random() * pool.length)] || 'Kerala';
          handleSubmitClue(clue, activeBot);
        }, getBotThinkDelayMs(gameState.clueTurnIndex));
        return () => clearTimeout(t);
      }
    }

    if (gameState.phase === 'voting') {
      const pendingVoter = gameState.turnOrder.find(
        (id) => room.players[id]?.isBot && !gameState.votes?.[id]
      );
      if (pendingVoter) {
        const botIdx = gameState.turnOrder.indexOf(pendingVoter);
        const t = setTimeout(() => {
          const candidates = gameState.turnOrder.filter((id) => id !== pendingVoter);
          const pick = candidates[Math.floor(Math.random() * candidates.length)];
          if (pick) handleCastVote(pick, pendingVoter);
        }, getBotThinkDelayMs(Math.max(0, botIdx)));
        return () => clearTimeout(t);
      }
    }

    if (
      gameState.phase === 'imposter-guess' &&
      gameState.caughtImposterId &&
      room.players[gameState.caughtImposterId]?.isBot
    ) {
      const t = setTimeout(() => {
        const words = getBotWordChoicesForImposter(gameState.settings.packId);
        const guess = words[Math.floor(Math.random() * words.length)];
        handleImposterGuess(guess);
      }, getBotThinkDelayMs(1));
      return () => clearTimeout(t);
    }
  }, [
    gameState,
    handleCastVote,
    handleImposterGuess,
    handleMarkReady,
    handleSubmitClue,
    isHost,
    room,
  ]);

  // Round-result sound + confetti
  useEffect(() => {
    if (gameState?.phase === 'round-result' && gameState.lastOutcome) {
      if (gameState.lastOutcome.imposterCaught && !gameState.lastOutcome.imposterStoleHalf) {
        sound.playCatchSuccess();
        confetti({ particleCount: 60, spread: 60, origin: { y: 0.65 } });
      } else {
        sound.playCatchMiss();
      }
    }
  }, [gameState?.lastOutcome, gameState?.phase, sound]);

  const handleNextRound = useCallback(async () => {
    if (!gameState) return;
    sound.playPaperRustle();
    await mutateRoomState<KallanAaruGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs || gs.phase !== 'round-result') return null;
      if (gs.roundNumber >= gs.settings.totalRounds) {
        return { ...curr, gameState: { ...gs, phase: 'podium' } };
      }
      return {
        ...curr,
        gameState: createInitialKallanAaruState(
          playersList,
          gs.settings,
          gs.roundNumber + 1,
          gs.usedWords
        ),
      };
    });
  }, [gameState, mutateRoomState, playersList, sound]);

  const handlePlayAgain = useCallback(async () => {
    if (!gameState) return;
    sound.playPaperRustle();
    await resetScores();
    await mutateRoomState<KallanAaruGameState>((curr) => ({
      ...curr,
      status: 'playing',
      gameState: createInitialKallanAaruState(playersList, gameState.settings),
    }));
  }, [gameState, mutateRoomState, playersList, resetScores, sound]);

  const handleBackToLobby = useCallback(async () => {
    sound.playPop();
    await mutateRoomState<KallanAaruGameState>((curr) => ({
      ...curr,
      status: 'lobby',
      gameState: null,
    }));
  }, [mutateRoomState, sound]);

  if (!room || !gameState) return null;

  const amImposter = gameState.imposterIds.includes(profile.id);
  const myReady = gameState.readyPlayerIds.includes(profile.id);
  const activeCluePlayerId = gameState.turnOrder[gameState.clueTurnIndex];
  const isMyClueTurn = gameState.phase === 'clues' && activeCluePlayerId === profile.id;
  const myVote = gameState.votes?.[profile.id];

  const onClueFormSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!clueInput.trim()) return;
    const val = clueInput;
    setClueInput('');
    await handleSubmitClue(val);
  };

  const onGuessFormSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!guessWordInput.trim()) return;
    const val = guessWordInput;
    setGuessWordInput('');
    await handleImposterGuess(val);
  };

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
              Kallan Aaru? (Round {gameState.roundNumber}/{gameState.settings.totalRounds})
            </p>
            <p className="text-[11px] font-semibold text-[#1E2433]/60">
              Category: {gameState.secretEntry.category}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {gameState.phase === 'voting' ? (
            <span
              className={`inline-flex h-10 items-center gap-1 rounded-xl border-2 border-[#1E2433] px-3 font-display text-sm font-bold ${
                secondsLeft <= 10
                  ? 'animate-pulse bg-[#D95D39] text-white'
                  : 'bg-[#E7F0FA] text-[#1D4E89]'
              }`}
            >
              <Timer className="h-4 w-4" />
              {secondsLeft}s
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4E89]">
              <Shield className="h-4 w-4" />
              {room.code}
            </span>
          )}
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
        <div className="grid gap-5 lg:grid-cols-[1.55fr_0.95fr]">
          <div className="space-y-4">
            {/* Secret Folded Chit Banner (visible in chit-peek, clues, voting) */}
            {gameState.phase !== 'round-result' ? (
              <div
                className={`paper-chit rounded-3xl border-2 p-4 text-center ${
                  chitHidden
                    ? 'border-[#1E2433]/30 bg-[#FAF7F0]'
                    : amImposter
                      ? 'border-[#D95D39] bg-[#FCECE7]'
                      : 'border-[#2E6F40] bg-[#E8F3EB]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#1E2433]/65">
                    Your Secret Chit
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      sound.playPaperRustle();
                      setChitHidden((h) => !h);
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[#1E2433]/20 bg-white px-2.5 text-xs font-bold"
                  >
                    {chitHidden ? (
                      <>
                        <Eye className="h-3.5 w-3.5 text-[#2E6F40]" />
                        Peek
                      </>
                    ) : (
                      <>
                        <EyeOff className="h-3.5 w-3.5 text-[#D95D39]" />
                        Hide
                      </>
                    )}
                  </button>
                </div>

                {chitHidden ? (
                  <p className="py-3 font-display text-base font-bold text-[#1E2433]/70">
                    🤫 Chit Folded — Tap Peek when alone
                  </p>
                ) : amImposter ? (
                  <div className="py-2">
                    <p className="font-display text-2xl font-bold text-[#D95D39]">
                      🕵️ IMPOSTER (കള്ളൻ)
                    </p>
                    <p className="text-xs font-semibold text-[#1E2433]/75">
                      Category: <strong>{gameState.secretEntry.category}</strong> — Blend in with a smart clue!
                    </p>
                  </div>
                ) : (
                  <div className="py-2">
                    <p className="font-display text-2xl font-bold text-[#2E6F40]">
                      {gameState.secretEntry.word}
                    </p>
                    <p className="font-ml text-sm font-bold text-[#1E2433]/70">
                      {gameState.secretEntry.malayalam}
                    </p>
                  </div>
                )}
              </div>
            ) : null}

            {/* CHIT PEEK READY */}
            {gameState.phase === 'chit-peek' ? (
              <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 text-center shadow-[0_6px_0_#1E2433]">
                <p className="font-display text-lg font-bold text-[#1E2433]">
                  Everyone Peeked? ({(gameState.readyPlayerIds ?? []).length}/{(gameState.turnOrder ?? []).length})
                </p>
                <p className="font-ml mt-1 text-xs font-semibold text-[#2E6F40]">
                  മുകളിൽ കാർഡ് തൊട്ട് നിങ്ങളുടെ വാക്ക് കണ്ട ശേഷം &ldquo;Ready for Clues!&rdquo; അമർത്തുക.
                </p>
                <button
                  type="button"
                  disabled={myReady}
                  onClick={() => {
                    sound.playPop();
                    handleMarkReady();
                  }}
                  className="btn-tactile mt-4 inline-flex min-h-[50px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] px-6 py-3 font-display text-base font-bold text-white disabled:opacity-55"
                >
                  <Check className="h-4 w-4" />
                  {myReady ? 'Waiting for Others...' : 'Ready for Clues!'}
                </button>
              </div>
            ) : null}

            {/* CLUES BOARD */}
            {(gameState.phase === 'clues' || gameState.phase === 'voting') ? (
              <div className="notebook-paper rounded-3xl border-2 border-[#1E2433] p-4 shadow-[0_6px_0_rgba(30,36,51,0.14)] sm:p-5">
                <h3 className="font-display mb-3 pl-9 text-lg font-bold text-[#1E2433] sm:pl-10">
                  Notebook Clues ({(gameState.clues ?? []).length}/{(gameState.turnOrder ?? []).length})
                </h3>

                <div className="space-y-2 pl-9 sm:pl-10">
                  {(gameState.clues ?? []).map((c) => (
                    <div
                      key={c.playerId}
                      className="flex items-center justify-between rounded-xl border border-[#1E2433]/15 bg-[#FFFDF8] px-3 py-2 text-sm"
                    >
                      <span className="font-bold text-[#1D4E89]">{c.playerName}</span>
                      <span className="font-hand text-xl font-bold text-[#1E2433]">
                        &ldquo;{c.text}&rdquo;
                      </span>
                    </div>
                  ))}
                </div>

                {gameState.phase === 'clues' ? (
                  <div className="mt-4 pl-9 sm:pl-10">
                    {isMyClueTurn ? (
                      <form onSubmit={onClueFormSubmit} className="flex gap-2">
                        <input
                          type="text"
                          value={clueInput}
                          onChange={(e) => setClueInput(e.target.value)}
                          placeholder="Give a 1–3 word clue..."
                          maxLength={32}
                          className="min-h-[48px] flex-1 rounded-xl border-2 border-[#1E2433]/20 bg-white px-3.5 text-sm font-semibold outline-none focus:border-[#2E6F40]"
                        />
                        <button
                          type="submit"
                          className="btn-tactile inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border-2 border-[#1E2433] bg-[#2E6F40] px-4 font-display text-sm font-bold text-white"
                        >
                          <Send className="h-4 w-4" />
                          Drop Clue
                        </button>
                      </form>
                    ) : (
                      <p className="rounded-xl bg-[#E7F0FA] px-3 py-2.5 text-center text-xs font-bold text-[#1D4E89]">
                        Waiting for {room.players[activeCluePlayerId]?.name || 'Player'}&apos;s clue...
                      </p>
                    )}
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* VOTING PHASE */}
            {gameState.phase === 'voting' ? (
              <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-4 shadow-[0_6px_0_#1E2433] sm:p-5">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 font-display text-lg font-bold text-[#1E2433]">
                    <Vote className="h-5 w-5 text-[#D95D39]" />
                    Vote Out the Imposter!
                  </h3>
                  <span className="text-xs font-bold text-[#1D4E89]">
                    {Object.keys(gameState.votes || {}).length}/{(gameState.turnOrder ?? []).length} Voted
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {playersList
                    .filter((p) => p.id !== profile.id)
                    .map((p) => {
                      const picked = myVote === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          disabled={Boolean(myVote)}
                          onClick={() => handleCastVote(p.id)}
                          className={`flex min-h-[68px] flex-col items-center justify-center rounded-2xl border-2 p-2.5 text-center transition ${
                            picked
                              ? 'border-[#D95D39] bg-[#FCECE7] ring-2 ring-[#D95D39]/25'
                              : 'border-[#1E2433]/15 bg-[#FAF7F0] hover:border-[#D95D39]'
                          } disabled:opacity-75`}
                        >
                          <span className="text-2xl">{getAvatarMeta(p.avatar).emoji}</span>
                          <span className="mt-1 line-clamp-1 font-display text-xs font-bold">
                            {p.name}
                          </span>
                        </button>
                      );
                    })}
                </div>
              </div>
            ) : null}

            {/* IMPOSTER LAST CHANCE GUESS */}
            {gameState.phase === 'imposter-guess' ? (
              <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FDF5E2] p-5 text-center shadow-[0_6px_0_#1E2433]">
                <span className="text-3xl">🎯</span>
                <h3 className="font-display mt-2 text-2xl font-bold text-[#1E2433]">
                  {room.players[gameState.caughtImposterId || '']?.name} Was Caught!
                </h3>
                <p className="mt-1 text-sm text-[#1E2433]/75">
                  One last chance! If the Imposter guesses the secret word, they steal half the points!
                </p>

                {profile.id === gameState.caughtImposterId ? (
                  <form onSubmit={onGuessFormSubmit} className="mx-auto mt-4 flex max-w-sm gap-2">
                    <input
                      type="text"
                      value={guessWordInput}
                      onChange={(e) => setGuessWordInput(e.target.value)}
                      placeholder="Guess the secret word..."
                      className="min-h-[48px] flex-1 rounded-xl border-2 border-[#1E2433]/20 bg-white px-3.5 text-sm font-semibold outline-none focus:border-[#D95D39]"
                    />
                    <button
                      type="submit"
                      className="btn-tactile min-h-[48px] rounded-xl border-2 border-[#1E2433] bg-[#D95D39] px-4 font-display text-sm font-bold text-white"
                    >
                      Guess!
                    </button>
                  </form>
                ) : (
                  <p className="mt-3 text-xs font-bold text-[#9B6B0D]">
                    Holding breath while the Imposter guesses...
                  </p>
                )}
              </div>
            ) : null}

            {/* ROUND RESULT */}
            {gameState.phase === 'round-result' && gameState.lastOutcome ? (
              <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 shadow-[0_6px_0_#1E2433]">
                <h3 className="font-display text-2xl font-bold text-[#1E2433]">
                  {gameState.lastOutcome.headline}
                </h3>
                <p className="mt-1 text-sm text-[#1E2433]/80">
                  {gameState.lastOutcome.subline}
                </p>
                <div className="mt-3 rounded-xl bg-[#FAF7F0] px-3.5 py-2.5 text-xs font-bold text-[#1E2433]">
                  Secret Word: <span className="text-[#2E6F40]">{gameState.lastOutcome.word}</span>{' '}
                  ({gameState.lastOutcome.malayalam})
                </div>

                {isHost ? (
                  <button
                    type="button"
                    onClick={handleNextRound}
                    className="btn-tactile mt-4 inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] px-6 py-3 font-display text-sm font-bold text-white"
                  >
                    {gameState.roundNumber >= gameState.settings.totalRounds
                      ? 'Open Final Podium 🏆'
                      : 'Next Round'}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : null}
              </div>
            ) : null}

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
