import confetti from 'canvas-confetti';
import { Clock, Split } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { FinalPodium } from '../kallanum-policeum/components/FinalPodium';
import {
  IO_WORLD_H,
  IO_WORLD_W,
  VIEW_H,
  VIEW_W,
  createInitialInkBlobState,
  massToRadius,
  stepInkBlobPhysics,
} from './engine';
import type { BlobInput, InkBlobGameState } from './types';

export function InkBlobGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();

  const gameState = room?.gameState as InkBlobGameState | null | undefined;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simStateRef = useRef<InkBlobGameState | null>(null);
  const inputsRef = useRef<Record<string, BlobInput>>({});
  const localInputRef = useRef<BlobInput>({ dx: 0, dy: 0, splitSeq: 0 });
  const keysRef = useRef<Set<string>>(new Set());
  const joyOriginRef = useRef<{ x: number; y: number } | null>(null);
  const joyCurrRef = useRef<{ x: number; y: number } | null>(null);
  const lastInputSyncRef = useRef<number>(0);
  const lastStateSyncRef = useRef<number>(0);

  const [secondsLeft, setSecondsLeft] = useState(90);
  const [myMass, setMyMass] = useState(24);
  const [feedBanner, setFeedBanner] = useState('');

  const phase = gameState?.phase ?? null;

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
    if (!gameState) return;
    if (!isHost || !simStateRef.current) {
      simStateRef.current = gameState;
    }
    inputsRef.current = { ...gameState.inputs };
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
        void mutateRoomState<InkBlobGameState>((curr) => {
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

  const triggerSplit = useCallback(() => {
    sound.playPop();
    localInputRef.current = {
      ...localInputRef.current,
      splitSeq: localInputRef.current.splitSeq + 1,
    };
    pushLocalInput(true);
  }, [pushLocalInput, sound]);

  // Keyboard support
  useEffect(() => {
    if (phase !== 'playing') return;

    const recompute = () => {
      const k = keysRef.current;
      let dx = 0;
      let dy = 0;
      if (k.has('ArrowLeft') || k.has('KeyA')) dx -= 1;
      if (k.has('ArrowRight') || k.has('KeyD')) dx += 1;
      if (k.has('ArrowUp') || k.has('KeyW')) dy -= 1;
      if (k.has('ArrowDown') || k.has('KeyS')) dy += 1;
      localInputRef.current = { ...localInputRef.current, dx, dy };
      pushLocalInput(true);
    };

    const onDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        triggerSplit();
        return;
      }
      if (
        ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(
          e.code
        )
      ) {
        keysRef.current.add(e.code);
        recompute();
      }
    };

    const onUp = (e: KeyboardEvent) => {
      if (keysRef.current.has(e.code)) {
        keysRef.current.delete(e.code);
        recompute();
      }
    };

    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [phase, pushLocalInput, triggerSplit]);

  // 60fps Canvas Loop + Authoritative Host World Simulation
  useEffect(() => {
    if (phase !== 'playing' || !room) return;

    const playerNames: Record<string, string> = {};
    const playerMeta: Record<string, { color: string; isBot: boolean }> = {};
    const palette = [
      '#1E3A5F',
      '#2E6F40',
      '#C84B31',
      '#D99B26',
      '#7C3AED',
      '#0D9488',
      '#DB2777',
      '#2563EB',
    ];
    playersList.forEach((p, idx) => {
      playerNames[p.id] = p.name;
      playerMeta[p.id] = {
        color: palette[idx % palette.length],
        isBot: Boolean(p.isBot),
      };
    });

    let rafId = 0;
    let lastPerf = performance.now();

    const loop = (perfNow: number) => {
      const dt = Math.min(0.033, Math.max(0.004, (perfNow - lastPerf) / 1000));
      lastPerf = perfNow;
      const now = Date.now();
      const state = simStateRef.current;

      if (state && state.phase === 'playing') {
        setSecondsLeft(Math.max(0, Math.ceil((state.endsAt - now) / 1000)));
        const ownedMass = state.cells
          .filter((c) => c.ownerId === profile.id)
          .reduce((acc, c) => acc + c.mass, 0);
        setMyMass(Math.round(ownedMass));

        if (isHost) {
          const mergedInputs = {
            ...inputsRef.current,
            [profile.id]: localInputRef.current,
          };
          const { nextState, events } = stepInkBlobPhysics(
            state,
            mergedInputs,
            playerNames,
            playerMeta,
            dt,
            now
          );
          simStateRef.current = nextState;

          if (events.eatenEvents.length > 0) {
            const ev = events.eatenEvents[events.eatenEvents.length - 1];
            sound.playFruitEat();
            setFeedBanner(`🫠 ${ev.eaterName} swallowed ${ev.victimName}!`);
          }
          if (events.virusBursts.length > 0) {
            sound.playBombSplat();
          }

          const timeUp = now >= nextState.endsAt;
          if (timeUp || now - lastStateSyncRef.current >= 100) {
            lastStateSyncRef.current = now;
            const snapshot = {
              ...nextState,
              phase: timeUp ? ('podium' as const) : ('playing' as const),
            };
            void mutateRoomState<InkBlobGameState>((curr) => {
              const curGs = curr.gameState;
              if (!curGs || curGs.phase !== 'playing') return null;
              return {
                ...curr,
                players: syncScoresToRoom(curr.players, snapshot.scores),
                gameState: snapshot,
              };
            });
          }
        }

        // Render Viewport centered on my blob(s)
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        const drawState = simStateRef.current;
        if (canvas && ctx && drawState) {
          const myCells = drawState.cells.filter((c) => c.ownerId === profile.id);
          let camX = IO_WORLD_W / 2;
          let camY = IO_WORLD_H / 2;
          if (myCells.length > 0) {
            camX = myCells.reduce((s, c) => s + c.x, 0) / myCells.length;
            camY = myCells.reduce((s, c) => s + c.y, 0) / myCells.length;
          }
          const offsetX = Math.max(0, Math.min(IO_WORLD_W - VIEW_W, camX - VIEW_W / 2));
          const offsetY = Math.max(0, Math.min(IO_WORLD_H - VIEW_H, camY - VIEW_H / 2));

          ctx.clearRect(0, 0, VIEW_W, VIEW_H);

          // School Graph-Paper background
          ctx.fillStyle = '#FFFDF8';
          ctx.fillRect(0, 0, VIEW_W, VIEW_H);

          ctx.save();
          ctx.translate(-offsetX, -offsetY);

          ctx.strokeStyle = '#E2E8F0';
          ctx.lineWidth = 1;
          const startGx = Math.floor(offsetX / 40) * 40;
          const startGy = Math.floor(offsetY / 40) * 40;
          for (let gx = startGx; gx <= offsetX + VIEW_W; gx += 40) {
            ctx.beginPath();
            ctx.moveTo(gx, offsetY);
            ctx.lineTo(gx, offsetY + VIEW_H);
            ctx.stroke();
          }
          for (let gy = startGy; gy <= offsetY + VIEW_H; gy += 40) {
            ctx.beginPath();
            ctx.moveTo(offsetX, gy);
            ctx.lineTo(offsetX + VIEW_W, gy);
            ctx.stroke();
          }

          // World border
          ctx.strokeStyle = '#C84B31';
          ctx.lineWidth = 6;
          ctx.strokeRect(0, 0, IO_WORLD_W, IO_WORLD_H);

          // Food pellets
          for (const f of drawState.foods) {
            if (
              f.x < offsetX - 15 ||
              f.x > offsetX + VIEW_W + 15 ||
              f.y < offsetY - 15 ||
              f.y > offsetY + VIEW_H + 15
            ) {
              continue;
            }
            ctx.beginPath();
            ctx.arc(f.x, f.y, 5, 0, Math.PI * 2);
            ctx.fillStyle = f.color;
            ctx.fill();
          }

          // Spiky ink-eraser viruses
          for (const v of drawState.viruses) {
            ctx.save();
            ctx.translate(v.x, v.y);
            ctx.beginPath();
            const spikes = 16;
            for (let i = 0; i < spikes * 2; i++) {
              const rad = i % 2 === 0 ? v.r + 5 : v.r - 3;
              const ang = (i / (spikes * 2)) * Math.PI * 2;
              const vx = Math.cos(ang) * rad;
              const vy = Math.sin(ang) * rad;
              if (i === 0) ctx.moveTo(vx, vy);
              else ctx.lineTo(vx, vy);
            }
            ctx.closePath();
            ctx.fillStyle = 'rgba(34, 197, 94, 0.35)';
            ctx.fill();
            ctx.lineWidth = 2.5;
            ctx.strokeStyle = '#15803D';
            ctx.stroke();
            ctx.restore();
          }

          // Player blobs sorted by size (smallest drawn first)
          const sortedCells = [...drawState.cells].sort((a, b) => a.mass - b.mass);
          const wobbleT = perfNow / 240;
          for (const c of sortedCells) {
            const r = massToRadius(c.mass);
            ctx.save();
            ctx.translate(c.x, c.y);

            // Organic wobbling membrane
            ctx.beginPath();
            const pts = 20;
            for (let i = 0; i <= pts; i++) {
              const theta = (i / pts) * Math.PI * 2;
              const wob = Math.sin(theta * 5 + wobbleT + c.x * 0.02) * 1.4;
              const px = Math.cos(theta) * (r + wob);
              const py = Math.sin(theta) * (r + wob);
              if (i === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.fillStyle = c.color;
            ctx.fill();
            ctx.lineWidth = 3;
            ctx.strokeStyle = '#1E2433';
            ctx.stroke();

            ctx.font = 'bold 11px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText(c.name.split(' ')[0], 0, -4);
            ctx.font = 'bold 9px monospace';
            ctx.fillText(String(Math.round(c.mass)), 0, 8);
            ctx.restore();
          }

          ctx.restore();

          // Top-Right Mini-Leaderboard Overlay
          const leaders = [...drawState.playerOrder]
            .sort((a, b) => (drawState.scores[b] ?? 0) - (drawState.scores[a] ?? 0))
            .slice(0, 4);
          ctx.fillStyle = 'rgba(255, 253, 248, 0.88)';
          ctx.beginPath();
          ctx.roundRect(VIEW_W - 148, 10, 138, 22 + leaders.length * 18, 10);
          ctx.fill();
          ctx.strokeStyle = 'rgba(30, 58, 95, 0.2)';
          ctx.lineWidth = 1.5;
          ctx.stroke();

          ctx.font = 'bold 10px sans-serif';
          ctx.textAlign = 'left';
          ctx.fillStyle = '#9B6B0D';
          ctx.fillText('TOP BLOBS', VIEW_W - 138, 25);

          leaders.forEach((pid, idx) => {
            const pName = (playerNames[pid] ?? 'Player').split(' ')[0].slice(0, 9);
            const sc = drawState.scores[pid] ?? 0;
            ctx.font = pid === profile.id ? 'bold 10px sans-serif' : '10px sans-serif';
            ctx.fillStyle = pid === profile.id ? '#C84B31' : '#1E3A5F';
            ctx.fillText(`${idx + 1}. ${pName}`, VIEW_W - 138, 42 + idx * 17);
            ctx.textAlign = 'right';
            ctx.fillText(String(sc), VIEW_W - 18, 42 + idx * 17);
            ctx.textAlign = 'left';
          });

          // Touch Joystick overlay
          if (joyOriginRef.current && joyCurrRef.current) {
            ctx.beginPath();
            ctx.arc(joyOriginRef.current.x, joyOriginRef.current.y, 40, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(30,58,95,0.14)';
            ctx.fill();
            ctx.beginPath();
            ctx.arc(joyCurrRef.current.x, joyCurrRef.current.y, 16, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(46,111,64,0.85)';
            ctx.fill();
          }
        }
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [phase, room, playersList, isHost, profile.id, mutateRoomState, sound, syncScoresToRoom]);

  const toViewCoords = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * VIEW_W,
      y: ((e.clientY - rect.top) / rect.height) * VIEW_H,
    };
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'playing') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toViewCoords(e);
    joyOriginRef.current = pt;
    joyCurrRef.current = pt;
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!joyOriginRef.current) return;
    const pt = toViewCoords(e);
    const dx = pt.x - joyOriginRef.current.x;
    const dy = pt.y - joyOriginRef.current.y;
    const dist = Math.hypot(dx, dy);
    const maxR = 40;
    const ang = Math.atan2(dy, dx);
    const clamped = Math.min(maxR, dist);

    joyCurrRef.current = {
      x: joyOriginRef.current.x + Math.cos(ang) * clamped,
      y: joyOriginRef.current.y + Math.sin(ang) * clamped,
    };
    localInputRef.current = {
      ...localInputRef.current,
      dx: dist > 4 ? (Math.cos(ang) * clamped) / maxR : 0,
      dy: dist > 4 ? (Math.sin(ang) * clamped) / maxR : 0,
    };
    pushLocalInput();
  };

  const handlePointerUp = () => {
    joyOriginRef.current = null;
    joyCurrRef.current = null;
    localInputRef.current = { ...localInputRef.current, dx: 0, dy: 0 };
    pushLocalInput(true);
  };

  const handlePlayAgain = async () => {
    if (!isHost || !gameState) return;
    sound.playPaperRustle();
    await mutateRoomState<InkBlobGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs) return null;
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      const fresh = createInitialInkBlobState(ordered, gs.settings);
      simStateRef.current = fresh;
      return {
        ...curr,
        players: syncScoresToRoom(curr.players, fresh.scores),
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
    <div className="mx-auto flex min-h-[calc(100dvh-64px)] w-full max-w-6xl flex-col gap-3 px-3 py-3 sm:px-4">
      <div className="paper-card flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <span className="rounded-lg bg-[#E8F3EB] px-2.5 py-1 text-xs font-extrabold text-[#2E6F40]">
            Mass: {myMass}
          </span>
          <span className="text-xs font-bold text-[#1E3A5F]">
            {feedBanner || gameState.lastAction}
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
          <div className="paper-card flex w-full flex-col items-center gap-3 p-2.5 sm:p-4">
            <canvas
              ref={canvasRef}
              width={VIEW_W}
              height={VIEW_H}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="aspect-[4/3] w-full max-w-[560px] rounded-2xl border-2 border-[#1E3A5F]/20 shadow-inner touch-none cursor-crosshair"
            />

            <div className="flex w-full max-w-[560px] items-center justify-between gap-3">
              <p className="text-xs font-semibold text-[#64748B]">
                Drag anywhere to steer (or WASD). Reach Mass 36+ to SPLIT!
              </p>
              <button
                type="button"
                disabled={myMass < 36}
                onClick={triggerSplit}
                className={`flex min-h-[56px] min-w-[130px] items-center justify-center gap-1.5 rounded-2xl px-4 py-2 font-display text-sm font-black text-white shadow-lg transition active:scale-95 ${
                  myMass >= 36
                    ? 'bg-[#1E3A5F] hover:bg-[#162C49]'
                    : 'bg-slate-400'
                }`}
              >
                <Split className="h-4 w-4" />
                SPLIT
              </button>
            </div>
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
