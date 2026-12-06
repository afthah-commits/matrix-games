import confetti from 'canvas-confetti';
import { Layers } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  BASE_BLOCK_W,
  BLOCK_H,
  STACK_COLORS,
  TOWER_H,
  TOWER_W,
  createInitialTowerStackerState,
  type PlacedBlock,
} from './engine';
import type { TowerStackerGameState } from './types';

interface FallingPiece {
  x: number;
  y: number;
  w: number;
  vy: number;
  color: string;
  life: number;
}

export function TowerStackerGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();

  const gameState = room?.gameState as TowerStackerGameState | null | undefined;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stackRef = useRef<PlacedBlock[]>([
    {
      x: (TOWER_W - BASE_BLOCK_W) / 2,
      y: TOWER_H - 36,
      w: BASE_BLOCK_W,
      color: STACK_COLORS[0],
    },
  ]);
  const moverRef = useRef({ x: 40, w: BASE_BLOCK_W, dir: 1, active: true });
  const fallingRef = useRef<FallingPiece[]>([]);
  const localScoreRef = useRef(0);
  const [myHeight, setMyHeight] = useState(1);
  const [myScore, setMyScore] = useState(0);
  const [banner, setBanner] = useState('Tap to drop the block!');

  const playerMap = useMemo(() => {
    const map: Record<string, Player> = {};
    playersList.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [playersList]);

  const phase = gameState?.phase ?? null;
  const speedMode = gameState?.settings.speed ?? 'normal';
  const targetBlocks = gameState?.settings.targetBlocks ?? 15;
  const iFinished = Boolean(gameState?.finished[profile.id]);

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

  const botIds = useMemo(() => {
    if (!gameState || gameState.phase !== 'playing') return [];
    return gameState.playerOrder.filter(
      (pid) => playerMap[pid]?.isBot && !gameState.finished[pid]
    );
  }, [gameState, playerMap]);

  useEffect(() => {
    if (!isHost || phase !== 'playing' || botIds.length === 0) return;
    const nextActAt: Record<string, number> = {};
    const startNow = Date.now();
    botIds.forEach((id, idx) => {
      nextActAt[id] = getInitialBotNextActAt(idx, startNow);
    });

    const id = window.setInterval(() => {
      const now = Date.now();
      const dueIds = botIds.filter((bId) => now >= (nextActAt[bId] ?? 0));
      if (dueIds.length === 0) return;

      dueIds.forEach((bId, idx) => {
        nextActAt[bId] = now + getBotThinkDelayMs(idx);
      });

      void mutateRoomState<TowerStackerGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'playing') return null;
        const nextHeights = { ...gs.heights };
        const nextFinished = { ...gs.finished };
        const nextScores = { ...gs.scores };

        for (const bId of dueIds) {
          if (nextFinished[bId]) continue;
          const missChance = gs.settings.speed === 'turbo' ? 0.14 : 0.08;
          if (Math.random() < missChance && (nextHeights[bId] ?? 1) > 4) {
            nextFinished[bId] = true;
          } else {
            nextHeights[bId] = (nextHeights[bId] ?? 1) + 1;
            nextScores[bId] = (nextScores[bId] ?? 0) + 18;
            if (nextHeights[bId] >= gs.settings.targetBlocks) {
              nextFinished[bId] = true;
              nextScores[bId] += 50;
            }
          }
        }

        const allDone = gs.playerOrder.every((pid) => nextFinished[pid]);
        const someoneHitTarget = gs.playerOrder.some(
          (pid) => (nextHeights[pid] ?? 0) >= gs.settings.targetBlocks
        );

        return {
          ...curr,
          players: syncScoresToRoom(curr.players, nextScores),
          gameState: {
            ...gs,
            phase: allDone || someoneHitTarget ? 'podium' : 'playing',
            heights: nextHeights,
            finished: nextFinished,
            scores: nextScores,
          },
        };
      });
    }, 400);
    return () => window.clearInterval(id);
  }, [isHost, phase, botIds, mutateRoomState, syncScoresToRoom]);

  const dropBlock = useCallback(() => {
    if (phase !== 'playing' || iFinished || !moverRef.current.active) return;

    const top = stackRef.current[stackRef.current.length - 1];
    const mv = moverRef.current;
    const overlapLeft = Math.max(top.x, mv.x);
    const overlapRight = Math.min(top.x + top.w, mv.x + mv.w);
    const overlapW = overlapRight - overlapLeft;

    if (overlapW <= 4) {
      mv.active = false;
      sound.playEliminate();
      setBanner('Missed the stack! Tower capped.');
      fallingRef.current.push({
        x: mv.x,
        y: top.y - BLOCK_H,
        w: mv.w,
        vy: 40,
        color: STACK_COLORS[stackRef.current.length % STACK_COLORS.length],
        life: 0.8,
      });

      void mutateRoomState<TowerStackerGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'playing') return null;
        const nextFinished = { ...gs.finished, [profile.id]: true };
        const allDone = gs.playerOrder.every((pid) => nextFinished[pid]);
        return {
          ...curr,
          players: syncScoresToRoom(curr.players, {
            ...gs.scores,
            [profile.id]: localScoreRef.current,
          }),
          gameState: {
            ...gs,
            phase: allDone ? 'podium' : 'playing',
            finished: nextFinished,
            scores: { ...gs.scores, [profile.id]: localScoreRef.current },
          },
        };
      });
      return;
    }

    const perfect = Math.abs(mv.x - top.x) <= 5;
    const placedW = perfect ? top.w : overlapW;
    const placedX = perfect ? top.x : overlapLeft;
    const color = STACK_COLORS[stackRef.current.length % STACK_COLORS.length];

    if (!perfect) {
      const cutX = mv.x < top.x ? mv.x : overlapRight;
      const cutW = mv.w - overlapW;
      fallingRef.current.push({
        x: cutX,
        y: top.y - BLOCK_H,
        w: cutW,
        vy: 30,
        color,
        life: 0.65,
      });
    }

    const newY = top.y - BLOCK_H;
    stackRef.current.push({ x: placedX, y: newY, w: placedW, color });
    const nextHeight = stackRef.current.length;
    setMyHeight(nextHeight);

    const pts = perfect ? 30 : 15;
    localScoreRef.current += pts;
    setMyScore(localScoreRef.current);
    setBanner(perfect ? '✨ PERFECT ALIGN! +30' : `+${pts} Stacked!`);
    sound.playPop();

    const reachedGoal = nextHeight >= targetBlocks;
    if (reachedGoal) {
      mv.active = false;
      localScoreRef.current += 50;
      setMyScore(localScoreRef.current);
    } else {
      mv.w = placedW;
      mv.x = mv.dir > 0 ? 10 : TOWER_W - placedW - 10;
    }

    void mutateRoomState<TowerStackerGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs || gs.phase !== 'playing') return null;
      const nextHeights = { ...gs.heights, [profile.id]: nextHeight };
      const nextScores = { ...gs.scores, [profile.id]: localScoreRef.current };
      const nextFinished = {
        ...gs.finished,
        [profile.id]: reachedGoal ? true : gs.finished[profile.id],
      };
      const done = reachedGoal || gs.playerOrder.every((pid) => nextFinished[pid]);
      return {
        ...curr,
        players: syncScoresToRoom(curr.players, nextScores),
        gameState: {
          ...gs,
          phase: done ? 'podium' : 'playing',
          heights: nextHeights,
          finished: nextFinished,
          scores: nextScores,
          lastAction: reachedGoal
            ? `🏗️ ${profile.name} reached ${targetBlocks} blocks first!`
            : gs.lastAction,
        },
      };
    });
  }, [
    iFinished,
    mutateRoomState,
    phase,
    profile.id,
    profile.name,
    sound,
    syncScoresToRoom,
    targetBlocks,
  ]);

  useEffect(() => {
    if (phase !== 'playing') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        dropBlock();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, dropBlock]);

  // 60fps Swing + Camera Pan Loop
  useEffect(() => {
    if (phase !== 'playing') return;
    stackRef.current = [
      {
        x: (TOWER_W - BASE_BLOCK_W) / 2,
        y: TOWER_H - 36,
        w: BASE_BLOCK_W,
        color: STACK_COLORS[0],
      },
    ];
    moverRef.current = { x: 20, w: BASE_BLOCK_W, dir: 1, active: true };
    fallingRef.current = [];
    localScoreRef.current = 0;

    let rafId = 0;
    let lastPerf = performance.now();

    const loop = (perfNow: number) => {
      const dt = Math.min(0.033, Math.max(0.004, (perfNow - lastPerf) / 1000));
      lastPerf = perfNow;

      const mv = moverRef.current;
      if (mv.active) {
        const levelBoost = Math.min(120, stackRef.current.length * 8);
        const spd = (speedMode === 'turbo' ? 245 : 175) + levelBoost;
        mv.x += mv.dir * spd * dt;
        if (mv.x <= 8) {
          mv.x = 8;
          mv.dir = 1;
        } else if (mv.x + mv.w >= TOWER_W - 8) {
          mv.x = TOWER_W - mv.w - 8;
          mv.dir = -1;
        }
      }

      fallingRef.current = fallingRef.current
        .map((fp) => ({
          ...fp,
          vy: fp.vy + 420 * dt,
          y: fp.y + fp.vy * dt,
          life: fp.life - dt,
        }))
        .filter((fp) => fp.life > 0);

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        ctx.clearRect(0, 0, TOWER_W, TOWER_H);
        ctx.fillStyle = '#FFFDF8';
        ctx.fillRect(0, 0, TOWER_W, TOWER_H);

        // Scroll camera upward cleanly as tower grows
        const topY = stackRef.current[stackRef.current.length - 1].y;
        const camOffsetY = Math.max(0, 210 - topY);

        ctx.save();
        ctx.translate(0, camOffsetY);

        for (const b of stackRef.current) {
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.roundRect(b.x, b.y, b.w, BLOCK_H - 2, 4);
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#1E2433';
          ctx.stroke();
        }

        if (mv.active) {
          const swingColor =
            STACK_COLORS[stackRef.current.length % STACK_COLORS.length];
          const swingY = topY - BLOCK_H;
          ctx.fillStyle = swingColor;
          ctx.beginPath();
          ctx.roundRect(mv.x, swingY, mv.w, BLOCK_H - 2, 4);
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#1E2433';
          ctx.stroke();
        }

        for (const fp of fallingRef.current) {
          ctx.globalAlpha = Math.max(0, fp.life * 1.4);
          ctx.fillStyle = fp.color;
          ctx.fillRect(fp.x, fp.y, fp.w, BLOCK_H - 2);
        }
        ctx.globalAlpha = 1;

        ctx.restore();
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [phase, speedMode]);

  const handlePlayAgain = async () => {
    if (!isHost || !gameState) return;
    sound.playPaperRustle();
    await mutateRoomState<TowerStackerGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs) return null;
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      return {
        ...curr,
        players: syncScoresToRoom(curr.players, {}),
        gameState: createInitialTowerStackerState(ordered, gs.settings),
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
          <span className="inline-flex items-center gap-1 rounded-lg bg-[#FDF5E2] px-2.5 py-1 text-xs font-extrabold text-[#9B6B0D]">
            <Layers className="h-3.5 w-3.5" /> {myHeight}/{targetBlocks} Blocks
          </span>
          <span className="text-xs font-bold text-[#1E3A5F]">
            Score: {myScore} · {banner}
          </span>
        </div>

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

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="flex flex-col items-center gap-3 lg:col-span-8">
          <div className="paper-card flex w-full flex-col items-center gap-3 p-3 sm:p-4">
            <canvas
              ref={canvasRef}
              width={TOWER_W}
              height={TOWER_H}
              onPointerDown={dropBlock}
              className="aspect-[360/440] w-full max-w-[360px] rounded-2xl border-2 border-[#1E3A5F]/20 shadow-inner touch-none cursor-pointer"
            />
            <button
              type="button"
              disabled={iFinished}
              onPointerDown={dropBlock}
              className="flex min-h-[54px] w-full max-w-[360px] items-center justify-center rounded-2xl bg-[#C84B31] px-6 py-3 font-display text-base font-black text-white shadow-md active:scale-95 disabled:bg-slate-300"
            >
              {iFinished ? 'Tower Complete — Watching Rivals' : '📦 DROP BLOCK!'}
            </button>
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
