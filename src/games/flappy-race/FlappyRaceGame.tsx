import confetti from 'canvas-confetti';
import { Bird, MessageSquare } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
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
  BIRD_R,
  BIRD_X,
  FLAPPY_H,
  FLAPPY_W,
  PIPE_W,
  createInitialFlappyState,
  stepFlappyPhysics,
} from './engine';
import type { FlappyBirdState, FlappyGameState } from './types';

export function FlappyRaceGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();
  const { themeId, theme, cycleTheme } = useBoardTheme();
  const themeRef = useRef(theme);
  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  const gameState = room?.gameState as FlappyGameState | null | undefined;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<FlappyGameState | null>(null);
  const flapInputsRef = useRef<Record<string, number>>({});
  const myFlapSeqRef = useRef(0);
  const lastSyncRef = useRef(0);
  const [statusLabel, setStatusLabel] = useState('പറക്കാം! തൊട്ടോളൂ 🐦');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const phase = gameState?.phase ?? null;

  const syncScoresToRoom = useCallback(
    (currPlayers: Record<string, Player>, birds: Record<string, FlappyBirdState>) => {
      const updated = { ...currPlayers };
      for (const b of Object.values(birds)) {
        if (updated[b.id]) {
          updated[b.id] = { ...updated[b.id], score: b.score };
        }
      }
      return updated;
    },
    []
  );

  useEffect(() => {
    if (!gameState) return;
    if (!isHost || !simRef.current) {
      simRef.current = gameState;
    }
    flapInputsRef.current = { ...(gameState.flapInputs || {}) };
  }, [gameState, isHost]);

  useEffect(() => {
    if (phase === 'podium') {
      sound.playFanfare();
      confetti({ particleCount: 70, spread: 65, origin: { y: 0.7 } });
    }
  }, [phase, sound]);

  const handleFlap = useCallback(() => {
    if (phase !== 'playing') return;
    sound.playPop();
    navigator.vibrate?.(12);
    myFlapSeqRef.current += 1;
    const seq = myFlapSeqRef.current;
    flapInputsRef.current[profile.id] = seq;

    if (!isHost) {
      void mutateRoomState<FlappyGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'playing') return null;
        return {
          ...curr,
          gameState: {
            ...gs,
            flapInputs: { ...(gs.flapInputs || {}), [profile.id]: seq },
          },
        };
      });
    }
  }, [isHost, mutateRoomState, phase, profile.id, sound]);

  useEffect(() => {
    if (phase !== 'playing') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        handleFlap();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, handleFlap]);

  useEffect(() => {
    if (phase !== 'playing') return;
    let rafId = 0;
    let lastPerf = performance.now();

    const loop = (perfNow: number) => {
      const dt = Math.min(0.033, Math.max(0.004, (perfNow - lastPerf) / 1000));
      lastPerf = perfNow;
      const now = Date.now();
      const state = simRef.current;

      if (state && state.phase === 'playing') {
        if (isHost) {
          const merged = {
            ...flapInputsRef.current,
            [profile.id]: myFlapSeqRef.current,
          };
          const step = stepFlappyPhysics(state, merged, dt);
          simRef.current = step.nextState;
          if (step.anyCrashed) {
            sound.playBombSplat();
            navigator.vibrate?.(35);
          }

          const done = step.nextState.phase === 'podium';
          if (done || now - lastSyncRef.current >= 90) {
            lastSyncRef.current = now;
            const snap = step.nextState;
            setStatusLabel(snap.lastAction);
            void mutateRoomState<FlappyGameState>((curr) => {
              const curGs = curr.gameState;
              if (!curGs || curGs.phase !== 'playing') return null;
              return {
                ...curr,
                players: syncScoresToRoom(curr.players, snap.birds),
                gameState: snap,
              };
            });
          }
        }

        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        const draw = simRef.current;
        if (canvas && ctx && draw) {
          const activeTheme = themeRef.current;
          ctx.clearRect(0, 0, FLAPPY_W, FLAPPY_H);

          // Notebook sky backdrop
          const sky = ctx.createLinearGradient(0, 0, 0, FLAPPY_H);
          sky.addColorStop(0, activeTheme.surfaceSecondary);
          sky.addColorStop(1, activeTheme.surfacePrimary);
          ctx.fillStyle = sky;
          ctx.fillRect(0, 0, FLAPPY_W, FLAPPY_H);

          // Pipes
          for (const p of draw.pipes || []) {
            const topH = p.gapY - p.gapH / 2;
            const botY = p.gapY + p.gapH / 2;
            ctx.fillStyle = activeTheme.frameInner;
            ctx.strokeStyle = '#1E2433';
            ctx.lineWidth = 2.5;
            ctx.fillRect(p.x, 0, PIPE_W, topH);
            ctx.strokeRect(p.x, -2, PIPE_W, topH + 2);
            ctx.fillRect(p.x - 4, topH - 14, PIPE_W + 8, 14);
            ctx.strokeRect(p.x - 4, topH - 14, PIPE_W + 8, 14);

            ctx.fillRect(p.x, botY, PIPE_W, FLAPPY_H - 22 - botY);
            ctx.strokeRect(p.x, botY, PIPE_W, FLAPPY_H - 22 - botY);
            ctx.fillRect(p.x - 4, botY, PIPE_W + 8, 14);
            ctx.strokeRect(p.x - 4, botY, PIPE_W + 8, 14);
          }

          // Ground strip
          ctx.fillStyle = '#D9B98B';
          ctx.fillRect(0, FLAPPY_H - 22, FLAPPY_W, 22);
          ctx.fillStyle = activeTheme.lineColor;
          ctx.fillRect(0, FLAPPY_H - 22, FLAPPY_W, 5);

          // Birds
          for (const b of Object.values(draw.birds || {})) {
            ctx.save();
            if (!b.alive) ctx.globalAlpha = 0.25;
            ctx.translate(BIRD_X, b.y);
            ctx.rotate(Math.max(-0.5, Math.min(0.6, b.vy / 420)));

            ctx.beginPath();
            ctx.arc(0, 0, BIRD_R, 0, Math.PI * 2);
            ctx.fillStyle = b.color;
            ctx.fill();
            ctx.lineWidth = b.id === profile.id ? 3 : 2;
            ctx.strokeStyle = '#1E2433';
            ctx.stroke();

            // Wing & Beak
            ctx.beginPath();
            ctx.ellipse(-3, 2, 6, 4, 0, 0, Math.PI * 2);
            ctx.fillStyle = '#FFFDF8';
            ctx.fill();

            ctx.beginPath();
            ctx.moveTo(BIRD_R - 2, -3);
            ctx.lineTo(BIRD_R + 7, 1);
            ctx.lineTo(BIRD_R - 2, 5);
            ctx.closePath();
            ctx.fillStyle = '#F97316';
            ctx.fill();

            ctx.beginPath();
            ctx.arc(5, -4, 3, 0, Math.PI * 2);
            ctx.fillStyle = '#FFFFFF';
            ctx.fill();
            ctx.beginPath();
            ctx.arc(6, -4, 1.5, 0, Math.PI * 2);
            ctx.fillStyle = '#1E2433';
            ctx.fill();
            ctx.restore();

            if (b.alive) {
              ctx.font = 'bold 10px sans-serif';
              ctx.textAlign = 'center';
              ctx.fillStyle = b.id === profile.id ? '#C84B31' : '#1E3A5F';
              ctx.fillText(b.name.split(' ')[0], BIRD_X, b.y - BIRD_R - 5);
            }
          }
        }
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [phase, isHost, profile.id, mutateRoomState, sound, syncScoresToRoom]);

  const handlePlayAgain = async () => {
    if (!isHost || !gameState) return;
    sound.playPaperRustle();
    await mutateRoomState<FlappyGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs) return null;
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      const fresh = createInitialFlappyState(ordered, gs.settings);
      simRef.current = fresh;
      return {
        ...curr,
        players: syncScoresToRoom(curr.players, fresh.birds),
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
            <Bird className="h-3.5 w-3.5" /> ഫ്ലാപ്പി റേസ്
          </span>
          <span className="truncate text-xs font-bold text-[#1E3A5F]">{statusLabel}</span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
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

      {/* Live Birds / Distance Strip */}
      <div className="flex flex-wrap gap-1.5">
        {Object.values(gameState.birds || {}).map((b) => (
          <span
            key={b.id}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
              !b.alive
                ? 'border-slate-200 bg-slate-100 text-slate-400 line-through'
                : b.id === profile.id
                  ? 'border-[#2E6F40]/40 bg-[#E8F3EB] text-[#2E6F40]'
                  : 'border-[#E2DCD0] bg-[#FFFDF8] text-[#1E3A5F]'
            }`}
          >
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: b.color }}
            />
            <span className="max-w-[70px] truncate">{b.name}</span>
            <span className="font-extrabold">{b.distance}m</span>
          </span>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-2 lg:grid-cols-12 lg:gap-3">
        <div className="flex flex-col items-center gap-2 lg:col-span-8">
          <div className="paper-card flex w-full flex-col items-center gap-2 p-2 sm:gap-3 sm:p-4">
            <canvas
              ref={canvasRef}
              data-testid="flappy-canvas"
              width={FLAPPY_W}
              height={FLAPPY_H}
              onPointerDown={handleFlap}
              className="aspect-[3/2] w-full max-w-[360px] rounded-2xl border-2 border-[#1E3A5F]/20 shadow-inner touch-none overscroll-none cursor-pointer sm:max-w-[540px]"
            />
            <button
              type="button"
              data-testid="flappy-flap-btn"
              onPointerDown={handleFlap}
              className="flex min-h-[48px] w-full max-w-[360px] touch-manipulation items-center justify-center gap-2 rounded-2xl bg-[#2E6F40] px-6 py-2.5 font-display text-sm font-black text-white shadow-md active:scale-95 sm:min-h-[54px] sm:max-w-[540px] sm:text-base"
            >
              പറക്കാം 🐦 (FLAP!)
            </button>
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
