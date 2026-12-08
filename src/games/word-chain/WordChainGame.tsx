import confetti from 'canvas-confetti';
import { ArrowLeft, Heart, MessageSquare, Send, Shield, Timer } from 'lucide-react';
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
  applyTimeoutPenalty,
  createInitialWordChainState,
  pickWordChainBotWord,
  submitChainWord,
} from './engine';
import type { WordChainGameState } from './types';

export function WordChainGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState, resetScores } = useRoom();
  const { sound } = useSound();
  const { themeId, theme, cycleTheme } = useBoardTheme();

  const gameState = room?.gameState as WordChainGameState | null | undefined;
  const [wordInput, setWordInput] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(15);
  const [showDrawer, setShowDrawer] = useState(false);

  const handleSubmitWord = useCallback(
    async (raw: string, actor?: Player) => {
      const p = actor ?? room?.players?.[profile.id];
      if (!p) return;
      setLocalError(null);

      let rejectionReason: string | undefined;

      await mutateRoomState<WordChainGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'playing') return null;

        const res = submitChainWord(gs, p.id, p.name, raw);
        if (res.error) {
          rejectionReason = res.error;
          return null;
        }

        const nextPlayers: Record<string, Player> = { ...curr.players };
        if (nextPlayers[p.id]) {
          const pts = 10 + Math.min(15, (res.state.chainHistory || []).length);
          nextPlayers[p.id] = {
            ...nextPlayers[p.id],
            score: (nextPlayers[p.id].score || 0) + pts,
          };
        }

        return {
          ...curr,
          players: nextPlayers,
          gameState: res.state,
        };
      });

      if (rejectionReason) {
        setLocalError(rejectionReason);
        sound.playCatchMiss();
        navigator.vibrate?.([20, 30, 20]);
      } else {
        sound.playPop();
        if (!actor) navigator.vibrate?.(25);
        setWordInput('');
      }
    },
    [mutateRoomState, profile.id, room?.players, sound]
  );

  // Ticking fuse countdown & Host timeout penalty
  useEffect(() => {
    if (!gameState || gameState.phase !== 'playing') return;

    const tick = () => {
      const rem = Math.max(0, Math.ceil((gameState.turnEndsAt - Date.now()) / 1000));
      setSecondsLeft(rem);

      if (rem <= 0 && isHost) {
        if (Date.now() < gameState.turnEndsAt - 300) return;
        sound.playEliminate();
        void mutateRoomState<WordChainGameState>((curr) => {
          const gs = curr.gameState;
          if (!gs || gs.phase !== 'playing') return null;
          const nextGs = applyTimeoutPenalty(gs, curr.players);

          const nextPlayers: Record<string, Player> = { ...curr.players };
          if (nextGs.phase === 'podium' && nextGs.winnerId && nextPlayers[nextGs.winnerId]) {
            nextPlayers[nextGs.winnerId] = {
              ...nextPlayers[nextGs.winnerId],
              score: (nextPlayers[nextGs.winnerId].score || 0) + 50,
            };
          }

          return {
            ...curr,
            players: nextPlayers,
            gameState: nextGs,
          };
        });
      }
    };

    tick();
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [gameState, isHost, mutateRoomState, sound]);

  // Practice Bot turns (executed by Host)
  useEffect(() => {
    if (!isHost || !room || !gameState || gameState.phase !== 'playing') return;
    const turnOrder = gameState.turnOrder || [];
    const activeId = turnOrder[gameState.currentTurnIndex];
    const activeBot = activeId ? room.players[activeId] : undefined;
    if (!activeBot?.isBot) return;

    const delay = 1050 + (gameState.currentTurnIndex % 3) * 180;
    const t = setTimeout(() => {
      const word = pickWordChainBotWord(gameState.requiredLetter, gameState.usedWords || []);
      if (word) {
        void handleSubmitWord(word, activeBot);
      }
    }, delay);

    return () => clearTimeout(t);
  }, [gameState, handleSubmitWord, isHost, room]);

  useEffect(() => {
    if (gameState?.phase === 'podium') {
      sound.playFanfare();
      navigator.vibrate?.([40, 25, 60]);
      confetti({ particleCount: 85, spread: 70, origin: { y: 0.6 } });
    }
  }, [gameState?.phase, sound]);

  const handlePlayAgain = useCallback(async () => {
    if (!gameState) return;
    sound.playPaperRustle();
    await resetScores();
    await mutateRoomState<WordChainGameState>((curr) => ({
      ...curr,
      status: 'playing',
      gameState: createInitialWordChainState(playersList, gameState.settings),
    }));
  }, [gameState, mutateRoomState, playersList, resetScores, sound]);

  const handleBackToLobby = useCallback(async () => {
    sound.playPop();
    await mutateRoomState<WordChainGameState>((curr) => ({
      ...curr,
      status: 'lobby',
      gameState: null,
    }));
  }, [mutateRoomState, sound]);

  if (!room || !gameState) return null;

  const turnOrder = gameState.turnOrder || [];
  const activeId = turnOrder[gameState.currentTurnIndex];
  const isMyTurn = gameState.phase === 'playing' && activeId === profile.id;
  const activePlayer = room.players[activeId];
  const chainHistory = gameState.chainHistory || [];

  const onFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!wordInput.trim() || !isMyTurn) return;
    void handleSubmitWord(wordInput);
  };

  const stageThemeClass =
    themeId === 'neon'
      ? 'border-cyan-400/60 bg-slate-950 text-cyan-100'
      : themeId === 'wood'
        ? 'border-[#5c2d0c] bg-[#FFF8EB]'
        : 'border-[#1E2433] bg-[#FFFDF8]';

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
              വേർഡ് ചെയിൻ &bull; {chainHistory.length + 1} വാക്കുകൾ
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
          {gameState.phase === 'playing' ? (
            <span
              className={`inline-flex h-8 items-center gap-1 rounded-xl border-2 border-[#1E2433] px-2.5 font-display text-xs font-bold sm:h-9 sm:text-sm ${
                secondsLeft <= 5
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
            {/* Compact 1-Row Player Lives Strip */}
            <div
              className="grid gap-1.5 sm:gap-2"
              style={{
                gridTemplateColumns: `repeat(${Math.min(4, Math.max(2, turnOrder.length))}, minmax(0, 1fr))`,
              }}
            >
              {turnOrder.map((pid) => {
                const p = room.players[pid];
                if (!p) return null;
                const hearts = gameState.lives?.[pid] ?? 0;
                const isTurn = pid === activeId;
                const eliminated = hearts <= 0;

                return (
                  <div
                    key={pid}
                    className={`min-w-0 rounded-xl border-2 px-2 py-1.5 transition sm:rounded-2xl sm:px-3 sm:py-2 ${
                      eliminated
                        ? 'border-[#1E2433]/10 bg-[#FAF7F0]/50 opacity-50'
                        : isTurn
                          ? 'border-[#1E2433] bg-[#FFFDF8] shadow-[0_3px_0_#1E2433]'
                          : 'border-[#1E2433]/15 bg-[#FAF7F0]/80'
                    }`}
                  >
                    <p className="truncate font-display text-[11px] font-bold text-[#1E2433] sm:text-xs">
                      {getAvatarMeta(p.avatar).emoji} {p.name.split(' ')[0]}
                    </p>
                    <div className="mt-0.5 flex items-center gap-0.5">
                      {Array.from({ length: gameState.settings.startingLives }).map((_, idx) => (
                        <Heart
                          key={idx}
                          className={`h-3 w-3 sm:h-3.5 sm:w-3.5 ${
                            idx < hearts
                              ? 'fill-[#D95D39] text-[#D95D39]'
                              : 'text-[#1E2433]/20'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Active Word & Target Letter Stage */}
            <div
              data-testid="word-chain-stage"
              className={`rounded-2xl border-2 p-3.5 text-center shadow-[0_6px_0_#1E2433] sm:rounded-3xl sm:p-5 ${stageThemeClass}`}
            >
              <p className="text-[11px] font-bold uppercase tracking-wider opacity-65">
                ഇപ്പോഴത്തെ വാക്ക് &bull; തുടങ്ങേണ്ട അക്ഷരം
              </p>
              <div className="mt-1 flex items-center justify-center gap-1 font-display text-2xl font-bold tracking-wider sm:text-4xl">
                <span>{gameState.currentWord.slice(0, -1)}</span>
                <span
                  data-testid="word-chain-required-letter"
                  className="rounded-xl bg-[#FDF5E2] px-2.5 py-0.5 text-[#D95D39] ring-2 ring-[#D95D39]"
                >
                  {gameState.requiredLetter}
                </span>
              </div>
              {gameState.lastEventMessage ? (
                <p className="mt-1.5 truncate text-xs font-semibold text-[#1D4E89]">
                  {gameState.lastEventMessage}
                </p>
              ) : null}

              {/* Word Input Bar */}
              <div className="mt-3 sm:mt-4">
                {isMyTurn ? (
                  <form onSubmit={onFormSubmit} className="space-y-1.5">
                    <div className="flex gap-1.5 sm:gap-2">
                      <input
                        type="text"
                        data-testid="word-chain-input"
                        value={wordInput}
                        onChange={(e) => {
                          setLocalError(null);
                          setWordInput(e.target.value);
                        }}
                        enterKeyHint="send"
                        placeholder={`"${gameState.requiredLetter}" വാക്കെഴുതൂ...`}
                        className="min-h-[44px] min-w-0 flex-1 rounded-xl border-2 border-[#2E6F40] bg-white px-3 font-display text-sm font-bold uppercase text-[#1E2433] outline-none sm:min-h-[48px] sm:text-base"
                      />
                      <button
                        type="submit"
                        data-testid="word-chain-submit"
                        className="btn-tactile inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border-2 border-[#1E2433] bg-[#2E6F40] px-3.5 font-display text-xs font-bold text-white sm:min-h-[48px] sm:px-5 sm:text-sm"
                      >
                        <Send className="h-3.5 w-3.5" />
                        അയയ്ക്കാം 🔤
                      </button>
                    </div>
                    {localError ? (
                      <p className="rounded-xl bg-[#FCECE7] px-3 py-1 text-xs font-bold text-[#D95D39]">
                        {localError}
                      </p>
                    ) : null}
                  </form>
                ) : (
                  <div className="rounded-xl bg-[#E7F0FA] px-3 py-2.5 text-xs font-bold text-[#1D4E89]">
                    ⏳ {activePlayer?.name || 'Player'} &ldquo;{gameState.requiredLetter}&rdquo; വാക്ക് ചിന്തിക്കുന്നു...
                  </div>
                )}
              </div>
            </div>

            {/* Chain History Pills */}
            {chainHistory.length > 0 ? (
              <div className="rounded-2xl border border-[#1E2433]/15 bg-[#FFFDF8] p-2.5 sm:p-3">
                <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#1E2433]/60">
                  അവസാന വാക്കുകൾ
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {chainHistory.slice(-8).map((item, idx) => (
                    <span
                      key={`${item.word}-${idx}`}
                      className="rounded-full border border-[#1E2433]/10 bg-[#FAF7F0] px-2 py-0.5 text-[11px] font-bold text-[#1E2433]"
                    >
                      {item.word}{' '}
                      <span className="font-normal text-[#1E2433]/55">
                        ({item.playerName.split(' ')[0]})
                      </span>
                    </span>
                  ))}
                </div>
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
