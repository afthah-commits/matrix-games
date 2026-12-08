import confetti from 'canvas-confetti';
import { ArrowLeft, ArrowRight, Crown, Eye, MessageSquare, RotateCcw, Shield, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { BoardThemeButton } from '../../components/room/BoardThemeButton';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { useBoardTheme } from '../../utils/boardThemes';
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
  const { themeId, theme, cycleTheme } = useBoardTheme();

  const gameState = room?.gameState as ThumbWarGameState | null | undefined;
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [showDrawer, setShowDrawer] = useState(false);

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
      void mutateRoomState<ThumbWarGameState>((curr) => {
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
      navigator.vibrate?.([40, 25, 65]);
      confetti({ particleCount: 75, spread: 65, origin: { y: 0.6 } });
    }, delay);

    return () => clearTimeout(t);
  }, [gameState, isHost, mutateRoomState, room, sound]);

  const handleDodge = useCallback(
    async (actor?: Player) => {
      const p = actor ?? room?.players?.[profile.id];
      if (!p) return;
      sound.playPop();
      if (!actor) navigator.vibrate?.(15);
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
      if (outcome === 'pinned') {
        sound.playPinStrike();
        if (!actor) navigator.vibrate?.(35);
      } else if (outcome === 'whiff') {
        sound.playCatchMiss();
      }
    },
    [mutateRoomState, profile.id, room?.players, sound]
  );

  const handleEscapeTap = useCallback(
    async (actor?: Player) => {
      const p = actor ?? room?.players?.[profile.id];
      if (!p) return;
      sound.playPop();
      if (!actor) navigator.vibrate?.(12);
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
    const [p1Id, p2Id] = gameState.rotationOrder || [];
    const bots = [room.players[p1Id], room.players[p2Id]].filter((p) => p?.isBot);
    if (bots.length === 0) return;

    if (gameState.phase === 'duel') {
      const delayMs = 1050 + ((gameState.roundNumber ?? 1) % 3) * 180;
      const t = setTimeout(() => {
        const bot = bots[Math.floor(Math.random() * bots.length)];
        if (Math.random() < 0.42) void handleDodge(bot);
        else void handleStrike(bot);
      }, delayMs);
      return () => clearTimeout(t);
    }

    if (gameState.phase === 'pin-hold' && gameState.pinnedId) {
      const pinnedBot = room.players[gameState.pinnedId];
      if (pinnedBot?.isBot) {
        const interval = setInterval(() => {
          void handleEscapeTap(pinnedBot);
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
      const [p1 = '', p2 = ''] = gs.rotationOrder || [];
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
          statusBanner: 'അടുത്ത റൗണ്ട്! വിരലുകൾ കൊരുക്കൂ!',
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

        const currentOrder = (gameState.rotationOrder || []).filter((id) =>
          orderedIds.includes(id)
        );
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

  const rotationOrder = gameState.rotationOrder || [];
  const [p1Id, p2Id, ...spectatorIds] = rotationOrder;
  const p1 = room.players[p1Id];
  const p2 = room.players[p2Id];
  const isDuelist = profile.id === p1Id || profile.id === p2Id;

  const p1Posture = getEffectivePosture(gameState.thumbs?.[p1Id], nowMs);
  const p2Posture = getEffectivePosture(gameState.thumbs?.[p2Id], nowMs);
  const myPosture = getEffectivePosture(gameState.thumbs?.[profile.id], nowMs);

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
              തമ്പ് വാർ &bull; R{gameState.roundNumber}/{gameState.settings.bestOf}
            </p>
            <p className="truncate text-[10px] font-semibold text-[#1E2433]/65 sm:text-[11px]">
              {gameState.statusBanner}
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
          <span className="hidden items-center gap-1 text-xs font-bold text-[#1D4E89] sm:inline-flex">
            <Shield className="h-3.5 w-3.5" />
            {room.code}
          </span>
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

      {spectatorIds.length > 0 ? (
        <div className="flex items-center gap-2 rounded-xl border border-[#1D4E89]/25 bg-[#E7F0FA]/70 px-3 py-1 text-[11px] font-semibold text-[#1D4E89]">
          <Eye className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">
            കാഴ്ചക്കാർ ({spectatorIds.length}):{' '}
            {spectatorIds.map((id) => room.players[id]?.name).filter(Boolean).join(', ')}
          </span>
        </div>
      ) : null}

      <div className="grid min-w-0 gap-3 lg:grid-cols-[1.55fr_0.95fr]">
        <div className="min-w-0 space-y-2 sm:space-y-3">
          <ThumbArena
            p1Name={p1?.name || 'Player 1'}
            p2Name={p2?.name || 'Player 2'}
            p1Wins={gameState.p1Wins}
            p2Wins={gameState.p2Wins}
            p1Posture={p1Posture}
            p2Posture={p2Posture}
            pinProgress={pinProgress}
            escapeProgress={gameState.escapeProgress || 0}
            isPinHold={gameState.phase === 'pin-hold'}
            themeId={themeId}
          />

          {/* Mobile Control Pad */}
          {gameState.phase === 'duel' ? (
            isDuelist ? (
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                <button
                  type="button"
                  data-testid="thumb-dodge-btn"
                  disabled={myPosture === 'exposed'}
                  onClick={() => void handleDodge()}
                  className="btn-tactile min-h-[56px] rounded-2xl border-2 border-[#1E2433] bg-[#1D4E89] px-2 font-display text-sm font-bold text-white touch-manipulation disabled:opacity-50 sm:min-h-[64px] sm:text-base"
                >
                  ഒഴിഞ്ഞുമാറാം ⚡ (DODGE)
                </button>
                <button
                  type="button"
                  data-testid="thumb-strike-btn"
                  disabled={myPosture === 'exposed'}
                  onClick={() => void handleStrike()}
                  className="btn-tactile min-h-[56px] rounded-2xl border-2 border-[#1E2433] bg-[#D95D39] px-2 font-display text-sm font-bold text-white touch-manipulation disabled:opacity-50 sm:min-h-[64px] sm:text-base"
                >
                  അമർത്താം 👍 (PIN!)
                </button>
              </div>
            ) : (
              <div className="rounded-2xl bg-[#E7F0FA] p-3 text-center text-xs font-bold text-[#1D4E89]">
                🍿 കളി കാണൂ — താഴെ റിയാക്ഷൻ അയക്കാം!
              </div>
            )
          ) : null}

          {gameState.phase === 'pin-hold' ? (
            profile.id === gameState.pinnedId ? (
              <button
                type="button"
                data-testid="thumb-escape-btn"
                onClick={() => void handleEscapeTap()}
                className="btn-tactile flex min-h-[64px] w-full animate-pulse items-center justify-center rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] font-display text-lg font-bold text-white shadow-[0_5px_0_#1E2433] touch-manipulation sm:min-h-[72px] sm:text-2xl"
              >
                💨 വേഗം തട്ടി രക്ഷപ്പെടൂ! (ESCAPE)
              </button>
            ) : (
              <div className="rounded-2xl border-2 border-[#D95D39] bg-[#FCECE7] p-3 text-center font-display text-sm font-bold text-[#D95D39] sm:text-base">
                {profile.id === gameState.pinnerId
                  ? '🔥 പിൻ പിടിച്ചു! 1... 2... 3...!'
                  : `🔥 ${room.players[gameState.pinnerId || '']?.name} പിൻ പിടിച്ചിരിക്കുന്നു!`}
              </div>
            )
          ) : null}

          {gameState.phase === 'round-win' || gameState.phase === 'match-win' ? (
            <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 text-center shadow-[0_8px_0_#1E2433]">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF5E2] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#9B6B0D]">
                <Crown className="h-3.5 w-3.5" />
                {gameState.phase === 'match-win' ? 'ചാമ്പ്യൻ 🏆' : `റൗണ്ട് ${gameState.roundNumber}`}
              </div>
              <h3 className="font-display mt-2 text-xl font-bold text-[#1E2433] sm:text-3xl">
                {room.players[gameState.lastRoundWinner || '']?.name || 'Winner'} പിൻ നേടി! 🏆
              </h3>

              {isHost ? (
                <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                  {gameState.phase === 'round-win' ? (
                    <button
                      type="button"
                      data-testid="thumb-next-round-btn"
                      onClick={handleNextRound}
                      className="btn-tactile inline-flex min-h-[46px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] px-6 py-2.5 font-display text-sm font-bold text-white"
                    >
                      അടുത്ത റൗണ്ട്
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  ) : (
                    <>
                      {playersList.length > 2 ? (
                        <button
                          type="button"
                          onClick={() => void handleNextMatch(true)}
                          className="btn-tactile inline-flex min-h-[46px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] px-4 py-2 font-display text-sm font-bold text-white"
                        >
                          <Users className="h-4 w-4" />
                          അടുത്ത ആൾ
                        </button>
                      ) : null}
                      <button
                        type="button"
                        data-testid="instant-rematch-btn"
                        onClick={() => void handleNextMatch(false)}
                        className="btn-tactile inline-flex min-h-[46px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#1D4E89] px-5 py-2 font-display text-sm font-bold text-white"
                      >
                        <RotateCcw className="h-4 w-4" />
                        വീണ്ടും കളിക്കാം 🔁 (Rematch)
                      </button>
                      <button
                        type="button"
                        onClick={handleBackToLobby}
                        className="btn-tactile inline-flex min-h-[46px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#FAF7F0] px-4 py-2 font-display text-sm font-bold text-[#1E2433]"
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

        <aside className={`${showDrawer ? 'block' : 'hidden'} min-w-0 space-y-4 lg:block`}>
          <ScoreboardDrawer />
          <MiniChat compact />
        </aside>
      </div>
    </div>
  );
}
