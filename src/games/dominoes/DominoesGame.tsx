import confetti from 'canvas-confetti';
import { ArrowLeft, ArrowRight, Layers, RotateCcw, SkipForward, Sparkles, Trophy } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  createDominoRoundState,
  drawFromBoneyard,
  getPlayableEnds,
  passDominoTurn,
  pickDominoBotMove,
  playDominoTile,
} from './engine';
import type { DominoEnd, DominoTile, DominoesGameState } from './types';

const PIP_POSITIONS: Record<number, Array<[number, number]>> = {
  0: [],
  1: [[50, 50]],
  2: [
    [25, 25],
    [75, 75],
  ],
  3: [
    [25, 25],
    [50, 50],
    [75, 75],
  ],
  4: [
    [25, 25],
    [75, 25],
    [25, 75],
    [75, 75],
  ],
  5: [
    [25, 25],
    [75, 25],
    [50, 50],
    [25, 75],
    [75, 75],
  ],
  6: [
    [25, 22],
    [75, 22],
    [25, 50],
    [75, 50],
    [25, 78],
    [75, 78],
  ],
};

const PIP_COLOR: Record<number, string> = {
  0: '#1E3A5F',
  1: '#C84B31',
  2: '#1E3A5F',
  3: '#2E6F40',
  4: '#1E3A5F',
  5: '#9B6B0D',
  6: '#1E3A5F',
};

