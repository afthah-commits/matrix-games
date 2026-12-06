import confetti from 'canvas-confetti';
import { ArrowLeft, Shield } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { getBotThinkDelayMs } from '../../utils/botPacing';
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
        if (res.gameState?.phase === 'finished') {
          sound.playFanfare();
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
    await mutateRoomState<OruCardGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs || gs.phase !== 'playing') return null;
      return {
        ...curr,
        gameState: {
          ...gs,
          calledOruCard: { ...gs.calledOruCard, [profile.id]: true },
          statusBanner: `🔥 ${profile.name} shouted ORU CARD!`,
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
    }, getBotThinkDelayMs(gameState.currentTurnIndex));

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
              Oru Card!
            </p>
            <p className="text-[11px] font-semibold text-[#1E2433]/60">
              {gameState.statusBanner}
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
            {/* Opponents Card Count Strip */}
            <div className="flex flex-wrap gap-2">
              {gameState.turnOrder.map((pid) => {
                const p = room.players[pid];
                if (!p) return null;
                const count = (gameState.hands[pid] || []).length;
                const isTurn = pid === activeId;
                return (
                  <div
                    key={pid}
                    className={`flex items-center gap-2 rounded-2xl border-2 px-3 py-1.5 text-xs font-bold ${
                      isTurn
                        ? 'border-[#1E2433] bg-[#FDF5E2] shadow-[0_3px_0_#1E2433]'
                        : 'border-[#1E2433]/15 bg-[#FFFDF8]'
                    }`}
                  >
                    <span>{p.name}</span>
                    <span className="rounded-full bg-[#1E2433] px-2 py-0.5 text-white">
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Center Table: Draw Pile + Active Discard */}
            <div className="wooden-desk flex flex-wrap items-center justify-center gap-6 rounded-3xl border-2 border-[#1E2433] p-6">
              <button
                type="button"
                disabled={!isMyTurn}
                onClick={() => handleDraw()}
                className="btn-tactile flex h-36 w-24 flex-col items-center justify-center rounded-2xl border-2 border-[#1E2433] bg-[#FAF7F0] text-center shadow-md disabled:opacity-65"
              >
                <span className="text-2xl">🃏</span>
                <span className="font-display mt-1 text-xs font-bold text-[#1E2433]">
                  {gameState.pendingDraw > 0 ? `Draw +${gameState.pendingDraw}` : 'Draw Card'}
                </span>
                <span className="text-[10px] font-semibold text-[#1E2433]/55">
                  ({gameState.deck.length})
                </span>
              </button>

              {topCard ? (
                <div
                  className="flex h-36 w-24 flex-col items-center justify-center rounded-2xl border-3 shadow-lg"
                  style={{
                    backgroundColor: COLOR_META[gameState.activeColor].bg,
                    borderColor: COLOR_META[gameState.activeColor].border,
                    color: COLOR_META[gameState.activeColor].text,
                  }}
                >
                  <span className="font-display text-3xl font-bold">
                    {formatCardFace(topCard.value)}
                  </span>
                  <span className="mt-1 text-[10px] font-bold uppercase tracking-wider opacity-90">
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
                className="btn-tactile flex min-h-[52px] w-full items-center justify-center rounded-2xl border-2 border-[#1E2433] bg-[#E5A93B] font-display text-lg font-bold text-[#1E2433] disabled:opacity-55"
              >
                {gameState.calledOruCard?.[profile.id]
                  ? '✅ ORU CARD! Called'
                  : '📣 SHOUT ORU CARD! (ഒരു കാർഡ്!)'}
              </button>
            ) : null}

            {/* Wild Color Picker Modal Inline */}
            {wildPromptCardId ? (
              <div className="rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] p-4 text-center">
                <p className="font-display text-sm font-bold text-[#1E2433]">
                  Pick Active Ink Color:
                </p>
                <div className="mt-2.5 grid grid-cols-4 gap-2">
                  {CARD_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        const cid = wildPromptCardId;
                        setWildPromptCardId(null);
                        handlePlay(cid, c);
                      }}
                      className="min-h-[48px] rounded-xl border-2 border-[#1E2433] font-display text-xs font-bold text-white"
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
            <div className="rounded-3xl border-2 border-[#1E2433]/15 bg-[#FFFDF8] p-3.5">
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[#1E2433]/60">
                Your Hand ({myHand.length} cards)
              </p>
              <div className="flex flex-wrap gap-2">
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
                      disabled={!playable}
                      onClick={() => {
                        if (card.color === 'wild') {
                          setWildPromptCardId(card.id);
                        } else {
                          handlePlay(card.id);
                        }
                      }}
                      className={`flex h-24 w-16 flex-col items-center justify-center rounded-2xl border-2 transition ${
                        playable
                          ? 'ring-3 ring-[#E5A93B] -translate-y-1 cursor-pointer shadow-md'
                          : 'opacity-55 cursor-not-allowed'
                      }`}
                      style={{
                        backgroundColor: meta.bg,
                        borderColor: meta.border,
                        color: meta.text,
                      }}
                    >
                      <span className="font-display text-2xl font-bold">
                        {formatCardFace(card.value)}
                      </span>
                      <span className="text-[9px] font-bold uppercase">
                        {card.value === 'draw2' ? 'Draw 2' : card.value}
                      </span>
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
