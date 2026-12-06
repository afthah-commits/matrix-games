import { Clock, HelpCircle, Users, X } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { useSound } from '../../context/SoundContext';
import type { GameDefinition } from '../../types/hub';

interface GameRulesModalProps {
  game: GameDefinition | null;
  onClose: () => void;
  onPlayWithAi?: (game: GameDefinition) => void;
  onPlayMultiplayer?: (game: GameDefinition) => void;
}

const STEP_EMOJIS = ['1️⃣', '2️⃣', '3️⃣'];

export function GameRulesModal({
  game,
  onClose,
}: GameRulesModalProps) {
  const { settings } = useSettings();
  const { sound } = useSound();

  if (!game) return null;

  const isMl = settings.language === 'ml';
  const rules = (
    isMl
      ? game.malayalamHowToPlay
      : game.howToPlay && game.howToPlay.length > 0
        ? game.howToPlay
        : game.malayalamHowToPlay
  ).slice(0, 3);

  return (
    <div
      data-testid="compact-rules-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E2433]/55 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-sm rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 shadow-[0_8px_0_#1E2433]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => {
            sound.playPop();
            onClose();
          }}
          aria-label="Close rules"
          className="absolute right-3.5 top-3.5 rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] p-1.5 text-[#1E2433]/70 hover:text-[#1E2433]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-3 pr-8">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 border-[#1E2433]/15 text-2xl"
            style={{ backgroundColor: game.badgeBg }}
          >
            {game.icon}
          </div>
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#2E6F40]">
              <HelpCircle className="h-3 w-3" />
              {isMl ? 'കളിക്കുന്ന വിധം' : 'Quick Guide'}
            </span>
            <h2 className="truncate font-display text-lg font-bold text-[#1E2433]">
              {isMl ? game.malayalamTitle : game.title}
            </h2>
          </div>
        </div>

        <div className="mt-3 flex gap-2 text-[11px] font-bold">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF4FB] px-2.5 py-0.5 text-[#1D4E89]">
            <Users className="h-3 w-3" />
            {game.minPlayers}–{game.maxPlayers}P
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF5E2] px-2.5 py-0.5 text-[#9B6B0D]">
            <Clock className="h-3 w-3" />
            {game.estimatedMinutes}
          </span>
        </div>

        <ul className="mt-3.5 space-y-2">
          {rules.map((step, idx) => (
            <li
              key={idx}
              className="flex items-start gap-2 rounded-2xl border border-[#1E2433]/12 bg-[#FAF7F0] px-3 py-2 text-xs leading-snug font-semibold text-[#1E2433]"
            >
              <span className="shrink-0 text-sm">{STEP_EMOJIS[idx] ?? '✨'}</span>
              <span>{step}</span>
            </li>
          ))}
        </ul>

        <button
          type="button"
          onClick={() => {
            sound.playPop();
            onClose();
          }}
          className="btn-tactile mt-4 flex min-h-[42px] w-full items-center justify-center rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] font-display text-sm font-bold text-white"
        >
          മനസ്സിലായി! (Got it)
        </button>
      </div>
    </div>
  );
}
