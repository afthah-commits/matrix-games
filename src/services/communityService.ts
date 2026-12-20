import {
  get,
  onDisconnect,
  onValue,
  push,
  ref,
  remove,
  runTransaction,
  serverTimestamp,
  set,
  update,
} from 'firebase/database';
import type { AvatarId } from '../types/room';
import { isPreviewEnvironment } from '../utils/env';
import { MAX_BUG_NOTE_LENGTH, sanitizeInputLive, sanitizePlayerName } from '../utils/sanitize';
import { ensureFirebaseAuth, getFirebaseDatabase } from './firebaseConfig';

const VISITOR_SESSION_COUNTED_KEY = 'matrix_visitor_session_counted_v1';
const LOCAL_VISITOR_ID_KEY = 'matrix_local_visitor_id_v1';
const LOCAL_VISITORS_KEY = 'matrix_local_visitors_v2';
const PLAYER_NAME_KEY = 'matrix_player_name';
const PLAYER_AVATAR_KEY = 'matrix_player_avatar';
const LOCAL_BUGS_KEY = 'matrix_local_bug_reports_v1';
const LOCAL_ANNOUNCEMENT_KEY = 'matrix_local_announcement_v1';
const LOCAL_PRESENCE_KEY = 'matrix_local_presence_v1';
const LOCAL_COINS_KEY = 'matrix_coins_v1';
const LOCAL_LEADERBOARD_KEY = 'matrix_local_leaderboard_v1';
const FAVORITES_KEY = 'matrix_favorites_v1';
const RECENT_GAMES_KEY = 'matrix_recent_games_v1';

const TIME_FLUSH_INTERVAL_MS = 30_000;

const communityChannel =
  typeof window !== 'undefined' && 'BroadcastChannel' in window
    ? new BroadcastChannel('matrix_community_sync_v1')
    : null;

function notifyCommunity(topic: 'visitors' | 'bugs' | 'presence' | 'announcement') {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(`matrix:${topic}-updated`));
  }
  communityChannel?.postMessage({ topic });
}

export interface VisitorRecord {
  id: string;
  name: string;
  avatar: AvatarId;
  firstSeen: number;
  lastSeen: number;
  visitCount: number;
  totalTimeSeconds: number;
  isOnline: boolean;
  currentGame: string | null;
  gamesPlayed: Record<string, number>;
  device?: string;
  currentSessionStart?: number | null;
}

export interface BugReportRecord {
  id: string;
  gameId: string;
  gameTitle: string;
  category: string;
  note: string;
  reporterName: string;
  status: 'open' | 'fixed';
  createdAt: number;
}

export interface AnnouncementRecord {
  text: string;
  updatedAt: number;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  avatar: AvatarId;
  coins: number;
  wins: number;
  updatedAt: number;
}

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocalJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota issues
  }
}

function isAdminRouteActive(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.location.pathname.toLowerCase().startsWith('/admin')
  );
}

function shouldSkipVisitorWrites(): boolean {
  return isAdminRouteActive() || isPreviewEnvironment();
}

function getCoarseDeviceSummary(): string {
  if (typeof navigator === 'undefined') return 'Unknown';
  const ua = navigator.userAgent || '';
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  const formFactor = isMobile ? 'Mobile' : 'Desktop';

  let os = 'Other';
  if (/Android/i.test(ua)) os = 'Android';
  else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/CrOS/i.test(ua)) os = 'ChromeOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = 'Chrome';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';

  return `${formFactor} • ${os} • ${browser}`.slice(0, 64);
}

