import { Heart, HelpCircle, Lock } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import type { GameDefinition } from '../../types/hub';
import { GameThumbnail } from './GameThumbnail';

interface GameCardProps {
  game: GameDefinition;
  isFavorite?: boolean;
  onToggleFavorite?: (gameId: string) => void;
  onSelect: (game: GameDefinition) => void;
  onPlayWithAi?: (game: GameDefinition) => void;
  onOpenRules?: (game: GameDefinition) => void;
}

const HOT_IDS = new Set([
  'kallanum-policeum',
  'kattakali',
  'hand-cricket',
  'carrom-duel',
]);

export function GameCard({
  game,
  isFavorite = false,
  onToggleFavorite,
  onSelect,
  onPlayWithAi,
  onOpenRules,
}: GameCardProps) {
  const { settings } = useSettings();
  const isLive = game.status === 'live';
  const isMl = settings.language === 'ml';
  const isNew = game.id === 'pambum-koniyum';
  const isHot = HOT_IDS.has(game.id);

  const handleCardTap = () => {
    if (isLive && onPlayWithAi) onPlayWithAi(game);
    else onSelect(game);
  };

  return (
    <div
      data-game-id={game.id}
      className="group relative flex flex-col rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] p-2 text-left shadow-[0_4px_0_#1E2433] transition hover:-translate-y-0.5 sm:p-2.5"
    >
      <button
        type="button"
        data-play-game={game.id}
        onClick={handleCardTap}
        className="flex w-full flex-col text-left focus:outline-none"
      >
        <div className="relative w-full">
          <GameThumbnail
            gameId={game.id}
            accentColor={game.accentColor}
            badgeBg={game.badgeBg}
            icon={game.icon}
            compact
          />

          {isNew ? (
            <span className="absolute left-1.5 top-1.5 rounded-full bg-[#2E6F40] px-2 py-0.5 text-[9px] font-black text-white shadow-xs">
              🆕 NEW
            </span>
          ) : isHot ? (
            <span className="absolute left-1.5 top-1.5 rounded-full bg-[#D95D39] px-2 py-0.5 text-[9px] font-black text-white shadow-xs">
              🔥 HOT
            </span>
          ) : !isLive ? (
            <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-0.5 rounded-full bg-[#FAF7F0] px-2 py-0.5 text-[9px] font-bold text-[#1E2433]/70">
              <Lock className="h-2.5 w-2.5" /> Soon
            </span>
          ) : null}
        </div>

        <h3 className="font-display mt-2 line-clamp-1 text-sm font-bold leading-snug text-[#1E2433]">
          {isMl ? game.malayalamTitle : game.title}
        </h3>
        <p className="mt-0.5 line-clamp-1 text-[11px] font-medium text-[#1E2433]/65">
          {isMl ? game.title : game.manglishTagline}
        </p>
      </button>

      {/* Compact Top-Right Corner Controls (? Guide + Heart) */}
      <div className="absolute right-2.5 top-2.5 flex items-center gap-1">
        {onToggleFavorite ? (
          <button
            type="button"
            data-favorite-game={game.id}
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(game.id);
            }}
            aria-label={`Favorite ${game.title}`}
            className={`inline-flex h-7 w-7 items-center justify-center rounded-full border shadow-xs transition ${
              isFavorite
                ? 'border-[#D95D39] bg-[#FCECE7] text-[#D95D39]'
                : 'border-[#1E2433]/15 bg-[#FFFDF8]/95 text-[#1E2433]/45 hover:text-[#D95D39]'
            }`}
          >
            <Heart className={`h-3.5 w-3.5 ${isFavorite ? 'fill-current' : ''}`} />
          </button>
        ) : null}
        {onOpenRules ? (
          <button
            type="button"
            data-open-rules={game.id}
            onClick={(e) => {
              e.stopPropagation();
              onOpenRules(game);
            }}
            aria-label={`How to play ${game.title}`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#1E2433]/15 bg-[#FFFDF8]/95 text-[#1D4E89] shadow-xs transition hover:border-[#1D4E89] hover:bg-[#EEF4FB]"
          >
            <HelpCircle className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
