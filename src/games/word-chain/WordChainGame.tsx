import confetti from 'canvas-confetti';
import { ArrowLeft, Heart, Send, Shield, Timer } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { getBotThinkDelayMs } from '../../utils/botPacing';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { getAvatarMeta } from '../../utils/avatars';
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

  const gameState = room?.gameState as WordChainGameState | null | undefined;
  const [wordInput, setWordInput] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(15);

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
          const pts = 10 + Math.min(15, res.state.chainHistory.length);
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
      } else {
        sound.playPop();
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
        mutateRoomState<WordChainGameState>((curr) => {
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
    const activeId = gameState.turnOrder[gameState.currentTurnIndex];
    const activeBot = room.players[activeId];
    if (!activeBot?.isBot) return;

    const delay = getBotThinkDelayMs(gameState.currentTurnIndex);
    const t = setTimeout(() => {
      const word = pickWordChainBotWord(gameState.requiredLetter, gameState.usedWords);
      if (word) {
        handleSubmitWord(word, activeBot);
      }
    }, delay);

    return () => clearTimeout(t);
  }, [gameState, handleSubmitWord, isHost, room]);

  useEffect(() => {
    if (gameState?.phase === 'podium') {
      sound.playFanfare();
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

  const activeId = gameState.turnOrder[gameState.currentTurnIndex];
  const isMyTurn = gameState.phase === 'playing' && activeId === profile.id;
  const activePlayer = room.players[activeId];

  const onFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!wordInput.trim() || !isMyTurn) return;
    handleSubmitWord(wordInput);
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
              Word Chain (Anthakshari)
            </p>
            <p className="text-[11px] font-semibold text-[#1E2433]/60">
              Chain Length: {(gameState.chainHistory ?? []).length + 1} words
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {gameState.phase === 'playing' ? (
            <>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#1E2433] bg-[#FDF5E2] font-display text-xl font-bold text-[#D95D39]">
                {gameState.requiredLetter}
              </span>
              <span
                className={`inline-flex h-10 items-center gap-1 rounded-xl border-2 border-[#1E2433] px-3 font-display text-sm font-bold ${
                  secondsLeft <= 5
                    ? 'animate-pulse bg-[#D95D39] text-white'
                    : 'bg-[#E7F0FA] text-[#1D4E89]'
                }`}
              >
                <Timer className="h-4 w-4" />
                {secondsLeft}s
              </span>
            </>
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
            {/* Player Lives Strip */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {gameState.turnOrder.map((pid) => {
                const p = room.players[pid];
                if (!p) return null;
                const hearts = gameState.lives[pid] ?? 0;
                const isTurn = pid === activeId;
                const eliminated = hearts <= 0;

                return (
                  <div
                    key={pid}
                    className={`rounded-2xl border-2 px-3 py-2 transition ${
                      eliminated
                        ? 'border-[#1E2433]/10 bg-[#FAF7F0]/50 opacity-50'
                        : isTurn
                          ? 'border-[#1E2433] bg-[#FFFDF8] shadow-[0_4px_0_#1E2433] -translate-y-0.5'
                          : 'border-[#1E2433]/15 bg-[#FAF7F0]/80'
                    }`}
                  >
                    <p className="truncate font-display text-xs font-bold text-[#1E2433]">
                      {getAvatarMeta(p.avatar).emoji} {p.name}
                    </p>
                    <div className="mt-1 flex items-center gap-0.5">
                      {Array.from({ length: gameState.settings.startingLives }).map((_, idx) => (
                        <Heart
                          key={idx}
                          className={`h-3.5 w-3.5 ${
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
            <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 text-center shadow-[0_8px_0_#1E2433] sm:p-6">
              <p className="text-xs font-bold uppercase tracking-wider text-[#1E2433]/55">
                Current Word
              </p>
              <div className="mt-1 flex items-center justify-center gap-1 font-display text-3xl font-bold tracking-wider text-[#1E2433] sm:text-4xl">
                <span>{gameState.currentWord.slice(0, -1)}</span>
                <span className="rounded-xl bg-[#FDF5E2] px-2.5 py-0.5 text-[#D95D39] ring-2 ring-[#D95D39]">
                  {gameState.requiredLetter}
                </span>
              </div>
              {gameState.lastEventMessage ? (
                <p className="mt-2 text-xs font-semibold text-[#1D4E89]">
                  {gameState.lastEventMessage}
                </p>
              ) : null}

              {/* Word Input Bar */}
              <div className="mt-5">
                {isMyTurn ? (
                  <form onSubmit={onFormSubmit} className="space-y-2">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={wordInput}
                        onChange={(e) => {
                          setLocalError(null);
                          setWordInput(e.target.value);
                        }}
                        enterKeyHint="send"
                        autoFocus
                        placeholder={`Type a word starting with "${gameState.requiredLetter}"...`}
                        className="min-h-[50px] flex-1 rounded-xl border-2 border-[#2E6F40] bg-white px-4 font-display text-base font-bold uppercase text-[#1E2433] outline-none"
                      />
                      <button
                        type="submit"
                        className="btn-tactile inline-flex min-h-[50px] items-center gap-1.5 rounded-xl border-2 border-[#1E2433] bg-[#2E6F40] px-5 font-display text-sm font-bold text-white"
                      >
                        <Send className="h-4 w-4" />
                        Play
                      </button>
                    </div>
                    {localError ? (
                      <p className="rounded-xl bg-[#FCECE7] px-3 py-1.5 text-xs font-bold text-[#D95D39]">
                        {localError}
                      </p>
                    ) : null}
                  </form>
                ) : (
                  <div className="rounded-2xl bg-[#E7F0FA] px-4 py-3 text-xs font-bold text-[#1D4E89]">
                    ⏳ Waiting for {activePlayer?.name || 'Player'} to play a &ldquo;
                    {gameState.requiredLetter}&rdquo; word...
                  </div>
                )}
              </div>
            </div>

            {/* Chain History Pills */}
            {(gameState.chainHistory ?? []).length > 0 ? (
              <div className="rounded-2xl border border-[#1E2433]/15 bg-[#FFFDF8] p-3.5">
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#1E2433]/60">
                  Recent Chain
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(gameState.chainHistory ?? []).slice(-14).map((item, idx) => (
                    <span
                      key={`${item.word}-${idx}`}
                      className="rounded-full border border-[#1E2433]/10 bg-[#FAF7F0] px-2.5 py-1 text-xs font-bold text-[#1E2433]"
                    >
                      {item.word}{' '}
                      <span className="font-normal text-[#1E2433]/55">({item.playerName})</span>
                    </span>
                  ))}
                </div>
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
