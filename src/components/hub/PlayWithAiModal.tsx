import { Bot, Clock, Flame, Globe, Play, Sparkles, Users, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useRoom } from '../../context/RoomContext';
import { useSettings, type BotDifficulty, type DefaultTurnTimerPref } from '../../context/SettingsContext';
import { useSound } from '../../context/SoundContext';
import type { GameDefinition } from '../../types/hub';
import type { AvatarId } from '../../types/room';
import { AVATAR_OPTIONS } from '../../utils/avatars';
import { getUiText } from '../../utils/i18n';

interface PlayWithAiModalProps {
  game: GameDefinition | null;
  onClose: () => void;
  onLaunched: (roomCode: string) => void;
  onOpenRoom?: (gameId: string) => void;
}

export function PlayWithAiModal({ game, onClose, onLaunched, onOpenRoom }: PlayWithAiModalProps) {
  const { profile, updateProfile, createAiMatchRoom } = useRoom();
  const { settings } = useSettings();
  const { sound } = useSound();

  const [name, setName] = useState(profile.name || 'Player 1');
  const [avatar, setAvatar] = useState<AvatarId>(profile.avatar || 'chaya');
  const [botCount, setBotCount] = useState<number>(() => {
    if (!game) return 1;
    if (game.maxPlayers <= 2) return 1;
    return Math.max(game.minPlayers - 1, Math.min(3, game.maxPlayers - 1));
  });
  const [difficulty, setDifficulty] = useState<BotDifficulty>(settings.botDifficulty);
  const [turnTimer, setTurnTimer] = useState<DefaultTurnTimerPref>(
    settings.defaultTurnTimer
  );
  const [starting, setStarting] = useState(false);

  if (!game) return null;

  const isMl = settings.language === 'ml';
  const ui = getUiText(settings.language);
  const minBots = Math.max(1, game.minPlayers - 1);
  const maxBots = Math.max(1, game.maxPlayers - 1);

  const botOptions: number[] = [];
  if (maxBots === 1) {
    botOptions.push(1);
  } else {
    const candidates = [minBots, 2, 3, 5, 7, maxBots];
    for (const c of candidates) {
      if (c >= minBots && c <= maxBots && !botOptions.includes(c)) {
        botOptions.push(c);
      }
    }
    botOptions.sort((a, b) => a - b);
  }

  const clampedBotCount = Math.max(minBots, Math.min(maxBots, botCount));

  const handleLaunch = async (e: FormEvent) => {
    e.preventDefault();
    if (starting) return;
    setStarting(true);
    sound.playChitClaim();

    try {
      const updated = updateProfile(name.trim() || 'Player 1', avatar);
      const code = await createAiMatchRoom(
        game.id,
        {
          botCount: clampedBotCount,
          difficulty,
          turnTimer,
        },
        updated
      );
      onLaunched(code);
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E2433]/55 p-4 backdrop-blur-xs">
      <div className="relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 shadow-[0_10px_0_#1E2433] sm:p-6">
        <button
          type="button"
          onClick={() => {
            sound.playPop();
            onClose();
          }}
          aria-label="Close AI setup"
          className="absolute right-4 top-4 rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] p-2 text-[#1E2433]/70 hover:text-[#1E2433]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-start gap-3 pr-8">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 border-[#1E2433]/15 text-2xl"
            style={{ backgroundColor: game.badgeBg }}
          >
            {game.icon}
          </div>
          <div>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#9B6B0D]">
              <Bot className="h-3.5 w-3.5" />
              {ui.playWithAi}
            </span>
            <h2 className="font-display text-xl font-bold text-[#1E2433]">
              {isMl ? game.malayalamTitle : game.title}
            </h2>
          </div>
        </div>

        <p className="mt-3 rounded-2xl border border-[#1E2433]/10 bg-[#FAF7F0] px-3.5 py-2.5 text-xs leading-relaxed text-[#1E2433]/80">
          {isMl ? game.malayalamDescription : game.description}
        </p>

        <form onSubmit={handleLaunch} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto]">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#1E2433]/70">
                {isMl ? 'നിങ്ങളുടെ പേര് (Nickname)' : 'Your Nickname'}
              </label>
              <input
                type="text"
                maxLength={18}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border-2 border-[#1E2433]/20 bg-white px-3 text-sm font-bold text-[#1E2433] outline-none focus:border-[#2E6F40]"
              />
            </div>

            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-[#1E2433]/70">
                {isMl ? 'അവതാർ' : 'Avatar'}
              </span>
              <div className="mt-1 flex gap-1.5">
                {AVATAR_OPTIONS.slice(0, 4).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      sound.playPop();
                      setAvatar(opt.id);
                    }}
                    className={`flex h-[44px] w-[44px] items-center justify-center rounded-xl border-2 text-lg transition ${
                      avatar === opt.id
                        ? `${opt.bgClass} border-[#1E2433]`
                        : 'border-[#1E2433]/10 bg-white'
                    }`}
                  >
                    {opt.emoji}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Bot Count Selector */}
          <div>
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/70">
              <Users className="h-3.5 w-3.5 text-[#1D4E89]" />
              {isMl ? 'AI ബോട്ടുകളുടെ എണ്ണം' : 'AI Opponents'}
            </div>
            <div className="flex flex-wrap gap-2">
              {botOptions.map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => {
                    sound.playPop();
                    setBotCount(cnt);
                  }}
                  className={`min-h-[44px] flex-1 min-w-[92px] rounded-xl border-2 px-3 py-2 text-xs font-extrabold transition ${
                    clampedBotCount === cnt
                      ? 'border-[#1E2433] bg-[#EEF4FB] text-[#1D4E89]'
                      : 'border-[#1E2433]/10 bg-white text-[#1E2433]/70'
                  }`}
                >
                  {cnt} AI {cnt === 1 ? 'Bot' : 'Bots'} ({cnt + 1}P)
                </button>
              ))}
            </div>
          </div>

          {/* Difficulty & Timer */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/70">
                <Flame className="h-3.5 w-3.5 text-[#D95D39]" />
                {isMl ? 'ബോട്ട് നിലവാരം' : 'AI Difficulty'}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['easy', 'normal', 'pro'] as BotDifficulty[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      sound.playPop();
                      setDifficulty(d);
                    }}
                    className={`min-h-[42px] rounded-xl border-2 text-xs font-extrabold capitalize transition ${
                      difficulty === d
                        ? 'border-[#1E2433] bg-[#FCECE7] text-[#D95D39]'
                        : 'border-[#1E2433]/10 bg-white text-[#1E2433]/70'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/70">
                <Clock className="h-3.5 w-3.5 text-[#2E6F40]" />
                {isMl ? 'ടേൺ ടൈമർ' : 'Turn Timer'}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['off', 15, 30] as DefaultTurnTimerPref[]).map((tm) => (
                  <button
                    key={String(tm)}
                    type="button"
                    onClick={() => {
                      sound.playPop();
                      setTurnTimer(tm);
                    }}
                    className={`min-h-[42px] rounded-xl border-2 text-xs font-extrabold transition ${
                      turnTimer === tm
                        ? 'border-[#1E2433] bg-[#E8F3EB] text-[#2E6F40]'
                        : 'border-[#1E2433]/10 bg-white text-[#1E2433]/70'
                    }`}
                  >
                    {tm === 'off' ? 'Off' : `${tm}s`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={starting}
            data-start-ai-match="true"
            className="btn-tactile flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] px-5 py-3 font-display text-base font-bold text-white hover:bg-[#255b34]"
          >
            <Play className="h-4 w-4 fill-current" />
            <Sparkles className="h-4 w-4" />
            {starting ? 'Starting...' : `${ui.startAiMatch} (${clampedBotCount} AI)`}
          </button>

          {onOpenRoom ? (
            <button
              type="button"
              onClick={() => {
                sound.playPop();
                onOpenRoom(game.id);
              }}
              className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] px-4 py-2 text-xs font-bold text-[#1D4E89] transition hover:bg-[#EEF4FB]"
            >
              <Globe className="h-3.5 w-3.5" />
              {isMl ? 'കൂട്ടുകാരുമൊത്ത് റൂം തുറക്കാം (Multiplayer)' : 'Play with Friends (Create Room)'}
            </button>
          ) : null}
        </form>
      </div>
    </div>
  );
}
