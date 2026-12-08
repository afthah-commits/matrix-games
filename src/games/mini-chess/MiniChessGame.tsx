import confetti from 'canvas-confetti';
import { ArrowLeft, Clock, Crown, Eye, Flag, MessageSquare, RotateCcw, Users } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { BoardThemeButton } from '../../components/room/BoardThemeButton';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { useBoardTheme } from '../../utils/boardThemes';
import { getBotThinkDelayMs } from '../../utils/botPacing';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { getAvatarMeta } from '../../utils/avatars';
import { rotateQueueForNextMatch } from '../hand-cricket/engine';
import {
  applyChessMove,
  createInitialChessState,
  getLegalChessMoves,
  normalizeChessBoard,
  pickChessBotMove,
} from './engine';
import type { ChessGameState, ChessPiece, ChessPieceType, ChessSquare } from './types';

const WHITE_GLYPHS: Record<ChessPieceType, string> = {
  k: '♔',
  q: '♕',
  r: '♖',
  b: '♗',
  n: '♘',
  p: '♙',
};

const BLACK_GLYPHS: Record<ChessPieceType, string> = {
  k: '♚',
  q: '♛',
  r: '♜',
  b: '♝',
  n: '♞',
  p: '♟',
};

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function PieceBadge({ piece, size }: { piece: ChessPiece; size: 6 | 8 }) {
  const glyph = piece.color === 'w' ? WHITE_GLYPHS[piece.type] : BLACK_GLYPHS[piece.type];
  const textSize = size === 6 ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl';
  return (
    <span
      className={`select-none leading-none font-bold ${textSize}`}
      style={
        piece.color === 'w'
          ? {
              color: '#FFFDF7',
              textShadow:
                '0 1px 0 #1E2433, 0 -1px 0 #1E2433, 1px 0 0 #1E2433, -1px 0 0 #1E2433, 0 2px 3px rgba(0,0,0,0.35)',
            }
          : {
              color: '#1E2433',
              textShadow: '0 1px 2px rgba(255,255,255,0.45)',
            }
      }
    >
      {glyph}
    </span>
  );
}

