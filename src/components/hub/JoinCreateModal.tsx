import { motion } from 'framer-motion';
import {
  ArrowRight,
  Bot,
  Globe,
  KeyRound,
  Lock,
  Plus,
  Sparkles,
  Swords,
  X,
  Zap,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useRoom } from '../../context/RoomContext';
import { useSettings } from '../../context/SettingsContext';
import { useSound } from '../../context/SoundContext';
import type { AvatarId, RoomVisibility } from '../../types/room';
import { AVATAR_OPTIONS } from '../../utils/avatars';
import { getUiText } from '../../utils/i18n';
import { normalizeRoomCode } from '../../utils/roomCode';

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
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  if (!isOpen) return null;

  const isMl = settings.language === 'ml';
  const ui = getUiText(settings.language);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearError();

    const cleanName = name.trim();
    if (!cleanName) {
      setLocalError(
        isMl
          ? 'ആദ്യം ഒരു ചെല്ലപ്പേര് നൽകൂ (ഉദാ: അപ്പു, മീര, ഡിറ്റക്ടീവ്)'
          : 'Pick a fun nickname first (e.g. Appu, Meera, Detective)'
      );
      return;
    }

    setSubmitting(true);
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
        onEnteredRoom(code);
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
    setLocalError(null);
    clearError();
    const cleanName = name.trim() || 'Challenger';
    setSubmitting(true);
    sound.playPop();
    try {
      const updated = updateProfile(cleanName, avatar);
      const res = await quickMatch1v1(initialGameId, updated);
      onEnteredRoom(res.code);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E2433]/55 p-4 backdrop-blur-xs">
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 shadow-[0_10px_0_#1E2433] sm:p-7"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute right-4 top-4 rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] p-2 text-[#1E2433]/70 hover:text-[#1E2433]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#2E6F40]">
          <Sparkles className="h-3.5 w-3.5" />
          Zero-Login Instant Entry
        </div>
        <h2 className="font-display mt-1 text-2xl font-bold text-[#1E2433]">
          {mode === 'create'
            ? isMl
              ? 'പുതിയ റൂം തുടങ്ങാം'
              : 'Open a New Table'
            : isMl
              ? 'സുഹൃത്തുക്കളുടെ റൂമിൽ ചേരാം'
              : 'Join Friends’ Room'}
        </h2>
        <p className="text-xs text-[#1E2433]/65 sm:text-sm">
          {isMl
            ? 'ഒരു പേരും അവതാറും തിരഞ്ഞെടുത്ത് കളിയിലേക്ക് കടക്കൂ.'
            : 'Pick a nickname and a Kerala chit-avatar to jump right in.'}
        </p>

        {/* Mode Switcher */}
        <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl border border-[#1E2433]/15 bg-[#FAF7F0] p-1.5">
          <button
            type="button"
            onClick={() => {
              sound.playPop();
              clearError();
              setLocalError(null);
              setMode('create');
            }}
            className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl py-2 font-display text-sm font-bold transition ${
              mode === 'create'
                ? 'bg-[#2E6F40] text-white shadow-xs'
                : 'text-[#1E2433]/70 hover:text-[#1E2433]'
            }`}
          >
            <Plus className="h-4 w-4" />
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
            className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl py-2 font-display text-sm font-bold transition ${
              mode === 'join'
                ? 'bg-[#1D4E89] text-white shadow-xs'
                : 'text-[#1E2433]/70 hover:text-[#1E2433]'
            }`}
          >
            <KeyRound className="h-4 w-4" />
            {ui.joinRoom}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          <div>
            <label
              htmlFor="player-nickname"
              className="block text-xs font-bold uppercase tracking-wider text-[#1E2433]/70"
            >
              {isMl ? 'നിങ്ങളുടെ പേര് (Nickname)' : 'Your Nickname'}
            </label>
            <input
              id="player-nickname"
              type="text"
              maxLength={18}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. ChayaLover, Appu, Detective..."
              className="mt-1.5 w-full rounded-xl border-2 border-[#1E2433]/20 bg-white px-4 py-3 text-sm font-semibold text-[#1E2433] outline-none transition focus:border-[#2E6F40]"
              autoFocus
            />
          </div>

          <div>
            <span className="block text-xs font-bold uppercase tracking-wider text-[#1E2433]/70">
              {isMl ? 'അവതാർ തിരഞ്ഞെടുക്കൂ' : 'Choose Avatar'}
            </span>
            <div className="mt-2 grid grid-cols-4 gap-2">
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
                    className={`flex flex-col items-center rounded-2xl border-2 p-2.5 text-center transition ${
                      selected
                        ? `${opt.bgClass} border-[#1E2433] ring-2 ring-[#1E2433]/20 -translate-y-0.5`
                        : 'border-[#1E2433]/10 bg-[#FAF7F0]/70 hover:border-[#1E2433]/30'
                    }`}
                  >
                    <span className="text-2xl">{opt.emoji}</span>
                    <span className="mt-1 line-clamp-1 text-[11px] font-bold text-[#1E2433]">
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {mode === 'create' ? (
            <div className="space-y-3 rounded-2xl border border-[#1E2433]/15 bg-[#FAF7F0] p-3.5">
              <span className="block text-xs font-bold uppercase tracking-wider text-[#1E2433]/70">
                {isMl ? 'റൂം തരം തിരഞ്ഞെടുക്കൂ' : 'Room Type & Visibility'}
              </span>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => {
                    sound.playPop();
                    setTablePreset('private');
                  }}
                  className={`flex min-h-[56px] flex-col items-start justify-center rounded-xl border-2 px-3 py-2 text-left transition ${
                    tablePreset === 'private'
                      ? 'border-[#1E2433] bg-white text-[#1E2433] shadow-xs'
                      : 'border-[#1E2433]/10 bg-white/50 text-[#1E2433]/65'
                  }`}
                >
                  <span className="inline-flex items-center gap-1 font-display text-xs font-bold">
                    <Lock className="h-3.5 w-3.5 text-[#D95D39]" />
                    Private
                  </span>
                  <span className="text-[10px] opacity-75">Invite link/code</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    sound.playPop();
                    setTablePreset('public-party');
                  }}
                  className={`flex min-h-[56px] flex-col items-start justify-center rounded-xl border-2 px-3 py-2 text-left transition ${
                    tablePreset === 'public-party'
                      ? 'border-[#1E2433] bg-[#E8F3EB] text-[#2E6F40] shadow-xs'
                      : 'border-[#1E2433]/10 bg-white/50 text-[#1E2433]/65'
                  }`}
                >
                  <span className="inline-flex items-center gap-1 font-display text-xs font-bold">
                    <Globe className="h-3.5 w-3.5 text-[#2E6F40]" />
                    Public Party
                  </span>
                  <span className="text-[10px] opacity-75">Up to 8 players</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    sound.playPop();
                    setTablePreset('public-1v1');
                  }}
                  className={`flex min-h-[56px] flex-col items-start justify-center rounded-xl border-2 px-3 py-2 text-left transition ${
                    tablePreset === 'public-1v1'
                      ? 'border-[#1E2433] bg-[#FCECE7] text-[#D95D39] shadow-xs'
                      : 'border-[#1E2433]/10 bg-white/50 text-[#1E2433]/65'
                  }`}
                >
                  <span className="inline-flex items-center gap-1 font-display text-xs font-bold">
                    <Swords className="h-3.5 w-3.5 text-[#D95D39]" />
                    1v1 Public
                  </span>
                  <span className="text-[10px] opacity-75">Max 2 duelists</span>
                </button>
              </div>

              {tablePreset !== 'private' ? (
                <input
                  type="text"
                  maxLength={28}
                  value={roomTitle}
                  onChange={(e) => setRoomTitle(e.target.value)}
                  placeholder="Optional Room Name (e.g. Chaya Bench ☕)"
                  className="min-h-[44px] w-full rounded-xl border border-[#1E2433]/20 bg-white px-3.5 text-xs font-semibold text-[#1E2433] outline-none focus:border-[#2E6F40]"
                />
              ) : null}

              <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={handleQuick1v1}
                  disabled={submitting}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#D95D39]/40 bg-[#FCECE7] px-3 py-2 text-xs font-extrabold text-[#D95D39] transition hover:bg-[#f9ded6]"
                >
                  <Zap className="h-3.5 w-3.5 fill-current" />
                  {ui.quick1v1Match}
                </button>
                {onSwitchToAi && (
                  <button
                    type="button"
                    onClick={() => {
                      sound.playPop();
                      onClose();
                      onSwitchToAi(initialGameId);
                    }}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#9B6B0D]/35 bg-[#FDF5E2] px-3 py-2 text-xs font-extrabold text-[#9B6B0D] transition hover:bg-[#fae9c3]"
                  >
                    <Bot className="h-3.5 w-3.5" />
                    {ui.playWithAi}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div>
              <label
                htmlFor="join-room-code"
                className="block text-xs font-bold uppercase tracking-wider text-[#1E2433]/70"
              >
                {isMl ? '5-അക്ഷര റൂം കോഡ്' : '5-Character Room Code'}
              </label>
              <input
                id="join-room-code"
                type="text"
                maxLength={5}
                value={roomCode}
                onChange={(e) => setRoomCode(normalizeRoomCode(e.target.value))}
                placeholder="KRL88"
                className="mt-1.5 w-full rounded-xl border-2 border-[#1E2433]/20 bg-white px-4 py-3 text-center font-display text-xl font-bold uppercase tracking-[0.25em] text-[#1D4E89] outline-none transition focus:border-[#1D4E89]"
              />
            </div>
          )}

          {localError || error ? (
            <div className="rounded-xl border border-[#D95D39]/40 bg-[#FCECE7] px-3.5 py-2.5 text-xs font-semibold text-[#A63A1B]">
              {localError || error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className={`btn-tactile flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1E2433] py-3.5 font-display text-base font-bold text-white transition disabled:opacity-60 ${
              mode === 'create'
                ? 'bg-[#2E6F40] hover:bg-[#255b34]'
                : 'bg-[#1D4E89] hover:bg-[#173f6f]'
            }`}
          >
            {submitting
              ? isMl
                ? 'റൂം ഒരുങ്ങുന്നു...'
                : 'Setting up table...'
              : mode === 'create'
                ? isMl
                  ? 'റൂം തുടങ്ങി കോഡ് എടുക്കാം'
                  : 'Create Room & Get Code'
                : isMl
                  ? 'റൂമിൽ പ്രവേശിക്കാം'
                  : 'Enter Room'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </motion.div>
    </div>
  );
}
