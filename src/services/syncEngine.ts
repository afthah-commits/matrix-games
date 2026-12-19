import { get, onValue, ref, remove, runTransaction, set } from 'firebase/database';
import type { PublicRoomSummary, RoomState, SyncBackendMode } from '../types/room';
import { isLocalRoomCode, isValidOnlineRoomCode, normalizeRoomCode } from '../utils/roomCode';
import { sanitizePlayerName, sanitizeRoomTitle } from '../utils/sanitize';
import {
  ensureFirebaseAuth,
  getFirebaseDatabase,
  isBrowserOffline,
  isFirebaseConfigured,
} from './firebaseConfig';
import { localRoomStore } from './localRoomStore';
import { normalizeRoomState } from './roomNormalizer';

const ROOM_KEY_PREFIX = 'matrixgames_room_';
const PUBLIC_INDEX_KEY = 'matrixgames_public_rooms_v1';
const SIMULATED_SEEDED_KEY = 'matrixgames_sim_seeded_v1';
const CHANNEL_NAME = 'matrixgames_sync_v1';

type BroadcastPayload =
  | { type: 'ROOM_UPDATED'; code: string; room: RoomState }
  | { type: 'PUBLIC_ROOMS_UPDATED'; list: PublicRoomSummary[] };

function stripUndefined<T>(value: T): T {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map((item) => (item === undefined ? null : stripUndefined(item))) as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (v !== undefined) {
      out[k] = stripUndefined(v);
    }
  }
  return out as T;
}

function toPublicSummary(room: RoomState): PublicRoomSummary | null {
  const players = Object.values(room.players || {});
  if (room.visibility !== 'public' || players.length === 0) return null;
  const host = room.players[room.hostId] ?? players[0];
  const hostName = sanitizePlayerName(host?.name, 'Host');
  const title = sanitizeRoomTitle(room.roomTitle, `${hostName}'s Bench`);

  return {
    code: room.code,
    title,
    hostName,
    hostAvatar: host?.avatar || 'chaya',
    gameId: room.gameId,
    playerCount: players.length,
    maxPlayers: room.maxPlayers ?? 8,
    status: room.status,
    updatedAt: room.updatedAt || Date.now(),
  };
}

class SyncEngine {
  private channel: BroadcastChannel | null = null;
  private listeners = new Map<string, Set<(room: RoomState | null) => void>>();
  private publicListeners = new Set<(rooms: PublicRoomSummary[]) => void>();

  constructor() {
    if (typeof window !== 'undefined') {
      if ('BroadcastChannel' in window) {
        this.channel = new BroadcastChannel(CHANNEL_NAME);
        this.channel.onmessage = (event: MessageEvent<BroadcastPayload>) => {
          if (event.data?.type === 'ROOM_UPDATED') {
            this.notifyLocalListeners(event.data.code, normalizeRoomState(event.data.room));
          } else if (event.data?.type === 'PUBLIC_ROOMS_UPDATED') {
            this.notifyPublicListeners(event.data.list);
          }
        };
      }

      window.addEventListener('storage', (event) => {
        if (event.key && event.key.startsWith(ROOM_KEY_PREFIX)) {
          const code = event.key.slice(ROOM_KEY_PREFIX.length);
          const room = event.newValue ? normalizeRoomState(JSON.parse(event.newValue) as RoomState) : null;
          this.notifyLocalListeners(code, room);
        } else if (event.key === PUBLIC_INDEX_KEY) {
          this.notifyPublicListeners(this.readLocalPublicIndex());
        }
      });

      this.ensureSimulatedPublicRooms();
    }
  }

  public getMode(): SyncBackendMode {
    if (isBrowserOffline()) return 'local-broadcast';
    return isFirebaseConfigured() ? 'firebase' : 'local-broadcast';
  }

