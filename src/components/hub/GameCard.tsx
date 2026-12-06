import { Heart, HelpCircle, Lock, Play, Users } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import type { GameDefinition } from '../../types/hub';
import { getUiText } from '../../utils/i18n';
import { GameThumbnail } from './GameThumbnail';

interface GameCardProps {
  game: GameDefinition;
  isFavorite?: boolean;
  onToggleFavorite?: (gameId: string) => void;
  onSelect: (game: GameDefinition) => void;
  onPlayWithAi?: (game: GameDefinition) => void;
  onOpenRules?: (game: GameDefinition) => void;
}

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
  const ui = getUiText(settings.language);
  const playerPill =
    game.minPlayers === 2 && game.maxPlayers === 2
      ? '1v1'
      : game.minPlayers === game.maxPlayers
        ? `${game.minPlayers}P`
        : `${game.minPlayers}–${game.maxPlayers}P`;

  return (
    <div
      data-game-id={game.id}
      className={`group relative flex h-full flex-col justify-between rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] p-2 text-left transition-all duration-150 sm:p-2.5 ${
        isLive
          ? 'shadow-[0_4px_0_#1E2433] hover:-translate-y-0.5 hover:shadow-[0_6px_0_#1E2433]'
          : 'shadow-[0_4px_0_rgba(30,36,51,0.2)]'
      }`}
    >
      <div>
        <div className="relative">
          <GameThumbnail
            gameId={game.id}
            accentColor={game.accentColor}
            badgeBg={game.badgeBg}
            icon={game.icon}
            compact
          />

          <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-0.5 rounded-full border border-[#1E2433]/15 bg-[#FFFDF8]/95 px-1.5 py-0.5 text-[9px] font-extrabold text-[#1D4E89] shadow-xs">
            <Users className="h-2.5 w-2.5" />
            {playerPill}
          </span>

          <div className="absolute right-1.5 top-1.5 flex items-center gap-1">
            {onToggleFavorite && (
              <button
                type="button"
                data-favorite-game={game.id}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFavorite(game.id);
                }}
                title={isFavorite ? 'Remove Favorite' : 'Add to Favorites'}
                aria-label={`Favorite ${game.title}`}
                className={`inline-flex h-7 w-7 items-center justify-center rounded-full border shadow-xs transition ${
                  isFavorite
                    ? 'border-[#D95D39] bg-[#FCECE7] text-[#D95D39]'
                    : 'border-[#1E2433]/20 bg-[#FFFDF8]/95 text-[#1E2433]/45 hover:text-[#D95D39]'
                }`}
              >
                <Heart className={`h-3.5 w-3.5 ${isFavorite ? 'fill-current' : ''}`} />
              </button>
            )}
            {onOpenRules && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenRules(game);
                }}
                title={ui.howToPlay}
                aria-label={`${ui.howToPlay}: ${game.title}`}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#1E2433]/20 bg-[#FFFDF8]/95 text-[#1D4E89] shadow-xs transition hover:border-[#1D4E89] hover:bg-[#EEF4FB]"
              >
                <HelpCircle className="h-3.5 w-3.5" />
              </button>
            )}
            {!isLive && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#1E2433]/15 bg-[#FAF7F0] px-1.5 py-0.5 text-[9px] font-semibold text-[#1E2433]/70">
                <Lock className="h-2.5 w-2.5" /> Soon
              </span>
            )}
          </div>
        </div>

        <div className="mt-1.5">
          <h3 className="font-display line-clamp-1 text-xs font-bold leading-snug text-[#1E2433] sm:text-sm">
            {isMl ? game.malayalamTitle : game.title}
          </h3>
          <p className="hidden truncate text-[10px] font-semibold text-[#1E2433]/55 sm:block">
            {isMl ? game.title : game.malayalamTitle}
          </p>
        </div>
      </div>

      {isLive ? (
        <button
          type="button"
          data-play-game={game.id}
          onClick={() => (onPlayWithAi ? onPlayWithAi(game) : onSelect(game))}
          className="mt-2 inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border-2 border-[#1E2433] bg-[#2E6F40] px-2.5 py-1.5 font-display text-xs font-extrabold text-white shadow-[0_2px_0_#1E2433] transition hover:bg-[#255b34] active:scale-[0.98] sm:text-sm"
        >
          <Play className="h-3.5 w-3.5 fill-current shrink-0" />
          <span>{isMl ? 'കളിക്കാം' : 'Play'}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => onSelect(game)}
          className="mt-2 flex min-h-[40px] w-full items-center justify-between border-t border-dashed border-[#1E2433]/15 pt-2 text-xs font-bold text-[#D95D39]"
        >
          <span>Preview</span>
          <Play className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
