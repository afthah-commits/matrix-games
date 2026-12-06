import confetti from 'canvas-confetti';
import { ArrowLeft, ArrowRight, Crown, Eye, RotateCcw, Shield, Timer, Users } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { getBotThinkDelayMs } from '../../utils/botPacing';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { rotateQueueForNextMatch } from '../hand-cricket/engine';
import { Connect4Board } from './components/Connect4Board';
import {
  createEmptyBoard,
  createInitialConnect4State,
  dropConnect4Disc,
  pickConnect4BotColumn,
} from './engine';
import type { Connect4GameState } from './types';

export function Connect4Game(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();

  const gameState = room?.gameState as Connect4GameState | null | undefined;
  const [secondsLeft, setSecondsLeft] = useState(15);
  const lastRoundCelebratedRef = useRef<number>(0);

  useEffect(() => {
    if (!gameState) return;
    if (
      (gameState.phase === 'round-win' || gameState.phase === 'match-win') &&
      lastRoundCelebratedRef.current !== gameState.roundNumber
    ) {
      lastRoundCelebratedRef.current = gameState.roundNumber;
      sound.playFanfare();
      confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
    }
  }, [gameState, sound]);

  const handleDrop = useCallback(
    async (col: number, actorId?: string) => {
      const id = actorId ?? profile.id;
      const res = await mutateRoomState<Connect4GameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'playing') return null;
        const nextGs = dropConnect4Disc(gs, id, col);
        if (!nextGs) return null;

        const nextPlayers: Record<string, Player> = { ...curr.players };
        if (
          (nextGs.phase === 'round-win' || nextGs.phase === 'match-win') &&
          nextGs.lastRoundWinner &&
          nextGs.lastRoundWinner !== 'tie' &&
          nextPlayers[nextGs.lastRoundWinner]
        ) {
          const wid = nextGs.lastRoundWinner;
          nextPlayers[wid] = {
            ...nextPlayers[wid],
            score: (nextPlayers[wid].score || 0) + 50,
            roundScores: [...(nextPlayers[wid].roundScores || []), 50],
          };
        }

        return {
          ...curr,
          players: nextPlayers,
          gameState: nextGs,
        };
      });

      if (res) {
        sound.playDiscDrop();
      }
    },
    [mutateRoomState, profile.id, sound]
  );

  // Bot turns (executed by Host)
  useEffect(() => {
    if (!isHost || !room || !gameState || gameState.phase !== 'playing') return;
    const turnId = gameState.rotationOrder[gameState.currentTurn];
    if (!room.players[turnId]?.isBot) return;

    const t = setTimeout(() => {
      const col = pickConnect4BotColumn(
        gameState.board,
        gameState.currentTurn === 0 ? 1 : 2
      );
      if (col !== null) handleDrop(col, turnId);
    }, getBotThinkDelayMs(gameState.currentTurn));

    return () => clearTimeout(t);
  }, [gameState, handleDrop, isHost, room]);

  // Turn timer & Host timeout auto-drop
  useEffect(() => {
    if (!gameState || gameState.phase !== 'playing' || !gameState.turnEndsAt) return;
    const tick = () => {
      const rem = Math.max(0, Math.ceil((gameState.turnEndsAt! - Date.now()) / 1000));
      setSecondsLeft(rem);
      if (rem <= 0 && isHost) {
        if (Date.now() < (gameState.turnEndsAt || 0) - 300) return;
        const turnId = gameState.rotationOrder[gameState.currentTurn];
        const col = pickConnect4BotColumn(
          gameState.board,
          gameState.currentTurn === 0 ? 1 : 2
        );
        if (col !== null) handleDrop(col, turnId);
      }
    };
    tick();
    const interval = setInterval(tick, 300);
    return () => clearInterval(interval);
  }, [gameState, handleDrop, isHost]);

  const handleNextRound = useCallback(async () => {
    sound.playPaperRustle();
    await mutateRoomState<Connect4GameState>((curr) => {
      const gs = curr.gameState;
      if (!gs || gs.phase !== 'round-win') return null;
      const starter: 0 | 1 = gs.roundNumber % 2 === 0 ? 0 : 1;
      return {
        ...curr,
        gameState: {
          ...gs,
          phase: 'playing',
          roundNumber: gs.roundNumber + 1,
          currentTurn: starter,
          board: createEmptyBoard(),
          winningCells: [],
          lastDropIndex: null,
          lastRoundWinner: null,
          turnEndsAt:
            gs.settings.turnSeconds > 0
              ? Date.now() + gs.settings.turnSeconds * 1000
              : null,
        },
      };
    });
  }, [mutateRoomState, sound]);

  const handleNextMatch = useCallback(
    async (rotateSpectators: boolean) => {
      if (!gameState) return;
      sound.playPaperRustle();
      await mutateRoomState<Connect4GameState>((curr) => {
        const orderedIds = (Object.values(curr.players || {}) as Player[])
          .sort((a, b) => a.joinedAt - b.joinedAt)
          .map((p) => p.id);

        const currentOrder = gameState.rotationOrder.filter((id) => orderedIds.includes(id));
        orderedIds.forEach((id) => {
          if (!currentOrder.includes(id)) currentOrder.push(id);
        });

        const nextOrder = rotateSpectators
          ? rotateQueueForNextMatch(currentOrder, gameState.matchWinner)
          : currentOrder;

        return {
          ...curr,
          gameState: createInitialConnect4State(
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
    await mutateRoomState<Connect4GameState>((curr) => ({
      ...curr,
      status: 'lobby',
      gameState: null,
    }));
  }, [mutateRoomState, sound]);

  if (!room || !gameState) return null;

  const [p1Id, p2Id, ...spectatorIds] = gameState.rotationOrder;
  const p1 = room.players[p1Id];
  const p2 = room.players[p2Id];
  const activeId = gameState.rotationOrder[gameState.currentTurn];
  const isMyTurn = gameState.phase === 'playing' && activeId === profile.id;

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
              Connect 4 (Round {gameState.roundNumber}/{gameState.settings.bestOf})
            </p>
            <p className="text-[11px] font-semibold text-[#1E2433]/60">
              🔴 {p1?.name} ({gameState.p1Wins}) vs 🟡 {p2?.name} ({gameState.p2Wins})
            </p>
          </div>
        </div>

        {gameState.phase === 'playing' && gameState.settings.turnSeconds > 0 ? (
          <span
            className={`inline-flex h-10 items-center gap-1 rounded-xl border-2 border-[#1E2433] px-3 font-display text-sm font-bold ${
              secondsLeft <= 5
                ? 'animate-pulse bg-[#D95D39] text-white'
                : 'bg-[#E7F0FA] text-[#1D4E89]'
            }`}
          >
            <Timer className="h-4 w-4" />
            {secondsLeft}s
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4E89]">
            <Shield className="h-4 w-4" />
            {room.code}
          </span>
        )}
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
          {gameState.phase === 'playing' ? (
            <div
              className={`rounded-2xl border-2 px-4 py-2.5 text-center text-sm font-bold ${
                isMyTurn
                  ? 'border-[#2E6F40] bg-[#E8F3EB] text-[#2E6F40]'
                  : 'border-[#1E2433]/15 bg-[#FFFDF8] text-[#1E2433]'
              }`}
            >
              {isMyTurn
                ? `Your Turn (${gameState.currentTurn === 0 ? '🔴 Red' : '🟡 Gold'}) — Tap a column!`
                : `⏳ ${room.players[activeId]?.name}'s turn to drop...`}
            </div>
          ) : null}

          <Connect4Board
            board={gameState.board}
            winningCells={gameState.winningCells || []}
            lastDropIndex={gameState.lastDropIndex}
            isMyTurn={isMyTurn}
            activeColor={gameState.currentTurn === 0 ? 1 : 2}
            onDropColumn={(col) => handleDrop(col)}
          />

          {gameState.phase === 'round-win' || gameState.phase === 'match-win' ? (
            <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-6 text-center shadow-[0_8px_0_#1E2433]">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF5E2] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#9B6B0D]">
                <Crown className="h-3.5 w-3.5" />
                {gameState.phase === 'match-win' ? 'Series Winner' : `Round ${gameState.roundNumber}`}
              </div>
              <h3 className="font-display mt-2 text-2xl font-bold text-[#1E2433] sm:text-3xl">
                {gameState.lastRoundWinner === 'tie'
                  ? "Board Full — Draw!"
                  : `${room.players[gameState.lastRoundWinner || '']?.name || 'Winner'} Connected 4!`}
              </h3>

              {isHost ? (
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  {gameState.phase === 'round-win' ? (
                    <button
                      type="button"
                      onClick={handleNextRound}
                      className="btn-tactile inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] px-6 py-3 font-display text-sm font-bold text-white"
                    >
                      Next Round
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  ) : (
                    <>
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
                        className="btn-tactile inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#1D4E89] px-5 py-3 font-display text-sm font-bold text-white"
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
                    </>
                  )}
                </div>
              ) : null}
            </div>
          ) : null}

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