function getOrCreateLocalVisitorId(): string {
  try {
    const existing = localStorage.getItem(LOCAL_VISITOR_ID_KEY);
    if (existing) return existing;
    const created =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `local_${crypto.randomUUID()}`
        : `local_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(LOCAL_VISITOR_ID_KEY, created);
    return created;
  } catch {
    return 'local_guest';
  }
}

function readSavedPlayerIdentity(): { name: string; avatar: AvatarId } {
  try {
    const savedName = sanitizePlayerName(localStorage.getItem(PLAYER_NAME_KEY), '');
    const savedAvatar = (localStorage.getItem(PLAYER_AVATAR_KEY) as AvatarId | null) || 'mundu';
    return { name: savedName, avatar: savedAvatar };
  } catch {
    return { name: '', avatar: 'mundu' };
  }
}

function persistSavedPlayerIdentity(name: string, avatar: AvatarId) {
  try {
    if (name) {
      localStorage.setItem(PLAYER_NAME_KEY, name);
      localStorage.setItem(PLAYER_AVATAR_KEY, avatar);
      window.dispatchEvent(
        new CustomEvent('matrix:profile-restored', { detail: { name, avatar } })
      );
    }
  } catch {
    // Ignore storage issues
  }
}

function normalizeGamesPlayed(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, number> = {};
  for (const [gameId, count] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof count === 'number' && Number.isFinite(count) && count > 0) {
      out[gameId] = Math.floor(count);
    }
  }
  return out;
}

function normalizeVisitorRecord(id: string, raw: unknown): VisitorRecord {
  const rec = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const legacyTs = typeof rec.timestamp === 'number' ? rec.timestamp : Date.now();
  const firstSeen = typeof rec.firstSeen === 'number' ? rec.firstSeen : legacyTs;
  const lastSeen = typeof rec.lastSeen === 'number' ? rec.lastSeen : firstSeen;
  return {
    id,
    name: sanitizePlayerName(typeof rec.name === 'string' ? rec.name : '', 'Player'),
    avatar: (typeof rec.avatar === 'string' ? rec.avatar : 'mundu') as AvatarId,
    firstSeen,
    lastSeen,
    visitCount:
      typeof rec.visitCount === 'number' && rec.visitCount >= 1
        ? Math.floor(rec.visitCount)
        : 1,
    totalTimeSeconds:
      typeof rec.totalTimeSeconds === 'number' && rec.totalTimeSeconds >= 0
        ? Math.floor(rec.totalTimeSeconds)
        : 0,
    isOnline: Boolean(rec.isOnline),
    currentGame: typeof rec.currentGame === 'string' && rec.currentGame ? rec.currentGame : null,
    gamesPlayed: normalizeGamesPlayed(rec.gamesPlayed),
    device:
      typeof rec.device === 'string' && rec.device.trim()
        ? sanitizeInputLive(rec.device, 64).trim()
        : undefined,
    currentSessionStart:
      typeof rec.currentSessionStart === 'number' && rec.currentSessionStart > 0
        ? Math.floor(rec.currentSessionStart)
        : null,
  };
}

function readLocalVisitorsMap(): Record<string, Omit<VisitorRecord, 'id'>> {
  const raw = readLocalJson<Record<string, unknown>>(LOCAL_VISITORS_KEY, {});
  const out: Record<string, Omit<VisitorRecord, 'id'>> = {};
  for (const [id, val] of Object.entries(raw)) {
    const normalized = normalizeVisitorRecord(id, val);
    const { id: _id, ...rest } = normalized;
    out[id] = rest;
  }
  return out;
}

function sortVisitors(list: VisitorRecord[]): VisitorRecord[] {
  return [...list].sort(
    (a, b) => Number(b.isOnline) - Number(a.isOnline) || (b.lastSeen || 0) - (a.lastSeen || 0)
  );
}

function shouldCountNewSession(): boolean {
  try {
    if (sessionStorage.getItem(VISITOR_SESSION_COUNTED_KEY)) {
      return false;
    }
    sessionStorage.setItem(VISITOR_SESSION_COUNTED_KEY, '1');
    return true;
  } catch {
    return false;
  }
}

function buildUpdatedVisitorPayload(
  existingRaw: unknown,
  options: {
    now: number;
    name?: string;
    avatar?: AvatarId;
    incrementVisit?: boolean;
    deltaSeconds?: number;
    isOnline?: boolean;
    currentGame?: string | null;
    incrementGameId?: string | null;
  }
): Omit<VisitorRecord, 'id'> {
  const existing = existingRaw ? normalizeVisitorRecord('tmp', existingRaw) : null;
  const saved = readSavedPlayerIdentity();
  const explicitName = options.name ? sanitizePlayerName(options.name, '') : '';
  const resolvedName =
    explicitName ||
    saved.name ||
    (existing?.name && existing.name !== 'Player' ? existing.name : 'Player');
  const resolvedAvatar = options.avatar || (saved.name ? saved.avatar : existing?.avatar) || 'mundu';

  const gamesPlayed = { ...(existing?.gamesPlayed || {}) };
  if (options.incrementGameId) {
    gamesPlayed[options.incrementGameId] = (gamesPlayed[options.incrementGameId] || 0) + 1;
  }

  const nextCurrentGame =
    options.currentGame !== undefined ? options.currentGame : existing?.currentGame ?? null;

  const baseVisits = existing ? existing.visitCount : 0;
  const nextVisits = options.incrementVisit
    ? baseVisits + 1
    : Math.max(1, baseVisits);

  const nextTime = Math.max(
    0,
    (existing?.totalTimeSeconds || 0) + Math.max(0, Math.floor(options.deltaSeconds || 0))
  );

  const nextIsOnline = options.isOnline ?? existing?.isOnline ?? true;
  const nextSessionStart = !nextIsOnline
    ? null
    : existing?.isOnline && existing.currentSessionStart
      ? existing.currentSessionStart
      : options.now;

  const payload: Omit<VisitorRecord, 'id'> = {
    name: resolvedName,
    avatar: resolvedAvatar,
    firstSeen: existing?.firstSeen || options.now,
    lastSeen: options.now,
    visitCount: nextVisits,
    totalTimeSeconds: nextTime,
    isOnline: nextIsOnline,
    currentGame: nextCurrentGame,
    gamesPlayed,
    device: getCoarseDeviceSummary(),
    currentSessionStart: nextSessionStart,
  };

  return payload;
}

function toFirebaseVisitorPayload(
  payload: Omit<VisitorRecord, 'id'>
): Record<string, unknown> {
  const out: Record<string, unknown> = {
    name: payload.name,
    avatar: payload.avatar,
    firstSeen: payload.firstSeen,
    lastSeen: payload.lastSeen,
    visitCount: payload.visitCount,
    totalTimeSeconds: payload.totalTimeSeconds,
    isOnline: payload.isOnline,
    gamesPlayed: payload.gamesPlayed,
    device: payload.device,
  };
  if (payload.currentGame) {
    out.currentGame = payload.currentGame;
  }
  if (typeof payload.currentSessionStart === 'number' && payload.currentSessionStart > 0) {
    out.currentSessionStart = payload.currentSessionStart;
  }
  return out;
}

function notifyVisitorEngaged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('matrix:visitor-engaged'));
  }
}

/**
 * Creates or updates the unique visitor record keyed by Firebase Anonymous UID
 * (or stable local visitor ID when offline) without duplicating entries.
 */
export async function syncVisitorIdentity(
  name?: string,
  avatar?: AvatarId
): Promise<void> {
  if (shouldSkipVisitorWrites()) return;
  const cleanName = name ? sanitizePlayerName(name, 'Player') : undefined;
  const now = Date.now();
  const countVisitIfNew = Boolean(cleanName) && shouldCountNewSession();
  if (cleanName) {
    notifyVisitorEngaged();
  }

  const db = getFirebaseDatabase();
  if (db) {
    try {
      const user = await ensureFirebaseAuth();
      if (user) {
        const visitorRef = ref(db, `visitors/${user.uid}`);
        let restored: { name: string; avatar: AvatarId } | null = null;
        await runTransaction(visitorRef, (curr) => {
          const next = buildUpdatedVisitorPayload(curr, {
            now,
            name: cleanName,
            avatar,
            incrementVisit: countVisitIfNew,
            isOnline: true,
          });
          if (!cleanName && !readSavedPlayerIdentity().name && next.name !== 'Player') {
            restored = { name: next.name, avatar: next.avatar };
          }
          return toFirebaseVisitorPayload(next);
        });
        if (restored) {
          persistSavedPlayerIdentity(
            (restored as { name: string; avatar: AvatarId }).name,
            (restored as { name: string; avatar: AvatarId }).avatar
          );
        }
        return;
      }
    } catch {
      // Fallback locally
    }
  }

  const localId = getOrCreateLocalVisitorId();
  const map = readLocalVisitorsMap();
  map[localId] = buildUpdatedVisitorPayload(map[localId], {
    now,
    name: cleanName,
    avatar,
    incrementVisit: countVisitIfNew,
    isOnline: true,
  });
  writeLocalJson(LOCAL_VISITORS_KEY, map);
  notifyCommunity('visitors');
}

export async function recordVisitorOnce(name: string, avatar: AvatarId): Promise<void> {
  await syncVisitorIdentity(name, avatar);
}

/**
 * Updates the visitor's active game and optionally increments `gamesPlayed[gameId]`.
 */
export async function trackVisitorGameActivity(
  gameId: string | null,
  incrementPlayCount = false
): Promise<void> {
  if (shouldSkipVisitorWrites()) return;
  const cleanGameId = gameId ? sanitizeInputLive(gameId, 50).trim() || null : null;
  if (!cleanGameId && !incrementPlayCount) {
    // Do not write a brand-new visitor record on idle hub navigation before engagement gate
    const hasSavedName = Boolean(readSavedPlayerIdentity().name);
    if (!hasSavedName) {
      return;
    }
  }
  const countVisitIfNew = Boolean(cleanGameId) && shouldCountNewSession();
  if (cleanGameId) {
    notifyVisitorEngaged();
  }
  const now = Date.now();

  const db = getFirebaseDatabase();
  if (db) {
    try {
      const user = await ensureFirebaseAuth();
      if (user) {
        const visitorRef = ref(db, `visitors/${user.uid}`);
        await runTransaction(visitorRef, (curr) => {
          const next = buildUpdatedVisitorPayload(curr, {
            now,
            incrementVisit: countVisitIfNew,
            isOnline: true,
            currentGame: cleanGameId,
            incrementGameId: incrementPlayCount ? cleanGameId : null,
          });
          return toFirebaseVisitorPayload(next);
        });
        return;
      }
    } catch {
      // Fallback locally
    }
  }

  const localId = getOrCreateLocalVisitorId();
  const map = readLocalVisitorsMap();
  map[localId] = buildUpdatedVisitorPayload(map[localId], {
    now,
    incrementVisit: countVisitIfNew,
    isOnline: true,
    currentGame: cleanGameId,
    incrementGameId: incrementPlayCount ? cleanGameId : null,
  });
  writeLocalJson(LOCAL_VISITORS_KEY, map);
  notifyCommunity('visitors');
}

/**
 * Starts privacy-friendly visitor engagement tracking:
 * - Waits until user stays visible >= 10s OR enters a name/starts a game before writing `/visitors/${uid}`
 * - Increments `visitCount` once per browser session (`sessionStorage`)
 * - Tracks `isOnline` via RTDB `onDisconnect`
 * - Increments `totalTimeSeconds` strictly while `document.visibilityState === 'visible'`
 */
export function startVisitorEngagementTracking(): () => void {
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    shouldSkipVisitorWrites()
  ) {
    return () => {};
  }

  let active = true;
  let sessionCommitted = false;
  let minStayTimer: number | null = null;
  let visibleStartMs: number | null =
    document.visibilityState === 'visible' ? Date.now() : null;
  let connUnsub: (() => void) | null = null;
  let activeUid: string | null = null;

  const consumeVisibleSeconds = (): number => {
    if (visibleStartMs === null) return 0;
    const elapsedSec = Math.floor((Date.now() - visibleStartMs) / 1000);
    if (elapsedSec > 0) {
      visibleStartMs += elapsedSec * 1000;
    }
    return Math.max(0, elapsedSec);
  };

  const flushToStore = async (options?: {
    goingOffline?: boolean;
    isInitial?: boolean;
  }): Promise<number | null> => {
    if (!sessionCommitted && !options?.isInitial) {
      return null;
    }
    const deltaSeconds = consumeVisibleSeconds();
    const shouldCountVisit = Boolean(options?.isInitial && shouldCountNewSession());
    if (!options?.isInitial && !options?.goingOffline && deltaSeconds <= 0) {
      return null;
    }

    const now = Date.now();
    const db = getFirebaseDatabase();
    if (db) {
      try {
        const user = activeUid ? { uid: activeUid } : await ensureFirebaseAuth();
        if (user) {
          activeUid = user.uid;
          const visitorRef = ref(db, `visitors/${user.uid}`);
          let restored: { name: string; avatar: AvatarId } | null = null;
          let sessionStartResult: number | null = null;
          await runTransaction(visitorRef, (curr) => {
            const next = buildUpdatedVisitorPayload(curr, {
              now,
              incrementVisit: shouldCountVisit,
              deltaSeconds,
              isOnline: options?.goingOffline ? false : true,
              currentGame: options?.goingOffline ? null : undefined,
            });
            sessionStartResult = next.currentSessionStart ?? null;
            if (!readSavedPlayerIdentity().name && next.name !== 'Player') {
              restored = { name: next.name, avatar: next.avatar };
            }
            return toFirebaseVisitorPayload(next);
          });
          if (restored) {
            persistSavedPlayerIdentity(
              (restored as { name: string; avatar: AvatarId }).name,
              (restored as { name: string; avatar: AvatarId }).avatar
            );
          }
          return sessionStartResult;
        }
      } catch {
        // Fallback locally
      }
    }

    const localId = getOrCreateLocalVisitorId();
    const map = readLocalVisitorsMap();
    const nextLocal = buildUpdatedVisitorPayload(map[localId], {
      now,
      incrementVisit: shouldCountVisit,
      deltaSeconds,
      isOnline: options?.goingOffline ? false : true,
      currentGame: options?.goingOffline ? null : undefined,
    });
    map[localId] = nextLocal;
    writeLocalJson(LOCAL_VISITORS_KEY, map);
    notifyCommunity('visitors');
    return nextLocal.currentSessionStart ?? null;
  };

  const commitSession = async () => {
    if (!active || sessionCommitted) return;
    sessionCommitted = true;
    if (minStayTimer !== null) {
      window.clearTimeout(minStayTimer);
      minStayTimer = null;
    }

    const initialSessionStart = await flushToStore({ isInitial: true });
    if (!active) return;

    const db = getFirebaseDatabase();
    if (!db) return;
    const user = await ensureFirebaseAuth();
    if (!active || !user) return;
    activeUid = user.uid;
    const sessionStartMs = initialSessionStart ?? Date.now();

    const connRef = ref(db, '.info/connected');
    const visitorRef = ref(db, `visitors/${user.uid}`);
    connUnsub = onValue(
      connRef,
      (snap) => {
        if (snap.val() === true) {
          void (async () => {
            try {
              await onDisconnect(visitorRef).update({
                isOnline: false,
                lastSeen: serverTimestamp(),
                currentGame: null,
                currentSessionStart: null,
              });
              await update(visitorRef, {
                isOnline: true,
                lastSeen: serverTimestamp(),
                currentSessionStart: sessionStartMs,
              });
            } catch {
              // Ignore transient connection/disconnect registration errors
            }
          })();
        }
      },
      () => {
        // Ignore transient connection listener errors
      }
    );
  };

  const scheduleMinStayCommit = () => {
    if (sessionCommitted || minStayTimer !== null) return;
    if (document.visibilityState !== 'visible') return;
    minStayTimer = window.setTimeout(() => {
      minStayTimer = null;
      void commitSession();
    }, 10_000);
  };

  scheduleMinStayCommit();

  const onVisitorEngaged = () => {
    void commitSession();
  };

  const onVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      visibleStartMs = Date.now();
      scheduleMinStayCommit();
    } else {
      if (minStayTimer !== null) {
        window.clearTimeout(minStayTimer);
        minStayTimer = null;
      }
      if (sessionCommitted) {
        void flushToStore();
      }
      visibleStartMs = null;
    }
  };

  const onPageHide = () => {
    if (minStayTimer !== null) {
      window.clearTimeout(minStayTimer);
      minStayTimer = null;
    }
    if (sessionCommitted) {
      void flushToStore({ goingOffline: true });
    }
    visibleStartMs = null;
  };

  const intervalId = window.setInterval(() => {
    if (sessionCommitted && document.visibilityState === 'visible') {
      void flushToStore();
    }
  }, TIME_FLUSH_INTERVAL_MS);

  window.addEventListener('matrix:visitor-engaged', onVisitorEngaged);
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('pagehide', onPageHide);
  window.addEventListener('beforeunload', onPageHide);

  return () => {
    active = false;
    if (minStayTimer !== null) {
      window.clearTimeout(minStayTimer);
      minStayTimer = null;
    }
    window.clearInterval(intervalId);
    window.removeEventListener('matrix:visitor-engaged', onVisitorEngaged);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('pagehide', onPageHide);
    window.removeEventListener('beforeunload', onPageHide);
    connUnsub?.();
    if (sessionCommitted) {
      void flushToStore({ goingOffline: true });
    }
  };
}

export async function listVisitors(): Promise<VisitorRecord[]> {
  const db = getFirebaseDatabase();
  if (db) {
    try {
      await ensureFirebaseAuth();
      const snap = await get(ref(db, 'visitors'));
      if (!snap.exists()) return [];
      const val = snap.val() as Record<string, unknown>;
      return sortVisitors(
        Object.entries(val).map(([id, item]) => normalizeVisitorRecord(id, item))
      );
    } catch {
      return [];
    }
  }
  const map = readLocalVisitorsMap();
  return sortVisitors(
    Object.entries(map).map(([id, item]) => normalizeVisitorRecord(id, item))
  );
}

export function subscribeVisitors(callback: (visitors: VisitorRecord[]) => void): () => void {
  const db = getFirebaseDatabase();
  if (db) {
    let active = true;
    let unsub: (() => void) | null = null;
    void ensureFirebaseAuth().then(() => {
      if (!active) return;
      unsub = onValue(
        ref(db, 'visitors'),
        (snap) => {
          if (!snap.exists()) {
            callback([]);
            return;
          }
          const val = snap.val() as Record<string, unknown>;
          callback(
            sortVisitors(
              Object.entries(val).map(([id, item]) => normalizeVisitorRecord(id, item))
            )
          );
        },
        () => {
          callback([]);
        }
      );
    });
    return () => {
      active = false;
      unsub?.();
    };
  }

  const emitLocal = () => {
    const map = readLocalVisitorsMap();
    callback(
      sortVisitors(
        Object.entries(map).map(([id, item]) => normalizeVisitorRecord(id, item))
      )
    );
  };
  emitLocal();
  const onMsg = (ev: MessageEvent<{ topic?: string }>) => {
    if (ev.data?.topic === 'visitors') emitLocal();
  };
  const onStorage = (ev: StorageEvent) => {
    if (ev.key === LOCAL_VISITORS_KEY) emitLocal();
  };
  window.addEventListener('matrix:visitors-updated', emitLocal);
  window.addEventListener('storage', onStorage);
  communityChannel?.addEventListener('message', onMsg);
  return () => {
    window.removeEventListener('matrix:visitors-updated', emitLocal);
    window.removeEventListener('storage', onStorage);
    communityChannel?.removeEventListener('message', onMsg);
  };
}

export async function submitBugReport(payload: {
  gameId: string;
  gameTitle: string;
  category: string;
  note: string;
  reporterName: string;
}): Promise<BugReportRecord> {
  const base: Omit<BugReportRecord, 'id'> = {
    gameId: sanitizeInputLive(payload.gameId, 50).trim() || 'general',
    gameTitle: sanitizeInputLive(payload.gameTitle, 80).trim() || 'General',
    category: sanitizeInputLive(payload.category, 50).trim() || 'Other',
    note: sanitizeInputLive(payload.note, MAX_BUG_NOTE_LENGTH).trim(),
    reporterName: sanitizePlayerName(payload.reporterName, 'Anonymous'),
    status: 'open',
    createdAt: Date.now(),
  };

  const db = getFirebaseDatabase();
  if (db) {
    try {
      await ensureFirebaseAuth();
      const node = push(ref(db, 'bugReports'));
      await set(node, base);
      return { id: node.key || `bug_${Date.now()}`, ...base };
    } catch {
      // Fallback locally
    }
  }

  const created: BugReportRecord = {
    id: `bug_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    ...base,
  };
  const existing = readLocalJson<BugReportRecord[]>(LOCAL_BUGS_KEY, []);
  writeLocalJson(LOCAL_BUGS_KEY, [created, ...existing.slice(0, 99)]);
  notifyCommunity('bugs');
  return created;
}

