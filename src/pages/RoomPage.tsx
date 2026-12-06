import { HelpCircle, LogOut, Settings } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { GameRulesModal } from '../components/hub/GameRulesModal';
import { JoinCreateModal } from '../components/hub/JoinCreateModal';
import { GameErrorBoundary } from '../components/room/GameErrorBoundary';
import { GameStatusBanner } from '../components/room/GameStatusBanner';
import { RoomLobby } from '../components/room/RoomLobby';
import { GAMES_REGISTRY, getGameById } from '../config/gamesRegistry';
import { useRoom } from '../context/RoomContext';
import { useSettings } from '../context/SettingsContext';
import { useSound } from '../context/SoundContext';
import { syncEngine } from '../services/syncEngine';
import { getUiText } from '../utils/i18n';
import { normalizeRoomCode } from '../utils/roomCode';

export function RoomPage() {
  const { roomCode: rawParam } = useParams<{ roomCode: string }>();
  const navigate = useNavigate();
  const code = normalizeRoomCode(rawParam || '');

  const { room, profile, joinRoom, leaveRoom, mutateRoomState } = useRoom();
  const { settings, openSettings } = useSettings();
  const { sound } = useSound();

  const [checking, setChecking] = useState(true);
  const [roomExists, setRoomExists] = useState(true);
  const [needsProfileModal, setNeedsProfileModal] = useState(false);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [showStartedFlash, setShowStartedFlash] = useState(false);
  const prevStatusRef = useRef<string | null>(null);

  const ui = getUiText(settings.language);
  const isMl = settings.language === 'ml';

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

      if (room?.code === code) {
        if (active) {
          setRoomExists(true);
          setNeedsProfileModal(false);
          setChecking(false);
        }
        return;
      }

      const found = await syncEngine.getRoom(code);
      if (!active) return;

      if (!found) {
        setRoomExists(false);
        setChecking(false);
        return;
      }

      setRoomExists(true);

      if (profile.name.trim()) {
        const ok = await joinRoom(code);
        if (active) {
          setNeedsProfileModal(!ok);
          setChecking(false);
        }
      } else {
        setNeedsProfileModal(true);
        setChecking(false);
      }
    }

    checkAndJoin();
    return () => {
      active = false;
    };
  }, [code, joinRoom, profile.name, room?.code]);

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

  if (needsProfileModal || !room) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-10">
        <JoinCreateModal
          isOpen
          initialMode="join"
          initialGameId={GAMES_REGISTRY[0].id}
          initialRoomCode={code}
          onClose={() => navigate('/')}
          onEnteredRoom={(joinedCode) => {
            setNeedsProfileModal(false);
            if (joinedCode !== code) {
              navigate(`/room/${joinedCode}`);
            }
          }}
        />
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
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  sound.playPop();
                  setShowRulesModal(true);
                }}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#1D4E89]/30 bg-[#EEF4FB] px-2.5 py-1 text-[11px] font-bold text-[#1D4E89] transition hover:bg-[#dce9f9]"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{ui.howToPlay}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.playPop();
                  openSettings();
                }}
                aria-label={ui.settings}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] px-2.5 py-1 text-[11px] font-bold text-[#1E2433] transition hover:bg-[#f0e8d8]"
              >
                <Settings className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{ui.settings}</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  sound.playPop();
                  await leaveRoom();
                  navigate('/');
                }}
                aria-label={ui.leaveRoom}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#D95D39]/30 bg-[#FCECE7] px-2.5 py-1 text-[11px] font-bold text-[#D95D39] transition hover:bg-[#f9ded6]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{ui.leaveRoom}</span>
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
