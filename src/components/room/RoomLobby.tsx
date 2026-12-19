import {
  Bot,
  Check,
  Copy,
  Crown,
  Edit3,
  Gamepad2,
  Globe,
  HelpCircle,
  Link2,
  Lock,
  LogOut,
  Plus,
  QrCode,
  Search,
  Share2,
  Trash2,
  Unlock,
  UserX,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { GAMES_REGISTRY, getGameById } from '../../config/gamesRegistry';
import { useRoom } from '../../context/RoomContext';
import { useSettings } from '../../context/SettingsContext';
import { useSound } from '../../context/SoundContext';
import type { AvatarId } from '../../types/room';
import { AVATAR_OPTIONS } from '../../utils/avatars';
import { getUiText } from '../../utils/i18n';
import { buildInviteUrl, isLocalRoomCode } from '../../utils/roomCode';
import { MAX_PLAYER_NAME_LENGTH, sanitizeInputLive } from '../../utils/sanitize';
import { AvatarBadge } from '../common/AvatarBadge';
import { GameRulesModal } from '../hub/GameRulesModal';
import { MiniChat } from './MiniChat';
import { QrInviteModal } from './QrInviteModal';
import { ReactionBar } from './ReactionBar';
import { ScoreboardDrawer } from './ScoreboardDrawer';

export function RoomLobby() {
  const {
    room,
    playersList,
    profile,
    isHost,
    syncMode,
    kickPlayer,
    changeGame,
    addDemoBot,
    removeDemoBot,
    toggleRoomVisibility,
    toggleRoomLock,
    updateProfile,
    leaveRoom,
    setRoomStatus,
  } = useRoom();
  const { sound } = useSound();
  const { settings, updateSettings } = useSettings();
  const navigate = useNavigate();

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [gameSearch, setGameSearch] = useState('');
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [draftName, setDraftName] = useState(profile.name);
  const [draftAvatar, setDraftAvatar] = useState<AvatarId>(profile.avatar);

  if (!room) return null;

  const ui = getUiText(settings.language);
  const isMl = settings.language === 'ml';
  const maxPlayers = room.maxPlayers ?? 8;

  const activeGame = getGameById(room.gameId) ?? GAMES_REGISTRY[0];
  const liveGames = GAMES_REGISTRY.filter((g) => g.status === 'live');
  const filteredLiveGames = liveGames.filter((g) => {
    const q = gameSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      g.title.toLowerCase().includes(q) ||
      g.malayalamTitle.toLowerCase().includes(q) ||
      g.category.toLowerCase().includes(q)
    );
  });
  const SetupComponent = activeGame.setupComponent;

  const copyCode = async () => {
    sound.playPop();
    await navigator.clipboard?.writeText(room.code).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const copyInviteLink = async () => {
    sound.playPop();
    await navigator.clipboard?.writeText(buildInviteUrl(room.code)).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const buildWhatsAppMessage = () =>
    `${activeGame.title} — ഒരു കൈ നോക്കിയാലോ? ✨\nറൂം കോഡ്: ${room.code} | Matrix Games\nJoin: https://matrix-games-one.vercel.app/room/${room.code}`;

  const shareOnWhatsApp = () => {
    sound.playPop();
    const msg = buildWhatsAppMessage();
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  const handleLeave = async () => {
    sound.playPop();
    await leaveRoom();
    navigate('/');
  };

  return (
    <div className="space-y-5">
      {/* Room Header & Invite Strip */}
      <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 shadow-[0_6px_0_#1E2433] sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#E8F3EB] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#2E6F40]">
                Matrix Games Room
              </span>
              {isHost ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      sound.playPop();
                      toggleRoomVisibility(room.visibility === 'public' ? 'private' : 'public');
                    }}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition ${
                      room.visibility === 'public'
                        ? 'border-[#2E6F40]/40 bg-[#E8F3EB] text-[#2E6F40] hover:bg-[#d6ebdc]'
                        : 'border-[#D95D39]/35 bg-[#FCECE7] text-[#D95D39] hover:bg-[#f9ded6]'
                    }`}
                  >
                    {room.visibility === 'public' ? (
                      <>
                        <Globe className="h-3 w-3" />
                        Public
                      </>
                    ) : (
                      <>
                        <Lock className="h-3 w-3" />
                        Private
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    data-testid="room-lock-toggle"
                    onClick={() => {
                      sound.playPop();
                      void toggleRoomLock(!room.locked);
                    }}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition ${
                      room.locked
                        ? 'border-[#D95D39] bg-[#FCECE7] text-[#D95D39]'
                        : 'border-[#1E2433]/20 bg-[#FAF7F0] text-[#1E2433]/75'
                    }`}
                  >
                    {room.locked ? (
                      <>
                        <Lock className="h-3 w-3" />
                        Locked 🔒
                      </>
                    ) : (
                      <>
                        <Unlock className="h-3 w-3" />
                        Open
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    data-testid="bot-difficulty-pill"
                    onClick={() => {
                      sound.playPop();
                      updateSettings({
                        botDifficulty: settings.botDifficulty === 'pro' ? 'easy' : 'pro',
                      });
                    }}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition ${
                      settings.botDifficulty === 'pro'
                        ? 'border-[#D95D39]/40 bg-[#FCECE7] text-[#D95D39]'
                        : 'border-[#2E6F40]/35 bg-[#E8F3EB] text-[#2E6F40]'
                    }`}
                  >
                    🤖 {settings.botDifficulty === 'pro' ? 'കില്ലാഡി Hard' : 'പാവം Easy'}
                  </button>
                </>
              ) : (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    room.visibility === 'public'
                      ? 'bg-[#E8F3EB] text-[#2E6F40]'
                      : 'bg-[#FCECE7] text-[#D95D39]'
                  }`}
                >
                  {room.visibility === 'public' ? (
                    <>
                      <Globe className="h-3 w-3" />
                      Public
                    </>
                  ) : (
                    <>
                      <Lock className="h-3 w-3" />
                      Private
                    </>
                  )}
                </span>
              )}
              <span className="text-xs font-semibold text-[#1E2433]/60">
                {isLocalRoomCode(room.code)
                  ? 'ഓഫ്‌ലൈൻ ലോക്കൽ റൂം (Local Room)'
                  : syncMode === 'firebase'
                    ? 'Live Cloud Sync'
                    : 'Local Multi-Tab Demo Mode'}
              </span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="room-code-copy-pill"
                onClick={copyCode}
                title="Tap to copy room code"
                className="inline-flex items-center gap-2 rounded-2xl border-2 border-[#1E2433]/15 bg-[#FAF7F0] px-3 py-1 transition hover:border-[#1D4E89] hover:bg-[#E7F0FA]/50 active:scale-95"
              >
                <span className="font-display text-2xl font-bold tracking-[0.14em] text-[#1D4E89] sm:text-3xl">
                  {room.code}
                </span>
                {copiedCode ? (
                  <Check className="h-4 w-4 text-[#2E6F40]" />
                ) : (
                  <Copy className="h-4 w-4 text-[#1E2433]/60" />
                )}
              </button>

              <button
                type="button"
                data-testid="open-qr-btn"
                onClick={() => {
                  sound.playPop();
                  setShowQrModal(true);
                }}
                title="Show QR Code"
                aria-label="Show Room QR Code"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#1E2433]/15 bg-[#FAF7F0] text-[#1D4E89] transition hover:border-[#1D4E89] hover:bg-[#E7F0FA]"
              >
                <QrCode className="h-5 w-5" />
              </button>

              {copiedCode ? (
                <span
                  data-testid="copy-code-toast"
                  className="rounded-full bg-[#E8F3EB] px-2.5 py-1 text-[11px] font-bold text-[#2E6F40]"
                >
                  കോഡ് കോപ്പി ചെയ്തു! കൂട്ടുകാർക്ക് അയക്കൂ
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                sound.playPop();
                setShowRulesModal(true);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#1D4E89]/30 bg-[#EEF4FB] px-3 py-2 text-xs font-bold text-[#1D4E89] hover:bg-[#dce9f9]"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              {ui.howToPlay}
            </button>

            <button
              type="button"
              data-testid="whatsapp-share-btn"
              data-whatsapp-text={buildWhatsAppMessage()}
              onClick={shareOnWhatsApp}
              className="btn-tactile inline-flex items-center gap-1.5 rounded-xl border-2 border-[#1E2433] bg-[#25D366] px-3.5 py-2 font-display text-xs font-bold text-[#1E2433] hover:bg-[#20bd5a] sm:text-sm"
            >
              <Share2 className="h-4 w-4" />
              WhatsApp
            </button>

            <button
              type="button"
              onClick={copyInviteLink}
              className="btn-tactile inline-flex items-center gap-1.5 rounded-xl border-2 border-[#1E2433] bg-[#FDF5E2] px-4 py-2 font-display text-sm font-bold text-[#1E2433] hover:bg-[#fae9c3]"
            >
              {copiedLink ? (
                <>
                  <Check className="h-4 w-4 text-[#2E6F40]" />
                  Invite Link Copied!
                </>
              ) : (
                <>
                  <Link2 className="h-4 w-4 text-[#D95D39]" />
                  {ui.copyInvite}
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleLeave}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#1E2433]/20 bg-[#FAF7F0] px-3.5 py-2 text-xs font-bold text-[#D95D39] hover:bg-[#FCECE7]"
            >
              <LogOut className="h-3.5 w-3.5" />
              {ui.leaveRoom}
            </button>
          </div>
        </div>

        {isLocalRoomCode(room.code) ? (
          <div className="mt-4 rounded-2xl border border-dashed border-[#2E6F40]/35 bg-[#E8F3EB]/55 px-4 py-2.5 text-xs text-[#1E2433]/80">
            <strong className="text-[#2E6F40]">ലോക്കൽ ബോട്ട് റൂം:</strong>{' '}
            ഈ റൂം പൂർണ്ണമായും നിങ്ങളുടെ ഫോണിൽ ഇന്റർനെറ്റ് ഇല്ലാതെ പ്രവർത്തിക്കുന്നു.
          </div>
        ) : syncMode === 'local-broadcast' ? (
          <div className="mt-4 rounded-2xl border border-dashed border-[#1D4E89]/30 bg-[#E7F0FA]/55 px-4 py-2.5 text-xs text-[#1E2433]/80">
            <strong className="text-[#1D4E89]">Invite Friends to Matrix Games:</strong>{' '}
            Share code <strong>{room.code}</strong> or open the Invite Link in new browser tabs to test real multiplayer, or click{' '}
            <strong>+ Add Practice Bot</strong> below to test 3–8 players right here!
          </div>
        ) : (
          <div className="mt-4 rounded-2xl border border-dashed border-[#2E6F40]/30 bg-[#E8F3EB]/55 px-4 py-2.5 text-xs text-[#1E2433]/80">
            <strong className="text-[#2E6F40]">Invite Friends to Matrix Games:</strong>{' '}
            Share code <strong>{room.code}</strong> or copy the one-click Invite Link so friends can join on mobile right away.
          </div>
        )}
      </div>

      {/* Main 2-Column Lobby Workspace */}
      <div className="grid gap-5 lg:grid-cols-[1.35fr_0.95fr]">
        <div className="space-y-5">
          {/* Seated Players Grid */}
          <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 shadow-[0_6px_0_rgba(30,36,51,0.12)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#1E2433]/15 pb-3">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[#1D4E89]" />
                <h2 className="font-display text-lg font-bold text-[#1E2433]">
                  Players at the Table ({playersList.length}/{maxPlayers})
                </h2>
              </div>

              {isHost && playersList.length < maxPlayers ? (
                <button
                  type="button"
                  onClick={() => {
                    sound.playPop();
                    addDemoBot();
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#2E6F40]/30 bg-[#E8F3EB] px-3 py-1.5 text-xs font-bold text-[#2E6F40] transition hover:bg-[#d8ebdd]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {ui.addBot}
                </button>
              ) : null}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {playersList.map((player) => {
                const isMe = player.id === profile.id;

                return (
                  <div
                    key={player.id}
                    className={`relative flex flex-col items-center rounded-2xl border-2 p-3 text-center ${
                      isMe
                        ? 'border-[#2E6F40] bg-[#E8F3EB]/45'
                        : 'border-[#1E2433]/15 bg-[#FAF7F0]'
                    }`}
                  >
                    {isMe ? (
                      <button
                        type="button"
                        data-testid="edit-lobby-profile-btn"
                        onClick={() => {
                          sound.playPop();
                          setDraftName(profile.name);
                          setDraftAvatar(profile.avatar);
                          setEditingProfile((v) => !v);
                        }}
                        title="Edit Name / Avatar"
                        aria-label="Edit Name or Avatar"
                        className="absolute right-2 top-2 rounded-lg border border-[#1E2433]/15 bg-white p-1 text-[#1D4E89] hover:bg-[#E7F0FA]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                    ) : null}

                    {player.isHost ? (
                      <span
                        title="Room Host"
                        className="absolute left-2 top-2 rounded-full bg-[#FDF5E2] p-1 text-[#9B6B0D]"
                      >
                        <Crown className="h-3.5 w-3.5" />
                      </span>
                    ) : null}

                    {player.isBot ? (
                      <span
                        title="Practice Bot"
                        className="absolute left-2 top-2 rounded-full bg-[#E7F0FA] p-1 text-[#1D4E89]"
                      >
                        <Bot className="h-3.5 w-3.5" />
                      </span>
                    ) : null}

                    {isHost && !isMe ? (
                      <button
                        type="button"
                        onClick={() => {
                          sound.playPop();
                          if (player.isBot) {
                            removeDemoBot(player.id);
                          } else {
                            kickPlayer(player.id);
                          }
                        }}
                        title={player.isBot ? 'Remove bot' : 'Kick player'}
                        className="absolute right-2 top-2 rounded-lg p-1 text-[#1E2433]/40 transition hover:bg-[#FCECE7] hover:text-[#D95D39]"
                      >
                        {player.isBot ? (
                          <Trash2 className="h-3.5 w-3.5" />
                        ) : (
                          <UserX className="h-3.5 w-3.5" />
                        )}
                      </button>
                    ) : null}

                    <AvatarBadge avatar={player.avatar} size="md" className="mt-2" />
                    <p className="mt-2 line-clamp-1 font-display text-sm font-bold text-[#1E2433]">
                      {player.name}
                    </p>
                    <span className="text-[11px] font-bold text-[#2E6F40]">
                      {isMe
                        ? '✅ Ready (You)'
                        : player.isHost
                          ? '✅ Host'
                          : player.isBot
                            ? '🤖 Bot'
                            : '✅ Ready'}
                    </span>
                  </div>
                );
              })}

              {/* Empty chairs up to 8 */}
              {Array.from({ length: Math.max(0, 8 - playersList.length) }).map((_, i) => (
                <div
                  key={`empty-${i}`}
                  className="flex min-h-[116px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#1E2433]/15 bg-[#FAF7F0]/40 p-3 text-center text-[#1E2433]/35"
                >
                  <span className="text-xl">🪑</span>
                  <span className="mt-1 text-[11px] font-semibold">Open Seat</span>
                </div>
              ))}
            </div>

            {editingProfile ? (
              <div className="mt-4 rounded-2xl border-2 border-[#1E2433] bg-[#FFF4CE]/55 p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-bold text-[#1E2433]">
                    പേരും അവതാറും മാറ്റൂ (Edit Profile)
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditingProfile(false)}
                    className="text-xs font-bold text-[#D95D39]"
                  >
                    Close
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={MAX_PLAYER_NAME_LENGTH}
                    value={draftName}
                    onChange={(e) =>
                      setDraftName(sanitizeInputLive(e.target.value, MAX_PLAYER_NAME_LENGTH))
                    }
                    className="min-h-[42px] flex-1 rounded-xl border-2 border-[#1E2433]/20 bg-white px-3 text-sm font-bold text-[#1E2433]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      sound.playPop();
                      updateProfile(draftName, draftAvatar);
                      setEditingProfile(false);
                    }}
                    className="rounded-xl border-2 border-[#1E2433] bg-[#2E6F40] px-4 text-xs font-bold text-white"
                  >
                    Save
                  </button>
                </div>
                <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-12">
                  {AVATAR_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        sound.playPop();
                        setDraftAvatar(opt.id);
                      }}
                      className={`flex items-center justify-center rounded-xl border-2 p-1 ${
                        draftAvatar === opt.id
                          ? 'border-[#1E2433] bg-white shadow-xs'
                          : 'border-transparent bg-white/50'
                      }`}
                    >
                      <AvatarBadge avatar={opt.id} size="sm" />
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          {/* Host Game Switcher (plug-and-play across all 12 live games) */}
          {liveGames.length > 1 ? (
            <div className="rounded-3xl border-2 border-[#1E2433]/15 bg-[#FFFDF8] p-4 shadow-xs">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/65">
                  <Gamepad2 className="h-4 w-4 text-[#2E6F40]" />
                  {isHost ? 'Switch Live Game (Keep Room & Friends)' : 'Selected Game'}
                </span>
                <span className="rounded-full bg-[#E8F3EB] px-2.5 py-0.5 text-[11px] font-bold text-[#2E6F40]">
                  {liveGames.length} Live Games
                </span>
              </div>

              {isHost ? (
                <div className="relative mb-3">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#1E2433]/45" />
                  <input
                    type="text"
                    value={gameSearch}
                    onChange={(e) => setGameSearch(e.target.value)}
                    placeholder="Filter games in lobby..."
                    className="min-h-[40px] w-full rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] pl-9 pr-3 text-xs font-semibold text-[#1E2433] outline-none focus:border-[#2E6F40] focus:bg-white"
                  />
                </div>
              ) : null}

              <div className="grid max-h-72 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                {filteredLiveGames.map((g) => {
                  const selected = room.gameId === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      disabled={!isHost}
                      onClick={() => {
                        if (!selected) {
                          sound.playPop();
                          changeGame(g.id);
                        }
                      }}
                      className={`flex min-h-[52px] items-center gap-2.5 rounded-2xl border-2 px-3.5 py-2 text-left transition ${
                        selected
                          ? 'border-[#1E2433] bg-[#E8F3EB] text-[#1E2433] shadow-[0_3px_0_#1E2433]'
                          : 'border-[#1E2433]/12 bg-[#FAF7F0] text-[#1E2433]/75 hover:border-[#1E2433]/35'
                      } disabled:cursor-default`}
                    >
                      <span className="text-xl">{g.icon}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-display text-sm font-bold">
                          {isMl ? g.malayalamTitle : g.title}
                        </p>
                        <p className="truncate text-[10px] font-semibold opacity-70">
                          {g.minPlayers}–{g.maxPlayers}P &bull; {g.category}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* Game-specific Rules & Start Panel */}
          {SetupComponent ? (
            <SetupComponent />
          ) : (
            <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5">
              <h3 className="font-display text-lg font-bold text-[#1E2433]">
                {activeGame.icon} {activeGame.title}
              </h3>
              <p className="mt-1 text-sm text-[#1E2433]/75">{activeGame.description}</p>
              {isHost ? (
                <button
                  type="button"
                  onClick={() => setRoomStatus('playing')}
                  className="btn-tactile mt-4 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] px-6 py-3 font-display text-sm font-bold text-white"
                >
                  Start Match
                </button>
              ) : null}
            </div>
          )}

          <ReactionBar />
        </div>

        <aside className="space-y-4">
          <ScoreboardDrawer />
          <MiniChat />
        </aside>
      </div>
      <GameRulesModal
        game={showRulesModal ? activeGame : null}
        onClose={() => setShowRulesModal(false)}
      />
      <QrInviteModal
        isOpen={showQrModal}
        roomCode={room.code}
        inviteUrl={`https://matrix-games-one.vercel.app/room/${room.code}`}
        onClose={() => setShowQrModal(false)}
      />
    </div>
  );
}
