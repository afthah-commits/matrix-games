import confetti from 'canvas-confetti';
import { Check, Clock, Eye, Skull, Volume2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { getBotThinkDelayMs } from '../../utils/botPacing';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { getAvatarMeta } from '../../utils/avatars';
import { FinalPodium } from '../kallanum-policeum/components/FinalPodium';
import {
  ECHO_PADS,
  createInitialPatternEchoState,
  getWatchStepMs,
  resolveEchoTimeout,
  submitEchoTap,
  transitionWatchToInput,
} from './engine';
import type { PatternEchoGameState } from './types';

export function PatternEchoGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();

  const gameState = room?.gameState as PatternEchoGameState | null | undefined;
  const [activeLitPad, setActiveLitPad] = useState<number | null>(null);
  const [pressedPad, setPressedPad] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(5);
  const lastChimedStepRef = useRef<string>('');

  const playerMap = useMemo(() => {
    const map: Record<string, Player> = {};
    playersList.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [playersList]);

  const phase = gameState?.phase ?? null;
  const roundNumber = gameState?.roundNumber ?? 1;
  const phaseStartedAt = gameState?.phaseStartedAt ?? 0;
  const phaseEndsAt = gameState?.phaseEndsAt ?? 0;
  const speed = gameState?.settings.speed ?? 'normal';
  const sequence = useMemo(() => gameState?.sequence ?? [], [gameState?.sequence]);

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

  // Playback lighting + phase timing
  useEffect(() => {
    if (!phase || phase === 'podium') return;

    const stepMs = getWatchStepMs(speed);
    const id = window.setInterval(() => {
      const now = Date.now();
      const rem = Math.max(0, Math.ceil((phaseEndsAt - now) / 1000));
      setSecondsLeft(rem);

      if (phase === 'watching') {
        const elapsed = now - phaseStartedAt;
        const stepIdx = Math.floor(elapsed / stepMs);
        const withinStep = elapsed % stepMs;

        if (stepIdx >= 0 && stepIdx < sequence.length && withinStep < stepMs * 0.7) {
          const padIdx = sequence[stepIdx];
          setActiveLitPad(padIdx);
          const chimeKey = `${roundNumber}-${stepIdx}`;
          if (lastChimedStepRef.current !== chimeKey) {
            lastChimedStepRef.current = chimeKey;
            const meta = ECHO_PADS[padIdx];
            if (meta) sound.playNote(meta.freq, speed === 'turbo' ? 0.18 : 0.28);
          }
        } else {
          setActiveLitPad(null);
        }

        if (isHost && now >= phaseEndsAt) {
          void mutateRoomState<PatternEchoGameState>((curr) => {
            const gs = curr.gameState;
            if (!gs || gs.phase !== 'watching') return null;
            const nextGs = transitionWatchToInput(gs, Date.now());
            return nextGs ? { ...curr, gameState: nextGs } : null;
          });
        }
      } else if (phase === 'input') {
        setActiveLitPad(null);
        if (isHost && now >= phaseEndsAt) {
          void mutateRoomState<PatternEchoGameState>((curr) => {
            const gs = curr.gameState;
            if (!gs || gs.phase !== 'input') return null;
            const nextGs = resolveEchoTimeout(gs, Date.now());
            if (!nextGs) return null;
            return {
              ...curr,
              players: syncScoresToRoom(curr.players, nextGs.scores),
              gameState: nextGs,
            };
          });
        }
      }
    }, 60);

    return () => window.clearInterval(id);
  }, [
    phase,
    roundNumber,
    phaseStartedAt,
    phaseEndsAt,
    speed,
    sequence,
    isHost,
    mutateRoomState,
    sound,
    syncScoresToRoom,
  ]);

  useEffect(() => {
    if (phase === 'podium') {
      sound.playFanfare();
      confetti({ particleCount: 75, spread: 70, origin: { y: 0.7 } });
    }
  }, [phase, sound]);

  // Practice bot automatic round echo completion
  const botAliveIds = useMemo(() => {
    if (!gameState || gameState.phase !== 'input') return [];
    return gameState.playerOrder.filter(
      (pid) => playerMap[pid]?.isBot && gameState.playerStatus[pid] === 'alive'
    );
  }, [gameState, playerMap]);

  useEffect(() => {
    if (!isHost || phase !== 'input' || botAliveIds.length === 0) return;

    const delay = getBotThinkDelayMs(0) + sequence.length * (speed === 'turbo' ? 200 : 300);
    const timer = window.setTimeout(() => {
      void mutateRoomState<PatternEchoGameState>((curr) => {
        let gs = curr.gameState;
        if (!gs || gs.phase !== 'input') return null;
        let changed = false;

        for (const botId of botAliveIds) {
          if (gs.playerStatus[botId] !== 'alive' || gs.phase !== 'input') continue;
          const botName = curr.players?.[botId]?.name ?? 'Bot';
          const passChance = gs.roundNumber <= 3 ? 0.92 : 0.72;
          const succeeds = Math.random() < passChance;

          if (succeeds) {
            const startIdx = gs.progress[botId] ?? 0;
            for (let i = startIdx; i < gs.sequence.length; i++) {
              const out = submitEchoTap(gs, botId, gs.sequence[i], botName, Date.now());
              if (out) {
                gs = out.nextState;
                changed = true;
              }
              if (gs.phase !== 'input') break;
            }
          } else {
            const curIdx = gs.progress[botId] ?? 0;
            const wrongPad = (gs.sequence[curIdx] + 1) % gs.settings.padCount;
            const out = submitEchoTap(gs, botId, wrongPad, botName, Date.now());
            if (out) {
              gs = out.nextState;
              changed = true;
            }
          }
        }

        if (!changed) return null;
        return {
          ...curr,
          players: syncScoresToRoom(curr.players, gs.scores),
          gameState: gs,
        };
      });
    }, delay);

    return () => window.clearTimeout(timer);
  }, [isHost, phase, roundNumber, botAliveIds, sequence.length, speed, mutateRoomState, syncScoresToRoom]);

  const handlePadTap = async (padIdx: number) => {
    if (!gameState || gameState.phase !== 'input') return;
    if (gameState.playerStatus[profile.id] !== 'alive') return;

    const meta = ECHO_PADS[padIdx];
    if (meta) sound.playNote(meta.freq, 0.2);

    setPressedPad(padIdx);
    window.setTimeout(() => {
      setPressedPad((prev) => (prev === padIdx ? null : prev));
    }, 180);

    const res = await mutateRoomState<PatternEchoGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs || gs.phase !== 'input') return null;
      const out = submitEchoTap(gs, profile.id, padIdx, profile.name, Date.now());
      if (!out) return null;
      return {
        ...curr,
        players: syncScoresToRoom(curr.players, out.nextState.scores),
        gameState: out.nextState,
      };
    });

    if (res?.gameState?.playerStatus[profile.id] === 'eliminated') {
      sound.playEliminate();
    } else if (res?.gameState?.playerStatus[profile.id] === 'cleared') {
      sound.playCatchSuccess();
    }
  };

  const handlePlayAgain = async () => {
    if (!isHost) return;
    sound.playPaperRustle();
    await mutateRoomState<PatternEchoGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs) return null;
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      return {
        ...curr,
        players: syncScoresToRoom(curr.players, {}),
        gameState: createInitialPatternEchoState(ordered, gs.settings),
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

  const pads = ECHO_PADS.slice(0, gameState.settings.padCount);
  const myStatus = gameState.playerStatus[profile.id] ?? 'eliminated';
  const myProgress = gameState.progress[profile.id] ?? 0;

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-64px)] w-full max-w-6xl flex-col gap-3 px-3 py-3 sm:px-4">
      {/* Header */}
      <div className="paper-card flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <span className="rounded-lg bg-[#E8F3EB] px-2.5 py-1 text-xs font-extrabold text-[#2E6F40]">
            Round {gameState.roundNumber} · {gameState.sequence.length} Notes
          </span>
          <span className="text-xs font-bold text-[#1E3A5F]">
            {gameState.lastAction}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold ${
              gameState.phase === 'watching'
                ? 'bg-[#FDF5E2] text-[#9B6B0D]'
                : secondsLeft <= 3
                  ? 'bg-[#FCEAEA] text-[#C84B31] animate-pulse'
                  : 'bg-[#EEF4FB] text-[#1E3A5F]'
            }`}
          >
            {gameState.phase === 'watching' ? (
              <>
                <Eye className="h-3.5 w-3.5" /> Watch Pattern...
              </>
            ) : (
              <>
                <Clock className="h-3.5 w-3.5" /> {secondsLeft}s
              </>
            )}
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
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="flex flex-col gap-3 lg:col-span-8">
          {/* Player Status Strip */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {gameState.playerOrder.map((pid) => {
              const pl = playerMap[pid];
              const av = getAvatarMeta(pl?.avatar || 'chaya');
              const st = gameState.playerStatus[pid];
              const prog = gameState.progress[pid] ?? 0;
              return (
                <div
                  key={pid}
                  className={`flex items-center gap-2 rounded-2xl border p-2.5 transition ${
                    st === 'eliminated'
                      ? 'border-dashed border-slate-300 bg-slate-100 opacity-55'
                      : st === 'cleared'
                        ? 'border-[#2E6F40] bg-[#E8F3EB]'
                        : 'border-[#E2DCD0] bg-white'
                  }`}
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-base ${av.bgClass}`}
                  >
                    {av.emoji}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-extrabold text-[#1E3A5F]">
                      {pl?.name ?? 'Player'}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] font-bold">
                      {st === 'eliminated' ? (
                        <span className="inline-flex items-center gap-0.5 text-[#C84B31]">
                          <Skull className="h-3 w-3" /> Out
                        </span>
                      ) : st === 'cleared' ? (
                        <span className="inline-flex items-center gap-0.5 text-[#2E6F40]">
                          <Check className="h-3 w-3" /> Cleared!
                        </span>
                      ) : (
                        <span className="text-[#64748B]">
                          {prog} / {gameState.sequence.length}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Interactive Echo Pads */}
          <div className="paper-card flex flex-col items-center gap-4 p-4 sm:p-6">
            <div className="flex items-center gap-2 text-xs font-bold text-[#64748B]">
              <Volume2 className="h-4 w-4 text-[#2E6F40]" />
              {gameState.phase === 'watching'
                ? 'Eyes on the pads — listen closely!'
                : myStatus === 'eliminated'
                  ? 'You missed — watching remaining players!'
                  : myStatus === 'cleared'
                    ? 'Pattern echoed cleanly! Waiting for others...'
                    : `Tap your echo (${myProgress} / ${gameState.sequence.length})`}
            </div>

            <div
              className={`grid w-full max-w-[440px] gap-3 ${
                gameState.settings.padCount === 4 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3'
              }`}
            >
              {pads.map((pad) => {
                const isLit = activeLitPad === pad.index || pressedPad === pad.index;
                const canTap =
                  gameState.phase === 'input' && myStatus === 'alive';
                return (
                  <button
                    key={pad.index}
                    type="button"
                    disabled={!canTap}
                    onClick={() => void handlePadTap(pad.index)}
                    className={`flex min-h-[112px] flex-col items-center justify-center rounded-3xl border-4 font-display transition-all sm:min-h-[126px] ${
                      isLit
                        ? 'scale-105 border-white shadow-2xl brightness-125'
                        : 'border-black/15 shadow-md hover:brightness-105'
                    } ${canTap ? 'active:scale-95 cursor-pointer' : 'cursor-default'}`}
                    style={{
                      backgroundColor: isLit ? pad.glow : pad.color,
                      boxShadow: isLit ? `0 0 28px ${pad.glow}` : undefined,
                    }}
                  >
                    <span className="text-lg font-black text-white drop-shadow">
                      {pad.label}
                    </span>
                    <span className="mt-1 rounded-full bg-black/20 px-2.5 py-0.5 text-[11px] font-bold text-white/95">
                      Pad {pad.index + 1}
                    </span>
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
