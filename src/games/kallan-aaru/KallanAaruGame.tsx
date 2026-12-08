import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  MessageSquare,
  Send,
  Shield,
  Timer,
  Vote,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { BoardThemeButton } from '../../components/room/BoardThemeButton';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { getAvatarMeta } from '../../utils/avatars';
import { useBoardTheme } from '../../utils/boardThemes';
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
  const { themeId, theme, cycleTheme } = useBoardTheme();

  const gameState = room?.gameState as KallanAaruGameState | null | undefined;
  const [chitHidden, setChitHidden] = useState(false);
  const [clueInput, setClueInput] = useState('');
  const [guessWordInput, setGuessWordInput] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [showDrawer, setShowDrawer] = useState(false);

  const handleMarkReady = useCallback(
    async (actorId?: string) => {
      const id = actorId ?? profile.id;
      if (!actorId) navigator.vibrate?.(20);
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
      if (!actor) navigator.vibrate?.(20);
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

  const handleCastVote = useCallback(
    async (targetId: string, voterId?: string) => {
      const id = voterId ?? profile.id;
      sound.playPop();
      if (!voterId) navigator.vibrate?.(25);
      await mutateRoomState<KallanAaruGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'voting') return null;
        if (targetId === id) return null;

        const turnOrder = gs.turnOrder || [];
        const imposterIds = gs.imposterIds || [];
        const nextVotes = { ...(gs.votes || {}), [id]: targetId };
        const allVoted = turnOrder.every((pid) => Boolean(nextVotes[pid]));

        if (allVoted) {
          const votedOutId = tallyVotes(nextVotes);
          if (votedOutId && imposterIds.includes(votedOutId)) {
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
          gs.caughtImposterId ?? null,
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
        void mutateRoomState<KallanAaruGameState>((curr) => {
          const gs = curr.gameState;
          if (!gs || gs.phase !== 'voting') return null;
          const votedOutId = tallyVotes(gs.votes || {});
          const imposterIds = gs.imposterIds || [];
          if (votedOutId && imposterIds.includes(votedOutId)) {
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
  }, [gameState, isHost, mutateRoomState]);

  // Bot automation (ready, clues, voting, imposter last guess)
  useEffect(() => {
    if (!isHost || !room || !gameState) return;
    const turnOrder = gameState.turnOrder || [];
    const readyPlayerIds = gameState.readyPlayerIds || [];
    const imposterIds = gameState.imposterIds || [];

    if (gameState.phase === 'chit-peek') {
      const pendingBot = turnOrder.find(
        (id) => room.players[id]?.isBot && !readyPlayerIds.includes(id)
      );
      if (pendingBot) {
        const botIdx = turnOrder.indexOf(pendingBot);
        const t = setTimeout(
          () => void handleMarkReady(pendingBot),
          650 + (Math.max(0, botIdx) % 3) * 140
        );
        return () => clearTimeout(t);
      }
    }

    if (gameState.phase === 'clues') {
      const activeId = turnOrder[gameState.clueTurnIndex];
      const activeBot = activeId ? room.players[activeId] : undefined;
      if (activeBot?.isBot) {
        const t = setTimeout(() => {
          const isImp = imposterIds.includes(activeId);
          const pool = isImp
            ? gameState.secretEntry.imposterClues
            : gameState.secretEntry.safeClues;
          const clue = pool[Math.floor(Math.random() * pool.length)] || 'Kerala';
          void handleSubmitClue(clue, activeBot);
        }, 1050 + (gameState.clueTurnIndex % 3) * 180);
        return () => clearTimeout(t);
      }
    }

    if (gameState.phase === 'voting') {
      const pendingVoter = turnOrder.find(
        (id) => room.players[id]?.isBot && !gameState.votes?.[id]
      );
      if (pendingVoter) {
        const botIdx = turnOrder.indexOf(pendingVoter);
        const t = setTimeout(() => {
          const candidates = turnOrder.filter((id) => id !== pendingVoter);
          const pick = candidates[Math.floor(Math.random() * candidates.length)];
          if (pick) void handleCastVote(pick, pendingVoter);
        }, 1050 + (Math.max(0, botIdx) % 3) * 180);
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
        void handleImposterGuess(guess);
      }, 1150);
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
        navigator.vibrate?.(40);
        confetti({ particleCount: 60, spread: 60, origin: { y: 0.65 } });
      } else {
        sound.playCatchMiss();
        navigator.vibrate?.([25, 30, 25]);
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
          gs.usedWords || []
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

  const turnOrder = gameState.turnOrder || [];
  const readyIds = gameState.readyPlayerIds || [];
  const imposterIds = gameState.imposterIds || [];
  const clues = gameState.clues || [];
  const amImposter = imposterIds.includes(profile.id);
  const myReady = readyIds.includes(profile.id);
  const activeCluePlayerId = turnOrder[gameState.clueTurnIndex];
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
    <div className="space-y-2 sm:space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] px-2.5 py-1.5 shadow-[0_3px_0_rgba(30,36,51,0.08)] sm:px-4 sm:py-2">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          {isHost ? (
            <button
              type="button"
              onClick={handleBackToLobby}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] px-2 py-0.5 text-xs font-bold text-[#1E2433]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Lobby
            </button>
          ) : null}
          <div className="min-w-0">
            <p className="truncate font-display text-xs font-bold text-[#1E2433] sm:text-base">
              കള്ളൻ ആര്? &bull; R{gameState.roundNumber}/{gameState.settings.totalRounds} ({gameState.secretEntry.category})
            </p>
          </div>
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
          {gameState.phase === 'voting' ? (
            <span
              className={`inline-flex h-8 items-center gap-1 rounded-xl border-2 border-[#1E2433] px-2.5 font-display text-xs font-bold sm:h-9 sm:text-sm ${
                secondsLeft <= 10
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
            className={`inline-flex min-h-[34px] items-center gap-1 rounded-xl border px-2 py-0.5 text-xs font-bold lg:hidden ${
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
        <div className="grid min-w-0 gap-3 lg:grid-cols-[1.55fr_0.95fr]">
          <div className="min-w-0 space-y-2 sm:space-y-3">
            {/* Secret Folded Chit Banner */}
            {gameState.phase !== 'round-result' ? (
              <div
                data-testid="kallan-aaru-chit"
                className={`paper-chit rounded-2xl border-2 p-2.5 text-center sm:rounded-3xl sm:p-3.5 ${
                  chitHidden
                    ? 'border-[#1E2433]/30 bg-[#FAF7F0]'
                    : amImposter
                      ? 'border-[#D95D39] bg-[#FCECE7]'
                      : 'border-[#2E6F40] bg-[#E8F3EB]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#1E2433]/65">
                    രഹസ്യ ചിട്ട്
                  </span>
                  <button
                    type="button"
                    data-testid="kallan-peek-toggle"
                    onClick={() => {
                      sound.playPaperRustle();
                      setChitHidden((h) => !h);
                    }}
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-[#1E2433]/20 bg-white px-2 text-[11px] font-bold"
                  >
                    {chitHidden ? (
                      <>
                        <Eye className="h-3.5 w-3.5 text-[#2E6F40]" />
                        നോക്കാം
                      </>
                    ) : (
                      <>
                        <EyeOff className="h-3.5 w-3.5 text-[#D95D39]" />
                        മറയ്ക്കാം
                      </>
                    )}
                  </button>
                </div>

                {chitHidden ? (
                  <p className="py-1.5 font-display text-sm font-bold text-[#1E2433]/70">
                    🤫 ചിട്ട് മറച്ചു — കാണാൻ &ldquo;നോക്കാം&rdquo; തൊടൂ
                  </p>
                ) : amImposter ? (
                  <div className="py-1">
                    <p className="font-display text-base font-bold text-[#D95D39] sm:text-xl">
                      നിങ്ങൾ കള്ളൻ (Spy) 🕵️ — സ്ഥലം / വാക്ക് കണ്ടുപിടിക്കൂ!
                    </p>
                    <p className="text-[11px] font-semibold text-[#1E2433]/75">
                      വിഭാഗം: <strong>{gameState.secretEntry.category}</strong> — പിടിക്കപ്പെടാതെ ഒരു സൂചന നൽകൂ!
                    </p>
                  </div>
                ) : (
                  <div className="py-1">
                    <p className="font-display text-base font-bold text-[#2E6F40] sm:text-xl">
                      നിങ്ങൾ ഗ്രാമീണൻ (രഹസ്യം: {gameState.secretEntry.malayalam})
                    </p>
                    <p className="text-xs font-bold text-[#1E2433]/70">
                      {gameState.secretEntry.word}
                    </p>
                  </div>
                )}
              </div>
            ) : null}

            {/* CHIT PEEK READY */}
            {gameState.phase === 'chit-peek' ? (
              <div
                data-testid="kallan-aaru-stage"
                className="rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] p-4 text-center shadow-[0_5px_0_#1E2433] sm:rounded-3xl sm:p-5"
              >
                <p className="font-display text-base font-bold text-[#1E2433] sm:text-lg">
                  എല്ലാവരും ചിട്ട് കണ്ടോ? ({readyIds.length}/{turnOrder.length})
                </p>
                <p className="font-ml mt-1 text-xs font-semibold text-[#2E6F40]">
                  നിങ്ങളുടെ റോൾ കണ്ട ശേഷം തുടങ്ങാൻ അമർത്തുക.
                </p>
                <button
                  type="button"
                  data-testid="kallan-ready-btn"
                  disabled={myReady}
                  onClick={() => {
                    sound.playPop();
                    void handleMarkReady();
                  }}
                  className="btn-tactile mt-3 inline-flex min-h-[46px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] px-6 py-2.5 font-display text-sm font-bold text-white disabled:opacity-55 sm:text-base"
                >
                  <Check className="h-4 w-4" />
                  {myReady ? 'മറ്റുള്ളവർക്കായി കാത്തിരിക്കുന്നു...' : 'തയ്യാർ! തുടങ്ങാം 👍'}
                </button>
              </div>
            ) : null}

            {/* CLUES BOARD */}
            {gameState.phase === 'clues' || gameState.phase === 'voting' ? (
              <div
                data-testid="kallan-aaru-stage"
                className="rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] p-3 shadow-[0_4px_0_rgba(30,36,51,0.12)] sm:rounded-3xl sm:p-4"
              >
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold text-[#1E2433] sm:text-base">
                    സൂചനകൾ ({clues.length}/{turnOrder.length})
                  </h3>
                </div>

                <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
                  {clues.map((c) => (
                    <div
                      key={c.playerId}
                      className="flex min-w-0 items-center justify-between gap-1 rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] px-2.5 py-1.5 text-xs"
                    >
                      <span className="truncate font-bold text-[#1D4E89]">
                        {c.playerName.split(' ')[0]}
                      </span>
                      <span className="truncate font-hand text-base font-bold text-[#1E2433]">
                        &ldquo;{c.text}&rdquo;
                      </span>
                    </div>
                  ))}
                </div>

                {gameState.phase === 'clues' ? (
                  <div className="mt-2.5">
                    {isMyClueTurn ? (
                      <form onSubmit={onClueFormSubmit} className="flex gap-1.5">
                        <input
                          type="text"
                          data-testid="kallan-clue-input"
                          value={clueInput}
                          onChange={(e) => setClueInput(e.target.value)}
                          placeholder="1–3 വാക്കിൽ സൂചന..."
                          maxLength={32}
                          className="min-h-[42px] min-w-0 flex-1 rounded-xl border-2 border-[#1E2433]/25 bg-white px-3 text-sm font-semibold outline-none focus:border-[#2E6F40]"
                        />
                        <button
                          type="submit"
                          data-testid="kallan-clue-submit"
                          className="btn-tactile inline-flex min-h-[42px] shrink-0 items-center gap-1 rounded-xl border-2 border-[#1E2433] bg-[#2E6F40] px-3.5 font-display text-xs font-bold text-white"
                        >
                          <Send className="h-3.5 w-3.5" />
                          അയയ്ക്കൂ
                        </button>
                      </form>
                    ) : (
                      <p className="rounded-xl bg-[#E7F0FA] px-3 py-2 text-center text-xs font-bold text-[#1D4E89]">
                        ⏳ {room.players[activeCluePlayerId]?.name || 'Player'} സൂചന നൽകുന്നു...
                      </p>
                    )}
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* VOTING PHASE */}
            {gameState.phase === 'voting' ? (
              <div
                data-testid="kallan-aaru-voting"
                className="rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] p-3 shadow-[0_5px_0_#1E2433] sm:rounded-3xl sm:p-4"
              >
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-[#1E2433] sm:text-base">
                    <Vote className="h-4 w-4 text-[#D95D39]" />
                    കള്ളനെ വോട്ട് ചെയ്ത് പിടിക്കൂ!
                  </h3>
                  <span className="text-xs font-bold text-[#1D4E89]">
                    {Object.keys(gameState.votes || {}).length}/{turnOrder.length} വോട്ട്
                  </span>
                </div>

                <div
                  className="grid gap-1.5 sm:gap-2"
                  style={{
                    gridTemplateColumns: `repeat(${Math.min(4, Math.max(2, playersList.filter((p) => p.id !== profile.id).length))}, minmax(0, 1fr))`,
                  }}
                >
                  {playersList
                    .filter((p) => p.id !== profile.id)
                    .map((p) => {
                      const picked = myVote === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          data-testid={`kallan-vote-${p.id}`}
                          disabled={Boolean(myVote)}
                          onClick={() => void handleCastVote(p.id)}
                          className={`flex min-h-[54px] min-w-0 flex-col items-center justify-center rounded-xl border-2 p-1.5 text-center transition ${
                            picked
                              ? 'border-[#D95D39] bg-[#FCECE7] ring-2 ring-[#D95D39]/25'
                              : 'border-[#1E2433]/15 bg-[#FAF7F0] hover:border-[#D95D39]'
                          } disabled:opacity-75`}
                        >
                          <span className="text-xl">{getAvatarMeta(p.avatar).emoji}</span>
                          <span className="mt-0.5 line-clamp-1 font-display text-[11px] font-bold">
                            {p.name.split(' ')[0]}
                          </span>
                        </button>
                      );
                    })}
                </div>
              </div>
            ) : null}

            {/* IMPOSTER LAST CHANCE GUESS */}
            {gameState.phase === 'imposter-guess' ? (
              <div className="rounded-2xl border-2 border-[#1E2433] bg-[#FDF5E2] p-4 text-center shadow-[0_5px_0_#1E2433] sm:rounded-3xl">
                <span className="text-2xl">🎯</span>
                <h3 className="font-display mt-1 text-lg font-bold text-[#1E2433] sm:text-2xl">
                  {room.players[gameState.caughtImposterId || '']?.name} പിടിയിലായി!
                </h3>
                <p className="mt-1 text-xs text-[#1E2433]/75 sm:text-sm">
                  കള്ളന് രഹസ്യ വാക്ക് ശരിയാക്കാൻ ഒരവസരം കൂടി!
                </p>

                {profile.id === gameState.caughtImposterId ? (
                  <form onSubmit={onGuessFormSubmit} className="mx-auto mt-3 flex max-w-sm gap-2">
                    <input
                      type="text"
                      value={guessWordInput}
                      onChange={(e) => setGuessWordInput(e.target.value)}
                      placeholder="രഹസ്യ വാക്ക് എഴുതൂ..."
                      className="min-h-[44px] flex-1 rounded-xl border-2 border-[#1E2433]/20 bg-white px-3 text-sm font-semibold outline-none focus:border-[#D95D39]"
                    />
                    <button
                      type="submit"
                      className="btn-tactile min-h-[44px] rounded-xl border-2 border-[#1E2433] bg-[#D95D39] px-4 font-display text-sm font-bold text-white"
                    >
                      പറയൂ!
                    </button>
                  </form>
                ) : (
                  <p className="mt-2 text-xs font-bold text-[#9B6B0D]">
                    കള്ളൻ ഊഹിക്കാൻ ശ്രമിക്കുന്നു...
                  </p>
                )}
              </div>
            ) : null}

            {/* ROUND RESULT */}
            {gameState.phase === 'round-result' && gameState.lastOutcome ? (
              <div className="rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] p-4 shadow-[0_5px_0_#1E2433] sm:rounded-3xl">
                <h3 className="font-display text-xl font-bold text-[#1E2433]">
                  {gameState.lastOutcome.headline}
                </h3>
                <p className="mt-1 text-xs text-[#1E2433]/80 sm:text-sm">
                  {gameState.lastOutcome.subline}
                </p>
                <div className="mt-2.5 rounded-xl bg-[#FAF7F0] px-3 py-2 text-xs font-bold text-[#1E2433]">
                  രഹസ്യ വാക്ക്: <span className="text-[#2E6F40]">{gameState.lastOutcome.word}</span>{' '}
                  ({gameState.lastOutcome.malayalam})
                </div>

                {isHost ? (
                  <button
                    type="button"
                    data-testid="kallan-next-round-btn"
                    onClick={handleNextRound}
                    className="btn-tactile mt-3 inline-flex min-h-[46px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] px-5 py-2.5 font-display text-sm font-bold text-white"
                  >
                    {gameState.roundNumber >= gameState.settings.totalRounds
                      ? 'അന്തിമ ഫലം കാണാം 🏆'
                      : 'അടുത്ത റൗണ്ട്'}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : null}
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
