import confetti from 'canvas-confetti';
import { ArrowLeft, Crown, Eye, MessageSquare, RotateCcw, Shield, Timer, Users } from 'lucide-react';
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
import { rotateQueueForNextMatch } from '../hand-cricket/engine';
import { UltimateBoard } from './components/UltimateBoard';
import {
  createInitialUltimateState,
  normalizeUltimateCells,
  normalizeUltimateMinis,
  pickUltimateBotMove,
  playUltimateMove,
} from './engine';
import type { UltimateGameState } from './types';

export function UltimateGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();
  const { themeId, theme, cycleTheme } = useBoardTheme();

  const gameState = room?.gameState as UltimateGameState | null | undefined;
  const [secondsLeft, setSecondsLeft] = useState(20);
  const [showDrawer, setShowDrawer] = useState(false);
  const [miniCaptureNotice, setMiniCaptureNotice] = useState<string | null>(null);
  const prevCapturedRef = useRef<number>(0);

  const normalizedMinis = normalizeUltimateMinis(gameState?.miniWinners);
  const capturedCount = normalizedMinis.filter((m) => m === 1 || m === 2).length;

  useEffect(() => {
    if (!gameState) return;
    if (capturedCount > prevCapturedRef.current) {
      navigator.vibrate?.(40);
      setMiniCaptureNotice('മിനി-ബോർഡ് നേടി! 🎯');
    } else if (capturedCount === 0 && prevCapturedRef.current > 0) {
      setMiniCaptureNotice(null);
    }
    prevCapturedRef.current = capturedCount;
  }, [capturedCount, gameState]);

  const handlePlayCell = useCallback(
    async (boardIdx: number, cellIdx: number, actorId?: string) => {
      const id = actorId ?? profile.id;
      const res = await mutateRoomState<UltimateGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'playing') return null;

        const nextGs = playUltimateMove(gs, id, boardIdx, cellIdx);
        if (!nextGs) return null;

        const nextPlayers: Record<string, Player> = { ...curr.players };
        if (
          nextGs.phase === 'finished' &&
          nextGs.winnerId &&
          nextGs.winnerId !== 'tie' &&
          nextPlayers[nextGs.winnerId]
        ) {
          nextPlayers[nextGs.winnerId] = {
            ...nextPlayers[nextGs.winnerId],
            score: (nextPlayers[nextGs.winnerId].score || 0) + 100,
            roundScores: [...(nextPlayers[nextGs.winnerId].roundScores || []), 100],
          };
        }

        return {
          ...curr,
          players: nextPlayers,
          gameState: nextGs,
        };
      });

      if (res) {
        sound.playInkStroke();
        navigator.vibrate?.(14);
        if (res.gameState?.phase === 'finished') {
          sound.playFanfare();
          navigator.vibrate?.([45, 25, 65]);
          confetti({ particleCount: 85, spread: 70, origin: { y: 0.6 } });
        }
      }
    },
    [mutateRoomState, profile.id, sound]
  );

  // Bot turn (executed by Host)
  useEffect(() => {
    if (!isHost || !room || !gameState || gameState.phase !== 'playing') return;
    const order = gameState.rotationOrder || [];
    const turnId = order[gameState.currentTurn];
    if (!turnId || !room.players[turnId]?.isBot) return;

    const delayMs = 1050 + (gameState.currentTurn % 2) * 300;
    const t = setTimeout(() => {
      const move = pickUltimateBotMove(gameState, turnId);
      if (move) void handlePlayCell(move.boardIdx, move.cellIdx, turnId);
    }, delayMs);

    return () => clearTimeout(t);
  }, [gameState, handlePlayCell, isHost, room]);

  // Turn countdown & Host timeout auto-move
  useEffect(() => {
    if (!gameState || gameState.phase !== 'playing' || !gameState.turnEndsAt) return;
    const tick = () => {
      const rem = Math.max(0, Math.ceil((gameState.turnEndsAt! - Date.now()) / 1000));
      setSecondsLeft(rem);
      if (rem <= 0 && isHost) {
        if (Date.now() < (gameState.turnEndsAt || 0) - 300) return;
        const turnId = (gameState.rotationOrder || [])[gameState.currentTurn];
        const move = turnId ? pickUltimateBotMove(gameState, turnId) : null;
        if (move && turnId) void handlePlayCell(move.boardIdx, move.cellIdx, turnId);
      }
    };
    tick();
    const interval = setInterval(tick, 300);
    return () => clearInterval(interval);
  }, [gameState, handlePlayCell, isHost]);

  const handleNextMatch = useCallback(
    async (rotateSpectators: boolean) => {
      if (!gameState) return;
      sound.playPaperRustle();
      setMiniCaptureNotice(null);
      await mutateRoomState<UltimateGameState>((curr) => {
        const orderedIds = (Object.values(curr.players || {}) as Player[])
          .sort((a, b) => a.joinedAt - b.joinedAt)
          .map((p) => p.id);

        const currentOrder = (gameState.rotationOrder || []).filter((id) =>
          orderedIds.includes(id)
        );
        orderedIds.forEach((id) => {
          if (!currentOrder.includes(id)) currentOrder.push(id);
        });

        const nextOrder = rotateSpectators
          ? rotateQueueForNextMatch(currentOrder, gameState.winnerId)
          : currentOrder;

        return {
          ...curr,
          gameState: createInitialUltimateState(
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
    await mutateRoomState<UltimateGameState>((curr) => ({
      ...curr,
      status: 'lobby',
      gameState: null,
    }));
  }, [mutateRoomState, sound]);

  if (!room || !gameState) return null;

  const order = gameState.rotationOrder || [];
  const [p1Id, p2Id, ...spectatorIds] = order;
  const p1 = room.players[p1Id];
  const p2 = room.players[p2Id];
  const activeId = order[gameState.currentTurn];
  const isMyTurn = gameState.phase === 'playing' && activeId === profile.id;
  const p1Minis = normalizedMinis.filter((m) => m === 1).length;
  const p2Minis = normalizedMinis.filter((m) => m === 2).length;
  const activeBoard = gameState.activeBoard ?? null;

  return (
    <div className="space-y-2 sm:space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] px-2.5 py-1.5 shadow-[0_3px_0_rgba(30,36,51,0.08)] sm:px-4 sm:py-2">
        <div className="flex min-w-0 items-center gap-2">
          {isHost ? (
            <button
              type="button"
              onClick={handleBackToLobby}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] px-2 py-1 text-xs font-bold text-[#1E2433]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Lobby
            </button>
          ) : null}
          <div className="min-w-0">
            <p className="truncate font-display text-xs font-bold text-[#1E2433] sm:text-base">
              അൾട്ടിമേറ്റ് XO
            </p>
            <p className="truncate text-[10px] font-semibold text-[#1E2433]/65 sm:text-[11px]">
              ❌ {p1?.name?.split(' ')[0]} ({p1Minis}) vs ⭕ {p2?.name?.split(' ')[0]} ({p2Minis})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <BoardThemeButton
            themeId={themeId}
            theme={theme}
            onCycle={() => {
              sound.playPop();
              cycleTheme();
            }}
          />
          {gameState.phase === 'playing' && gameState.settings.turnSeconds > 0 ? (
            <span
              className={`inline-flex h-8 items-center gap-1 rounded-xl border-2 border-[#1E2433] px-2 font-display text-xs font-bold sm:h-9 sm:px-3 sm:text-sm ${
                secondsLeft <= 5
                  ? 'animate-pulse bg-[#D95D39] text-white'
                  : 'bg-[#E7F0FA] text-[#1D4E89]'
              }`}
            >
              <Timer className="h-3.5 w-3.5" />
              {secondsLeft}s
            </span>
          ) : (
            <span className="hidden items-center gap-1 text-xs font-bold text-[#1D4E89] sm:inline-flex">
              <Shield className="h-3.5 w-3.5" />
              {room.code}
            </span>
          )}
          <button
            type="button"
            onClick={() => setShowDrawer((v) => !v)}
            className={`inline-flex min-h-[34px] items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-bold lg:hidden ${
              showDrawer
                ? 'border-[#1E2433] bg-[#1E2433] text-white'
                : 'border-[#1E2433]/15 bg-[#FAF7F0] text-[#1E2433]'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            ചാറ്റ്
          </button>
        </div>
      </div>

      {spectatorIds.length > 0 ? (
        <div className="flex items-center gap-2 rounded-xl border border-[#1D4E89]/25 bg-[#E7F0FA]/70 px-3 py-1.5 text-[11px] font-semibold text-[#1D4E89]">
          <Eye className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">
            കാഴ്ചക്കാർ ({spectatorIds.length}):{' '}
            {spectatorIds.map((id) => room.players[id]?.name).filter(Boolean).join(', ')}
          </span>
        </div>
      ) : null}

      <div className="grid min-w-0 gap-4 lg:grid-cols-[1.55fr_0.95fr]">
        <div className="min-w-0 space-y-2 sm:space-y-3">
          {gameState.phase === 'playing' ? (
            <div
              className={`rounded-xl border-2 px-3 py-1.5 text-center text-xs font-bold sm:rounded-2xl sm:px-4 sm:py-2 sm:text-sm ${
                isMyTurn
                  ? 'border-[#E5A93B] bg-[#FDF5E2] text-[#9B6B0D]'
                  : 'border-[#1E2433]/15 bg-[#FFFDF8] text-[#1E2433]'
              }`}
            >
              {isMyTurn
                ? activeBoard === null
                  ? `നിങ്ങളുടെ ഊഴം (${gameState.currentTurn === 0 ? '❌ X' : '⭕ O'}) — തുറന്ന ഏത് ബോർഡിലും കളിക്കാം!`
                  : `നിങ്ങളുടെ ഊഴം (${gameState.currentTurn === 0 ? '❌ X' : '⭕ O'}) — തിളങ്ങുന്ന സ്വർണ്ണ ബോർഡിൽ തൊടൂ!`
                : miniCaptureNotice
                  ? `${miniCaptureNotice} · ⏳ ${room.players[activeId]?.name} കളിക്കുന്നു...`
                  : `⏳ ${room.players[activeId]?.name} കളിക്കുന്നു...`}
            </div>
          ) : null}

          <UltimateBoard
            cells={normalizeUltimateCells(gameState.cells)}
            miniWinners={normalizedMinis}
            activeBoard={activeBoard}
            winningBoards={gameState.winningBoards || []}
            lastMove={gameState.lastMove ?? null}
            isMyTurn={isMyTurn}
            themeId={themeId}
            onPlayCell={(bIdx, cIdx) => handlePlayCell(bIdx, cIdx)}
          />

          {gameState.phase === 'finished' ? (
            <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 text-center shadow-[0_8px_0_#1E2433]">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF5E2] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#9B6B0D]">
                <Crown className="h-3.5 w-3.5" />
                Meta-Grid Complete
              </div>
              <h3 className="font-display mt-2 text-2xl font-bold text-[#1E2433] sm:text-3xl">
                {gameState.winnerId === 'tie'
                  ? 'സമനില! (Draw)'
                  : `${room.players[gameState.winnerId || '']?.name || 'Winner'} ജയിച്ചു! 🏆`}
              </h3>

              {isHost ? (
                <div className="mt-4 flex flex-wrap justify-center gap-3">
                  {playersList.length > 2 ? (
                    <button
                      type="button"
                      onClick={() => handleNextMatch(true)}
                      className="btn-tactile inline-flex min-h-[46px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] px-4 py-2.5 font-display text-sm font-bold text-white"
                    >
                      <Users className="h-4 w-4" />
                      Next Match (Rotate Spectator)
                    </button>
                  ) : null}
                  <button
                    type="button"
                    data-testid="instant-rematch-btn"
                    onClick={() => handleNextMatch(false)}
                    className="btn-tactile inline-flex min-h-[46px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#1D4E89] px-5 py-2.5 font-display text-sm font-bold text-white"
                  >
                    <RotateCcw className="h-4 w-4" />
                    വീണ്ടും കളിക്കാം 🔁 (Rematch)
                  </button>
                  <button
                    type="button"
                    onClick={handleBackToLobby}
                    className="btn-tactile inline-flex min-h-[46px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#FAF7F0] px-4 py-2.5 font-display text-sm font-bold text-[#1E2433]"
                  >
                    Back to Lobby
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}

          <ReactionBar />
        </div>

        <aside className={`${showDrawer ? 'block' : 'hidden'} min-w-0 space-y-4 lg:block`}>
          <ScoreboardDrawer />
          <MiniChat compact />
        </aside>
      </div>
    </div>
  );
}