export async function listBugReports(): Promise<BugReportRecord[]> {
  const db = getFirebaseDatabase();
  if (db) {
    try {
      await ensureFirebaseAuth();
      const snap = await get(ref(db, 'bugReports'));
      if (!snap.exists()) return [];
      const val = snap.val() as Record<string, Omit<BugReportRecord, 'id'>>;
      return Object.entries(val)
        .map(([id, item]) => ({ id, ...item }))
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    } catch {
      return [];
    }
  }
  return readLocalJson<BugReportRecord[]>(LOCAL_BUGS_KEY, []);
}

export function subscribeBugReports(callback: (bugs: BugReportRecord[]) => void): () => void {
  const db = getFirebaseDatabase();
  if (db) {
    let active = true;
    let unsub: (() => void) | null = null;
    void ensureFirebaseAuth().then(() => {
      if (!active) return;
      unsub = onValue(
        ref(db, 'bugReports'),
        (snap) => {
          if (!snap.exists()) {
            callback([]);
            return;
          }
          const val = snap.val() as Record<string, Omit<BugReportRecord, 'id'>>;
          callback(
            Object.entries(val)
              .map(([id, item]) => ({ id, ...item }))
              .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
          );
        },
        () => {
          callback([]);
        }
      );
    });
    return () => {
      active = false;
      unsub?.();
    };
  }

  const emitLocal = () => callback(readLocalJson<BugReportRecord[]>(LOCAL_BUGS_KEY, []));
  emitLocal();
  const onMsg = (ev: MessageEvent<{ topic?: string }>) => {
    if (ev.data?.topic === 'bugs') emitLocal();
  };
  const onStorage = (ev: StorageEvent) => {
    if (ev.key === LOCAL_BUGS_KEY) emitLocal();
  };
  window.addEventListener('matrix:bugs-updated', emitLocal);
  window.addEventListener('storage', onStorage);
  communityChannel?.addEventListener('message', onMsg);
  return () => {
    window.removeEventListener('matrix:bugs-updated', emitLocal);
    window.removeEventListener('storage', onStorage);
    communityChannel?.removeEventListener('message', onMsg);
  };
}

