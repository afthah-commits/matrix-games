import { ArrowLeft, Globe, Moon, Radio, Settings, Sun, Trophy, Volume2, VolumeX, Wifi } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useRoom } from '../../context/RoomContext';
import { useSettings } from '../../context/SettingsContext';
import { useSound } from '../../context/SoundContext';
import { getLocalCoins } from '../../services/communityService';
import { getUiText } from '../../utils/i18n';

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

  useEffect(() => {
    const onCoins = () => setCoins(getLocalCoins());
    window.addEventListener('matrix:coins-updated', onCoins);
    return () => window.removeEventListener('matrix:coins-updated', onCoins);
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-[#1E2433]/10 bg-[#FAF7F0]/90 backdrop-blur-md">
      <div
        className={`mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6 ${
          isInRoomRoute ? 'py-1.5 sm:py-2.5' : 'py-2.5 sm:py-3'
        }`}
      >
        <div className="flex items-center gap-2.5 sm:gap-3">
          {isInRoomRoute ? (
            <Link
              to="/"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#1E2433]/15 bg-[#FFFDF8] px-3 py-1.5 text-sm font-semibold text-[#1E2433] transition hover:bg-[#F3ECE0]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">{ui.hub}</span>
            </Link>
          ) : null}

          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#1E2433] bg-[#2E6F40] text-white shadow-[0_3px_0_#1E2433] transition-transform group-hover:-rotate-3">
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                aria-hidden="true"
              >
                <rect x="3" y="3" width="8" height="8" rx="2" fill="#FFFDF8" />
                <rect x="13" y="3" width="8" height="8" rx="2" fill="#E5A93B" />
                <rect x="3" y="13" width="8" height="8" rx="2" fill="#FFFDF8" fillOpacity="0.85" />
                <rect x="13" y="13" width="8" height="8" rx="2" fill="#FFFDF8" />
              </svg>
              <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-[#1E2433] bg-[#D95D39]" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-display text-base font-bold tracking-tight text-[#1E2433] sm:text-xl">
                  Matrix Games
                </span>
                <span className="hidden rounded-md bg-[#E8F3EB] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#2E6F40] sm:inline-block">
                  51 Games
                </span>
              </div>
              <p className="hidden text-[11px] font-medium text-[#1E2433]/60 sm:block">
                {ui.brandSubtitle}
              </p>
            </div>
          </Link>
        </div>

        <div className="flex items-center gap-1 sm:gap-2">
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
              className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border-2 border-[#1E2433] bg-[#FDF5E2] px-2 py-1 text-[11px] font-extrabold text-[#D95D39] shadow-[0_2px_0_#1E2433] transition hover:bg-[#fae9c3] sm:px-3 sm:text-xs"
            >
              <Globe className="h-3.5 w-3.5 shrink-0" />
              <span className="sm:hidden">{isMl ? 'റൂമുകൾ' : 'Rooms'}</span>
              <span className="hidden sm:inline">
                {isMl ? 'പബ്ലിക് റൂമുകൾ' : 'Public Rooms'}
              </span>
            </button>
          ) : null}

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
    </header>
  );
}
