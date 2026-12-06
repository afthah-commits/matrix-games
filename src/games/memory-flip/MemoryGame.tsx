import confetti from 'canvas-confetti';
import { ArrowLeft, Eye, Shield } from 'lucide-react';
import { useCallback, useEffect } from 'react';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { getBotRoutineDelayMs } from '../../utils/botPacing';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { getAvatarMeta } from '../../utils/avatars';
import { FinalPodium } from '../kallanum-policeum/components/FinalPodium';
import { MemoryGrid } from './components/MemoryGrid';
import {
  createInitialMemoryState,
  flipMemoryCard,
  pickMemoryBotCard,
  resolveMemoryMismatch,
} from './engine';
import type { MemoryGameState } from './types';

export function MemoryGame(_props: GameComponentProps) {
  const { room, profile, isHost, mutateRoomState, resetScores } = useRoom();
  const { sound } = useSound();

  const gameState = room?.gameState as MemoryGameState | null | undefined;

  // Transition initial 2s peek -> playing
  useEffect(() => {
    if (!isHost || !gameState || gameState.phase !== 'peek' || !gameState.peekEndsAt) return;
    const delay = Math.max(0, gameState.peekEndsAt - Date.now());
    const t = setTimeout(() => {
      mutateRoomState<MemoryGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'peek') return null;
        return {
          ...curr,
          gameState: { ...gs, phase: 'playing', peekEndsAt: null },
        };
      });
    }, delay);
    return () => clearTimeout(t);
  }, [gameState, isHost, mutateRoomState]);

  // Auto-flip mismatched pair back after 900ms
  useEffect(() => {
    if (!isHost || !gameState || gameState.phase !== 'mismatch-wait') return;
    const t = setTimeout(() => {
      mutateRoomState<MemoryGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'mismatch-wait') return null;
        return {
          ...curr,
          gameState: resolveMemoryMismatch(gs),
        };
      });
    }, 900);
    return () => clearTimeout(t);
  }, [gameState, isHost, mutateRoomState]);

  const handleFlip = useCallback(
    async (cardIndex: number, actorId?: string) => {
      const id = actorId ?? profile.id;
      let matchedFlag = false;
      let finishedFlag = false;

      await mutateRoomState<MemoryGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'playing') return null;

        const res = flipMemoryCard(gs, id, cardIndex);
        if (!res) return null;

        matchedFlag = res.matched;
        finishedFlag = res.finished;

        const nextPlayers: Record<string, Player> = { ...curr.players };
        if (res.matched && nextPlayers[id]) {
          nextPlayers[id] = {
            ...nextPlayers[id],
            score: (nextPlayers[id].score || 0) + 1,
          };
        }
        if (res.finished) {
          Object.entries(nextPlayers).forEach(([pid, p]) => {
            const total = res.nextState.pairScores?.[pid] ?? 0;
            nextPlayers[pid] = {
              ...p,
              roundScores: [...(p.roundScores || []), total],
            };
          });
        }

        return {
          ...curr,
          players: nextPlayers,
          gameState: res.nextState,
        };
      });

      if (matchedFlag) {
        sound.playBoxClaim();
        if (finishedFlag) {
          confetti({ particleCount: 75, spread: 70, origin: { y: 0.6 } });
        }
      } else {
        sound.playFlipCard();
      }
    },
    [mutateRoomState, profile.id, sound]
  );

  // Bot turn (executed by Host)
  useEffect(() => {
    if (!isHost || !room || !gameState || gameState.phase !== 'playing') return;
    const turnId = gameState.activePlayerIds[gameState.currentTurnIndex];
    if (!room.players[turnId]?.isBot) return;

    const t = setTimeout(() => {
      const cardIdx = pickMemoryBotCard(gameState);
      if (cardIdx !== null) {
        handleFlip(cardIdx, turnId);
      }
    }, getBotRoutineDelayMs(gameState.currentTurnIndex));

    return () => clearTimeout(t);
  }, [gameState, handleFlip, isHost, room]);

  const handlePlayAgain = useCallback(async () => {
    if (!gameState) return;
    sound.playPaperRustle();
    await resetScores();
    await mutateRoomState<MemoryGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialMemoryState(ordered, gameState.settings),
      };
    });
  }, [gameState, mutateRoomState, resetScores, sound]);

  const handleBackToLobby = useCallback(async () => {
    sound.playPop();
    await mutateRoomState<MemoryGameState>((curr) => ({
      ...curr,
      status: 'lobby',
      gameState: null,
    }));
  }, [mutateRoomState, sound]);

  if (!room || !gameState) return null;

  const activeTurnId = gameState.activePlayerIds[gameState.currentTurnIndex];
  const isMyTurn = gameState.phase === 'playing' && activeTurnId === profile.id;
  const activePlayer = room.players[activeTurnId];
  const contestants = gameState.activePlayerIds
    .map((id) => room.players[id])
    .filter(Boolean);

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
              Memory Flip ({gameState.settings.boardSize})
            </p>
            <p className="text-[11px] font-semibold text-[#1E2433]/60">
              {gameState.cards.filter((c) => c.matchedBy !== null).length / 2} /{' '}
              {gameState.cards.length / 2} Pairs Found
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4E89]">
          <Shield className="h-4 w-4" />
          {room.code}
        </span>
      </div>

      {gameState.phase === 'finished' ? (
        <FinalPodium
          playersList={contestants}
          isHost={isHost}
          onPlayAgain={handlePlayAgain}
          onBackToLobby={handleBackToLobby}
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1.55fr_0.95fr]">
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {gameState.activePlayerIds.map((pid) => {
                const p = room.players[pid];
                if (!p) return null;
                const isTurn = pid === activeTurnId;
                return (
                  <div
                    key={pid}
                    className={`flex items-center justify-between rounded-2xl border-2 px-3 py-2 transition ${
                      isTurn
                        ? 'border-[#1E2433] bg-[#FFFDF8] shadow-[0_4px_0_#1E2433] -translate-y-0.5'
                        : 'border-[#1E2433]/15 bg-[#FAF7F0]/80'
                    }`}
                  >
                    <span className="truncate font-display text-xs font-bold text-[#1E2433]">
                      {getAvatarMeta(p.avatar).emoji} {p.name}
                    </span>
                    <span className="font-hand text-2xl font-bold text-[#2E6F40]">
                      {gameState.pairScores?.[pid] ?? 0}
                    </span>
                  </div>
                );
              })}
            </div>

            <div
              className={`flex items-center justify-center gap-2 rounded-2xl border-2 px-4 py-2.5 text-sm font-bold ${
                gameState.phase === 'peek'
                  ? 'border-[#E5A93B] bg-[#FDF5E2] text-[#9B6B0D]'
                  : isMyTurn
                    ? 'border-[#2E6F40] bg-[#E8F3EB] text-[#2E6F40]'
                    : 'border-[#1E2433]/15 bg-[#FFFDF8] text-[#1E2433]'
              }`}
            >
              {gameState.phase === 'peek' ? (
                <>
                  <Eye className="h-4 w-4" />
                  Memorize the stickers! Flipping down in a moment...
                </>
              ) : isMyTurn ? (
                '🃏 Your Turn! Flip two matching stickers for a bonus turn.'
              ) : (
                `⏳ ${activePlayer?.name}'s turn to flip...`
              )}
            </div>

            <MemoryGrid
              cards={gameState.cards}
              boardSize={gameState.settings.boardSize}
              flippedIndices={gameState.flippedIndices}
              showAll={gameState.phase === 'peek'}
              canFlip={isMyTurn}
              onFlipCard={(idx) => handleFlip(idx)}
            />

            <ReactionBar />
          </div>

          <aside className="space-y-4">
            <ScoreboardDrawer />
            <MiniChat compact />
          </aside>
        </div>
      )}
    </div>
  );
}