export async function markBugReportFixed(id: string): Promise<void> {
  const db = getFirebaseDatabase();
  if (db) {
    try {
      await ensureFirebaseAuth();
      await update(ref(db, `bugReports/${id}`), { status: 'fixed' });
      return;
    } catch {
      // Fallback locally
    }
  }
  const existing = readLocalJson<BugReportRecord[]>(LOCAL_BUGS_KEY, []);
  writeLocalJson(
    LOCAL_BUGS_KEY,
    existing.map((b) => (b.id === id ? { ...b, status: 'fixed' } : b))
  );
  notifyCommunity('bugs');
}

export async function deleteBugReport(id: string): Promise<void> {
  const db = getFirebaseDatabase();
  if (db) {
    try {
      await ensureFirebaseAuth();
      await remove(ref(db, `bugReports/${id}`));
      return;
    } catch {
      // Fallback locally
    }
  }
  const existing = readLocalJson<BugReportRecord[]>(LOCAL_BUGS_KEY, []);
  writeLocalJson(
    LOCAL_BUGS_KEY,
    existing.filter((b) => b.id !== id)
  );
  notifyCommunity('bugs');
}

const STALE_VISITOR_ONLINE_MS = 12 * 60 * 60 * 1000;

/**
 * Counts active online visitors from `/visitors` records (excluding stale
 * orphaned entries and never counting `/admin` sessions).
 */
