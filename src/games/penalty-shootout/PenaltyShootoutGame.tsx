import confetti from 'canvas-confetti';
import { Check, Eye, MessageSquare, RotateCcw, Shield, Users } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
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
import { rotateQueueForNextMatch } from '../hand-cricket/engine';
import {
  ZONE_LABELS,
  advancePenaltyAfterReveal,
  createInitialPenaltyState,
  getPenaltyRoles,
  randomGoalZone,
  submitPenaltyChoice,
} from './engine';
import type { GoalZone, PenaltyGameState } from './types';

const ZONE_COORDS: Record<GoalZone, { left: string; top: string }> = {
  0: { left: '17%', top: '30%' },
  1: { left: '50%', top: '30%' },
  2: { left: '83%', top: '30%' },
  3: { left: '17%', top: '72%' },
  4: { left: '50%', top: '72%' },
  5: { left: '83%', top: '72%' },
};

export function PenaltyShootoutGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();
  const { themeId, theme, cycleTheme } = useBoardTheme();

  const gameState = room?.gameState as PenaltyGameState | null | undefined;
  const [selectedPower, setSelectedPower] = useState<number>(2);
  const [showDrawer, setShowDrawer] = useState(false);

  const playerMap = useMemo(() => {
    const map: Record<string, Player> = {};
    playersList.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [playersList]);

  const phase = gameState?.phase ?? null;
  const kickIndex = gameState?.kickIndex ?? 0;
  const lastKick = gameState?.lastKick ?? null;
  const phaseEndsAt = gameState?.phaseEndsAt ?? 0;

  // Reveal sound cues + haptics + fanfare
  useEffect(() => {
    if (phase === 'reveal' && lastKick) {
      if (lastKick.scored) {
        sound.playHockeyGoal();
      } else {
        sound.playCatchSuccess();
      }
      navigator.vibrate?.(40);
    } else if (phase === 'finished') {
      sound.playFanfare();
      navigator.vibrate?.([40, 25, 65]);
      confetti({ particleCount: 70, spread: 65, origin: { y: 0.7 } });
    }
  }, [phase, lastKick, sound]);

  // Host advances from reveal -> next aim / finished
  useEffect(() => {
    if (!isHost || phase !== 'reveal' || !phaseEndsAt) return;
    const wait = Math.max(250, phaseEndsAt - Date.now());
    const timer = window.setTimeout(() => {
      void mutateRoomState<PenaltyGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'reveal') return null;
        const names: Record<string, string> = {};
        Object.values(curr.players || {}).forEach((p) => {
          names[p.id] = p.name;
        });
        const nextGs = advancePenaltyAfterReveal(gs, names);
        const nextPlayers = { ...curr.players };
        if (nextGs.phase === 'finished' && nextGs.winnerId && nextGs.winnerId !== 'tie') {
          const wId = nextGs.winnerId;
          if (nextPlayers[wId]) {
            nextPlayers[wId] = {
              ...nextPlayers[wId],
              score: (nextPlayers[wId].score ?? 0) + 25,
            };
          }
        }
        return {
          ...curr,
          players: nextPlayers,
          gameState: nextGs,
        };
      });
    }, wait);
    return () => window.clearTimeout(timer);
  }, [isHost, phase, phaseEndsAt, mutateRoomState]);

  const submitZone = useCallback(
    async (zone: GoalZone, power: number, actorId?: string) => {
      const pid = actorId ?? profile.id;
      if (!actorId) {
        sound.playHockeyHit();
        navigator.vibrate?.(18);
      }

      await mutateRoomState<PenaltyGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'aim') return null;
        const names: Record<string, string> = {};
        Object.values(curr.players || {}).forEach((p) => {
          names[p.id] = p.name;
        });
        const nextGs = submitPenaltyChoice(gs, pid, zone, power, names, Date.now());
        if (!nextGs) return null;
        return { ...curr, gameState: nextGs };
      });
    },
    [mutateRoomState, profile.id, sound]
  );

  // Practice Bot automatic choices during aim phase
  const pendingBots = useMemo(() => {
    if (!gameState || gameState.phase !== 'aim') return [];
    const { shooterId, keeperId } = getPenaltyRoles(gameState);
    const list: string[] = [];
    if (playerMap[shooterId]?.isBot && gameState.shooterChoice == null) {
      list.push(shooterId);
    }
    if (playerMap[keeperId]?.isBot && gameState.keeperChoice == null) {
      list.push(keeperId);
    }
    return list;
  }, [gameState, playerMap]);

  useEffect(() => {
    if (!isHost || phase !== 'aim' || pendingBots.length === 0) return;
    const delayMs = 1050 + (kickIndex % 3) * 160;
    const timer = window.setTimeout(() => {
      const bId = pendingBots[0];
      const power = 1 + Math.floor(Math.random() * 3);
      void submitZone(randomGoalZone(), power, bId);
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [isHost, phase, kickIndex, pendingBots, submitZone]);

  const handleNextMatch = async (rotate: boolean) => {
    if (!isHost || !gameState) return;
    sound.playPaperRustle();
    await mutateRoomState<PenaltyGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs) return null;
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      const order = gs.rotationOrder || [];
      const nextRotation = rotate
        ? rotateQueueForNextMatch(order, gs.winnerId)
        : [order[1], order[0], ...order.slice(2)];
      return {
        ...curr,
        gameState: createInitialPenaltyState(
          ordered,
          gs.settings,
          nextRotation,
          gs.matchScores || {}
        ),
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

  const rotationOrder = gameState.rotationOrder || [];
  const history = gameState.history || [];
  const [p0Id, p1Id] = rotationOrder;
  const p0 = playerMap[p0Id];
  const p1 = playerMap[p1Id];
  const { shooterId, keeperId } = getPenaltyRoles(gameState);
  const myRole =
    profile.id === shooterId
      ? 'shooter'
      : profile.id === keeperId
        ? 'keeper'
        : 'spectator';

  const iAlreadyPicked =
    (myRole === 'shooter' && gameState.shooterChoice != null) ||
    (myRole === 'keeper' && gameState.keeperChoice != null);

  const renderPips = (pid: string) => {
    const kicks = history.filter((k) => k.shooterId === pid);
    const totalSlots = Math.max(gameState.totalBaseKicksPerSide, kicks.length);
    return Array.from({ length: totalSlots }).map((_, idx) => {
      const rec = kicks[idx];
      if (!rec) {
        return (
          <span
            key={idx}
            className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-dashed border-[#CBD5E1] text-[10px] font-bold text-[#94A3B8]"
          >
            ·
          </span>
        );
      }
      return (
        <span
          key={idx}
          className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-black text-white shadow-sm ${
            rec.scored ? 'bg-[#2E6F40]' : 'bg-[#C84B31]'
          }`}
        >
          {rec.scored ? 'O' : 'X'}
        </span>
      );
    });
  };

  const keeperRevealCoord =
    gameState.phase === 'reveal' && gameState.keeperChoice != null
      ? ZONE_COORDS[gameState.keeperChoice]
      : { left: '50%', top: '62%' };

  const ballRevealCoord =
    gameState.phase === 'reveal' && gameState.shooterChoice != null
      ? ZONE_COORDS[gameState.shooterChoice.zone]
      : { left: '50%', top: '92%' };

  const turfThemeClass =
    themeId === 'neon'
      ? 'from-indigo-950 via-slate-900 to-cyan-950 border-cyan-400/50'
      : themeId === 'wood'
        ? 'from-[#3f7a4d] via-[#2b5b36] to-[#1f4428] border-amber-700/40'
        : 'from-[#79B886] via-[#2E6F40] to-[#235732] border-[#1E3A5F]/20';

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 sm:gap-3">
      {/* Compact Header */}
      <div className="paper-card flex flex-wrap items-center justify-between gap-1.5 px-2.5 py-1.5 sm:px-4 sm:py-2">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          {isHost && (
            <button
              type="button"
              onClick={handleBackToLobby}
              className="min-h-[34px] rounded-xl border border-[#E2DCD0] bg-white px-2 py-0.5 text-xs font-bold text-[#64748B]"
            >
              Lobby
            </button>
          )}
          <span className="rounded-lg bg-[#E8F3EB] px-2 py-0.5 text-[11px] font-extrabold text-[#2E6F40] sm:text-xs">
            ⚽ {gameState.settings.format === 'bo5' ? 'Bo5' : '3-Kick'}
          </span>
          <span className="truncate text-[11px] font-bold text-[#1E3A5F] sm:text-xs">
            {gameState.lastAction}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {myRole === 'spectator' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF5E2] px-2 py-0.5 text-[10px] font-bold text-[#9B6B0D]">
              <Eye className="h-3 w-3" /> കാഴ്ചക്കാർ
            </span>
          )}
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
            onClick={() => setShowDrawer((v) => !v)}
            className={`inline-flex min-h-[34px] items-center gap-1 rounded-xl border px-2 py-0.5 text-xs font-bold lg:hidden ${
              showDrawer
                ? 'border-[#1E2433] bg-[#1E2433] text-white'
                : 'border-[#E2DCD0] bg-white text-[#1E3A5F]'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            ചാറ്റ്
          </button>
        </div>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-2.5 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-2 sm:gap-3 lg:col-span-8">
          {/* Side-by-side Scoreboard Pips */}
          <div className="paper-card grid grid-cols-2 gap-1.5 p-2 sm:gap-2.5 sm:p-3">
            {[
              { id: p0Id, pl: p0 },
              { id: p1Id, pl: p1 },
            ].map(({ id, pl }) => {
              const av = getAvatarMeta(pl?.avatar || 'chaya');
              const isShooter = shooterId === id && gameState.phase !== 'finished';
              return (
                <div
                  key={id}
                  className={`flex min-w-0 flex-col gap-1 rounded-xl border p-2 ${
                    isShooter
                      ? 'border-[#C84B31] bg-[#FFF8F6]'
                      : 'border-[#E2DCD0] bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-sm ${av.bgClass}`}
                      >
                        {av.emoji}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-[11px] font-extrabold text-[#1E3A5F] sm:text-xs">
                          {pl?.name?.split(' ')[0] ?? 'Player'}
                        </div>
                        <div className="text-[9px] font-bold text-[#64748B] sm:text-[10px]">
                          {gameState.phase === 'finished'
                            ? 'Final'
                            : isShooter
                              ? '👟 ഷൂട്ടർ'
                              : '🧤 കീപ്പർ'}
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 font-display text-lg font-black text-[#1E3A5F] sm:text-xl">
                      {gameState.scoresByPlayer?.[id] ?? 0}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1">{renderPips(id)}</div>
                </div>
              );
            })}
          </div>

          {/* Kerala Turf Goalmouth */}
          <div data-testid="penalty-goal" className="paper-card overflow-hidden p-2.5 sm:p-4">
            <div className="mb-1.5 flex items-center justify-between gap-2 text-xs font-bold">
              <span className="truncate text-[#1E3A5F]">
                {gameState.phase === 'aim'
                  ? myRole === 'shooter'
                    ? iAlreadyPicked
                      ? 'ഷോട്ട് ലോക്ക് ആയി! കീപ്പറെ കാത്തിരിക്കുന്നു...'
                      : '🎯 ഗോൾ അടിക്കാൻ ഒരു ഭാഗം തൊടൂ!'
                    : myRole === 'keeper'
                      ? iAlreadyPicked
                        ? 'ഡൈവ് ലോക്ക് ആയി! ഷൂട്ടറെ കാത്തിരിക്കുന്നു...'
                        : '🧤 സേവ് ചെയ്യാൻ ഒരു ഭാഗം തൊടൂ!'
                      : 'കളിക്കാർ തയ്യാറെടുക്കുന്നു...'
                  : gameState.lastAction}
              </span>
              {gameState.phase === 'aim' && (
                <div className="flex shrink-0 items-center gap-1 text-[10px]">
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-bold ${
                      gameState.shooterChoice != null
                        ? 'bg-[#E8F3EB] text-[#2E6F40]'
                        : 'bg-[#FAF6EE] text-[#94A3B8]'
                    }`}
                  >
                    {gameState.shooterChoice != null ? '✓ ഷൂട്ടർ' : 'ഷൂട്ടർ...'}
                  </span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-bold ${
                      gameState.keeperChoice != null
                        ? 'bg-[#E8F3EB] text-[#2E6F40]'
                        : 'bg-[#FAF6EE] text-[#94A3B8]'
                    }`}
                  >
                    {gameState.keeperChoice != null ? '✓ കീപ്പർ' : 'കീപ്പർ...'}
                  </span>
                </div>
              )}
            </div>

            {/* Goal + Pitch Arena */}
            <div
              className={`relative mx-auto aspect-[16/10] w-full max-w-[500px] overflow-hidden rounded-2xl border-2 bg-gradient-to-b p-3 shadow-inner sm:p-4 ${turfThemeClass}`}
            >
              {/* Crowd Bleachers Strip */}
              <div className="absolute inset-x-0 top-0 h-6 border-b-2 border-white/40 bg-[#1E3A5F]/15 sm:h-8" />

              {/* Goalposts & Net */}
              <div className="relative mx-auto mt-1.5 grid h-[70%] w-[90%] grid-cols-3 grid-rows-2 gap-1.5 rounded-t-xl border-4 border-b-0 border-white bg-black/15 p-1.5 shadow-lg sm:mt-2 sm:p-2">
                {([0, 1, 2, 3, 4, 5] as GoalZone[]).map((z) => {
                  const canTap =
                    gameState.phase === 'aim' &&
                    myRole !== 'spectator' &&
                    !iAlreadyPicked;
                  const mySelectedZone =
                    myRole === 'shooter'
                      ? gameState.shooterChoice?.zone === z
                      : myRole === 'keeper'
                        ? gameState.keeperChoice === z
                        : false;

                  return (
                    <button
                      key={z}
                      type="button"
                      data-testid={`penalty-zone-${z}`}
                      disabled={!canTap}
                      onClick={() => void submitZone(z, selectedPower)}
                      className={`group relative flex min-h-[44px] flex-col items-center justify-center rounded-lg border-2 transition ${
                        mySelectedZone
                          ? 'border-[#FACC15] bg-[#FACC15]/35 text-white'
                          : canTap
                            ? 'border-dashed border-white/45 bg-white/10 text-white hover:border-white hover:bg-white/25 active:scale-95'
                            : 'border-dashed border-white/20 bg-transparent text-white/60'
                      }`}
                    >
                      <span className="text-[11px] font-extrabold uppercase tracking-wide drop-shadow">
                        {ZONE_LABELS[z].split(' ').map((w) => w[0]).join('')}
                      </span>
                      {mySelectedZone && <Check className="h-3.5 w-3.5 text-[#FACC15]" />}
                    </button>
                  );
                })}

                {/* Keeper Silhouette */}
                <div
                  className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2 text-3xl transition-all duration-500 sm:text-4xl"
                  style={{
                    left: keeperRevealCoord.left,
                    top: keeperRevealCoord.top,
                  }}
                >
                  🧤
                </div>

                {/* Football */}
                <div
                  className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2 text-2xl transition-all duration-500 sm:text-3xl"
                  style={{
                    left: ballRevealCoord.left,
                    top: ballRevealCoord.top,
                  }}
                >
                  ⚽
                </div>
              </div>

              {/* Penalty Spot Line */}
              <div className="mx-auto mt-1.5 h-2 w-2 rounded-full bg-white shadow" />
            </div>

            {/* Shot Power Picker for Shooter */}
            {gameState.phase === 'aim' && myRole === 'shooter' && !iAlreadyPicked && (
              <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
                <span className="text-[11px] font-bold text-[#64748B]">ഷോട്ട്:</span>
                {[
                  { p: 1, label: 'Placed' },
                  { p: 2, label: 'Driven' },
                  { p: 3, label: 'Rocket 🔥' },
                ].map((opt) => (
                  <button
                    key={opt.p}
                    type="button"
                    onClick={() => setSelectedPower(opt.p)}
                    className={`min-h-[34px] rounded-xl border px-2.5 py-1 text-[11px] font-bold transition ${
                      selectedPower === opt.p
                        ? 'border-[#C84B31] bg-[#FCEAEA] text-[#C84B31]'
                        : 'border-[#E2DCD0] bg-white text-[#475569]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {gameState.phase === 'finished' && (
            <div className="paper-card space-y-2.5 border-2 border-[#2E6F40]/40 bg-[#F4FAF5] p-3.5 text-center sm:p-4">
              <div className="inline-flex items-center gap-1 rounded-full bg-[#E8F3EB] px-3 py-1 text-xs font-extrabold text-[#2E6F40]">
                <Shield className="h-3.5 w-3.5" /> ഫുൾ ടൈം 🏆
              </div>
              <h3 className="font-display text-lg font-extrabold text-[#1E3A5F]">
                {gameState.lastAction}
              </h3>

              {isHost ? (
                <div className="flex flex-wrap justify-center gap-2">
                  {rotationOrder.length > 2 && (
                    <button
                      type="button"
                      onClick={() => void handleNextMatch(true)}
                      className="inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-[#2E6F40] px-4 py-2 text-xs font-extrabold text-white shadow"
                    >
                      <Users className="h-4 w-4" /> അടുത്ത ആൾ
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="instant-rematch-btn"
                    onClick={() => void handleNextMatch(false)}
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-[#1E3A5F] px-4 py-2 text-xs font-extrabold text-white shadow"
                  >
                    <RotateCcw className="h-4 w-4" /> വീണ്ടും കളിക്കാം 🔁 (Rematch)
                  </button>
                  <button
                    type="button"
                    onClick={handleBackToLobby}
                    className="min-h-[46px] rounded-2xl border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-bold text-[#475569]"
                  >
                    Back to Lobby
                  </button>
                </div>
              ) : (
                <p className="text-xs font-semibold text-[#64748B]">
                  അടുത്ത കളിക്കായി ഹോസ്റ്റിനെ കാത്തിരിക്കുന്നു...
                </p>
              )}
            </div>
          )}

          <ReactionBar />
        </div>

        <div
          className={`${showDrawer ? 'flex' : 'hidden'} min-w-0 flex-col gap-3 lg:col-span-4 lg:flex`}
        >
          <ScoreboardDrawer />
          <MiniChat compact />
        </div>
      </div>
    </div>
  );
}