  private ensureSimulatedPublicRooms() {
    if (isFirebaseConfigured()) return;
    try {
      if (localStorage.getItem(SIMULATED_SEEDED_KEY)) return;
      localStorage.setItem(SIMULATED_SEEDED_KEY, '1');

      const now = Date.now();
      const simulatedRooms: RoomState[] = [
        {
          code: 'KRL24',
          visibility: 'public',
          roomTitle: 'Chayakkada Squad ☕',
          hostId: 'bot_sim_bava',
          gameId: 'kallanum-policeum',
          status: 'lobby',
          players: {
            bot_sim_bava: {
              id: 'bot_sim_bava',
              name: 'ബാവ',
              avatar: 'chaya',
              isHost: true,
              isBot: true,
              score: 0,
              roundScores: [],
              connected: true,
              joinedAt: now - 30000,
            },
            bot_sim_pathu: {
              id: 'bot_sim_pathu',
              name: 'പാത്തു',
              avatar: 'crown',
              isHost: false,
              isBot: true,
              score: 0,
              roundScores: [],
              connected: true,
              joinedAt: now - 20000,
            },
            bot_sim_moideen: {
              id: 'bot_sim_moideen',
              name: 'മൊയ്തീൻ',
              avatar: 'coconut',
              isHost: false,
              isBot: true,
              score: 0,
              roundScores: [],
              connected: true,
              joinedAt: now - 10000,
            },
          },
          kickedIds: [],
          reactions: [],
          chat: [
            {
              id: 'sim_msg_1',
              playerId: 'system',
              playerName: 'Matrix Games',
              avatar: 'chaya',
              text: 'Public room open! Join in and take over as Host to toss chits.',
              createdAt: now - 10000,
              system: true,
            },
          ],
          gameState: null,
          createdAt: now - 30000,
          updatedAt: now - 5000,
        },
        {
          code: 'CHY99',
          visibility: 'public',
          roomTitle: 'Last Bench Oru Card! 🃏',
          hostId: 'bot_sim_hamsa',
          gameId: 'oru-card',
          status: 'lobby',
          players: {
            bot_sim_hamsa: {
              id: 'bot_sim_hamsa',
              name: 'ഹംസ',
              avatar: 'detective',
              isHost: true,
              isBot: true,
              score: 0,
              roundScores: [],
              connected: true,
              joinedAt: now - 40000,
            },
            bot_sim_sharada: {
              id: 'bot_sim_sharada',
              name: 'ശാരദ',
              avatar: 'boat',
              isHost: false,
              isBot: true,
              score: 0,
              roundScores: [],
              connected: true,
              joinedAt: now - 25000,
            },
          },
          kickedIds: [],
          reactions: [],
          chat: [
            {
              id: 'sim_msg_2',
              playerId: 'system',
              playerName: 'Matrix Games',
              avatar: 'boat',
              text: 'Anyone up for a quick Oru Card! clash?',
              createdAt: now - 25000,
              system: true,
            },
          ],
          gameState: null,
          createdAt: now - 40000,
          updatedAt: now - 12000,
        },
        {
          code: 'TVM45',
          visibility: 'public',
          roomTitle: 'Onam Quiz Champions ⚡',
          hostId: 'bot_sim_kunjiraman',
          gameId: 'quiz-clash',
          status: 'lobby',
          players: {
            bot_sim_kunjiraman: {
              id: 'bot_sim_kunjiraman',
              name: 'കുഞ്ഞിരാമൻ',
              avatar: 'pencil',
              isHost: true,
              isBot: true,
              score: 0,
              roundScores: [],
              connected: true,
              joinedAt: now - 50000,
            },
            bot_sim_subaida: {
              id: 'bot_sim_subaida',
              name: 'സുബൈദ',
              avatar: 'elephant',
              isHost: false,
              isBot: true,
              score: 0,
              roundScores: [],
              connected: true,
              joinedAt: now - 35000,
            },
            bot_sim_kanaran: {
              id: 'bot_sim_kanaran',
              name: 'കണാരൻ',
              avatar: 'schoolbag',
              isHost: false,
              isBot: true,
              score: 0,
              roundScores: [],
              connected: true,
              joinedAt: now - 15000,
            },
          },
          kickedIds: [],
          reactions: [],
          chat: [],
          gameState: null,
          createdAt: now - 50000,
          updatedAt: now - 15000,
        },
        {
          code: 'DUEL1',
          visibility: 'public',
          roomTitle: '1v1 Carrom Clash 🎯',
          maxPlayers: 2,
          hostId: 'bot_sim_sulaiman',
          gameId: 'carrom-duel',
          status: 'lobby',
          players: {
            bot_sim_sulaiman: {
              id: 'bot_sim_sulaiman',
              name: 'സുലൈമാൻ',
              avatar: 'chaya',
              isHost: true,
              isBot: true,
              score: 0,
              roundScores: [],
              connected: true,
              joinedAt: now - 18000,
            },
          },
          kickedIds: [],
          reactions: [],
          chat: [],
          gameState: null,
          createdAt: now - 18000,
          updatedAt: now - 3000,
        },
      ];

      const summaries: Record<string, PublicRoomSummary> = {};
      simulatedRooms.forEach((rm) => {
        if (!localStorage.getItem(`${ROOM_KEY_PREFIX}${rm.code}`)) {
          localStorage.setItem(`${ROOM_KEY_PREFIX}${rm.code}`, JSON.stringify(rm));
        }
        const sum = toPublicSummary(rm);
        if (sum) summaries[rm.code] = { ...sum, simulated: true };
      });

      const existingIdx = this.readLocalPublicIndexMap();
      localStorage.setItem(
        PUBLIC_INDEX_KEY,
        JSON.stringify({ ...summaries, ...existingIdx })
      );
    } catch {
      // Ignore storage errors
    }
  }

