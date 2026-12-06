import { Globe, KeyRound, Search, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ComingSoonModal } from '../components/hub/ComingSoonModal';
import { GameCard } from '../components/hub/GameCard';
import { GameRulesModal } from '../components/hub/GameRulesModal';
import { HeroShowcase } from '../components/hub/HeroShowcase';
import { JoinCreateModal } from '../components/hub/JoinCreateModal';
import { PlayWithAiModal } from '../components/hub/PlayWithAiModal';
import { PublicRoomsBoard } from '../components/hub/PublicRoomsBoard';
import { GAME_CATEGORIES, GAMES_REGISTRY, getGameById } from '../config/gamesRegistry';
import { useRoom } from '../context/RoomContext';
import { useSettings } from '../context/SettingsContext';
import { useSound } from '../context/SoundContext';
import type { GameCategory, GameDefinition } from '../types/hub';
import { CATEGORY_LABELS, getUiText } from '../utils/i18n';

export function HomePage() {
  const { sound } = useSound();
  const { settings } = useSettings();
  const { profile, joinRoom, quickMatch1v1 } = useRoom();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<GameCategory>('All');
  const [previewGame, setPreviewGame] = useState<GameDefinition | null>(null);
  const [rulesGame, setRulesGame] = useState<GameDefinition | null>(null);
  const [aiModalGame, setAiModalGame] = useState<GameDefinition | null>(null);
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
  }, [query, selectedCategory]);

  const handleSelectGame = (game: GameDefinition) => {
    sound.playPop();
    if (game.status === 'live') {
      setEntryModal({ open: true, mode: 'create', gameId: game.id });
    } else {
      setPreviewGame(game);
    }
  };

  return (
    <main className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-6 sm:py-8">
      {/* Top Search & Quick Join Bar */}
      <section className="flex flex-col gap-3 rounded-2xl border-2 border-[#1E2433]/15 bg-[#FFFDF8] p-3.5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#1E2433]/45" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={ui.searchPlaceholder}
            className="w-full rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] py-2.5 pl-10 pr-4 text-sm font-medium text-[#1E2433] outline-none transition focus:border-[#2E6F40] focus:bg-white"
          />
        </div>

        <div className="flex items-center gap-2">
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
            className="btn-tactile inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-[#1E2433] bg-[#1D4E89] px-4 py-2 font-display text-sm font-bold text-white hover:bg-[#173e6e] sm:flex-initial"
          >
            <KeyRound className="h-4 w-4" />
            {ui.joinRoom}
          </button>
        </div>
      </section>

      {/* Category Filter Pills + Public Rooms Jump Pill */}
      <section className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => {
            sound.playPop();
            document
              .getElementById('public-rooms-board')
              ?.scrollIntoView({ behavior: 'smooth' });
          }}
          className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border-2 border-[#1E2433] bg-[#FDF5E2] px-4 py-1.5 font-display text-xs font-bold text-[#D95D39] shadow-[0_3px_0_#1E2433] transition hover:bg-[#fae9c3] sm:text-sm"
        >
          <Globe className="h-3.5 w-3.5" />
          {ui.publicRoomsNav}
        </button>

        {GAME_CATEGORIES.map((category) => {
          const active = selectedCategory === category;
          const label = CATEGORY_LABELS[category]?.[settings.language] ?? category;
          return (
            <button
              key={category}
              type="button"
              onClick={() => {
                sound.playPop();
                setSelectedCategory(category);
              }}
              className={`min-h-[38px] shrink-0 rounded-full border-2 px-4 py-1.5 font-display text-xs font-bold transition sm:text-sm ${
                active
                  ? 'border-[#1E2433] bg-[#2E6F40] text-white shadow-[0_3px_0_#1E2433]'
                  : 'border-[#1E2433]/15 bg-[#FFFDF8] text-[#1E2433]/75 hover:border-[#1E2433]/35'
              }`}
            >
              {label}
            </button>
          );
        })}
      </section>

      {/* Featured Flagship Hero */}
      {selectedCategory === 'All' && !query.trim() ? (
        <>
          <HeroShowcase
            game={featuredGame}
            onCreateRoom={(gameId) => {
              sound.playPop();
              setEntryModal({ open: true, mode: 'create', gameId });
            }}
            onPlayWithAi={(g) => {
              sound.playPop();
              setAiModalGame(g);
            }}
            onJoinRoom={() => {
              sound.playPop();
              setEntryModal({
                open: true,
                mode: 'join',
                gameId: featuredGame.id,
              });
            }}
          />

          <PublicRoomsBoard
            onJoinPublicRoom={handleJoinPublicRoom}
            onQuick1v1Match={handleQuick1v1}
          />
        </>
      ) : null}

      {/* Scalable Games Grid */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[#D95D39]">
              <Sparkles className="h-3.5 w-3.5" />
              {ui.collectionTag}
            </span>
            <h2 className="font-display text-2xl font-bold text-[#1E2433]">
              {ui.pickBenchGame}
            </h2>
          </div>
          <p className="font-hand text-lg font-bold text-[#1D4E89]">
            {filteredGames.length} {isMl ? 'ഗെയിമുകൾ' : `game${filteredGames.length === 1 ? '' : 's'} shown`}
          </p>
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
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredGames.map((game) => (
              <GameCard
                key={game.id}
                game={game}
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
