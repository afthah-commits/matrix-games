import confetti from 'canvas-confetti';
import { ArrowLeft, MessageSquare, Shield, Sparkles, Timer } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BoardThemeButton } from '../../components/room/BoardThemeButton';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { getAvatarMeta } from '../../utils/avatars';
import { useBoardTheme } from '../../utils/boardThemes';
import { FinalPodium } from '../kallanum-policeum/components/FinalPodium';
import { SosBoard } from './components/SosBoard';
import { applySosMove, createInitialSosState, pickSosBotMove } from './engine';
import type { SosGameState, SosLetter } from './types';

export function SosGame(_props: GameComponentProps) {
  const { room, profile, isHost, mutateRoomState, resetScores } = useRoom();
  const { sound } = useSound();
  const { themeId, theme, cycleTheme } = useBoardTheme();

  const gameState = room?.gameState as SosGameState | null | undefined;
  const [selectedLetter, setSelectedLetter] = useState<SosLetter>('S');
  const [secondsLeft, setSecondsLeft] = useState<number>(30);
  const [showDrawer, setShowDrawer] = useState(false);
  const [bonusBanner, setBonusBanner] = useState<string | null>(null);
  const lastCellCountRef = useRef<number>(0);
  const lastLineCountRef = useRef<number>(0);

  const sosCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    if (!gameState) return counts;
    (gameState.activePlayerIds || []).forEach((id) => {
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
        const gained = lineCount - lastLineCountRef.current;
        sound.playBoxClaim();
        navigator.vibrate?.(35);
        setBonusBanner(`SOS നേടി! +${gained} ബോണസ് ഊഴം 🎉`);
      } else {
        sound.playInkStroke();
        navigator.vibrate?.(12);
        setBonusBanner(null);
      }
    }

    if (gameState.phase === 'finished' && cellCount > lastCellCountRef.current) {
      navigator.vibrate?.([40, 25, 60]);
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
    const activeIds = gameState.activePlayerIds || [];
    const turnId = activeIds[gameState.currentTurnIndex];
    if (!turnId || !room.players[turnId]?.isBot) return;

    const delayMs = 1050 + (gameState.currentTurnIndex % 3) * 180;
    const timer = setTimeout(() => {
      const move = pickSosBotMove(gameState);
      if (move) {
        void handlePlace(move.r, move.c, move.letter, turnId);
      }
    }, delayMs);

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
        const activeIds = gameState.activePlayerIds || [];
        const turnId = activeIds[gameState.currentTurnIndex];
        const move = pickSosBotMove(gameState);
        if (move && turnId) {
          void handlePlace(move.r, move.c, move.letter, turnId);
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
    setBonusBanner(null);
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

  const activeIds = gameState.activePlayerIds || [];
  const activeTurnId = activeIds[gameState.currentTurnIndex];
  const isMyTurn = activeTurnId === profile.id;
  const activePlayer = room.players[activeTurnId];
  const totalSquares = gameState.settings.gridSize * gameState.settings.gridSize;
  const filledSquares = Object.keys(gameState.cells || {}).length;
  const contestants = activeIds.map((id) => room.players[id]).filter(Boolean);

  return (
    <div className="space-y-1.5 sm:space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] px-2.5 py-1 shadow-[0_3px_0_rgba(30,36,51,0.08)] sm:px-4 sm:py-2">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          {isHost ? (
            <button
              type="button"
              onClick={handleBackToLobby}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] px-2 py-0.5 text-xs font-bold text-[#1E2433]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Lobby
            </button>
          ) : null}
          <div className="min-w-0">
            <p className="truncate font-display text-xs font-bold text-[#1E2433] sm:text-base">
              SOS {gameState.settings.gridSize}×{gameState.settings.gridSize} &bull; {totalSquares - filledSquares} ബാക്കി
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

      {gameState.phase === 'finished' ? (
        <FinalPodium
          playersList={contestants}
          isHost={isHost}
          onPlayAgain={handlePlayAgain}
          onBackToLobby={handleBackToLobby}
        />
      ) : (
        <div className="grid min-w-0 gap-4 lg:grid-cols-[1.55fr_0.95fr]">
          <div className="min-w-0 space-y-1.5 sm:space-y-3">
            {/* Compact 1-row player strip */}
            <div
              className="grid gap-1.5 sm:gap-2"
              style={{
                gridTemplateColumns: `repeat(${Math.min(4, Math.max(2, activeIds.length))}, minmax(0, 1fr))`,
              }}
            >
              {activeIds.map((pid) => {
                const p = room.players[pid];
                const meta = gameState.playerMeta?.[pid];
                if (!p || !meta) return null;
                const avatar = getAvatarMeta(p.avatar);
                const isTurn = pid === activeTurnId;

                return (
                  <div
                    key={pid}
                    className={`flex min-w-0 items-center justify-between gap-1 rounded-xl border-2 px-2 py-1.5 transition sm:rounded-2xl sm:px-3 sm:py-2 ${
                      isTurn
                        ? 'border-[#1E2433] bg-[#FFFDF8] shadow-[0_3px_0_#1E2433]'
                        : 'border-[#1E2433]/15 bg-[#FAF7F0]/80'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-display text-[11px] font-bold text-[#1E2433] sm:text-xs">
                        {avatar.emoji} {p.name.split(' ')[0]}
                      </p>
                      <p
                        className="truncate text-[9px] font-bold sm:text-[10px]"
                        style={{ color: meta.penColor }}
                      >
                        {isTurn ? 'ഊഴം ✍️' : 'കാത്തിരിപ്പ്'}
                      </p>
                    </div>
                    <span
                      className="shrink-0 font-hand text-lg font-bold leading-none sm:text-2xl"
                      style={{ color: meta.penColor }}
                    >
                      {sosCounts[pid] ?? 0}
                    </span>
                  </div>
                );
              })}
            </div>

            <div
              className={`flex items-center justify-between rounded-xl border-2 px-3 py-1.5 text-xs font-bold sm:rounded-2xl sm:px-4 sm:py-2 sm:text-sm ${
                bonusBanner
                  ? 'border-[#E5A93B] bg-[#FDF5E2] text-[#9B6B0D]'
                  : isMyTurn
                    ? 'border-[#2E6F40] bg-[#E8F3EB] text-[#2E6F40]'
                    : 'border-[#1E2433]/15 bg-[#FFFDF8] text-[#1E2433]/80'
              }`}
            >
              <span className="truncate">
                {bonusBanner
                  ? bonusBanner
                  : isMyTurn
                    ? `✍️ നിങ്ങളുടെ ഊഴം! "${selectedLetter}" എഴുതാൻ ഒരു കളം തൊടൂ`
                    : `⏳ ${activePlayer?.name || 'Player'} ചിന്തിക്കുന്നു...`}
              </span>
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#E5A93B]" />
            </div>

            <SosBoard
              gameState={gameState}
              isMyTurn={isMyTurn}
              themeId={themeId}
              onPlaceCell={(r, c) => handlePlace(r, c, selectedLetter)}
            />

            {/* Compact Single-Screen S / O Selector Bar */}
            <div className="rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] p-1.5 shadow-[0_4px_0_#1E2433] sm:rounded-3xl sm:p-2.5">
              <div className="grid grid-cols-2 gap-2 sm:gap-3">
                {(['S', 'O'] as const).map((letter) => {
                  const active = selectedLetter === letter;
                  return (
                    <button
                      key={letter}
                      type="button"
                      data-testid={`sos-letter-${letter}`}
                      onClick={() => {
                        sound.playPop();
                        setSelectedLetter(letter);
                      }}
                      className={`btn-tactile flex min-h-[40px] items-center justify-center gap-2 rounded-xl border-2 font-display text-lg font-bold transition sm:min-h-[50px] sm:rounded-2xl ${
                        active
                          ? letter === 'S'
                            ? 'border-[#1E2433] bg-[#1D4E89] text-white'
                            : 'border-[#1E2433] bg-[#D95D39] text-white'
                          : 'border-[#1E2433]/20 bg-[#FAF7F0] text-[#1E2433]'
                      }`}
                    >
                      <span className="font-hand text-2xl leading-none">{letter}</span>
                      <span className="text-xs sm:text-sm">{letter} എഴുതാം</span>
                    </button>
                  );
                })}
              </div>
            </div>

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
