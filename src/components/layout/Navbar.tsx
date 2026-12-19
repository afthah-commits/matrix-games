import { ArrowLeft, Download, Globe, Moon, Radio, Settings, Sun, Trophy, Volume2, VolumeX, Wifi, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useRoom } from '../../context/RoomContext';
import { useSettings } from '../../context/SettingsContext';
import { useSound } from '../../context/SoundContext';
import { getLocalCoins, subscribePresenceCount } from '../../services/communityService';
import { getUiText } from '../../utils/i18n';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function Navbar() {
  const { muted, toggleMute, sound } = useSound();
  const { settings, openSettings, toggleDarkMode } = useSettings();
  const { room, syncMode, isOnline } = useRoom();
  const location = useLocation();
  const navigate = useNavigate();
  const isInRoomRoute = location.pathname.startsWith('/room/');
  const ui = getUiText(settings.language);
  const isMl = settings.language === 'ml';
  const [coins, setCoins] = useState<number>(() => getLocalCoins());
  const [onlineCount, setOnlineCount] = useState<number>(0);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showInstallTip, setShowInstallTip] = useState(false);

  useEffect(() => {
    const onCoins = () => setCoins(getLocalCoins());
    window.addEventListener('matrix:coins-updated', onCoins);
    const unsubPresence = subscribePresenceCount(setOnlineCount);
    const onBip = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBip);
    return () => {
      window.removeEventListener('matrix:coins-updated', onCoins);
      window.removeEventListener('beforeinstallprompt', onBip);
      unsubPresence();
    };
  }, []);

  const handleInstallClick = async () => {
    sound.playPop();
    if (installPrompt) {
      await installPrompt.prompt();
      setInstallPrompt(null);
      return;
    }
    setShowInstallTip((v) => !v);
    setTimeout(() => setShowInstallTip(false), 4500);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#1E2433]/10 bg-[#FAF7F0]/95 backdrop-blur-md">
      <div
        className={`mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-2 gap-y-1.5 px-2.5 sm:flex-nowrap sm:gap-3 sm:px-6 ${
          isInRoomRoute ? 'py-1.5 sm:py-2' : 'py-2 sm:py-2.5'
        }`}
      >
        {/* Row 1 Left: Back button (when inside room) + Brand Logo + Presence */}
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
          {isInRoomRoute ? (
            <Link
              to="/"
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#1E2433]/15 bg-[#FFFDF8] px-2.5 py-1 text-xs font-bold text-[#1E2433] transition hover:bg-[#F3ECE0]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{ui.hub}</span>
            </Link>
          ) : null}

          <Link to="/" className="group flex min-w-0 items-center gap-1.5">
            <img
              src="/icon.svg"
              alt="Matrix Games"
              className="h-8 w-8 shrink-0 rounded-xl shadow-[0_2px_0_#1E2433] transition-transform group-hover:-rotate-3 sm:h-9 sm:w-9"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate font-display text-sm font-bold tracking-tight text-[#1E2433] sm:text-lg">
                  <span className="sm:hidden">Matrix</span>
                  <span className="hidden sm:inline">Matrix Games</span>
                </span>
                <span
                  data-testid="navbar-presence-badge"
                  title="Online Players"
                  className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-[#E8F3EB] px-1.5 py-0.5 text-[10px] font-extrabold text-[#2E6F40]"
                >
                  🟢 {onlineCount}
                </span>
              </div>
              <p className="hidden text-[10px] font-medium text-[#1E2433]/60 sm:block">
                {ui.brandSubtitle}
              </p>
            </div>
          </Link>
        </div>

        {/* Row 1 Right (mobile): Quick Rooms / Active Room + Settings shortcut */}
        <div className="flex shrink-0 items-center gap-1.5 sm:order-3">
          {!isInRoomRoute ? (
            <button
              type="button"
              data-open-public-rooms="true"
              onClick={() => {
                sound.playPop();
                if (location.pathname !== '/') {
                  navigate('/');
                  setTimeout(() => {
                    window.dispatchEvent(new CustomEvent('matrix:open-public-rooms'));
                  }, 50);
                } else {
                  window.dispatchEvent(new CustomEvent('matrix:open-public-rooms'));
                }
              }}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border-2 border-[#1E2433] bg-[#FDF5E2] px-2.5 py-1 text-[11px] font-extrabold text-[#D95D39] shadow-[0_2px_0_#1E2433] transition hover:bg-[#fae9c3] sm:text-xs"
            >
              <Globe className="h-3.5 w-3.5 shrink-0" />
              <span>{isMl ? 'പബ്ലിക് റൂം' : 'Rooms'}</span>
            </button>
          ) : null}

          {room && !isInRoomRoute ? (
            <Link
              to={`/room/${room.code}`}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-[#2E6F40]/30 bg-[#E8F3EB] px-2.5 py-1 text-[11px] font-bold text-[#2E6F40] transition hover:bg-[#d8ebdd]"
            >
              <span className="h-2 w-2 animate-pulse rounded-full bg-[#2E6F40]" />
              <span>{room.code}</span>
            </Link>
          ) : null}

          {!isInRoomRoute ? (
            <button
              type="button"
              onClick={() => {
                sound.playPop();
                openSettings();
              }}
              aria-label={ui.settings}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#1E2433]/15 bg-[#FFFDF8] px-2 py-1 text-[11px] font-bold text-[#1E2433] transition hover:bg-[#F3ECE0] sm:px-2.5 sm:text-xs"
            >
              <Settings className="h-3.5 w-3.5 text-[#1D4E89]" />
              <span>{isMl ? 'സെറ്റ്' : ui.settings}</span>
            </button>
          ) : null}
        </div>

        {/* Wrapped Labeled Action Pills (zero icon-only ambiguity, zero horizontal overflow) */}
        <div className="flex w-full flex-wrap items-center justify-between gap-1.5 sm:order-2 sm:w-auto sm:justify-end">
          <button
            type="button"
            data-testid="open-leaderboard-btn"
            onClick={() => {
              sound.playPop();
              window.dispatchEvent(new CustomEvent('matrix:open-leaderboard'));
            }}
            aria-label="Open Leaderboard"
            className="inline-flex min-h-[32px] items-center gap-1 rounded-xl border border-[#1E2433]/15 bg-[#FFF4CE] px-2 py-1 text-[11px] font-bold text-[#9B6B0D] transition hover:bg-[#fde9aa]"
          >
            <Trophy className="hidden h-3 w-3 text-[#D97706] sm:inline" />
            <span>🏆 റാങ്ക്</span>
            {coins > 0 ? (
              <span className="rounded-full bg-[#FFFDF8] px-1 text-[9px] font-extrabold text-[#1E2433]/75">
                {coins}
              </span>
            ) : null}
          </button>

          <button
            type="button"
            data-testid="toggle-dark-mode"
            onClick={() => {
              sound.playPop();
              toggleDarkMode();
            }}
            aria-label={settings.darkMode ? 'Switch to light mode' : 'Switch to night mode'}
            className="inline-flex min-h-[32px] items-center gap-1 rounded-xl border border-[#1E2433]/15 bg-[#FFFDF8] px-2 py-1 text-[11px] font-bold text-[#1E2433] transition hover:bg-[#F3ECE0]"
          >
            {settings.darkMode ? (
              <>
                <Sun className="hidden h-3 w-3 text-[#E5A93B] sm:inline" />
                <span>☀️ ലൈറ്റ്</span>
              </>
            ) : (
              <>
                <Moon className="hidden h-3 w-3 text-[#1D4E89] sm:inline" />
                <span>🌙 ഡാർക്ക്</span>
              </>
            )}
          </button>

          <button
            type="button"
            data-testid="toggle-sound-btn"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            className="inline-flex min-h-[32px] items-center gap-1 rounded-xl border border-[#1E2433]/15 bg-[#FFFDF8] px-2 py-1 text-[11px] font-bold text-[#1E2433] transition hover:bg-[#F3ECE0]"
          >
            {muted ? (
              <>
                <VolumeX className="hidden h-3 w-3 text-[#D95D39] sm:inline" />
                <span>🔇 മ്യൂട്ട്</span>
              </>
            ) : (
              <>
                <Volume2 className="hidden h-3 w-3 text-[#2E6F40] sm:inline" />
                <span>🔊 സൗണ്ട്</span>
              </>
            )}
          </button>

          <button
            type="button"
            data-testid="install-app-btn"
            onClick={() => void handleInstallClick()}
            aria-label="Install Matrix Games App"
            className="inline-flex min-h-[32px] items-center gap-1 rounded-xl border border-[#2E6F40]/35 bg-[#E8F3EB] px-2 py-1 text-[11px] font-bold text-[#2E6F40] transition hover:bg-[#d7ecdd]"
          >
            <Download className="hidden h-3 w-3 sm:inline" />
            <span>📲 ഇൻസ്റ്റാൾ</span>
          </button>

          <div
            title={
              !isOnline
                ? 'Offline Mode — Solo vs Bots'
                : syncMode === 'firebase'
                  ? 'Synced via Firebase Realtime Database'
                  : 'Auto Multi-Tab BroadcastChannel Mode (no API keys needed)'
            }
            className="hidden items-center gap-1.5 rounded-full border border-[#1E2433]/10 bg-[#FFFDF8] px-2.5 py-1 text-xs font-semibold text-[#1E2433]/75 lg:inline-flex"
          >
            {!isOnline ? (
              <>
                <WifiOff className="h-3.5 w-3.5 text-[#D95D39]" />
                <span>ഓഫ്‌ലൈൻ</span>
              </>
            ) : syncMode === 'firebase' ? (
              <>
                <Wifi className="h-3.5 w-3.5 text-[#2E6F40]" />
                <span>{ui.cloudSync}</span>
              </>
            ) : (
              <>
                <Radio className="h-3.5 w-3.5 text-[#D95D39]" />
                <span>{ui.demoSync}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {!isOnline ? (
        <div
          data-testid="offline-mode-indicator"
          className="border-t border-[#D95D39]/25 bg-[#FFF4CE] px-3 py-1 text-center text-[11px] font-bold text-[#9B4D10]"
        >
          📡 ഓഫ്‌ലൈൻ മോഡ് — ബോട്ടുകൾക്കൊപ്പം കളിക്കാം
        </div>
      ) : null}

      {showInstallTip ? (
        <div className="border-t border-[#2E6F40]/20 bg-[#E8F3EB] px-3 py-1.5 text-center text-[11px] font-bold text-[#2E6F40]">
          📲 ഇൻസ്റ്റാൾ ചെയ്യാൻ: Browser menu (⋮ / Share) &rarr; &ldquo;Add to Home screen&rdquo;
        </div>
      ) : null}
    </header>
  );
}
