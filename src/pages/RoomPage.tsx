import { CheckCircle2, HelpCircle, LogOut, Minimize2, Settings } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AvatarBadge } from '../components/common/AvatarBadge';
import { GameRulesModal } from '../components/hub/GameRulesModal';
import { GameErrorBoundary } from '../components/room/GameErrorBoundary';
import { GameStatusBanner } from '../components/room/GameStatusBanner';
import { PostMatchRetentionBar } from '../components/room/PostMatchRetentionBar';
import { RoomLobby } from '../components/room/RoomLobby';
import { GAMES_REGISTRY, getGameById } from '../config/gamesRegistry';
import { useRoom } from '../context/RoomContext';
import { useSettings } from '../context/SettingsContext';
import { useSound } from '../context/SoundContext';
import { recordVisitorOnce } from '../services/communityService';
import { syncEngine } from '../services/syncEngine';
import type { AvatarId } from '../types/room';
import { AVATAR_OPTIONS } from '../utils/avatars';
import { exitGameFullscreen, requestGameFullscreen } from '../utils/fullscreen';
import { getUiText } from '../utils/i18n';
import { normalizeRoomCode } from '../utils/roomCode';
import {
  MAX_PLAYER_NAME_LENGTH,
  sanitizeInputLive,
  sanitizePlayerName,
} from '../utils/sanitize';

const FINAL_PODIUM_GAMES = new Set([
  'anjamkallu',
  'ashtapadam',
  'bingo',
  'bumper-arena',
  'dominoes',
  'flappy-race',
  'fruit-slice',
  'hangman-rescue',
  'ink-blob-io',
  'kallan-aaru',
  'kallanum-policeum',
  'kattakali',
  'lane-runner',
  'memory-flip',
  'name-place-animal-thing',
  'oru-card',
  'pambum-koniyum',
  'pattern-echo',
  'quick-math',
  'quiz-clash',
  'rps-royale',
  'slide-puzzle',
  'snake-battle',
  'sos-notebook',
  'tambola',
  'thayam-sprint',
  'tile-2048-duel',
  'tower-stacker',
  'varayum-oohavum',
  'whack-mole',
  'word-chain',
  'word-search-race',
  'wordle-duel',
]);

