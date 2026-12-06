import { Bot, Clock, Globe, HelpCircle, Lock, Play, Users } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import type { GameDefinition } from '../../types/hub';
import { CATEGORY_LABELS, getUiText } from '../../utils/i18n';
import { GameThumbnail } from './GameThumbnail';

interface GameCardProps {
  game: GameDefinition;
  onSelect: (game: GameDefinition) => void;
  onPlayWithAi?: (game: GameDefinition) => void;
  onOpenRules?: (game: GameDefinition) => void;
}

export function GameCard({
  game,
  onSelect,
  onPlayWithAi,
  onOpenRules,
}: GameCardProps) {
  const { settings } = useSettings();
  const isLive = game.status === 'live';
  const isMl = settings.language === 'ml';
  const ui = getUiText(settings.language);
  const categoryLabel =
    CATEGORY_LABELS[game.category]?.[settings.language] ?? game.category;
  const playerPill =
    game.minPlayers === 2 && game.maxPlayers === 2
      ? '1v1'
      : game.minPlayers === game.maxPlayers
        ? `${game.minPlayers}P`
        : `${game.minPlayers}–${game.maxPlayers}P`;

  return (
    <div
      className={`group relative flex h-full flex-col justify-between rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] p-4 text-left transition-all duration-150 sm:p-4.5 ${
        isLive
          ? 'shadow-[0_6px_0_#1E2433] hover:-translate-y-0.5 hover:shadow-[0_8px_0_#1E2433]'
          : 'shadow-[0_4px_0_rgba(30,36,51,0.2)]'
      }`}
    >
      <div>
        {/* Illustrated Artwork Thumbnail */}
        <div className="relative">
          <GameThumbnail
            gameId={game.id}
            accentColor={game.accentColor}
            badgeBg={game.badgeBg}
            icon={game.icon}
          />

          <div className="absolute left-2 top-2 flex items-center gap-1.5">
            <span
              className="rounded-md border border-[#1E2433]/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider shadow-xs"
              style={{
                backgroundColor: game.badgeBg,
                color: game.accentColor,
              }}
            >
              {categoryLabel}
            </span>
          </div>

          <div className="absolute right-2 top-2 flex items-center gap-1">
            {onOpenRules && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenRules(game);
                }}
                title={ui.howToPlay}
                aria-label={`${ui.howToPlay}: ${game.title}`}
                className="inline-flex min-h-[30px] items-center gap-1 rounded-full border border-[#1E2433]/20 bg-[#FFFDF8]/95 px-2 py-0.5 text-[10px] font-extrabold text-[#1D4E89] shadow-xs transition hover:border-[#1D4E89] hover:bg-[#EEF4FB]"
              >
                <HelpCircle className="h-3 w-3" />
                <span>{ui.rules}</span>
              </button>
            )}
            {!isLive && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#1E2433]/15 bg-[#FAF7F0] px-2 py-0.5 text-[10px] font-semibold text-[#1E2433]/70">
                <Lock className="h-3 w-3" /> Soon
              </span>
            )}
          </div>
        </div>

        <div className="mt-3">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <h3 className="font-display text-lg font-bold leading-snug text-[#1E2433]">
              {isMl ? game.malayalamTitle : game.title}
            </h3>
            <div className="flex items-center gap-2 text-[11px] font-bold">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF4FB] px-2 py-0.5 text-[#1D4E89]">
                <Users className="h-3 w-3" />
                {playerPill}
              </span>
              <span className="inline-flex items-center gap-0.5 text-[#D95D39]">
                <Clock className="h-3 w-3" />
                {game.estimatedMinutes}
              </span>
            </div>
          </div>

          <p className="text-[11px] font-semibold text-[#1E2433]/55">
            {isMl ? game.title : game.malayalamTitle} · {game.manglishTagline}
          </p>

          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#1E2433]/80">
            {isMl ? game.malayalamDescription : game.description}
          </p>
        </div>
      </div>

      {isLive ? (
        <div className="mt-3.5 grid grid-cols-2 gap-2 border-t border-dashed border-[#1E2433]/15 pt-3">
          {onPlayWithAi ? (
            <button
              type="button"
              onClick={() => onPlayWithAi(game)}
              className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border-2 border-[#1E2433]/85 bg-[#FDF5E2] px-2.5 py-2 text-xs font-extrabold text-[#9B6B0D] transition hover:bg-[#fae9c3] active:scale-[0.98]"
            >
              <Bot className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{ui.playWithAi}</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => onSelect(game)}
            className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border-2 border-[#1E2433] bg-[#2E6F40] px-2.5 py-2 text-xs font-extrabold text-white shadow-[0_2px_0_#1E2433] transition hover:bg-[#255b34] active:scale-[0.98]"
          >
            <Globe className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{ui.multiplayerRoom}</span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => onSelect(game)}
          className="mt-4 flex min-h-[42px] w-full items-center justify-between border-t border-dashed border-[#1E2433]/15 pt-3 text-xs font-bold text-[#D95D39]"
        >
          <span>Preview</span>
          <Play className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