export function countActiveOnlineVisitors(
  visitors: VisitorRecord[],
  now = Date.now()
): number {
  return visitors.filter(
    (v) => v.isOnline && now - (v.lastSeen || 0) <= STALE_VISITOR_ONLINE_MS
  ).length;
}

export function startPresenceTracking(sessionId: string): () => void {
  if (shouldSkipVisitorWrites()) {
    return () => {};
  }
  const db = getFirebaseDatabase();
  if (db) {
    let active = true;
    let unsub: (() => void) | null = null;
    const connRef = ref(db, '.info/connected');
    const presenceRef = ref(db, `presence/${sessionId}`);

    const cleanupPresence = () => {
      void remove(presenceRef).catch(() => {});
    };

    void ensureFirebaseAuth().then((user) => {
      if (!active || !user) return;
      unsub = onValue(
        connRef,
        (snap) => {
          if (snap.val() === true) {
            void (async () => {
              try {
                // Arm onDisconnect before writing presence so crashes/closes always clean up
                await onDisconnect(presenceRef).remove();
                if (!active) {
                  await remove(presenceRef);
                  return;
                }
                await set(presenceRef, { connectedAt: serverTimestamp() });
              } catch {
                // Ignore transient connection errors
              }
            })();
          }
        },
        () => {
          // Ignore transient permission errors
        }
      );
    });

    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', cleanupPresence);
      window.addEventListener('beforeunload', cleanupPresence);
    }

    return () => {
      active = false;
      unsub?.();
      if (typeof window !== 'undefined') {
        window.removeEventListener('pagehide', cleanupPresence);
        window.removeEventListener('beforeunload', cleanupPresence);
      }
      cleanupPresence();
    };
  }

  const touchLocal = () => {
    const now = Date.now();
    const map = readLocalJson<Record<string, number>>(LOCAL_PRESENCE_KEY, {});
    for (const [k, ts] of Object.entries(map)) {
      if (now - ts > 30000) delete map[k];
    }
    map[sessionId] = now;
    writeLocalJson(LOCAL_PRESENCE_KEY, map);
    notifyCommunity('presence');
  };

  const removeLocal = () => {
    const map = readLocalJson<Record<string, number>>(LOCAL_PRESENCE_KEY, {});
    delete map[sessionId];
    writeLocalJson(LOCAL_PRESENCE_KEY, map);
    notifyCommunity('presence');
  };

  touchLocal();
  const interval = window.setInterval(touchLocal, 8000);
  window.addEventListener('beforeunload', removeLocal);
  return () => {
    window.clearInterval(interval);
    window.removeEventListener('beforeunload', removeLocal);
    removeLocal();
  };
}