  private notifyLocalListeners(code: string, room: RoomState | null) {
    const subs = this.listeners.get(code);
    if (!subs) return;
    subs.forEach((cb) => cb(room));
  }

  private notifyPublicListeners(list: PublicRoomSummary[]) {
    this.publicListeners.forEach((cb) => cb(list));
  }

  private readLocalRoom(code: string): RoomState | null {
    try {
      const raw = localStorage.getItem(`${ROOM_KEY_PREFIX}${code}`);
      return raw ? normalizeRoomState(JSON.parse(raw) as RoomState) : null;
    } catch {
      return null;
    }
  }

  private readLocalPublicIndexMap(): Record<string, PublicRoomSummary> {
    try {
      const raw = localStorage.getItem(PUBLIC_INDEX_KEY);
      return raw ? (JSON.parse(raw) as Record<string, PublicRoomSummary>) : {};
    } catch {
      return {};
    }
  }

  private readLocalPublicIndex(): PublicRoomSummary[] {
    const map = this.readLocalPublicIndexMap();
    return Object.values(map).sort((a, b) => b.updatedAt - a.updatedAt);
  }

  private syncLocalPublicEntry(room: RoomState) {
    const map = this.readLocalPublicIndexMap();
    const prev = map[room.code];
    const summary = toPublicSummary(room);

    if (summary) {
      map[room.code] = {
        ...summary,
        simulated: prev?.simulated && Object.values(room.players || {}).every((p) => p.isBot),
      };
    } else {
      delete map[room.code];
    }

    try {
      localStorage.setItem(PUBLIC_INDEX_KEY, JSON.stringify(map));
    } catch {
      // Ignore storage errors
    }

    const list = Object.values(map).sort((a, b) => b.updatedAt - a.updatedAt);
    this.channel?.postMessage({
      type: 'PUBLIC_ROOMS_UPDATED',
      list,
    } satisfies BroadcastPayload);
    this.notifyPublicListeners(list);
  }

  private async syncFirebasePublicEntry(room: RoomState) {
    if (!isValidOnlineRoomCode(room.code)) return;
    const db = getFirebaseDatabase();
    if (!db) return;
    await ensureFirebaseAuth();
    const summary = toPublicSummary(room);
    const pubRef = ref(db, `publicRooms/${room.code}`);
    if (summary) {
      await set(pubRef, summary);
    } else {
      await remove(pubRef);
    }
  }

  private writeLocalRoom(code: string, room: RoomState) {
    try {
      localStorage.setItem(`${ROOM_KEY_PREFIX}${code}`, JSON.stringify(room));
    } catch {
      // Ignore quota errors
    }
    this.syncLocalPublicEntry(room);
    this.channel?.postMessage({
      type: 'ROOM_UPDATED',
      code,
      room,
    } satisfies BroadcastPayload);
    this.notifyLocalListeners(code, room);
  }

  public async getRoom(rawCode: string): Promise<RoomState | null> {
    const code = normalizeRoomCode(rawCode);
    if (isLocalRoomCode(code)) {
      return localRoomStore.getRoom(code);
    }
    if (!isValidOnlineRoomCode(code)) {
      return null;
    }
    const db = getFirebaseDatabase();
    if (db) {
      await ensureFirebaseAuth();
      const snap = await get(ref(db, `rooms/${code}`));
      return snap.exists() ? normalizeRoomState(snap.val() as RoomState) : null;
    }
    return this.readLocalRoom(code);
  }

  public async createRoom(room: RoomState): Promise<void> {
    const normalized = stripUndefined(normalizeRoomState(room) ?? room);
    const code = normalizeRoomCode(normalized.code);
    normalized.code = code;
    if (isLocalRoomCode(code)) {
      localRoomStore.createRoom(normalized);
      return;
    }
    if (!isValidOnlineRoomCode(code)) {
      throw new Error('Invalid room code format');
    }
    const db = getFirebaseDatabase();
    if (db) {
      await ensureFirebaseAuth();
      await set(ref(db, `rooms/${code}`), normalized);
      await this.syncFirebasePublicEntry(normalized);
      return;
    }
    this.writeLocalRoom(code, normalized);
  }