export function MiniChessGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();
  const { themeId, theme, cycleTheme } = useBoardTheme();

  const gameState = room?.gameState as ChessGameState | null | undefined;
  const [selectedSq, setSelectedSq] = useState<ChessSquare | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [showDrawer, setShowDrawer] = useState(false);

  const playerMap = useMemo(() => {
    const map: Record<string, Player> = {};
    playersList.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [playersList]);

  const phase = gameState?.phase ?? null;
  const turn = gameState?.turn ?? 'w';
  const turnStartedAt = gameState?.turnStartedAt ?? 0;

  // Live clock tick & host timeout flag-fall check
  useEffect(() => {
    if (phase !== 'playing') return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setNowTick(now);

      if (isHost && gameState && gameState.phase === 'playing') {
        const elapsed = Math.max(0, now - gameState.turnStartedAt);
        const rem = gameState.clocksMs[gameState.turn] - elapsed;
        if (rem <= 0) {
          void mutateRoomState<ChessGameState>((curr) => {
            const gs = curr.gameState;
            if (!gs || gs.phase !== 'playing') return null;
            const oppId =
              gs.turn === 'w' ? gs.rotationOrder[1] : gs.rotationOrder[0];
            const oppName = curr.players?.[oppId]?.name ?? 'Opponent';
            const nextScores = { ...gs.matchScores };
            nextScores[oppId] = (nextScores[oppId] ?? 0) + 1;
            const nextPlayers = { ...curr.players };
            if (nextPlayers[oppId]) {
              nextPlayers[oppId] = {
                ...nextPlayers[oppId],
                score: (nextPlayers[oppId].score ?? 0) + 20,
              };
            }
            return {
              ...curr,
              players: nextPlayers,
              gameState: {
                ...gs,
                phase: 'finished',
                clocksMs: { ...gs.clocksMs, [gs.turn]: 0 },
                winnerId: oppId,
                endReason: 'timeout',
                matchScores: nextScores,
                lastAction: `Time out! ${oppName} wins on the clock!`,
              },
            };
          });
        }
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [phase, turn, turnStartedAt, isHost, gameState, mutateRoomState]);

  useEffect(() => {
    if (phase === 'finished') {
      sound.playFanfare();
      confetti({ particleCount: 70, spread: 65, origin: { y: 0.7 } });
    }
  }, [phase, sound]);

  const submitMove = useCallback(
    async (from: ChessSquare, to: ChessSquare, actorId?: string) => {
      const pid = actorId ?? profile.id;
      setSelectedSq(null);

      const res = await mutateRoomState<ChessGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs || gs.phase !== 'playing') return null;
        const names: Record<string, string> = {};
        Object.values(curr.players || {}).forEach((p) => {
          names[p.id] = p.name;
        });
        const nextGs = applyChessMove(gs, pid, { from, to }, names, Date.now());
        if (!nextGs) return null;

        const nextPlayers = { ...curr.players };
        if (nextGs.phase === 'finished' && nextGs.winnerId && nextGs.winnerId !== 'tie') {
          const wId = nextGs.winnerId;
          if (nextPlayers[wId]) {
            nextPlayers[wId] = {
              ...nextPlayers[wId],
              score: (nextPlayers[wId].score ?? 0) + 25,
            };
          }
        }
        return {
          ...curr,
          players: nextPlayers,
          gameState: nextGs,
        };
      });

      if (res) {
        sound.playDiscDrop();
        const gsAfter = res.gameState;
        const hadCapOrCheck =
          Boolean(gsAfter?.inCheck) ||
          (gsAfter?.lastAction || '').toLowerCase().includes('captures');
        navigator.vibrate?.(hadCapOrCheck ? 35 : 14);
      }
    },
    [mutateRoomState, profile.id, sound]
  );

  // Bot turn
  const activePlayerId = gameState
    ? gameState.turn === 'w'
      ? gameState.rotationOrder[0]
      : gameState.rotationOrder[1]
    : null;
  const activePlayer = activePlayerId ? playerMap[activePlayerId] : undefined;

  useEffect(() => {
    if (!isHost || phase !== 'playing' || !activePlayer?.isBot || !gameState) return;
    const timer = window.setTimeout(() => {
      const mv = pickChessBotMove(gameState);
      if (mv) {
        void submitMove(mv.from, mv.to, activePlayer.id);
      }
    }, getBotThinkDelayMs(gameState.turn === 'w' ? 0 : 1));
    return () => window.clearTimeout(timer);
  }, [isHost, phase, turn, activePlayer, gameState, submitMove]);

  const board = useMemo(
    () =>
      gameState
        ? normalizeChessBoard(gameState.board, gameState.boardSize)
        : [],
    [gameState]
  );

  const legalMoves = useMemo(() => {
    if (!gameState || gameState.phase !== 'playing') return [];
    return getLegalChessMoves(
      board,
      gameState.boardSize,
      gameState.turn,
      gameState.castling,
      gameState.enPassantTarget
    );
  }, [board, gameState]);

  const legalDestinations = useMemo(() => {
    if (!selectedSq) return new Set<string>();
    const set = new Set<string>();
    for (const m of legalMoves) {
      if (m.from.r === selectedSq.r && m.from.c === selectedSq.c) {
        set.add(`${m.to.r},${m.to.c}`);
      }
    }
    return set;
  }, [selectedSq, legalMoves]);

  const handleResign = async () => {
    if (!gameState || gameState.phase !== 'playing') return;
    const whiteId = gameState.rotationOrder[0];
    const blackId = gameState.rotationOrder[1];
    if (profile.id !== whiteId && profile.id !== blackId) return;
    const oppId = profile.id === whiteId ? blackId : whiteId;

    await mutateRoomState<ChessGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs || gs.phase !== 'playing') return null;
      const oppName = curr.players?.[oppId]?.name ?? 'Opponent';
      const nextScores = { ...gs.matchScores };
      nextScores[oppId] = (nextScores[oppId] ?? 0) + 1;
      const nextPlayers = { ...curr.players };
      if (nextPlayers[oppId]) {
        nextPlayers[oppId] = {
          ...nextPlayers[oppId],
          score: (nextPlayers[oppId].score ?? 0) + 20,
        };
      }
      return {
        ...curr,
        players: nextPlayers,
        gameState: {
          ...gs,
          phase: 'finished',
          winnerId: oppId,
          endReason: 'resign',
          matchScores: nextScores,
          lastAction: `${profile.name} resigned — ${oppName} wins!`,
        },
      };
    });
  };

  const handleNextMatch = async (rotate: boolean) => {
    if (!isHost || !gameState) return;
    sound.playPaperRustle();
    setSelectedSq(null);
    await mutateRoomState<ChessGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs) return null;
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      const nextRotation = rotate
        ? rotateQueueForNextMatch(gs.rotationOrder, gs.winnerId)
        : [gs.rotationOrder[1], gs.rotationOrder[0], ...gs.rotationOrder.slice(2)];
      return {
        ...curr,
        gameState: createInitialChessState(ordered, gs.settings, nextRotation, gs.matchScores),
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

  const whiteId = gameState.rotationOrder[0];
  const blackId = gameState.rotationOrder[1];
  const whitePlayer = playerMap[whiteId];
  const blackPlayer = playerMap[blackId];
  const myColor =
    profile.id === whiteId ? 'w' : profile.id === blackId ? 'b' : null;
  const isMyTurn = gameState.phase === 'playing' && myColor === gameState.turn;
  const flipped = myColor === 'b';

  const whiteClockMs =
    gameState.phase === 'playing' && gameState.turn === 'w'
      ? Math.max(0, gameState.clocksMs.w - Math.max(0, nowTick - gameState.turnStartedAt))
      : gameState.clocksMs.w;
  const blackClockMs =
    gameState.phase === 'playing' && gameState.turn === 'b'
      ? Math.max(0, gameState.clocksMs.b - Math.max(0, nowTick - gameState.turnStartedAt))
      : gameState.clocksMs.b;

  const indices = Array.from({ length: gameState.boardSize }, (_, i) => i);
  const rowIndices = flipped ? [...indices].reverse() : indices;
  const colIndices = flipped ? [...indices].reverse() : indices;

  const topPlayer = flipped ? whitePlayer : blackPlayer;
  const bottomPlayer = flipped ? blackPlayer : whitePlayer;
  const topColor = flipped ? 'w' : 'b';
  const bottomColor = flipped ? 'b' : 'w';
  const topClock = flipped ? whiteClockMs : blackClockMs;
  const bottomClock = flipped ? blackClockMs : whiteClockMs;

  const handleSquareTap = (r: number, c: number) => {
    if (!isMyTurn) return;
    const clickedPiece = board[r][c];

    if (selectedSq && legalDestinations.has(`${r},${c}`)) {
      void submitMove(selectedSq, { r, c });
      return;
    }

    if (clickedPiece && clickedPiece.color === myColor) {
      sound.playPop();
      if (selectedSq && selectedSq.r === r && selectedSq.c === c) {
        setSelectedSq(null);
      } else {
        setSelectedSq({ r, c });
      }
      return;
    }

    setSelectedSq(null);
  };

  const renderPlayerBar = (
    pl: Player | undefined,
    color: 'w' | 'b',
    clockMs: number
  ) => {
    const av = getAvatarMeta(pl?.avatar || 'chaya');
    const active = gameState.phase === 'playing' && gameState.turn === color;
    const capPieces = gameState.captured?.[color] ?? [];
    return (
      <div
        className={`flex items-center justify-between gap-2 rounded-xl border-2 px-2.5 py-1 transition sm:rounded-2xl sm:px-3 sm:py-2 ${
          active
            ? 'border-[#2E6F40] bg-[#E8F3EB] shadow-sm'
            : 'border-[#E2DCD0] bg-white'
        }`}
      >
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <div
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-sm sm:h-9 sm:w-9 sm:rounded-xl sm:text-base ${av.bgClass}`}
          >
            {av.emoji}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-xs font-extrabold text-[#1E3A5F]">
                {pl?.name ?? (color === 'w' ? 'White' : 'Black')}
              </span>
              <span
                className={`rounded px-1 py-0.5 text-[9px] font-bold sm:px-1.5 sm:text-[10px] ${
                  color === 'w'
                    ? 'border border-[#CBD5E1] bg-[#FFFDF8] text-[#1E3A5F]'
                    : 'bg-[#1E2433] text-white'
                }`}
              >
                {color === 'w' ? 'വെള്ള' : 'കറുപ്പ്'}
              </span>
              {capPieces.length > 0 ? (
                <span className="truncate text-[11px] text-[#64748B]">
                  {capPieces
                    .map((t) => (color === 'w' ? BLACK_GLYPHS[t] : WHITE_GLYPHS[t]))
                    .join('')}
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <div
          className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 font-mono text-xs font-extrabold sm:rounded-xl sm:px-2.5 sm:py-1.5 sm:text-sm ${
            active
              ? clockMs < 20_000
                ? 'bg-[#C84B31] text-white animate-pulse'
                : 'bg-[#1E3A5F] text-white'
              : 'bg-[#F1ECE1] text-[#475569]'
          }`}
        >
          <Clock className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
          {formatClock(clockMs)}
        </div>
      </div>
    );
  };

  const lightSqClass =
    themeId === 'leaf'
      ? 'bg-[#ECFDF5]'
      : themeId === 'neon'
        ? 'bg-[#334155]'
        : 'bg-[#F5ECD7]';
  const darkSqClass =
    themeId === 'leaf'
      ? 'bg-[#2E6F40]'
      : themeId === 'neon'
        ? 'bg-[#0F172A]'
        : 'bg-[#9E6F4B]';

  return (
    <div className="space-y-2 sm:space-y-3">
      {/* Status Header */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] px-2.5 py-1.5 shadow-[0_3px_0_rgba(30,36,51,0.08)] sm:px-4 sm:py-2">
        <div className="flex min-w-0 items-center gap-1.5">
          {isHost && (
            <button
              type="button"
              onClick={handleBackToLobby}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] px-2 py-1 text-xs font-bold text-[#1E2433]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Lobby
            </button>
          )}
          <div className="min-w-0">
            <p className="truncate font-display text-xs font-bold text-[#1E2433] sm:text-base">
              മിനി ചെസ്സ് ({gameState.boardSize}×{gameState.boardSize})
            </p>
            <p className="truncate text-[11px] font-semibold text-[#2E6F40]">
              {gameState.inCheck ? 'ചെക്ക്! ⚠️ ' : ''}
              {gameState.lastAction}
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
          {!myColor && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF5E2] px-2 py-0.5 text-[10px] font-bold text-[#9B6B0D]">
              <Eye className="h-3 w-3" /> കാഴ്ച
            </span>
          )}
          {myColor && gameState.phase === 'playing' && (
            <button
              type="button"
              onClick={handleResign}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#E2DCD0] bg-white px-2 py-1 text-[11px] font-bold text-[#C84B31] hover:bg-[#FCEAEA]"
            >
              <Flag className="h-3 w-3" /> പിന്മാറാം
            </button>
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

      {/* Main Content */}
      <div className="grid min-w-0 gap-4 lg:grid-cols-[1.55fr_0.95fr]">
        <div className="flex min-w-0 flex-col gap-2">
          {renderPlayerBar(topPlayer, topColor, topClock)}

          {/* Chessboard */}
          <div className="flex flex-col items-center">
            <div
              data-testid="mini-chess-board"
              data-board-theme={themeId}
              className={`grid w-full max-w-[292px] overflow-hidden rounded-2xl border-4 shadow-lg sm:max-w-[430px] ${
                themeId === 'neon'
                  ? 'border-[#22D3EE]'
                  : themeId === 'leaf'
                    ? 'border-[#166534]'
                    : 'border-[#6B4423]'
              }`}
              style={{
                gridTemplateColumns: `repeat(${gameState.boardSize}, minmax(0, 1fr))`,
              }}
            >
              {rowIndices.map((r) =>
                colIndices.map((c) => {
                  const isLight = (r + c) % 2 === 0;
                  const pc = board[r][c];
                  const isSelected = selectedSq?.r === r && selectedSq?.c === c;
                  const isLegalDest = legalDestinations.has(`${r},${c}`);
                  const isLast =
                    (gameState.lastMove?.from.r === r &&
                      gameState.lastMove?.from.c === c) ||
                    (gameState.lastMove?.to.r === r &&
                      gameState.lastMove?.to.c === c);
                  const isCheckedKing =
                    pc && pc.type === 'k' && pc.color === gameState.inCheck;

                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      data-chess-square={`${r}-${c}`}
                      data-legal-dest={isLegalDest ? 'true' : 'false'}
                      onClick={() => handleSquareTap(r, c)}
                      className={`relative flex aspect-square items-center justify-center transition touch-manipulation ${
                        isCheckedKing
                          ? 'bg-[#E11D48]/70'
                          : isSelected
                            ? 'bg-[#D99B26]/65'
                            : isLast
                              ? isLight
                                ? 'bg-[#F3E5AB]'
                                : 'bg-[#B98B52]'
                              : isLight
                                ? lightSqClass
                                : darkSqClass
                      }`}
                    >
                      {pc && <PieceBadge piece={pc} size={gameState.boardSize} />}

                      {isLegalDest && (
                        <span
                          className={`pointer-events-none absolute rounded-full ${
                            pc
                              ? 'inset-1 border-4 border-[#2E6F40]/80'
                              : 'h-3.5 w-3.5 bg-[#2E6F40]/75'
                          }`}
                        />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {renderPlayerBar(bottomPlayer, bottomColor, bottomClock)}

          {/* Post-match Controls */}
          {gameState.phase === 'finished' && (
            <div className="paper-card space-y-3 border-2 border-[#2E6F40]/40 bg-[#F4FAF5] p-4 text-center">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F3EB] px-3 py-1 text-xs font-extrabold text-[#2E6F40]">
                <Crown className="h-4 w-4" />
                {gameState.endReason?.toUpperCase() ?? 'GAME OVER'}
              </div>
              <h3 className="font-display text-lg font-extrabold text-[#1E3A5F]">
                {gameState.lastAction}
              </h3>

              {isHost ? (
                <div className="flex flex-wrap justify-center gap-2">
                  {gameState.rotationOrder.length > 2 && (
                    <button
                      type="button"
                      onClick={() => void handleNextMatch(true)}
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[#2E6F40] px-4 py-2.5 text-xs font-extrabold text-white shadow"
                    >
                      <Users className="h-4 w-4" /> Rotate Challenger
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="instant-rematch-btn"
                    onClick={() => void handleNextMatch(false)}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[#1E3A5F] px-4 py-2.5 text-xs font-extrabold text-white shadow"
                  >
                    <RotateCcw className="h-4 w-4" /> വീണ്ടും കളിക്കാം 🔁 (Rematch)
                  </button>
                  <button
                    type="button"
                    onClick={handleBackToLobby}
                    className="min-h-[48px] rounded-2xl border border-[#CBD5E1] bg-white px-4 py-2.5 text-xs font-bold text-[#475569]"
                  >
                    Back to Lobby
                  </button>
                </div>
              ) : (
                <p className="text-xs font-semibold text-[#64748B]">
                  Waiting for Host to start the next match...
                </p>
              )}
            </div>
          )}
          <ReactionBar />
        </div>

        <aside className={`${showDrawer ? 'flex' : 'hidden'} min-w-0 flex-col gap-3 lg:flex`}>
          <ScoreboardDrawer />
          <MiniChat compact />
        </aside>
      </div>
    </div>
  );
}
