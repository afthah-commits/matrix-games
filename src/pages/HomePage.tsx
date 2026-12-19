import { Dices, Heart, KeyRound, Megaphone, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ComingSoonModal } from '../components/hub/ComingSoonModal';
import { GameCard } from '../components/hub/GameCard';
import { GameRulesModal } from '../components/hub/GameRulesModal';
import { JoinCreateModal } from '../components/hub/JoinCreateModal';
import { PlayWithAiModal } from '../components/hub/PlayWithAiModal';
import { PublicRoomsModal } from '../components/hub/PublicRoomsModal';
import { GAMES_REGISTRY, getGameById } from '../config/gamesRegistry';
import { useRoom } from '../context/RoomContext';
import { useSettings } from '../context/SettingsContext';
import { useSound } from '../context/SoundContext';
import {
  getFavorites,
  subscribeAnnouncement,
  toggleFavoriteGame,
} from '../services/communityService';
import type { GameDefinition } from '../types/hub';
import { getUiText } from '../utils/i18n';

export function HomePage() {
  const { sound } = useSound();
  const { settings } = useSettings();
  const { profile, joinRoom, quickMatch1v1 } = useRoom();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [favorites, setFavorites] = useState<string[]>(() => getFavorites());
  const [announcement, setAnnouncement] = useState<string>('');
  const [previewGame, setPreviewGame] = useState<GameDefinition | null>(null);
  const [rulesGame, setRulesGame] = useState<GameDefinition | null>(null);
  const [aiModalGame, setAiModalGame] = useState<GameDefinition | null>(null);
  const [showPublicRoomsModal, setShowPublicRoomsModal] = useState(false);
  const [entryModal, setEntryModal] = useState<{
    open: boolean;
    mode: 'create' | 'join';
    gameId: string;
    roomCode?: string;
  }>({
    open: false,
    mode: 'create',
    gameId: 'kallanum-policeum',
  });

  const ui = getUiText(settings.language);
  const isMl = settings.language === 'ml';

  useEffect(() => {
    const handler = () => setShowPublicRoomsModal(true);
    window.addEventListener('matrix:open-public-rooms', handler);
    const unsubAnn = subscribeAnnouncement((ann) => setAnnouncement(ann?.text || ''));
    return () => {
      window.removeEventListener('matrix:open-public-rooms', handler);
      unsubAnn();
    };
  }, []);

  const handleToggleFavorite = (gameId: string) => {
    sound.playPop();
    setFavorites(toggleFavoriteGame(gameId));
  };

  const handleSurpriseMe = () => {
    sound.playCowrieToss();
    const live = GAMES_REGISTRY.filter((g) => g.status === 'live');
    if (live.length === 0) return;
    const pick = live[Math.floor(Math.random() * live.length)];
    setAiModalGame(pick);
  };

  const handleJoinPublicRoom = async (roomCode: string) => {
    sound.playPop();
    if (profile.name.trim()) {
      const ok = await joinRoom(roomCode);
      if (ok) {
        navigate(`/room/${roomCode}`);
        return;
      }
    }
    setEntryModal({
      open: true,
      mode: 'join',
      gameId: 'kallanum-policeum',
      roomCode,
    });
  };

  const handleQuick1v1 = async () => {
    sound.playPop();
    const res = await quickMatch1v1('any', profile);
    if (res.code) {
      navigate(`/room/${res.code}`);
    }
  };

  const featuredGame = useMemo(
    () => GAMES_REGISTRY.find((g) => g.featured) ?? GAMES_REGISTRY[0],
    []
  );

  const filteredGames = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GAMES_REGISTRY.filter((game) => {
      if (onlyFavorites && !favorites.includes(game.id)) return false;
      if (!q) return true;
      return (
        game.title.toLowerCase().includes(q) ||
        game.malayalamTitle.toLowerCase().includes(q) ||
        game.category.toLowerCase().includes(q) ||
        game.manglishTagline.toLowerCase().includes(q)
      );
    });
  }, [favorites, onlyFavorites, query]);

  const handleSelectGame = (game: GameDefinition) => {
    sound.playPop();
    if (game.status === 'live') {
      setEntryModal({ open: true, mode: 'create', gameId: game.id });
    } else {
      setPreviewGame(game);
    }
  };

  return (
    <main className="mx-auto max-w-7xl space-y-2 px-2 py-2 sm:space-y-3 sm:px-6 sm:py-4">
      {/* Live Admin Announcement Strip (only rendered when active) */}
      {announcement ? (
        <div
          data-testid="live-announcement-banner"
          className="flex items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#FFF4CE] px-3 py-1 text-xs font-bold text-[#1E2433] shadow-[0_2px_0_#1E2433]"
        >
          <Megaphone className="h-3.5 w-3.5 shrink-0 text-[#D95D39]" />
          <span className="truncate">{announcement}</span>
        </div>
      ) : null}

      {/* Search + Join Room + Clear Labeled Action Controls */}
      <section className="space-y-1.5 rounded-2xl border-2 border-[#1E2433]/15 bg-[#FFFDF8] p-2 shadow-xs sm:flex sm:items-center sm:gap-2 sm:space-y-0">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#1E2433]/45" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isMl ? 'കളി തിരയൂ...' : 'Search games...'}
              className="min-h-[38px] w-full rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] py-1.5 pl-8 pr-2 text-xs font-semibold text-[#1E2433] outline-none focus:border-[#2E6F40] focus:bg-white sm:text-sm"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              sound.playPop();
              setEntryModal({
                open: true,
                mode: 'join',
                gameId: featuredGame.id,
              });
            }}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-xl border-2 border-[#1E2433] bg-[#1D4E89] px-3 py-1.5 font-display text-xs font-bold text-white hover:bg-[#173e6e]"
          >
            <KeyRound className="h-3.5 w-3.5 shrink-0" />
            <span>{ui.joinRoom}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
          <button
            type="button"
            data-testid="surprise-me-btn"
            onClick={handleSurpriseMe}
            className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-[#1E2433] bg-[#E8F3EB] px-2.5 py-1 font-display text-xs font-bold text-[#2E6F40] hover:bg-[#d8ebdd] sm:flex-initial"
          >
            <Dices className="hidden h-3.5 w-3.5 shrink-0 sm:inline" />
            <span>🎲 ഏതെങ്കിലും ഗെയിം</span>
          </button>

          <button
            type="button"
            data-testid="favorites-filter-btn"
            onClick={() => {
              sound.playPop();
              setOnlyFavorites((v) => !v);
            }}
            aria-label="Toggle Favorites Filter"
            className={`inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-xl border-2 px-2.5 py-1 text-xs font-bold transition sm:flex-initial ${
              onlyFavorites
                ? 'border-[#1E2433] bg-[#FCECE7] text-[#D95D39]'
                : 'border-[#1E2433]/15 bg-[#FAF7F0] text-[#1E2433]/80'
            }`}
          >
            <Heart className={`hidden h-3.5 w-3.5 sm:inline ${onlyFavorites ? 'fill-current' : ''}`} />
            <span>❤️ ഇഷ്ടപ്പെട്ടവ</span>
            {favorites.length > 0 ? (
              <span className="rounded-full bg-[#FFFDF8] px-1.5 text-[10px] font-extrabold text-[#1E2433]/75">
                {favorites.length}
              </span>
            ) : null}
          </button>
        </div>
      </section>

      {/* Spacious 2-Column Mobile Game Grid */}
      {filteredGames.length === 0 ? (
        <div className="rounded-3xl border-2 border-dashed border-[#1E2433]/20 bg-[#FFFDF8] p-8 text-center">
          <p className="text-3xl">📓</p>
          <p className="font-display mt-2 text-base font-bold text-[#1E2433]">
            {onlyFavorites ? 'No favorite games yet — tap ❤️ on any card!' : 'No matching games!'}
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setOnlyFavorites(false);
            }}
            className="mt-3 rounded-xl border border-[#1E2433]/20 bg-[#FAF7F0] px-4 py-1.5 text-xs font-bold text-[#1E2433]"
          >
            Show All
          </button>
        </div>
      ) : (
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {filteredGames.map((game) => (
            <GameCard
              key={game.id}
              game={game}
              isFavorite={favorites.includes(game.id)}
              onToggleFavorite={handleToggleFavorite}
              onSelect={handleSelectGame}
              onPlayWithAi={(g) => {
                sound.playPop();
                setAiModalGame(g);
              }}
              onOpenRules={(g) => {
                sound.playPop();
                setRulesGame(g);
              }}
            />
          ))}
        </section>
      )}

      {/* Modals */}
      <PublicRoomsModal
        isOpen={showPublicRoomsModal}
        onClose={() => setShowPublicRoomsModal(false)}
        onJoinPublicRoom={handleJoinPublicRoom}
        onQuick1v1Match={handleQuick1v1}
      />

      <ComingSoonModal game={previewGame} onClose={() => setPreviewGame(null)} />

      <GameRulesModal
        game={rulesGame}
        onClose={() => setRulesGame(null)}
      />

      <PlayWithAiModal
        key={aiModalGame?.id ?? 'none'}
        game={aiModalGame}
        onClose={() => setAiModalGame(null)}
        onLaunched={(code) => {
          setAiModalGame(null);
          navigate(`/room/${code}`);
        }}
        onOpenRoom={(gameId) => {
          setAiModalGame(null);
          setEntryModal({ open: true, mode: 'create', gameId });
        }}
      />

      <JoinCreateModal
        key={`${entryModal.open}-${entryModal.mode}-${entryModal.gameId}-${entryModal.roomCode ?? ''}`}
        isOpen={entryModal.open}
        initialMode={entryModal.mode}
        initialGameId={entryModal.gameId}
        initialRoomCode={entryModal.roomCode}
        onClose={() => setEntryModal((prev) => ({ ...prev, open: false }))}
        onEnteredRoom={(code) => {
          setEntryModal((prev) => ({ ...prev, open: false }));
          navigate(`/room/${code}`);
        }}
        onSwitchToAi={(gameId) => {
          const g = getGameById(gameId) ?? featuredGame;
          setAiModalGame(g);
        }}
      />
    </main>
  );
}
