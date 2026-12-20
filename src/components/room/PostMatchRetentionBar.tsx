import { Check, Home, RotateCcw, Share2, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { GAMES_REGISTRY, getGameById } from '../../config/gamesRegistry';
import { createQuickMatchGameState } from '../../config/quickMatchRegistry';
import { useRoom } from '../../context/RoomContext';
import { useSettings } from '../../context/SettingsContext';
import { useSound } from '../../context/SoundContext';
import type { Player } from '../../types/room';
import { buildInviteUrl, isLocalRoomCode } from '../../utils/roomCode';

const POPULAR_NEXT_GAME_IDS = [
  'bingo',
  'sos-notebook',
  'kallanum-policeum',
  'pambum-koniyum',
  'hand-cricket',
  'oru-card',
  'kattakali',
  'connect-four',
] as const;

interface PostMatchRetentionBarProps {
  onPlayAgain?: () => void;
  onBackToLobby?: () => void;
  includePlayAgain?: boolean;
}

export function PostMatchRetentionBar({
  onPlayAgain,
  onBackToLobby,
  includePlayAgain = true,
}: PostMatchRetentionBarProps) {
  const { room, playersList, isHost, mutateRoomState } = useRoom();
  const { settings } = useSettings();
  const { sound } = useSound();
  const [copiedChallenge, setCopiedChallenge] = useState(false);
  const [launchingNext, setLaunchingNext] = useState(false);

  if (!room) return null;

  const playerCount = Math.max(2, playersList.length);
  const currentGame = getGameById(room.gameId) ?? GAMES_REGISTRY[0];

  const popularCandidates = POPULAR_NEXT_GAME_IDS.map((id) => getGameById(id)).filter(
    (g): g is NonNullable<typeof g> =>
      Boolean(
        g &&
          g.status === 'live' &&
          g.id !== room.gameId &&
          playerCount >= g.minPlayers &&
          playerCount <= g.maxPlayers
      )
  );

  const fallbackCandidate = GAMES_REGISTRY.find(
    (g) =>
      g.status === 'live' &&
      g.id !== room.gameId &&
      playerCount >= g.minPlayers &&
      playerCount <= g.maxPlayers
  );

  const currentPopularIdx = POPULAR_NEXT_GAME_IDS.indexOf(
    room.gameId as (typeof POPULAR_NEXT_GAME_IDS)[number]
  );
  const rotatedPopular =
    currentPopularIdx >= 0
      ? POPULAR_NEXT_GAME_IDS.slice(currentPopularIdx + 1)
          .concat(POPULAR_NEXT_GAME_IDS.slice(0, currentPopularIdx))
          .map((id) => getGameById(id))
          .find(
            (g): g is NonNullable<typeof g> =>
              Boolean(
                g &&
                  g.status === 'live' &&
                  playerCount >= g.minPlayers &&
                  playerCount <= g.maxPlayers
              )
          )
      : undefined;

  const nextGame = rotatedPopular ?? popularCandidates[0] ?? fallbackCandidate ?? null;

  const handleNextGame = async (targetGameId: string) => {
    if (!isHost || launchingNext) return;
    setLaunchingNext(true);
    sound.playPop();
    try {
      await mutateRoomState((curr) => {
        const resetPlayers: Record<string, Player> = {};
        Object.entries(curr.players || {}).forEach(([id, p]) => {
          resetPlayers[id] = { ...p, score: 0, roundScores: [] };
        });
        const ordered = Object.values(resetPlayers).sort((a, b) => a.joinedAt - b.joinedAt);
        const nextState = createQuickMatchGameState(targetGameId, ordered, {
          turnTimer: settings.defaultTurnTimer,
          difficulty: settings.botDifficulty,
        });
        return {
          ...curr,
          gameId: targetGameId,
          players: resetPlayers,
          status: nextState ? 'playing' : 'lobby',
          gameState: nextState,
        };
      });
    } finally {
      setLaunchingNext(false);
    }
  };

  const handleChallengeFriend = async () => {
    sound.playPop();
    const isLocal = isLocalRoomCode(room.code);
    const shareUrl = isLocal
      ? window.location.origin
      : buildInviteUrl(room.code);
    const text = isLocal
      ? `Just played ${currentGame.title} on Matrix Games! Jump in and challenge me:`
      : `Challenge me in ${currentGame.title} on Matrix Games! Room #${room.code}`;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `Matrix Games — ${currentGame.title}`,
          text,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }

    await navigator.clipboard?.writeText(`${text} ${shareUrl}`).catch(() => {});
    setCopiedChallenge(true);
    setTimeout(() => setCopiedChallenge(false), 2500);
    window.open(
      `https://wa.me/?text=${encodeURIComponent(`${text} ${shareUrl}`)}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  return (
    <div data-testid="post-match-retention-bar" className="mt-5 space-y-3">
      <div className="flex flex-wrap items-center justify-center gap-2.5">
        {isHost && includePlayAgain && onPlayAgain ? (
          <button
            type="button"
            data-testid="instant-rematch-btn"
            onClick={() => {
              sound.playPop();
              onPlayAgain();
            }}
            className="btn-tactile inline-flex min-h-[46px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] px-5 py-2.5 font-display text-sm font-bold text-white transition hover:bg-[#255b34]"
          >
            <RotateCcw className="h-4 w-4" />
            Play Again
          </button>
        ) : null}

        {isHost && nextGame ? (
          <button
            type="button"
            data-testid="next-game-btn"
            disabled={launchingNext}
            onClick={() => void handleNextGame(nextGame.id)}
            className="btn-tactile inline-flex min-h-[46px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#1D4E89] px-5 py-2.5 font-display text-sm font-bold text-white transition hover:bg-[#163d6c] disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4" />
            <span>
              Next Game: {nextGame.icon} {nextGame.title}
            </span>
          </button>
        ) : null}

        <button
          type="button"
          data-testid="challenge-friend-btn"
          onClick={() => void handleChallengeFriend()}
          className="btn-tactile inline-flex min-h-[46px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] px-4 py-2.5 font-display text-sm font-bold text-[#1E2433] transition hover:bg-[#FAF7F0]"
        >
          {copiedChallenge ? (
            <>
              <Check className="h-4 w-4 text-[#2E6F40]" />
              <span>Challenge Copied!</span>
            </>
          ) : (
            <>
              <Share2 className="h-4 w-4 text-[#D95D39]" />
              <span>Challenge a Friend</span>
            </>
          )}
        </button>

        {isHost && onBackToLobby ? (
          <button
            type="button"
            onClick={onBackToLobby}
            className="inline-flex min-h-[46px] items-center gap-1.5 rounded-2xl border border-[#1E2433]/20 bg-[#FAF7F0] px-4 py-2.5 font-display text-xs font-bold text-[#1E2433]/75 transition hover:bg-[#EFE8DA]"
          >
            <Home className="h-3.5 w-3.5" />
            Lobby
          </button>
        ) : null}
      </div>

      {!isHost ? (
        <p className="text-center text-xs font-semibold text-[#1D4E89]">
          Host can tap Play Again or Next Game anytime.
        </p>
      ) : null}
    </div>
  );
}
