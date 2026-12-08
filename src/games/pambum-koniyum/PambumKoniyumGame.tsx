import confetti from 'canvas-confetti';
import { motion } from 'framer-motion';
import { ArrowLeft, Dices, MessageSquare, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { useSettings } from '../../context/SettingsContext';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { useBoardTheme } from '../../utils/boardThemes';
import { FinalPodium } from '../kallanum-policeum/components/FinalPodium';
import {
  createInitialPambumState,
  getBoardGridTiles,
  getTileCoords,
  LADDERS,
  rollPambumDice,
  SNAKES,
  TOKEN_PALETTE,
} from './engine';
import type { PambumGameState } from './types';

const DICE_FACES = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

const SNAKE_COLORS = [
  { body: '#D95D39', belly: '#FDE68A' },
  { body: '#2E6F40', belly: '#BBF7D0' },
  { body: '#7C3AED', belly: '#DDD6FE' },
  { body: '#BE123C', belly: '#FECDD3' },
  { body: '#0F766E', belly: '#99F6E4' },
  { body: '#B45309', belly: '#FDE68A' },
  { body: '#1D4E89', belly: '#BFDBFE' },
  { body: '#9D174D', belly: '#FBCFE8' },
];

export function PambumKoniyumGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState, resetScores } = useRoom();
  const { settings } = useSettings();
  const { sound } = useSound();
  const { themeId, theme, cycleTheme } = useBoardTheme();

  const gameState = room?.gameState as PambumGameState | null | undefined;
  const boardTiles = useMemo(() => getBoardGridTiles(), []);

  // Visual step-by-step position state per player so hopping & ladder/snake jumps animate smoothly
  const [animPositions, setAnimPositions] = useState<Record<string, number>>({});
  const [isAnimating, setIsAnimating] = useState(false);
  const [diceSpinning, setDiceSpinning] = useState(false);
  const [showDrawer, setShowDrawer] = useState(false);
  const lastSeqRef = useRef<number>(0);

  const playerOrder = gameState?.playerOrder ?? [];
  const positions = gameState?.positions ?? {};
  const phase = gameState?.phase ?? null;
  const activePlayerId = playerOrder[gameState?.currentTurnIdx ?? 0] ?? '';

  // Sync visual step-by-step hop + climb/slide animation whenever `rollSeq` advances
  useEffect(() => {
    if (!gameState) return;
    const seq = gameState.rollSeq || 0;
    if (seq === 0 || seq === lastSeqRef.current) {
      if (seq === 0) {
        setAnimPositions(gameState.positions || {});
      }
      return;
    }
    lastSeqRef.current = seq;

    const rollerId = gameState.lastRollerId;
    const path = gameState.lastMovePath ?? [];
    const jump = gameState.lastJump;
    const targetPositions = gameState.positions || {};

    if (!rollerId || path.length === 0) {
      setAnimPositions(targetPositions);
      return;
    }

    let cancelled = false;
    setIsAnimating(true);

    const runSteps = async () => {
      for (const tile of path) {
        if (cancelled) return;
        sound.playPop();
        setAnimPositions((prev) => ({ ...prev, ...targetPositions, [rollerId]: tile }));
        await new Promise((r) => setTimeout(r, 120));
      }

      if (jump && !cancelled) {
        await new Promise((r) => setTimeout(r, 120));
        if (cancelled) return;
        if (jump.kind === 'ladder') {
          sound.playLadderClimb();
        } else {
          sound.playSnakeBite();
          if (settings.vibrationEnabled && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            try {
              navigator.vibrate([90, 40, 140]);
            } catch {
              // Ignore unsupported vibrate
            }
          }
        }
        setAnimPositions((prev) => ({ ...prev, ...targetPositions, [rollerId]: jump.to }));
        await new Promise((r) => setTimeout(r, 260));
      }

      if (!cancelled) {
        setAnimPositions(targetPositions);
        setIsAnimating(false);
      }
    };

    void runSteps();
    return () => {
      cancelled = true;
    };
  }, [gameState, settings.vibrationEnabled, sound]);

  // Win celebration
  useEffect(() => {
    if (phase === 'podium') {
      sound.playVictoryChenda();
      confetti({ particleCount: 90, spread: 75, origin: { y: 0.65 } });
    }
  }, [phase, sound]);

  const handleRoll = useCallback(
    async (actor?: Player) => {
      const p = actor ?? room?.players?.[profile.id];
      if (!p || isAnimating) return;
      sound.playCowrieToss();
      if (!p.isBot) {
        setDiceSpinning(true);
        setTimeout(() => setDiceSpinning(false), 320);
      }

      await mutateRoomState<PambumGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'playing') return null;
        const nextGs = rollPambumDice(gs, p.id, p.name);
        if (!nextGs) return null;

        const nextPlayers: Record<string, Player> = { ...curr.players };
        if (nextGs.phase === 'podium' && nextGs.winnerId) {
          Object.entries(nextPlayers).forEach(([pid, pl]) => {
            const tile = nextGs.positions[pid] ?? 1;
            const pts = pid === nextGs.winnerId ? 100 : Math.min(80, Math.round(tile * 0.75));
            nextPlayers[pid] = {
              ...pl,
              score: (pl.score || 0) + pts,
              roundScores: [...(pl.roundScores || []), pts],
            };
          });
        }

        return {
          ...curr,
          players: nextPlayers,
          gameState: nextGs,
        };
      });
    },
    [isAnimating, mutateRoomState, profile.id, room?.players, sound]
  );

  // Realistic AI bot dice-roll pacing (1.0s - 1.8s)
  const rollSeq = gameState?.rollSeq ?? 0;
  useEffect(() => {
    if (!isHost || phase !== 'playing' || isAnimating || !room) return;
    const activeBot = room.players[activePlayerId];
    if (!activeBot?.isBot) return;

    const delay = 1000 + Math.floor(Math.random() * 800);
    const timer = setTimeout(() => {
      void handleRoll(activeBot);
    }, delay);

    return () => clearTimeout(timer);
  }, [activePlayerId, handleRoll, isAnimating, isHost, phase, rollSeq, room]);

  const handlePlayAgain = async () => {
    sound.playPaperRustle();
    await resetScores();
    lastSeqRef.current = 0;
    setAnimPositions({});
    setIsAnimating(false);
    await mutateRoomState<PambumGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialPambumState(ordered, gameState?.settings),
      };
    });
  };

  const handleBackToLobby = async () => {
    sound.playPop();
    await mutateRoomState<PambumGameState>((curr) => ({
      ...curr,
      status: 'lobby',
      gameState: null,
    }));
  };

  if (!room || !gameState) return null;

  const isMyTurn = phase === 'playing' && activePlayerId === profile.id && !isAnimating;
  const activePlayer = room.players[activePlayerId];
  const displayPositions = Object.keys(animPositions).length > 0 ? animPositions : positions;

  // Group players by tile so multiple tokens on the same tile fan out cleanly
  const playersByTile: Record<number, Array<{ id: string; name: string; color: string }>> = {};
  playerOrder.forEach((pid, idx) => {
    const pos = Math.max(1, Math.min(100, displayPositions[pid] ?? 1));
    if (!playersByTile[pos]) playersByTile[pos] = [];
    playersByTile[pos].push({
      id: pid,
      name: room.players[pid]?.name || `P${idx + 1}`,
      color: TOKEN_PALETTE[idx % TOKEN_PALETTE.length],
    });
  });

  if (phase === 'podium') {
    return (
      <div className="mx-auto max-w-4xl space-y-4 px-3 py-3 sm:px-4">
        <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-4 text-center shadow-[0_6px_0_#1E2433]">
          <p className="font-display text-xl font-bold text-[#2E6F40]">{gameState.lastEvent}</p>
        </div>
        <FinalPodium
          playersList={playersList}
          isHost={isHost}
          onPlayAgain={handlePlayAgain}
          onBackToLobby={handleBackToLobby}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-1.5 px-1.5 py-1 sm:gap-2.5 sm:px-4 sm:py-2">
      {/* Ultra-Compact Control & Event Bar */}
      <div className="flex items-center justify-between gap-1.5 rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] px-2.5 py-1.5 shadow-[0_2px_0_rgba(30,36,51,0.1)]">
        <div className="flex min-w-0 items-center gap-1.5">
          {isHost ? (
            <button
              type="button"
              onClick={handleBackToLobby}
              className="inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] px-2 text-[11px] font-bold text-[#1E2433]"
            >
              <ArrowLeft className="h-3 w-3" />
              Lobby
            </button>
          ) : null}
          <p
            data-testid="pambum-event"
            className="truncate text-[11px] font-bold text-[#1E2433]/85 sm:text-xs"
          >
            {gameState.lastEvent}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            data-testid="board-theme-btn"
            data-board-theme={themeId}
            onClick={() => {
              sound.playPop();
              cycleTheme();
            }}
            className="inline-flex min-h-[30px] items-center gap-1 rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] px-2 text-[11px] font-bold text-[#1E2433]"
            title="Change board theme"
          >
            🎨 <span className="hidden xs:inline sm:inline">{theme.labelMl}</span>
          </button>
          <button
            type="button"
            data-testid="toggle-chat-drawer"
            onClick={() => {
              sound.playPop();
              setShowDrawer((v) => !v);
            }}
            className="inline-flex min-h-[30px] items-center gap-1 rounded-xl border border-[#1E2433]/15 bg-[#E7F0FA] px-2 text-[11px] font-bold text-[#1D4E89] lg:hidden"
          >
            <MessageSquare className="h-3 w-3" />
            <span>ചാറ്റ്</span>
          </button>
        </div>
      </div>

      <div className="grid min-w-0 gap-2 lg:grid-cols-[1.55fr_0.95fr]">
        <div className="min-w-0 space-y-1.5 sm:space-y-2.5">
          {/* Compact Player Position Strip */}
          <div
            className="flex gap-1.5 overflow-x-auto pb-0.5"
            data-pambum-pos={positions[profile.id] ?? 1}
          >
            {playerOrder.map((pid, idx) => {
              const p = room.players[pid];
              if (!p) return null;
              const tile = displayPositions[pid] ?? 1;
              const isTurn = pid === activePlayerId;
              const color = TOKEN_PALETTE[idx % TOKEN_PALETTE.length];
              return (
                <div
                  key={pid}
                  className={`flex min-w-[78px] shrink-0 items-center gap-1.5 rounded-xl border-2 px-2 py-1 text-xs font-bold transition ${
                    isTurn
                      ? 'border-[#1E2433] bg-[#FFF4CE] shadow-[0_2px_0_#1E2433]'
                      : 'border-[#1E2433]/15 bg-[#FFFDF8]/90 text-[#1E2433]/80'
                  }`}
                >
                  <span
                    className="h-3 w-3 shrink-0 rounded-full border border-[#1E2433]"
                    style={{ backgroundColor: color }}
                  />
                  <span className="max-w-[56px] truncate">{p.name}</span>
                  <span className="ml-auto font-hand text-sm font-bold text-[#1D4E89]">
                    #{tile}
                  </span>
                </div>
              );
            })}
          </div>

          {/* 10x10 Zig-Zag Board + SVG Ladders & Snakes (Single-Screen 100dvh Fit) */}
          <div
            data-testid="pambum-board"
            data-board-theme={themeId}
            className={`relative mx-auto aspect-square w-full max-w-[min(340px,45dvh)] overflow-hidden rounded-2xl border-2 ${theme.boardBorder} ${theme.boardBg} shadow-[0_5px_0_#1E2433] sm:max-w-[430px]`}
          >
            <div className="grid h-full w-full grid-cols-10 grid-rows-10">
              {boardTiles.map((tile) => {
                const isLadderStart = Boolean(LADDERS[tile]);
                const isSnakeHead = Boolean(SNAKES[tile]);
                const isEvenTile = (Math.floor((tile - 1) / 10) + ((tile - 1) % 10)) % 2 === 0;
                const bgClass =
                  tile === 100
                    ? 'bg-[#FDE68A]/90'
                    : tile === 1
                      ? 'bg-[#DCFCE7]/90'
                      : isLadderStart
                        ? themeId === 'neon'
                          ? 'bg-emerald-950/90'
                          : 'bg-[#E8F5E9]'
                        : isSnakeHead
                          ? themeId === 'neon'
                            ? 'bg-rose-950/90'
                            : 'bg-[#FEE2E2]'
                          : themeId === 'leaf'
                            ? isEvenTile
                              ? 'bg-[#FFFDF8]'
                              : 'bg-[#ECFDF5]'
                            : themeId === 'wood'
                              ? isEvenTile
                                ? 'bg-[#FEF3C7]'
                                : 'bg-[#F5E1B8]'
                              : isEvenTile
                                ? 'bg-[#0F172A]'
                                : 'bg-[#1E293B]';

                return (
                  <div
                    key={tile}
                    data-tile-index={tile}
                    className={`relative flex items-start justify-start border-[0.5px] border-[#1E2433]/15 p-0.5 ${bgClass}`}
                  >
                    <span
                      className={`text-[8px] font-extrabold leading-none sm:text-[10px] ${
                        tile === 100
                          ? 'text-[#9B6B0D]'
                          : isSnakeHead
                            ? themeId === 'neon'
                              ? 'text-rose-300'
                              : 'text-[#B91C1C]'
                            : isLadderStart
                              ? themeId === 'neon'
                                ? 'text-emerald-300'
                                : 'text-[#15803D]'
                              : themeId === 'neon'
                                ? 'text-cyan-200/75'
                                : 'text-[#1E2433]/65'
                      }`}
                    >
                      {tile === 100 ? '🏆' : tile}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* SVG Ladders & Snakes Overlay */}
            <svg
              viewBox="0 0 100 100"
              className="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden="true"
            >
              {/* Wooden Ladders */}
              {Object.entries(LADDERS).map(([fromStr, toTile]) => {
                const fromTile = Number(fromStr);
                const a = getTileCoords(fromTile);
                const b = getTileCoords(toTile);
                const dx = b.x - a.x;
                const dy = b.y - a.y;
                const len = Math.hypot(dx, dy) || 1;
                const nx = (-dy / len) * 1.45;
                const ny = (dx / len) * 1.45;
                const rungCount = Math.max(3, Math.floor(len / 5));

                return (
                  <g key={`ladder-${fromTile}-${toTile}`} opacity={0.86}>
                    <line
                      x1={a.x + nx}
                      y1={a.y + ny}
                      x2={b.x + nx}
                      y2={b.y + ny}
                      stroke="#7C4A2D"
                      strokeWidth="0.95"
                      strokeLinecap="round"
                    />
                    <line
                      x1={a.x - nx}
                      y1={a.y - ny}
                      x2={b.x - nx}
                      y2={b.y - ny}
                      stroke="#7C4A2D"
                      strokeWidth="0.95"
                      strokeLinecap="round"
                    />
                    {Array.from({ length: rungCount }).map((_, idx) => {
                      const t = (idx + 1) / (rungCount + 1);
                      const rx = a.x + dx * t;
                      const ry = a.y + dy * t;
                      return (
                        <line
                          key={idx}
                          x1={rx + nx}
                          y1={ry + ny}
                          x2={rx - nx}
                          y2={ry - ny}
                          stroke="#B45309"
                          strokeWidth="0.7"
                          strokeLinecap="round"
                        />
                      );
                    })}
                  </g>
                );
              })}

              {/* Winding Snakes */}
              {Object.entries(SNAKES).map(([fromStr, toTile], sIdx) => {
                const fromTile = Number(fromStr);
                const head = getTileCoords(fromTile);
                const tail = getTileCoords(toTile);
                const mx = (head.x + tail.x) / 2;
                const my = (head.y + tail.y) / 2;
                const dx = tail.x - head.x;
                const dy = tail.y - head.y;
                const len = Math.hypot(dx, dy) || 1;
                const perpX = (-dy / len) * (sIdx % 2 === 0 ? 7 : -7);
                const perpY = (dx / len) * (sIdx % 2 === 0 ? 7 : -7);

                const c1x = (head.x + mx) / 2 + perpX;
                const c1y = (head.y + my) / 2 + perpY;
                const c2x = (mx + tail.x) / 2 - perpX;
                const c2y = (my + tail.y) / 2 - perpY;
                const palette = SNAKE_COLORS[sIdx % SNAKE_COLORS.length];

                return (
                  <g key={`snake-${fromTile}-${toTile}`} opacity={0.88}>
                    <path
                      d={`M ${head.x} ${head.y} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${tail.x} ${tail.y}`}
                      fill="none"
                      stroke={palette.body}
                      strokeWidth="2.1"
                      strokeLinecap="round"
                    />
                    <path
                      d={`M ${head.x} ${head.y} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${tail.x} ${tail.y}`}
                      fill="none"
                      stroke={palette.belly}
                      strokeWidth="0.7"
                      strokeDasharray="1.8 2.2"
                      strokeLinecap="round"
                    />
                    {/* Cute Snake Head & Eyes */}
                    <circle cx={head.x} cy={head.y} r="2.1" fill={palette.body} />
                    <circle cx={head.x - 0.7} cy={head.y - 0.5} r="0.45" fill="#FFFFFF" />
                    <circle cx={head.x + 0.7} cy={head.y - 0.5} r="0.45" fill="#FFFFFF" />
                  </g>
                );
              })}

              {/* Animated Player Tokens */}
              {Object.entries(playersByTile).map(([tileStr, group]) => {
                const tile = Number(tileStr);
                const center = getTileCoords(tile);
                return group.map((tok, gIdx) => {
                  const angle = (gIdx / Math.max(1, group.length)) * Math.PI * 2;
                  const offsetR = group.length > 1 ? 2.1 : 0;
                  const tx = center.x + Math.cos(angle) * offsetR;
                  const ty = center.y + Math.sin(angle) * offsetR;
                  const isMine = tok.id === profile.id;
                  return (
                    <g key={tok.id}>
                      {isMine ? (
                        <circle
                          cx={tx}
                          cy={ty}
                          r="3.4"
                          fill="none"
                          stroke="#FACC15"
                          strokeWidth="0.9"
                        />
                      ) : null}
                      <circle
                        cx={tx}
                        cy={ty}
                        r="2.4"
                        fill={tok.color}
                        stroke="#FFFFFF"
                        strokeWidth="0.7"
                      />
                    </g>
                  );
                });
              })}
            </svg>
          </div>

          {/* Bottom Roll Dice Bar (always visible above fold inside 100dvh!) */}
          <div className="flex items-center justify-between gap-2.5 rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] px-2.5 py-2 shadow-[0_3px_0_#1E2433]">
            <div className="flex min-w-0 items-center gap-2">
              <motion.div
                animate={
                  diceSpinning
                    ? { rotate: [0, 140, 290, 360], scale: [1, 1.2, 0.94, 1] }
                    : { rotate: 0, scale: 1 }
                }
                transition={{ duration: 0.34, ease: 'easeOut' }}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-[#1E2433] bg-[#FFF4CE] text-3xl leading-none shadow-[0_2px_0_#1E2433]"
              >
                {gameState.lastRoll ? DICE_FACES[gameState.lastRoll] : '🎲'}
              </motion.div>
              <div className="min-w-0">
                <p className="truncate font-display text-xs font-bold text-[#1E2433] sm:text-sm">
                  {isMyTurn
                    ? 'നിങ്ങളുടെ ഊഴം! കട്ട ഉരുട്ടൂ'
                    : `${activePlayer?.name || 'Player'} ഉരുട്ടുന്നു...`}
                </p>
                <p className="truncate text-[11px] font-semibold text-[#1E2433]/65">
                  ഇപ്പോൾ കള്ളി #{positions[profile.id] ?? 1} / 100
                </p>
              </div>
            </div>

            {isMyTurn ? (
              <button
                type="button"
                data-testid="pambum-roll-btn"
                aria-label="Roll Dice"
                onClick={() => void handleRoll()}
                className="btn-tactile inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] px-4 font-display text-sm font-bold text-white hover:bg-[#255b34]"
              >
                <Dices className="h-4 w-4" />
                ഉരുട്ടാം 🎲
              </button>
            ) : isHost && activePlayer?.isBot ? (
              <span className="inline-flex min-h-[44px] shrink-0 items-center rounded-2xl border border-[#1D4E89]/25 bg-[#E7F0FA] px-3 text-xs font-bold text-[#1D4E89]">
                🎲 ഉരുട്ടുന്നു...
              </span>
            ) : (
              <button
                type="button"
                disabled
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-2xl border border-[#1E2433]/15 bg-[#FAF7F0] px-3.5 text-xs font-bold text-[#1E2433]/50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Wait
              </button>
            )}
          </div>

          <ReactionBar />
        </div>

        <aside className={`${showDrawer ? 'block' : 'hidden'} min-w-0 space-y-3 lg:block`}>
          <ScoreboardDrawer />
          <MiniChat compact />
        </aside>
      </div>
    </div>
  );
}
