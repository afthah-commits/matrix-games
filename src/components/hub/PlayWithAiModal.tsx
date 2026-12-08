import { Bot, Globe, X } from 'lucide-react';
import { useState } from 'react';
import { useRoom } from '../../context/RoomContext';
import { useSettings } from '../../context/SettingsContext';
import { useSound } from '../../context/SoundContext';
import type { GameDefinition } from '../../types/hub';
import { requestGameFullscreen } from '../../utils/fullscreen';

interface PlayWithAiModalProps {
  game: GameDefinition | null;
  onClose: () => void;
  onLaunched: (roomCode: string) => void;
  onOpenRoom?: (gameId: string) => void;
}

export function PlayWithAiModal({ game, onClose, onLaunched }: PlayWithAiModalProps) {
  const { profile, updateProfile, createAiMatchRoom, createRoom } = useRoom();
  const { settings } = useSettings();
  const { sound } = useSound();
  const [starting, setStarting] = useState<'ai' | 'friends' | null>(null);

  if (!game) return null;

  const isMl = settings.language === 'ml';
  const defaultBotCount =
    game.maxPlayers <= 2
      ? 1
      : Math.max(game.minPlayers - 1, Math.min(3, game.maxPlayers - 1));

  const handleSoloLaunch = async () => {
    if (starting) return;
    requestGameFullscreen();
    setStarting('ai');
    sound.playChitClaim();
    try {
      const updated = profile.name.trim()
        ? profile
        : updateProfile('Player 1', profile.avatar || 'mundu');
      const code = await createAiMatchRoom(
        game.id,
        {
          botCount: defaultBotCount,
          difficulty: settings.botDifficulty,
          turnTimer: settings.defaultTurnTimer,
        },
        updated
      );
      onLaunched(code);
    } finally {
      setStarting(null);
    }
  };

  const handleFriendsLaunch = async () => {
    if (starting) return;
    requestGameFullscreen();
    setStarting('friends');
    sound.playPop();
    try {
      const updated = profile.name.trim()
        ? profile
        : updateProfile('Player 1', profile.avatar || 'mundu');
      const code = await createRoom(game.id, updated, 'private');
      onLaunched(code);
    } finally {
      setStarting(null);
    }
  };

  return (
    <div
      data-testid="two-button-launch-modal"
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
          aria-label="Close AI setup"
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
            <h2 className="truncate font-display text-lg font-bold text-[#1E2433]">
              {isMl ? game.malayalamTitle : game.title}
            </h2>
            <p className="truncate text-xs font-semibold text-[#1E2433]/60">
              {game.title} &bull; {game.minPlayers}–{game.maxPlayers}P
            </p>
          </div>
        </div>

        <div className="mt-5 space-y-2.5">
          <button
            type="button"
            disabled={starting !== null}
            data-start-ai-match="true"
            onClick={() => void handleSoloLaunch()}
            className="btn-tactile flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] px-4 font-display text-sm font-bold text-white hover:bg-[#255b34]"
          >
            <Bot className="h-4 w-4 shrink-0" />
            <span>
              {starting === 'ai'
                ? 'തുടങ്ങുന്നു...'
                : '🤖 ഒറ്റയ്ക്ക് കളിക്കാം (Solo vs Bots)'}
            </span>
          </button>

          <button
            type="button"
            disabled={starting !== null}
            data-open-friends-room="true"
            onClick={() => void handleFriendsLaunch()}
            className="btn-tactile flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#E7F0FA] px-4 font-display text-sm font-bold text-[#1D4E89] hover:bg-[#d8e7f8]"
          >
            <Globe className="h-4 w-4 shrink-0" />
            <span>
              {starting === 'friends'
                ? 'റൂം തയ്യാറാക്കുന്നു...'
                : '👥 കൂട്ടുകാരോടൊപ്പം (Friends Room)'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
