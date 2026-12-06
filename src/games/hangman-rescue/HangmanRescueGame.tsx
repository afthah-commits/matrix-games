import confetti from 'canvas-confetti';
import { Lightbulb, RotateCcw, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { getBotThinkDelayMs } from '../../utils/botPacing';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { FinalPodium } from '../kallanum-policeum/components/FinalPodium';
import {
  createHangmanRoundState,
  guessHangmanLetter,
  pickHangmanBotLetter,
  solveHangmanWord,
} from './engine';
import type { HangmanGameState } from './types';

const KEYBOARD_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M'],
];

const COCONUT_SLOTS = [
  { x: 102, y: 66 },
  { x: 118, y: 64 },
  { x: 109, y: 76 },
  { x: 95, y: 74 },
  { x: 124, y: 74 },
  { x: 104, y: 86 },
  { x: 118, y: 85 },
];

function CoconutTreeIllustration({ livesLeft, maxLives }: { livesLeft: number; maxLives: number }) {
  const dropped = maxLives - livesLeft;
  return (
    <svg
      viewBox="0 0 220 170"
      className="h-36 w-48 shrink-0 sm:h-40 sm:w-52"
      aria-label={`Coconut tree with ${livesLeft} of ${maxLives} coconuts remaining`}
    >
      {/* Sun & Clouds */}
      <circle cx="34" cy="30" r="14" fill="#FDE047" opacity="0.85" />
      {/* Grass */}
      <path d="M 10 152 Q 110 140 210 152 L 210 165 L 10 165 Z" fill="#86EFAC" />
      <path d="M 15 152 Q 110 144 205 152" stroke="#2E6F40" strokeWidth="2.5" fill="none" />

      {/* Curved Trunk */}
      <path
        d="M 105 150 Q 98 105 110 66"
        stroke="#7C4A2D"
        strokeWidth="12"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M 105 150 Q 98 105 110 66"
        stroke="#A46B46"
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray="4 6"
        fill="none"
      />

      {/* Palm Fronds */}
      <path d="M 110 64 Q 65 40 36 62" stroke="#2E6F40" strokeWidth="7" strokeLinecap="round" fill="none" />
      <path d="M 110 64 Q 72 22 48 30" stroke="#3B8A50" strokeWidth="6" strokeLinecap="round" fill="none" />
      <path d="M 110 64 Q 110 18 134 22" stroke="#2E6F40" strokeWidth="6" strokeLinecap="round" fill="none" />
      <path d="M 110 64 Q 152 34 182 54" stroke="#3B8A50" strokeWidth="7" strokeLinecap="round" fill="none" />
      <path d="M 110 64 Q 148 56 170 78" stroke="#2E6F40" strokeWidth="6" strokeLinecap="round" fill="none" />

      {/* Hanging Coconuts */}
      {COCONUT_SLOTS.slice(0, livesLeft).map((pos, idx) => (
        <circle
          key={`hang-${idx}`}
          cx={pos.x}
          cy={pos.y}
          r="7"
          fill="#6B3E26"
          stroke="#1E2433"
          strokeWidth="1.5"
        />
      ))}

      {/* Dropped Coconuts on Ground */}
      {Array.from({ length: dropped }).map((_, idx) => (
        <circle
          key={`drop-${idx}`}
          cx={48 + idx * 19}
          cy={152}
          r="6.5"
          fill="#8D5534"
          stroke="#1E2433"
          strokeWidth="1.5"
        />
      ))}
    </svg>
  );
}

