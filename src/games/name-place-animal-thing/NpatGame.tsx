import { ArrowLeft, CheckCircle2, Hand, Lock, MessageSquare, Shield, Timer } from 'lucide-react';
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
  const [showDrawer, setShowDrawer] = useState(false);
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
    <div className="space-y-2.5 sm:space-y-4">
      {/* Compact Header for Mobile Zero-Scroll Fit */}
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
              പേര് സ്ഥലം മൃഗം &bull; R{gameState.roundNumber}/{gameState.settings.totalRounds}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {gameState.phase === 'writing' ? (
            <>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#1E2433] bg-[#FDF5E2] font-display text-base font-bold text-[#2E6F40]">
                {gameState.currentLetter}
              </span>
              <span
                className={`inline-flex h-8 items-center gap-1 rounded-xl border-2 border-[#1E2433] px-2.5 font-display text-xs font-bold ${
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
            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4E89]">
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
          <div className="min-w-0 space-y-2.5 sm:space-y-4">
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
              <div className="notebook-paper rounded-2xl border-2 border-[#1E2433] p-2.5 shadow-[0_5px_0_#1E2433] sm:rounded-3xl sm:p-5">
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 pl-6 sm:mb-3 sm:pl-9">
                  <div>
                    <h3 className="font-display text-sm font-bold text-[#1E2433] sm:text-xl">
                      &ldquo;{gameState.currentLetter}&rdquo; അക്ഷരത്തിൽ എഴുതൂ
                    </h3>
                    {stopperName ? (
                      <p className="text-[11px] font-bold text-[#D95D39]">
                        ✋ {stopperName} STOP വിളിച്ചു! വേഗം ലോക്ക് ചെയ്യൂ!
                      </p>
                    ) : null}
                  </div>
                  {isLocked ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F3EB] px-2.5 py-0.5 text-[11px] font-bold text-[#2E6F40]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      ലോക്ക് ചെയ്തു!
                    </span>
                  ) : null}
                </div>

                <div className="space-y-1.5 pl-6 sm:space-y-2.5 sm:pl-9">
                  {NPAT_CATEGORIES.map((cat, idx) => (
                    <div key={cat.key}>
                      <label
                        htmlFor={`npat-${cat.key}`}
                        className="mb-0.5 flex items-center justify-between text-[11px] font-bold text-[#1E2433]/85"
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
                        onFocus={(e) =>
                          e.currentTarget.scrollIntoView({ block: 'center', behavior: 'smooth' })
                        }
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
                        className="min-h-[38px] w-full rounded-xl border-2 border-[#1E2433]/20 bg-white px-3 py-1 font-hand text-lg font-bold text-[#1E2433] outline-none transition focus:border-[#2E6F40] disabled:bg-[#FAF7F0] disabled:opacity-75 sm:min-h-[46px] sm:py-2 sm:text-xl"
                      />
                    </div>
                  ))}

                  <div className="flex flex-row gap-2 pt-1.5">
                    <button
                      type="button"
                      disabled={isLocked}
                      onClick={() => {
                        sound.playChitClaim();
                        navigator.vibrate?.(25);
                        syncDraft(draft, true, false);
                      }}
                      className="btn-tactile flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-2xl border-2 border-[#1E2433] bg-[#1D4E89] px-3 py-2 font-display text-xs font-bold text-white disabled:opacity-50 sm:min-h-[48px] sm:text-sm"
                    >
                      <Lock className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">
                        {isLocked ? 'കാത്തിരിക്കുന്നു...' : 'ലോക്ക് 🔒 (Lock My Sheet)'}
                      </span>
                    </button>

                    {gameState.settings.allowStopButton && !gameState.stoppedByPlayerId ? (
                      <button
                        type="button"
                        disabled={isLocked || !allFourFilled}
                        onClick={() => {
                          sound.playPoliceReveal();
                          navigator.vibrate?.([35, 25, 35]);
                          syncDraft(draft, true, true);
                        }}
                        className="btn-tactile flex min-h-[42px] items-center justify-center gap-1.5 rounded-2xl border-2 border-[#1E2433] bg-[#D95D39] px-3.5 py-2 font-display text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-[48px] sm:px-5 sm:text-sm"
                      >
                        <Hand className="h-3.5 w-3.5 shrink-0" />
                        STOP! (10s)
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

          <aside className={`${showDrawer ? 'block' : 'hidden'} min-w-0 space-y-4 lg:block`}>
            <ScoreboardDrawer />
            <MiniChat compact />
          </aside>
        </div>
      )}
    </div>
  );
}
