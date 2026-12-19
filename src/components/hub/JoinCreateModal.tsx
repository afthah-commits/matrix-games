import { motion } from 'framer-motion';
import {
  ArrowRight,
  Bot,
  ChevronDown,
  ChevronUp,
  Globe,
  KeyRound,
  Lock,
  Plus,
  Swords,
  X,
  Zap,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useRoom } from '../../context/RoomContext';
import { useSettings } from '../../context/SettingsContext';
import { useSound } from '../../context/SoundContext';
import { requestGameFullscreen } from '../../utils/fullscreen';
import type { AvatarId, RoomVisibility } from '../../types/room';
import { AVATAR_OPTIONS } from '../../utils/avatars';
import { getUiText } from '../../utils/i18n';
import { normalizeRoomCode } from '../../utils/roomCode';
import {
  MAX_CUSTOM_ROOM_TITLE_LENGTH,
  MAX_PLAYER_NAME_LENGTH,
  sanitizeInputLive,
  sanitizePlayerName,
} from '../../utils/sanitize';

interface JoinCreateModalProps {
  isOpen: boolean;
  initialMode: 'create' | 'join';
  initialGameId: string;
  initialRoomCode?: string;
  onClose: () => void;
  onEnteredRoom: (roomCode: string) => void;
  onSwitchToAi?: (gameId: string) => void;
}

type TablePreset = 'private' | 'public-party' | 'public-1v1';