export function subscribePresenceCount(callback: (count: number) => void): () => void {
  return subscribeVisitors((visitors) => {
    callback(countActiveOnlineVisitors(visitors));
  });
}

export function subscribeAnnouncement(
  callback: (announcement: AnnouncementRecord | null) => void
): () => void {
  const db = getFirebaseDatabase();
  if (db) {
    let active = true;
    let unsub: (() => void) | null = null;
    const annRef = ref(db, 'announcement');
    void ensureFirebaseAuth().then((user) => {
      if (!active || !user) return;
      unsub = onValue(
        annRef,
        (snap) => {
          callback(snap.exists() ? (snap.val() as AnnouncementRecord) : null);
        },
        () => {
          callback(null);
        }
      );
    });
    return () => {
      active = false;
      unsub?.();
    };
  }

  callback(readLocalJson<AnnouncementRecord | null>(LOCAL_ANNOUNCEMENT_KEY, null));
  const handler = () => {
    callback(readLocalJson<AnnouncementRecord | null>(LOCAL_ANNOUNCEMENT_KEY, null));
  };
  window.addEventListener('matrix:announcement-updated', handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener('matrix:announcement-updated', handler);
    window.removeEventListener('storage', handler);
  };
}

export async function publishAnnouncement(text: string | null): Promise<void> {
  const clean = sanitizeInputLive(text || '', 140).trim();
  const payload: AnnouncementRecord | null = clean ? { text: clean, updatedAt: Date.now() } : null;

  const db = getFirebaseDatabase();
  if (db) {
    try {
      await ensureFirebaseAuth();
      if (payload) await set(ref(db, 'announcement'), payload);
      else await remove(ref(db, 'announcement'));
      return;
    } catch {
      // Fallback locally
    }
  }

  try {
    if (payload) localStorage.setItem(LOCAL_ANNOUNCEMENT_KEY, JSON.stringify(payload));
    else localStorage.removeItem(LOCAL_ANNOUNCEMENT_KEY);
    window.dispatchEvent(new CustomEvent('matrix:announcement-updated'));
  } catch {
    // Ignore storage issues
  }
}

