import { Bot, Globe, WifiOff, X } from 'lucide-react';
import { useState } from 'react';
import { getGameById } from '../../config/gamesRegistry';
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
  const {
    profile,
    updateProfile,
    createAiMatchRoom,
    createRoom,
    isOnline,
    roomCreateCooldownSec,
  } = useRoom();
  const { settings } = useSettings();
  const { sound } = useSound();
  const [starting, setStarting] = useState<'ai' | 'friends' | null>(null);
  const [botSelection, setBotSelection] = useState<{
    gameId: string;
    count: number;
  } | null>(null);

  const registryGame = game ? (getGameById(game.id) ?? game) : null;
  if (!registryGame) return null;

  const minBots = Math.max(1, registryGame.minPlayers - 1);
  const maxBots = Math.max(minBots, registryGame.maxPlayers - 1);
  const defaultBotCount =
    maxBots <= 1 ? 1 : Math.max(minBots, Math.min(3, maxBots));

  const rawSelected =
    botSelection?.gameId === registryGame.id
      ? botSelection.count
      : defaultBotCount;
  const effectiveBotCount = Math.min(maxBots, Math.max(minBots, rawSelected));

  const isMl = settings.language === 'ml';
  const botCountOptions = Array.from(
    { length: maxBots - minBots + 1 },
    (_, idx) => minBots + idx
  );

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
        registryGame.id,
        {
          botCount: effectiveBotCount,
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
    if (starting || !isOnline || roomCreateCooldownSec > 0) return;
    requestGameFullscreen();
    setStarting('friends');
    sound.playPop();
    try {
      const updated = profile.name.trim()
        ? profile
        : updateProfile('Player 1', profile.avatar || 'mundu');
      const code = await createRoom(registryGame.id, updated, 'private');
      if (code) {
        onLaunched(code);
      }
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
            style={{ backgroundColor: registryGame.badgeBg }}
          >
            {registryGame.icon}
          </div>
          <div className="min-w-0">
            <h2 className="truncate font-display text-lg font-bold text-[#1E2433]">
              {isMl ? registryGame.malayalamTitle : registryGame.title}
            </h2>
            <p className="truncate text-xs font-semibold text-[#1E2433]/60">
              {registryGame.title} &bull; {registryGame.minPlayers}–{registryGame.maxPlayers}P
            </p>
          </div>
        </div>

        {/* AI Bot Count Selector */}
        <div
          data-testid="ai-bot-count-selector"
          className="mt-4 rounded-2xl border-2 border-[#1E2433]/12 bg-[#FAF7F0] p-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-xs font-bold text-[#1E2433]">
              🤖 AI എണ്ണം തിരഞ്ഞെടുക്കൂ
            </span>
            <span className="text-[11px] font-semibold text-[#1E2433]/60">
              Select Number of Bots
            </span>
          </div>

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {botCountOptions.map((count) => {
              const active = effectiveBotCount === count;
              return (
                <button
                  key={count}
                  type="button"
                  data-testid={`bot-count-${count}`}
                  data-bot-count={count}
                  aria-pressed={active}
                  onClick={() => {
                    sound.playPop();
                    setBotSelection({ gameId: registryGame.id, count });
                  }}
                  className={`min-h-[38px] flex-1 basis-[calc(33.333%-4px)] rounded-xl border-2 px-2.5 py-1.5 font-display text-xs font-bold transition ${
                    active
                      ? 'border-[#1E2433] bg-[#FFF4CE] text-[#1E2433] shadow-[0_2px_0_#1E2433]'
                      : 'border-[#1E2433]/15 bg-[#FFFDF8] text-[#1E2433]/75 hover:border-[#1E2433]/40'
                  }`}
                >
                  {count} {count === 1 ? 'Bot' : 'Bots'}
                </button>
              );
            })}
          </div>

          <p className="mt-2 text-[11px] font-semibold text-[#2E6F40]">
            {isMl
              ? `ആകെ കളിക്കാർ: ${effectiveBotCount + 1} (നിങ്ങൾ + ${effectiveBotCount} AI)`
              : `Total seats: ${effectiveBotCount + 1} (You + ${effectiveBotCount} ${
                  effectiveBotCount === 1 ? 'Bot' : 'Bots'
                })`}
          </p>
        </div>

        <div className="mt-4 space-y-2.5">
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
            disabled={starting !== null || !isOnline || roomCreateCooldownSec > 0}
            data-open-friends-room="true"
            onClick={() => void handleFriendsLaunch()}
            className={`btn-tactile flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1E2433] px-4 font-display text-sm font-bold ${
              isOnline && roomCreateCooldownSec === 0
                ? 'bg-[#E7F0FA] text-[#1D4E89] hover:bg-[#d8e7f8]'
                : 'cursor-not-allowed bg-[#FAF7F0] text-[#1E2433]/45 opacity-70'
            }`}
          >
            {isOnline ? (
              <Globe className="h-4 w-4 shrink-0" />
            ) : (
              <WifiOff className="h-4 w-4 shrink-0" />
            )}
            <span>
              {starting === 'friends'
                ? 'റൂം തയ്യാറാക്കുന്നു...'
                : roomCreateCooldownSec > 0
                  ? `കാത്തിരിക്കൂ (${roomCreateCooldownSec}s)`
                  : isOnline
                    ? '👥 കൂട്ടുകാരോടൊപ്പം (Friends Room)'
                    : '👥 കൂട്ടുകാരോടൊപ്പം (ഓൺലൈൻ മാത്രം)'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
