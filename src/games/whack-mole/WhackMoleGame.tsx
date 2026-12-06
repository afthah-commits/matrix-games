import confetti from 'canvas-confetti';
import { Clock } from 'lucide-react';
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
import { createInitialWhackState } from './engine';
import type { BurrowEntity, WhackGameState } from './types';

const ENTITY_META: Record<
  Exclude<BurrowEntity, 'none'>,
  { emoji: string; label: string; pts: number; ring: string }
> = {
  kokkachi: { emoji: '👹', label: '+10', pts: 10, ring: 'border-[#2E6F40] bg-[#E8F3EB]' },
  golden: { emoji: '👑', label: '+25', pts: 25, ring: 'border-[#D99B26] bg-[#FDF5E2]' },
  helmet: { emoji: '🪖', label: '-15', pts: -15, ring: 'border-[#C84B31] bg-[#FCEAEA]' },
};

export function WhackMoleGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();

  const gameState = room?.gameState as WhackGameState | null | undefined;
  const [holes, setHoles] = useState<BurrowEntity[]>(() =>
    Array.from({ length: 9 }, () => 'none')
  );
  const [secondsLeft, setSecondsLeft] = useState(45);
  const [myScore, setMyScore] = useState(0);
  const localScoreRef = useRef(0);
  const lastSyncRef = useRef(0);

  const phase = gameState?.phase ?? null;
  const endsAt = gameState?.endsAt ?? 0;
  const speed = gameState?.settings.speed ?? 'normal';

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

      void mutateRoomState<WhackGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'playing') return null;
        const nextScores = { ...gs.scores };
        for (const bot of dueBots) {
          const delta = Math.random() < 0.1 ? -10 : 10 + (Math.random() < 0.2 ? 15 : 0);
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

  // Burrow Pop-up & Countdown
  useEffect(() => {
    if (phase !== 'playing' || !endsAt) return;
    localScoreRef.current = 0;

    const intervalMs = speed === 'turbo' ? 520 : 760;
    const popId = window.setInterval(() => {
      setHoles(() => {
        const next: BurrowEntity[] = Array.from({ length: 9 }, () => 'none');
        const activeCount = 1 + Math.floor(Math.random() * 2);
        for (let k = 0; k < activeCount; k++) {
          const idx = Math.floor(Math.random() * 9);
          const roll = Math.random();
          next[idx] = roll < 0.62 ? 'kokkachi' : roll < 0.8 ? 'golden' : 'helmet';
        }
        return next;
      });
    }, intervalMs);

    const clockId = window.setInterval(() => {
      const rem = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setSecondsLeft(rem);
      if (rem === 0 && isHost) {
        void mutateRoomState<WhackGameState>((curr) => {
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
    }, 250);

    return () => {
      window.clearInterval(popId);
      window.clearInterval(clockId);
    };
  }, [phase, endsAt, speed, isHost, mutateRoomState, profile.id, syncScoresToRoom]);

  const handleWhack = (idx: number) => {
    if (phase !== 'playing') return;
    const ent = holes[idx];
    if (ent === 'none') return;

    const meta = ENTITY_META[ent];
    if (meta.pts < 0) sound.playBombSplat();
    else sound.playPop();

    setHoles((prev) => prev.map((v, i) => (i === idx ? 'none' : v)));
    localScoreRef.current = Math.max(0, localScoreRef.current + meta.pts);
    setMyScore(localScoreRef.current);

    const now = Date.now();
    if (now - lastSyncRef.current >= 280) {
      lastSyncRef.current = now;
      const sc = localScoreRef.current;
      void mutateRoomState<WhackGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'playing') return null;
        const nextScores = { ...gs.scores, [profile.id]: sc };
        return {
          ...curr,
          players: syncScoresToRoom(curr.players, nextScores),
          gameState: { ...gs, scores: nextScores },
        };
      });
    }
  };

  const handlePlayAgain = async () => {
    if (!isHost || !gameState) return;
    sound.playPaperRustle();
    await mutateRoomState<WhackGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs) return null;
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      return {
        ...curr,
        players: syncScoresToRoom(curr.players, {}),
        gameState: createInitialWhackState(ordered, gs.settings),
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
            Score: {myScore}
          </span>
          <span className="text-xs font-bold text-[#1E3A5F]">
            👹 +10 · 👑 +25 · 🪖 -15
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
          <div className="paper-card flex w-full flex-col items-center rounded-3xl border-2 border-[#2E6F40]/30 bg-[#E8F3EB] p-4 sm:p-6">
            <div className="grid w-full max-w-[380px] grid-cols-3 gap-3 sm:gap-4">
              {holes.map((ent, idx) => {
                const meta = ent !== 'none' ? ENTITY_META[ent] : null;
                return (
                  <button
                    key={idx}
                    type="button"
                    onPointerDown={() => handleWhack(idx)}
                    className={`flex aspect-square min-h-[84px] flex-col items-center justify-center rounded-full border-4 shadow-inner transition active:scale-90 ${
                      meta
                        ? `${meta.ring} scale-105 shadow-md`
                        : 'border-[#5C3A21] bg-[#7C4A2D]/85'
                    }`}
                  >
                    {meta ? (
                      <>
                        <span className="text-3xl sm:text-4xl">{meta.emoji}</span>
                        <span className="text-[11px] font-black text-[#1E2433]">
                          {meta.label}
                        </span>
                      </>
                    ) : (
                      <span className="h-3 w-8 rounded-full bg-black/25" />
                    )}
                  </button>
                );
              })}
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
