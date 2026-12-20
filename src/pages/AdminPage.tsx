import {
  Bug,
  CheckCircle2,
  Clock,
  Filter,
  Gamepad2,
  Lock,
  Megaphone,
  MonitorSmartphone,
  ShieldAlert,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AvatarBadge } from '../components/common/AvatarBadge';
import { getGameById } from '../config/gamesRegistry';
import { useSound } from '../context/SoundContext';
import {
  countActiveOnlineVisitors,
  deleteBugReport,
  markBugReportFixed,
  publishAnnouncement,
  subscribeAnnouncement,
  subscribeBugReports,
  subscribeVisitors,
  type BugReportRecord,
  type VisitorRecord,
} from '../services/communityService';

const CONFIGURED_PIN = (import.meta.env.VITE_ADMIN_PIN as string | undefined)?.trim() || '';
const EXPECTED_PIN = CONFIGURED_PIN || (import.meta.env.PROD ? '' : '2122');

const MAX_PIN_ATTEMPTS = 5;
const PIN_LOCKOUT_MS = 30_000;
const ATTEMPTS_KEY = 'matrix_admin_attempts_v1';
const LOCK_UNTIL_KEY = 'matrix_admin_lock_until_v1';

function readStoredNumber(key: string): number {
  try {
    const raw = sessionStorage.getItem(key);
    const num = raw ? Number(raw) : 0;
    return Number.isFinite(num) && num > 0 ? num : 0;
  } catch {
    return 0;
  }
}

function writeStoredNumber(key: string, value: number) {
  try {
    if (value <= 0) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, String(value));
  } catch {
    // Ignore storage issues
  }
}

function verifyPasscode(input: string, expected: string): boolean {
  if (!expected) return false;
  const maxLen = Math.max(input.length, expected.length);
  let diff = input.length ^ expected.length;
  for (let i = 0; i < maxLen; i += 1) {
    const a = i < input.length ? input.charCodeAt(i) : 0;
    const b = i < expected.length ? expected.charCodeAt(i) : 0;
    diff |= a ^ b;
  }
  return diff === 0;
}

function isLegacyVisitor(v: VisitorRecord): boolean {
  return (v.totalTimeSeconds || 0) === 0 && Object.keys(v.gamesPlayed || {}).length === 0;
}

function formatPlayDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds || 0));
  if (safe >= 3600) {
    const hours = Math.floor(safe / 3600);
    const mins = Math.floor((safe % 3600) / 60);
    return `${hours}h ${mins}m`;
  }
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}m ${secs}s`;
}

function formatDetailedDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds || 0));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hours > 0) return `${hours}h ${mins}m ${secs}s`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

function formatLiveSessionDuration(elapsedMs: number): string {
  const safe = Math.max(0, Math.floor(elapsedMs / 1000));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const padSecs = String(secs).padStart(2, '0');
  if (hours > 0) {
    return `${hours}h ${String(mins).padStart(2, '0')}m ${padSecs}s`;
  }
  return `${mins}m ${padSecs}s`;
}

function VisitorDetailModal({
  visitor,
  onClose,
}: {
  visitor: VisitorRecord;
  onClose: () => void;
}) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const sessionStart = visitor.currentSessionStart ?? null;
  const hasLiveSession = Boolean(visitor.isOnline && sessionStart && sessionStart > 0);

  useEffect(() => {
    if (!hasLiveSession) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hasLiveSession]);

  return (
    <div
      data-testid="visitor-detail-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E2433]/55 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 shadow-[0_8px_0_#1E2433]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-dashed border-[#1E2433]/15 pb-3">
          <div className="flex min-w-0 items-center gap-3">
            <AvatarBadge avatar={visitor.avatar} size="md" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h3 className="truncate font-display text-lg font-bold text-[#1E2433]">
                  {visitor.name}
                </h3>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                    visitor.isOnline
                      ? 'bg-[#E8F3EB] text-[#2E6F40]'
                      : 'bg-[#1E2433]/10 text-[#1E2433]/60'
                  }`}
                >
                  {visitor.isOnline ? 'Online' : 'Offline'}
                </span>
              </div>
              <p
                title={visitor.id}
                className="font-mono text-[11px] font-semibold text-[#1E2433]/55"
              >
                UID: {shortenUid(visitor.id)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close player details"
            className="rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] p-1.5 text-[#1E2433]/70 hover:text-[#1E2433]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-2xl border border-[#1E2433]/10 bg-[#FAF7F0] p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#1E2433]/55">
              Total Time Played
            </p>
            <p className="mt-0.5 font-display text-base font-bold text-[#2E6F40]">
              {isLegacyVisitor(visitor)
                ? 'Legacy (—)'
                : formatDetailedDuration(visitor.totalTimeSeconds)}
            </p>
          </div>
          <div className="rounded-2xl border border-[#1E2433]/10 bg-[#FAF7F0] p-3">
            <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#1E2433]/55">
              {hasLiveSession ? (
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#2E6F40]" />
              ) : null}
              Current Session
            </p>
            <p
              data-testid="visitor-current-session"
              className={`mt-0.5 font-display text-base font-bold tabular-nums ${
                hasLiveSession ? 'text-[#2E6F40]' : 'text-[#1E2433]/55'
              }`}
            >
              {hasLiveSession && sessionStart
                ? formatLiveSessionDuration(nowMs - sessionStart)
                : visitor.isOnline
                  ? '—'
                  : 'Offline'}
            </p>
          </div>
          <div className="rounded-2xl border border-[#1E2433]/10 bg-[#FAF7F0] p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#1E2433]/55">
              First Seen
            </p>
            <p className="mt-0.5 font-semibold text-[#1E2433]">
              {new Date(visitor.firstSeen).toLocaleString()}
            </p>
          </div>
          <div className="rounded-2xl border border-[#1E2433]/10 bg-[#FAF7F0] p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#1E2433]/55">
              Last Seen
            </p>
            <p className="mt-0.5 font-semibold text-[#1D4E89]">
              {new Date(visitor.lastSeen).toLocaleString()}
            </p>
          </div>
        </div>

        <div className="mt-3 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#1E2433]/10 bg-[#FAF7F0] px-3 py-2.5">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#1E2433]/70">
              <Users className="h-3.5 w-3.5 text-[#1E2433]" />
              Total Visits
            </span>
            <span className="font-display font-bold text-[#1E2433]">
              {visitor.visitCount}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#1E2433]/10 bg-[#FAF7F0] px-3 py-2.5">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#1E2433]/70">
              <MonitorSmartphone className="h-3.5 w-3.5 text-[#1D4E89]" />
              Device Info
            </span>
            <span className="font-bold text-[#1E2433]">
              {visitor.device || 'Unknown'}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#1E2433]/10 bg-[#FAF7F0] px-3 py-2.5">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#1E2433]/70">
              <Gamepad2 className="h-3.5 w-3.5 text-[#2E6F40]" />
              Current Game
            </span>
            <span className="font-bold text-[#1E2433]">
              {visitor.isOnline && visitor.currentGame
                ? (() => {
                    const g = getGameById(visitor.currentGame);
                    return g ? `${g.icon} ${g.title}` : visitor.currentGame;
                  })()
                : 'Idle / In Hub'}
            </span>
          </div>

          <div className="rounded-2xl border border-[#1E2433]/10 bg-[#FAF7F0] p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#1E2433]/60">
              Games Played Breakdown
            </p>
            {Object.keys(visitor.gamesPlayed || {}).length === 0 ? (
              <p className="mt-1.5 text-[11px] font-medium text-[#1E2433]/55">
                No completed/started games recorded yet.
              </p>
            ) : (
              <div className="mt-2 max-h-40 space-y-1.5 overflow-y-auto pr-1">
                {Object.entries(visitor.gamesPlayed)
                  .sort((a, b) => b[1] - a[1])
                  .map(([gameId, count]) => {
                    const game = getGameById(gameId);
                    return (
                      <div
                        key={gameId}
                        className="flex items-center justify-between rounded-xl border border-[#1E2433]/10 bg-white px-2.5 py-1.5"
                      >
                        <span className="truncate font-semibold text-[#1E2433]">
                          {game ? `${game.icon} ${game.title}` : gameId}
                        </span>
                        <span className="shrink-0 rounded-full bg-[#E8F3EB] px-2 py-0.5 text-[10px] font-extrabold text-[#2E6F40]">
                          {count} play{count === 1 ? '' : 's'}
                        </span>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function shortenUid(uid: string): string {
  if (uid.length <= 14) return uid;
  return `${uid.slice(0, 6)}…${uid.slice(-4)}`;
}

function resolveFavoriteOrCurrentGame(v: VisitorRecord): {
  label: string;
  isPlayingNow: boolean;
} {
  if (v.isOnline && v.currentGame) {
    const game = getGameById(v.currentGame);
    return {
      label: game ? `${game.icon} ${game.title}` : v.currentGame,
      isPlayingNow: true,
    };
  }

  const entries = Object.entries(v.gamesPlayed || {});
  if (entries.length > 0) {
    entries.sort((a, b) => b[1] - a[1]);
    const [topId, topCount] = entries[0];
    const game = getGameById(topId);
    return {
      label: `${game ? `${game.icon} ${game.title}` : topId} (${topCount}×)`,
      isPlayingNow: false,
    };
  }

  return { label: 'Hub / None yet', isPlayingNow: false };
}

export function AdminPage() {
  const { sound } = useSound();
  const [pin, setPin] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [pinError, setPinError] = useState('');
  const [lockoutSec, setLockoutSec] = useState<number>(() => {
    const rem = readStoredNumber(LOCK_UNTIL_KEY) - Date.now();
    return rem > 0 ? Math.ceil(rem / 1000) : 0;
  });
  const [tab, setTab] = useState<'visitors' | 'bugs' | 'notice'>('visitors');

  const [visitors, setVisitors] = useState<VisitorRecord[]>([]);
  const [hideEmptyVisitors, setHideEmptyVisitors] = useState<boolean>(true);
  const [selectedVisitorId, setSelectedVisitorId] = useState<string | null>(null);
  const [bugs, setBugs] = useState<BugReportRecord[]>([]);
  const [newVisitorIds, setNewVisitorIds] = useState<Set<string>>(new Set());
  const [newBugIds, setNewBugIds] = useState<Set<string>>(new Set());
  const [noticeText, setNoticeText] = useState('');
  const [activeNotice, setActiveNotice] = useState<string>('');
  const [savedToast, setSavedToast] = useState('');

  const initVisitorsRef = useRef(false);
  const seenVisitorsRef = useRef<Set<string>>(new Set());
  const initBugsRef = useRef(false);
  const seenBugsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (lockoutSec <= 0) return;
    const timer = window.setInterval(() => {
      const rem = readStoredNumber(LOCK_UNTIL_KEY) - Date.now();
      if (rem <= 0) {
        writeStoredNumber(LOCK_UNTIL_KEY, 0);
        writeStoredNumber(ATTEMPTS_KEY, 0);
        setLockoutSec(0);
      } else {
        setLockoutSec(Math.ceil(rem / 1000));
      }
    }, 500);
    return () => window.clearInterval(timer);
  }, [lockoutSec]);

  useEffect(() => {
    if (!unlocked) return;

    const unsubVisitors = subscribeVisitors((list) => {
      if (!initVisitorsRef.current) {
        initVisitorsRef.current = true;
        list.forEach((v) => seenVisitorsRef.current.add(v.id));
      } else {
        const arrived: string[] = [];
        list.forEach((v) => {
          if (!seenVisitorsRef.current.has(v.id)) {
            seenVisitorsRef.current.add(v.id);
            arrived.push(v.id);
          }
        });
        if (arrived.length > 0) {
          sound.playPop();
          setNewVisitorIds((prev) => new Set([...prev, ...arrived]));
        }
      }
      setVisitors(list);
    });

    const unsubBugs = subscribeBugReports((list) => {
      if (!initBugsRef.current) {
        initBugsRef.current = true;
        list.forEach((b) => seenBugsRef.current.add(b.id));
      } else {
        const arrived: string[] = [];
        list.forEach((b) => {
          if (!seenBugsRef.current.has(b.id)) {
            seenBugsRef.current.add(b.id);
            arrived.push(b.id);
          }
        });
        if (arrived.length > 0) {
          sound.playPoliceReveal();
          setNewBugIds((prev) => new Set([...prev, ...arrived]));
        }
      }
      setBugs(list);
    });

    const unsubAnn = subscribeAnnouncement((ann) => {
      setActiveNotice(ann?.text || '');
      if (ann?.text) setNoticeText(ann.text);
    });

    return () => {
      unsubVisitors();
      unsubBugs();
      unsubAnn();
    };
  }, [sound, unlocked]);

  const handleUnlock = (e: FormEvent) => {
    e.preventDefault();
    if (!EXPECTED_PIN) {
      sound.playEliminate();
      setPinError('Admin passcode not configured. Set VITE_ADMIN_PIN in your environment.');
      return;
    }

    const remainingLockMs = readStoredNumber(LOCK_UNTIL_KEY) - Date.now();
    if (remainingLockMs > 0) {
      const waitSec = Math.ceil(remainingLockMs / 1000);
      setLockoutSec(waitSec);
      setPinError(`Too many attempts. Wait ${waitSec}s before trying again.`);
      return;
    }

    if (verifyPasscode(pin.trim(), EXPECTED_PIN)) {
      sound.playCatchSuccess();
      writeStoredNumber(ATTEMPTS_KEY, 0);
      writeStoredNumber(LOCK_UNTIL_KEY, 0);
      setUnlocked(true);
      setPin('');
      setPinError('');
    } else {
      sound.playEliminate();
      const nextAttempts = readStoredNumber(ATTEMPTS_KEY) + 1;
      setPin('');
      if (nextAttempts >= MAX_PIN_ATTEMPTS) {
        const until = Date.now() + PIN_LOCKOUT_MS;
        writeStoredNumber(LOCK_UNTIL_KEY, until);
        writeStoredNumber(ATTEMPTS_KEY, 0);
        const sec = Math.ceil(PIN_LOCKOUT_MS / 1000);
        setLockoutSec(sec);
        setPinError(`Too many failed attempts. Locked for ${sec}s.`);
      } else {
        writeStoredNumber(ATTEMPTS_KEY, nextAttempts);
        setPinError(
          `Incorrect passcode (${MAX_PIN_ATTEMPTS - nextAttempts} attempt${
            MAX_PIN_ATTEMPTS - nextAttempts === 1 ? '' : 's'
          } left)`
        );
      }
    }
  };

  const handlePublishNotice = async (text: string | null) => {
    await publishAnnouncement(text);
    setSavedToast(text ? 'Announcement published live!' : 'Announcement cleared.');
    setTimeout(() => setSavedToast(''), 2000);
  };

  if (!unlocked) {
    return (
      <main className="mx-auto flex min-h-[70vh] max-w-sm items-center justify-center px-4">
        <form
          onSubmit={handleUnlock}
          className="w-full rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-6 text-center shadow-[0_6px_0_#1E2433]"
        >
          <Lock className="mx-auto h-9 w-9 text-[#1D4E89]" />
          <h1 className="font-display mt-2 text-xl font-bold text-[#1E2433]">
            Admin Bench Access
          </h1>
          <p className="mt-1 text-xs font-medium text-[#1E2433]/60">
            {EXPECTED_PIN
              ? 'Enter your Admin Passcode to view live analytics'
              : 'Admin access is locked until VITE_ADMIN_PIN is configured.'}
          </p>

          {!EXPECTED_PIN ? (
            <div className="mt-4 flex items-start gap-2 rounded-2xl border border-[#D95D39]/35 bg-[#FCECE7] p-3 text-left text-xs font-semibold text-[#A63A1B]">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#D95D39]" />
              <span>
                Set <code>VITE_ADMIN_PIN</code> in Vercel Environment Variables and redeploy to enable admin unlock.
              </span>
            </div>
          ) : (
            <>
              <input
                type="password"
                autoComplete="current-password"
                maxLength={32}
                disabled={lockoutSec > 0}
                data-testid="admin-pin-input"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="••••••"
                className="mt-4 min-h-[48px] w-full rounded-2xl border-2 border-[#1E2433]/20 bg-[#FAF7F0] px-3 text-center font-display text-xl font-bold tracking-[0.25em] text-[#1E2433] outline-none focus:border-[#2E6F40] disabled:opacity-50"
              />
              {pinError ? (
                <p className="mt-2 text-xs font-bold text-[#D95D39]">{pinError}</p>
              ) : null}
              <button
                type="submit"
                disabled={lockoutSec > 0 || !pin.trim()}
                data-testid="admin-pin-submit"
                className="btn-tactile mt-4 flex min-h-[46px] w-full items-center justify-center rounded-2xl border-2 border-[#1E2433] bg-[#1D4E89] font-display text-sm font-bold text-white disabled:opacity-55"
              >
                {lockoutSec > 0 ? `Locked (${lockoutSec}s)` : 'Unlock Admin'}
              </button>
            </>
          )}
        </form>
      </main>
    );
  }

  const activeOnlineCount = countActiveOnlineVisitors(visitors);

  return (
    <main data-testid="admin-dashboard" className="mx-auto max-w-4xl space-y-4 px-4 py-5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-4 shadow-[0_4px_0_#1E2433]">
        <div>
          <h1 className="font-display text-xl font-bold text-[#1E2433]">
            Matrix Games Live Admin
          </h1>
          <p className="text-xs font-semibold text-[#1E2433]/60">
            Real-time Firebase Streams &bull; Zero Refresh Needed
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            data-testid="admin-presence-badge"
            className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#2E6F40]/40 bg-[#E8F3EB] px-3 py-1 text-xs font-extrabold text-[#2E6F40]"
          >
            🟢 {activeOnlineCount} Online Now
          </span>
          <button
            type="button"
            onClick={() => {
              sound.playPop();
              setUnlocked(false);
              setPin('');
            }}
            className="inline-flex items-center gap-1 rounded-full border border-[#1E2433]/20 bg-[#FAF7F0] px-2.5 py-1 text-xs font-bold text-[#1E2433]/80 hover:bg-[#FCECE7] hover:text-[#D95D39]"
          >
            <Lock className="h-3 w-3" />
            Lock
          </button>
        </div>
      </div>

      {/* 3 Tabs */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => setTab('visitors')}
          className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border-2 text-xs font-bold ${
            tab === 'visitors'
              ? 'border-[#1E2433] bg-[#2E6F40] text-white'
              : 'border-[#1E2433]/15 bg-[#FFFDF8] text-[#1E2433]'
          }`}
        >
          <Users className="h-4 w-4" />
          Visitors ({visitors.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('bugs')}
          className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border-2 text-xs font-bold ${
            tab === 'bugs'
              ? 'border-[#1E2433] bg-[#D95D39] text-white'
              : 'border-[#1E2433]/15 bg-[#FFFDF8] text-[#1E2433]'
          }`}
        >
          <Bug className="h-4 w-4" />
          Bugs ({bugs.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('notice')}
          className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border-2 text-xs font-bold ${
            tab === 'notice'
              ? 'border-[#1E2433] bg-[#1D4E89] text-white'
              : 'border-[#1E2433]/15 bg-[#FFFDF8] text-[#1E2433]'
          }`}
        >
          <Megaphone className="h-4 w-4" />
          Notice
        </button>
      </div>

      {tab === 'visitors' ? (() => {
        const isBounceEntry = (v: VisitorRecord) =>
          v.name === 'Player' && v.totalTimeSeconds < 10;
        const visibleVisitors = hideEmptyVisitors
          ? visitors.filter((v) => !isBounceEntry(v))
          : visitors;
        const hiddenCount = visitors.length - visibleVisitors.length;
        const selectedVisitor = selectedVisitorId
          ? visitors.find((v) => v.id === selectedVisitorId) ?? null
          : null;

        return (
          <section className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base font-bold text-[#1E2433]">
                  Unique Players: {visibleVisitors.length}
                </h2>
                <span className="rounded-full bg-[#E8F3EB] px-2.5 py-0.5 text-[11px] font-bold text-[#2E6F40]">
                  {activeOnlineCount} Active Now
                </span>
              </div>

              <button
                type="button"
                data-testid="admin-filter-empty-btn"
                onClick={() => {
                  sound.playPop();
                  setHideEmptyVisitors((v) => !v);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                  hideEmptyVisitors
                    ? 'border-[#1D4E89] bg-[#E7F0FA] text-[#1D4E89]'
                    : 'border-[#1E2433]/20 bg-[#FAF7F0] text-[#1E2433]/75'
                }`}
              >
                <Filter className="h-3 w-3" />
                <span>Hide &lt;10s / unnamed</span>
                {hiddenCount > 0 ? (
                  <span className="rounded-full bg-white px-1.5 text-[10px] font-extrabold text-[#1D4E89]">
                    {hiddenCount} hidden
                  </span>
                ) : null}
              </button>
            </div>

            {visibleVisitors.length === 0 ? (
              <p className="text-xs text-[#1E2433]/60">
                {hiddenCount > 0
                  ? `No active/named visitors (${hiddenCount} <10s/unnamed entries hidden).`
                  : 'No visitors logged yet.'}
              </p>
            ) : (
              <div className="space-y-2">
                {visibleVisitors.map((v) => {
                  const gameInfo = resolveFavoriteOrCurrentGame(v);
                  return (
                    <button
                      key={v.id}
                      type="button"
                      data-testid={`visitor-row-${v.id}`}
                      onClick={() => {
                        sound.playPop();
                        setSelectedVisitorId(v.id);
                      }}
                      className="flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#1E2433]/15 bg-[#FAF7F0] px-3.5 py-2.5 text-left transition hover:border-[#1D4E89] hover:bg-[#FFFDF8]"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <AvatarBadge avatar={v.avatar} size="sm" />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="truncate font-display text-sm font-bold text-[#1E2433]">
                              {v.name}
                            </p>
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                                v.isOnline
                                  ? 'bg-[#E8F3EB] text-[#2E6F40]'
                                  : 'bg-[#1E2433]/10 text-[#1E2433]/60'
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  v.isOnline ? 'bg-[#2E6F40]' : 'bg-[#1E2433]/40'
                                }`}
                              />
                              {v.isOnline ? 'Online' : 'Offline'}
                            </span>
                            {newVisitorIds.has(v.id) ? (
                              <span className="rounded-full bg-[#D95D39] px-1.5 py-0.5 text-[9px] font-black text-white">
                                NEW
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-0.5 text-[11px] font-medium text-[#1E2433]/70">
                            {gameInfo.isPlayingNow ? 'Playing: ' : 'Fav Game: '}
                            <span className="font-bold text-[#1E2433]">{gameInfo.label}</span>
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                        <span className="rounded-xl border border-[#1E2433]/10 bg-white px-2.5 py-1 text-[#1E2433]">
                          {v.visitCount} visit{v.visitCount === 1 ? '' : 's'}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-xl border border-[#1E2433]/10 bg-white px-2.5 py-1 ${
                            isLegacyVisitor(v) ? 'text-[#1E2433]/50' : 'text-[#2E6F40]'
                          }`}
                        >
                          <Clock className="h-3 w-3" />
                          {isLegacyVisitor(v) ? 'Legacy' : formatPlayDuration(v.totalTimeSeconds)}
                        </span>
                        <span className="text-[#1D4E89]">
                          Last: {new Date(v.lastSeen).toLocaleString()}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {selectedVisitor ? (
              <VisitorDetailModal
                visitor={selectedVisitor}
                onClose={() => setSelectedVisitorId(null)}
              />
            ) : null}
          </section>
        );
      })() : null}

      {tab === 'bugs' ? (
        <section className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-4 space-y-2.5">
          <h2 className="font-display text-base font-bold text-[#1E2433]">
            Bug Reports ({bugs.length})
          </h2>
          {bugs.length === 0 ? (
            <p className="text-xs text-[#1E2433]/60">No open bug reports.</p>
          ) : (
            <div className="space-y-2">
              {bugs.map((b) => (
                <div
                  key={b.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#1E2433]/15 bg-[#FAF7F0] p-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {newBugIds.has(b.id) ? (
                        <span className="rounded-full bg-[#D95D39] px-1.5 py-0.5 text-[9px] font-black text-white">
                          NEW
                        </span>
                      ) : null}
                      <span className="rounded-full bg-[#E7F0FA] px-2 py-0.5 text-[10px] font-bold text-[#1D4E89]">
                        {b.gameTitle}
                      </span>
                      <span className="rounded-full bg-[#FCECE7] px-2 py-0.5 text-[10px] font-bold text-[#D95D39]">
                        {b.category}
                      </span>
                      {b.status === 'fixed' ? (
                        <span className="rounded-full bg-[#E8F3EB] px-2 py-0.5 text-[10px] font-bold text-[#2E6F40]">
                          Fixed ✅
                        </span>
                      ) : null}
                    </div>
                    {b.note ? (
                      <p className="mt-1 text-xs font-semibold text-[#1E2433]">{b.note}</p>
                    ) : null}
                    <p className="mt-0.5 text-[10px] text-[#1E2433]/55">
                      By {b.reporterName} &bull; {new Date(b.createdAt).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {b.status !== 'fixed' ? (
                      <button
                        type="button"
                        onClick={() => void markBugReportFixed(b.id)}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#2E6F40]/40 bg-[#E8F3EB] px-2.5 py-1.5 text-xs font-bold text-[#2E6F40]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Mark Fixed ✅
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => void deleteBugReport(b.id)}
                      aria-label="Delete bug report"
                      className="rounded-xl border border-[#D95D39]/30 bg-[#FCECE7] p-1.5 text-[#D95D39]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {tab === 'notice' ? (
        <section className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-4 space-y-3">
          <h2 className="font-display text-base font-bold text-[#1E2433]">
            Live Announcement Banner
          </h2>
          {activeNotice ? (
            <p className="rounded-xl bg-[#FFF4CE] px-3 py-2 text-xs font-bold text-[#9B6B0D]">
              Currently Live: {activeNotice}
            </p>
          ) : null}
          <input
            type="text"
            maxLength={140}
            value={noticeText}
            onChange={(e) => setNoticeText(e.target.value)}
            placeholder="ഉദാ: പുതിയ പാമ്പും കോണിയും കളി വന്നു! 🎉"
            className="min-h-[46px] w-full rounded-2xl border-2 border-[#1E2433]/20 bg-[#FAF7F0] px-3.5 text-sm font-semibold text-[#1E2433] outline-none focus:border-[#1D4E89]"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void handlePublishNotice(noticeText)}
              className="btn-tactile flex min-h-[44px] flex-1 items-center justify-center rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] font-display text-sm font-bold text-white"
            >
              Publish Banner
            </button>
            <button
              type="button"
              onClick={() => {
                setNoticeText('');
                void handlePublishNotice(null);
              }}
              className="min-h-[44px] rounded-2xl border border-[#1E2433]/20 bg-[#FAF7F0] px-4 text-xs font-bold text-[#D95D39]"
            >
              Clear
            </button>
          </div>
          {savedToast ? (
            <p className="text-xs font-bold text-[#2E6F40]">{savedToast}</p>
          ) : null}
        </section>
      ) : null}
    </main>
  );
}
