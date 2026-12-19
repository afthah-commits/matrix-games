import { get, onDisconnect, onValue, push, ref, remove, serverTimestamp, set, update } from 'firebase/database';
import type { AvatarId } from '../types/room';
import { MAX_BUG_NOTE_LENGTH, sanitizeInputLive, sanitizePlayerName } from '../utils/sanitize';
import { ensureFirebaseAuth, getFirebaseDatabase } from './firebaseConfig';

const VISITOR_LOGGED_KEY = 'matrix_visitor_logged_v1';
const LOCAL_VISITORS_KEY = 'matrix_local_visitors_v1';
const LOCAL_BUGS_KEY = 'matrix_local_bug_reports_v1';
const LOCAL_ANNOUNCEMENT_KEY = 'matrix_local_announcement_v1';
const LOCAL_PRESENCE_KEY = 'matrix_local_presence_v1';
const LOCAL_COINS_KEY = 'matrix_coins_v1';
const LOCAL_LEADERBOARD_KEY = 'matrix_local_leaderboard_v1';
const FAVORITES_KEY = 'matrix_favorites_v1';
const RECENT_GAMES_KEY = 'matrix_recent_games_v1';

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
  timestamp: number;
  device: string;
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

function detectDeviceSummary(): string {
  if (typeof navigator === 'undefined') return 'Unknown';
  const ua = navigator.userAgent || '';
  if (/Android/i.test(ua)) return 'Android Mobile';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS Device';
  if (/Mobile/i.test(ua)) return 'Mobile Browser';
  return 'Desktop Browser';
}

export async function recordVisitorOnce(name: string, avatar: AvatarId): Promise<void> {
  try {
    if (localStorage.getItem(VISITOR_LOGGED_KEY)) return;
    localStorage.setItem(VISITOR_LOGGED_KEY, '1');
  } catch {
    // Ignore storage issues
  }

  const entry: Omit<VisitorRecord, 'id'> = {
    name: sanitizePlayerName(name, 'Player'),
    avatar,
    timestamp: Date.now(),
    device: detectDeviceSummary(),
  };

  const db = getFirebaseDatabase();
  if (db) {
    try {
      await ensureFirebaseAuth();
      const node = push(ref(db, 'visitors'));
      await set(node, entry);
      return;
    } catch {
      // Fallback locally
    }
  }

  const existing = readLocalJson<VisitorRecord[]>(LOCAL_VISITORS_KEY, []);
  writeLocalJson(LOCAL_VISITORS_KEY, [
    { id: `v_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, ...entry },
    ...existing.slice(0, 99),
  ]);
  notifyCommunity('visitors');
}

export async function listVisitors(): Promise<VisitorRecord[]> {
  const db = getFirebaseDatabase();
  if (db) {
    try {
      await ensureFirebaseAuth();
      const snap = await get(ref(db, 'visitors'));
      if (!snap.exists()) return [];
      const val = snap.val() as Record<string, Omit<VisitorRecord, 'id'>>;
      return Object.entries(val)
        .map(([id, item]) => ({ id, ...item }))
        .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    } catch {
      return [];
    }
  }
  return readLocalJson<VisitorRecord[]>(LOCAL_VISITORS_KEY, []);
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
          const val = snap.val() as Record<string, Omit<VisitorRecord, 'id'>>;
          callback(
            Object.entries(val)
              .map(([id, item]) => ({ id, ...item }))
              .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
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

  const emitLocal = () => callback(readLocalJson<VisitorRecord[]>(LOCAL_VISITORS_KEY, []));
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

export function startPresenceTracking(sessionId: string): () => void {
  const db = getFirebaseDatabase();
  if (db) {
    let active = true;
    let unsub: (() => void) | null = null;
    const connRef = ref(db, '.info/connected');
    const presenceRef = ref(db, `presence/${sessionId}`);

    void ensureFirebaseAuth().then((user) => {
      if (!active || !user) return;
      unsub = onValue(
        connRef,
        (snap) => {
          if (snap.val() === true) {
            void onDisconnect(presenceRef).remove();
            void set(presenceRef, { connectedAt: serverTimestamp() });
          }
        },
        () => {
          // Ignore transient permission errors
        }
      );
    });

    return () => {
      active = false;
      unsub?.();
      void remove(presenceRef).catch(() => {});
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
  const db = getFirebaseDatabase();
  if (db) {
    let active = true;
    let unsub: (() => void) | null = null;
    void ensureFirebaseAuth().then((user) => {
      if (!active || !user) return;
      unsub = onValue(
        ref(db, 'presence'),
        (snap) => {
          if (!snap.exists()) {
            callback(1);
            return;
          }
          const val = snap.val() as Record<string, unknown>;
          callback(Math.max(1, Object.keys(val).length));
        },
        () => {
          callback(1);
        }
      );
    });
    return () => {
      active = false;
      unsub?.();
    };
  }

  const emitLocal = () => {
    const now = Date.now();
    const map = readLocalJson<Record<string, number>>(LOCAL_PRESENCE_KEY, {});
    const alive = Object.values(map).filter((ts) => now - ts <= 30000).length;
    callback(Math.max(1, alive));
  };
  emitLocal();
  const onMsg = (ev: MessageEvent<{ topic?: string }>) => {
    if (ev.data?.topic === 'presence') emitLocal();
  };
  const onStorage = (ev: StorageEvent) => {
    if (ev.key === LOCAL_PRESENCE_KEY) emitLocal();
  };
  window.addEventListener('matrix:presence-updated', emitLocal);
  window.addEventListener('storage', onStorage);
  communityChannel?.addEventListener('message', onMsg);
  return () => {
    window.removeEventListener('matrix:presence-updated', emitLocal);
    window.removeEventListener('storage', onStorage);
    communityChannel?.removeEventListener('message', onMsg);
  };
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