  public async deleteRoom(code: string): Promise<void> {
    if (isLocalRoomCode(code)) {
      localRoomStore.deleteRoom(code);
    }
  }

  public async mutateRoom<TGame = unknown>(
    rawCode: string,
    mutator: (current: RoomState<TGame>) => RoomState<TGame> | null
  ): Promise<RoomState<TGame> | null> {
    const code = normalizeRoomCode(rawCode);
    if (isLocalRoomCode(code)) {
      return localRoomStore.mutateRoom<TGame>(code, mutator);
    }
    if (!isValidOnlineRoomCode(code)) {
      return null;
    }
    const db = getFirebaseDatabase();
    if (db) {
      await ensureFirebaseAuth();
      let resultRoom: RoomState<TGame> | null = null;
      await runTransaction(ref(db, `rooms/${code}`), (current) => {
        const normalizedCurrent = normalizeRoomState(current as RoomState<TGame> | null);
        if (!normalizedCurrent) return undefined;
        const nextRaw = mutator(normalizedCurrent);
        if (!nextRaw) return undefined;
        const next = stripUndefined(normalizeRoomState(nextRaw) ?? nextRaw);
        next.updatedAt = Date.now();
        resultRoom = next;
        return next;
      });
      if (resultRoom) {
        await this.syncFirebasePublicEntry(resultRoom);
      }
      return resultRoom;
    }

    const current = this.readLocalRoom(code) as RoomState<TGame> | null;
    if (!current) return null;
    const nextRaw = mutator(current);
    if (!nextRaw) return null;
    const next = normalizeRoomState(nextRaw) ?? nextRaw;
    next.updatedAt = Date.now();
    this.writeLocalRoom(code, next);
    return next;
  }

  public subscribeRoom(
    rawCode: string,
    callback: (room: RoomState | null) => void
  ): () => void {
    const code = normalizeRoomCode(rawCode);
    if (isLocalRoomCode(code)) {
      return localRoomStore.subscribeRoom(code, callback);
    }
    if (!isValidOnlineRoomCode(code)) {
      callback(null);
      return () => {};
    }
    const db = getFirebaseDatabase();
    if (db) {
      let active = true;
      let unsub: (() => void) | null = null;
      const roomRef = ref(db, `rooms/${code}`);

      void ensureFirebaseAuth().then(() => {
        if (!active) return;
        unsub = onValue(
          roomRef,
          (snap) => {
            callback(snap.exists() ? normalizeRoomState(snap.val() as RoomState) : null);
          },
          () => {
            // Ignore transient permission/network errors on teardown
          }
        );
      });

      return () => {
        active = false;
        unsub?.();
      };
    }

    let setForCode = this.listeners.get(code);
    if (!setForCode) {
      setForCode = new Set();
      this.listeners.set(code, setForCode);
    }
    setForCode.add(callback);

    callback(this.readLocalRoom(code));

    return () => {
      const currentSet = this.listeners.get(code);
      if (!currentSet) return;
      currentSet.delete(callback);
      if (currentSet.size === 0) {
        this.listeners.delete(code);
      }
    };
  }

  public async listPublicRooms(): Promise<PublicRoomSummary[]> {
    const db = getFirebaseDatabase();
    if (db) {
      await ensureFirebaseAuth();
      const snap = await get(ref(db, 'publicRooms'));
      if (!snap.exists()) return [];
      const val = snap.val() as Record<string, PublicRoomSummary>;
      return Object.values(val).sort((a, b) => b.updatedAt - a.updatedAt);
    }
    this.ensureSimulatedPublicRooms();
    return this.readLocalPublicIndex();
  }

  public subscribePublicRooms(
    callback: (rooms: PublicRoomSummary[]) => void
  ): () => void {
    const db = getFirebaseDatabase();
    if (db) {
      let active = true;
      let unsub: (() => void) | null = null;
      const pubRef = ref(db, 'publicRooms');

      void ensureFirebaseAuth().then(() => {
        if (!active) return;
        unsub = onValue(
          pubRef,
          (snap) => {
            if (!snap.exists()) {
              callback([]);
              return;
            }
            const val = snap.val() as Record<string, PublicRoomSummary>;
            callback(Object.values(val).sort((a, b) => b.updatedAt - a.updatedAt));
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

    this.ensureSimulatedPublicRooms();
    this.publicListeners.add(callback);
    callback(this.readLocalPublicIndex());

    return () => {
      this.publicListeners.delete(callback);
    };
  }
}

export const syncEngine = new SyncEngine();
