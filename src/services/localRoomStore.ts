import type { RoomState } from '../types/room';
import { normalizeRoomState } from './roomNormalizer';

/**
 * Synchronous in-memory room store for `LOCAL-*` rooms (Solo vs Bots & offline play).
 * Routes reads, mutations, and subscriptions without touching Firebase RTDB.
 */
class LocalRoomStore {
  private rooms = new Map<string, RoomState>();
  private listeners = new Map<string, Set<(room: RoomState | null) => void>>();

  private notify(code: string, room: RoomState | null) {
    const subs = this.listeners.get(code);
    if (!subs) return;
    subs.forEach((cb) => cb(room));
  }

  public getRoom(code: string): RoomState | null {
    const room = this.rooms.get(code);
    return room ? normalizeRoomState(room) : null;
  }

  public createRoom(room: RoomState): RoomState {
    const normalized = normalizeRoomState(room) ?? room;
    this.rooms.set(normalized.code, normalized);
    this.notify(normalized.code, normalized);
    return normalized;
  }

  public mutateRoom<TGame = unknown>(
    code: string,
    mutator: (current: RoomState<TGame>) => RoomState<TGame> | null
  ): RoomState<TGame> | null {
    const current = this.getRoom(code) as RoomState<TGame> | null;
    if (!current) return null;

    const nextRaw = mutator(current);
    if (!nextRaw) return null;

    const next = normalizeRoomState(nextRaw) ?? nextRaw;
    next.updatedAt = Date.now();
    this.rooms.set(code, next);
    this.notify(code, next);
    return next;
  }

  public deleteRoom(code: string): void {
    this.rooms.delete(code);
    this.notify(code, null);
  }

  public subscribeRoom(
    code: string,
    callback: (room: RoomState | null) => void
  ): () => void {
    let subs = this.listeners.get(code);
    if (!subs) {
      subs = new Set();
      this.listeners.set(code, subs);
    }
    subs.add(callback);

    callback(this.getRoom(code));

    return () => {
      const currentSet = this.listeners.get(code);
      if (!currentSet) return;
      currentSet.delete(callback);
      if (currentSet.size === 0) {
        this.listeners.delete(code);
      }
    };
  }
}

export const localRoomStore = new LocalRoomStore();
