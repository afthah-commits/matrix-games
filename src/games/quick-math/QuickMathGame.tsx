import confetti from 'canvas-confetti';
import { Clock, Flame, MessageSquare } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { BoardThemeButton } from '../../components/room/BoardThemeButton';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { getBotThinkDelayMs, getInitialBotNextActAt } from '../../utils/botPacing';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { getAvatarMeta } from '../../utils/avatars';
import { useBoardTheme } from '../../utils/boardThemes';
import { FinalPodium } from '../kallanum-policeum/components/FinalPodium';
import {
  createInitialQuickMathState,
  generateMathQuestion,
  getComboMultiplier,
  submitMathAnswer,
} from './engine';
import type { QuickMathGameState } from './types';

export function QuickMathGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();
  const { themeId, theme, cycleTheme } = useBoardTheme();

  const gameState = room?.gameState as QuickMathGameState | null | undefined;
  const [nowTick, setNowTick] = useState(() => Date.now());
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

  // Clock tick & host end-of-match transition
  useEffect(() => {
    if (phase !== 'playing' || !endsAt) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setNowTick(now);
      if (isHost && now >= endsAt) {
        void mutateRoomState<QuickMathGameState>((curr) => {
          const gs = curr.gameState;
          if (!gs || gs.phase !== 'playing') return null;
          return {
            ...curr,
            players: syncScoresToRoom(curr.players, gs.scores),
            gameState: { ...gs, phase: 'podium' },
          };
        });
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [phase, endsAt, isHost, mutateRoomState, syncScoresToRoom]);

  useEffect(() => {
    if (phase === 'podium') {
      sound.playFanfare();
      confetti({ particleCount: 75, spread: 70, origin: { y: 0.7 } });
    }
  }, [phase, sound]);

  // Bot periodic calculations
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

      void mutateRoomState<QuickMathGameState>((curr) => {
        let gs = curr.gameState;
        if (!gs || gs.phase !== 'playing') return null;
        let changed = false;

        for (const bot of dueBots) {
          if (((gs.frozenUntil || {})[bot.id] ?? 0) > now) continue;
          const qIdx = (gs.questionIndex || {})[bot.id] ?? 0;
          const q = generateMathQuestion(gs.seed, qIdx, gs.settings.difficulty);
          const correct = Math.random() < 0.88;
          const pick = correct
            ? q.answer
            : q.options.find((o) => o !== q.answer) ?? q.answer;
          const res = submitMathAnswer(gs, bot.id, pick, bot.name, now);
          if (res) {
            gs = res.nextState;
            changed = true;
          }
        }

        if (!changed) return null;
        return {
          ...curr,
          players: syncScoresToRoom(curr.players, gs.scores),
          gameState: gs,
        };
      });
    }, 400);

    return () => window.clearInterval(id);
  }, [isHost, phase, botPlayers, mutateRoomState, syncScoresToRoom]);

  const handleOptionTap = async (option: number) => {
    if (!gameState || gameState.phase !== 'playing') return;
    const now = Date.now();
    if (((gameState.frozenUntil || {})[profile.id] ?? 0) > now) return;

    const myIdx = (gameState.questionIndex || {})[profile.id] ?? 0;
    const q = generateMathQuestion(gameState.seed, myIdx, gameState.settings.difficulty);
    const isRight = option === q.answer;
    if (isRight) {
      sound.playPop();
      navigator.vibrate?.(25);
    } else {
      sound.playBombSplat();
      navigator.vibrate?.(45);
    }

    await mutateRoomState<QuickMathGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs) return null;
      const out = submitMathAnswer(gs, profile.id, option, profile.name, Date.now());
      if (!out) return null;
      return {
        ...curr,
        players: syncScoresToRoom(curr.players, out.nextState.scores),
        gameState: out.nextState,
      };
    });
  };

  const handlePlayAgain = async () => {
    if (!isHost) return;
    sound.playPaperRustle();
    await mutateRoomState<QuickMathGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs) return null;
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      return {
        ...curr,
        players: syncScoresToRoom(curr.players, {}),
        gameState: createInitialQuickMathState(ordered, gs.settings),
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

  const secondsLeft = Math.max(0, Math.ceil((gameState.endsAt - nowTick) / 1000));
  const qIndexMap = gameState.questionIndex || {};
  const streaksMap = gameState.streaks || {};
  const frozenMap = gameState.frozenUntil || {};
  const scoresMap = gameState.scores || {};
  const playerOrder = gameState.playerOrder || [];
  const myQIdx = qIndexMap[profile.id] ?? 0;
  const myStreak = streaksMap[profile.id] ?? 0;
  const myMult = getComboMultiplier(myStreak);
  const myFrozen = (frozenMap[profile.id] ?? 0) > nowTick;
  const myQ = generateMathQuestion(gameState.seed, myQIdx, gameState.settings.difficulty);

  const sortedLeaders = [...playerOrder].sort(
    (a, b) => (scoresMap[b] ?? 0) - (scoresMap[a] ?? 0)
  );

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-2.5 py-2 sm:gap-3 sm:px-4 sm:py-3">
      <div className="paper-card flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 sm:px-3.5 sm:py-2">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <span className="shrink-0 rounded-lg bg-[#EEF4FB] px-2 py-0.5 text-[11px] font-extrabold text-[#1E3A5F] sm:text-xs">
            {gameState.settings.difficulty === 'arithmetic' ? 'വേഗ ഗണിതം' : 'ലോജിക്'}
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#FDF5E2] px-2 py-0.5 text-[11px] font-extrabold text-[#9B6B0D] sm:text-xs">
            <Flame className="h-3.5 w-3.5 text-[#C84B31]" />
            സ്ട്രീക്ക്: {myStreak} ({myMult}×)
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <div
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-extrabold ${
              secondsLeft <= 10
                ? 'bg-[#FCEAEA] text-[#C84B31] animate-pulse'
                : 'bg-[#E8F3EB] text-[#2E6F40]'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            {secondsLeft}s
          </div>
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
        <div className="flex flex-col gap-2 lg:col-span-8">
          {/* Live Sprint Leaderboard Strip */}
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2">
            {sortedLeaders.slice(0, 4).map((pid, idx) => {
              const pl = playerMap[pid];
              const av = getAvatarMeta(pl?.avatar || 'chaya');
              const sc = scoresMap[pid] ?? 0;
              return (
                <div
                  key={pid}
                  className={`flex items-center justify-between rounded-xl border px-2.5 py-1 sm:rounded-2xl sm:px-3 sm:py-2 ${
                    pid === profile.id
                      ? 'border-[#1E3A5F] bg-[#EEF4FB]'
                      : 'border-[#E2DCD0] bg-white'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="text-[11px] font-black text-[#9B6B0D]">
                      #{idx + 1}
                    </span>
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs sm:h-7 sm:w-7 sm:text-sm ${av.bgClass}`}
                    >
                      {av.emoji}
                    </span>
                    <span className="truncate text-[11px] font-bold text-[#1E3A5F] sm:text-xs">
                      {pl?.name ?? 'Player'}
                    </span>
                  </div>
                  <span className="font-display text-xs font-black text-[#2E6F40] sm:text-sm">
                    {sc}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Ruled Math Notebook Question Card */}
          <div
            data-testid="quickmath-card"
            className={`relative flex flex-col items-center gap-3 rounded-3xl border-2 p-3.5 shadow-[0_6px_0_#1E2433] sm:gap-5 sm:p-7 ${theme.boardBg} ${theme.boardBorder}`}
          >
            <div className="flex w-full items-center justify-between text-xs font-bold text-white/95">
              <span>ചോദ്യം #{myQIdx + 1}</span>
              <span>നിങ്ങളുടെ സ്കോർ: {scoresMap[profile.id] ?? 0}</span>
            </div>

            <div className="w-full max-w-[340px] rounded-2xl border-2 border-dashed border-[#CBD5E1] bg-white px-4 py-3.5 text-center shadow-inner sm:px-6 sm:py-5">
              <div className="font-display text-2xl font-black tracking-wide text-[#1E3A5F] sm:text-4xl">
                {myQ.prompt}
              </div>
            </div>

            {myFrozen && (
              <div className="rounded-xl bg-[#FCEAEA] px-3 py-1.5 text-xs font-extrabold text-[#C84B31] animate-pulse">
                💦 അയ്യോ ഫ്രീസ്! അല്പം കാത്തിരിക്കൂ...
              </div>
            )}

            <div className="grid w-full max-w-[360px] grid-cols-2 gap-2.5 sm:max-w-[440px] sm:gap-3">
              {myQ.options.map((opt, idx) => (
                <button
                  key={`${myQIdx}-${opt}`}
                  type="button"
                  data-testid={`quickmath-opt-${idx}`}
                  disabled={myFrozen}
                  onClick={() => void handleOptionTap(opt)}
                  className={`flex min-h-[50px] touch-manipulation select-none items-center justify-center rounded-2xl border-2 font-display text-xl font-black transition sm:min-h-[64px] sm:text-2xl ${
                    myFrozen
                      ? 'border-slate-200 bg-slate-100 text-slate-400'
                      : 'border-[#1E3A5F]/25 bg-white text-[#1E3A5F] shadow-sm hover:border-[#2E6F40] hover:bg-[#E8F3EB]/40 active:scale-95'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>

            <p className="line-clamp-1 text-center text-[11px] font-semibold text-white/90 sm:text-xs">
              {gameState.lastAction}
            </p>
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
