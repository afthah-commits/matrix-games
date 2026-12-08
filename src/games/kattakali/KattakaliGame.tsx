import confetti from 'canvas-confetti';
import { ArrowLeft, Flame, MessageSquare, Shield, Timer } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { FinalPodium } from '../kallanum-policeum/components/FinalPodium';
import { KattakaliBoard } from './components/KattakaliBoard';
import { applyKattakaliMove, createInitialKattakaliState, pickBotEdge } from './engine';
import type { KattakaliGameState } from './types';

export function KattakaliGame(_props: GameComponentProps) {
  const { room, profile, isHost, mutateRoomState, resetScores } = useRoom();
  const { sound } = useSound();
  const { themeId, theme, cycleTheme } = useBoardTheme();

  const gameState = room?.gameState as KattakaliGameState | null | undefined;
  const [secondsLeft, setSecondsLeft] = useState<number>(30);
  const [showDrawer, setShowDrawer] = useState(false);
  const lastEdgeCountRef = useRef<number>(0);
  const lastBoxCountRef = useRef<number>(0);

  const boxCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    if (!gameState) return counts;
    gameState.activePlayerIds.forEach((id) => {
      counts[id] = 0;
    });
    Object.values(gameState.boxes || {}).forEach((ownerId) => {
      counts[ownerId] = (counts[ownerId] || 0) + 1;
    });
    return counts;
  }, [gameState]);

  // Sound + celebratory confetti on box completion across clients
  useEffect(() => {
    if (!gameState) return;
    const edgeCount = Object.keys(gameState.edges || {}).length;
    const boxCount = Object.keys(gameState.boxes || {}).length;

    if (edgeCount > lastEdgeCountRef.current) {
      if (boxCount > lastBoxCountRef.current) {
        sound.playBoxClaim();
        navigator.vibrate?.(35);
      } else {
        sound.playInkStroke();
        navigator.vibrate?.(14);
      }
    }

    if (gameState.phase === 'finished' && boxCount > lastBoxCountRef.current) {
      confetti({
        particleCount: 70,
        spread: 65,
        origin: { y: 0.65 },
        colors: ['#1D4E89', '#D95D39', '#2E6F40', '#E5A93B'],
      });
    }

    lastEdgeCountRef.current = edgeCount;
    lastBoxCountRef.current = boxCount;
  }, [gameState, sound]);

  const handleDrawEdge = useCallback(
    async (edgeKey: string, actingPlayerId?: string) => {
      await mutateRoomState<KattakaliGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'playing') return null;

        const actorId = actingPlayerId ?? profile.id;
        const result = applyKattakaliMove(gs, actorId, edgeKey);
        if (!result) return null;

        const nextPlayers: Record<string, Player> = { ...curr.players };
        if (result.claimedBoxesCount > 0 && nextPlayers[actorId]) {
          nextPlayers[actorId] = {
            ...nextPlayers[actorId],
            score: (nextPlayers[actorId].score || 0) + result.claimedBoxesCount * 10,
          };
        }

        if (result.finished) {
          Object.entries(nextPlayers).forEach(([pid, p]) => {
            const boxTotal = Object.values(result.nextState.boxes || {}).filter(
              (owner) => owner === pid
            ).length;
            nextPlayers[pid] = {
              ...p,
              roundScores: [...(p.roundScores || []), boxTotal * 10],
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
    const turnPlayer = room.players[turnId];
    if (!turnPlayer?.isBot) return;

    const timer = setTimeout(() => {
      const edge = pickBotEdge(gameState);
      if (edge) {
        handleDrawEdge(edge, turnId);
      }
    }, getBotThinkDelayMs(gameState.currentTurnIndex));

    return () => clearTimeout(timer);
  }, [gameState, handleDrawEdge, isHost, room]);

  // Turn timer countdown & Host auto-move on timeout
  useEffect(() => {
    if (!gameState || gameState.phase !== 'playing' || !gameState.turnEndsAt) return;

    const tick = () => {
      const rem = Math.max(0, Math.ceil((gameState.turnEndsAt! - Date.now()) / 1000));
      setSecondsLeft(rem);

      if (rem <= 0 && isHost) {
        const turnId = gameState.activePlayerIds[gameState.currentTurnIndex];
        const edge = pickBotEdge(gameState);
        if (edge && Date.now() >= (gameState.turnEndsAt || 0) - 300) {
          handleDrawEdge(edge, turnId);
        }
      }
    };

    tick();
    const interval = setInterval(tick, 300);
    return () => clearInterval(interval);
  }, [gameState, handleDrawEdge, isHost]);

  const handlePlayAgain = useCallback(async () => {
    if (!gameState) return;
    sound.playPaperRustle();
    await resetScores();
    await mutateRoomState<KattakaliGameState>((curr) => {
      const ordered = Object.values(curr.players || {}).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialKattakaliState(ordered, gameState.settings),
      };
    });
  }, [gameState, mutateRoomState, resetScores, sound]);

  const handleBackToLobby = useCallback(async () => {
    sound.playPop();
    await mutateRoomState<KattakaliGameState>((curr) => ({
      ...curr,
      status: 'lobby',
      gameState: null,
    }));
  }, [mutateRoomState, sound]);

  if (!room || !gameState) return null;

  const activePlayerIds = gameState.activePlayerIds ?? [];
  const activeTurnId = activePlayerIds[gameState.currentTurnIndex] ?? '';
  const isMyTurn = activeTurnId === profile.id;
  const activePlayer = room.players[activeTurnId];
  const totalBoxes = gameState.settings.gridSize * gameState.settings.gridSize;
  const capturedBoxes = Object.keys(gameState.boxes || {}).length;
  const remainingBoxes = totalBoxes - capturedBoxes;

  const activeContestants = activePlayerIds
    .map((id) => room.players[id])
    .filter(Boolean);

  return (
    <div className="space-y-2 sm:space-y-3.5">
      {/* Compact Header */}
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
              കട്ടകളി ({gameState.settings.gridSize}×{gameState.settings.gridSize}) &bull; {remainingBoxes} കട്ട ബാക്കി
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
              className={`inline-flex h-8 items-center gap-1 rounded-xl border-2 border-[#1E2433] px-2 font-display text-xs font-bold ${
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

      {gameState.phase === 'finished' ? (
        <FinalPodium
          playersList={activeContestants}
          isHost={isHost}
          onPlayAgain={handlePlayAgain}
          onBackToLobby={handleBackToLobby}
        />
      ) : (
        <div className="grid min-w-0 gap-4 lg:grid-cols-[1.55fr_0.95fr]">
          <div className="min-w-0 space-y-2 sm:space-y-3.5">
            {/* Live Player Box Score Strip */}
            <div className="grid grid-cols-4 gap-1 sm:gap-2">
              {gameState.activePlayerIds.map((pid) => {
                const p = room.players[pid];
                const meta = gameState.playerMeta[pid];
                if (!p || !meta) return null;
                const isTurn = pid === activeTurnId;

                return (
                  <div
                    key={pid}
                    className={`flex min-w-0 items-center justify-between gap-1 rounded-xl border-2 px-1.5 py-1 transition sm:rounded-2xl sm:px-3 sm:py-2 ${
                      isTurn
                        ? 'border-[#1E2433] bg-[#FFFDF8] shadow-[0_3px_0_#1E2433]'
                        : 'border-[#1E2433]/15 bg-[#FAF7F0]/80'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-1">
                      <span
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md font-hand text-xs font-bold text-white sm:h-8 sm:w-8 sm:rounded-lg sm:text-lg"
                        style={{ backgroundColor: meta.pen.hex }}
                      >
                        {meta.initial}
                      </span>
                      <p className="truncate font-display text-[10px] font-bold text-[#1E2433] sm:text-xs">
                        {p.name}
                      </p>
                    </div>
                    <span
                      className="font-hand shrink-0 text-base font-bold sm:text-2xl"
                      style={{ color: meta.pen.hex }}
                    >
                      {boxCounts[pid] ?? 0}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Turn Status Banner */}
            <div
              className={`flex flex-wrap items-center justify-between gap-1.5 rounded-xl border-2 px-3 py-1.5 text-xs font-bold sm:rounded-2xl sm:px-4 sm:py-2 sm:text-sm ${
                isMyTurn
                  ? 'border-[#2E6F40] bg-[#E8F3EB] text-[#2E6F40]'
                  : 'border-[#1E2433]/15 bg-[#FFFDF8] text-[#1E2433]/80'
              }`}
            >
              <span>
                {gameState.streakCount > 0 && isMyTurn
                  ? 'കട്ട പിടിച്ചു! ബോണസ് ഊഴം 🎉 — ഒരു വര കൂടി വരയ്ക്കൂ!'
                  : isMyTurn
                    ? '✒️ നിങ്ങളുടെ ഊഴം — വരയിൽ തൊടൂ!'
                    : `⏳ ${activePlayer?.name || 'Player'} വരയ്ക്കുന്നു...`}
              </span>
              {gameState.streakCount > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF5E2] px-2 py-0.5 text-[11px] font-bold text-[#9B6B0D]">
                  <Flame className="h-3 w-3 text-[#D95D39]" />
                  ബോണസ് ഊഴം 🎉
                </span>
              ) : null}
            </div>

            <KattakaliBoard
              gameState={gameState}
              isMyTurn={isMyTurn}
              themeId={themeId}
              onDrawEdge={(key) => handleDrawEdge(key)}
            />

            <ReactionBar />
          </div>

          <aside className={`${showDrawer ? 'block' : 'hidden'} min-w-0 space-y-4 lg:block`}>
            <ScoreboardDrawer />
            <MiniChat compact />
          </aside>
        </div>
      )}
    </div>
  );
}
