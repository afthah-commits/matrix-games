import confetti from 'canvas-confetti';
import { Lightbulb, MessageSquare, RotateCcw, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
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
      className="h-24 w-32 shrink-0 sm:h-40 sm:w-52"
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
  const { themeId, theme, cycleTheme } = useBoardTheme();

  const gameState = room?.gameState as HangmanGameState | null | undefined;
  const [solveInput, setSolveInput] = useState('');
  const [showSolveBox, setShowSolveBox] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const playerMap = useMemo(() => {
    const map: Record<string, Player> = {};
    playersList.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [playersList]);

  const phase = gameState?.phase ?? null;
  const livesLeft = gameState?.livesLeft ?? 7;
  const guessedCount = gameState?.guessedLetters?.length ?? 0;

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
          navigator.vibrate?.(45);
        } else {
          sound.playGuessCorrect();
          navigator.vibrate?.(25);
        }
      }
    },
    [mutateRoomState, profile.id, profile.name, syncScoresToRoom, livesLeft, sound]
  );

  // Practice Bot guessing
  const activeTurnId = gameState
    ? (gameState.playerOrder || [])[gameState.currentTurnIdx] ?? null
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
  const guessedSet = new Set(gameState.guessedLetters || []);
  const wrongSet = new Set(gameState.wrongLetters || []);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-2.5 py-2 sm:gap-3 sm:px-4 sm:py-3">
      <div className="paper-card flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 sm:px-3.5 sm:py-2">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <span className="shrink-0 rounded-lg bg-[#E8F3EB] px-2 py-0.5 text-[11px] font-extrabold text-[#2E6F40] sm:text-xs">
            വാക്ക് {gameState.roundNumber}/{gameState.totalRounds}
          </span>
          <span className="truncate text-xs font-bold text-[#1E3A5F]">
            {gameState.settings.mode === 'coop'
              ? 'സഹകരിച്ച് കണ്ടെത്താം!'
              : activeTurnId === profile.id
                ? 'നിങ്ങളുടെ ഊഴം!'
                : `${turnPlayer?.name ?? 'Player'}...`}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span className="rounded-full bg-[#FDF5E2] px-2 py-0.5 text-[11px] font-extrabold text-[#9B6B0D] sm:text-xs">
            🥥 {gameState.livesLeft}/{gameState.maxLives}
          </span>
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
            className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[#E2DCD0] bg-white px-2 py-1 text-xs font-bold text-[#1E3A5F] lg:hidden"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            ചാറ്റ്
          </button>
          {isHost && (
            <button
              type="button"
              onClick={handleBackToLobby}
              className="min-h-[36px] rounded-xl border border-[#E2DCD0] bg-white px-2.5 py-1 text-xs font-bold text-[#64748B]"
            >
              Lobby
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 lg:grid-cols-12 lg:gap-3">
        <div className="flex flex-col gap-2 lg:col-span-8">
          {/* Tree + Word Card */}
          <div
            data-testid="hangman-word-card"
            className={`flex flex-row items-center justify-between gap-2 rounded-3xl border-2 p-2.5 shadow-sm sm:gap-4 sm:p-4 ${theme.boardBg} ${theme.boardBorder}`}
          >
            <div className="rounded-2xl bg-white/95 p-1">
              <CoconutTreeIllustration
                livesLeft={gameState.livesLeft}
                maxLives={gameState.maxLives}
              />
            </div>

            <div className="flex min-w-0 flex-1 flex-col items-center gap-2 text-center">
              <div className="inline-flex max-w-full items-center gap-1 rounded-full bg-[#EEF4FB] px-2.5 py-0.5 text-[11px] font-bold text-[#1E3A5F] sm:text-xs">
                <Lightbulb className="h-3.5 w-3.5 shrink-0 text-[#D99B26]" />
                <span className="truncate">{gameState.hint}</span>
              </div>

              {/* Ruled Word Blanks */}
              <div className="flex flex-wrap justify-center gap-x-3 gap-y-1.5 sm:gap-x-4 sm:gap-y-2.5">
                {gameState.secretWord.split(' ').map((wordPart, wIdx) => (
                  <div key={wIdx} className="flex flex-wrap justify-center gap-1 sm:gap-1.5">
                    {wordPart.split('').map((ch, cIdx) => {
                      const revealed =
                        guessedSet.has(ch) || gameState.phase !== 'playing';
                      return (
                        <span
                          key={`${wIdx}-${cIdx}`}
                          className={`flex h-8 w-6 items-center justify-center rounded-md border-b-4 font-display text-base font-black sm:h-11 sm:w-9 sm:rounded-lg sm:text-xl ${
                            revealed
                              ? 'border-[#2E6F40] bg-[#E8F3EB] text-[#1E3A5F]'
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

              <p className="line-clamp-1 text-[11px] font-bold text-white/95 sm:text-xs">
                {gameState.lastAction}
              </p>
            </div>
          </div>

          {gameState.phase === 'roundEnd' ? (
            <div className="paper-card space-y-2 border-2 border-[#2E6F40]/40 bg-[#F4FAF5] p-3 text-center sm:space-y-3 sm:p-4">
              <h3 className="font-display text-base font-extrabold text-[#1E3A5F] sm:text-lg">
                {gameState.lastAction}
              </h3>
              {isHost ? (
                <button
                  type="button"
                  onClick={handleNextRound}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-[#2E6F40] px-5 py-2 text-sm font-extrabold text-white shadow sm:min-h-[48px]"
                >
                  <RotateCcw className="h-4 w-4" />
                  അടുത്ത വാക്ക് ({gameState.roundNumber + 1}/{gameState.totalRounds})
                </button>
              ) : (
                <p className="text-xs font-semibold text-[#64748B]">
                  ഹോസ്റ്റിനായി കാത്തിരിക്കുന്നു...
                </p>
              )}
            </div>
          ) : (
            <div
              data-testid="hangman-keyboard"
              className="paper-card space-y-2 p-2.5 sm:space-y-3 sm:p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#1E3A5F]">
                  {canAct ? 'അക്ഷരം തൊടൂ:' : 'ഊഴത്തിനായി കാത്തിരിക്കൂ...'}
                </span>
                {canAct && (
                  <button
                    type="button"
                    onClick={() => setShowSolveBox((v) => !v)}
                    className="inline-flex min-h-[34px] touch-manipulation items-center gap-1 rounded-xl bg-[#FDF5E2] px-2.5 py-1 text-[11px] font-extrabold text-[#9B6B0D] hover:bg-[#F9E8BE] sm:text-xs"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    മുഴുവൻ വാക്ക് (+30)
                  </button>
                )}
              </div>

              {showSolveBox && canAct && (
                <form onSubmit={handleSolveSubmit} className="flex gap-2">
                  <input
                    type="text"
                    value={solveInput}
                    onChange={(e) => setSolveInput(e.target.value)}
                    placeholder="മുഴുവൻ വാക്ക്..."
                    className="min-h-[42px] flex-1 rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-bold uppercase text-[#1E3A5F] focus:border-[#2E6F40] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="min-h-[42px] rounded-xl bg-[#2E6F40] px-4 text-xs font-extrabold text-white"
                  >
                    Rescue!
                  </button>
                </form>
              )}

              {/* Mobile Ink-Stamp A-Z Keyboard */}
              <div className="flex flex-col items-center gap-1 sm:gap-1.5">
                {KEYBOARD_ROWS.map((row, rIdx) => (
                  <div key={rIdx} className="flex w-full justify-center gap-1">
                    {row.map((letter) => {
                      const used = guessedSet.has(letter);
                      const wasWrong = wrongSet.has(letter);
                      return (
                        <button
                          key={letter}
                          type="button"
                          data-testid={`hangman-key-${letter}`}
                          disabled={!canAct || used}
                          onClick={() => void handleGuessLetter(letter)}
                          className={`flex min-h-[38px] flex-1 max-w-[36px] touch-manipulation select-none items-center justify-center rounded-lg border text-xs font-extrabold transition sm:min-h-[44px] sm:max-w-[44px] sm:text-sm ${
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

          <ReactionBar />
        </div>

        <div className={`${drawerOpen ? 'flex' : 'hidden'} flex-col gap-3 lg:col-span-4 lg:flex`}>
          <ScoreboardDrawer />
          <MiniChat compact />
        </div>
      </div>
    </div>
  );
}
