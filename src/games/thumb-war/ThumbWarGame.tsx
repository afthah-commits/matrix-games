import confetti from 'canvas-confetti';
import { ArrowLeft, ArrowRight, Crown, Eye, RotateCcw, Shield, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { getBotThinkDelayMs } from '../../utils/botPacing';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { rotateQueueForNextMatch } from '../hand-cricket/engine';
import { ThumbArena } from './components/ThumbArena';
import {
  applyThumbDodge,
  applyThumbEscapeTap,
  applyThumbStrike,
  createInitialThumbWarState,
  getEffectivePosture,
  resolvePinWin,
} from './engine';
import type { ThumbWarGameState } from './types';

export function ThumbWarGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();

  const gameState = room?.gameState as ThumbWarGameState | null | undefined;
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Tick local clock for smooth posture expiry & pin-hold progress bar
  useEffect(() => {
    if (!gameState || (gameState.phase !== 'duel' && gameState.phase !== 'pin-hold')) return;
    const interval = setInterval(() => setNowMs(Date.now()), 80);
    return () => clearInterval(interval);
  }, [gameState]);

  // Host resolves pin-hold timer completion
  useEffect(() => {
    if (!isHost || !room || !gameState || gameState.phase !== 'pin-hold' || !gameState.pinEndsAt) {
      return;
    }
    const delay = Math.max(0, gameState.pinEndsAt - Date.now());
    const t = setTimeout(() => {
      mutateRoomState<ThumbWarGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'pin-hold' || !gs.pinnerId) return null;
        const pinnerName = curr.players[gs.pinnerId]?.name || 'Winner';
        const nextGs = resolvePinWin(gs, pinnerName);

        const nextPlayers: Record<string, Player> = { ...curr.players };
        if (nextPlayers[gs.pinnerId]) {
          nextPlayers[gs.pinnerId] = {
            ...nextPlayers[gs.pinnerId],
            score: (nextPlayers[gs.pinnerId].score || 0) + 50,
            roundScores: [...(nextPlayers[gs.pinnerId].roundScores || []), 50],
          };
        }

        return {
          ...curr,
          players: nextPlayers,
          gameState: nextGs,
        };
      });
      sound.playFanfare();
      confetti({ particleCount: 75, spread: 65, origin: { y: 0.6 } });
    }, delay);

    return () => clearTimeout(t);
  }, [gameState, isHost, mutateRoomState, room, sound]);

  const handleDodge = useCallback(
    async (actor?: Player) => {
      const p = actor ?? room?.players?.[profile.id];
      if (!p) return;
      sound.playPop();
      await mutateRoomState<ThumbWarGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs) return null;
        const nextGs = applyThumbDodge(gs, p.id, p.name);
        return nextGs ? { ...curr, gameState: nextGs } : null;
      });
    },
    [mutateRoomState, profile.id, room?.players, sound]
  );

  const handleStrike = useCallback(
    async (actor?: Player) => {
      const p = actor ?? room?.players?.[profile.id];
      if (!p) return;
      let outcome: 'pinned' | 'whiff' | null = null;
      await mutateRoomState<ThumbWarGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs) return null;
        const res = applyThumbStrike(gs, p.id, p.name);
        if (!res) return null;
        outcome = res.outcome;
        return { ...curr, gameState: res.nextState };
      });
      if (outcome === 'pinned') sound.playPinStrike();
      else if (outcome === 'whiff') sound.playCatchMiss();
    },
    [mutateRoomState, profile.id, room?.players, sound]
  );

  const handleEscapeTap = useCallback(
    async (actor?: Player) => {
      const p = actor ?? room?.players?.[profile.id];
      if (!p) return;
      sound.playPop();
      await mutateRoomState<ThumbWarGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs) return null;
        const nextGs = applyThumbEscapeTap(gs, p.id, p.name);
        return nextGs ? { ...curr, gameState: nextGs } : null;
      });
    },
    [mutateRoomState, profile.id, room?.players, sound]
  );

  // Bot actions (executed by Host)
  useEffect(() => {
    if (!isHost || !room || !gameState) return;
    const [p1Id, p2Id] = gameState.rotationOrder;
    const bots = [room.players[p1Id], room.players[p2Id]].filter((p) => p?.isBot);
    if (bots.length === 0) return;

    if (gameState.phase === 'duel') {
      const t = setTimeout(() => {
        const bot = bots[Math.floor(Math.random() * bots.length)];
        if (Math.random() < 0.42) handleDodge(bot);
        else handleStrike(bot);
      }, getBotThinkDelayMs(0));
      return () => clearTimeout(t);
    }

    if (gameState.phase === 'pin-hold' && gameState.pinnedId) {
      const pinnedBot = room.players[gameState.pinnedId];
      if (pinnedBot?.isBot) {
        const interval = setInterval(() => {
          handleEscapeTap(pinnedBot);
        }, 420);
        return () => clearInterval(interval);
      }
    }
  }, [gameState, handleDodge, handleEscapeTap, handleStrike, isHost, room]);

  const handleNextRound = useCallback(async () => {
    sound.playPaperRustle();
    await mutateRoomState<ThumbWarGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs || gs.phase !== 'round-win') return null;
      const [p1, p2] = gs.rotationOrder;
      return {
        ...curr,
        gameState: {
          ...gs,
          phase: 'duel',
          roundNumber: gs.roundNumber + 1,
          thumbs: {
            [p1]: { posture: 'ready', postureUntil: 0 },
            [p2]: { posture: 'ready', postureUntil: 0 },
          },
          pinnerId: null,
          pinnedId: null,
          pinStartedAt: null,
          pinEndsAt: null,
          escapeProgress: 0,
          lastRoundWinner: null,
          statusBanner: 'Next Round! Lock thumbs!',
        },
      };
    });
  }, [mutateRoomState, sound]);

  const handleNextMatch = useCallback(
    async (rotateSpectators: boolean) => {
      if (!gameState) return;
      sound.playPaperRustle();
      await mutateRoomState<ThumbWarGameState>((curr) => {
        const orderedIds = (Object.values(curr.players || {}) as Player[])
          .sort((a, b) => a.joinedAt - b.joinedAt)
          .map((p) => p.id);

        const currentOrder = gameState.rotationOrder.filter((id) => orderedIds.includes(id));
        orderedIds.forEach((id) => {
          if (!currentOrder.includes(id)) currentOrder.push(id);
        });

        const nextOrder = rotateSpectators
          ? rotateQueueForNextMatch(currentOrder, gameState.matchWinner)
          : currentOrder;

        return {
          ...curr,
          gameState: createInitialThumbWarState(
            playersList,
            gameState.settings,
            nextOrder
          ),
        };
      });
    },
    [gameState, mutateRoomState, playersList, sound]
  );

  const handleBackToLobby = useCallback(async () => {
    sound.playPop();
    await mutateRoomState<ThumbWarGameState>((curr) => ({
      ...curr,
      status: 'lobby',
      gameState: null,
    }));
  }, [mutateRoomState, sound]);

  if (!room || !gameState) return null;

  const [p1Id, p2Id, ...spectatorIds] = gameState.rotationOrder;
  const p1 = room.players[p1Id];
  const p2 = room.players[p2Id];
  const isDuelist = profile.id === p1Id || profile.id === p2Id;

  const p1Posture = getEffectivePosture(gameState.thumbs[p1Id], nowMs);
  const p2Posture = getEffectivePosture(gameState.thumbs[p2Id], nowMs);
  const myPosture = getEffectivePosture(gameState.thumbs[profile.id], nowMs);

  const pinProgress =
    gameState.phase === 'pin-hold' && gameState.pinStartedAt && gameState.pinEndsAt
      ? Math.min(
          100,
          Math.max(
            0,
            ((nowMs - gameState.pinStartedAt) /
              Math.max(1, gameState.pinEndsAt - gameState.pinStartedAt)) *
              100
          )
        )
      : 0;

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
              Thumb War (Round {gameState.roundNumber}/{gameState.settings.bestOf})
            </p>
            <p className="text-[11px] font-semibold text-[#1E2433]/60">
              {gameState.statusBanner}
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4E89]">
          <Shield className="h-4 w-4" />
          {room.code}
        </span>
      </div>

      {spectatorIds.length > 0 ? (
        <div className="flex items-center gap-2 rounded-2xl border border-[#1D4E89]/25 bg-[#E7F0FA]/70 px-4 py-2 text-xs font-semibold text-[#1D4E89]">
          <Eye className="h-4 w-4 shrink-0" />
          <span>
            Spectators ({spectatorIds.length}):{' '}
            {spectatorIds.map((id) => room.players[id]?.name).filter(Boolean).join(', ')}
          </span>
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[1.55fr_0.95fr]">
        <div className="space-y-4">
          <ThumbArena
            p1Name={p1?.name || 'Player 1'}
            p2Name={p2?.name || 'Player 2'}
            p1Wins={gameState.p1Wins}
            p2Wins={gameState.p2Wins}
            p1Posture={p1Posture}
            p2Posture={p2Posture}
            pinProgress={pinProgress}
            escapeProgress={gameState.escapeProgress}
            isPinHold={gameState.phase === 'pin-hold'}
          />

          {/* Mobile Control Pad */}
          {gameState.phase === 'duel' ? (
            isDuelist ? (
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={myPosture === 'exposed'}
                  onClick={() => handleDodge()}
                  className="btn-tactile min-h-[68px] rounded-2xl border-2 border-[#1E2433] bg-[#1D4E89] font-display text-base font-bold text-white disabled:opacity-50"
                >
                  🛡️ DODGE / POP UP
                </button>
                <button
                  type="button"
                  disabled={myPosture === 'exposed'}
                  onClick={() => handleStrike()}
                  className="btn-tactile min-h-[68px] rounded-2xl border-2 border-[#1E2433] bg-[#D95D39] font-display text-base font-bold text-white disabled:opacity-50"
                >
                  👇 STRIKE / PIN!
                </button>
              </div>
            ) : (
              <div className="rounded-2xl bg-[#E7F0FA] p-4 text-center text-xs font-bold text-[#1D4E89]">
                🍿 Spectating Thumb War — cheer on your favorite!
              </div>
            )
          ) : null}

          {gameState.phase === 'pin-hold' ? (
            profile.id === gameState.pinnedId ? (
              <button
                type="button"
                onClick={() => handleEscapeTap()}
                className="btn-tactile flex min-h-[76px] w-full animate-pulse items-center justify-center rounded-3xl border-2 border-[#1E2433] bg-[#2E6F40] font-display text-2xl font-bold text-white shadow-[0_6px_0_#1E2433]"
              >
                💨 TAP FAST TO ESCAPE!
              </button>
            ) : (
              <div className="rounded-2xl border-2 border-[#D95D39] bg-[#FCECE7] p-4 text-center font-display text-base font-bold text-[#D95D39]">
                {profile.id === gameState.pinnerId
                  ? '🔥 HOLDING THE PIN! 1... 2... 3...!'
                  : `🔥 ${room.players[gameState.pinnerId || '']?.name} is holding the pin!`}
              </div>
            )
          ) : null}

          {gameState.phase === 'round-win' || gameState.phase === 'match-win' ? (
            <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-6 text-center shadow-[0_8px_0_#1E2433]">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF5E2] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#9B6B0D]">
                <Crown className="h-3.5 w-3.5" />
                {gameState.phase === 'match-win' ? 'Thumb War Champion' : `Round ${gameState.roundNumber}`}
              </div>
              <h3 className="font-display mt-2 text-2xl font-bold text-[#1E2433] sm:text-3xl">
                {room.players[gameState.lastRoundWinner || '']?.name || 'Winner'} Pinned the Bench!
              </h3>

              {isHost ? (
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  {gameState.phase === 'round-win' ? (
                    <button
                      type="button"
                      onClick={handleNextRound}
                      className="btn-tactile inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] px-6 py-3 font-display text-sm font-bold text-white"
                    >
                      Next Round
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  ) : (
                    <>
                      {playersList.length > 2 ? (
                        <button
                          type="button"
                          onClick={() => handleNextMatch(true)}
                          className="btn-tactile inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] px-5 py-3 font-display text-sm font-bold text-white"
                        >
                          <Users className="h-4 w-4" />
                          Next Match (Rotate Spectator)
                        </button>
                      ) : null}
                      <button
                        type="button"
                        data-testid="instant-rematch-btn"
                        onClick={() => handleNextMatch(false)}
                        className="btn-tactile inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#1D4E89] px-5 py-3 font-display text-sm font-bold text-white"
                      >
                        <RotateCcw className="h-4 w-4" />
                        വീണ്ടും കളിക്കാം 🔁 (Rematch)
                      </button>
                      <button
                        type="button"
                        onClick={handleBackToLobby}
                        className="btn-tactile inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#FAF7F0] px-5 py-3 font-display text-sm font-bold text-[#1E2433]"
                      >
                        Back to Lobby
                      </button>
                    </>
                  )}
                </div>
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
    </div>
  );
}
