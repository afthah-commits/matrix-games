import { Dices, Globe, KeyRound, Megaphone, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ComingSoonModal } from '../components/hub/ComingSoonModal';
import { GameCard } from '../components/hub/GameCard';
import { GameRulesModal } from '../components/hub/GameRulesModal';
import { JoinCreateModal } from '../components/hub/JoinCreateModal';
import { PlayWithAiModal } from '../components/hub/PlayWithAiModal';
import { PublicRoomsModal } from '../components/hub/PublicRoomsModal';
import { GAME_CATEGORIES, GAMES_REGISTRY, getGameById } from '../config/gamesRegistry';
import { useRoom } from '../context/RoomContext';
import { useSettings } from '../context/SettingsContext';
import { useSound } from '../context/SoundContext';
import {
  getFavorites,
  getRecentlyPlayed,
  subscribeAnnouncement,
  toggleFavoriteGame,
} from '../services/communityService';
import type { GameCategory, GameDefinition } from '../types/hub';
import { CATEGORY_LABELS, getUiText } from '../utils/i18n';

type QuickSmartFilter = 'all' | 'favorites' | '1v1' | 'party' | 'quick';

export function HomePage() {
  const { sound } = useSound();
  const { settings } = useSettings();
  const { profile, joinRoom, quickMatch1v1 } = useRoom();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<GameCategory>('All');
  const [quickFilter, setQuickFilter] = useState<QuickSmartFilter>('all');
  const [favorites, setFavorites] = useState<string[]>(() => getFavorites());
  const [recentGames] = useState<string[]>(() => getRecentlyPlayed());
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
    navigate(`/room/${res.code}`);
  };

  const featuredGame = useMemo(
    () => GAMES_REGISTRY.find((g) => g.featured) ?? GAMES_REGISTRY[0],
    []
  );

  const filteredGames = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GAMES_REGISTRY.filter((game) => {
      if (quickFilter === 'favorites' && !favorites.includes(game.id)) return false;
      if (quickFilter === '1v1' && !(game.minPlayers === 2 && game.maxPlayers === 2)) return false;
      if (quickFilter === 'party' && game.maxPlayers < 4) return false;
      if (
        quickFilter === 'quick' &&
        !game.tags.includes('Quick Reflex') &&
        !game.estimatedMinutes.includes('1–2') &&
        !game.estimatedMinutes.includes('2 min')
      ) {
        return false;
      }

      const matchesCategory =
        selectedCategory === 'All' ||
        game.category === selectedCategory ||
        game.tags.includes(selectedCategory);

      if (!matchesCategory) return false;
      if (!q) return true;

      return (
        game.title.toLowerCase().includes(q) ||
        game.malayalamTitle.toLowerCase().includes(q) ||
        game.malayalamDescription.toLowerCase().includes(q) ||
        game.category.toLowerCase().includes(q) ||
        game.manglishTagline.toLowerCase().includes(q) ||
        game.description.toLowerCase().includes(q)
      );
    });
  }, [favorites, query, quickFilter, selectedCategory]);

  const handleSelectGame = (game: GameDefinition) => {
    sound.playPop();
    if (game.status === 'live') {
      setEntryModal({ open: true, mode: 'create', gameId: game.id });
    } else {
      setPreviewGame(game);
    }
  };

  return (
    <main className="mx-auto max-w-7xl space-y-2 px-2 py-2 sm:space-y-4 sm:px-6 sm:py-5">
      {/* Live Admin Announcement Strip (only rendered when active) */}
      {announcement ? (
        <div
          data-testid="live-announcement-banner"
          className="flex items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#FFF4CE] px-3 py-1.5 text-xs font-bold text-[#1E2433] shadow-[0_2px_0_#1E2433]"
        >
          <Megaphone className="h-3.5 w-3.5 shrink-0 text-[#D95D39]" />
          <span className="truncate">{announcement}</span>
        </div>
      ) : null}

      {/* Compact Search + Quick Join + Surprise Me Bar */}
      <section className="flex flex-col gap-1.5 rounded-2xl border-2 border-[#1E2433]/15 bg-[#FFFDF8] p-2 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:p-3">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#1E2433]/45" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={ui.searchPlaceholder}
            className="min-h-[40px] w-full rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] py-2 pl-9 pr-3 text-sm font-medium text-[#1E2433] outline-none transition focus:border-[#2E6F40] focus:bg-white"
          />
        </div>

        <div className="grid grid-cols-3 gap-1.5 sm:flex sm:items-center sm:gap-2">
          <button
            type="button"
            data-testid="surprise-me-btn"
            onClick={handleSurpriseMe}
            className="btn-tactile inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl border-2 border-[#1E2433] bg-[#E8F3EB] px-2.5 py-1.5 font-display text-[11px] font-bold text-[#2E6F40] hover:bg-[#d8ebdd] sm:px-3 sm:text-sm"
          >
            <Dices className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{isMl ? 'ഏതെങ്കിലും!' : 'Surprise!'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sound.playPop();
              setShowPublicRoomsModal(true);
            }}
            className="btn-tactile inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl border-2 border-[#1E2433] bg-[#FDF5E2] px-2.5 py-1.5 font-display text-[11px] font-bold text-[#D95D39] hover:bg-[#fae9c3] sm:px-3 sm:text-sm"
          >
            <Globe className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{isMl ? 'പബ്ലിക്' : 'Public'}</span>
          </button>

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
            className="btn-tactile inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl border-2 border-[#1E2433] bg-[#1D4E89] px-2.5 py-1.5 font-display text-[11px] font-bold text-white hover:bg-[#173e6e] sm:px-3.5 sm:text-sm"
          >
            <KeyRound className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{ui.joinRoom}</span>
          </button>
        </div>
      </section>

      {/* Single-Row Smart + Category Filter Pills */}
      <section className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            { id: 'all', label: isMl ? 'എല്ലാം' : 'All' },
            { id: 'favorites', label: `❤️ (${favorites.length})` },
            { id: '1v1', label: '1v1' },
            { id: 'party', label: 'Party 4–8' },
            { id: 'quick', label: 'Quick ⚡' },
          ] as const
        ).map((qf) => {
          const active = quickFilter === qf.id && selectedCategory === 'All';
          return (
            <button
              key={qf.id}
              type="button"
              onClick={() => {
                sound.playPop();
                setSelectedCategory('All');
                setQuickFilter(qf.id);
              }}
              className={`min-h-[34px] shrink-0 rounded-full border-2 px-3 py-1 font-display text-xs font-bold transition ${
                active
                  ? 'border-[#1E2433] bg-[#1D4E89] text-white shadow-[0_2px_0_#1E2433]'
                  : 'border-[#1E2433]/15 bg-[#FFFDF8] text-[#1E2433]/75 hover:border-[#1E2433]/35'
              }`}
            >
              {qf.label}
            </button>
          );
        })}

        {GAME_CATEGORIES.filter((c) => c !== 'All').map((category) => {
          const active = selectedCategory === category;
          const label = CATEGORY_LABELS[category]?.[settings.language] ?? category;
          return (
            <button
              key={category}
              type="button"
              onClick={() => {
                sound.playPop();
                setQuickFilter('all');
                setSelectedCategory(category);
              }}
              className={`min-h-[34px] shrink-0 rounded-full border-2 px-3 py-1 font-display text-xs font-bold transition ${
                active
                  ? 'border-[#1E2433] bg-[#2E6F40] text-white shadow-[0_2px_0_#1E2433]'
                  : 'border-[#1E2433]/15 bg-[#FFFDF8] text-[#1E2433]/75 hover:border-[#1E2433]/35'
              }`}
            >
              {label}
            </button>
          );
        })}
      </section>

      {/* Recently Played Strip (only shown after user plays a game) */}
      {recentGames.length > 0 && !query && selectedCategory === 'All' && quickFilter === 'all' ? (
        <section className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <span className="shrink-0 text-[11px] font-bold text-[#1E2433]/60">
            {isMl ? 'കളിച്ചവ:' : 'Recent:'}
          </span>
          {recentGames.map((rid) => {
            const g = getGameById(rid);
            if (!g) return null;
            return (
              <button
                key={rid}
                type="button"
                onClick={() => {
                  sound.playPop();
                  setAiModalGame(g);
                }}
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#1E2433]/15 bg-[#FFFDF8] px-2.5 py-1 text-[11px] font-bold text-[#1E2433] hover:border-[#2E6F40]"
              >
                <span>{g.icon}</span>
                <span>{isMl ? g.malayalamTitle : g.title}</span>
              </button>
            );
          })}
        </section>
      ) : null}

      {/* Compact Multi-Column Games Grid Right at the Top */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h1 className="font-display text-base font-bold text-[#1E2433] sm:text-xl">
            {ui.pickBenchGame}
          </h1>
          <span className="rounded-full bg-[#E8F3EB] px-2.5 py-0.5 font-display text-xs font-bold text-[#2E6F40]">
            {filteredGames.length} {isMl ? 'ഗെയിമുകൾ' : 'Games'}
          </span>
        </div>

        {filteredGames.length === 0 ? (
          <div className="rounded-3xl border-2 border-dashed border-[#1E2433]/20 bg-[#FFFDF8] p-10 text-center">
            <p className="text-3xl">📓</p>
            <h3 className="font-display mt-2 text-xl font-bold text-[#1E2433]">
              {isMl ? 'യോജിക്കുന്ന ഗെയിമുകൾ കണ്ടെത്തിയില്ല!' : 'No matching games on this page!'}
            </h3>
            <p className="mt-1 text-sm text-[#1E2433]/65">
              {isMl
                ? 'തിരച്ചിൽ വാക്കുകൾ മാറ്റി വീണ്ടും ശ്രമിക്കൂ.'
                : 'Try clearing your search or switching back to "All".'}
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSelectedCategory('All');
              }}
              className="mt-4 rounded-xl border border-[#1E2433]/20 bg-[#FAF7F0] px-4 py-2 text-xs font-bold text-[#1E2433]"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 xl:grid-cols-5">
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
          </div>
        )}
      </section>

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
        onPlayWithAi={(g) => setAiModalGame(g)}
        onPlayMultiplayer={(g) =>
          setEntryModal({ open: true, mode: 'create', gameId: g.id })
        }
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