function PipFace({ value, compact = false }: { value: number; compact?: boolean }) {
  const dots = PIP_POSITIONS[value] || [];
  const color = PIP_COLOR[value] || '#1E3A5F';
  const dotClass = compact ? 'h-[20%] w-[20%] min-h-[3px] min-w-[3px]' : 'h-1.5 w-1.5 sm:h-2 sm:w-2';
  return (
    <div className="relative h-full w-full">
      {dots.map(([x, y], i) => (
        <span
          key={i}
          className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full ${dotClass}`}
          style={{ left: `${x}%`, top: `${y}%`, backgroundColor: color }}
        />
      ))}
    </div>
  );
}

export function DominoesGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();
  const { themeId, theme, cycleTheme } = useBoardTheme();

  const gameState = room?.gameState as DominoesGameState | null | undefined;
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
  const [showDrawer, setShowDrawer] = useState(false);
  const [trayWidth, setTrayWidth] = useState<number>(360);
  const chainTrayRef = useRef<HTMLDivElement | null>(null);

  const playerMap = useMemo(() => {
    const map: Record<string, Player> = {};
    playersList.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [playersList]);

  const playerNames = useMemo(() => {
    const map: Record<string, string> = {};
    playersList.forEach((p) => {
      map[p.id] = p.name;
    });
    return map;
  }, [playersList]);

  const phase = gameState?.phase ?? null;
  const playerOrder = gameState?.playerOrder || [];
  const currentTurnId = gameState
    ? playerOrder[gameState.currentTurnIdx] ?? null
    : null;
  const currentTurnPlayer = currentTurnId ? playerMap[currentTurnId] : undefined;
  const isMyTurn = currentTurnId === profile.id && phase === 'playing';
  const chain = gameState?.chain || [];
  const boneyard = gameState?.boneyard || [];
  const leftEnd = gameState?.leftEnd ?? null;
  const rightEnd = gameState?.rightEnd ?? null;

  useEffect(() => {
    const el = chainTrayRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      if (el.clientWidth > 0) setTrayWidth(el.clientWidth);
    };
    measure();
    const obs = new ResizeObserver(measure);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (phase === 'podium') {
      sound.playFanfare();
      navigator.vibrate?.([40, 25, 60]);
      confetti({ particleCount: 70, spread: 65, origin: { y: 0.7 } });
    }
  }, [phase, sound]);

  const syncScoresToRoom = useCallback(
    (currPlayers: Record<string, Player>, scores: Record<string, number>) => {
      const updated: Record<string, Player> = { ...currPlayers };
      for (const [pid, sc] of Object.entries(scores || {})) {
        if (updated[pid]) {
          updated[pid] = { ...updated[pid], score: sc };
        }
      }
      return updated;
    },
    []
  );

  const handlePlayTile = useCallback(
    async (tileId: string, end: DominoEnd, actorId?: string) => {
      const pid = actorId ?? profile.id;
      setSelectedTileId(null);
      const res = await mutateRoomState<DominoesGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs) return null;
        const names: Record<string, string> = {};
        Object.values(curr.players || {}).forEach((pl) => {
          names[pl.id] = pl.name;
        });
        const nextGs = playDominoTile(gs, pid, tileId, end, names);
        if (!nextGs) return null;
        return {
          ...curr,
          players: syncScoresToRoom(curr.players, nextGs.scores || {}),
          gameState: nextGs,
        };
      });
      if (res) {
        sound.playDiscDrop();
        navigator.vibrate?.(18);
      }
    },
    [mutateRoomState, profile.id, sound, syncScoresToRoom]
  );

  const handleDrawTile = useCallback(
    async (actorId?: string) => {
      const pid = actorId ?? profile.id;
      setSelectedTileId(null);
      const res = await mutateRoomState<DominoesGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs) return null;
        const names: Record<string, string> = {};
        Object.values(curr.players || {}).forEach((pl) => {
          names[pl.id] = pl.name;
        });
        const nextGs = drawFromBoneyard(gs, pid, names);
        if (!nextGs) return null;
        return { ...curr, gameState: nextGs };
      });
      if (res) {
        sound.playPaperRustle();
        navigator.vibrate?.(12);
      }
    },
    [mutateRoomState, profile.id, sound]
  );

  const handlePassTurn = useCallback(
    async (actorId?: string) => {
      const pid = actorId ?? profile.id;
      setSelectedTileId(null);
      const res = await mutateRoomState<DominoesGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs) return null;
        const names: Record<string, string> = {};
        Object.values(curr.players || {}).forEach((pl) => {
          names[pl.id] = pl.name;
        });
        const nextGs = passDominoTurn(gs, pid, names);
        if (!nextGs) return null;
        return {
          ...curr,
          players: syncScoresToRoom(curr.players, nextGs.scores || {}),
          gameState: nextGs,
        };
      });
      if (res) {
        sound.playTick();
      }
    },
    [mutateRoomState, profile.id, sound, syncScoresToRoom]
  );

  const botHandLen =
    currentTurnId && gameState ? (gameState.hands?.[currentTurnId] || []).length : 0;
  const botBoneyardLen = boneyard.length;

  useEffect(() => {
    if (!isHost || phase !== 'playing' || !currentTurnId) return;
    const activePlayer = playerMap[currentTurnId];
    if (!activePlayer?.isBot) return;

    const delayMs = 1050 + ((gameState?.currentTurnIdx ?? 0) % 3) * 180;
    const timer = window.setTimeout(() => {
      if (!gameState) return;
      const move = pickDominoBotMove(gameState, currentTurnId);
      if (move.type === 'play') {
        void handlePlayTile(move.tileId, move.end, currentTurnId);
      } else if (move.type === 'draw') {
        void handleDrawTile(currentTurnId);
      } else {
        void handlePassTurn(currentTurnId);
      }
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [
    isHost,
    phase,
    currentTurnId,
    botHandLen,
    botBoneyardLen,
    playerMap,
    gameState,
    handlePlayTile,
    handleDrawTile,
    handlePassTurn,
  ]);

  const handleNextRound = async () => {
    if (!isHost) return;
    sound.playPaperRustle();
    setSelectedTileId(null);
    await mutateRoomState<DominoesGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs) return null;
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      return {
        ...curr,
        gameState: createDominoRoundState(
          ordered,
          gs.settings,
          gs.roundNumber + 1,
          gs.scores || {}
        ),
      };
    });
  };

  const handlePlayAgain = async () => {
    if (!isHost) return;
    sound.playPaperRustle();
    setSelectedTileId(null);
    await mutateRoomState<DominoesGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs) return null;
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      return {
        ...curr,
        players: syncScoresToRoom(curr.players, {}),
        gameState: createDominoRoundState(ordered, gs.settings, 1, {}),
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
      <div className="mx-auto max-w-4xl px-2 py-3 sm:px-4">
        <FinalPodium
          playersList={playersList}
          isHost={isHost}
          onPlayAgain={handlePlayAgain}
          onBackToLobby={handleBackToLobby}
        />
      </div>
    );
  }

  const myHand: DominoTile[] = gameState.hands?.[profile.id] || [];
  const isParticipant = playerOrder.includes(profile.id);
  const myHasPlayable = myHand.some(
    (t) => getPlayableEnds(t, leftEnd, rightEnd).length > 0
  );
  const selectedTile = myHand.find((t) => t.id === selectedTileId) || null;
  const selectedEnds = selectedTile
    ? getPlayableEnds(selectedTile, leftEnd, rightEnd)
    : [];

  const handleTileTap = (tile: DominoTile) => {
    if (!isMyTurn) return;
    const ends = getPlayableEnds(tile, leftEnd, rightEnd);
    if (ends.length === 0) return;

    if (ends.length === 1 || chain.length === 0 || leftEnd === rightEnd) {
      void handlePlayTile(tile.id, ends[0]);
    } else {
      sound.playPop();
      setSelectedTileId((prev) => (prev === tile.id ? null : tile.id));
    }
  };

  const tableBgClass =
    themeId === 'neon'
      ? 'border-cyan-400/50 bg-slate-950 text-cyan-100'
      : themeId === 'wood'
        ? 'border-amber-700/40 bg-[#FDF3E1]'
        : 'border-[#DFD8C8] bg-[#F4EFE4]';

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 sm:gap-3">
      {/* Top Status Bar */}
      <div className="paper-card flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 sm:px-4 sm:py-2">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          {isHost && (
            <button
              type="button"
              onClick={handleBackToLobby}
              className="min-h-[34px] rounded-xl border border-[#E2DCD0] bg-white px-2 py-1 text-xs font-bold text-[#64748B] hover:text-[#1E3A5F]"
              title="Return to Lobby"
            >
              Lobby
            </button>
          )}
          <span className="rounded-lg bg-[#FDF5E2] px-2 py-0.5 text-[11px] font-extrabold text-[#9B6B0D] sm:text-xs">
            ഡൊമിനോസ് &bull; R{gameState.roundNumber}
          </span>
          <span className="hidden text-xs font-bold text-[#1E3A5F] sm:inline">
            ലക്ഷ്യം: {gameState.settings.targetScore}
          </span>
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
          <div
            className={`rounded-full px-2.5 py-1 text-[11px] font-bold sm:px-3 sm:text-xs ${
              isMyTurn
                ? 'bg-[#2E6F40] text-white shadow-sm'
                : 'bg-[#F1ECE1] text-[#1E3A5F]'
            }`}
          >
            {isMyTurn
              ? 'നിങ്ങളുടെ ഊഴം!'
              : `⏳ ${currentTurnPlayer?.name?.split(' ')[0] ?? 'Player'}`}
          </div>
          <button
            type="button"
            onClick={() => setShowDrawer((v) => !v)}
            className={`inline-flex min-h-[34px] items-center gap-1 rounded-xl border px-2 py-1 text-xs font-bold lg:hidden ${
              showDrawer
                ? 'border-[#1E2433] bg-[#1E2433] text-white'
                : 'border-[#E2DCD0] bg-white text-[#1E3A5F]'
            }`}
          >
            <Trophy className="h-3.5 w-3.5" />
            സ്കോർ
          </button>
        </div>
      </div>

      {/* Main Layout */}
      <div className="grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-2 sm:gap-3 lg:col-span-8">
          {/* Compact 1-Row Opponents Strip */}
          <div
            className="grid gap-1.5 sm:gap-2"
            style={{
              gridTemplateColumns: `repeat(${Math.min(4, Math.max(2, playerOrder.length))}, minmax(0, 1fr))`,
            }}
          >
            {playerOrder.map((pid) => {
              const pl = playerMap[pid];
              const av = getAvatarMeta(pl?.avatar || 'chaya');
              const isTurn = pid === currentTurnId && gameState.phase === 'playing';
              const count = (gameState.hands?.[pid] || []).length;
              const score = gameState.scores?.[pid] ?? 0;
              return (
                <div
                  key={pid}
                  className={`flex min-w-0 items-center gap-1.5 rounded-xl border p-1.5 transition sm:rounded-2xl sm:p-2 ${
                    isTurn
                      ? 'border-[#2E6F40] bg-[#E8F3EB] shadow-sm'
                      : 'border-[#E2DCD0] bg-white'
                  }`}
                >
                  <div
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-sm sm:h-8 sm:w-8 ${av.bgClass}`}
                  >
                    {av.emoji}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[10px] font-bold text-[#1E3A5F] sm:text-xs">
                      {pl?.name?.split(' ')[0] ?? 'Player'}
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] font-semibold text-[#64748B]">
                      <span>🀄 {count}</span>
                      <span className="font-bold text-[#9B6B0D]">{score}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Board Table */}
          <div
            data-testid="dominoes-board"
            className="paper-card flex flex-col gap-2 p-2.5 sm:gap-3 sm:p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-bold text-[#64748B] sm:text-xs">
              <div className="flex items-center gap-1.5">
                <span className="rounded-md bg-[#EEF4FB] px-2 py-0.5 text-[#1E3A5F]">
                  ഇടത്: {leftEnd ?? '—'}
                </span>
                <span className="rounded-md bg-[#E8F3EB] px-2 py-0.5 text-[#2E6F40]">
                  വലത്: {rightEnd ?? '—'}
                </span>
              </div>
              <div className="inline-flex items-center gap-1 rounded-full bg-[#FBF6EE] px-2.5 py-0.5 text-[#9B6B0D]">
                <Layers className="h-3.5 w-3.5" />
                ബാക്കി: {boneyard.length}
              </div>
            </div>

            {/* Unbroken Connected Domino Snake Layout (Auto-Fit, Zero Scroll) */}
            <div
              ref={chainTrayRef}
              className={`flex min-h-[112px] w-full items-center justify-center overflow-hidden rounded-2xl border p-2.5 shadow-inner sm:min-h-[136px] sm:p-3.5 ${tableBgClass}`}
            >
              {chain.length === 0 ? (
                <div className="mx-auto text-center">
                  <p className="font-hand text-lg font-bold text-[#1E3A5F] sm:text-xl">
                    കളം തുറന്നു കിടക്കുന്നു!
                  </p>
                  <p className="text-[11px] text-[#64748B]">
                    ആദ്യ കരു ഇറക്കി കളി തുടങ്ങൂ.
                  </p>
                </div>
              ) : (() => {
                const isNarrow = trayWidth < 500;
                const availW = Math.max(200, trayWidth - 32);
                const targetUnit = isNarrow ? 23 : 26;
                const maxWidthUnits = Math.max(8, availW / targetUnit);
                const DOUBLE_W = 0.9;
                const DOUBLE_H = 1.7;

                type PlacedLayoutTile = {
                  tile: (typeof chain)[number];
                  chainIdx: number;
                  x: number;
                  y: number;
                  w: number;
                  h: number;
                  isVertical: boolean;
                  firstVal: number;
                  secondVal: number;
                };

                const placed: PlacedLayoutTile[] = [];
                let dir: 'R' | 'L' = 'R';
                let rowTopY = 0;
                let curX = 0;
                let prevBottom = 1;

                chain.forEach((tile, chainIdx) => {
                  const isDouble = tile.isDouble;
                  const horizW = isDouble ? DOUBLE_W : 2;
                  const shouldTurn =
                    chainIdx > 0 &&
                    (dir === 'R'
                      ? curX + horizW > maxWidthUnits
                      : curX - horizW < 0);

                  if (shouldTurn) {
                    const turnX = dir === 'R' ? curX - 1 : curX;
                    const turnY = prevBottom;
                    placed.push({
                      tile,
                      chainIdx,
                      x: turnX,
                      y: turnY,
                      w: 1,
                      h: 2,
                      isVertical: true,
                      firstVal: tile.left,
                      secondVal: tile.right,
                    });
                    rowTopY = turnY + 1;
                    prevBottom = turnY + 2;
                    if (dir === 'R') {
                      dir = 'L';
                      curX = turnX;
                    } else {
                      dir = 'R';
                      curX = turnX + 1;
                    }
                    return;
                  }

                  if (isDouble) {
                    const x = dir === 'R' ? curX : curX - DOUBLE_W;
                    const y = rowTopY + 0.5 - DOUBLE_H / 2;
                    placed.push({
                      tile,
                      chainIdx,
                      x,
                      y,
                      w: DOUBLE_W,
                      h: DOUBLE_H,
                      isVertical: true,
                      firstVal: tile.left,
                      secondVal: tile.right,
                    });
                    curX = dir === 'R' ? curX + DOUBLE_W : curX - DOUBLE_W;
                    prevBottom = y + DOUBLE_H;
                  } else {
                    const x = dir === 'R' ? curX : curX - 2;
                    const y = rowTopY;
                    placed.push({
                      tile,
                      chainIdx,
                      x,
                      y,
                      w: 2,
                      h: 1,
                      isVertical: false,
                      firstVal: dir === 'L' ? tile.right : tile.left,
                      secondVal: dir === 'L' ? tile.left : tile.right,
                    });
                    curX = dir === 'R' ? curX + 2 : curX - 2;
                    prevBottom = y + 1;
                  }
                });

                const minX = Math.min(...placed.map((p) => p.x));
                const maxX = Math.max(...placed.map((p) => p.x + p.w));
                const minY = Math.min(...placed.map((p) => p.y));
                const maxY = Math.max(...placed.map((p) => p.y + p.h));
                const totalUnitsW = Math.max(1, maxX - minX);
                const totalUnitsH = Math.max(1, maxY - minY);

                const maxBoardH = isNarrow ? 220 : 280;
                const unit = Math.max(
                  13,
                  Math.min(
                    28,
                    Math.floor(Math.min(availW / totalUnitsW, maxBoardH / totalUnitsH))
                  )
                );

                const canvasW = Math.round(totalUnitsW * unit);
                const canvasH = Math.round(totalUnitsH * unit);

                return (
                  <div
                    className="relative mx-auto shrink-0"
                    style={{ width: canvasW, height: canvasH }}
                  >
                    {placed.map((p) => {
                      const isLeftOpen = p.chainIdx === 0;
                      const isRightOpen = p.chainIdx === chain.length - 1;
                      const endRing = isLeftOpen
                        ? 'z-10 border-[#1E3A5F] ring-2 ring-[#1E3A5F]/65'
                        : isRightOpen
                          ? 'z-10 border-[#2E6F40] ring-2 ring-[#2E6F40]/65'
                          : 'border-[#1E3A5F]/50';

                      return (
                        <div
                          key={`${p.tile.id}-${p.chainIdx}`}
                          style={{
                            left: Math.round((p.x - minX) * unit),
                            top: Math.round((p.y - minY) * unit),
                            width: Math.round(p.w * unit),
                            height: Math.round(p.h * unit),
                          }}
                          className={`absolute flex rounded-md border-2 bg-[#FFFDF8] shadow-xs ${
                            p.isVertical ? 'flex-col' : 'flex-row'
                          } ${endRing}`}
                        >
                          <div
                            className={`flex-1 ${
                              p.isVertical
                                ? 'border-b border-[#CBD5E1]'
                                : 'border-r border-[#CBD5E1]'
                            }`}
                          >
                            <PipFace value={p.firstVal} compact />
                          </div>
                          <div className="flex-1">
                            <PipFace value={p.secondVal} compact />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>

            <p className="truncate text-center text-[11px] font-semibold text-[#64748B]">
              {gameState.lastAction}
            </p>
          </div>

          {/* Round End Card OR Player Hand */}
          {gameState.phase === 'roundEnd' && gameState.roundSummary ? (
            <div className="paper-card space-y-2.5 border-2 border-[#2E6F40]/40 bg-[#F4FAF5] p-3.5 sm:p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold uppercase tracking-wider text-[#2E6F40]">
                    <Sparkles className="h-3.5 w-3.5" />
                    {gameState.roundSummary.reason === 'domino'
                      ? 'ഡൊമിനോ! കരുക്കൾ തീർന്നു'
                      : 'കളം ലോക്ക് ആയി'}
                  </span>
                  <h3 className="font-display text-base font-extrabold text-[#1E3A5F] sm:text-lg">
                    {gameState.roundSummary.winnerId
                      ? `${gameState.roundSummary.winnerName} ജയിച്ചു (+${gameState.roundSummary.pointsAwarded} pts)!`
                      : 'റൗണ്ട് സമനില!'}
                  </h3>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {playerOrder.map((pid) => (
                  <div
                    key={pid}
                    className="rounded-xl border border-[#DCE8DE] bg-white px-2.5 py-1.5 text-xs"
                  >
                    <div className="truncate font-bold text-[#1E3A5F]">
                      {playerNames[pid] ?? 'Player'}
                    </div>
                    <div className="text-[11px] text-[#64748B]">
                      ബാക്കി: {gameState.roundSummary?.remainingPipsByPlayer?.[pid] ?? 0} pips
                    </div>
                    <div className="font-extrabold text-[#2E6F40]">
                      ആകെ: {gameState.scores?.[pid] ?? 0} / {gameState.settings.targetScore}
                    </div>
                  </div>
                ))}
              </div>

              {isHost ? (
                <button
                  type="button"
                  onClick={handleNextRound}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-[#2E6F40] px-4 py-2.5 font-display text-sm font-extrabold text-white shadow-md hover:bg-[#255933]"
                >
                  <RotateCcw className="h-4 w-4" />
                  അടുത്ത റൗണ്ട് (Round {gameState.roundNumber + 1})
                </button>
              ) : (
                <p className="text-center text-xs font-semibold text-[#64748B]">
                  ഹോസ്റ്റ് അടുത്ത റൗണ്ട് തുടങ്ങുന്നത് വരെ കാത്തിരിക്കൂ...
                </p>
              )}
            </div>
          ) : isParticipant ? (
            <div
              data-testid="dominoes-hand"
              className="paper-card space-y-2 p-2.5 sm:p-3.5"
            >
              {/* Dual-End Choice Prompt */}
              {selectedTile && selectedEnds.length === 2 && isMyTurn && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2E6F40]/40 bg-[#E8F3EB] p-2">
                  <span className="text-xs font-bold text-[#1E3A5F]">
                    [{selectedTile.a} | {selectedTile.b}] ഏത് അറ്റത്ത് വെക്കണം?
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handlePlayTile(selectedTile.id, 'left')}
                      className="flex min-h-[38px] items-center gap-1 rounded-xl bg-[#1E3A5F] px-3 py-1.5 text-xs font-extrabold text-white shadow"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      ഇടത് ({leftEnd})
                    </button>
                    <button
                      type="button"
                      onClick={() => void handlePlayTile(selectedTile.id, 'right')}
                      className="flex min-h-[38px] items-center gap-1 rounded-xl bg-[#2E6F40] px-3 py-1.5 text-xs font-extrabold text-white shadow"
                    >
                      വലത് ({rightEnd})
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#1E3A5F]">
                  നിങ്ങളുടെ കരുക്കൾ ({myHand.length})
                </span>
                {isMyTurn && !myHasPlayable && (
                  boneyard.length > 0 ? (
                    <button
                      type="button"
                      data-testid="domino-draw-btn"
                      onClick={() => void handleDrawTile()}
                      className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#C84B31] px-3.5 py-1.5 text-xs font-extrabold text-white shadow-md hover:bg-[#B23D24]"
                    >
                      <Layers className="h-3.5 w-3.5" />
                      വലിക്കാം 🀄 ({boneyard.length})
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-testid="domino-pass-btn"
                      onClick={() => void handlePassTurn()}
                      className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#64748B] px-3.5 py-1.5 text-xs font-extrabold text-white shadow-md hover:bg-[#475569]"
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                      പാസ് ⏭️
                    </button>
                  )
                )}
              </div>

              <div className="flex flex-wrap justify-center gap-1.5 sm:gap-2">
                {myHand.map((tile) => {
                  const ends = getPlayableEnds(tile, leftEnd, rightEnd);
                  const playable = isMyTurn && ends.length > 0;
                  const isSelected = selectedTileId === tile.id;
                  return (
                    <button
                      key={tile.id}
                      type="button"
                      data-testid={`domino-tile-${tile.id}`}
                      data-playable={playable ? 'true' : 'false'}
                      disabled={!playable}
                      onClick={() => handleTileTap(tile)}
                      className={`flex h-[74px] w-[38px] flex-col rounded-xl border-2 bg-[#FFFDF8] p-0.5 transition sm:h-24 sm:w-12 ${
                        isSelected
                          ? '-translate-y-2 border-[#C84B31] ring-2 ring-[#C84B31]/40 shadow-lg'
                          : playable
                            ? '-translate-y-1 border-[#2E6F40] ring-2 ring-[#2E6F40]/35 shadow-md hover:-translate-y-2 active:scale-95'
                            : 'border-[#D9D2C4] opacity-65'
                      }`}
                    >
                      <div className="flex-1 border-b border-[#CBD5E1]">
                        <PipFace value={tile.a} />
                      </div>
                      <div className="flex-1">
                        <PipFace value={tile.b} />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="paper-card p-3 text-center text-xs font-semibold text-[#64748B]">
              കാഴ്ചക്കാർ — ഡൊമിനോസിൽ പരമാവധി 4 കളിക്കാരാണ് കളിക്കുന്നത്.
            </div>
          )}

          <ReactionBar />
        </div>

        {/* Sidebar */}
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
