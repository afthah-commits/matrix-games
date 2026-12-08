import confetti from 'canvas-confetti';
import { ArrowLeft, MessageSquare, Shield } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { FinalPodium } from '../kallanum-policeum/components/FinalPodium';
import {
  CARD_COLORS,
  COLOR_META,
  createInitialOruState,
  drawOruAction,
  isCardPlayable,
  pickOruBotAction,
  playOruCard,
} from './engine';
import type { CardColor, CardValue, OruCardGameState } from './types';

function formatCardFace(value: CardValue): string {
  if (value === 'skip') return '⊘';
  if (value === 'reverse') return '⇄';
  if (value === 'draw2') return '+2';
  if (value === 'wild') return '★';
  return value;
}

export function OruCardGame(_props: GameComponentProps) {
  const { room, profile, isHost, mutateRoomState, resetScores } = useRoom();
  const { sound } = useSound();

  const gameState = room?.gameState as OruCardGameState | null | undefined;
  const [wildPromptCardId, setWildPromptCardId] = useState<string | null>(null);
  const [showDrawer, setShowDrawer] = useState(false);

  const handlePlay = useCallback(
    async (cardId: string, wildColor?: CardColor, actor?: Player) => {
      const p = actor ?? room?.players?.[profile.id];
      if (!p) return;

      const res = await mutateRoomState<OruCardGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs) return null;
        const nextGs = playOruCard(gs, p.id, p.name, cardId, wildColor);
        if (!nextGs) return null;

        const nextPlayers: Record<string, Player> = { ...curr.players };
        if (nextGs.phase === 'finished' && nextGs.winnerId && nextPlayers[nextGs.winnerId]) {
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
        sound.playFlipCard();
        navigator.vibrate?.(18);
        if (res.gameState?.phase === 'finished') {
          sound.playFanfare();
          navigator.vibrate?.([40, 25, 60]);
          confetti({ particleCount: 85, spread: 70, origin: { y: 0.6 } });
        }
      }
    },
    [mutateRoomState, profile.id, room?.players, sound]
  );

  const handleDraw = useCallback(
    async (actor?: Player) => {
      const p = actor ?? room?.players?.[profile.id];
      if (!p) return;
      sound.playPaperRustle();
      await mutateRoomState<OruCardGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs) return null;
        const nextGs = drawOruAction(gs, p.id, p.name);
        return nextGs ? { ...curr, gameState: nextGs } : null;
      });
    },
    [mutateRoomState, profile.id, room?.players, sound]
  );

  const handleCallOruCard = useCallback(async () => {
    sound.playCatchSuccess();
    navigator.vibrate?.([25, 20, 25]);
    await mutateRoomState<OruCardGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs || gs.phase !== 'playing') return null;
      return {
        ...curr,
        gameState: {
          ...gs,
          calledOruCard: { ...gs.calledOruCard, [profile.id]: true },
          statusBanner: `🔥 ${profile.name} ഒരു കാർഡ് വിളിച്ചു!`,
        },
      };
    });
  }, [mutateRoomState, profile.id, profile.name, sound]);

  // Bot turn (executed by Host)
  useEffect(() => {
    if (!isHost || !room || !gameState || gameState.phase !== 'playing') return;
    const turnId = gameState.turnOrder[gameState.currentTurnIndex];
    const bot = room.players[turnId];
    if (!bot?.isBot) return;

    const t = setTimeout(async () => {
      const hand = gameState.hands[bot.id] || [];
      if (hand.length === 2 && !gameState.calledOruCard?.[bot.id]) {
        await mutateRoomState<OruCardGameState>((curr) =>
          curr.gameState
            ? {
                ...curr,
                gameState: {
                  ...curr.gameState,
                  calledOruCard: { ...curr.gameState.calledOruCard, [bot.id]: true },
                },
              }
            : null
        );
      }
      const action = pickOruBotAction(gameState, bot.id);
      if (action.type === 'play') {
        handlePlay(action.cardId, action.wildColor, bot);
      } else {
        handleDraw(bot);
      }
    }, 1050 + (gameState.currentTurnIndex % 4) * 170);

    return () => clearTimeout(t);
  }, [gameState, handleDraw, handlePlay, isHost, mutateRoomState, room]);

  const handlePlayAgain = useCallback(async () => {
    if (!gameState) return;
    sound.playPaperRustle();
    await resetScores();
    await mutateRoomState<OruCardGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialOruState(ordered, gameState.settings),
      };
    });
  }, [gameState, mutateRoomState, resetScores, sound]);

  const handleBackToLobby = useCallback(async () => {
    sound.playPop();
    await mutateRoomState<OruCardGameState>((curr) => ({
      ...curr,
      status: 'lobby',
      gameState: null,
    }));
  }, [mutateRoomState, sound]);

  if (!room || !gameState) return null;

  const activeId = gameState.turnOrder[gameState.currentTurnIndex];
  const isMyTurn = gameState.phase === 'playing' && activeId === profile.id;
  const topCard = gameState.discardPile[gameState.discardPile.length - 1];
  const myHand = gameState.hands[profile.id] || [];
  const contestants = gameState.turnOrder.map((id) => room.players[id]).filter(Boolean);

  return (
    <div className="space-y-2 sm:space-y-3.5">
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
              ഒരു കാർഡ്! (Oru Card)
            </p>
            <p className="truncate text-[11px] font-semibold text-[#2E6F40]">
              {gameState.statusBanner}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="hidden items-center gap-1 text-xs font-bold text-[#1D4E89] sm:inline-flex">
            <Shield className="h-3.5 w-3.5" />
            {room.code}
          </span>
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
          <div className="min-w-0 space-y-2 sm:space-y-3.5">
            {/* Opponents Card Count Strip */}
            <div className="grid grid-cols-4 gap-1 sm:flex sm:flex-wrap sm:gap-2">
              {gameState.turnOrder.map((pid) => {
                const p = room.players[pid];
                if (!p) return null;
                const count = (gameState.hands[pid] || []).length;
                const isTurn = pid === activeId;
                return (
                  <div
                    key={pid}
                    className={`flex min-w-0 items-center justify-between gap-1 rounded-xl border-2 px-1.5 py-1 text-[10px] font-bold sm:rounded-2xl sm:px-3 sm:py-1.5 sm:text-xs ${
                      isTurn
                        ? 'border-[#1E2433] bg-[#FDF5E2] shadow-[0_3px_0_#1E2433]'
                        : 'border-[#1E2433]/15 bg-[#FFFDF8]'
                    }`}
                  >
                    <span className="truncate">{p.name}</span>
                    <span className="shrink-0 rounded-full bg-[#1E2433] px-1.5 py-0.5 text-white">
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Center Table: Draw Pile + Active Discard */}
            <div
              data-testid="oru-table"
              className="wooden-desk flex items-center justify-center gap-4 rounded-2xl border-2 border-[#1E2433] p-3 sm:gap-6 sm:rounded-3xl sm:p-5"
            >
              <button
                type="button"
                data-testid="oru-draw-btn"
                disabled={!isMyTurn}
                onClick={() => handleDraw()}
                className="btn-tactile flex h-24 w-18 flex-col items-center justify-center rounded-xl border-2 border-[#1E2433] bg-[#FAF7F0] text-center shadow-md disabled:opacity-65 sm:h-36 sm:w-24 sm:rounded-2xl"
              >
                <span className="text-xl sm:text-2xl">🃏</span>
                <span className="font-display mt-0.5 text-[11px] font-bold text-[#1E2433] sm:text-xs">
                  {gameState.pendingDraw > 0 ? `+${gameState.pendingDraw} എടുക്കൂ` : 'കാർഡ് എടുക്കൂ'}
                </span>
                <span className="text-[10px] font-semibold text-[#1E2433]/55">
                  ({gameState.deck.length})
                </span>
              </button>

              {topCard ? (
                <div
                  className="flex h-24 w-18 flex-col items-center justify-center rounded-xl border-3 shadow-lg sm:h-36 sm:w-24 sm:rounded-2xl"
                  style={{
                    backgroundColor: COLOR_META[gameState.activeColor].bg,
                    borderColor: COLOR_META[gameState.activeColor].border,
                    color: COLOR_META[gameState.activeColor].text,
                  }}
                >
                  <span className="font-display text-2xl font-bold sm:text-3xl">
                    {formatCardFace(topCard.value)}
                  </span>
                  <span className="mt-0.5 text-[10px] font-bold uppercase tracking-wider opacity-90">
                    {COLOR_META[gameState.activeColor].label}
                  </span>
                </div>
              ) : null}
            </div>

            {/* ORU CARD! Callout Button */}
            {myHand.length <= 2 ? (
              <button
                type="button"
                disabled={Boolean(gameState.calledOruCard?.[profile.id])}
                onClick={handleCallOruCard}
                className="btn-tactile flex min-h-[44px] w-full items-center justify-center rounded-2xl border-2 border-[#1E2433] bg-[#E5A93B] font-display text-base font-bold text-[#1E2433] disabled:opacity-55 sm:min-h-[52px] sm:text-lg"
              >
                {gameState.calledOruCard?.[profile.id]
                  ? '✅ ഒരു കാർഡ് വിളിച്ചു!'
                  : '📣 ഒരു കാർഡ്! 🃏 (ORU CARD!)'}
              </button>
            ) : null}

            {/* Wild Color Picker Modal Inline */}
            {wildPromptCardId ? (
              <div className="rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] p-3 text-center sm:p-4">
                <p className="font-display text-xs font-bold text-[#1E2433] sm:text-sm">
                  നിറം തിരഞ്ഞെടുക്കൂ:
                </p>
                <div className="mt-2 grid grid-cols-4 gap-2">
                  {CARD_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        const cid = wildPromptCardId;
                        setWildPromptCardId(null);
                        handlePlay(cid, c);
                      }}
                      className="min-h-[42px] rounded-xl border-2 border-[#1E2433] font-display text-xs font-bold text-white sm:min-h-[48px]"
                      style={{
                        backgroundColor: COLOR_META[c].bg,
                        color: COLOR_META[c].text,
                      }}
                    >
                      {COLOR_META[c].label.split(' ')[1]}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Player's Fan Hand */}
            <div
              data-testid="oru-hand"
              className="rounded-2xl border-2 border-[#1E2433]/15 bg-[#FFFDF8] p-2.5 sm:rounded-3xl sm:p-3.5"
            >
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-[#1E2433]/65">
                <span>നിങ്ങളുടെ കാർഡുകൾ ({myHand.length})</span>
                <span>{isMyTurn ? '🟢 നിങ്ങളുടെ ഊഴം' : '⏳ കാത്തിരിക്കൂ'}</span>
              </div>
              <div className="flex gap-1.5 overflow-x-auto py-1 sm:flex-wrap sm:gap-2">
                {myHand.map((card) => {
                  const playable =
                    isMyTurn &&
                    topCard &&
                    isCardPlayable(
                      card,
                      topCard,
                      gameState.activeColor,
                      gameState.pendingDraw,
                      gameState.settings.stackDrawTwo
                    );
                  const meta = COLOR_META[card.color];
                  return (
                    <button
                      key={card.id}
                      type="button"
                      data-playable={playable ? 'true' : 'false'}
                      disabled={!playable}
                      onClick={() => {
                        if (card.color === 'wild') {
                          setWildPromptCardId(card.id);
                        } else {
                          handlePlay(card.id);
                        }
                      }}
                      className={`flex h-20 w-14 shrink-0 flex-col items-center justify-center rounded-xl border-2 transition sm:h-24 sm:w-16 sm:rounded-2xl ${
                        playable
                          ? 'ring-2 ring-[#E5A93B] -translate-y-0.5 cursor-pointer shadow-md'
                          : 'opacity-55 cursor-not-allowed'
                      }`}
                      style={{
                        backgroundColor: meta.bg,
                        borderColor: meta.border,
                        color: meta.text,
                      }}
                    >
                      <span className="font-display text-xl font-bold sm:text-2xl">
                        {formatCardFace(card.value)}
                      </span>
                      <span className="text-[8px] font-bold uppercase sm:text-[9px]">
                        {card.value === 'draw2' ? 'Draw 2' : card.value}
                      </span>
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
