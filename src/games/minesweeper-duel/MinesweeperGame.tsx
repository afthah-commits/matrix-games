import confetti from 'canvas-confetti';
import { ArrowLeft, Crown, Eye, RotateCcw, Shield, Timer, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { getBotThinkDelayMs } from '../../utils/botPacing';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { rotateQueueForNextMatch } from '../hand-cricket/engine';
import { MinefieldBoard } from './components/MinefieldBoard';
import {
  createInitialMinesweeperState,
  pickMinesweeperBotCell,
  revealMineCell,
} from './engine';
import type { MinesweeperGameState } from './types';

export function MinesweeperGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();

  const gameState = room?.gameState as MinesweeperGameState | null | undefined;
  const [secondsLeft, setSecondsLeft] = useState(15);

  const handleReveal = useCallback(
    async (index: number, actor?: Player) => {
      const p = actor ?? room?.players?.[profile.id];
      if (!p) return;

      const nextRoom = await mutateRoomState<MinesweeperGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'playing') return null;

        const nextGs = revealMineCell(gs, p.id, p.name, index);
        if (!nextGs) return null;

        const nextPlayers: Record<string, Player> = { ...curr.players };
        if (nextGs.phase === 'finished') {
          const [p1Id, p2Id] = nextGs.rotationOrder;
          [p1Id, p2Id].forEach((pid) => {
            if (!nextPlayers[pid]) return;
            const pts = Math.max(0, nextGs.duelScores[pid] ?? 0);
            nextPlayers[pid] = {
              ...nextPlayers[pid],
              score: (nextPlayers[pid].score || 0) + pts,
              roundScores: [...(nextPlayers[pid].roundScores || []), pts],
            };
          });
        }

        return {
          ...curr,
          players: nextPlayers,
          gameState: nextGs,
        };
      });

      const evt = nextRoom?.gameState?.lastEventType;
      if (evt === 'bomb') {
        sound.playBombSplat();
      } else if (evt === 'safe') {
        sound.playPop();
      }

      if (nextRoom?.gameState?.phase === 'finished') {
        sound.playFanfare();
        confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
      }
    },
    [mutateRoomState, profile.id, room?.players, sound]
  );

  // Turn timer & Host timeout auto-pick
  useEffect(() => {
    if (!gameState || gameState.phase !== 'playing') return;
    const tick = () => {
      const rem = Math.max(0, Math.ceil((gameState.turnEndsAt - Date.now()) / 1000));
      setSecondsLeft(rem);
      if (rem <= 0 && isHost && room) {
        if (Date.now() < gameState.turnEndsAt - 300) return;
        const turnId = gameState.rotationOrder[gameState.currentTurn];
        const turnPlayer = room.players[turnId];
        const idx = pickMinesweeperBotCell(gameState);
        if (idx !== null && turnPlayer) handleReveal(idx, turnPlayer);
      }
    };
    tick();
    const interval = setInterval(tick, 300);
    return () => clearInterval(interval);
  }, [gameState, handleReveal, isHost, room]);

  // Bot turns (executed by Host)
  useEffect(() => {
    if (!isHost || !room || !gameState || gameState.phase !== 'playing') return;
    const turnId = gameState.rotationOrder[gameState.currentTurn];
    const bot = room.players[turnId];
    if (!bot?.isBot) return;

    const t = setTimeout(() => {
      const idx = pickMinesweeperBotCell(gameState);
      if (idx !== null) handleReveal(idx, bot);
    }, getBotThinkDelayMs(gameState.currentTurn));
    return () => clearTimeout(t);
  }, [gameState, handleReveal, isHost, room]);

  const handleNextMatch = useCallback(
    async (rotateSpectators: boolean) => {
      if (!gameState) return;
      sound.playPaperRustle();
      await mutateRoomState<MinesweeperGameState>((curr) => {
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
          gameState: createInitialMinesweeperState(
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
    await mutateRoomState<MinesweeperGameState>((curr) => ({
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
  const bombsFound = gameState.cells.filter((c) => c.revealed && c.bomb).length;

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
              Minesweeper Duel ({gameState.settings.gridSize}×{gameState.settings.gridSize})
            </p>
            <p className="text-[11px] font-semibold text-[#1E2433]/60">
              Bombs triggered: {bombsFound}/{gameState.bombCount}
            </p>
          </div>
        </div>

        {gameState.phase === 'playing' ? (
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
          <div className="grid grid-cols-2 gap-2.5">
            {[p1, p2].map((player, idx) => {
              if (!player) return null;
              const isTurn = gameState.currentTurn === idx;
              const score = gameState.duelScores[player.id] ?? 0;
              return (
                <div
                  key={player.id}
                  className={`flex items-center justify-between rounded-2xl border-2 px-3.5 py-2.5 transition ${
                    isTurn
                      ? 'border-[#1E2433] bg-[#FFFDF8] shadow-[0_4px_0_#1E2433]'
                      : 'border-[#1E2433]/15 bg-[#FAF7F0]/80'
                  }`}
                >
                  <span className="truncate font-display text-sm font-bold text-[#1E2433]">
                    {player.name}
                  </span>
                  <span
                    className={`font-hand text-2xl font-bold ${
                      score >= 0 ? 'text-[#2E6F40]' : 'text-[#D95D39]'
                    }`}
                  >
                    {score}
                  </span>
                </div>
              );
            })}
          </div>

          {gameState.lastEventMessage ? (
            <div
              className={`rounded-2xl border px-4 py-2 text-center text-xs font-bold ${
                gameState.lastEventType === 'bomb'
                  ? 'border-[#D95D39]/40 bg-[#FCECE7] text-[#D95D39]'
                  : 'border-[#1D4E89]/25 bg-[#E7F0FA] text-[#1D4E89]'
              }`}
            >
              {gameState.lastEventMessage}
            </div>
          ) : null}

          <MinefieldBoard
            cells={gameState.cells}
            gridSize={gameState.settings.gridSize}
            isMyTurn={isMyTurn}
            onRevealCell={(idx) => handleReveal(idx)}
          />

          {gameState.phase === 'finished' ? (
            <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-6 text-center shadow-[0_8px_0_#1E2433]">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF5E2] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#9B6B0D]">
                <Crown className="h-3.5 w-3.5" />
                Field Cleared
              </div>
              <h3 className="font-display mt-2 text-2xl font-bold text-[#1E2433] sm:text-3xl">
                {gameState.winnerId === 'tie'
                  ? "It's a Tie!"
                  : `${room.players[gameState.winnerId || '']?.name || 'Winner'} Wins the Sweep!`}
              </h3>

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
