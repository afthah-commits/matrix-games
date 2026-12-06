import confetti from 'canvas-confetti';
import { Clock } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { getBotThinkDelayMs, getInitialBotNextActAt } from '../../utils/botPacing';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { FinalPodium } from '../kallanum-policeum/components/FinalPodium';
import {
  FRUIT_CATALOG,
  SLICE_H,
  SLICE_W,
  createInitialFruitSliceState,
  type FruitSpec,
} from './engine';
import type { FruitSliceGameState } from './types';

interface FlyingFruit {
  id: number;
  spec: FruitSpec;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  sliced: boolean;
}

interface SlicedHalf {
  emoji: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

interface JuiceDot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
}

export function FruitSliceGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();

  const gameState = room?.gameState as FruitSliceGameState | null | undefined;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fruitsRef = useRef<FlyingFruit[]>([]);
  const halvesRef = useRef<SlicedHalf[]>([]);
  const dotsRef = useRef<JuiceDot[]>([]);
  const bladeTrailRef = useRef<Array<{ x: number; y: number; t: number }>>([]);
  const pointerDownRef = useRef(false);
  const localScoreRef = useRef(0);
  const lastScorePushRef = useRef(0);
  const shakeRef = useRef(0);

  const [secondsLeft, setSecondsLeft] = useState(45);
  const [myScore, setMyScore] = useState(0);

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

      void mutateRoomState<FruitSliceGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'playing') return null;
        const nextScores = { ...gs.scores };
        for (const bot of dueBots) {
          const delta = Math.random() < 0.1 ? -10 : 10 + Math.floor(Math.random() * 14);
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

  const pushScore = useCallback(
    (force = false) => {
      const now = Date.now();
      if (!force && now - lastScorePushRef.current < 280) return;
      lastScorePushRef.current = now;
      const sc = localScoreRef.current;

      void mutateRoomState<FruitSliceGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'playing') return null;
        const nextScores = { ...gs.scores, [profile.id]: sc };
        return {
          ...curr,
          players: syncScoresToRoom(curr.players, nextScores),
          gameState: { ...gs, scores: nextScores },
        };
      });
    },
    [mutateRoomState, profile.id, syncScoresToRoom]
  );

  // 60fps Spawn, Physics & Slice Canvas Loop
  useEffect(() => {
    if (phase !== 'playing') return;
    localScoreRef.current = 0;
    fruitsRef.current = [];
    halvesRef.current = [];
    dotsRef.current = [];

    let nextFruitId = 1;
    let spawnCooldown = 0.3;
    let rafId = 0;
    let lastPerf = performance.now();

    const loop = (perfNow: number) => {
      const dt = Math.min(0.033, Math.max(0.004, (perfNow - lastPerf) / 1000));
      lastPerf = perfNow;
      const now = Date.now();

      const rem = Math.max(0, Math.ceil((endsAt - now) / 1000));
      setSecondsLeft(rem);
      if (rem === 0 && isHost) {
        void mutateRoomState<FruitSliceGameState>((curr) => {
          const gs = curr.gameState;
          if (!gs || gs.phase !== 'playing') return null;
          const nextScores = { ...gs.scores, [profile.id]: localScoreRef.current };
          return {
            ...curr,
            players: syncScoresToRoom(curr.players, nextScores),
            gameState: { ...gs, scores: nextScores, phase: 'podium' },
          };
        });
      }

      spawnCooldown -= dt;
      if (spawnCooldown <= 0) {
        const wave = 1 + Math.floor(Math.random() * 3);
        for (let w = 0; w < wave; w++) {
          const spec = FRUIT_CATALOG[Math.floor(Math.random() * FRUIT_CATALOG.length)];
          const x = 60 + Math.random() * (SLICE_W - 120);
          const vx = (SLICE_W / 2 - x) * (0.4 + Math.random() * 0.45);
          fruitsRef.current.push({
            id: nextFruitId++,
            spec,
            x,
            y: SLICE_H + 24,
            vx,
            vy: -(460 + Math.random() * 110),
            rot: 0,
            vRot: (Math.random() - 0.5) * 4,
            sliced: false,
          });
        }
        spawnCooldown = 0.85 + Math.random() * 0.55;
      }

      for (const f of fruitsRef.current) {
        f.vy += 520 * dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.rot += f.vRot * dt;
      }
      fruitsRef.current = fruitsRef.current.filter(
        (f) => !f.sliced && f.y < SLICE_H + 60
      );

      halvesRef.current = halvesRef.current
        .map((h) => ({
          ...h,
          vy: h.vy + 540 * dt,
          x: h.x + h.vx * dt,
          y: h.y + h.vy * dt,
          life: h.life - dt,
        }))
        .filter((h) => h.life > 0);

      dotsRef.current = dotsRef.current
        .map((d) => ({
          ...d,
          vy: d.vy + 320 * dt,
          x: d.x + d.vx * dt,
          y: d.y + d.vy * dt,
          life: d.life - dt,
        }))
        .filter((d) => d.life > 0);

      bladeTrailRef.current = bladeTrailRef.current.filter((pt) => now - pt.t < 150);
      shakeRef.current *= Math.pow(0.02, dt);

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        ctx.save();
        ctx.clearRect(0, 0, SLICE_W, SLICE_H);
        ctx.translate(
          (Math.random() - 0.5) * shakeRef.current,
          (Math.random() - 0.5) * shakeRef.current
        );

        // Wooden kitchen-table backdrop
        ctx.fillStyle = '#F5E7CE';
        ctx.fillRect(-10, -10, SLICE_W + 20, SLICE_H + 20);
        ctx.strokeStyle = 'rgba(139, 90, 43, 0.14)';
        ctx.lineWidth = 2;
        for (let y = 40; y < SLICE_H; y += 50) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(SLICE_W, y);
          ctx.stroke();
        }

        // Juice dots
        for (const d of dotsRef.current) {
          ctx.globalAlpha = Math.max(0, d.life * 1.5);
          ctx.beginPath();
          ctx.arc(d.x, d.y, 4.5, 0, Math.PI * 2);
          ctx.fillStyle = d.color;
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        // Sliced halves
        ctx.font = '26px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const h of halvesRef.current) {
          ctx.globalAlpha = Math.max(0, h.life * 1.4);
          ctx.fillText(h.emoji, h.x, h.y);
        }
        ctx.globalAlpha = 1;

        // Whole flying fruits / bombs
        ctx.font = '38px sans-serif';
        for (const f of fruitsRef.current) {
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.rotate(f.rot);
          ctx.fillText(f.spec.emoji, 0, 0);
          ctx.restore();
        }

        // Blade swipe trail
        const trail = bladeTrailRef.current;
        if (trail.length >= 2) {
          ctx.beginPath();
          trail.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          });
          ctx.strokeStyle = '#1E3A5F';
          ctx.lineWidth = 7;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.stroke();

          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 3;
          ctx.stroke();
        }

        ctx.restore();
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [phase, endsAt, isHost, mutateRoomState, profile.id, syncScoresToRoom]);

  const checkSliceAt = (x: number, y: number) => {
    let comboHits = 0;
    for (const f of fruitsRef.current) {
      if (f.sliced) continue;
      if (Math.hypot(f.x - x, f.y - y) <= f.spec.radius + 10) {
        f.sliced = true;
        if (f.spec.kind === 'bomb') {
          sound.playBombSplat();
          shakeRef.current = 14;
          localScoreRef.current = Math.max(0, localScoreRef.current + f.spec.points);
          setMyScore(localScoreRef.current);
          pushScore(true);
        } else {
          comboHits += 1;
          sound.playFruitEat();
          halvesRef.current.push(
            { emoji: f.spec.emoji, x: f.x - 8, y: f.y, vx: -85, vy: -90, life: 0.65 },
            { emoji: f.spec.emoji, x: f.x + 8, y: f.y, vx: 85, vy: -90, life: 0.65 }
          );
          for (let k = 0; k < 10; k++) {
            const a = Math.random() * Math.PI * 2;
            const spd = 60 + Math.random() * 140;
            dotsRef.current.push({
              x: f.x,
              y: f.y,
              vx: Math.cos(a) * spd,
              vy: Math.sin(a) * spd,
              color: f.spec.color,
              life: 0.55,
            });
          }
          localScoreRef.current += f.spec.points;
        }
      }
    }
    if (comboHits > 0) {
      if (comboHits >= 2) localScoreRef.current += comboHits * 5;
      setMyScore(localScoreRef.current);
      pushScore();
    }
  };

  const toCanvasCoords = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * SLICE_W,
      y: ((e.clientY - rect.top) / rect.height) * SLICE_H,
    };
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'playing') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerDownRef.current = true;
    const pt = toCanvasCoords(e);
    bladeTrailRef.current.push({ ...pt, t: Date.now() });
    checkSliceAt(pt.x, pt.y);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!pointerDownRef.current || phase !== 'playing') return;
    const pt = toCanvasCoords(e);
    bladeTrailRef.current.push({ ...pt, t: Date.now() });
    checkSliceAt(pt.x, pt.y);
  };

  const handlePointerUp = () => {
    pointerDownRef.current = false;
  };

  const handlePlayAgain = async () => {
    if (!isHost || !gameState) return;
    sound.playPaperRustle();
    await mutateRoomState<FruitSliceGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs) return null;
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      return {
        ...curr,
        players: syncScoresToRoom(curr.players, {}),
        gameState: createInitialFruitSliceState(ordered, gs.settings),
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
    <div className="mx-auto flex min-h-[calc(100dvh-64px)] w-full max-w-6xl flex-col gap-3 px-3 py-3 sm:px-4">
      <div className="paper-card flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <span className="rounded-lg bg-[#FDF5E2] px-2.5 py-1 text-xs font-extrabold text-[#9B6B0D]">
            🥭 Score: {myScore}
          </span>
          <span className="text-xs font-bold text-[#1E3A5F]">
            Swipe fruits! Dodge 💣
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF4FB] px-3 py-1 text-xs font-extrabold text-[#1E3A5F]">
            <Clock className="h-3.5 w-3.5" /> {secondsLeft}s
          </span>
          {isHost && (
            <button
              type="button"
              onClick={handleBackToLobby}
              className="min-h-[38px] rounded-xl border border-[#E2DCD0] bg-white px-2.5 py-1 text-xs font-bold text-[#64748B]"
            >
              Lobby
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="flex flex-col items-center gap-3 lg:col-span-8">
          <div className="paper-card flex w-full flex-col items-center p-2.5 sm:p-4">
            <canvas
              ref={canvasRef}
              width={SLICE_W}
              height={SLICE_H}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="aspect-[540/380] w-full max-w-[560px] rounded-2xl border-2 border-[#1E3A5F]/20 shadow-inner touch-none cursor-crosshair"
            />
          </div>
        </div>

        <div className="flex flex-col gap-3 lg:col-span-4">
          <ScoreboardDrawer />
          <ReactionBar />
          <MiniChat compact />
        </div>
      </div>
    </div>
  );
}
