import confetti from 'canvas-confetti';
import { Clock, Flame, MessageSquare, Zap } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { BoardThemeButton } from '../../components/room/BoardThemeButton';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { useBoardTheme } from '../../utils/boardThemes';
import { FinalPodium } from '../kallanum-policeum/components/FinalPodium';
import {
  ARENA_CENTER,
  ARENA_SIZE,
  createInitialBumperState,
  stepBumperPhysics,
} from './engine';
import type { BumperGameState, BumperInput, BumperRacer } from './types';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  life: number;
}

export function BumperArenaGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();
  const { themeId, theme, cycleTheme } = useBoardTheme();
  const themeRef = useRef(theme);
  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  const gameState = room?.gameState as BumperGameState | null | undefined;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const racersRef = useRef<Record<string, BumperRacer>>({});
  const inputsRef = useRef<Record<string, BumperInput>>({});
  const arenaRadiusRef = useRef<number>(236);
  const latestGsRef = useRef<BumperGameState | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const shakeRef = useRef<number>(0);

  // Floating joystick + keyboard state
  const joyOriginRef = useRef<{ x: number; y: number } | null>(null);
  const joyCurrentRef = useRef<{ x: number; y: number } | null>(null);
  const localInputRef = useRef<BumperInput>({ dx: 0, dy: 0, dashSeq: 0 });
  const keysRef = useRef<Set<string>>(new Set());
  const lastInputSyncRef = useRef<number>(0);
  const lastStateSyncRef = useRef<number>(0);

  const [secondsLeft, setSecondsLeft] = useState(120);
  const [dashReadyPct, setDashReadyPct] = useState(100);
  const [bannerText, setBannerText] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const phase = gameState?.phase ?? null;

  const syncScoresToRoom = useCallback(
    (currPlayers: Record<string, Player>, racers: Record<string, BumperRacer>) => {
      const updated = { ...currPlayers };
      for (const r of Object.values(racers)) {
        if (updated[r.id]) {
          updated[r.id] = { ...updated[r.id], score: r.score };
        }
      }
      return updated;
    },
    []
  );

  // Keep refs synced with authoritative room state
  useEffect(() => {
    if (!gameState) return;
    latestGsRef.current = gameState;
    const safeRacers = gameState.racers || {};
    const safeInputs = gameState.inputs || {};
    const safeRadius = gameState.arenaRadius ?? 236;
    if (!isHost) {
      racersRef.current = { ...safeRacers };
      arenaRadiusRef.current = safeRadius;
    } else if (Object.keys(racersRef.current).length === 0) {
      racersRef.current = { ...safeRacers };
      arenaRadiusRef.current = safeRadius;
    }
    inputsRef.current = { ...safeInputs };
  }, [gameState, isHost]);

  useEffect(() => {
    if (phase === 'podium') {
      sound.playFanfare();
      confetti({ particleCount: 75, spread: 70, origin: { y: 0.7 } });
    }
  }, [phase, sound]);

  const pushLocalInput = useCallback(
    (force = false) => {
      const now = Date.now();
      if (!force && now - lastInputSyncRef.current < 85) return;
      lastInputSyncRef.current = now;
      const inp = { ...localInputRef.current };
      inputsRef.current[profile.id] = inp;

      if (!isHost) {
        void mutateRoomState<BumperGameState>((curr) => {
          const gs = curr.gameState;
          if (!gs || gs.phase !== 'playing') return null;
          return {
            ...curr,
            gameState: {
              ...gs,
              inputs: { ...gs.inputs, [profile.id]: inp },
            },
          };
        });
      }
    },
    [isHost, mutateRoomState, profile.id]
  );

  const triggerDash = useCallback(() => {
    sound.playPop();
    localInputRef.current = {
      ...localInputRef.current,
      dashSeq: localInputRef.current.dashSeq + 1,
    };
    pushLocalInput(true);
  }, [pushLocalInput, sound]);

  // Desktop keyboard controls
  useEffect(() => {
    if (phase !== 'playing') return;

    const recomputeKeys = () => {
      const keys = keysRef.current;
      let dx = 0;
      let dy = 0;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) dx -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) dx += 1;
      if (keys.has('ArrowUp') || keys.has('KeyW')) dy -= 1;
      if (keys.has('ArrowDown') || keys.has('KeyS')) dy += 1;
      localInputRef.current = { ...localInputRef.current, dx, dy };
      pushLocalInput(true);
    };

    const onDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        triggerDash();
        return;
      }
      if (
        ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(
          e.code
        )
      ) {
        keysRef.current.add(e.code);
        recomputeKeys();
      }
    };

    const onUp = (e: KeyboardEvent) => {
      if (keysRef.current.has(e.code)) {
        keysRef.current.delete(e.code);
        recomputeKeys();
      }
    };

    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [phase, pushLocalInput, triggerDash]);

  // 60fps Canvas Loop + Authoritative Host Physics
  useEffect(() => {
    if (phase !== 'playing') return;

    let rafId = 0;
    let lastPerf = performance.now();

    const loop = (perfNow: number) => {
      const dt = Math.min(0.033, Math.max(0.004, (perfNow - lastPerf) / 1000));
      lastPerf = perfNow;
      const now = Date.now();
      const gs = latestGsRef.current;

      if (gs && gs.phase === 'playing') {
        setSecondsLeft(Math.max(0, Math.ceil((gs.endsAt - now) / 1000)));
        const myCar = racersRef.current[profile.id];
        if (myCar) {
          const remCd = Math.max(0, myCar.dashCooldownUntil - now);
          setDashReadyPct(Math.round(((2600 - remCd) / 2600) * 100));
        }

        if (isHost) {
          const mergedInputs = {
            ...inputsRef.current,
            [profile.id]: localInputRef.current,
          };
          const step = stepBumperPhysics(
            racersRef.current,
            mergedInputs,
            arenaRadiusRef.current,
            gs.settings.mode,
            dt,
            now
          );
          racersRef.current = step.racers;
          arenaRadiusRef.current = step.nextArenaRadius;

          // Spawn hit & splash particles
          for (const col of step.events.collisions) {
            shakeRef.current = Math.min(12, shakeRef.current + col.intensity);
            sound.playHockeyHit();
            navigator.vibrate?.(25);
            for (let k = 0; k < 8; k++) {
              const a = Math.random() * Math.PI * 2;
              const sp = 60 + Math.random() * 140;
              particlesRef.current.push({
                x: col.x,
                y: col.y,
                vx: Math.cos(a) * sp,
                vy: Math.sin(a) * sp,
                r: 3.5,
                color: col.color,
                life: 0.45,
              });
            }
          }

          for (const sp of step.events.splashes) {
            shakeRef.current = 12;
            sound.playCannonSplash();
            navigator.vibrate?.(45);
            setBannerText(
              sp.killerName
                ? `💦 ${sp.killerName} -> ${sp.victimName} പുറത്തായി! 💥`
                : `💦 ${sp.victimName} പുറത്തായി! 💥`
            );
            for (let k = 0; k < 18; k++) {
              const a = Math.random() * Math.PI * 2;
              const spd = 70 + Math.random() * 160;
              particlesRef.current.push({
                x: sp.x,
                y: sp.y,
                vx: Math.cos(a) * spd,
                vy: Math.sin(a) * spd,
                r: 5,
                color: '#E0F2FE',
                life: 0.65,
              });
            }
          }

          const aliveList = Object.values(racersRef.current).filter((r) => r.alive);
          const royaleEnded = gs.settings.mode === 'royale' && aliveList.length <= 1;
          const timeUp = now >= gs.endsAt;

          if (royaleEnded || timeUp || now - lastStateSyncRef.current >= 95) {
            lastStateSyncRef.current = now;
            const snapshotRacers = { ...racersRef.current };
            const snapshotR = arenaRadiusRef.current;

            if ((royaleEnded || timeUp) && gs.settings.mode === 'royale' && aliveList.length === 1) {
              const champ = { ...aliveList[0] };
              champ.score += 100;
              snapshotRacers[champ.id] = champ;
            }

            void mutateRoomState<BumperGameState>((curr) => {
              const curGs = curr.gameState;
              if (!curGs || curGs.phase !== 'playing') return null;
              const done = royaleEnded || timeUp;
              return {
                ...curr,
                players: syncScoresToRoom(curr.players, snapshotRacers),
                gameState: {
                  ...curGs,
                  phase: done ? 'podium' : 'playing',
                  racers: snapshotRacers,
                  arenaRadius: snapshotR,
                },
              };
            });
          }
        } else {
          // Local visual boost trails on non-host
          Object.values(racersRef.current).forEach((c) => {
            if (c.alive && Math.hypot(c.vx, c.vy) > 250 && Math.random() < 0.4) {
              particlesRef.current.push({
                x: c.x,
                y: c.y,
                vx: 0,
                vy: 0,
                r: 4,
                color: '#FDE047',
                life: 0.3,
              });
            }
          });
        }
      }

      // Update particles & camera shake
      shakeRef.current *= Math.pow(0.02, dt);
      particlesRef.current = particlesRef.current
        .map((pt) => ({
          ...pt,
          x: pt.x + pt.vx * dt,
          y: pt.y + pt.vy * dt,
          life: pt.life - dt,
        }))
        .filter((pt) => pt.life > 0);

      // Draw Canvas
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        ctx.save();
        ctx.clearRect(0, 0, ARENA_SIZE, ARENA_SIZE);

        const sx = (Math.random() - 0.5) * shakeRef.current * 2;
        const sy = (Math.random() - 0.5) * shakeRef.current * 2;
        ctx.translate(sx, sy);

        // Monsoon water background
        const waterGrad = ctx.createRadialGradient(
          ARENA_CENTER,
          ARENA_CENTER,
          arenaRadiusRef.current * 0.7,
          ARENA_CENTER,
          ARENA_CENTER,
          ARENA_SIZE * 0.65
        );
        waterGrad.addColorStop(0, '#38BDF8');
        waterGrad.addColorStop(1, '#0284C7');
        ctx.fillStyle = waterGrad;
        ctx.fillRect(-20, -20, ARENA_SIZE + 40, ARENA_SIZE + 40);

        // Courtyard floor
        const activeTheme = themeRef.current;
        ctx.beginPath();
        ctx.arc(ARENA_CENTER, ARENA_CENTER, arenaRadiusRef.current, 0, Math.PI * 2);
        ctx.fillStyle = activeTheme.surfacePrimary;
        ctx.fill();
        ctx.lineWidth = 8;
        ctx.strokeStyle = activeTheme.frameInner;
        ctx.stroke();

        // Inner Kerala ring markings
        ctx.beginPath();
        ctx.arc(ARENA_CENTER, ARENA_CENTER, arenaRadiusRef.current * 0.52, 0, Math.PI * 2);
        ctx.setLineDash([8, 8]);
        ctx.lineWidth = 2;
        ctx.strokeStyle = activeTheme.lineColor;
        ctx.stroke();
        ctx.setLineDash([]);

        // Draw Auto-Rickshaws
        for (const car of Object.values(racersRef.current)) {
          if (!car.alive) continue;
          ctx.save();
          ctx.translate(car.x, car.y);

          if (now < car.shieldUntil) {
            ctx.beginPath();
            ctx.arc(0, 0, car.r + 6, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(255,255,255,0.85)';
            ctx.lineWidth = 2.5;
            ctx.stroke();
          }

          ctx.rotate(car.angle);

          // Auto shadow
          ctx.beginPath();
          ctx.arc(2, 3, car.r, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.fill();

          // Body chassis
          ctx.beginPath();
          ctx.roundRect(-car.r, -car.r * 0.8, car.r * 1.95, car.r * 1.6, 10);
          ctx.fillStyle = car.color;
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = '#1E2433';
          ctx.stroke();

          // Black hood roof canopy (classic Kerala Auto look)
          ctx.beginPath();
          ctx.roundRect(-car.r * 0.72, -car.r * 0.62, car.r * 1.1, car.r * 1.24, 6);
          ctx.fillStyle = '#1E2433';
          ctx.fill();

          // Front headlights
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(car.r * 0.85, -car.r * 0.42, 3.2, 0, Math.PI * 2);
          ctx.arc(car.r * 0.85, car.r * 0.42, 3.2, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();

          // Name tag
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#1E2433';
          ctx.fillText(
            `${car.name.split(' ')[0]}${car.kills > 0 ? ` (${car.kills})` : ''}`,
            car.x,
            car.y - car.r - 6
          );
        }

        // Particles
        for (const pt of particlesRef.current) {
          ctx.globalAlpha = Math.max(0, Math.min(1, pt.life * 1.6));
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
          ctx.fillStyle = pt.color;
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        // Floating Touch Joystick overlay
        if (joyOriginRef.current && joyCurrentRef.current) {
          const orig = joyOriginRef.current;
          const cur = joyCurrentRef.current;
          ctx.beginPath();
          ctx.arc(orig.x, orig.y, 44, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(30, 58, 95, 0.16)';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = 'rgba(30, 58, 95, 0.5)';
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(cur.x, cur.y, 18, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(200, 75, 49, 0.85)';
          ctx.fill();
        }

        ctx.restore();
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [phase, isHost, profile.id, mutateRoomState, sound, syncScoresToRoom]);

  const toCanvasCoords = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * ARENA_SIZE,
      y: ((e.clientY - rect.top) / rect.height) * ARENA_SIZE,
    };
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'playing') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toCanvasCoords(e);
    joyOriginRef.current = pt;
    joyCurrentRef.current = pt;
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!joyOriginRef.current) return;
    const pt = toCanvasCoords(e);
    const dx = pt.x - joyOriginRef.current.x;
    const dy = pt.y - joyOriginRef.current.y;
    const dist = Math.hypot(dx, dy);
    const maxR = 44;
    const clampedDist = Math.min(maxR, dist);
    const ang = Math.atan2(dy, dx);

    joyCurrentRef.current = {
      x: joyOriginRef.current.x + Math.cos(ang) * clampedDist,
      y: joyOriginRef.current.y + Math.sin(ang) * clampedDist,
    };
    localInputRef.current = {
      ...localInputRef.current,
      dx: dist > 4 ? (Math.cos(ang) * clampedDist) / maxR : 0,
      dy: dist > 4 ? (Math.sin(ang) * clampedDist) / maxR : 0,
    };
    pushLocalInput();
  };

  const handlePointerUp = () => {
    joyOriginRef.current = null;
    joyCurrentRef.current = null;
    localInputRef.current = { ...localInputRef.current, dx: 0, dy: 0 };
    pushLocalInput(true);
  };

  const handlePlayAgain = async () => {
    if (!isHost || !gameState) return;
    sound.playPaperRustle();
    await mutateRoomState<BumperGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs) return null;
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      const fresh = createInitialBumperState(ordered, gs.settings);
      racersRef.current = fresh.racers;
      arenaRadiusRef.current = fresh.arenaRadius;
      return {
        ...curr,
        players: syncScoresToRoom(curr.players, fresh.racers),
        gameState: fresh,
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
      <div className="mx-auto max-w-4xl px-3 py-4 sm:px-4">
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
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-2.5 py-2 sm:gap-3 sm:px-4 sm:py-3">
      <div className="paper-card flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 sm:px-3.5 sm:py-2">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#FDF5E2] px-2 py-0.5 text-[11px] font-extrabold text-[#9B6B0D] sm:text-xs">
            <Flame className="h-3.5 w-3.5 text-[#C84B31]" />
            {gameState.settings.mode === 'royale' ? 'റൊയാൽ' : 'റിംഗ്-ഔട്ട്'}
          </span>
          <span className="truncate text-xs font-bold text-[#1E3A5F]">
            {bannerText || gameState.lastAction}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF4FB] px-2.5 py-1 text-xs font-extrabold text-[#1E3A5F]">
            <Clock className="h-3.5 w-3.5" /> {secondsLeft}s
          </span>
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
            onClick={() => setDrawerOpen((v) => !v)}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[#E2DCD0] bg-white px-2 py-1 text-xs font-bold text-[#1E3A5F] lg:hidden"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            ചാറ്റ്
          </button>
          {isHost && (
            <button
              type="button"
              onClick={handleBackToLobby}
              className="min-h-[36px] rounded-xl border border-[#E2DCD0] bg-white px-2.5 py-1 text-xs font-bold text-[#64748B]"
            >
              Lobby
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 lg:grid-cols-12 lg:gap-3">
        <div className="flex flex-col items-center gap-2 lg:col-span-8">
          <div className="paper-card relative flex w-full flex-col items-center p-2 sm:p-4">
            <canvas
              ref={canvasRef}
              data-testid="bumper-canvas"
              width={ARENA_SIZE}
              height={ARENA_SIZE}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="aspect-square w-full max-w-[310px] rounded-2xl border-2 border-[#1E3A5F]/20 shadow-inner touch-none overscroll-none cursor-crosshair sm:max-w-[460px]"
            />

            <div className="mt-2 flex w-full max-w-[310px] items-center justify-between gap-2 sm:mt-3 sm:max-w-[460px] sm:gap-3">
              <p className="text-[11px] font-semibold leading-tight text-[#64748B] sm:text-xs">
                വട്ടത്തിൽ വലിച്ചു തിരിക്കൂ · ബൂസ്റ്റ് അടിക്കൂ!
              </p>
              <button
                type="button"
                data-testid="bumper-boost-btn"
                disabled={dashReadyPct < 100}
                onClick={triggerDash}
                className={`flex min-h-[46px] min-w-[116px] shrink-0 items-center justify-center gap-1.5 rounded-2xl px-3.5 py-1.5 font-display text-sm font-black text-white shadow-lg transition active:scale-95 sm:min-h-[54px] sm:min-w-[130px] ${
                  dashReadyPct >= 100
                    ? 'bg-[#C84B31] hover:bg-[#B33D25]'
                    : 'bg-slate-400'
                }`}
              >
                <Zap className="h-4 w-4 fill-current" />
                {dashReadyPct >= 100 ? 'BOOST!' : `${dashReadyPct}%`}
              </button>
            </div>
          </div>

          <ReactionBar />
        </div>

        <div className={`${drawerOpen ? 'flex' : 'hidden'} flex-col gap-3 lg:col-span-4 lg:flex`}>
          <ScoreboardDrawer />
          <MiniChat compact />
        </div>
      </div>
    </div>
  );
}
