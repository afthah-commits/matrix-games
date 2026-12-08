import confetti from 'canvas-confetti';
import { ArrowLeft, ArrowRight, ArrowUp, Clock, MessageSquare } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { BoardThemeButton } from '../../components/room/BoardThemeButton';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { getBotThinkDelayMs, getInitialBotNextActAt } from '../../utils/botPacing';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { useBoardTheme } from '../../utils/boardThemes';
import { FinalPodium } from '../kallanum-policeum/components/FinalPodium';
import {
  LANE_CENTERS,
  TRACK_H,
  TRACK_W,
  createInitialLaneRunnerState,
} from './engine';
import type { LaneRunnerGameState } from './types';

interface TrackItem {
  id: number;
  lane: 0 | 1 | 2;
  y: number;
  kind: 'coin' | 'barrier' | 'hurdle';
  hit: boolean;
}

export function LaneRunnerGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();
  const { themeId, theme, cycleTheme } = useBoardTheme();
  const themeRef = useRef(theme);
  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  const gameState = room?.gameState as LaneRunnerGameState | null | undefined;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const laneRef = useRef<0 | 1 | 2>(1);
  const runnerXRef = useRef<number>(LANE_CENTERS[1]);
  const jumpTimerRef = useRef<number>(0);
  const itemsRef = useRef<TrackItem[]>([]);
  const localScoreRef = useRef<number>(0);
  const lastSyncRef = useRef<number>(0);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const shakeRef = useRef<number>(0);

  const [secondsLeft, setSecondsLeft] = useState(45);
  const [myScore, setMyScore] = useState(0);
  const [statusBanner, setStatusBanner] = useState('ഓടി നാണയം പിടിക്കൂ! 🪙');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const playerMap = useMemo(() => {
    const map: Record<string, Player> = {};
    playersList.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [playersList]);

  const phase = gameState?.phase ?? null;
  const endsAt = gameState?.endsAt ?? 0;

  const syncScoresToRoom = useCallback(
    (currPlayers: Record<string, Player>, scores: Record<string, number>) => {
      const updated = { ...currPlayers };
      for (const [pid, sc] of Object.entries(scores)) {
        if (updated[pid]) {
          updated[pid] = { ...updated[pid], score: sc };
        }
      }
      return updated;
    },
    []
  );

  useEffect(() => {
    if (phase === 'podium') {
      sound.playFanfare();
      confetti({ particleCount: 70, spread: 65, origin: { y: 0.7 } });
    }
  }, [phase, sound]);

  const botPlayers = useMemo(() => playersList.filter((p) => p.isBot), [playersList]);

  useEffect(() => {
    if (!isHost || phase !== 'playing' || botPlayers.length === 0) return;
    const nextActAt: Record<string, number> = {};
    const startNow = Date.now();
    botPlayers.forEach((b, idx) => {
      nextActAt[b.id] = getInitialBotNextActAt(idx, startNow);
    });

    const id = window.setInterval(() => {
      const now = Date.now();
      const dueBots = botPlayers.filter((b) => now >= (nextActAt[b.id] ?? 0));
      if (dueBots.length === 0) return;

      dueBots.forEach((b, idx) => {
        nextActAt[b.id] = now + getBotThinkDelayMs(idx);
      });

      void mutateRoomState<LaneRunnerGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'playing') return null;
        const nextScores = { ...(gs.scores || {}) };
        for (const bot of dueBots) {
          const delta = Math.random() < 0.14 ? -5 : 10 + Math.floor(Math.random() * 12);
          nextScores[bot.id] = Math.max(0, (nextScores[bot.id] ?? 0) + delta);
        }
        return {
          ...curr,
          players: syncScoresToRoom(curr.players, nextScores),
          gameState: { ...gs, scores: nextScores },
        };
      });
    }, 400);
    return () => window.clearInterval(id);
  }, [isHost, phase, botPlayers, mutateRoomState, syncScoresToRoom]);

  const moveLane = useCallback(
    (dir: -1 | 1) => {
      if (phase !== 'playing') return;
      sound.playPop();
      navigator.vibrate?.(10);
      laneRef.current = Math.max(0, Math.min(2, laneRef.current + dir)) as 0 | 1 | 2;
    },
    [phase, sound]
  );

  const triggerJump = useCallback(() => {
    if (phase !== 'playing' || jumpTimerRef.current > 0.14) return;
    sound.playPop();
    navigator.vibrate?.(14);
    jumpTimerRef.current = 0.68;
  }, [phase, sound]);

  useEffect(() => {
    if (phase !== 'playing') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') moveLane(-1);
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') moveLane(1);
      else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
        e.preventDefault();
        triggerJump();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, moveLane, triggerJump]);

  // 60fps Canvas Loop
  useEffect(() => {
    if (phase !== 'playing') return;
    localScoreRef.current = 0;
    itemsRef.current = [];
    laneRef.current = 1;
    runnerXRef.current = LANE_CENTERS[1];
    jumpTimerRef.current = 0;

    let nextId = 1;
    let spawnTimer = 0.35;
    let stripeOffset = 0;
    let distAccum = 0;
    let rafId = 0;
    let lastPerf = performance.now();

    const loop = (perfNow: number) => {
      const dt = Math.min(0.1, Math.max(0.004, (perfNow - lastPerf) / 1000));
      lastPerf = perfNow;
      const now = Date.now();

      const rem = Math.max(0, Math.ceil((endsAt - now) / 1000));
      setSecondsLeft(rem);
      if (rem === 0 && isHost) {
        void mutateRoomState<LaneRunnerGameState>((curr) => {
          const gs = curr.gameState;
          if (!gs || gs.phase !== 'playing') return null;
          const nextScores = { ...(gs.scores || {}), [profile.id]: localScoreRef.current };
          return {
            ...curr,
            players: syncScoresToRoom(curr.players, nextScores),
            gameState: { ...gs, scores: nextScores, phase: 'podium' },
          };
        });
      }

      const targetX = LANE_CENTERS[laneRef.current];
      runnerXRef.current += (targetX - runnerXRef.current) * Math.min(1, dt * 16);
      if (jumpTimerRef.current > 0) {
        jumpTimerRef.current = Math.max(0, jumpTimerRef.current - dt);
      }

      const speed = 265;
      stripeOffset = (stripeOffset + speed * dt) % 48;
      distAccum += dt * 6;
      if (distAccum >= 1) {
        const whole = Math.floor(distAccum);
        distAccum -= whole;
        localScoreRef.current += whole;
        setMyScore(localScoreRef.current);
      }

      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        const lane = Math.floor(Math.random() * 3) as 0 | 1 | 2;
        const r = Math.random();
        const kind: TrackItem['kind'] =
          r < 0.45 ? 'coin' : r < 0.72 ? 'hurdle' : 'barrier';
        itemsRef.current.push({ id: nextId++, lane, y: -30, kind, hit: false });
        spawnTimer = 0.48 + Math.random() * 0.28;
      }

      const playerY = TRACK_H - 68;
      const jumping = jumpTimerRef.current > 0;

      for (const it of itemsRef.current) {
        it.y += speed * dt;
        if (!it.hit && Math.abs(it.y - playerY) < 22 && it.lane === laneRef.current) {
          if (it.kind === 'coin') {
            it.hit = true;
            sound.playFruitEat();
            navigator.vibrate?.(16);
            localScoreRef.current += 10;
            setMyScore(localScoreRef.current);
            setStatusBanner('🪙 നാണയം +10!');
          } else if (it.kind === 'hurdle' && !jumping) {
            it.hit = true;
            sound.playBombSplat();
            navigator.vibrate?.(35);
            shakeRef.current = 12;
            localScoreRef.current = Math.max(0, localScoreRef.current - 12);
            setMyScore(localScoreRef.current);
            setStatusBanner('🚧 തടസ്സം തട്ടി! -12');
          } else if (it.kind === 'barrier') {
            it.hit = true;
            sound.playBombSplat();
            navigator.vibrate?.(45);
            shakeRef.current = 14;
            localScoreRef.current = Math.max(0, localScoreRef.current - 18);
            setMyScore(localScoreRef.current);
            setStatusBanner('⛔ ബാരിയർ! -18');
          }
        }
      }

      itemsRef.current = itemsRef.current.filter((it) => !it.hit && it.y < TRACK_H + 40);
      shakeRef.current *= Math.pow(0.02, dt);

      if (now - lastSyncRef.current >= 320) {
        lastSyncRef.current = now;
        const sc = localScoreRef.current;
        void mutateRoomState<LaneRunnerGameState>((curr) => {
          const gs = curr.gameState;
          if (!gs || gs.phase !== 'playing') return null;
          const nextScores = { ...(gs.scores || {}), [profile.id]: sc };
          return {
            ...curr,
            players: syncScoresToRoom(curr.players, nextScores),
            gameState: { ...gs, scores: nextScores },
          };
        });
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        ctx.save();
        ctx.clearRect(0, 0, TRACK_W, TRACK_H);
        ctx.translate(
          (Math.random() - 0.5) * shakeRef.current,
          (Math.random() - 0.5) * shakeRef.current
        );

        // Road + Sidewalk Grass themed by BoardTheme
        const activeTheme = themeRef.current;
        ctx.fillStyle = activeTheme.frameInner;
        ctx.fillRect(-10, -10, TRACK_W + 20, TRACK_H + 20);
        ctx.fillStyle = '#475569';
        ctx.fillRect(36, 0, TRACK_W - 72, TRACK_H);

        // Lane Dividers
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 3;
        ctx.setLineDash([24, 24]);
        ctx.lineDashOffset = -stripeOffset;
        [TRACK_W * 0.36, TRACK_W * 0.64].forEach((lx) => {
          ctx.beginPath();
          ctx.moveTo(lx, 0);
          ctx.lineTo(lx, TRACK_H);
          ctx.stroke();
        });
        ctx.setLineDash([]);

        // Track Items
        for (const it of itemsRef.current) {
          const x = LANE_CENTERS[it.lane];
          if (it.kind === 'coin') {
            ctx.beginPath();
            ctx.arc(x, it.y, 13, 0, Math.PI * 2);
            ctx.fillStyle = '#FACC15';
            ctx.fill();
            ctx.lineWidth = 2.5;
            ctx.strokeStyle = '#9B6B0D';
            ctx.stroke();
          } else if (it.kind === 'hurdle') {
            ctx.fillStyle = '#D97706';
            ctx.fillRect(x - 28, it.y - 8, 56, 14);
            ctx.strokeStyle = '#FFFDF8';
            ctx.lineWidth = 2;
            ctx.strokeRect(x - 28, it.y - 8, 56, 14);
          } else {
            ctx.fillStyle = '#C84B31';
            ctx.beginPath();
            ctx.roundRect(x - 26, it.y - 16, 52, 32, 6);
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle = '#FFFDF8';
            ctx.stroke();
          }
        }

        // Player Runner (with clear parabolic jump arc & shadow!)
        const jumpProgress = jumping ? 1 - jumpTimerRef.current / 0.68 : 0;
        const jumpArc = jumping ? Math.sin(jumpProgress * Math.PI) : 0;
        const jumpLift = jumpArc * 26;
        const jumpScale = 1 + jumpArc * 0.32;

        // Ground shadow
        ctx.save();
        ctx.translate(runnerXRef.current, playerY + 14);
        ctx.beginPath();
        ctx.ellipse(0, 0, Math.max(8, 16 - jumpArc * 6), 5, 0, 0, Math.PI * 2);
        ctx.fillStyle = jumping ? 'rgba(15, 23, 42, 0.25)' : 'rgba(15, 23, 42, 0.38)';
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.translate(runnerXRef.current, playerY - jumpLift);
        ctx.scale(jumpScale, jumpScale);
        ctx.beginPath();
        ctx.arc(0, 0, 17, 0, Math.PI * 2);
        ctx.fillStyle = jumping ? '#FACC15' : '#38BDF8';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#1E2433';
        ctx.stroke();
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🏃', 0, 1);
        ctx.restore();

        ctx.restore();
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [phase, endsAt, isHost, mutateRoomState, profile.id, sound, syncScoresToRoom]);

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Fallback safely
    }
    swipeStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!swipeStartRef.current) return;
    const dx = e.clientX - swipeStartRef.current.x;
    const dy = e.clientY - swipeStartRef.current.y;
    swipeStartRef.current = null;
    if (Math.hypot(dx, dy) < 14) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      moveLane(dx > 0 ? 1 : -1);
    } else if (dy < -14) {
      triggerJump();
    }
  };

  const handlePlayAgain = async () => {
    if (!isHost || !gameState) return;
    sound.playPaperRustle();
    await mutateRoomState<LaneRunnerGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs) return null;
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      return {
        ...curr,
        players: syncScoresToRoom(curr.players, {}),
        gameState: createInitialLaneRunnerState(ordered, gs.settings),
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
          <span className="shrink-0 rounded-lg bg-[#E8F3EB] px-2 py-0.5 text-[11px] font-extrabold text-[#2E6F40] sm:text-xs">
            🏃 സ്കോർ: {myScore}
          </span>
          <span className="truncate text-xs font-bold text-[#1E3A5F]">
            {statusBanner}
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

      {/* Live Rival Score Strip */}
      <div className="flex flex-wrap gap-1.5">
        {(gameState.playerOrder || []).map((pid) => {
          const p = playerMap[pid];
          const sc = (gameState.scores || {})[pid] ?? 0;
          if (!p) return null;
          return (
            <span
              key={pid}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                pid === profile.id
                  ? 'border-[#2E6F40]/40 bg-[#E8F3EB] text-[#2E6F40]'
                  : 'border-[#E2DCD0] bg-[#FFFDF8] text-[#1E3A5F]'
              }`}
            >
              <span className="max-w-[74px] truncate">{p.name}</span>
              <span className="font-extrabold">{sc}</span>
            </span>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-2 lg:grid-cols-12 lg:gap-3">
        <div className="flex flex-col items-center gap-2 lg:col-span-8">
          <div className="paper-card flex w-full flex-col items-center gap-2 p-2 sm:gap-3 sm:p-4">
            <canvas
              ref={canvasRef}
              data-testid="runner-canvas"
              width={TRACK_W}
              height={TRACK_H}
              onPointerDown={handlePointerDown}
              onPointerUp={handlePointerUp}
              className="aspect-[420/440] w-full max-w-[265px] rounded-2xl border-2 border-[#1E3A5F]/20 shadow-inner touch-none overscroll-none sm:max-w-[380px]"
            />
            <div className="grid w-full max-w-[265px] grid-cols-3 gap-1.5 sm:max-w-[380px] sm:gap-2">
              <button
                type="button"
                data-testid="runner-left-btn"
                onClick={() => moveLane(-1)}
                className="flex min-h-[42px] touch-manipulation items-center justify-center gap-1 rounded-2xl bg-[#1E3A5F] px-2 text-xs font-bold text-white shadow active:scale-95 sm:min-h-[52px]"
              >
                <ArrowLeft className="h-4 w-4 sm:h-5 sm:w-5" /> ഇടത്
              </button>
              <button
                type="button"
                data-testid="runner-jump-btn"
                onClick={triggerJump}
                className="flex min-h-[42px] touch-manipulation items-center justify-center gap-1 rounded-2xl bg-[#D97706] px-2 text-xs font-black text-white shadow active:scale-95 sm:min-h-[52px]"
              >
                <ArrowUp className="h-4 w-4 sm:h-5 sm:w-5" /> ചാടാം
              </button>
              <button
                type="button"
                data-testid="runner-right-btn"
                onClick={() => moveLane(1)}
                className="flex min-h-[42px] touch-manipulation items-center justify-center gap-1 rounded-2xl bg-[#1E3A5F] px-2 text-xs font-bold text-white shadow active:scale-95 sm:min-h-[52px]"
              >
                വലത് <ArrowRight className="h-4 w-4 sm:h-5 sm:w-5" />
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