export function RoomPage() {
  const { roomCode: rawParam } = useParams<{ roomCode: string }>();
  const navigate = useNavigate();
  const code = normalizeRoomCode(rawParam || '');

  const { room, profile, updateProfile, joinRoom, leaveRoom, mutateRoomState } = useRoom();
  const { settings, openSettings } = useSettings();
  const { sound } = useSound();

  const [checking, setChecking] = useState(true);
  const [roomExists, setRoomExists] = useState(true);
  const [needsProfileModal, setNeedsProfileModal] = useState(false);
  const [inlineName, setInlineName] = useState('');
  const [inlineAvatar, setInlineAvatar] = useState<AvatarId>(profile.avatar || 'mundu');
  const [joiningSeat, setJoiningSeat] = useState(false);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [showStartedFlash, setShowStartedFlash] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const prevStatusRef = useRef<string | null>(null);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    onFsChange();
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      exitGameFullscreen();
    };
  }, []);

  const ui = getUiText(settings.language);
  const isMl = settings.language === 'ml';

  // Keep mobile screen awake automatically while inside an active room
  useEffect(() => {
    let sentinel: { release: () => Promise<void> } | null = null;
    let active = true;

    const requestLock = async () => {
      if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
      try {
        const lock = await (
          navigator as Navigator & {
            wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
          }
        ).wakeLock?.request('screen');
        if (active && lock) sentinel = lock;
        else if (lock) await lock.release().catch(() => {});
      } catch {
        // Ignore unsupported/power-save denials
      }
    };

    const onVis = () => {
      if (document.visibilityState === 'visible') void requestLock();
    };

    void requestLock();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVis);
      void sentinel?.release().catch(() => {});
    };
  }, []);

  const gsMeta = room?.gameState as
    | { phase?: string; roundNumber?: number; round?: number }
    | null
    | undefined;
  const gsPhase = gsMeta?.phase;
  const gsRound = gsMeta?.roundNumber ?? gsMeta?.round;

  // Auto-scroll to top whenever entering a room, starting a game, or transitioning rounds/phases
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [room?.code, room?.status, room?.gameId, gsPhase, gsRound]);

  // Show celebratory 2.5s "Game Started!" banner when room transitions into playing
  useEffect(() => {
    const currStatus = room?.status ?? null;
    if (currStatus === 'playing' && prevStatusRef.current !== 'playing') {
      setShowStartedFlash(true);
      const t = setTimeout(() => setShowStartedFlash(false), 2500);
      prevStatusRef.current = currStatus;
      return () => clearTimeout(t);
    }
    prevStatusRef.current = currStatus;
  }, [room?.status]);

  const hasMySlot = Boolean(room?.code === code && room.players?.[profile.id]);

  useEffect(() => {
    let active = true;

    async function checkAndJoin() {
      if (!code) {
        if (active) {
          setRoomExists(false);
          setChecking(false);
        }
        return;
      }

      const savedName = (
        profile.name ||
        (typeof localStorage !== 'undefined' ? localStorage.getItem('matrix_player_name') : '') ||
        ''
      ).trim();

      if (room?.code === code && hasMySlot) {
        if (active) {
          setRoomExists(true);
          setNeedsProfileModal(false);
          setChecking(false);
        }
        return;
      }

      const found = room?.code === code ? room : await syncEngine.getRoom(code);
      if (!active) return;

      if (!found) {
        setRoomExists(false);
        setChecking(false);
        return;
      }

      setRoomExists(true);

      if (savedName) {
        const ok = await joinRoom(code);
        if (active) {
          setNeedsProfileModal(!ok && !found.locked);
          setChecking(false);
        }
      } else {
        setNeedsProfileModal(true);
        setChecking(false);
      }
    }

    void checkAndJoin();
    return () => {
      active = false;
    };
  }, [code, hasMySlot, joinRoom, profile.id, profile.name, room]);

  const handleInlineJoinSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (joiningSeat) return;
    const clean = sanitizePlayerName(inlineName, 'ചങ്ങാതി');
    setJoiningSeat(true);
    sound.playCatchSuccess();
    try {
      const updated = updateProfile(clean, inlineAvatar);
      void recordVisitorOnce(clean, inlineAvatar);
      const ok = await joinRoom(code, updated);
      if (ok) {
        setNeedsProfileModal(false);
      }
    } finally {
      setJoiningSeat(false);
    }
  };

  if (checking) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-16 text-center">
        <div className="inline-flex flex-col items-center rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] px-8 py-6 shadow-[0_6px_0_#1E2433]">
          <span className="text-3xl animate-bounce">📜</span>
          <p className="font-display mt-2 text-lg font-bold text-[#1E2433]">
            Opening Room {code}...
          </p>
        </div>
      </main>
    );
  }

  if (!roomExists) {
    return (
      <main className="mx-auto max-w-lg px-4 py-14 text-center">
        <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-7 shadow-[0_8px_0_#1E2433]">
          <span className="text-4xl">🕵️</span>
          <h1 className="font-display mt-3 text-2xl font-bold text-[#1E2433]">
            Room {code || '???'} Not Found
          </h1>
          <p className="mt-2 text-sm text-[#1E2433]/70">
            This room may have closed or the code has a typo. Note that in Local Multi-Tab Demo Mode, rooms live inside your browser across tabs on the same device.
          </p>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="btn-tactile mt-5 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] px-6 py-3 font-display text-sm font-bold text-white"
          >
            Back to Matrix Games Hub
          </button>
        </div>
      </main>
    );
  }

  if (needsProfileModal || !room || !hasMySlot) {
    return (
      <main className="mx-auto max-w-md px-4 py-8">
        <form
          data-testid="room-inline-join"
          onSubmit={handleInlineJoinSubmit}
          className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 shadow-[0_8px_0_#1E2433]"
        >
          <div className="text-center">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F3EB] px-3 py-1 text-xs font-bold text-[#2E6F40]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Room {code}
            </span>
            <h1 className="font-display mt-2 text-xl font-bold text-[#1E2433]">
              കയറാൻ നിങ്ങളുടെ പേര് നൽകൂ!
            </h1>
            <p className="mt-0.5 text-xs font-medium text-[#1E2433]/65">
              Enter your name &amp; pick an avatar to claim your seat in Room {code}.
            </p>
          </div>

          <div className="mt-4">
            <label htmlFor="inline-join-name" className="block text-xs font-bold text-[#1E2433]/75">
              നിങ്ങളുടെ പേര് (Your Name)
            </label>
            <input
              id="inline-join-name"
              data-testid="inline-join-name"
              type="text"
              maxLength={MAX_PLAYER_NAME_LENGTH}
              required
              autoFocus
              value={inlineName}
              onChange={(e) =>
                setInlineName(sanitizeInputLive(e.target.value, MAX_PLAYER_NAME_LENGTH))
              }
              placeholder="ഉദാ: റാഫി / Rafi"
              className="mt-1 min-h-[46px] w-full rounded-2xl border-2 border-[#1E2433]/20 bg-[#FAF7F0] px-3.5 text-sm font-bold text-[#1E2433] outline-none focus:border-[#2E6F40] focus:bg-white"
            />
          </div>

          <div className="mt-4 grid grid-cols-4 gap-2">
            {AVATAR_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  sound.playPop();
                  setInlineAvatar(opt.id);
                }}
                className={`flex flex-col items-center gap-1 rounded-2xl border-2 p-2 transition ${
                  inlineAvatar === opt.id
                    ? 'border-[#1E2433] bg-[#FFF4CE] shadow-[0_2px_0_#1E2433]'
                    : 'border-[#1E2433]/15 bg-[#FAF7F0]'
                }`}
              >
                <AvatarBadge avatar={opt.id} size="sm" />
                <span className="line-clamp-1 text-[10px] font-bold text-[#1E2433]">
                  {opt.malayalamHint}
                </span>
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={joiningSeat}
            data-testid="inline-join-submit"
            className="btn-tactile mt-5 flex min-h-[48px] w-full items-center justify-center rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] font-display text-base font-bold text-white hover:bg-[#255b34]"
          >
            {joiningSeat ? 'Joining...' : '✅ റൂമിൽ കയറാം (Join Seat)'}
          </button>
        </form>
      </main>
    );
  }

  const activeGame = getGameById(room.gameId) ?? GAMES_REGISTRY[0];
  const GameComponent = activeGame.component;

  return (
    <main className="mx-auto max-w-6xl px-2 py-2 sm:px-6 sm:py-4">
      {room.status === 'playing' && (
        <>
          <div className="mb-2 flex items-center justify-between gap-2 rounded-2xl border border-[#1E2433]/15 bg-[#FFFDF8] px-3 py-1.5 shadow-xs">
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="text-base">{activeGame.icon}</span>
              <span className="truncate font-display text-xs font-bold text-[#1E2433] sm:text-sm">
                {isMl ? activeGame.malayalamTitle : activeGame.title}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                data-testid="room-rules-btn"
                aria-label={ui.howToPlay}
                onClick={() => {
                  sound.playPop();
                  setShowRulesModal(true);
                }}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#1D4E89]/30 bg-[#EEF4FB] px-2 py-1 text-[11px] font-bold text-[#1D4E89] transition hover:bg-[#dce9f9]"
              >
                <HelpCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{isMl ? 'നിയമം' : 'Rules'}</span>
              </button>
              <button
                type="button"
                data-testid="room-settings-btn"
                onClick={() => {
                  sound.playPop();
                  openSettings();
                }}
                aria-label={ui.settings}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] px-2 py-1 text-[11px] font-bold text-[#1E2433] transition hover:bg-[#f0e8d8]"
              >
                <Settings className="h-3.5 w-3.5 shrink-0" />
                <span>{isMl ? 'സെറ്റ്' : 'Set'}</span>
              </button>
              <button
                type="button"
                data-testid="room-fullscreen-btn"
                aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                onClick={() => {
                  sound.playPop();
                  if (document.fullscreenElement) {
                    exitGameFullscreen();
                  } else {
                    requestGameFullscreen();
                  }
                }}
                className="inline-flex min-h-[34px] items-center justify-center rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] px-2 py-1 text-xs font-bold text-[#1E2433] transition hover:bg-[#f0e8d8]"
              >
                {isFullscreen ? (
                  <Minimize2 className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <span className="text-sm leading-none" aria-hidden="true">
                    ⛶
                  </span>
                )}
              </button>
              <button
                type="button"
                data-testid="room-leave-btn"
                onClick={async () => {
                  sound.playPop();
                  exitGameFullscreen();
                  await leaveRoom();
                  navigate('/');
                }}
                aria-label={ui.leaveRoom}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#D95D39]/30 bg-[#FCECE7] px-2 py-1 text-[11px] font-bold text-[#D95D39] transition hover:bg-[#f9ded6]"
              >
                <LogOut className="h-3.5 w-3.5 shrink-0" />
                <span>{ui.leaveRoom}</span>
              </button>
            </div>
          </div>

          <GameStatusBanner
            room={room}
            myId={profile.id}
            showGameStartedFlash={showStartedFlash}
          />
        </>
      )}

      {room.status === 'playing' && GameComponent ? (
        <GameErrorBoundary
          key={`${room.code}:${room.gameId}`}
          isMl={isMl}
          onBackToLobby={() => {
            mutateRoomState((curr) => ({
              ...curr,
              status: 'lobby',
              gameState: null,
            }));
          }}
          onLeaveRoom={async () => {
            await leaveRoom();
            navigate('/');
          }}
        >
          <GameComponent roomCode={room.code} />
          {!FINAL_PODIUM_GAMES.has(room.gameId) &&
          (gsPhase === 'podium' ||
            gsPhase === 'finished' ||
            gsPhase === 'match-win' ||
            gsPhase === 'match-summary') ? (
            <div className="mt-4 rounded-3xl border-2 border-[#1E2433]/15 bg-[#FFFDF8] p-4 shadow-xs">
              <PostMatchRetentionBar includePlayAgain={false} />
            </div>
          ) : null}
        </GameErrorBoundary>
      ) : (
        <RoomLobby />
      )}

      <GameRulesModal
        game={showRulesModal ? activeGame : null}
        onClose={() => setShowRulesModal(false)}
      />
    </main>
  );
}