export function JoinCreateModal({
  isOpen,
  initialMode,
  initialGameId,
  initialRoomCode = '',
  onClose,
  onEnteredRoom,
  onSwitchToAi,
}: JoinCreateModalProps) {
  const {
    profile,
    updateProfile,
    createRoom,
    joinRoom,
    quickMatch1v1,
    roomCreateCooldownSec,
    error,
    clearError,
  } = useRoom();
  const { settings } = useSettings();
  const { sound } = useSound();

  const [mode, setMode] = useState<'create' | 'join'>(initialMode);
  const [name, setName] = useState(profile.name || '');
  const [avatar, setAvatar] = useState<AvatarId>(profile.avatar || 'chaya');
  const [roomCode, setRoomCode] = useState(normalizeRoomCode(initialRoomCode));
  const [tablePreset, setTablePreset] = useState<TablePreset>('private');
  const [roomTitle, setRoomTitle] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  if (!isOpen) return null;

  const isMl = settings.language === 'ml';
  const ui = getUiText(settings.language);
  const codeChars = Array.from({ length: 5 }, (_, i) => roomCode[i] ?? '');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearError();

    const cleanName = sanitizePlayerName(name, '');
    if (!cleanName) {
      setLocalError(
        isMl
          ? 'ആദ്യം നിങ്ങളുടെ പേര് എഴുതൂ!'
          : 'Enter your name first!'
      );
      return;
    }

    if (mode === 'create' && roomCreateCooldownSec > 0) {
      setLocalError(
        isMl
          ? `അടുത്ത റൂം തുടങ്ങാൻ ${roomCreateCooldownSec} സെക്കൻഡ് കാത്തിരിക്കൂ.`
          : `Please wait ${roomCreateCooldownSec}s before creating another room.`
      );
      return;
    }

    setSubmitting(true);
    requestGameFullscreen();
    sound.playPop();

    try {
      const updated = updateProfile(cleanName, avatar);
      if (mode === 'create') {
        const visibility: RoomVisibility =
          tablePreset === 'private' ? 'private' : 'public';
        const maxPlayers = tablePreset === 'public-1v1' ? 2 : 8;
        const code = await createRoom(
          initialGameId,
          updated,
          visibility,
          roomTitle,
          maxPlayers
        );
        if (code) {
          onEnteredRoom(code);
        }
      } else {
        const ok = await joinRoom(roomCode, updated);
        if (ok) {
          onEnteredRoom(normalizeRoomCode(roomCode));
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuick1v1 = async () => {
    if (roomCreateCooldownSec > 0) return;
    setLocalError(null);
    clearError();
    const cleanName = sanitizePlayerName(name, 'Challenger');
    setSubmitting(true);
    requestGameFullscreen();
    sound.playPop();
    try {
      const updated = updateProfile(cleanName, avatar);
      const res = await quickMatch1v1(initialGameId, updated);
      if (res.code) {
        onEnteredRoom(res.code);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E2433]/55 p-4 backdrop-blur-xs">
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 shadow-[0_10px_0_#1E2433] sm:p-6"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute right-4 top-4 rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] p-2 text-[#1E2433]/70 hover:text-[#1E2433]"
        >
          <X className="h-4 w-4" />
        </button>

        <h2 className="font-display pr-8 text-2xl font-bold text-[#1E2433]">
          {mode === 'join'
            ? isMl
              ? 'റൂമിൽ കയറാം 🔑'
              : 'Enter Room Code 🔑'
            : isMl
              ? 'പുതിയ റൂം തുടങ്ങാം'
              : 'Open a New Room'}
        </h2>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {mode === 'join' ? (
            <div>
              <label
                htmlFor="join-room-code"
                className="block text-xs font-extrabold uppercase tracking-wider text-[#1E2433]/75"
              >
                {isMl ? 'റൂം കോഡ് (5-Digit Code)' : 'Room Code (5-Digit Code)'}
              </label>

              {/* 5 huge spaced character boxes backed by single mobile-friendly input */}
              <div className="relative mt-2">
                <div className="grid grid-cols-5 gap-2" aria-hidden="true">
                  {codeChars.map((ch, idx) => {
                    const isActive = idx === Math.min(roomCode.length, 4);
                    return (
                      <div
                        key={idx}
                        className={`flex h-14 items-center justify-center rounded-2xl border-2 font-display text-2xl font-bold uppercase transition sm:h-16 sm:text-3xl ${
                          ch
                            ? 'border-[#2E6F40] bg-[#E8F3EB] text-[#1E2433]'
                            : isActive
                              ? 'border-[#1D4E89] bg-white text-[#1D4E89] ring-2 ring-[#1D4E89]/20'
                              : 'border-[#1E2433]/20 bg-white text-[#1E2433]/30'
                        }`}
                      >
                        {ch || '•'}
                      </div>
                    );
                  })}
                </div>
                <input
                  id="join-room-code"
                  type="text"
                  maxLength={5}
                  value={roomCode}
                  onChange={(e) => setRoomCode(normalizeRoomCode(e.target.value).slice(0, 5))}
                  autoCapitalize="characters"
                  autoComplete="off"
                  spellCheck={false}
                  autoFocus={!initialRoomCode}
                  aria-label={isMl ? 'റൂം കോഡ് (5-Digit Code)' : 'Room Code (5-Digit Code)'}
                  className="absolute inset-0 h-full w-full cursor-text opacity-0"
                />
              </div>
            </div>
          ) : null}

          <div>
            <label
              htmlFor="player-nickname"
              className="block text-xs font-extrabold uppercase tracking-wider text-[#1E2433]/75"
            >
              {isMl ? 'നിങ്ങളുടെ പേര് (Your Name)' : 'Your Name'}
            </label>
            <input
              id="player-nickname"
              type="text"
              maxLength={MAX_PLAYER_NAME_LENGTH}
              value={name}
              onChange={(e) => setName(sanitizeInputLive(e.target.value, MAX_PLAYER_NAME_LENGTH))}
              placeholder={isMl ? 'ഉദാ: അപ്പു, മീര...' : 'e.g. Appu, Meera...'}
              autoFocus={mode === 'create' || Boolean(initialRoomCode)}
              className="mt-1.5 min-h-[50px] w-full rounded-2xl border-2 border-[#1E2433]/25 bg-white px-4 py-3 text-base font-bold text-[#1E2433] outline-none transition focus:border-[#2E6F40]"
            />
          </div>

          {localError || error ? (
            <div className="rounded-xl border border-[#D95D39]/40 bg-[#FCECE7] px-3.5 py-2.5 text-xs font-semibold text-[#A63A1B]">
              {localError || error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={submitting || (mode === 'create' && roomCreateCooldownSec > 0)}
            className="btn-tactile flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] py-3.5 font-display text-lg font-bold text-white transition hover:bg-[#255b34] disabled:opacity-60"
          >
            {submitting
              ? isMl
                ? 'ഒരുങ്ങുന്നു...'
                : 'Loading...'
              : mode === 'create' && roomCreateCooldownSec > 0
                ? isMl
                  ? `കാത്തിരിക്കൂ (${roomCreateCooldownSec}s)`
                  : `Wait ${roomCreateCooldownSec}s...`
                : mode === 'join'
                  ? isMl
                    ? 'കയറാം'
                    : 'Join'
                  : isMl
                    ? 'റൂം തുടങ്ങാം'
                    : 'Create Room'}
            <ArrowRight className="h-5 w-5" />
          </button>

          {/* Small Collapsible Advanced Options Toggle */}
          <div className="pt-1 text-center">
            <button
              type="button"
              onClick={() => {
                sound.playPop();
                setShowAdvanced((v) => !v);
              }}
              className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold text-[#1D4E89] hover:bg-[#EEF4FB]"
            >
              {showAdvanced ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
              {isMl ? 'കൂടുതൽ ഓപ്ഷനുകൾ' : 'Advanced Options'}
            </button>
          </div>

          {showAdvanced ? (
            <div className="space-y-4 rounded-2xl border border-[#1E2433]/15 bg-[#FAF7F0] p-3.5">
              {/* Mode Switcher */}
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#1E2433]/15 bg-white p-1">
                <button
                  type="button"
                  onClick={() => {
                    sound.playPop();
                    clearError();
                    setLocalError(null);
                    setMode('create');
                  }}
                  className={`inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg py-1.5 font-display text-xs font-bold transition ${
                    mode === 'create'
                      ? 'bg-[#2E6F40] text-white'
                      : 'text-[#1E2433]/70'
                  }`}
                >
                  <Plus className="h-3.5 w-3.5" />
                  {ui.createRoom}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.playPop();
                    clearError();
                    setLocalError(null);
                    setMode('join');
                  }}
                  className={`inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg py-1.5 font-display text-xs font-bold transition ${
                    mode === 'join'
                      ? 'bg-[#1D4E89] text-white'
                      : 'text-[#1E2433]/70'
                  }`}
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  {ui.joinRoom}
                </button>
              </div>

              {/* Avatar Picker */}
              <div>
                <span className="block text-[11px] font-bold uppercase tracking-wider text-[#1E2433]/65">
                  {isMl ? 'അവതാർ' : 'Avatar'}
                </span>
                <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                  {AVATAR_OPTIONS.map((opt) => {
                    const selected = avatar === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          sound.playPop();
                          setAvatar(opt.id);
                        }}
                        className={`flex flex-col items-center rounded-xl border-2 p-2 text-center transition ${
                          selected
                            ? `${opt.bgClass} border-[#1E2433]`
                            : 'border-[#1E2433]/10 bg-white'
                        }`}
                      >
                        <span className="text-xl">{opt.emoji}</span>
                        <span className="mt-0.5 line-clamp-1 text-[10px] font-bold text-[#1E2433]">
                          {opt.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {mode === 'create' ? (
                <>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        sound.playPop();
                        setTablePreset('private');
                      }}
                      className={`flex min-h-[48px] flex-col items-center justify-center rounded-xl border-2 px-2 py-1.5 text-center text-[11px] font-bold ${
                        tablePreset === 'private'
                          ? 'border-[#1E2433] bg-white text-[#1E2433]'
                          : 'border-[#1E2433]/10 bg-white/60 text-[#1E2433]/65'
                      }`}
                    >
                      <Lock className="mb-0.5 h-3.5 w-3.5 text-[#D95D39]" />
                      Private
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sound.playPop();
                        setTablePreset('public-party');
                      }}
                      className={`flex min-h-[48px] flex-col items-center justify-center rounded-xl border-2 px-2 py-1.5 text-center text-[11px] font-bold ${
                        tablePreset === 'public-party'
                          ? 'border-[#1E2433] bg-[#E8F3EB] text-[#2E6F40]'
                          : 'border-[#1E2433]/10 bg-white/60 text-[#1E2433]/65'
                      }`}
                    >
                      <Globe className="mb-0.5 h-3.5 w-3.5 text-[#2E6F40]" />
                      Public 8P
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sound.playPop();
                        setTablePreset('public-1v1');
                      }}
                      className={`flex min-h-[48px] flex-col items-center justify-center rounded-xl border-2 px-2 py-1.5 text-center text-[11px] font-bold ${
                        tablePreset === 'public-1v1'
                          ? 'border-[#1E2433] bg-[#FCECE7] text-[#D95D39]'
                          : 'border-[#1E2433]/10 bg-white/60 text-[#1E2433]/65'
                      }`}
                    >
                      <Swords className="mb-0.5 h-3.5 w-3.5 text-[#D95D39]" />
                      1v1
                    </button>
                  </div>

                  {tablePreset !== 'private' ? (
                    <input
                      type="text"
                      maxLength={MAX_CUSTOM_ROOM_TITLE_LENGTH}
                      value={roomTitle}
                      onChange={(e) =>
                        setRoomTitle(sanitizeInputLive(e.target.value, MAX_CUSTOM_ROOM_TITLE_LENGTH))
                      }
                      placeholder="Optional Room Name..."
                      className="min-h-[42px] w-full rounded-xl border border-[#1E2433]/20 bg-white px-3 text-xs font-semibold text-[#1E2433] outline-none"
                    />
                  ) : null}

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleQuick1v1}
                      disabled={submitting || roomCreateCooldownSec > 0}
                      className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-[#D95D39]/40 bg-[#FCECE7] px-2.5 text-[11px] font-extrabold text-[#D95D39] disabled:opacity-55"
                    >
                      <Zap className="h-3 w-3 fill-current" />
                      {ui.quick1v1Match}
                    </button>
                    {onSwitchToAi ? (
                      <button
                        type="button"
                        onClick={() => {
                          sound.playPop();
                          onClose();
                          onSwitchToAi(initialGameId);
                        }}
                        className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-[#9B6B0D]/35 bg-[#FDF5E2] px-2.5 text-[11px] font-extrabold text-[#9B6B0D]"
                      >
                        <Bot className="h-3 w-3" />
                        {ui.playWithAi}
                      </button>
                    ) : null}
                  </div>
                </>
              ) : null}
            </div>
          ) : null}
        </form>
      </motion.div>
    </div>
  );
}
