import confetti from 'canvas-confetti';
import { ArrowLeft, Shield } from 'lucide-react';
import { useCallback, useEffect, useRef } from 'react';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { getBotThinkDelayMs } from '../../utils/botPacing';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { ChitTossBoard } from './components/ChitTossBoard';
import { FinalPodium } from './components/FinalPodium';
import { InvestigationBoard } from './components/InvestigationBoard';
import { RoundTallySheet } from './components/RoundTallySheet';
import { SecretChitCard } from './components/SecretChitCard';
import {
  buildChitDeck,
  computeRoundOutcome,
  createInitialGameState,
  normalizeRolesForPlayers,
  shuffleArray,
} from './engine';
import type { KallanGameState } from './types';

export function KallanumPoliceumGame(_props: GameComponentProps) {
  const {
    room,
    playersList,
    profile,
    isHost,
    mutateRoomState,
    resetScores,
    sendChatMessage,
  } = useRoom();
  const { sound } = useSound();

  const gameState = room?.gameState as KallanGameState | null | undefined;
  const lastPhaseRef = useRef<string | null>(null);
  const lastOutcomeRoundRef = useRef<number>(0);
  const claimLockRef = useRef<number>(0);

  // Reset anti-double-tap chit claim lock on each new round
  useEffect(() => {
    claimLockRef.current = 0;
  }, [gameState?.roundNumber, gameState?.phase]);

  // Play phase-transition sounds and round-win confetti across all clients
  useEffect(() => {
    if (!gameState) return;
    const prevPhase = lastPhaseRef.current;
    lastPhaseRef.current = gameState.phase;

    if (prevPhase && prevPhase !== gameState.phase) {
      if (gameState.phase === 'chit-toss') {
        sound.playPaperRustle();
      } else if (gameState.phase === 'investigation') {
        sound.playPoliceReveal();
      } else if (
        gameState.phase === 'round-result' &&
        gameState.lastOutcome &&
        lastOutcomeRoundRef.current !== gameState.lastOutcome.roundNumber
      ) {
        lastOutcomeRoundRef.current = gameState.lastOutcome.roundNumber;
        if (gameState.lastOutcome.allThievesCaught) {
          sound.playPoliceSiren();
          confetti({
            particleCount: 55,
            spread: 60,
            origin: { y: 0.65 },
            colors: ['#2E6F40', '#E5A93B', '#1D4E89'],
          });
        } else {
          sound.playCatchMiss();
        }
      }
    }
  }, [gameState, sound]);

  const handleClaimChit = useCallback(
    async (chitIndex: number) => {
      if (!gameState || gameState.phase !== 'chit-toss') return;
      if (claimLockRef.current === gameState.roundNumber) return;
      claimLockRef.current = gameState.roundNumber;
      sound.playChitClaim();
      const updated = await mutateRoomState<KallanGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'chit-toss') return null;

        const chits = gs.chits ?? [];
        const alreadyClaimed = chits.some((c) => c.claimedBy === profile.id);
        const target = chits.find((c) => c.chitIndex === chitIndex);
        if (alreadyClaimed || !target || target.claimedBy) return null;

        const nextChits = chits.map((c) =>
          c.chitIndex === chitIndex ? { ...c, claimedBy: profile.id } : c
        );

        const activePlayerIds = Object.keys(curr.players || {});
        const claimedCount = nextChits.filter((c) => Boolean(c.claimedBy)).length;
        const allClaimed =
          nextChits.every((c) => Boolean(c.claimedBy)) ||
          (activePlayerIds.length > 0 && claimedCount >= activePlayerIds.length);
        const policeChit = nextChits.find((c) => c.kind === 'police');

        return {
          ...curr,
          gameState: {
            ...gs,
            chits: nextChits,
            phase: allClaimed ? 'reveal-wait' : 'chit-toss',
            policePlayerId: allClaimed ? policeChit?.claimedBy ?? null : null,
          },
        };
      });
      if (!updated) {
        claimLockRef.current = 0;
      }
    },
    [gameState, mutateRoomState, profile.id, sound]
  );

  const handleRevealPolice = useCallback(async () => {
    await mutateRoomState<KallanGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs || gs.phase !== 'reveal-wait') return null;
      const now = Date.now();
      return {
        ...curr,
        gameState: {
          ...gs,
          phase: 'investigation',
          policeRevealedAt: now,
          investigationEndsAt: now + gs.settings.turnSeconds * 1000,
          selectedSuspectIds: [],
        },
      };
    });
  }, [mutateRoomState]);

  const requiredThiefCount = gameState
    ? Math.max(1, (gameState.chits ?? []).filter((c) => c.kind === 'thief').length)
    : 1;

  const handleToggleSuspect = useCallback(
    async (suspectId: string) => {
      sound.playPop();
      await mutateRoomState<KallanGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'investigation') return null;
        if (suspectId === gs.policePlayerId) return null;

        const needed = Math.max(1, gs.chits.filter((c) => c.kind === 'thief').length);
        const currentSelected = gs.selectedSuspectIds || [];
        let nextSelected: string[];

        if (currentSelected.includes(suspectId)) {
          nextSelected = currentSelected.filter((id) => id !== suspectId);
        } else if (needed === 1) {
          nextSelected = [suspectId];
        } else if (currentSelected.length >= needed) {
          nextSelected = [...currentSelected.slice(1), suspectId];
        } else {
          nextSelected = [...currentSelected, suspectId];
        }

        return {
          ...curr,
          gameState: {
            ...gs,
            selectedSuspectIds: nextSelected,
          },
        };
      });
    },
    [mutateRoomState, sound]
  );

  const resolveRound = useCallback(
    async (accusedIds: string[], timedOut: boolean) => {
      await mutateRoomState<KallanGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'investigation') return null;
        if (timedOut && gs.investigationEndsAt && Date.now() < gs.investigationEndsAt - 500) {
          return null;
        }

        const outcome = computeRoundOutcome(gs, curr.players, accusedIds, timedOut);

        const nextPlayers: Record<string, Player> = {};
        Object.entries(curr.players).forEach(([pid, p]) => {
          const earned = outcome.awardedPoints[pid] ?? 0;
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
            phase: 'round-result',
            lastOutcome: outcome,
            roundHistory: [...(gs.roundHistory || []), outcome],
          },
        };
      });
    },
    [mutateRoomState]
  );

  const handleSubmitAccusation = useCallback(async () => {
    if (!gameState) return;
    await resolveRound(gameState.selectedSuspectIds || [], false);
  }, [gameState, resolveRound]);

  const handleTimeout = useCallback(async () => {
    if (!isHost) return;
    await resolveRound([], true);
  }, [isHost, resolveRound]);

  const handleNextRound = useCallback(async () => {
    sound.playPaperRustle();
    await mutateRoomState<KallanGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs || gs.phase !== 'round-result') return null;

      if (gs.roundNumber >= gs.settings.totalRounds) {
        return {
          ...curr,
          gameState: {
            ...gs,
            phase: 'podium',
          },
        };
      }

      const activeCount = Object.keys(curr.players || {}).length;
      const roles = normalizeRolesForPlayers(
        gs.settings.customRoles,
        activeCount,
        gs.settings.twoThievesMode
      );

      return {
        ...curr,
        gameState: {
          ...gs,
          roundNumber: gs.roundNumber + 1,
          phase: 'chit-toss',
          chits: buildChitDeck(roles),
          policePlayerId: null,
          policeRevealedAt: null,
          investigationEndsAt: null,
          selectedSuspectIds: [],
          lastOutcome: null,
        },
      };
    });
  }, [mutateRoomState, sound]);

  const handlePlayAgain = useCallback(async () => {
    if (!gameState) return;
    sound.playPaperRustle();
    await resetScores();
    await mutateRoomState<KallanGameState>((curr) => {
      const count = Object.keys(curr.players || {}).length;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialGameState(count, gameState.settings),
      };
    });
  }, [gameState, mutateRoomState, resetScores, sound]);

  const handleBackToLobby = useCallback(async () => {
    sound.playPop();
    await mutateRoomState<KallanGameState>((curr) => ({
      ...curr,
      status: 'lobby',
      gameState: null,
    }));
  }, [mutateRoomState, sound]);

  const chitsClaimedCount = (gameState?.chits ?? []).filter((c) => Boolean(c.claimedBy)).length;
  const currentPhase = gameState?.phase ?? null;
  const currentRoundNum = gameState?.roundNumber ?? 0;
  const currentPoliceId = gameState?.policePlayerId ?? null;

  // Host-driven Practice Bot automation with realistic staggered chit grabs & 1.5s–2.5s Police think delay
  useEffect(() => {
    if (!isHost || !room || !currentPhase) return;

    if (currentPhase === 'chit-toss') {
      const claimedIds = new Set(
        (gameState?.chits ?? []).map((c) => c.claimedBy).filter(Boolean) as string[]
      );
      const waitingBots = playersList.filter(
        (p) => p.isBot && !claimedIds.has(p.id)
      );
      if (waitingBots.length === 0) return;

      const botDelayMs = 800 + Math.floor(Math.random() * 850); // 0.8s - 1.65s natural stagger
      const nextBot = waitingBots[0];
      const timer = setTimeout(() => {
        void mutateRoomState<KallanGameState>((curr) => {
          const gs = curr.gameState;
          if (!gs || gs.phase !== 'chit-toss') return null;
          const chits = gs.chits ?? [];
          if (chits.some((c) => c.claimedBy === nextBot.id)) return null;
          const freeChits = chits.filter((c) => !c.claimedBy);
          if (freeChits.length === 0) return null;

          const picked = freeChits[Math.floor(Math.random() * freeChits.length)];
          const nextChits = chits.map((c) =>
            c.chitIndex === picked.chitIndex ? { ...c, claimedBy: nextBot.id } : c
          );
          const activePlayerIds = Object.keys(curr.players || {});
          const claimedCount = nextChits.filter((c) => Boolean(c.claimedBy)).length;
          const allClaimed =
            nextChits.every((c) => Boolean(c.claimedBy)) ||
            (activePlayerIds.length > 0 && claimedCount >= activePlayerIds.length);
          const policeChit = nextChits.find((c) => c.kind === 'police');

          return {
            ...curr,
            gameState: {
              ...gs,
              chits: nextChits,
              phase: allClaimed ? 'reveal-wait' : 'chit-toss',
              policePlayerId: allClaimed ? policeChit?.claimedBy ?? null : null,
            },
          };
        });
      }, botDelayMs);

      return () => clearTimeout(timer);
    }

    if (currentPhase === 'reveal-wait' && currentPoliceId) {
      const police = room.players[currentPoliceId];
      if (police?.isBot) {
        const timer = setTimeout(() => {
          void handleRevealPolice();
        }, 1100 + Math.floor(Math.random() * 500));
        return () => clearTimeout(timer);
      }
    }

    if (currentPhase === 'investigation' && currentPoliceId) {
      const police = room.players[currentPoliceId];
      if (police?.isBot) {
        const thinkMs = 1500 + Math.floor(Math.random() * 1000); // 1.5s - 2.5s realistic Police pause
        const timer = setTimeout(() => {
          const candidates = shuffleArray(
            playersList.filter((p) => p.id !== currentPoliceId)
          );
          const picks = candidates
            .slice(0, requiredThiefCount)
            .map((p) => p.id);
          void resolveRound(picks, false);
        }, thinkMs);
        return () => clearTimeout(timer);
      }

      // Friendly bot chatter once during investigation (does not reset on suspect taps)
      const bots = playersList.filter(
        (p) => p.isBot && p.id !== currentPoliceId
      );
      if (bots.length > 0) {
        const chatTimer = setTimeout(() => {
          const chatterBot = bots[Math.floor(Math.random() * bots.length)];
          const lines = [
            'സത്യമായിട്ടും ഞാനല്ല! 😇',
            'Sathyamayi njan alla! 👀',
            'ഞാൻ പാവമാട്ടോ, ചായ കുടിക്കുവാരുന്നു ☕',
          ];
          void sendChatMessage(
            lines[Math.floor(Math.random() * lines.length)],
            chatterBot
          );
        }, getBotThinkDelayMs(1));
        return () => clearTimeout(chatTimer);
      }
    }
  }, [
    chitsClaimedCount,
    currentPhase,
    currentPoliceId,
    currentRoundNum,
    gameState?.chits,
    handleRevealPolice,
    isHost,
    mutateRoomState,
    playersList,
    requiredThiefCount,
    resolveRound,
    room,
    sendChatMessage,
  ]);

  if (!room || !gameState) {
    return null;
  }

  const myChit = (gameState.chits ?? []).find((c) => c.claimedBy === profile.id);

  return (
    <div className="min-w-0 space-y-4">
      {/* Top Match Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] px-4 py-3 shadow-[0_4px_0_rgba(30,36,51,0.1)]">
        <div className="flex items-center gap-3">
          {isHost ? (
            <button
              type="button"
              onClick={handleBackToLobby}
              className="inline-flex items-center gap-1 rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] px-2.5 py-1.5 text-xs font-bold text-[#1E2433] hover:bg-[#EFE8DA]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Lobby
            </button>
          ) : null}
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-base font-bold text-[#1E2433] sm:text-lg">
                Kallanum Policeum
              </span>
              <span className="rounded-full bg-[#E8F3EB] px-2.5 py-0.5 text-xs font-bold text-[#2E6F40]">
                Round {gameState.roundNumber}/{gameState.settings.totalRounds}
              </span>
            </div>
            <p className="text-[11px] font-medium text-[#1E2433]/60">
              {gameState.settings.twoThievesMode
                ? `Two Thieves Mode • Catch ${requiredThiefCount} Kallans`
                : 'Classic Royal Chit Hunt'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs font-bold text-[#1D4E89]">
          <Shield className="h-4 w-4" />
          <span>Room {room.code}</span>
        </div>
      </div>

      {/* Main Game Stage + Sidebar */}
      {gameState.phase === 'podium' ? (
        <FinalPodium
          playersList={playersList}
          isHost={isHost}
          onPlayAgain={handlePlayAgain}
          onBackToLobby={handleBackToLobby}
        />
      ) : (
        <div className="grid min-w-0 gap-5 lg:grid-cols-[1.55fr_0.95fr]">
          <div className="min-w-0 space-y-4">
            {gameState.phase === 'chit-toss' ? (
              <ChitTossBoard
                chits={gameState.chits}
                players={room.players}
                myPlayerId={profile.id}
                onClaimChit={handleClaimChit}
              />
            ) : null}

            {gameState.phase === 'reveal-wait' ||
            gameState.phase === 'investigation' ? (
              <InvestigationBoard
                phase={gameState.phase}
                playersList={playersList}
                myPlayerId={profile.id}
                myChit={myChit}
                policePlayerId={gameState.policePlayerId}
                requiredThiefCount={requiredThiefCount}
                investigationEndsAt={gameState.investigationEndsAt}
                selectedSuspectIds={gameState.selectedSuspectIds || []}
                onRevealPolice={handleRevealPolice}
                onToggleSuspect={handleToggleSuspect}
                onSubmitAccusation={handleSubmitAccusation}
                onTimeout={handleTimeout}
              />
            ) : null}

            {gameState.phase === 'round-result' && gameState.lastOutcome ? (
              <RoundTallySheet
                outcome={gameState.lastOutcome}
                totalRounds={gameState.settings.totalRounds}
                playersList={playersList}
                isHost={isHost}
                onNextRound={handleNextRound}
              />
            ) : null}

            {/* Secret Peek Card shown privately whenever player has claimed a chit during active play */}
            {myChit && gameState.phase !== 'round-result' ? (
              <SecretChitCard chit={myChit} />
            ) : null}

            <ReactionBar />
          </div>

          <aside className="min-w-0 space-y-4">
            <ScoreboardDrawer />
            <MiniChat compact />
          </aside>
        </div>
      )}
    </div>
  );
}
