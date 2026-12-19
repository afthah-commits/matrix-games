import { Sparkles } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { useRoom } from '../../context/RoomContext';
import { useSound } from '../../context/SoundContext';
import { recordVisitorOnce } from '../../services/communityService';
import type { AvatarId } from '../../types/room';
import { AVATAR_OPTIONS } from '../../utils/avatars';
import {
  MAX_PLAYER_NAME_LENGTH,
  sanitizeInputLive,
  sanitizePlayerName,
} from '../../utils/sanitize';
import { AvatarBadge } from '../common/AvatarBadge';

const WELCOME_NAME_KEY = 'matrix_player_name';
const WELCOME_AVATAR_KEY = 'matrix_player_avatar';

export function WelcomeModal() {
  const { profile, updateProfile } = useRoom();
  const { sound } = useSound();
  const location = useLocation();
  const isSpecialRoute =
    location.pathname.startsWith('/room/') || location.pathname.startsWith('/admin');

  const [open, setOpen] = useState<boolean>(() => {
    try {
      return !localStorage.getItem(WELCOME_NAME_KEY)?.trim() && !profile.name.trim();
    } catch {
      return !profile.name.trim();
    }
  });
  const [name, setName] = useState(
    profile.name && profile.name !== 'Player 1' ? profile.name : ''
  );
  const [avatar, setAvatar] = useState<AvatarId>(profile.avatar || 'mundu');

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

  if (!open || isSpecialRoute || profile.name.trim()) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = sanitizePlayerName(name, 'ചങ്ങാതി');
    sound.playCatchSuccess();
    try {
      localStorage.setItem(WELCOME_NAME_KEY, clean);
      localStorage.setItem(WELCOME_AVATAR_KEY, avatar);
    } catch {
      // Ignore storage issues
    }
    updateProfile(clean, avatar);
    void recordVisitorOnce(clean, avatar);
    setOpen(false);
  };

  return (
    <div
      data-testid="welcome-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E2433]/60 p-4 backdrop-blur-xs"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 shadow-[0_8px_0_#1E2433]"
      >
        <div className="text-center">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F3EB] px-3 py-1 text-xs font-bold text-[#2E6F40]">
            <Sparkles className="h-3.5 w-3.5" />
            Matrix Games
          </span>
          <h2 className="font-display mt-2 text-lg font-bold text-[#1E2433] sm:text-xl">
            സ്വാഗതം! നിങ്ങളുടെ പേരും അവതാറും തിരഞ്ഞെടുക്കൂ
          </h2>
          <p className="mt-0.5 text-xs font-medium text-[#1E2433]/60">
            Pick your display name &amp; Kerala avatar once to jump right in!
          </p>
        </div>

        <div className="mt-4">
          <label
            htmlFor="welcome-name-input"
            className="block text-xs font-bold text-[#1E2433]/75"
          >
            നിങ്ങളുടെ പേര് (Your Name)
          </label>
          <input
            id="welcome-name-input"
            data-testid="welcome-name-input"
            type="text"
            maxLength={MAX_PLAYER_NAME_LENGTH}
            required
            value={name}
            onChange={(e) => setName(sanitizeInputLive(e.target.value, MAX_PLAYER_NAME_LENGTH))}
            placeholder="ഉദാ: അനന്തു / Ananthu"
            className="mt-1 min-h-[46px] w-full rounded-2xl border-2 border-[#1E2433]/20 bg-[#FAF7F0] px-3.5 text-sm font-bold text-[#1E2433] outline-none focus:border-[#2E6F40] focus:bg-white"
          />
        </div>

        <div className="mt-4">
          <span className="block text-xs font-bold text-[#1E2433]/75">
            അവതാർ (12 Kerala Characters)
          </span>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {AVATAR_OPTIONS.map((opt) => {
              const active = avatar === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-welcome-avatar={opt.id}
                  onClick={() => {
                    sound.playPop();
                    setAvatar(opt.id);
                  }}
                  className={`flex flex-col items-center gap-1 rounded-2xl border-2 p-2 transition ${
                    active
                      ? 'border-[#1E2433] bg-[#FFF4CE] shadow-[0_2px_0_#1E2433]'
                      : 'border-[#1E2433]/15 bg-[#FAF7F0] hover:border-[#1E2433]/40'
                  }`}
                >
                  <AvatarBadge avatar={opt.id} size="sm" />
                  <span className="line-clamp-1 text-[10px] font-bold text-[#1E2433]">
                    {opt.malayalamHint}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          data-testid="welcome-start-btn"
          className="btn-tactile mt-5 flex min-h-[48px] w-full items-center justify-center rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] font-display text-base font-bold text-white hover:bg-[#255b34]"
        >
          തുടങ്ങാം (Start)
        </button>
      </form>
    </div>
  );
}
