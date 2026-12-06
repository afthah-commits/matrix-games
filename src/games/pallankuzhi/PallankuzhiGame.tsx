import confetti from 'canvas-confetti';
import { ArrowLeft, Crown, Eye, RotateCcw, Shield, Users } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { MiniChat } from '../../components/room/MiniChat';
import { BoardThemeButton } from '../../components/room/BoardThemeButton';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { useBoardTheme } from '../../utils/boardThemes';
import { getBotThinkDelayMs } from '../../utils/botPacing';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { rotateQueueForNextMatch } from '../hand-cricket/engine';
import { PallankuzhiBoard } from './components/PallankuzhiBoard';
import {
  applyPallankuzhiMove,
  createInitialPallankuzhiState,
  pickPallankuzhiBotPit,
} from './engine';
import type { PallankuzhiGameState, SowingStep } from './types';

export function PallankuzhiGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();
  const { themeId, theme, cycleTheme } = useBoardTheme();

  const gameState = room?.gameState as PallankuzhiGameState | null | undefined;
  const [animStep, setAnimStep] = useState<SowingStep | null>(null);
  const lastMoveAnimatedRef = useRef<number>(0);
  const lastWinMoveRef = useRef<number>(-1);

  // Replay step-by-step sowing animation whenever a new move lands
  useEffect(() => {
    if (!gameState) return;
    if (gameState.moveCount <= lastMoveAnimatedRef.current) return;
    lastMoveAnimatedRef.current = gameState.moveCount;

    const steps = gameState.lastSteps || [];
    if (steps.length === 0) return;

    let idx = -1;

    const interval = setInterval(() => {
      idx += 1;
      if (idx >= steps.length) {
        clearInterval(interval);
        setAnimStep(null);
        return;
      }
      const step = steps[idx];
      setAnimStep(step);
      if (step.action === 'capture') {
        sound.playSeedCapture();
      } else {
        sound.playSeedDrop();
      }
    }, 150);

    return () => clearInterval(interval);
  }, [gameState, sound]);

  useEffect(() => {
    if (!gameState || gameState.phase !== 'finished') return;
    if (lastWinMoveRef.current === gameState.moveCount) return;
    lastWinMoveRef.current = gameState.moveCount;
    sound.playFanfare();
    confetti({
      particleCount: 85,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#E5A93B', '#D95D39', '#2E6F40'],
    });
  }, [gameState, sound]);

  const handlePickPit = useCallback(
    async (pitIndex: number, actorId?: string) => {
      await mutateRoomState<PallankuzhiGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'playing') return null;

        const id = actorId ?? profile.id;
        const nextGs = applyPallankuzhiMove(gs, id, pitIndex);
        if (!nextGs) return null;

        const nextPlayers: Record<string, Player> = { ...curr.players };
        if (nextGs.phase === 'finished') {
          const [p1Id, p2Id] = nextGs.rotationOrder;
          if (nextPlayers[p1Id]) {
            nextPlayers[p1Id] = {
              ...nextPlayers[p1Id],
              score: (nextPlayers[p1Id].score || 0) + nextGs.stores[0],
              roundScores: [...(nextPlayers[p1Id].roundScores || []), nextGs.stores[0]],
            };
          }
          if (nextPlayers[p2Id]) {
            nextPlayers[p2Id] = {
              ...nextPlayers[p2Id],
              score: (nextPlayers[p2Id].score || 0) + nextGs.stores[1],
              roundScores: [...(nextPlayers[p2Id].roundScores || []), nextGs.stores[1]],
            };
          }
        }

        return {
          ...curr,
          players: nextPlayers,
          gameState: nextGs,
        };
      });
    },
    [mutateRoomState, profile.id]
  );

  // Bot turn (executed by Host once any sowing animation settles)
  useEffect(() => {
    if (!isHost || !room || !gameState || gameState.phase !== 'playing' || animStep) {
      return;
    }
    const turnId = gameState.rotationOrder[gameState.currentTurn];
    if (!room.players[turnId]?.isBot) return;

    const t = setTimeout(() => {
      const pit = pickPallankuzhiBotPit(gameState, turnId);
      if (pit !== null) {
        handlePickPit(pit, turnId);
      }
    }, getBotThinkDelayMs(gameState.currentTurn));

    return () => clearTimeout(t);
  }, [animStep, gameState, handlePickPit, isHost, room]);

  const handleNextMatch = useCallback(
    async (rotateSpectators: boolean) => {
      if (!gameState) return;
      sound.playPaperRustle();
      await mutateRoomState<PallankuzhiGameState>((curr) => {
        const orderedIds = (Object.values(curr.players || {}) as Player[])
          .sort((a, b) => a.joinedAt - b.joinedAt)
          .map((p) => p.id);

        const currentOrder = gameState.rotationOrder.filter((id) => orderedIds.includes(id));
        orderedIds.forEach((id) => {
          if (!currentOrder.includes(id)) currentOrder.push(id);
        });

        const nextOrder = rotateSpectators
          ? rotateQueueForNextMatch(currentOrder, gameState.winnerId)
          : currentOrder;

        return {
          ...curr,
          gameState: createInitialPallankuzhiState(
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
    await mutateRoomState<PallankuzhiGameState>((curr) => ({
      ...curr,
      status: 'lobby',
      gameState: null,
    }));
  }, [mutateRoomState, sound]);

  if (!room || !gameState) return null;

  const [p1Id, p2Id, ...spectatorIds] = gameState.rotationOrder;
  const p1 = room.players[p1Id];
  const p2 = room.players[p2Id];
  const mySide: 0 | 1 | null =
    profile.id === p1Id ? 0 : profile.id === p2Id ? 1 : null;
  const activePlayerName =
    gameState.currentTurn === 0 ? p1?.name || 'Player 1' : p2?.name || 'Player 2';

  const displayPits = animStep ? animStep.pits : gameState.pits;
  const displayStores = animStep ? animStep.stores : gameState.stores;

  return (
    <div className="space-y-4">
      <div className="sticky top-[65px] z-30 flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8]/95 px-3.5 py-2.5 shadow-[0_4px_0_rgba(30,36,51,0.1)] backdrop-blur-sm sm:px-4">
        <div className="flex items-center gap-2.5">
          {isHost ? (
            <button
              type="button"
              onClick={handleBackToLobby}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] px-2.5 py-1 text-xs font-bold text-[#1E2433]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Lobby
            </button>
          ) : null}
          <div>
            <p className="font-display text-sm font-bold text-[#1E2433] sm:text-base">
              Pallankuzhi ({gameState.settings.seedsPerPit} Seeds/Pit)
            </p>
            <p className="text-[11px] font-semibold text-[#1E2433]/60">
              {gameState.phase === 'finished'
                ? 'Match Complete'
                : mySide === gameState.currentTurn
                  ? 'Your Turn — Tap any pit on your side!'
                  : `${activePlayerName}'s turn to sow`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <BoardThemeButton
            themeId={themeId}
            theme={theme}
            onCycle={() => {
              sound.playPop();
              cycleTheme();
            }}
          />
          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4E89]">
            <Shield className="h-4 w-4" />
            {room.code}
          </span>
        </div>
      </div>

      {spectatorIds.length > 0 ? (
        <div className="flex items-center gap-2 rounded-2xl border border-[#1D4E89]/25 bg-[#E7F0FA]/70 px-4 py-2 text-xs font-semibold text-[#1D4E89]">
          <Eye className="h-4 w-4 shrink-0" />
          <span>
            Spectators ({spectatorIds.length}):{' '}
            {spectatorIds.map((id) => room.players[id]?.name).filter(Boolean).join(', ')}
          </span>
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[1.55fr_0.95fr]">
        <div className="space-y-4">
          <PallankuzhiBoard
            pits={displayPits}
            stores={displayStores}
            currentTurn={gameState.currentTurn}
            activePit={animStep?.activePit ?? null}
            mySide={mySide}
            p1Name={p1?.name || 'Player 1'}
            p2Name={p2?.name || 'Player 2'}
            animating={Boolean(animStep)}
            themeId={themeId}
            onPickPit={(idx) => handlePickPit(idx)}
          />

          {gameState.phase === 'playing' ? (
            <div className="rounded-2xl border border-[#1E2433]/15 bg-[#FFFDF8] px-4 py-2.5 text-center text-xs font-semibold text-[#1E2433]/75">
              Drop counter-clockwise &bull; Land on a non-empty pit to chain &bull; Land on an empty pit to capture opposite Manjadi seeds!
            </div>
          ) : (
            <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-6 text-center shadow-[0_8px_0_#1E2433]">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF5E2] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#9B6B0D]">
                <Crown className="h-3.5 w-3.5" />
                Pallankuzhi Result
              </div>
              <h3 className="font-display mt-2 text-2xl font-bold text-[#1E2433] sm:text-3xl">
                {gameState.winnerId === 'tie'
                  ? "It's an Even Draw!"
                  : `${room.players[gameState.winnerId || '']?.name || 'Winner'} Wins!`}
              </h3>
              <p className="font-hand mt-1 text-xl font-bold text-[#2E6F40]">
                {p1?.name}: {gameState.stores[0]} seeds &bull; {p2?.name}: {gameState.stores[1]} seeds
              </p>

              {isHost ? (
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  {playersList.length > 2 ? (
                    <button
                      type="button"
                      onClick={() => handleNextMatch(true)}
                      className="btn-tactile inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] px-5 py-3 font-display text-sm font-bold text-white"
                    >
                      <Users className="h-4 w-4" />
                      Next Match (Rotate Spectator)
                    </button>
                  ) : null}
                  <button
                    type="button"
                    data-testid="instant-rematch-btn"
                    onClick={() => handleNextMatch(false)}
                    className="btn-tactile inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#6D5D4B] px-5 py-3 font-display text-sm font-bold text-white"
                  >
                    <RotateCcw className="h-4 w-4" />
                    വീണ്ടും കളിക്കാം 🔁 (Rematch)
                  </button>
                  <button
                    type="button"
                    onClick={handleBackToLobby}
                    className="btn-tactile inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#FAF7F0] px-5 py-3 font-display text-sm font-bold text-[#1E2433]"
                  >
                    Back to Lobby
                  </button>
                </div>
              ) : (
                <p className="mt-4 text-xs font-bold text-[#1D4E89]">
                  Host can start a rematch or rotate spectators!
                </p>
              )}
            </div>
          )}

          <ReactionBar />
        </div>

        <aside className="space-y-4">
          <ScoreboardDrawer />
          <MiniChat compact />
        </aside>
      </div>
    </div>
  );
}
