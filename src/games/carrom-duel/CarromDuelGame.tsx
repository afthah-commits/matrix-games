import confetti from 'canvas-confetti';
import { ArrowLeft, Crown, Eye, MessageSquare, RotateCcw, Users } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type TouchEvent as ReactTouchEvent } from 'react';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { useSettings } from '../../context/SettingsContext';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { BOARD_THEMES, useBoardTheme, type BoardThemeConfig } from '../../utils/boardThemes';
import { rotateQueueForNextMatch } from '../hand-cricket/engine';
import {
  BOARD_SIZE,
  COIN_R,
  createInitialCarromState,
  createShotBodies,
  finalizeCarromOutcome,
  FRAME_PAD,
  getBaselineY,
  pickCarromBotShot,
  POCKET_R,
  POCKETS,
  stepCarromPhysics,
  STRIKER_R,
  type CarromBody,
} from './engine';
import type { CarromGameState } from './types';

function drawCarromBoardFrame(
  ctx: CanvasRenderingContext2D,
  coins: Array<{ color: 'white' | 'black' | 'queen'; x: number; y: number; pocketed: boolean }>,
  striker: { x: number; y: number; visible: boolean },
  aimDrag: { dx: number; dy: number } | null,
  themeCfg: BoardThemeConfig
) {
  // Outer hardwood frame
  ctx.fillStyle = themeCfg.id === 'wood' ? '#6F451E' : themeCfg.frameOuter;
  ctx.fillRect(0, 0, BOARD_SIZE, BOARD_SIZE);

  // Inner playing surface
  ctx.fillStyle = themeCfg.id === 'wood' ? '#F5ECD7' : themeCfg.surfacePrimary;
  ctx.fillRect(FRAME_PAD, FRAME_PAD, BOARD_SIZE - FRAME_PAD * 2, BOARD_SIZE - FRAME_PAD * 2);

  // Baselines
  ctx.strokeStyle = themeCfg.id === 'neon' ? 'rgba(34, 211, 238, 0.7)' : 'rgba(217, 93, 57, 0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(58, 44, BOARD_SIZE - 116, 20);
  ctx.strokeRect(58, BOARD_SIZE - 64, BOARD_SIZE - 116, 20);

  // Center star circle
  ctx.strokeStyle = themeCfg.id === 'neon' ? 'rgba(148, 163, 184, 0.45)' : 'rgba(30, 36, 51, 0.35)';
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
  coins.forEach((c) => {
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

  // Striker
  if (striker.visible) {
    // Power ring + dotted aim arrow when pulling back
    if (aimDrag) {
      const len = Math.hypot(aimDrag.dx, aimDrag.dy);
      if (len >= 4) {
        const ringR = Math.min(46, STRIKER_R + len * 0.45);
        ctx.save();
        ctx.beginPath();
        ctx.arc(striker.x, striker.y, ringR, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(217, 93, 57, 0.55)';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        const tipX = striker.x - aimDrag.dx * 2.1;
        const tipY = striker.y - aimDrag.dy * 2.1;
        ctx.setLineDash([6, 5]);
        ctx.strokeStyle = '#1D4E89';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(striker.x, striker.y);
        ctx.lineTo(tipX, tipY);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.beginPath();
        ctx.arc(tipX, tipY, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = '#D95D39';
        ctx.fill();
        ctx.restore();
      }
    }

    ctx.beginPath();
    ctx.arc(striker.x, striker.y, STRIKER_R, 0, Math.PI * 2);
    ctx.fillStyle = '#E5A93B';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#1E2433';
    ctx.stroke();
  }
}

export function CarromDuelGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { settings } = useSettings();
  const { sound } = useSound();
  const { themeId, theme, cycleTheme } = useBoardTheme();

  const gameState = room?.gameState as CarromGameState | null | undefined;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [strikerX, setStrikerX] = useState(BOARD_SIZE / 2);
  const [dragVec, setDragVec] = useState<{ dx: number; dy: number } | null>(null);
  const [botAimPreview, setBotAimPreview] = useState<{
    strikerX: number;
    dx: number;
    dy: number;
    turnKey: string;
  } | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);
  const [showDrawer, setShowDrawer] = useState(false);

  const dragStartBoardRef = useRef<{ x: number; y: number } | null>(null);
  const dragVecRef = useRef<{ dx: number; dy: number } | null>(null);
  const strikerXRef = useRef(BOARD_SIZE / 2);
  const simRafRef = useRef<number>(0);
  const simActiveRef = useRef<boolean>(false);

  const toBoardPoint = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * BOARD_SIZE,
      y: ((clientY - rect.top) / rect.height) * BOARD_SIZE,
    };
  }, []);

  const commitSimulatedOutcome = useCallback(
    async (
      shooter: Player,
      strikerStartX: number,
      vx: number,
      vy: number,
      bodies: CarromBody[],
      pocketed: Array<'white' | 'black' | 'queen'>,
      strikerFouled: boolean
    ) => {
      const nextRoom = await mutateRoomState<CarromGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'aim') return null;
        if ((gs.rotationOrder ?? [])[gs.currentTurn] !== shooter.id) return null;

        const nextGs = finalizeCarromOutcome(
          gs,
          shooter.id,
          shooter.name,
          strikerStartX,
          vx,
          vy,
          bodies,
          pocketed,
          strikerFouled
        );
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
        sound.playVictoryChenda();
        confetti({ particleCount: 85, spread: 70, origin: { y: 0.6 } });
      }
    },
    [mutateRoomState, sound]
  );

  const shootStriker = useCallback(
    async (sx: number, vx: number, vy: number, actor?: Player) => {
      if (simActiveRef.current || !gameState || gameState.phase !== 'aim') return;
      const p = actor ?? room?.players?.[profile.id];
      if (!p) return;
      if ((gameState.rotationOrder ?? [])[gameState.currentTurn] !== p.id) return;

      simActiveRef.current = true;
      setIsSimulating(true);
      sound.playHockeyHit();

      const bodies = createShotBodies(gameState, sx, vx, vy);
      const pocketedAcc: Array<'white' | 'black' | 'queen'> = [];
      let fouledAcc = false;
      let steps = 0;
      let lastPerf = performance.now();

      const runFrame = (perfNow: number) => {
        if (!simActiveRef.current) return;
        const dt = Math.min(0.033, Math.max(0.008, (perfNow - lastPerf) / 1000));
        lastPerf = perfNow;

        const ev = stepCarromPhysics(bodies, dt);
        steps += 1;
        if (ev.pocketed.length > 0) {
          pocketedAcc.push(...ev.pocketed);
          sound.playCatchSuccess();
          if (settings.vibrationEnabled && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            try {
              navigator.vibrate(40);
            } catch {
              // Ignore unsupported vibrate
            }
          }
          if (ev.pocketed.includes('queen')) {
            confetti({ particleCount: 40, spread: 55, origin: { y: 0.65 } });
          }
        } else if (ev.hadCollision && steps % 4 === 1) {
          sound.playPop();
        }
        if (ev.strikerFouled) {
          fouledAcc = true;
        }

        const canvas = canvasRef.current;
        const strikerBody = bodies.find((b) => b.kind === 'striker');
        if (canvas && strikerBody) {
          canvas.dataset.strikerX = strikerBody.x.toFixed(1);
          canvas.dataset.strikerY = strikerBody.y.toFixed(1);
          const ctx = canvas.getContext('2d');
          if (ctx) {
            const dpr = window.devicePixelRatio || 1;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            const coinBodies = bodies.filter((b) => b.kind === 'coin' && b.color) as Array<{
              color: 'white' | 'black' | 'queen';
              x: number;
              y: number;
              pocketed: boolean;
            }>;
            drawCarromBoardFrame(
              ctx,
              coinBodies,
              { x: strikerBody.x, y: strikerBody.y, visible: !strikerBody.pocketed },
              null,
              BOARD_THEMES[themeId]
            );
          }
        }

        if (!ev.anyMoving || steps >= 260) {
          simActiveRef.current = false;
          setIsSimulating(false);
          void commitSimulatedOutcome(p, sx, vx, vy, bodies, pocketedAcc, fouledAcc);
          return;
        }

        simRafRef.current = window.requestAnimationFrame(runFrame);
      };

      simRafRef.current = window.requestAnimationFrame(runFrame);
    },
    [commitSimulatedOutcome, gameState, profile.id, room?.players, settings.vibrationEnabled, sound, themeId]
  );

  useEffect(() => {
    return () => {
      simActiveRef.current = false;
      if (simRafRef.current) window.cancelAnimationFrame(simRafRef.current);
    };
  }, []);

  // Practice Bot visible baseline aiming + shot (1.2s–2.0s realistic pause)
  useEffect(() => {
    if (!isHost || !room || !gameState || gameState.phase !== 'aim' || isSimulating) {
      return;
    }
    const activeId = (gameState.rotationOrder ?? [])[gameState.currentTurn];
    const bot = room.players[activeId];
    if (!bot?.isBot) return;

    const shot = pickCarromBotShot(gameState);
    const speed = Math.hypot(shot.vx, shot.vy) || 1;
    const pullMag = Math.min(48, Math.max(18, speed * 0.065));
    const turnKey = `${gameState.shotSeq}:${activeId}`;
    const aimTimer = setTimeout(() => {
      setBotAimPreview({
        strikerX: shot.strikerX,
        dx: (-shot.vx / speed) * pullMag,
        dy: (-shot.vy / speed) * pullMag,
        turnKey,
      });
    }, 220);

    const thinkMs = 1200 + Math.floor(Math.random() * 800);
    const shootTimer = setTimeout(() => {
      setBotAimPreview(null);
      void shootStriker(shot.strikerX, shot.vx, shot.vy, bot);
    }, thinkMs);

    return () => {
      clearTimeout(aimTimer);
      clearTimeout(shootTimer);
    };
  }, [gameState, isHost, isSimulating, room, shootStriker]);

  // Draw idle Carrom Board onto Canvas when not actively simulating
  useEffect(() => {
    if (isSimulating) return;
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

    const activeId = (gameState.rotationOrder ?? [])[gameState.currentTurn];
    const isMyTurn = gameState.phase === 'aim' && activeId === profile.id;
    const turnKey = `${gameState.shotSeq}:${activeId}`;
    const activeBotAim = !isMyTurn && botAimPreview?.turnKey === turnKey ? botAimPreview : null;
    const sy = getBaselineY(gameState.currentTurn);
    const sx = isMyTurn ? strikerX : activeBotAim ? activeBotAim.strikerX : BOARD_SIZE / 2;

    canvas.dataset.strikerX = sx.toFixed(1);
    canvas.dataset.strikerY = sy.toFixed(1);

    drawCarromBoardFrame(
      ctx,
      gameState.coins ?? [],
      { x: sx, y: sy, visible: gameState.phase === 'aim' },
      isMyTurn ? dragVec : activeBotAim ? { dx: activeBotAim.dx, dy: activeBotAim.dy } : null,
      BOARD_THEMES[themeId]
    );
  }, [botAimPreview, dragVec, gameState, isSimulating, profile.id, strikerX, themeId]);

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
    if (!dragStartBoardRef.current) return;
    const vec = dragVecRef.current;
    dragStartBoardRef.current = null;
    dragVecRef.current = null;
    setDragVec(null);
    if (!vec) return;
    const mag = Math.hypot(vec.dx, vec.dy);
    if (mag < 5) return;
    const power = Math.min(820, Math.max(280, mag * 9.5));
    const vx = (-vec.dx / mag) * power;
    const vy = (-vec.dy / mag) * power;
    void shootStriker(strikerXRef.current, vx, vy);
  }, [shootStriker]);

  // Attach window-level pointer/touch listeners in board coordinate space so mobile & edge drags always release cleanly
  useEffect(() => {
    const updateFromClient = (clientX: number, clientY: number) => {
      if (!dragStartBoardRef.current) return;
      const pt = toBoardPoint(clientX, clientY);
      if (!pt) return;
      const vec = {
        dx: pt.x - dragStartBoardRef.current.x,
        dy: pt.y - dragStartBoardRef.current.y,
      };
      dragVecRef.current = vec;
      setDragVec(vec);
    };

    const handleWindowMove = (e: PointerEvent) => {
      updateFromClient(e.clientX, e.clientY);
    };
    const handleWindowTouchMove = (e: TouchEvent) => {
      if (!dragStartBoardRef.current || e.touches.length === 0) return;
      if (e.cancelable) e.preventDefault();
      updateFromClient(e.touches[0].clientX, e.touches[0].clientY);
    };
    const handleWindowEnd = () => {
      finishDrag();
    };

    window.addEventListener('pointermove', handleWindowMove);
    window.addEventListener('pointerup', handleWindowEnd);
    window.addEventListener('pointercancel', handleWindowEnd);
    window.addEventListener('touchmove', handleWindowTouchMove, { passive: false });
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
  }, [finishDrag, toBoardPoint]);

  if (!room || !gameState) return null;

  const [p1Id, p2Id, ...spectatorIds] = gameState.rotationOrder;
  const p1 = room.players[p1Id];
  const p2 = room.players[p2Id];
  const activeId = gameState.rotationOrder[gameState.currentTurn];
  const isMyTurn = !isSimulating && gameState.phase === 'aim' && activeId === profile.id;

  const beginDragAtClient = (clientX: number, clientY: number) => {
    if (!isMyTurn || dragStartBoardRef.current) return;
    const pt = toBoardPoint(clientX, clientY);
    if (!pt) return;
    dragStartBoardRef.current = pt;
    dragVecRef.current = { dx: 0, dy: 0 };
    setDragVec({ dx: 0, dy: 0 });
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!isMyTurn) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Fallback handled by window listeners
    }
    beginDragAtClient(e.clientX, e.clientY);
  };

  const onTouchStart = (e: ReactTouchEvent<HTMLCanvasElement>) => {
    if (!isMyTurn || e.touches.length === 0) return;
    beginDragAtClient(e.touches[0].clientX, e.touches[0].clientY);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!dragStartBoardRef.current || !isMyTurn) return;
    const pt = toBoardPoint(e.clientX, e.clientY);
    if (!pt) return;
    const vec = {
      dx: pt.x - dragStartBoardRef.current.x,
      dy: pt.y - dragStartBoardRef.current.y,
    };
    dragVecRef.current = vec;
    setDragVec(vec);
  };

  const onPointerUp = () => {
    if (!isMyTurn) return;
    finishDrag();
  };

  const pullPowerPct =
    dragVec && Math.hypot(dragVec.dx, dragVec.dy) >= 5
      ? Math.min(100, Math.round((Math.hypot(dragVec.dx, dragVec.dy) / 86) * 100))
      : 0;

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
            data-testid="carrom-summary"
            className="truncate text-[11px] font-bold text-[#1E2433]/85 sm:text-xs"
          >
            {gameState.lastShotSummary}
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

      {spectatorIds.length > 0 ? (
        <div className="flex items-center gap-2 rounded-2xl border border-[#1D4E89]/25 bg-[#E7F0FA]/70 px-3 py-1.5 text-xs font-semibold text-[#1D4E89]">
          <Eye className="h-4 w-4 shrink-0" />
          <span className="truncate">
            Spectators ({spectatorIds.length}):{' '}
            {spectatorIds.map((id) => room.players[id]?.name).filter(Boolean).join(', ')}
          </span>
        </div>
      ) : null}

      <div className="grid min-w-0 gap-2 lg:grid-cols-[1.55fr_0.95fr]">
        <div className="min-w-0 space-y-1.5 sm:space-y-2.5">
          {/* Compact Score Strip */}
          <div className="grid grid-cols-2 gap-2">
            {[p1, p2].map((player, idx) => {
              if (!player) return null;
              const isTurn = gameState.currentTurn === idx;
              return (
                <div
                  key={player.id}
                  className={`flex items-center justify-between rounded-xl border-2 px-2.5 py-1.5 ${
                    isTurn
                      ? 'border-[#1E2433] bg-[#FFFDF8] shadow-[0_2px_0_#1E2433]'
                      : 'border-[#1E2433]/15 bg-[#FAF7F0]/80'
                  }`}
                >
                  <span className="truncate font-display text-xs font-bold text-[#1E2433] sm:text-sm">
                    {idx === 0 ? '⚪ ' : '⚫ '}
                    {player.name}
                  </span>
                  <span className="font-hand text-xl font-bold leading-none text-[#2E6F40] sm:text-2xl">
                    {gameState.scores[player.id] ?? 0}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Single-Screen Square Carrom Board */}
          <div
            data-testid="carrom-board-box"
            data-board-theme={themeId}
            className="mx-auto w-full max-w-[min(324px,43dvh)] overflow-hidden rounded-3xl border-2 border-[#1E2433] shadow-[0_5px_0_#1E2433] sm:max-w-[390px]"
          >
            <canvas
              ref={canvasRef}
              onPointerDown={onPointerDown}
              onTouchStart={onTouchStart}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              style={{ touchAction: 'none', userSelect: 'none', overscrollBehavior: 'none' }}
              className={`aspect-square w-full touch-none select-none ${
                isMyTurn ? 'cursor-crosshair' : 'cursor-default'
              }`}
            />
          </div>

          {gameState.phase === 'aim' ? (
            isMyTurn ? (
              <div
                data-testid="carrom-slider-box"
                className="rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] px-3 py-1.5 shadow-[0_2px_0_#1E2433]"
                style={{ touchAction: 'none', overscrollBehavior: 'none' }}
              >
                <div className="mb-0.5 flex items-center justify-between text-[11px] font-bold text-[#1E2433]">
                  <span>സ്ട്രൈക്കർ നീക്കൂ</span>
                  <span className={pullPowerPct > 0 ? 'text-[#2E6F40]' : 'text-[#D95D39]'}>
                    {pullPowerPct > 0
                      ? `⚡ ശക്തി: ${pullPowerPct}% — വിടൂ!`
                      : 'ബോർഡിൽ പിന്നോട്ട് വലിച്ചു വിടൂ!'}
                  </span>
                </div>
                <input
                  type="range"
                  data-testid="carrom-striker-slider"
                  aria-label="Slide Striker Position"
                  min={68}
                  max={BOARD_SIZE - 68}
                  value={strikerX}
                  style={{ touchAction: 'none', overscrollBehavior: 'none' }}
                  onChange={(e) => {
                    const nextX = Number(e.target.value);
                    strikerXRef.current = nextX;
                    setStrikerX(nextX);
                  }}
                  className="h-8 w-full accent-[#D95D39]"
                />
              </div>
            ) : (
              <div
                data-testid="carrom-slider-box"
                className="rounded-2xl border border-[#1D4E89]/25 bg-[#E7F0FA] px-3 py-2.5 text-center text-xs font-bold text-[#1D4E89]"
              >
                ⏳ {room.players[activeId]?.name} ലക്ഷ്യം വെക്കുന്നു...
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

        <aside className={`${showDrawer ? 'block' : 'hidden'} min-w-0 space-y-3 lg:block`}>
          <ScoreboardDrawer />
          <MiniChat compact />
        </aside>
      </div>
    </div>
  );
}
