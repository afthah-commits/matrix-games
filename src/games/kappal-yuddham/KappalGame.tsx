import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  Check,
  Crown,
  Eye,
  MessageSquare,
  RotateCcw,
  RotateCw,
  Shield,
  Shuffle,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { getBotRoutineDelayMs, getBotThinkDelayMs } from '../../utils/botPacing';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { rotateQueueForNextMatch } from '../hand-cricket/engine';
import { OceanGrid } from './components/OceanGrid';
import {
  canPlaceShip,
  createInitialKappalState,
  fireKappalShot,
  FLEET_TEMPLATES,
  generateRandomFleet,
  isShipSunk,
  pickBattleshipBotShot,
} from './engine';
import type { KappalGameState, PlacedShip } from './types';

export function KappalGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();

  const gameState = room?.gameState as KappalGameState | null | undefined;
  const [horizontal, setHorizontal] = useState(true);
  const [mobileView, setMobileView] = useState<'radar' | 'fleet'>('radar');
  const [showDrawer, setShowDrawer] = useState(false);

  const commitFleet = useCallback(
    async (ships: PlacedShip[], ready: boolean, actorId?: string) => {
      const id = actorId ?? profile.id;
      await mutateRoomState<KappalGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'setup') return null;
        const [p1, p2] = gs.rotationOrder;
        if (id !== p1 && id !== p2) return null;

        const nextFleets = {
          ...gs.fleets,
          [id]: {
            ships,
            ready,
            shotsReceived: gs.fleets[id]?.shotsReceived || {},
          },
        };

        const bothReady = Boolean(nextFleets[p1]?.ready && nextFleets[p2]?.ready);
        return {
          ...curr,
          gameState: {
            ...gs,
            fleets: nextFleets,
            phase: bothReady ? 'battle' : 'setup',
          },
        };
      });
    },
    [mutateRoomState, profile.id]
  );

  const handleFire = useCallback(
    async (r: number, c: number, actorId?: string) => {
      const id = actorId ?? profile.id;
      const nextRoom = await mutateRoomState<KappalGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'battle') return null;
        const nextGs = fireKappalShot(gs, id, r, c);
        if (!nextGs) return null;

        const nextPlayers: Record<string, Player> = { ...curr.players };
        if (nextGs.phase === 'finished' && nextGs.winnerId && nextPlayers[nextGs.winnerId]) {
          nextPlayers[nextGs.winnerId] = {
            ...nextPlayers[nextGs.winnerId],
            score: (nextPlayers[nextGs.winnerId].score || 0) + 100,
            roundScores: [...(nextPlayers[nextGs.winnerId].roundScores || []), 100],
          };
        }

        return {
          ...curr,
          players: nextPlayers,
          gameState: nextGs,
        };
      });

      const res = nextRoom?.gameState?.lastShotResult;
      if (res === 'hit' || res === 'sunk') {
        sound.playCannonHit();
        navigator.vibrate?.(35);
        if (nextRoom?.gameState?.phase === 'finished') {
          sound.playFanfare();
          confetti({ particleCount: 85, spread: 70, origin: { y: 0.6 } });
        }
      } else if (res === 'miss') {
        sound.playCannonSplash();
        navigator.vibrate?.(12);
      }
    },
    [mutateRoomState, profile.id, sound]
  );

  // Practice Bot setup + battle turns (executed by Host)
  useEffect(() => {
    if (!isHost || !room || !gameState) return;
    const [p1, p2] = gameState.rotationOrder;

    if (gameState.phase === 'setup') {
      const botToSetup = [p1, p2].find(
        (id) => room.players[id]?.isBot && !gameState.fleets[id]?.ready
      );
      if (botToSetup) {
        const botIdx = [p1, p2].indexOf(botToSetup);
        const t = setTimeout(() => {
          const fleet = generateRandomFleet(gameState.settings.gridSize);
          commitFleet(fleet, true, botToSetup);
        }, getBotRoutineDelayMs(Math.max(0, botIdx)));
        return () => clearTimeout(t);
      }
    }

    if (gameState.phase === 'battle') {
      const shooterId = gameState.currentTurn === 0 ? p1 : p2;
      const targetId = gameState.currentTurn === 0 ? p2 : p1;
      if (room.players[shooterId]?.isBot) {
        const t = setTimeout(() => {
          const shot = pickBattleshipBotShot(gameState, targetId);
          if (shot) handleFire(shot.r, shot.c, shooterId);
        }, getBotThinkDelayMs(gameState.currentTurn));
        return () => clearTimeout(t);
      }
    }
  }, [commitFleet, gameState, handleFire, isHost, room]);

  const handleNextMatch = useCallback(
    async (rotateSpectators: boolean) => {
      if (!gameState) return;
      sound.playPaperRustle();
      await mutateRoomState<KappalGameState>((curr) => {
        const orderedIds = (Object.values(curr.players || {}) as Player[])
          .sort((a, b) => a.joinedAt - b.joinedAt)
          .map((p) => p.id);

        const currentOrder = gameState.rotationOrder.filter((id) => orderedIds.includes(id));
        orderedIds.forEach((id) => {
          if (!currentOrder.includes(id)) currentOrder.push(id);
        });

        const nextOrder = rotateSpectators
          ? rotateQueueForNextMatch(currentOrder, gameState.winnerId)
          : currentOrder;

        return {
          ...curr,
          gameState: createInitialKappalState(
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
    await mutateRoomState<KappalGameState>((curr) => ({
      ...curr,
      status: 'lobby',
      gameState: null,
    }));
  }, [mutateRoomState, sound]);

  if (!room || !gameState) return null;

  const [p1Id, p2Id, ...spectatorIds] = gameState.rotationOrder;
  const p1 = room.players[p1Id];
  const p2 = room.players[p2Id];
  const isCaptain = profile.id === p1Id || profile.id === p2Id;
  const enemyId = profile.id === p1Id ? p2Id : p1Id;
  const activeCaptainId = gameState.currentTurn === 0 ? p1Id : p2Id;
  const isMyTurn = isCaptain && activeCaptainId === profile.id;

  const myFleet = gameState.fleets?.[profile.id];
  const enemyFleet = gameState.fleets?.[enemyId];
  const myShips = myFleet?.ships ?? [];
  const enemyShips = enemyFleet?.ships ?? [];
  const templates = FLEET_TEMPLATES[gameState.settings.gridSize];
  const nextShipToPlace = myFleet ? templates[myShips.length] : undefined;

  const handlePlaceNextShip = (r: number, c: number) => {
    if (!myFleet || myFleet.ready || !nextShipToPlace) return;
    const cells = canPlaceShip(
      myShips,
      r,
      c,
      nextShipToPlace.length,
      horizontal,
      gameState.settings.gridSize
    );
    if (!cells) {
      sound.playCatchMiss();
      return;
    }
    sound.playPop();
    commitFleet([...myShips, { ...nextShipToPlace, cells }], false);
  };

  return (
    <div className="space-y-2 sm:space-y-3.5">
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
              കപ്പൽ യുദ്ധം ({gameState.settings.gridSize}×{gameState.settings.gridSize})
            </p>
            <p className="truncate text-[11px] font-semibold text-[#1E2433]/60">
              {p1?.name} vs {p2?.name}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="hidden items-center gap-1 text-xs font-bold text-[#1D4E89] sm:inline-flex">
            <Shield className="h-3.5 w-3.5" />
            {room.code}
          </span>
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

      {spectatorIds.length > 0 ? (
        <div className="flex items-center gap-2 rounded-2xl border border-[#1D4E89]/25 bg-[#E7F0FA]/70 px-3 py-1.5 text-[11px] font-semibold text-[#1D4E89]">
          <Eye className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">
            കാഴ്ചക്കാർ ({spectatorIds.length}):{' '}
            {spectatorIds.map((id) => room.players[id]?.name).filter(Boolean).join(', ')}
          </span>
        </div>
      ) : null}

      <div className="grid min-w-0 gap-4 lg:grid-cols-[1.55fr_0.95fr]">
        <div className="min-w-0 space-y-2 sm:space-y-3.5">
          {/* SETUP PHASE */}
          {gameState.phase === 'setup' ? (
            isCaptain && myFleet ? (
              <div className="space-y-2 sm:space-y-3">
                <div className="rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] p-2 sm:p-4">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <h3 className="font-display text-xs font-bold text-[#1E2433] sm:text-base">
                      {myFleet.ready
                        ? 'കപ്പലുകൾ സജ്ജം! കാത്തിരിക്കുന്നു...'
                        : nextShipToPlace
                          ? `${nextShipToPlace.malayalam} (${nextShipToPlace.length} കളം) വയ്ക്കൂ`
                          : 'കപ്പലുകൾ തയ്യാർ! യുദ്ധം തുടങ്ങാം'}
                    </h3>

                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={myFleet.ready}
                        onClick={() => {
                          sound.playPop();
                          setHorizontal((h) => !h);
                        }}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#1E2433]/20 bg-[#FAF7F0] px-2 text-[11px] font-bold text-[#1E2433] disabled:opacity-50 sm:min-h-[42px] sm:px-3 sm:text-xs"
                      >
                        <RotateCw className="h-3 w-3" />
                        {horizontal ? 'തിരശ്ചീനം' : 'ലംബം'}
                      </button>

                      <button
                        type="button"
                        disabled={myFleet.ready}
                        onClick={() => {
                          sound.playPaperRustle();
                          commitFleet(generateRandomFleet(gameState.settings.gridSize), false);
                        }}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#1D4E89]/30 bg-[#E7F0FA] px-2 text-[11px] font-bold text-[#1D4E89] disabled:opacity-50 sm:min-h-[42px] sm:px-3 sm:text-xs"
                      >
                        <Shuffle className="h-3 w-3" />
                        റാൻഡം 🎲 (Randomize Fleet)
                      </button>
                    </div>
                  </div>

                  {!myFleet.ready && !nextShipToPlace ? (
                    <button
                      type="button"
                      onClick={() => {
                        sound.playCatchSuccess();
                        navigator.vibrate?.(25);
                        commitFleet(myFleet.ships, true);
                      }}
                      className="btn-tactile mt-1.5 flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border-2 border-[#1E2433] bg-[#2E6F40] font-display text-xs font-bold text-white sm:mt-3 sm:min-h-[48px] sm:rounded-2xl sm:text-sm"
                    >
                      <Check className="h-3.5 w-3.5" />
                      യുദ്ധം തുടങ്ങാം ⚓ (Ready for Battle!)
                    </button>
                  ) : null}
                </div>

                <OceanGrid
                  gridSize={gameState.settings.gridSize}
                  ships={myFleet.ships}
                  shotsReceived={{}}
                  hideShips={false}
                  interactive={!myFleet.ready && Boolean(nextShipToPlace)}
                  title="Your Harbor Grid"
                  onCellClick={handlePlaceNextShip}
                />
              </div>
            ) : (
              <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-6 text-center">
                <p className="font-display text-lg font-bold text-[#1E2433]">
                  Captains {p1?.name} &amp; {p2?.name} are positioning their fleets...
                </p>
              </div>
            )
          ) : null}

          {/* BATTLE PHASE */}
          {gameState.phase === 'battle' ? (
            <div className="space-y-2 sm:space-y-3">
              <div
                className={`flex flex-wrap items-center justify-between gap-1.5 rounded-xl border-2 px-3 py-1.5 text-xs font-bold sm:rounded-2xl sm:px-4 sm:py-2.5 sm:text-sm ${
                  isMyTurn
                    ? 'border-[#D95D39] bg-[#FCECE7] text-[#D95D39]'
                    : 'border-[#1E2433]/15 bg-[#FFFDF8] text-[#1E2433]'
                }`}
              >
                <span>
                  {isMyTurn
                    ? '🎯 നിങ്ങളുടെ ഊഴം — റഡാറിൽ വെടിവയ്ക്കൂ!'
                    : `⏳ ${room.players[activeCaptainId]?.name} വെടിവയ്ക്കുന്നു...`}
                </span>
                {gameState.lastShotMessage ? (
                  <span className="text-[11px] font-semibold text-[#1D4E89]">
                    {gameState.lastShotResult === 'hit' || gameState.lastShotResult === 'sunk'
                      ? `🔥 തീപിടിച്ചു! 💥 ${gameState.lastShotMessage}`
                      : gameState.lastShotMessage}
                  </span>
                ) : null}
              </div>

              {/* Mobile View Switcher (Radar vs My Fleet) */}
              {isCaptain ? (
                <div className="grid grid-cols-2 gap-1.5 md:hidden">
                  <button
                    type="button"
                    onClick={() => setMobileView('radar')}
                    className={`min-h-[38px] rounded-xl border-2 font-display text-xs font-bold ${
                      mobileView === 'radar'
                        ? 'border-[#1E2433] bg-[#D95D39] text-white'
                        : 'border-[#1E2433]/15 bg-[#FFFDF8] text-[#1E2433]'
                    }`}
                  >
                    🎯 ശത്രു റഡാർ
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileView('fleet')}
                    className={`min-h-[38px] rounded-xl border-2 font-display text-xs font-bold ${
                      mobileView === 'fleet'
                        ? 'border-[#1E2433] bg-[#1D4E89] text-white'
                        : 'border-[#1E2433]/15 bg-[#FFFDF8] text-[#1E2433]'
                    }`}
                  >
                    ⛵ എന്റെ കപ്പലുകൾ
                  </button>
                </div>
              ) : null}

              <div className="grid gap-4 md:grid-cols-2">
                {isCaptain && enemyFleet ? (
                  <div className={mobileView === 'radar' ? 'block' : 'hidden md:block'}>
                    <OceanGrid
                      gridSize={gameState.settings.gridSize}
                      ships={enemyFleet.ships}
                      shotsReceived={enemyFleet.shotsReceived || {}}
                      hideShips
                      interactive={isMyTurn}
                      title={`Enemy Radar (${room.players[enemyId]?.name})`}
                      onCellClick={(r, c) => handleFire(r, c)}
                    />
                  </div>
                ) : null}

                {isCaptain && myFleet ? (
                  <div className={mobileView === 'fleet' ? 'block' : 'hidden md:block'}>
                    <OceanGrid
                      gridSize={gameState.settings.gridSize}
                      ships={myFleet.ships}
                      shotsReceived={myFleet.shotsReceived || {}}
                      hideShips={false}
                      interactive={false}
                      title="Your Fleet"
                      onCellClick={() => {}}
                    />
                  </div>
                ) : null}

                {/* Spectator Live Dual View */}
                {!isCaptain && gameState.fleets[p1Id] && gameState.fleets[p2Id] ? (
                  <>
                    <OceanGrid
                      gridSize={gameState.settings.gridSize}
                      ships={gameState.fleets[p1Id].ships}
                      shotsReceived={gameState.fleets[p1Id].shotsReceived || {}}
                      hideShips
                      interactive={false}
                      title={`${p1?.name}'s Waters`}
                      onCellClick={() => {}}
                    />
                    <OceanGrid
                      gridSize={gameState.settings.gridSize}
                      ships={gameState.fleets[p2Id].ships}
                      shotsReceived={gameState.fleets[p2Id].shotsReceived || {}}
                      hideShips
                      interactive={false}
                      title={`${p2?.name}'s Waters`}
                      onCellClick={() => {}}
                    />
                  </>
                ) : null}
              </div>

              {/* Live Remaining Ships Tracker */}
              {isCaptain && enemyFleet ? (
                <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#1E2433]/15 bg-[#FFFDF8] px-3.5 py-2 text-xs">
                  <span className="font-bold text-[#1D4E89]">Enemy Ships:</span>
                  {enemyShips.map((s) => {
                    const sunk = isShipSunk(s, enemyFleet.shotsReceived || {});
                    return (
                      <span
                        key={s.id}
                        className={`rounded-full px-2.5 py-0.5 font-bold ${
                          sunk
                            ? 'bg-[#FCECE7] text-[#D95D39] line-through'
                            : 'bg-[#E8F3EB] text-[#2E6F40]'
                        }`}
                      >
                        {s.name} ({s.length})
                      </span>
                    );
                  })}
                </div>
              ) : null}
            </div>
          ) : null}

          {/* FINISHED SUMMARY */}
          {gameState.phase === 'finished' ? (
            <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-6 text-center shadow-[0_8px_0_#1E2433]">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF5E2] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#9B6B0D]">
                <Crown className="h-3.5 w-3.5" />
                Naval Victory
              </div>
              <h2 className="font-display mt-2 text-3xl font-bold text-[#1E2433]">
                {room.players[gameState.winnerId || '']?.name || 'Captain'} Ruled the Seas!
              </h2>
              <p className="mt-1 text-sm text-[#1E2433]/75">
                {gameState.lastShotMessage}
              </p>

              {isHost ? (
                <div className="mt-5 flex flex-wrap justify-center gap-3">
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
