import confetti from 'canvas-confetti';
import { ArrowLeft, Crown, Eye, RotateCcw, Shield, Users } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { getBotThinkDelayMs } from '../../utils/botPacing';
import { rotateQueueForNextMatch } from '../hand-cricket/engine';
import {
  BOARD_SIZE,
  COIN_R,
  createInitialCarromState,
  FRAME_PAD,
  getBaselineY,
  pickCarromBotShot,
  POCKET_R,
  POCKETS,
  simulateCarromShot,
  STRIKER_R,
} from './engine';
import type { CarromGameState } from './types';

export function CarromDuelGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();

  const gameState = room?.gameState as CarromGameState | null | undefined;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [strikerX, setStrikerX] = useState(BOARD_SIZE / 2);
  const [dragVec, setDragVec] = useState<{ dx: number; dy: number } | null>(null);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const dragVecRef = useRef<{ dx: number; dy: number } | null>(null);
  const strikerXRef = useRef(BOARD_SIZE / 2);
  const [shotAnim, setShotAnim] = useState<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    startedAt: number;
  } | null>(null);

  const shootStriker = useCallback(
    async (sx: number, vx: number, vy: number, actor?: Player) => {
      const p = actor ?? room?.players?.[profile.id];
      if (!p) return;
      sound.playHockeyHit();
      const sy = getBaselineY(gameState?.currentTurn ?? 0);
      setShotAnim({ x: sx, y: sy, vx, vy, startedAt: performance.now() });

      const nextRoom = await mutateRoomState<CarromGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'aim') return null;
        if ((gs.rotationOrder ?? [])[gs.currentTurn] !== p.id) return null;

        const nextGs = simulateCarromShot(gs, p.id, p.name, sx, vx, vy);
        const nextPlayers: Record<string, Player> = { ...curr.players };

        if (nextGs.phase === 'finished') {
          (gs.rotationOrder ?? []).slice(0, 2).forEach((pid) => {
            if (!nextPlayers[pid]) return;
            const pts = nextGs.scores[pid] ?? 0;
            nextPlayers[pid] = {
              ...nextPlayers[pid],
              score: (nextPlayers[pid].score || 0) + pts,
              roundScores: [...(nextPlayers[pid].roundScores || []), pts],
            };
          });
        }

        return {
          ...curr,
          players: nextPlayers,
          gameState: nextGs,
        };
      });

      if (nextRoom?.gameState?.phase === 'finished') {
        sound.playFanfare();
        confetti({ particleCount: 85, spread: 70, origin: { y: 0.6 } });
      }
    },
    [gameState?.currentTurn, mutateRoomState, profile.id, room?.players, sound]
  );

  // Brief rAF striker trail animation when a shot is fired
  useEffect(() => {
    if (!shotAnim) return;
    let raf = 0;
    const step = () => {
      if (performance.now() - shotAnim.startedAt >= 320) {
        setShotAnim(null);
        return;
      }
      raf = window.requestAnimationFrame(step);
    };
    raf = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(raf);
  }, [shotAnim]);

  // Practice Bot shot (executed by Host)
  useEffect(() => {
    if (!isHost || !room || !gameState || gameState.phase !== 'aim') return;
    const activeId = gameState.rotationOrder[gameState.currentTurn];
    const bot = room.players[activeId];
    if (!bot?.isBot) return;

    const t = setTimeout(() => {
      const shot = pickCarromBotShot(gameState);
      shootStriker(shot.strikerX, shot.vx, shot.vy, bot);
    }, getBotThinkDelayMs(gameState.currentTurn));

    return () => clearTimeout(t);
  }, [gameState, isHost, room, shootStriker]);

  // Draw Carrom Board onto Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !gameState) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== BOARD_SIZE * dpr || canvas.height !== BOARD_SIZE * dpr) {
      canvas.width = BOARD_SIZE * dpr;
      canvas.height = BOARD_SIZE * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Outer hardwood frame
    ctx.fillStyle = '#6F451E';
    ctx.fillRect(0, 0, BOARD_SIZE, BOARD_SIZE);

    // Inner birch playing surface
    ctx.fillStyle = '#F5ECD7';
    ctx.fillRect(FRAME_PAD, FRAME_PAD, BOARD_SIZE - FRAME_PAD * 2, BOARD_SIZE - FRAME_PAD * 2);

    // Baselines
    ctx.strokeStyle = 'rgba(217, 93, 57, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(58, 44, BOARD_SIZE - 116, 20);
    ctx.strokeRect(58, BOARD_SIZE - 64, BOARD_SIZE - 116, 20);

    // Center star circle
    ctx.strokeStyle = 'rgba(30, 36, 51, 0.35)';
    ctx.beginPath();
    ctx.arc(BOARD_SIZE / 2, BOARD_SIZE / 2, 42, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(BOARD_SIZE / 2, BOARD_SIZE / 2, 12, 0, Math.PI * 2);
    ctx.stroke();

    // 4 Corner Pockets
    POCKETS.forEach((pk) => {
      ctx.beginPath();
      ctx.arc(pk.x, pk.y, POCKET_R, 0, Math.PI * 2);
      ctx.fillStyle = '#1E2433';
      ctx.fill();
    });

    // Coins
    (gameState.coins ?? []).forEach((c) => {
      if (c.pocketed) return;
      ctx.beginPath();
      ctx.arc(c.x, c.y, COIN_R, 0, Math.PI * 2);
      ctx.fillStyle =
        c.color === 'white'
          ? '#FFFDF8'
          : c.color === 'black'
            ? '#2B2D42'
            : '#D95D39';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = c.color === 'white' ? '#1E2433' : '#E5A93B';
      ctx.stroke();
    });

    // Animated Striker Shot Streak
    if (shotAnim) {
      const t = Math.min(1, (performance.now() - shotAnim.startedAt) / 320);
      const distFactor = t * 0.34;
      const ax = Math.max(FRAME_PAD + STRIKER_R, Math.min(BOARD_SIZE - FRAME_PAD - STRIKER_R, shotAnim.x + shotAnim.vx * distFactor));
      const ay = Math.max(FRAME_PAD + STRIKER_R, Math.min(BOARD_SIZE - FRAME_PAD - STRIKER_R, shotAnim.y + shotAnim.vy * distFactor));
      ctx.save();
      ctx.strokeStyle = 'rgba(229, 169, 59, 0.55)';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(shotAnim.x, shotAnim.y);
      ctx.lineTo(ax, ay);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(ax, ay, STRIKER_R, 0, Math.PI * 2);
      ctx.fillStyle = '#FACC15';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#1E2433';
      ctx.stroke();
      ctx.restore();
    }

    // Striker on active baseline
    const activeId = (gameState.rotationOrder ?? [])[gameState.currentTurn];
    const isMyTurn = gameState.phase === 'aim' && activeId === profile.id;
    const sy = getBaselineY(gameState.currentTurn);
    const sx = isMyTurn ? strikerX : BOARD_SIZE / 2;

    if (gameState.phase === 'aim') {
      ctx.beginPath();
      ctx.arc(sx, sy, STRIKER_R, 0, Math.PI * 2);
      ctx.fillStyle = '#E5A93B';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#1E2433';
      ctx.stroke();

      // Dotted trajectory guide when pulling back
      if (isMyTurn && dragVec) {
        const len = Math.hypot(dragVec.dx, dragVec.dy);
        if (len >= 5) {
          const tipX = sx - dragVec.dx * 1.9;
          const tipY = sy - dragVec.dy * 1.9;
          ctx.save();
          ctx.setLineDash([6, 5]);
          ctx.strokeStyle = '#1D4E89';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(tipX, tipY);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.arc(tipX, tipY, 5, 0, Math.PI * 2);
          ctx.fillStyle = '#D95D39';
          ctx.fill();
          ctx.restore();
        }
      }
    }
  }, [dragVec, gameState, profile.id, shotAnim, strikerX]);

  const handleNextMatch = useCallback(
    async (rotateSpectators: boolean) => {
      if (!gameState) return;
      sound.playPaperRustle();
      await mutateRoomState<CarromGameState>((curr) => {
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
          gameState: createInitialCarromState(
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
    await mutateRoomState<CarromGameState>((curr) => ({
      ...curr,
      status: 'lobby',
      gameState: null,
    }));
  }, [mutateRoomState, sound]);

  const finishDrag = useCallback(() => {
    if (!dragStartRef.current) return;
    const vec = dragVecRef.current;
    dragStartRef.current = null;
    dragVecRef.current = null;
    setDragVec(null);
    if (!vec) return;
    const mag = Math.hypot(vec.dx, vec.dy);
    if (mag < 5) return;
    const power = Math.min(780, Math.max(260, mag * 8.5));
    const vx = (-vec.dx / mag) * power;
    const vy = (-vec.dy / mag) * power;
    void shootStriker(strikerXRef.current, vx, vy);
  }, [shootStriker]);

  // Attach window-level pointer/touch release listeners so dragging outside canvas edge always fires
  useEffect(() => {
    const handleWindowMove = (e: PointerEvent) => {
      if (!dragStartRef.current) return;
      const vec = {
        dx: e.clientX - dragStartRef.current.x,
        dy: e.clientY - dragStartRef.current.y,
      };
      dragVecRef.current = vec;
      setDragVec(vec);
    };
    const handleWindowTouchMove = (e: TouchEvent) => {
      if (!dragStartRef.current || e.touches.length === 0) return;
      const touch = e.touches[0];
      const vec = {
        dx: touch.clientX - dragStartRef.current.x,
        dy: touch.clientY - dragStartRef.current.y,
      };
      dragVecRef.current = vec;
      setDragVec(vec);
    };
    const handleWindowEnd = () => {
      finishDrag();
    };

    window.addEventListener('pointermove', handleWindowMove);
    window.addEventListener('pointerup', handleWindowEnd);
    window.addEventListener('pointercancel', handleWindowEnd);
    window.addEventListener('touchmove', handleWindowTouchMove, { passive: true });
    window.addEventListener('touchend', handleWindowEnd);
    window.addEventListener('touchcancel', handleWindowEnd);
    return () => {
      window.removeEventListener('pointermove', handleWindowMove);
      window.removeEventListener('pointerup', handleWindowEnd);
      window.removeEventListener('pointercancel', handleWindowEnd);
      window.removeEventListener('touchmove', handleWindowTouchMove);
      window.removeEventListener('touchend', handleWindowEnd);
      window.removeEventListener('touchcancel', handleWindowEnd);
    };
  }, [finishDrag]);

  if (!room || !gameState) return null;

  const [p1Id, p2Id, ...spectatorIds] = gameState.rotationOrder;
  const p1 = room.players[p1Id];
  const p2 = room.players[p2Id];
  const activeId = gameState.rotationOrder[gameState.currentTurn];
  const isMyTurn = gameState.phase === 'aim' && activeId === profile.id;

  const onPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!isMyTurn) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Fallback handled by window listeners
    }
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    dragVecRef.current = { dx: 0, dy: 0 };
    setDragVec({ dx: 0, dy: 0 });
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!dragStartRef.current || !isMyTurn) return;
    const vec = {
      dx: e.clientX - dragStartRef.current.x,
      dy: e.clientY - dragStartRef.current.y,
    };
    dragVecRef.current = vec;
    setDragVec(vec);
  };

  const onPointerUp = () => {
    if (!isMyTurn) return;
    finishDrag();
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
              Carrom Striker Duel
            </p>
            <p data-testid="carrom-summary" className="text-[11px] font-semibold text-[#1E2433]/60">
              {gameState.lastShotSummary}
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
          <div className="grid grid-cols-2 gap-2.5">
            {[p1, p2].map((player, idx) => {
              if (!player) return null;
              const isTurn = gameState.currentTurn === idx;
              return (
                <div
                  key={player.id}
                  className={`flex items-center justify-between rounded-2xl border-2 px-3.5 py-2.5 ${
                    isTurn
                      ? 'border-[#1E2433] bg-[#FFFDF8] shadow-[0_4px_0_#1E2433]'
                      : 'border-[#1E2433]/15 bg-[#FAF7F0]/80'
                  }`}
                >
                  <span className="truncate font-display text-sm font-bold text-[#1E2433]">
                    {idx === 0 ? '⚪ ' : '⚫ '}
                    {player.name}
                  </span>
                  <span className="font-hand text-2xl font-bold text-[#2E6F40]">
                    {gameState.scores[player.id] ?? 0}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="mx-auto w-full max-w-[310px] overflow-hidden rounded-3xl border-2 border-[#1E2433] shadow-[0_6px_0_#1E2433] sm:max-w-[380px]">
            <canvas
              ref={canvasRef}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              className={`aspect-square w-full touch-none select-none ${
                isMyTurn ? 'cursor-crosshair' : 'cursor-default'
              }`}
            />
          </div>

          {gameState.phase === 'aim' ? (
            isMyTurn ? (
              <div className="rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] p-3.5">
                <div className="mb-1 flex items-center justify-between text-xs font-bold text-[#1E2433]">
                  <span>Slide Striker Position</span>
                  <span className="text-[#D95D39]">Pull back on board &amp; release to shoot!</span>
                </div>
                <input
                  type="range"
                  min={68}
                  max={BOARD_SIZE - 68}
                  value={strikerX}
                  onChange={(e) => {
                    const nextX = Number(e.target.value);
                    strikerXRef.current = nextX;
                    setStrikerX(nextX);
                  }}
                  className="h-10 w-full accent-[#D95D39]"
                />
              </div>
            ) : (
              <div className="rounded-2xl bg-[#E7F0FA] p-3.5 text-center text-xs font-bold text-[#1D4E89]">
                ⏳ Waiting for {room.players[activeId]?.name} to take their shot...
              </div>
            )
          ) : null}

          {gameState.phase === 'finished' ? (
            <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-6 text-center shadow-[0_8px_0_#1E2433]">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF5E2] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#9B6B0D]">
                <Crown className="h-3.5 w-3.5" />
                Carrom Champion
              </div>
              <h3 className="font-display mt-2 text-2xl font-bold text-[#1E2433] sm:text-3xl">
                {gameState.winnerId === 'tie'
                  ? "It's a Tie!"
                  : `${room.players[gameState.winnerId || '']?.name || 'Winner'} Cleared the Board!`}
              </h3>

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
                    onClick={() => handleNextMatch(false)}
                    className="btn-tactile inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#1D4E89] px-5 py-3 font-display text-sm font-bold text-white"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Rematch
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

        <aside className="space-y-4">
          <ScoreboardDrawer />
          <MiniChat compact />
        </aside>
      </div>
    </div>
  );
}
