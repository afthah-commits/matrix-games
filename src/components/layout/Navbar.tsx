import { ArrowLeft, Download, Globe, Moon, Radio, Settings, Sun, Trophy, Volume2, VolumeX, Wifi } from 'lucide-react';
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
  const { room, syncMode } = useRoom();
  const location = useLocation();
  const navigate = useNavigate();
  const isInRoomRoute = location.pathname.startsWith('/room/');
  const ui = getUiText(settings.language);
  const isMl = settings.language === 'ml';
  const [coins, setCoins] = useState<number>(() => getLocalCoins());
  const [onlineCount, setOnlineCount] = useState<number>(1);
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
        className={`mx-auto flex max-w-6xl items-center justify-between gap-1.5 px-2 sm:gap-3 sm:px-6 ${
          isInRoomRoute ? 'py-1.5 sm:py-2' : 'py-1.5 sm:py-2.5'
        }`}
      >
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
          {isInRoomRoute ? (
            <Link
              to="/"
              className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[#1E2433]/15 bg-[#FFFDF8] px-2 py-1 text-xs font-semibold text-[#1E2433] transition hover:bg-[#F3ECE0]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">{ui.hub}</span>
            </Link>
          ) : null}

          <Link to="/" className="flex items-center gap-1.5 group">
            <img
              src="/icon.svg"
              alt="Matrix Games"
              className="h-8 w-8 shrink-0 rounded-xl shadow-[0_2px_0_#1E2433] transition-transform group-hover:-rotate-3 sm:h-9 sm:w-9"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <span className="font-display text-sm font-bold tracking-tight text-[#1E2433] sm:text-lg">
                  <span className="sm:hidden">Matrix</span>
                  <span className="hidden sm:inline">Matrix Games</span>
                </span>
                <span
                  data-testid="navbar-presence-badge"
                  title="Online Players"
                  className="inline-flex items-center gap-0.5 rounded-full bg-[#E8F3EB] px-1.5 py-0.5 text-[10px] font-extrabold text-[#2E6F40]"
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

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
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
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border-2 border-[#1E2433] bg-[#FDF5E2] px-2 py-1 text-[11px] font-extrabold text-[#D95D39] shadow-[0_2px_0_#1E2433] transition hover:bg-[#fae9c3] sm:px-3 sm:text-xs"
            >
              <Globe className="h-3.5 w-3.5 shrink-0" />
              <span className="sm:hidden">{isMl ? 'റൂം' : 'Rooms'}</span>
              <span className="hidden sm:inline">
                {isMl ? 'പബ്ലിക് റൂമുകൾ' : 'Public Rooms'}
              </span>
            </button>
          ) : null}

          <button
            type="button"
            data-testid="install-app-btn"
            onClick={() => void handleInstallClick()}
            title="Install App"
            aria-label="Install Matrix Games App"
            className="inline-flex h-[34px] items-center gap-1 rounded-xl border border-[#2E6F40]/35 bg-[#E8F3EB] px-2 text-[11px] font-bold text-[#2E6F40] transition hover:bg-[#d7ecdd]"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Install App</span>
          </button>

          <button
            type="button"
            data-testid="open-leaderboard-btn"
            onClick={() => {
              sound.playPop();
              window.dispatchEvent(new CustomEvent('matrix:open-leaderboard'));
            }}
            title="Leaderboard"
            aria-label="Open Leaderboard"
            className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[#1E2433]/15 bg-[#FFF4CE] px-2 py-1 text-xs font-bold text-[#9B6B0D] transition hover:bg-[#fde9aa]"
          >
            <Trophy className="h-3.5 w-3.5 text-[#D97706]" />
            <span className="hidden sm:inline">{coins}</span>
          </button>

          <button
            type="button"
            data-testid="toggle-dark-mode"
            onClick={() => {
              sound.playPop();
              toggleDarkMode();
            }}
            aria-label={settings.darkMode ? 'Switch to light mode' : 'Switch to night mode'}
            title={settings.darkMode ? 'Light Mode' : 'Night Mode'}
            className="inline-flex h-[36px] w-[36px] items-center justify-center rounded-xl border border-[#1E2433]/15 bg-[#FFFDF8] text-[#1E2433] transition hover:bg-[#F3ECE0]"
          >
            {settings.darkMode ? (
              <Sun className="h-4 w-4 text-[#E5A93B]" />
            ) : (
              <Moon className="h-4 w-4 text-[#1D4E89]" />
            )}
          </button>

          {room ? (
            <Link
              to={`/room/${room.code}`}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#2E6F40]/30 bg-[#E8F3EB] px-2.5 py-1 text-xs font-bold text-[#2E6F40] transition hover:bg-[#d8ebdd] sm:px-3"
            >
              <span className="h-2 w-2 animate-pulse rounded-full bg-[#2E6F40]" />
              <span>
                {ui.room} {room.code}
              </span>
            </Link>
          ) : null}

          <div
            title={
              syncMode === 'firebase'
                ? 'Synced via Firebase Realtime Database'
                : 'Auto Multi-Tab BroadcastChannel Mode (no API keys needed)'
            }
            className="hidden items-center gap-1.5 rounded-full border border-[#1E2433]/10 bg-[#FFFDF8] px-3 py-1.5 text-xs font-semibold text-[#1E2433]/75 lg:inline-flex"
          >
            {syncMode === 'firebase' ? (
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

          <button
            type="button"
            onClick={() => {
              sound.playPop();
              openSettings();
            }}
            aria-label={ui.settings}
            className="inline-flex h-[36px] w-[36px] items-center justify-center rounded-xl border border-[#1E2433]/15 bg-[#FFFDF8] text-xs font-bold text-[#1E2433] transition hover:bg-[#F3ECE0] sm:w-auto sm:gap-1.5 sm:px-3"
          >
            <Settings className="h-4 w-4 text-[#1D4E89]" />
            <span className="hidden sm:inline">{ui.settings}</span>
          </button>

          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            className="inline-flex h-[36px] w-[36px] items-center justify-center rounded-xl border border-[#1E2433]/15 bg-[#FFFDF8] text-[#1E2433] transition hover:bg-[#F3ECE0]"
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-[#D95D39]" />
            ) : (
              <Volume2 className="h-4 w-4 text-[#2E6F40]" />
            )}
          </button>
        </div>
      </div>

      {showInstallTip ? (
        <div className="border-t border-[#2E6F40]/20 bg-[#E8F3EB] px-3 py-1.5 text-center text-[11px] font-bold text-[#2E6F40]">
          📲 Install App: Browser menu (⋮ / Share) &rarr; &ldquo;Add to Home screen&rdquo;
        </div>
      ) : null}
    </header>
  );
}
