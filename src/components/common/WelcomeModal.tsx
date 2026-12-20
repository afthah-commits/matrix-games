import { useEffect, useState, type FormEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { useRoom } from '../../context/RoomContext';
import { useSound } from '../../context/SoundContext';
import type { AvatarId } from '../../types/room';
import { isPreviewEnvironment } from '../../utils/env';
import {
  MAX_PLAYER_NAME_LENGTH,
  sanitizeInputLive,
  sanitizePlayerName,
} from '../../utils/sanitize';

const WELCOME_NAME_KEY = 'matrix_player_name';
const WELCOME_AVATAR_KEY = 'matrix_player_avatar';

export function WelcomeModal() {
  const { profile, updateProfile } = useRoom();
  const { sound } = useSound();
  const location = useLocation();
  const isSpecialRoute =
    location.pathname.startsWith('/room/') || location.pathname.startsWith('/admin');

  const [open, setOpen] = useState<boolean>(() => {
    if (isPreviewEnvironment()) return false;
    try {
      return !localStorage.getItem(WELCOME_NAME_KEY)?.trim() && !profile.name.trim();
    } catch {
      return !profile.name.trim();
    }
  });
  const [name, setName] = useState(
    profile.name && profile.name !== 'Player 1' ? profile.name : ''
  );

  useEffect(() => {
    const onRestored = () => {
      try {
        if (localStorage.getItem(WELCOME_NAME_KEY)?.trim()) {
          setOpen(false);
        }
      } catch {
        // Ignore storage issues
      }
    };
    window.addEventListener('matrix:profile-restored', onRestored);
    return () => window.removeEventListener('matrix:profile-restored', onRestored);
  }, []);

  if (!open || isSpecialRoute || isPreviewEnvironment() || profile.name.trim()) return null;

  const trimmedValid = sanitizePlayerName(name, '');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = sanitizePlayerName(name, '');
    if (!clean) return;

    const chosenAvatar: AvatarId = profile.avatar || 'chaya';
    sound.playCatchSuccess();
    try {
      localStorage.setItem(WELCOME_NAME_KEY, clean);
      localStorage.setItem(WELCOME_AVATAR_KEY, chosenAvatar);
    } catch {
      // Ignore storage issues
    }
    updateProfile(clean, chosenAvatar);
    setOpen(false);
  };

  return (
    <div
      data-testid="welcome-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0E14]/75 p-4 backdrop-blur-md"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-3xl border border-white/12 bg-[#12161F] p-6 text-center text-white shadow-2xl sm:p-7"
      >
        <img
          src="/icon.svg"
          alt="Matrix Games"
          className="mx-auto h-12 w-12 rounded-2xl shadow-lg"
        />
        <h2 className="font-display mt-3.5 text-2xl font-bold tracking-tight text-white">
          Matrix Games
        </h2>
        <p className="mt-1 text-xs font-medium text-white/55">
          Enter your name to join the table
        </p>

        <input
          id="welcome-name-input"
          data-testid="welcome-name-input"
          type="text"
          maxLength={MAX_PLAYER_NAME_LENGTH}
          required
          autoFocus
          value={name}
          onChange={(e) => setName(sanitizeInputLive(e.target.value, MAX_PLAYER_NAME_LENGTH))}
          placeholder="Enter your name"
          aria-label="Enter your name"
          className="mt-5 min-h-[48px] w-full rounded-2xl border border-white/15 bg-white/5 px-4 text-center text-sm font-semibold text-white placeholder:text-white/35 outline-none transition focus:border-[#2E6F40] focus:bg-white/10"
        />

        <button
          type="submit"
          disabled={!trimmedValid}
          data-testid="welcome-start-btn"
          className="mt-3.5 flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-[#2E6F40] font-display text-sm font-bold tracking-wide text-white transition hover:bg-[#255b34] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45"
        >
          Start Playing
        </button>
      </form>
    </div>
  );
}
