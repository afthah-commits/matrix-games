import confetti from 'canvas-confetti';
import { ArrowLeft, Shield, Sparkles, Timer } from 'lucide-react';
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
import { SosBoard } from './components/SosBoard';
import { applySosMove, createInitialSosState, pickSosBotMove } from './engine';
import type { SosGameState, SosLetter } from './types';

export function SosGame(_props: GameComponentProps) {
  const { room, profile, isHost, mutateRoomState, resetScores } = useRoom();
  const { sound } = useSound();

  const gameState = room?.gameState as SosGameState | null | undefined;
  const [selectedLetter, setSelectedLetter] = useState<SosLetter>('S');
  const [secondsLeft, setSecondsLeft] = useState<number>(30);
  const lastCellCountRef = useRef<number>(0);
  const lastLineCountRef = useRef<number>(0);

  const sosCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    if (!gameState) return counts;
    gameState.activePlayerIds.forEach((id) => {
      counts[id] = 0;
    });
    (gameState.lines || []).forEach((line) => {
      counts[line.playerId] = (counts[line.playerId] || 0) + 1;
    });
    return counts;
  }, [gameState]);

  useEffect(() => {
    if (!gameState) return;
    const cellCount = Object.keys(gameState.cells || {}).length;
    const lineCount = (gameState.lines || []).length;

    if (cellCount > lastCellCountRef.current) {
      if (lineCount > lastLineCountRef.current) {
        sound.playBoxClaim();
      } else {
        sound.playInkStroke();
      }
    }

    if (gameState.phase === 'finished' && cellCount > lastCellCountRef.current) {
      confetti({
        particleCount: 75,
        spread: 65,
        origin: { y: 0.65 },
        colors: ['#1D4E89', '#D95D39', '#2E6F40', '#E5A93B'],
      });
    }

    lastCellCountRef.current = cellCount;
    lastLineCountRef.current = lineCount;
  }, [gameState, sound]);

  const handlePlace = useCallback(
    async (r: number, c: number, letter: SosLetter, actorId?: string) => {
      await mutateRoomState<SosGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'playing') return null;

        const id = actorId ?? profile.id;
        const result = applySosMove(gs, id, r, c, letter);
        if (!result) return null;

        const nextPlayers: Record<string, Player> = { ...curr.players };
        if (result.linesFormed > 0 && nextPlayers[id]) {
          nextPlayers[id] = {
            ...nextPlayers[id],
            score: (nextPlayers[id].score || 0) + result.linesFormed,
          };
        }

        if (result.finished) {
          Object.entries(nextPlayers).forEach(([pid, p]) => {
            const totalLines = (result.nextState.lines || []).filter(
              (l) => l.playerId === pid
            ).length;
            nextPlayers[pid] = {
              ...p,
              roundScores: [...(p.roundScores || []), totalLines],
            };
          });
        }

        return {
          ...curr,
          players: nextPlayers,
          gameState: result.nextState,
        };
      });
    },
    [mutateRoomState, profile.id]
  );

  // Bot turns (executed by Host)
  useEffect(() => {
    if (!isHost || !room || !gameState || gameState.phase !== 'playing') return;
    const turnId = gameState.activePlayerIds[gameState.currentTurnIndex];
    if (!room.players[turnId]?.isBot) return;

    const timer = setTimeout(() => {
      const move = pickSosBotMove(gameState);
      if (move) {
        handlePlace(move.r, move.c, move.letter, turnId);
      }
    }, getBotThinkDelayMs(gameState.currentTurnIndex));

    return () => clearTimeout(timer);
  }, [gameState, handlePlace, isHost, room]);

  // Turn countdown timer & Host timeout auto-move
  useEffect(() => {
    if (!gameState || gameState.phase !== 'playing' || !gameState.turnEndsAt) return;

    const tick = () => {
      const rem = Math.max(0, Math.ceil((gameState.turnEndsAt! - Date.now()) / 1000));
      setSecondsLeft(rem);

      if (rem <= 0 && isHost) {
        if (Date.now() < (gameState.turnEndsAt || 0) - 300) return;
        const turnId = gameState.activePlayerIds[gameState.currentTurnIndex];
        const move = pickSosBotMove(gameState);
        if (move) {
          handlePlace(move.r, move.c, move.letter, turnId);
        }
      }
    };

    tick();
    const interval = setInterval(tick, 300);
    return () => clearInterval(interval);
  }, [gameState, handlePlace, isHost]);

  const handlePlayAgain = useCallback(async () => {
    if (!gameState) return;
    sound.playPaperRustle();
    await resetScores();
    await mutateRoomState<SosGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialSosState(ordered, gameState.settings),
      };
    });
  }, [gameState, mutateRoomState, resetScores, sound]);

  const handleBackToLobby = useCallback(async () => {
    sound.playPop();
    await mutateRoomState<SosGameState>((curr) => ({
      ...curr,
      status: 'lobby',
      gameState: null,
    }));
  }, [mutateRoomState, sound]);

  if (!room || !gameState) return null;

  const activeTurnId = gameState.activePlayerIds[gameState.currentTurnIndex];
  const isMyTurn = activeTurnId === profile.id;
  const activePlayer = room.players[activeTurnId];
  const totalSquares = gameState.settings.gridSize * gameState.settings.gridSize;
  const filledSquares = Object.keys(gameState.cells || {}).length;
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
              SOS Notebook ({gameState.settings.gridSize}×{gameState.settings.gridSize})
            </p>
            <p className="text-[11px] font-semibold text-[#1E2433]/60">
              {totalSquares - filledSquares} squares left
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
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
                const meta = gameState.playerMeta[pid];
                if (!p || !meta) return null;
                const avatar = getAvatarMeta(p.avatar);
                const isTurn = pid === activeTurnId;

                return (
                  <div
                    key={pid}
                    className={`flex items-center justify-between gap-2 rounded-2xl border-2 px-3 py-2.5 transition ${
                      isTurn
                        ? 'border-[#1E2433] bg-[#FFFDF8] shadow-[0_4px_0_#1E2433] -translate-y-0.5'
                        : 'border-[#1E2433]/15 bg-[#FAF7F0]/80'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-display text-xs font-bold text-[#1E2433]">
                        {avatar.emoji} {p.name}
                      </p>
                      <p
                        className="text-[10px] font-bold"
                        style={{ color: meta.penColor }}
                      >
                        {isTurn ? 'Your move!' : 'Waiting'}
                      </p>
                    </div>
                    <span
                      className="font-hand text-2xl font-bold"
                      style={{ color: meta.penColor }}
                    >
                      {sosCounts[pid] ?? 0}
                    </span>
                  </div>
                );
              })}
            </div>

            <div
              className={`flex items-center justify-between rounded-2xl border-2 px-4 py-2.5 text-sm font-bold ${
                isMyTurn
                  ? 'border-[#2E6F40] bg-[#E8F3EB] text-[#2E6F40]'
                  : 'border-[#1E2433]/15 bg-[#FFFDF8] text-[#1E2433]/80'
              }`}
            >
              <span>
                {isMyTurn
                  ? `✍️ Your Turn! Tap a square to write "${selectedLetter}".`
                  : `⏳ ${activePlayer?.name || 'Player'} is plotting an SOS...`}
              </span>
              <Sparkles className="h-4 w-4 text-[#E5A93B]" />
            </div>

            <SosBoard
              gameState={gameState}
              isMyTurn={isMyTurn}
              onPlaceCell={(r, c) => handlePlace(r, c, selectedLetter)}
            />

            {/* Large Sticky Bottom S / O Selector Bar */}
            <div className="sticky bottom-3 z-20 rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-3 shadow-[0_6px_0_#1E2433]">
              <div className="grid grid-cols-2 gap-3">
                {(['S', 'O'] as const).map((letter) => {
                  const active = selectedLetter === letter;
                  return (
                    <button
                      key={letter}
                      type="button"
                      onClick={() => {
                        sound.playPop();
                        setSelectedLetter(letter);
                      }}
                      className={`btn-tactile flex min-h-[54px] items-center justify-center gap-2 rounded-2xl border-2 font-display text-xl font-bold transition ${
                        active
                          ? letter === 'S'
                            ? 'border-[#1E2433] bg-[#1D4E89] text-white'
                            : 'border-[#1E2433] bg-[#D95D39] text-white'
                          : 'border-[#1E2433]/20 bg-[#FAF7F0] text-[#1E2433]'
                      }`}
                    >
                      <span className="font-hand text-3xl leading-none">{letter}</span>
                      <span className="text-sm">Place {letter}</span>
                    </button>
                  );
                })}
              </div>
            </div>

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