export function getLocalCoins(): number {
  try {
    const raw = localStorage.getItem(LOCAL_COINS_KEY);
    return raw ? Math.max(0, Number.parseInt(raw, 10) || 0) : 0;
  } catch {
    return 0;
  }
}

export async function awardMatrixCoins(
  playerId: string,
  name: string,
  avatar: AvatarId,
  delta: number
): Promise<number> {
  const nextCoins = getLocalCoins() + Math.max(0, delta);
  try {
    localStorage.setItem(LOCAL_COINS_KEY, String(nextCoins));
    window.dispatchEvent(new CustomEvent('matrix:coins-updated', { detail: nextCoins }));
  } catch {
    // Ignore storage issues
  }

  const safeName = sanitizePlayerName(name, 'Player');
  const db = getFirebaseDatabase();
  if (db) {
    try {
      await ensureFirebaseAuth();
      const lbRef = ref(db, `leaderboard/${playerId}`);
      const snap = await get(lbRef);
      const prev = snap.exists() ? (snap.val() as Partial<LeaderboardEntry>) : {};
      await set(lbRef, {
        id: playerId,
        name: safeName,
        avatar,
        coins: nextCoins,
        wins: (prev.wins ?? 0) + (delta >= 50 ? 1 : 0),
        updatedAt: Date.now(),
      });
      return nextCoins;
    } catch {
      // Fallback locally
    }
  }

  const list = readLocalJson<Record<string, LeaderboardEntry>>(LOCAL_LEADERBOARD_KEY, {});
  const prev = list[playerId];
  list[playerId] = {
    id: playerId,
    name: safeName,
    avatar,
    coins: nextCoins,
    wins: (prev?.wins ?? 0) + (delta >= 50 ? 1 : 0),
    updatedAt: Date.now(),
  };
  writeLocalJson(LOCAL_LEADERBOARD_KEY, list);
  return nextCoins;
}