export function HangmanRescueGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();

  const gameState = room?.gameState as HangmanGameState | null | undefined;
  const [solveInput, setSolveInput] = useState('');
  const [showSolveBox, setShowSolveBox] = useState(false);

  const playerMap = useMemo(() => {
    const map: Record<string, Player> = {};
    playersList.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [playersList]);

  const phase = gameState?.phase ?? null;
  const livesLeft = gameState?.livesLeft ?? 7;
  const guessedCount = gameState?.guessedLetters.length ?? 0;

  useEffect(() => {
    if (phase === 'podium') {
      sound.playFanfare();
      confetti({ particleCount: 70, spread: 65, origin: { y: 0.7 } });
    }
  }, [phase, sound]);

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

  const handleGuessLetter = useCallback(
    async (letter: string, actorId?: string, actorName?: string) => {
      const pid = actorId ?? profile.id;
      const pName = actorName ?? profile.name;

      const res = await mutateRoomState<HangmanGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs) return null;
        const nextGs = guessHangmanLetter(gs, pid, letter, pName);
        if (!nextGs) return null;
        return {
          ...curr,
          players: syncScoresToRoom(curr.players, nextGs.scores),
          gameState: nextGs,
        };
      });

      if (res?.gameState) {
        if (res.gameState.livesLeft < livesLeft) {
          sound.playBombSplat();
        } else {
          sound.playGuessCorrect();
        }
      }
    },
    [mutateRoomState, profile.id, profile.name, syncScoresToRoom, livesLeft, sound]
  );

  // Practice Bot guessing
  const activeTurnId = gameState
    ? gameState.playerOrder[gameState.currentTurnIdx] ?? null
    : null;
  const botPlayers = useMemo(() => playersList.filter((p) => p.isBot), [playersList]);

  useEffect(() => {
    if (!isHost || phase !== 'playing' || !gameState) return;

    let actingBot: Player | undefined;
    if (gameState.settings.mode === 'competitive') {
      if (activeTurnId && playerMap[activeTurnId]?.isBot) {
        actingBot = playerMap[activeTurnId];
      }
    } else if (botPlayers.length > 0 && guessedCount > 0) {
      actingBot = botPlayers[Math.floor(Math.random() * botPlayers.length)];
    }

    if (!actingBot) return;
    const botIdx = botPlayers.findIndex((b) => b.id === actingBot.id);
    const delay = getBotThinkDelayMs(Math.max(0, botIdx));
    const timer = window.setTimeout(() => {
      const ch = pickHangmanBotLetter(gameState);
      if (ch && actingBot) {
        void handleGuessLetter(ch, actingBot.id, actingBot.name);
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [
    isHost,
    phase,
    activeTurnId,
    guessedCount,
    gameState,
    playerMap,
    botPlayers,
    handleGuessLetter,
  ]);

  const handleSolveSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!solveInput.trim() || !gameState) return;
    const text = solveInput.trim();
    setSolveInput('');
    setShowSolveBox(false);

    const res = await mutateRoomState<HangmanGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs) return null;
      const nextGs = solveHangmanWord(gs, profile.id, text, profile.name);
      if (!nextGs) return null;
      return {
        ...curr,
        players: syncScoresToRoom(curr.players, nextGs.scores),
        gameState: nextGs,
      };
    });

    if (res?.gameState?.roundWon) {
      sound.playCatchSuccess();
    } else if (res) {
      sound.playBombSplat();
    }
  };

  const handleNextRound = async () => {
    if (!isHost) return;
    sound.playPaperRustle();
    setShowSolveBox(false);
    await mutateRoomState<HangmanGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs) return null;
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      return {
        ...curr,
        gameState: createHangmanRoundState(
          ordered,
          gs.settings,
          gs.roundNumber + 1,
          gs.scores,
          gs.usedWords
        ),
      };
    });
  };

  const handlePlayAgain = async () => {
    if (!isHost) return;
    sound.playPaperRustle();
    setShowSolveBox(false);
    await mutateRoomState<HangmanGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs) return null;
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      return {
        ...curr,
        players: syncScoresToRoom(curr.players, {}),
        gameState: createHangmanRoundState(ordered, gs.settings, 1, {}, []),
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

  const canAct =
    gameState.phase === 'playing' &&
    (gameState.settings.mode === 'coop' || activeTurnId === profile.id);
  const turnPlayer = activeTurnId ? playerMap[activeTurnId] : undefined;
  const guessedSet = new Set(gameState.guessedLetters);
  const wrongSet = new Set(gameState.wrongLetters);

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-64px)] w-full max-w-6xl flex-col gap-3 px-3 py-3 sm:px-4">
      <div className="paper-card flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <span className="rounded-lg bg-[#E8F3EB] px-2.5 py-1 text-xs font-extrabold text-[#2E6F40]">
            Word {gameState.roundNumber} / {gameState.totalRounds}
          </span>
          <span className="text-xs font-bold text-[#1E3A5F]">
            {gameState.settings.mode === 'coop'
              ? 'Co-op Rescue'
              : activeTurnId === profile.id
                ? 'Your Turn to Guess!'
                : `${turnPlayer?.name ?? 'Player'}'s Turn`}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-full bg-[#FDF5E2] px-2.5 py-1 text-xs font-extrabold text-[#9B6B0D]">
            🥥 {gameState.livesLeft} / {gameState.maxLives} Left
          </span>
          {isHost && (
            <button
              type="button"
              onClick={handleBackToLobby}
              className="min-h-[38px] rounded-xl border border-[#E2DCD0] bg-white px-2.5 py-1 text-xs font-bold text-[#64748B]"
            >
              Lobby
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="flex flex-col gap-3 lg:col-span-8">
          {/* Tree + Word Card */}
          <div className="paper-card flex flex-col items-center gap-4 p-4 sm:flex-row sm:justify-between">
            <CoconutTreeIllustration
              livesLeft={gameState.livesLeft}
              maxLives={gameState.maxLives}
            />

            <div className="flex flex-1 flex-col items-center gap-3 text-center">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF4FB] px-3 py-1 text-xs font-bold text-[#1E3A5F]">
                <Lightbulb className="h-3.5 w-3.5 text-[#D99B26]" />
                Hint: {gameState.hint}
              </div>

              {/* Ruled Word Blanks */}
              <div className="flex flex-wrap justify-center gap-x-4 gap-y-2.5">
                {gameState.secretWord.split(' ').map((wordPart, wIdx) => (
                  <div key={wIdx} className="flex flex-wrap justify-center gap-1.5">
                    {wordPart.split('').map((ch, cIdx) => {
                      const revealed =
                        guessedSet.has(ch) || gameState.phase !== 'playing';
                      return (
                        <span
                          key={`${wIdx}-${cIdx}`}
                          className={`flex h-10 w-8 items-center justify-center rounded-lg border-b-4 font-display text-xl font-black sm:h-11 sm:w-9 ${
                            revealed
                              ? 'border-[#2E6F40] bg-[#E8F3EB]/70 text-[#1E3A5F]'
                              : 'border-[#1E3A5F]/45 bg-[#FAF6EE] text-transparent'
                          }`}
                        >
                          {revealed ? ch : '_'}
                        </span>
                      );
                    })}
                  </div>
                ))}
              </div>

              <p className="text-xs font-bold text-[#64748B]">
                {gameState.lastAction}
              </p>
            </div>
          </div>

          {gameState.phase === 'roundEnd' ? (
            <div className="paper-card space-y-3 border-2 border-[#2E6F40]/40 bg-[#F4FAF5] p-4 text-center">
              <h3 className="font-display text-lg font-extrabold text-[#1E3A5F]">
                {gameState.lastAction}
              </h3>
              {isHost ? (
                <button
                  type="button"
                  onClick={handleNextRound}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#2E6F40] px-5 py-3 text-sm font-extrabold text-white shadow"
                >
                  <RotateCcw className="h-4 w-4" />
                  Next Word ({gameState.roundNumber + 1}/{gameState.totalRounds})
                </button>
              ) : (
                <p className="text-xs font-semibold text-[#64748B]">
                  Waiting for Host to deal the next word...
                </p>
              )}
            </div>
          ) : (
            <div className="paper-card sticky bottom-2 z-20 space-y-3 p-3 sm:static sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#1E3A5F]">
                  {canAct ? 'Tap a letter to guess:' : 'Wait for your turn...'}
                </span>
                {canAct && (
                  <button
                    type="button"
                    onClick={() => setShowSolveBox((v) => !v)}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-[#FDF5E2] px-3 py-1.5 text-xs font-extrabold text-[#9B6B0D] hover:bg-[#F9E8BE]"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Solve Full Word (+30 pts)
                  </button>
                )}
              </div>

              {showSolveBox && canAct && (
                <form onSubmit={handleSolveSubmit} className="flex gap-2">
                  <input
                    type="text"
                    value={solveInput}
                    onChange={(e) => setSolveInput(e.target.value)}
                    placeholder="Type complete answer..."
                    className="min-h-[46px] flex-1 rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-bold uppercase text-[#1E3A5F] focus:border-[#2E6F40] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="min-h-[46px] rounded-xl bg-[#2E6F40] px-4 text-xs font-extrabold text-white"
                  >
                    Rescue!
                  </button>
                </form>
              )}

              {/* Mobile Ink-Stamp A-Z Keyboard */}
              <div className="flex flex-col items-center gap-1.5">
                {KEYBOARD_ROWS.map((row, rIdx) => (
                  <div key={rIdx} className="flex w-full justify-center gap-1">
                    {row.map((letter) => {
                      const used = guessedSet.has(letter);
                      const wasWrong = wrongSet.has(letter);
                      return (
                        <button
                          key={letter}
                          type="button"
                          disabled={!canAct || used}
                          onClick={() => void handleGuessLetter(letter)}
                          className={`flex min-h-[44px] flex-1 max-w-[38px] items-center justify-center rounded-lg border text-sm font-extrabold transition sm:max-w-[44px] ${
                            wasWrong
                              ? 'border-[#FCA5A5] bg-[#FCEAEA] text-[#C84B31]/55 line-through'
                              : used
                                ? 'border-[#86EFAC] bg-[#E8F3EB] text-[#2E6F40]'
                                : canAct
                                  ? 'border-[#CBD5E1] bg-white text-[#1E3A5F] shadow-sm hover:border-[#1E3A5F] active:scale-90'
                                  : 'border-[#E2DCD0] bg-[#F8FAFC] text-[#94A3B8]'
                          }`}
                        >
                          {letter}
                        </button>
                      );
                    })}
                  </div>
                ))}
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
