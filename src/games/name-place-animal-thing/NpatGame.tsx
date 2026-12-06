import { ArrowLeft, CheckCircle2, Hand, Lock, Shield, Timer } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { getBotThinkDelayMs } from '../../utils/botPacing';
import { FinalPodium } from '../kallanum-policeum/components/FinalPodium';
import { LetterWheel } from './components/LetterWheel';
import { NpatReviewSheet } from './components/NpatReviewSheet';
import { isInNpatDictionary, lookupNpatOnlineFallback } from './dictionary';
import { computeNpatScores, createInitialNpatState, normalizeWordKey, pickRandomLetter } from './engine';
import type { NpatAnswers, NpatCategoryKey, NpatGameState } from './types';
import { NPAT_CATEGORIES, pickBotAnswers } from './wordBank';

const EMPTY_ANSWERS: NpatAnswers = { name: '', place: '', animal: '', thing: '' };

export function NpatGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState, resetScores } = useRoom();
  const { sound } = useSound();

  const gameState = room?.gameState as NpatGameState | null | undefined;
  const [draft, setDraft] = useState<NpatAnswers>(EMPTY_ANSWERS);
  const [secondsLeft, setSecondsLeft] = useState<number>(45);
  const lastRoundKeyRef = useRef<string>('');
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  // Reset local draft cleanly on every new round
  useEffect(() => {
    if (!gameState) return;
    const key = `${gameState.roundNumber}:${gameState.currentLetter}`;
    if (lastRoundKeyRef.current !== key) {
      lastRoundKeyRef.current = key;
      const existing = gameState.submissions?.[profile.id]?.answers;
      setDraft(existing ? { ...existing } : { ...EMPTY_ANSWERS });
    }
  }, [gameState, profile.id]);

  // Host transitions wheel -> writing after 2.3s spin
  useEffect(() => {
    if (!isHost || !gameState || gameState.phase !== 'wheel') return;
    const timer = setTimeout(() => {
      mutateRoomState<NpatGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'wheel') return null;
        const now = Date.now();
        return {
          ...curr,
          gameState: {
            ...gs,
            phase: 'writing',
            roundStartedAt: now,
            roundEndsAt: now + (gs.settings?.roundSeconds ?? 45) * 1000,
          },
        };
      });
    }, 2300);
    return () => clearTimeout(timer);
  }, [gameState, isHost, mutateRoomState]);

  // Sync draft to room periodically while typing so nothing is lost on bell
  const syncDraft = useCallback(
    async (answersToSync: NpatAnswers, lock = false, triggerStop = false) => {
      await mutateRoomState<NpatGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'writing') return null;
        const prevSub = gs.submissions?.[profile.id];
        const nextLocked = lock || Boolean(prevSub?.locked);
        const now = Date.now();

        let nextEndsAt = gs.roundEndsAt;
        let nextStoppedBy = gs.stoppedByPlayerId;
        if (triggerStop && gs.settings.allowStopButton && !gs.stoppedByPlayerId) {
          nextStoppedBy = profile.id;
          nextEndsAt = Math.min(gs.roundEndsAt ?? now + 10000, now + 10000);
        }

        const nextSubs = {
          ...(gs.submissions || {}),
          [profile.id]: {
            answers: answersToSync,
            locked: nextLocked,
            submittedAt: nextLocked ? now : prevSub?.submittedAt ?? null,
          },
        };

        const playerIds = Object.keys(curr.players || {});
        const allLocked =
          playerIds.length > 0 && playerIds.every((pid) => nextSubs[pid]?.locked);

        return {
          ...curr,
          gameState: {
            ...gs,
            submissions: nextSubs,
            roundEndsAt: nextEndsAt,
            stoppedByPlayerId: nextStoppedBy,
            phase: allLocked ? 'review' : 'writing',
          },
        };
      });
    },
    [mutateRoomState, profile.id]
  );

  const npatPhase = gameState?.phase ?? null;
  const isMySubLocked = Boolean(gameState?.submissions?.[profile.id]?.locked);
  const firstPendingBotId = npatPhase === 'writing'
    ? playersList.find((p) => p.isBot && !gameState?.submissions?.[p.id]?.locked)?.id ?? null
    : null;
  const firstPendingBotIdx = firstPendingBotId
    ? playersList.findIndex((p) => p.id === firstPendingBotId)
    : -1;
  const npatLetter = gameState?.currentLetter || 'A';
  const npatScriptMode = gameState?.settings?.scriptMode ?? 'english';

  // Debounced autosave of draft while writing
  useEffect(() => {
    if (npatPhase !== 'writing' || isMySubLocked) return;
    const t = setTimeout(() => {
      syncDraft(draft, false, false);
    }, 450);
    return () => clearTimeout(t);
  }, [draft, isMySubLocked, npatPhase, syncDraft]);

  // Host handles Practice Bots during writing with staggered 2.0-3.5s pacing
  useEffect(() => {
    if (!isHost || npatPhase !== 'writing' || !firstPendingBotId) return;
    const delay = getBotThinkDelayMs(Math.max(0, firstPendingBotIdx));

    const timer = setTimeout(() => {
      mutateRoomState<NpatGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'writing') return null;
        if (gs.submissions?.[firstPendingBotId]?.locked) return null;

        const answers = pickBotAnswers(
          gs.currentLetter || npatLetter,
          gs.settings?.scriptMode ?? npatScriptMode
        );
        const nextSubs = {
          ...(gs.submissions || {}),
          [firstPendingBotId]: {
            answers,
            locked: true,
            submittedAt: Date.now(),
          },
        };

        const playerIds = Object.keys(curr.players || {});
        const allLocked =
          playerIds.length > 0 && playerIds.every((pid) => nextSubs[pid]?.locked);

        return {
          ...curr,
          gameState: {
            ...gs,
            submissions: nextSubs,
            phase: allLocked ? 'review' : 'writing',
          },
        };
      });
    }, delay);

    return () => clearTimeout(timer);
  }, [firstPendingBotId, firstPendingBotIdx, isHost, mutateRoomState, npatLetter, npatPhase, npatScriptMode]);

  // Countdown timer & Host auto-transition to review when time expires
  useEffect(() => {
    if (!gameState || gameState.phase !== 'writing' || !gameState.roundEndsAt) return;

    const tick = () => {
      const rem = Math.max(0, Math.ceil((gameState.roundEndsAt! - Date.now()) / 1000));
      setSecondsLeft(rem);

      if (rem <= 0 && isHost) {
        mutateRoomState<NpatGameState>((curr) => {
          const gs = curr.gameState;
          if (!gs || gs.phase !== 'writing') return null;
          if (gs.roundEndsAt && Date.now() < gs.roundEndsAt - 300) return null;
          const prevSub = gs.submissions?.[profile.id];
          const nextSubs = {
            ...(gs.submissions || {}),
            ...(prevSub
              ? {}
              : {
                  [profile.id]: {
                    answers: draft,
                    locked: true,
                    submittedAt: Date.now(),
                  },
                }),
          };
          return {
            ...curr,
            gameState: {
              ...gs,
              submissions: nextSubs,
              phase: 'review',
            },
          };
        });
      }
    };

    tick();
    const interval = setInterval(tick, 300);
    return () => clearInterval(interval);
  }, [draft, gameState, isHost, mutateRoomState, profile.id]);

  // Optional online Wikipedia lookup fallback when entering review for obscure real words
  useEffect(() => {
    if (!isHost || !gameState || gameState.phase !== 'review') return;
    if ((gameState.settings?.scriptMode ?? 'english') !== 'english') return;

    let active = true;
    const checks: Array<{ key: string; word: string; cat: NpatCategoryKey }> = [];
    const letter = gameState.currentLetter || 'A';

    Object.values(gameState.submissions || {}).forEach((sub) => {
      NPAT_CATEGORIES.forEach(({ key }) => {
        const word = (sub?.answers?.[key] || '').trim();
        if (word.length < 3) return;
        const norm = normalizeWordKey(word);
        const cacheKey = `${key}:${norm}`;
        if (gameState.onlineValidated?.[cacheKey] !== undefined) return;
        if (isInNpatDictionary(word, letter, key, 'english')) return;
        checks.push({ key: cacheKey, word, cat: key });
      });
    });

    if (checks.length === 0) return;

    Promise.all(
      checks.slice(0, 8).map(async (item) => {
        const ok = await lookupNpatOnlineFallback(item.word, letter, item.cat, 'english');
        return { key: item.key, ok };
      })
    ).then((results) => {
      if (!active) return;
      const validHits = results.filter((r) => r.ok);
      if (validHits.length === 0) return;
      void mutateRoomState<NpatGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'review') return null;
        const nextOnline = { ...(gs.onlineValidated || {}) };
        validHits.forEach((h) => {
          nextOnline[h.key] = true;
        });
        return {
          ...curr,
          gameState: {
            ...gs,
            onlineValidated: nextOnline,
          },
        };
      });
    });

    return () => {
      active = false;
    };
  }, [gameState, isHost, mutateRoomState]);

  const handleToggleValid = useCallback(
    async (playerId: string, category: NpatCategoryKey, nextValid: boolean) => {
      await mutateRoomState<NpatGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'review') return null;
        return {
          ...curr,
          gameState: {
            ...gs,
            peerOverrides: {
              ...(gs.peerOverrides || {}),
              [`${playerId}:${category}`]: nextValid,
            },
          },
        };
      });
    },
    [mutateRoomState]
  );

  const handleConfirmNext = useCallback(async () => {
    sound.playPaperRustle();
    await mutateRoomState<NpatGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs || gs.phase !== 'review') return null;

      const outcome = computeNpatScores(gs, curr.players || {});
      const nextPlayers: Record<string, Player> = {};
      Object.entries(curr.players || {}).forEach(([pid, p]) => {
        const pts = outcome.awardedPoints[pid] ?? 0;
        nextPlayers[pid] = {
          ...p,
          score: (p.score || 0) + pts,
          roundScores: [...(p.roundScores || []), pts],
        };
      });

      const totalRounds = gs.settings?.totalRounds ?? 5;
      if (gs.roundNumber >= totalRounds) {
        return {
          ...curr,
          players: nextPlayers,
          gameState: {
            ...gs,
            phase: 'podium',
            lastOutcome: outcome,
          },
        };
      }

      const used = gs.usedLetters || [];
      const nextLetter = pickRandomLetter(gs.settings?.scriptMode ?? 'english', used);
      return {
        ...curr,
        players: nextPlayers,
        gameState: {
          ...gs,
          roundNumber: gs.roundNumber + 1,
          phase: 'wheel',
          currentLetter: nextLetter,
          usedLetters: [...used, nextLetter],
          wheelStartedAt: Date.now(),
          roundStartedAt: null,
          roundEndsAt: null,
          stoppedByPlayerId: null,
          submissions: {},
          peerOverrides: {},
          lastOutcome: outcome,
        },
      };
    });
  }, [mutateRoomState, sound]);

  const handlePlayAgain = useCallback(async () => {
    if (!gameState) return;
    sound.playPaperRustle();
    await resetScores();
    await mutateRoomState<NpatGameState>((curr) => ({
      ...curr,
      status: 'playing',
      gameState: createInitialNpatState(gameState.settings),
    }));
  }, [gameState, mutateRoomState, resetScores, sound]);

  const handleBackToLobby = useCallback(async () => {
    sound.playPop();
    await mutateRoomState<NpatGameState>((curr) => ({
      ...curr,
      status: 'lobby',
      gameState: null,
    }));
  }, [mutateRoomState, sound]);

  if (!room || !gameState) return null;

  const isLocked = Boolean(gameState.submissions?.[profile.id]?.locked);
  const allFourFilled = NPAT_CATEGORIES.every((c) => draft[c.key].trim().length > 0);
  const stopperName = gameState.stoppedByPlayerId
    ? room.players[gameState.stoppedByPlayerId]?.name
    : null;

  return (
    <div className="space-y-4">
      {/* Sticky Compact Header for Mobile Keyboard Visibility */}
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
              Name Place Animal Thing
            </p>
            <p className="text-[11px] font-semibold text-[#1E2433]/60">
              Round {gameState.roundNumber}/{gameState.settings.totalRounds}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {gameState.phase === 'writing' ? (
            <>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#1E2433] bg-[#FDF5E2] font-display text-xl font-bold text-[#2E6F40]">
                {gameState.currentLetter}
              </span>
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
            {gameState.phase === 'wheel' ? (
              <LetterWheel
                key={`${gameState.roundNumber}:${gameState.currentLetter}`}
                targetLetter={gameState.currentLetter}
                scriptMode={gameState.settings.scriptMode}
                roundNumber={gameState.roundNumber}
                totalRounds={gameState.settings.totalRounds}
              />
            ) : null}

            {gameState.phase === 'writing' ? (
              <div className="notebook-paper rounded-3xl border-2 border-[#1E2433] p-4 shadow-[0_6px_0_#1E2433] sm:p-6">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 pl-9 sm:pl-10">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#1E2433] sm:text-xl">
                      Fill starting with &ldquo;{gameState.currentLetter}&rdquo;
                    </h3>
                    {stopperName ? (
                      <p className="text-xs font-bold text-[#D95D39]">
                        ✋ {stopperName} hit STOP! Hurry — final seconds!
                      </p>
                    ) : null}
                  </div>
                  {isLocked ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F3EB] px-3 py-1 text-xs font-bold text-[#2E6F40]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Locked!
                    </span>
                  ) : null}
                </div>

                <div className="space-y-3 pl-9 sm:pl-10">
                  {NPAT_CATEGORIES.map((cat, idx) => (
                    <div key={cat.key}>
                      <label
                        htmlFor={`npat-${cat.key}`}
                        className="mb-1 flex items-center justify-between text-xs font-bold text-[#1E2433]/80"
                      >
                        <span>
                          {cat.emoji} {cat.label}{' '}
                          <span className="font-ml text-[#2E6F40]">({cat.malayalamLabel})</span>
                        </span>
                      </label>
                      <input
                        ref={(el) => {
                          inputRefs.current[idx] = el;
                        }}
                        id={`npat-${cat.key}`}
                        type="text"
                        disabled={isLocked}
                        enterKeyHint={idx < 3 ? 'next' : 'done'}
                        value={draft[cat.key]}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, [cat.key]: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && idx < 3) {
                            e.preventDefault();
                            inputRefs.current[idx + 1]?.focus();
                          }
                        }}
                        placeholder={
                          gameState.settings.scriptMode === 'malayalam'
                            ? cat.placeholderMl
                            : cat.placeholderEn
                        }
                        className="min-h-[48px] w-full rounded-xl border-2 border-[#1E2433]/20 bg-white px-3.5 py-2.5 font-hand text-xl font-bold text-[#1E2433] outline-none transition focus:border-[#2E6F40] disabled:bg-[#FAF7F0] disabled:opacity-75"
                      />
                    </div>
                  ))}

                  <div className="flex flex-col gap-2.5 pt-2 sm:flex-row">
                    <button
                      type="button"
                      disabled={isLocked}
                      onClick={() => {
                        sound.playChitClaim();
                        syncDraft(draft, true, false);
                      }}
                      className="btn-tactile flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#1D4E89] px-5 py-3 font-display text-sm font-bold text-white disabled:opacity-50"
                    >
                      <Lock className="h-4 w-4" />
                      {isLocked ? 'Waiting for Others...' : 'Lock My Sheet'}
                    </button>

                    {gameState.settings.allowStopButton && !gameState.stoppedByPlayerId ? (
                      <button
                        type="button"
                        disabled={isLocked || !allFourFilled}
                        onClick={() => {
                          sound.playPoliceReveal();
                          syncDraft(draft, true, true);
                        }}
                        className="btn-tactile flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#D95D39] px-5 py-3 font-display text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <Hand className="h-4 w-4" />
                        STOP! (10s Bell)
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            ) : null}

            {gameState.phase === 'review' ? (
              <NpatReviewSheet
                gameState={gameState}
                players={room.players || {}}
                playersList={playersList}
                isHost={isHost}
                onToggleValid={handleToggleValid}
                onConfirmNext={handleConfirmNext}
              />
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