export async function listLeaderboardTop10(): Promise<LeaderboardEntry[]> {
  const db = getFirebaseDatabase();
  if (db) {
    try {
      await ensureFirebaseAuth();
      const snap = await get(ref(db, 'leaderboard'));
      if (!snap.exists()) return [];
      const val = snap.val() as Record<string, LeaderboardEntry>;
      return Object.values(val)
        .sort((a, b) => (b.coins || 0) - (a.coins || 0))
        .slice(0, 10);
    } catch {
      return [];
    }
  }
  const map = readLocalJson<Record<string, LeaderboardEntry>>(LOCAL_LEADERBOARD_KEY, {});
  return Object.values(map)
    .sort((a, b) => (b.coins || 0) - (a.coins || 0))
    .slice(0, 10);
}

export function getFavorites(): string[] {
  return readLocalJson<string[]>(FAVORITES_KEY, []);
}

export function toggleFavoriteGame(gameId: string): string[] {
  const current = getFavorites();
  const next = current.includes(gameId)
    ? current.filter((id) => id !== gameId)
    : [gameId, ...current];
  writeLocalJson(FAVORITES_KEY, next);
  return next;
}

export function getRecentlyPlayed(): string[] {
  return readLocalJson<string[]>(RECENT_GAMES_KEY, []);
}

export function recordRecentlyPlayed(gameId: string): string[] {
  const current = getRecentlyPlayed().filter((id) => id !== gameId);
  const next = [gameId, ...current].slice(0, 6);
  writeLocalJson(RECENT_GAMES_KEY, next);
  return next;
}
