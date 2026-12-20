import {
  ArrowLeft,
  Download,
  Globe,
  Menu,
  Moon,
  Radio,
  Settings,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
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
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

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

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const handleInstallClick = async () => {
    sound.playPop();
    setMenuOpen(false);
    if (installPrompt) {
      await installPrompt.prompt();
      setInstallPrompt(null);
      return;
    }
    setShowInstallTip((v) => !v);
    setTimeout(() => setShowInstallTip(false), 4500);
  };

  const handleOpenPublicRooms = () => {
    sound.playPop();
    setMenuOpen(false);
    if (location.pathname !== '/') {
      navigate('/');
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent('matrix:open-public-rooms'));
      }, 50);
    } else {
      window.dispatchEvent(new CustomEvent('matrix:open-public-rooms'));
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#1E2433]/10 bg-[#FAF7F0]/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-3 sm:px-6">
        {/* Left: Minimal Brand Logo + Live Online Pill */}
        <div className="flex min-w-0 items-center gap-2">
          {isInRoomRoute ? (
            <Link
              to="/"
              aria-label={ui.hub}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#1E2433]/12 bg-[#FFFDF8] text-[#1E2433] transition hover:bg-[#F3ECE0]"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
          ) : null}

          <Link to="/" className="group flex min-w-0 items-center gap-2.5">
            <img
              src="/icon.svg"
              alt="Matrix Games"
              className="h-8 w-8 shrink-0 rounded-xl shadow-[0_2px_0_#1E2433] transition-transform group-hover:-rotate-3"
            />
            <span className="truncate font-display text-base font-bold tracking-tight text-[#1E2433] sm:text-lg">
              Matrix Games
            </span>
          </Link>

          <span
            data-testid="navbar-presence-badge"
            title="Online Players"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#2E6F40]/20 bg-[#E8F3EB] px-2.5 py-0.5 text-[11px] font-bold text-[#2E6F40]"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#2E6F40]" />
            <span>{onlineCount}</span>
          </span>
        </div>

        {/* Right: Single Sleek Menu Button & Dropdown */}
        <div ref={menuRef} className="relative shrink-0">
          <button
            type="button"
            data-testid="navbar-menu-btn"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            onClick={() => {
              sound.playPop();
              setMenuOpen((v) => !v);
            }}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#1E2433]/15 bg-[#FFFDF8] text-[#1E2433] transition hover:bg-[#F3ECE0]"
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>

          {menuOpen ? (
            <div
              data-testid="navbar-menu-dropdown"
              className="absolute right-0 top-11 z-50 w-64 rounded-2xl border border-[#1E2433]/15 bg-[#FFFDF8] p-2 shadow-xl"
            >
              <div className="space-y-1 text-xs font-semibold text-[#1E2433]">
                {room && !isInRoomRoute ? (
                  <Link
                    to={`/room/${room.code}`}
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center justify-between rounded-xl bg-[#E8F3EB] px-3 py-2.5 font-bold text-[#2E6F40] transition hover:bg-[#d8ebdd]"
                  >
                    <span className="inline-flex items-center gap-2">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-[#2E6F40]" />
                      Active Room #{room.code}
                    </span>
                    <span className="text-[10px] uppercase tracking-wider">Join</span>
                  </Link>
                ) : null}

                <button
                  type="button"
                  data-open-public-rooms="true"
                  onClick={handleOpenPublicRooms}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition hover:bg-[#FAF7F0]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Globe className="h-4 w-4 text-[#D95D39]" />
                    <span>{isMl ? 'പബ്ലിക് റൂമുകൾ' : 'Public Rooms'}</span>
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="open-leaderboard-btn"
                  onClick={() => {
                    sound.playPop();
                    setMenuOpen(false);
                    window.dispatchEvent(new CustomEvent('matrix:open-leaderboard'));
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition hover:bg-[#FAF7F0]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Trophy className="h-4 w-4 text-[#D97706]" />
                    <span>{isMl ? 'റാങ്ക് & നാണയങ്ങൾ' : 'Rank & Leaderboard'}</span>
                  </span>
                  {coins > 0 ? (
                    <span className="rounded-full bg-[#FFF4CE] px-2 py-0.5 text-[10px] font-extrabold text-[#9B6B0D]">
                      {coins}
                    </span>
                  ) : null}
                </button>

                <div className="my-1 border-t border-[#1E2433]/10" />

                <button
                  type="button"
                  data-testid="toggle-sound-btn"
                  onClick={toggleMute}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition hover:bg-[#FAF7F0]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    {muted ? (
                      <VolumeX className="h-4 w-4 text-[#D95D39]" />
                    ) : (
                      <Volume2 className="h-4 w-4 text-[#2E6F40]" />
                    )}
                    <span>{isMl ? 'ശബ്ദം (Sound)' : 'Sound Effects'}</span>
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      muted
                        ? 'bg-[#FCECE7] text-[#D95D39]'
                        : 'bg-[#E8F3EB] text-[#2E6F40]'
                    }`}
                  >
                    {muted ? 'OFF' : 'ON'}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="toggle-dark-mode"
                  onClick={() => {
                    sound.playPop();
                    toggleDarkMode();
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition hover:bg-[#FAF7F0]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    {settings.darkMode ? (
                      <Sun className="h-4 w-4 text-[#E5A93B]" />
                    ) : (
                      <Moon className="h-4 w-4 text-[#1D4E89]" />
                    )}
                    <span>{isMl ? 'ഡാർക്ക് മോഡ്' : 'Dark Mode'}</span>
                  </span>
                  <span className="rounded-full bg-[#FAF7F0] px-2 py-0.5 text-[10px] font-bold opacity-75">
                    {settings.darkMode ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    sound.playPop();
                    setMenuOpen(false);
                    openSettings();
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition hover:bg-[#FAF7F0]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Settings className="h-4 w-4 text-[#1D4E89]" />
                    <span>{ui.settings}</span>
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="install-app-btn"
                  onClick={() => void handleInstallClick()}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition hover:bg-[#FAF7F0]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Download className="h-4 w-4 text-[#2E6F40]" />
                    <span>{isMl ? 'ആപ്പ് ഇൻസ്റ്റാൾ' : 'Install App'}</span>
                  </span>
                </button>
              </div>

              <div className="mt-2 flex items-center justify-between rounded-xl bg-[#FAF7F0] px-3 py-2 text-[11px] font-semibold text-[#1E2433]/70">
                <span>Sync Status</span>
                <span className="inline-flex items-center gap-1.5 font-bold">
                  {!isOnline ? (
                    <>
                      <WifiOff className="h-3.5 w-3.5 text-[#D95D39]" />
                      Offline
                    </>
                  ) : syncMode === 'firebase' ? (
                    <>
                      <Wifi className="h-3.5 w-3.5 text-[#2E6F40]" />
                      {ui.cloudSync}
                    </>
                  ) : (
                    <>
                      <Radio className="h-3.5 w-3.5 text-[#D95D39]" />
                      {ui.demoSync}
                    </>
                  )}
                </span>
              </div>
            </div>
          ) : null}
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
