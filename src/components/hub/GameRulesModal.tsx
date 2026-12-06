import { Bot, Clock, Globe, HelpCircle, Users, X } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { useSound } from '../../context/SoundContext';
import type { GameDefinition } from '../../types/hub';
import { getUiText } from '../../utils/i18n';

interface GameRulesModalProps {
  game: GameDefinition | null;
  onClose: () => void;
  onPlayWithAi?: (game: GameDefinition) => void;
  onPlayMultiplayer?: (game: GameDefinition) => void;
}

export function GameRulesModal({
  game,
  onClose,
  onPlayWithAi,
  onPlayMultiplayer,
}: GameRulesModalProps) {
  const { settings } = useSettings();
  const { sound } = useSound();

  if (!game) return null;

  const isMl = settings.language === 'ml';
  const ui = getUiText(settings.language);
  const rules = isMl
    ? game.malayalamHowToPlay
    : game.howToPlay && game.howToPlay.length > 0
      ? game.howToPlay
      : game.malayalamHowToPlay;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E2433]/55 p-4 backdrop-blur-xs">
      <div className="relative max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 shadow-[0_10px_0_#1E2433] sm:p-6">
        <button
          type="button"
          onClick={() => {
            sound.playPop();
            onClose();
          }}
          aria-label="Close rules"
          className="absolute right-4 top-4 rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] p-2 text-[#1E2433]/70 hover:text-[#1E2433]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-start gap-3 pr-8">
          <div
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-2 border-[#1E2433]/15 text-3xl"
            style={{ backgroundColor: game.badgeBg }}
          >
            {game.icon}
          </div>
          <div>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#2E6F40]">
              <HelpCircle className="h-3.5 w-3.5" />
              {ui.howToPlay}
            </span>
            <h2 className="font-display text-xl font-bold text-[#1E2433] sm:text-2xl">
              {isMl ? game.malayalamTitle : game.title}
            </h2>
            <p className="text-xs font-semibold text-[#1E2433]/60">
              {isMl ? game.title : game.malayalamTitle}
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 text-xs font-bold">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF4FB] px-3 py-1 text-[#1D4E89]">
            <Users className="h-3.5 w-3.5" />
            {game.minPlayers === game.maxPlayers
              ? `${game.minPlayers} Players`
              : `${game.minPlayers}–${game.maxPlayers} Players`}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF5E2] px-3 py-1 text-[#9B6B0D]">
            <Clock className="h-3.5 w-3.5" />
            {game.estimatedMinutes}
          </span>
        </div>

        <div className="mt-4 rounded-2xl border border-[#1E2433]/15 bg-[#FAF7F0] p-4">
          <p className="font-ml text-sm leading-relaxed font-medium text-[#1E2433]">
            {isMl ? game.malayalamDescription : game.description}
          </p>
          {isMl ? (
            <p className="mt-2 text-xs text-[#1E2433]/60">{game.description}</p>
          ) : null}
        </div>

        <div className="mt-4 space-y-2.5">
          <h3 className="font-display text-sm font-bold uppercase tracking-wider text-[#1D4E89]">
            {isMl ? 'കളി നിയമങ്ങൾ (Rules & Controls)' : 'Rules & Controls'}
          </h3>
          <ul className="space-y-2">
            {rules.map((step, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 rounded-xl border border-[#1E2433]/10 bg-white px-3.5 py-2.5 text-xs leading-relaxed font-medium text-[#1E2433] sm:text-sm"
              >
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#2E6F40] text-[11px] font-black text-white">
                  {idx + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ul>
        </div>

        {(onPlayWithAi || onPlayMultiplayer) && (
          <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {onPlayWithAi && (
              <button
                type="button"
                onClick={() => {
                  sound.playPop();
                  onClose();
                  onPlayWithAi(game);
                }}
                className="btn-tactile inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#FDF5E2] px-4 py-2.5 font-display text-xs font-bold text-[#9B6B0D] sm:text-sm"
              >
                <Bot className="h-4 w-4" />
                {ui.playWithAi}
              </button>
            )}
            {onPlayMultiplayer && (
              <button
                type="button"
                onClick={() => {
                  sound.playPop();
                  onClose();
                  onPlayMultiplayer(game);
                }}
                className="btn-tactile inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] px-4 py-2.5 font-display text-xs font-bold text-white sm:text-sm"
              >
                <Globe className="h-4 w-4" />
                {ui.multiplayerRoom}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
