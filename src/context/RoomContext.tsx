import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createQuickMatchGameState } from '../config/quickMatchRegistry';
import { isBrowserOffline } from '../services/firebaseConfig';
import { syncEngine } from '../services/syncEngine';
import { useSettings, type BotDifficulty, type DefaultTurnTimerPref } from './SettingsContext';
import type {
  AvatarId,
  ChatMessage,
  Player,
  PlayerProfile,
  ReactionEvent,
  RoomState,
  RoomVisibility,
  SyncBackendMode,
} from '../types/room';
import { AVATAR_OPTIONS } from '../utils/avatars';
import { pickRandomBotCharacters } from '../utils/botNames';
import { isPreviewEnvironment } from '../utils/env';
import {
  generateLocalRoomCode,
  generateRoomCode,
  isLocalRoomCode,
  isValidOnlineRoomCode,
  normalizeRoomCode,
} from '../utils/roomCode';
import {
  MAX_CHAT_MESSAGE_LENGTH,
  sanitizeChatText,
  sanitizePlayerName,
  sanitizeRoomTitle,
} from '../utils/sanitize';
import {
  awardMatrixCoins,
  recordRecentlyPlayed,
  syncVisitorIdentity,
  trackVisitorGameActivity,
} from '../services/communityService';

const PROFILE_STORAGE_KEY = 'matrixgames_player_profile_v1';
const ROOM_CREATE_COOLDOWN_KEY = 'matrixgames_last_room_created_at_v1';
const ROOM_CREATE_COOLDOWN_MS = 10_000;
const ROOM_SESSION_KEYS = [
  'matrixgames_active_room_v1',
  'matrixgames_last_room_v1',
  'matrixgames_room_session',
];
const MAX_PLAYERS = 8;

function readLastRoomCreatedAt(): number {
  try {
    const raw = localStorage.getItem(ROOM_CREATE_COOLDOWN_KEY);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeLastRoomCreatedAt(ts: number) {
  try {
    localStorage.setItem(ROOM_CREATE_COOLDOWN_KEY, String(ts));
  } catch {
    // Ignore storage issues
  }
}

function clearSavedRoomSession() {
  try {
    ROOM_SESSION_KEYS.forEach((key) => {
      sessionStorage.removeItem(key);
      localStorage.removeItem(key);
    });
  } catch {
    // Ignore storage issues
  }
}

function createUid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function loadSavedProfile(): PlayerProfile {
  try {
    const raw = sessionStorage.getItem(PROFILE_STORAGE_KEY) || localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PlayerProfile;
      if (parsed?.id && parsed?.name) {
        const clean = sanitizePlayerName(parsed.name, '');
        if (clean) {
          return { ...parsed, name: clean };
        }
      }
    }
    const savedName = sanitizePlayerName(localStorage.getItem('matrix_player_name'), '');
    const savedAvatar = (localStorage.getItem('matrix_player_avatar') as AvatarId | null) || 'mundu';
    if (savedName) {
      return { id: createUid(), name: savedName, avatar: savedAvatar };
    }
  } catch {
    // Ignore storage issues
  }
  return {
    id: createUid(),
    name: isPreviewEnvironment() ? 'Preview Admin' : '',
    avatar: isPreviewEnvironment() ? 'chaya' : 'mundu',
  };
}

interface RoomContextValue {
  profile: PlayerProfile;
  updateProfile: (name: string, avatar: AvatarId) => PlayerProfile;
  room: RoomState | null;
  playersList: Player[];
  currentPlayer: Player | null;
  isHost: boolean;
  isOnline: boolean;
  syncMode: SyncBackendMode;
  roomCreateCooldownSec: number;
  error: string | null;
  clearError: () => void;
  createRoom: (
    gameId: string,
    overrideProfile?: PlayerProfile,
    visibility?: RoomVisibility,
    roomTitle?: string,
    maxPlayers?: number
  ) => Promise<string>;
  createAiMatchRoom: (
    gameId: string,
    options: {
      botCount: number;
      difficulty: BotDifficulty;
      turnTimer: DefaultTurnTimerPref;
    },
    overrideProfile?: PlayerProfile
  ) => Promise<string>;
  quickMatch1v1: (
    gameId: string,
    overrideProfile?: PlayerProfile
  ) => Promise<{ code: string; matched: boolean }>;
  joinRoom: (rawCode: string, overrideProfile?: PlayerProfile) => Promise<boolean>;
  toggleRoomVisibility: (visibility: RoomVisibility) => Promise<void>;
  toggleRoomLock: (locked: boolean) => Promise<void>;
  leaveRoom: () => Promise<void>;
  kickPlayer: (playerId: string) => Promise<void>;
  changeGame: (gameId: string) => Promise<void>;
  addDemoBot: () => Promise<void>;
  removeDemoBot: (botId: string) => Promise<void>;
  sendReaction: (label: string, emoji: string) => Promise<void>;
  sendChatMessage: (text: string, asPlayer?: Player) => Promise<void>;
  setRoomStatus: (status: 'lobby' | 'playing') => Promise<void>;
  mutateRoomState: <TGame = unknown>(
    mutator: (current: RoomState<TGame>) => RoomState<TGame> | null
  ) => Promise<RoomState<TGame> | null>;
  resetScores: () => Promise<void>;
}

const RoomContext = createContext<RoomContextValue | null>(null);

export function RoomProvider({ children }: { children: ReactNode }) {
  const { settings } = useSettings();
  const [profile, setProfile] = useState<PlayerProfile>(loadSavedProfile);
  const [activeCode, setActiveCode] = useState<string | null>(null);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() => !isBrowserOffline());
  const [roomCreateCooldownSec, setRoomCreateCooldownSec] = useState<number>(() => {
    const remaining = ROOM_CREATE_COOLDOWN_MS - (Date.now() - readLastRoomCreatedAt());
    return remaining > 0 ? Math.ceil(remaining / 1000) : 0;
  });
  const lastCreateRef = useRef<number>(readLastRoomCreatedAt());
  const creatingRoomRef = useRef<boolean>(false);
  const roomUnsubRef = useRef<(() => void) | null>(null);
  const syncMode: SyncBackendMode = !isOnline ? 'local-broadcast' : syncEngine.getMode();

  useEffect(() => {
    if (roomCreateCooldownSec <= 0) return;
    const timer = window.setInterval(() => {
      const lastTs = Math.max(lastCreateRef.current, readLastRoomCreatedAt());
      const remaining = ROOM_CREATE_COOLDOWN_MS - (Date.now() - lastTs);
      if (remaining <= 0) {
        setRoomCreateCooldownSec(0);
      } else {
        setRoomCreateCooldownSec(Math.ceil(remaining / 1000));
      }
    }, 500);
    return () => window.clearInterval(timer);
  }, [roomCreateCooldownSec]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onProfileRestored = (ev: Event) => {
      const detail = (ev as CustomEvent<{ name?: string; avatar?: AvatarId }>).detail;
      if (!detail?.name) return;
      setProfile((prev) => {
        if (prev.name.trim()) return prev;
        return {
          ...prev,
          name: sanitizePlayerName(detail.name, prev.name),
          avatar: detail.avatar || prev.avatar,
        };
      });
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('matrix:profile-restored', onProfileRestored);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('matrix:profile-restored', onProfileRestored);
    };
  }, []);

  const updateProfile = useCallback((name: string, avatar: AvatarId): PlayerProfile => {
    const trimmed = sanitizePlayerName(name, 'Guest');
    const next: PlayerProfile = {
      id: profile.id || createUid(),
      name: trimmed,
      avatar,
    };
    setProfile(next);
    try {
      // sessionStorage keeps each browser tab unique for easy multi-tab testing!
      sessionStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(next));
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify({ ...next, id: next.id }));
      localStorage.setItem('matrix_player_name', trimmed);
      localStorage.setItem('matrix_player_avatar', avatar);
    } catch {
      // Ignore storage errors
    }
    void syncVisitorIdentity(trimmed, avatar);
    if (activeCode) {
      void syncEngine.mutateRoom(activeCode, (curr) => {
        const me = curr.players?.[next.id];
        if (!me) return null;
        return {
          ...curr,
          players: {
            ...curr.players,
            [next.id]: { ...me, name: trimmed, avatar },
          },
        };
      });
    }
    return next;
  }, [activeCode, profile.id]);

  useEffect(() => {
    roomUnsubRef.current?.();
    roomUnsubRef.current = null;

    if (!activeCode) {
      return;
    }

    let active = true;
    const unsub = syncEngine.subscribeRoom(activeCode, (nextRoom) => {
      if (!active) return;
      if (!nextRoom) {
        setRoom(null);
        return;
      }
      if (nextRoom.kickedIds?.includes(profile.id)) {
        clearSavedRoomSession();
        setError('Host removed you from the room.');
        setActiveCode(null);
        setRoom(null);
        return;
      }
      setRoom(nextRoom);
    });
    roomUnsubRef.current = unsub;

    return () => {
      active = false;
      unsub();
      if (roomUnsubRef.current === unsub) {
        roomUnsubRef.current = null;
      }
    };
  }, [activeCode, profile.id]);

  // Auto-dismiss room errors after 2.5s so toasts never linger
  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(null), 2500);
    return () => clearTimeout(t);
  }, [error]);

  const clearError = useCallback(() => setError(null), []);

  const createRoom = useCallback(
    async (
      gameId: string,
      overrideProfile?: PlayerProfile,
      visibility: RoomVisibility = 'private',
      roomTitle?: string,
      maxPlayers = MAX_PLAYERS
    ): Promise<string> => {
      setError(null);
      if (creatingRoomRef.current) {
        return '';
      }

      const lastCreatedAt = Math.max(lastCreateRef.current, readLastRoomCreatedAt());
      const elapsed = Date.now() - lastCreatedAt;
      if (elapsed < ROOM_CREATE_COOLDOWN_MS) {
        const waitSec = Math.max(1, Math.ceil((ROOM_CREATE_COOLDOWN_MS - elapsed) / 1000));
        setRoomCreateCooldownSec(waitSec);
        setError(`Please wait ${waitSec}s before creating another room.`);
        return '';
      }

      creatingRoomRef.current = true;
      const attemptTs = Date.now();
      lastCreateRef.current = attemptTs;
      writeLastRoomCreatedAt(attemptTs);
      setRoomCreateCooldownSec(Math.ceil(ROOM_CREATE_COOLDOWN_MS / 1000));

      try {
        const activeProfile = overrideProfile ?? profile;
        const cleanName = sanitizePlayerName(activeProfile.name, 'Player 1');
        const cleanTitle = sanitizeRoomTitle(roomTitle, `${cleanName}'s Bench`);

        const offline = isBrowserOffline();
        let code = offline ? generateLocalRoomCode() : generateRoomCode();
        for (let i = 0; i < 4; i += 1) {
          const existing = await syncEngine.getRoom(code);
          if (!existing) break;
          code = offline ? generateLocalRoomCode() : generateRoomCode();
        }

        const now = Date.now();
        const hostPlayer: Player = {
          id: activeProfile.id,
          name: cleanName,
          avatar: activeProfile.avatar,
          isHost: true,
          score: 0,
          roundScores: [],
          connected: true,
          joinedAt: now,
        };

        const initialRoom: RoomState = {
          code,
          visibility,
          roomTitle: cleanTitle,
          maxPlayers,
          hostId: activeProfile.id,
          gameId,
          status: 'lobby',
          players: {
            [activeProfile.id]: hostPlayer,
          },
          kickedIds: [],
          reactions: [],
          chat: [
            {
              id: createUid(),
              playerId: 'system',
              playerName: 'Matrix Games',
              avatar: 'coconut',
              text: `${cleanName} opened a ${visibility} table! Share code ${code}.`.slice(
                0,
                MAX_CHAT_MESSAGE_LENGTH
              ),
              createdAt: now,
              system: true,
            },
          ],
          gameState: null,
          createdAt: now,
          updatedAt: now,
        };

        await syncEngine.createRoom(initialRoom);
        setActiveCode(code);
        setRoom(initialRoom);
        return code;
      } catch {
        setError('Could not create room right now. Please try again shortly.');
        return '';
      } finally {
        creatingRoomRef.current = false;
      }
    },
    [profile]
  );

  const createAiMatchRoom = useCallback(
    async (
      gameId: string,
      options: {
        botCount: number;
        difficulty: BotDifficulty;
        turnTimer: DefaultTurnTimerPref;
      },
      overrideProfile?: PlayerProfile
    ): Promise<string> => {
      setError(null);
      const activeProfile = overrideProfile ?? profile;
      const cleanName = sanitizePlayerName(activeProfile.name, 'Player 1');

      let code = generateLocalRoomCode();
      for (let i = 0; i < 4; i += 1) {
        const existing = await syncEngine.getRoom(code);
        if (!existing) break;
        code = generateLocalRoomCode();
      }

      const now = Date.now();
      const hostPlayer: Player = {
        id: activeProfile.id,
        name: cleanName,
        avatar: activeProfile.avatar,
        isHost: true,
        score: 0,
        roundScores: [],
        connected: true,
        joinedAt: now,
      };

      const playersMap: Record<string, Player> = {
        [hostPlayer.id]: hostPlayer,
      };

      const count = Math.max(1, Math.min(MAX_PLAYERS - 1, options.botCount));
      const pickedBots = pickRandomBotCharacters(count, [cleanName], settings.language);
      pickedBots.forEach((candidate, i) => {
        const botId = `bot_${createUid()}`;
        playersMap[botId] = {
          id: botId,
          name: candidate.name,
          avatar: candidate.avatar,
          isHost: false,
          isBot: true,
          score: 0,
          roundScores: [],
          connected: true,
          joinedAt: now + i + 1,
        };
      });

      const orderedPlayers = Object.values(playersMap).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      const gameState = createQuickMatchGameState(gameId, orderedPlayers, {
        turnTimer: options.turnTimer,
        difficulty: options.difficulty,
      });

      const initialRoom: RoomState = {
        code,
        visibility: 'private',
        roomTitle: sanitizeRoomTitle(`${cleanName} vs AI`, 'Solo vs AI'),
        maxPlayers: orderedPlayers.length,
        hostId: activeProfile.id,
        gameId,
        status: gameState ? 'playing' : 'lobby',
        players: playersMap,
        kickedIds: [],
        reactions: [],
        chat: [
          {
            id: createUid(),
            playerId: 'system',
            playerName: 'Matrix Games',
            avatar: 'coconut',
            text: `${cleanName} started Solo vs AI (${count} Bot${count === 1 ? '' : 's'})!`.slice(
              0,
              MAX_CHAT_MESSAGE_LENGTH
            ),
            createdAt: now,
            system: true,
          },
        ],
        gameState,
        createdAt: now,
        updatedAt: now,
      };

      await syncEngine.createRoom(initialRoom);
      setActiveCode(code);
      setRoom(initialRoom);
      return code;
    },
    [profile, settings.language]
  );

  const quickMatch1v1 = useCallback(
    async (
      gameId: string,
      overrideProfile?: PlayerProfile
    ): Promise<{ code: string; matched: boolean }> => {
      setError(null);
      const activeProfile = overrideProfile ?? profile;
      const openRooms = await syncEngine.listPublicRooms();
      const target = openRooms.find(
        (r) =>
          r.maxPlayers === 2 &&
          r.playerCount < 2 &&
          r.status === 'lobby' &&
          (gameId === 'any' || r.gameId === gameId)
      );

      if (target) {
        await syncEngine.mutateRoom(target.code, (curr) => {
          const players = { ...(curr.players || {}) };
          if (Object.keys(players).length >= 2 && !players[activeProfile.id]) {
            return null;
          }
          const cleanName = sanitizePlayerName(activeProfile.name, 'Challenger');
          const currentHost = players[curr.hostId];
          const promote = Boolean(currentHost?.isBot);
          if (promote && currentHost) {
            players[curr.hostId] = { ...currentHost, isHost: false };
          }
          players[activeProfile.id] = {
            id: activeProfile.id,
            name: cleanName,
            avatar: activeProfile.avatar,
            isHost: promote,
            score: 0,
            roundScores: [],
            connected: true,
            joinedAt: Date.now(),
          };
          return {
            ...curr,
            maxPlayers: 2,
            hostId: promote ? activeProfile.id : curr.hostId,
            players,
          };
        });
        setActiveCode(target.code);
        return { code: target.code, matched: true };
      }

      const fallbackGame = gameId === 'any' ? 'carrom-duel' : gameId;
      const cleanName = sanitizePlayerName(activeProfile.name, 'Player 1');
      const code = await createRoom(
        fallbackGame,
        activeProfile,
        'public',
        sanitizeRoomTitle(`${cleanName} — 1v1 Duel ⚡`, '1v1 Duel ⚡'),
        2
      );
      return { code, matched: false };
    },
    [createRoom, profile]
  );

  const joinRoom = useCallback(
    async (rawCode: string, overrideProfile?: PlayerProfile): Promise<boolean> => {
      setError(null);
      const code = normalizeRoomCode(rawCode);
      if (!isLocalRoomCode(code) && !isValidOnlineRoomCode(code)) {
        setError('Enter a valid 5-character room code (e.g. KRL88).');
        return false;
      }

      const existing = await syncEngine.getRoom(code);
      if (!existing) {
        setError(`Room "${code}" not found. Double-check the code or create a new room!`);
        return false;
      }

      const activeProfile = overrideProfile ?? profile;
      if (existing.kickedIds?.includes(activeProfile.id)) {
        setError('You were removed from this room by the host.');
        return false;
      }

      const roomCap = existing.maxPlayers ?? MAX_PLAYERS;
      const playerCount = Object.keys(existing.players || {}).length;
      const alreadyInRoom = Boolean(existing.players?.[activeProfile.id]);
      if (!alreadyInRoom && existing.locked) {
        setError(`Room ${code} is locked by the host.`);
        return false;
      }
      if (!alreadyInRoom && playerCount >= roomCap) {
        setError(`Room ${code} is full (max ${roomCap} players).`);
        return false;
      }

      const cleanName = sanitizePlayerName(activeProfile.name, `Friend ${playerCount + 1}`);
      const now = Date.now();

      await syncEngine.mutateRoom(code, (curr) => {
        const currentPlayers = { ...(curr.players || {}) };
        const prevPlayer = currentPlayers[activeProfile.id];
        const currentHost = currentPlayers[curr.hostId];
        const promoteToHost = Boolean(currentHost?.isBot);
        let nextHostId = curr.hostId;

        if (promoteToHost && currentHost) {
          currentPlayers[curr.hostId] = { ...currentHost, isHost: false };
          nextHostId = activeProfile.id;
        }

        currentPlayers[activeProfile.id] = prevPlayer
          ? {
              ...prevPlayer,
              name: cleanName,
              avatar: activeProfile.avatar,
              isHost: nextHostId === activeProfile.id,
              connected: true,
            }
          : {
              id: activeProfile.id,
              name: cleanName,
              avatar: activeProfile.avatar,
              isHost: nextHostId === activeProfile.id,
              score: 0,
              roundScores: [],
              connected: true,
              joinedAt: now,
            };

        const chat = [...(curr.chat || [])];
        if (!prevPlayer) {
          chat.push({
            id: createUid(),
            playerId: 'system',
            playerName: 'Matrix Games',
            avatar: activeProfile.avatar,
            text: (promoteToHost
              ? `${cleanName} joined and took over as Room Host!`
              : `${cleanName} joined the table!`
            ).slice(0, MAX_CHAT_MESSAGE_LENGTH),
            createdAt: now,
            system: true,
          });
        }

        return {
          ...curr,
          hostId: nextHostId,
          players: currentPlayers,
          chat: chat.slice(-40),
        };
      });

      setActiveCode(code);
      return true;
    },
    [profile]
  );

  const leaveRoom = useCallback(async () => {
    const code = activeCode ?? room?.code ?? null;
    const myId = profile.id;

    // Immediately unsubscribe, clear session keys, and clear local room state
    // so late Firebase snapshots or stale storage can never pull the user back.
    roomUnsubRef.current?.();
    roomUnsubRef.current = null;
    clearSavedRoomSession();
    setActiveCode(null);
    setRoom(null);
    setError(null);

    if (!code) return;

    try {
      await syncEngine.mutateRoom(code, (curr) => {
        const nextPlayers = { ...(curr.players || {}) };
        const leaving = nextPlayers[myId];
        delete nextPlayers[myId];

        const remaining = Object.values(nextPlayers).sort((a, b) => a.joinedAt - b.joinedAt);
        let nextHostId = curr.hostId;
        if (curr.hostId === myId && remaining.length > 0) {
          const humanCandidate = remaining.find((p) => !p.isBot) ?? remaining[0];
          nextHostId = humanCandidate.id;
          nextPlayers[nextHostId] = { ...humanCandidate, isHost: true };
        }

        const chat = [...(curr.chat || [])];
        if (leaving) {
          chat.push({
            id: createUid(),
            playerId: 'system',
            playerName: 'Matrix Games',
            avatar: leaving.avatar,
            text: `${leaving.name} left the table.`,
            createdAt: Date.now(),
            system: true,
          });
        }

        return {
          ...curr,
          hostId: nextHostId,
          players: nextPlayers,
          chat: chat.slice(-40),
        };
      });
      if (isLocalRoomCode(code)) {
        await syncEngine.deleteRoom(code);
      }
    } catch {
      // Room state already cleared locally; ignore transient network failure
    }
  }, [activeCode, profile.id, room?.code]);

  const toggleRoomLock = useCallback(
    async (locked: boolean) => {
      if (!activeCode || !room || room.hostId !== profile.id) return;
      await syncEngine.mutateRoom(activeCode, (curr) => ({
        ...curr,
        locked,
      }));
    },
    [activeCode, profile.id, room]
  );

  const kickPlayer = useCallback(
    async (playerId: string) => {
      if (!activeCode || !room || room.hostId !== profile.id || playerId === profile.id) return;
      await syncEngine.mutateRoom(activeCode, (curr) => {
        const nextPlayers = { ...(curr.players || {}) };
        const kicked = nextPlayers[playerId];
        delete nextPlayers[playerId];

        const kickedIds = kicked?.isBot
          ? curr.kickedIds || []
          : Array.from(new Set([...(curr.kickedIds || []), playerId]));

        return {
          ...curr,
          players: nextPlayers,
          kickedIds,
          chat: [
            ...(curr.chat || []),
            {
              id: createUid(),
              playerId: 'system',
              playerName: 'Matrix Games',
              avatar: 'detective' as AvatarId,
              text: `${kicked?.name ?? 'Player'} was removed from the room.`,
              createdAt: Date.now(),
              system: true,
            },
          ].slice(-40),
        };
      });
    },
    [activeCode, profile.id, room]
  );

  const changeGame = useCallback(
    async (gameId: string) => {
      if (!activeCode || !room || room.hostId !== profile.id) return;
      await syncEngine.mutateRoom(activeCode, (curr) => ({
        ...curr,
        gameId,
        status: 'lobby',
        gameState: null,
      }));
    },
    [activeCode, profile.id, room]
  );

  const addDemoBot = useCallback(async () => {
    if (!activeCode || !room || room.hostId !== profile.id) return;
    await syncEngine.mutateRoom(activeCode, (curr) => {
      const existingList = Object.values(curr.players || {});
      const cap = curr.maxPlayers ?? MAX_PLAYERS;
      if (existingList.length >= cap) return null;

      const usedNames = new Set(existingList.map((p) => p.name));
      const [candidate] = pickRandomBotCharacters(1, usedNames, settings.language);
      if (!candidate) return null;

      const botId = `bot_${createUid()}`;
      const botPlayer: Player = {
        id: botId,
        name: candidate.name,
        avatar: candidate.avatar,
        isHost: false,
        isBot: true,
        score: 0,
        roundScores: [],
        connected: true,
        joinedAt: Date.now(),
      };

      return {
        ...curr,
        players: {
          ...curr.players,
          [botId]: botPlayer,
        },
        chat: [
          ...(curr.chat || []),
          {
            id: createUid(),
            playerId: 'system',
            playerName: 'Matrix Games',
            avatar: candidate.avatar,
            text: `${candidate.name} (Practice Bot) pulled up a chair!`,
            createdAt: Date.now(),
            system: true,
          },
        ].slice(-40),
      };
    });
  }, [activeCode, profile.id, room, settings.language]);

  const removeDemoBot = useCallback(
    async (botId: string) => {
      if (!activeCode || !room || room.hostId !== profile.id) return;
      await syncEngine.mutateRoom(activeCode, (curr) => {
        const nextPlayers = { ...(curr.players || {}) };
        if (!nextPlayers[botId]?.isBot) return null;
        delete nextPlayers[botId];
        return {
          ...curr,
          players: nextPlayers,
        };
      });
    },
    [activeCode, profile.id, room]
  );

  const sendReaction = useCallback(
    async (label: string, emoji: string) => {
      if (!activeCode || !room) return;
      const sender = room.players?.[profile.id];
      const reaction: ReactionEvent = {
        id: createUid(),
        playerId: profile.id,
        playerName: sanitizePlayerName(sender?.name || profile.name, 'Friend'),
        avatar: sender?.avatar || profile.avatar,
        label,
        emoji,
        createdAt: Date.now(),
      };

      await syncEngine.mutateRoom(activeCode, (curr) => ({
        ...curr,
        reactions: [...(curr.reactions || []), reaction].slice(-12),
      }));
    },
    [activeCode, profile.avatar, profile.id, profile.name, room]
  );

  const sendChatMessage = useCallback(
    async (text: string, asPlayer?: Player) => {
      const clean = sanitizeChatText(text);
      if (!clean || !activeCode || !room) return;

      const sender = asPlayer ?? room.players?.[profile.id];
      const msg: ChatMessage = {
        id: createUid(),
        playerId: sender?.id || profile.id,
        playerName: sanitizePlayerName(sender?.name || profile.name, 'Friend'),
        avatar: sender?.avatar || profile.avatar,
        text: clean,
        createdAt: Date.now(),
      };

      await syncEngine.mutateRoom(activeCode, (curr) => ({
        ...curr,
        chat: [...(curr.chat || []), msg].slice(-40),
      }));
    },
    [activeCode, profile.avatar, profile.id, profile.name, room]
  );

  const setRoomStatus = useCallback(
    async (status: 'lobby' | 'playing') => {
      if (!activeCode) return;
      await syncEngine.mutateRoom(activeCode, (curr) => ({
        ...curr,
        status,
      }));
    },
    [activeCode]
  );

  const toggleRoomVisibility = useCallback(
    async (visibility: RoomVisibility) => {
      if (!activeCode || !room || room.hostId !== profile.id) return;
      await syncEngine.mutateRoom(activeCode, (curr) => ({
        ...curr,
        visibility,
      }));
    },
    [activeCode, profile.id, room]
  );

  const resetScores = useCallback(async () => {
    if (!activeCode) return;
    await syncEngine.mutateRoom(activeCode, (curr) => {
      const nextPlayers: Record<string, Player> = {};
      Object.entries(curr.players || {}).forEach(([id, p]) => {
        nextPlayers[id] = {
          ...p,
          score: 0,
          roundScores: [],
        };
      });
      return {
        ...curr,
        players: nextPlayers,
      };
    });
  }, [activeCode]);

  const mutateRoomState = useCallback(
    async <TGame = unknown>(
      mutator: (current: RoomState<TGame>) => RoomState<TGame> | null
    ): Promise<RoomState<TGame> | null> => {
      if (!activeCode) return null;
      return syncEngine.mutateRoom<TGame>(activeCode, mutator);
    },
    [activeCode]
  );

  const playersList = useMemo(() => {
    if (!room?.players) return [];
    return Object.values(room.players).sort((a, b) => a.joinedAt - b.joinedAt);
  }, [room]);

  const currentPlayer = useMemo(() => {
    if (!room?.players) return null;
    return room.players[profile.id] ?? null;
  }, [profile.id, room]);

  const isHost = Boolean(room && room.hostId === profile.id);

  const rewardedMatchRef = useRef<string>('');
  const recordedRecentRef = useRef<string>('');
  const activeTrackedGameRef = useRef<string | null>(null);

  // Record recently played games, visitor game activity, & Matrix Coins cleanly
  useEffect(() => {
    const isPlaying = Boolean(room && room.status === 'playing' && room.gameId);
    const activeGame = isPlaying && room ? room.gameId : null;
    if (activeTrackedGameRef.current !== activeGame) {
      activeTrackedGameRef.current = activeGame;
      if (activeGame && room) {
        const recentKey = `${room.code}:${room.gameId}:${room.createdAt}`;
        const shouldCountPlay = recordedRecentRef.current !== recentKey;
        if (shouldCountPlay) {
          recordedRecentRef.current = recentKey;
          recordRecentlyPlayed(room.gameId);
        }
        void trackVisitorGameActivity(activeGame, shouldCountPlay);
      } else {
        void trackVisitorGameActivity(null, false);
      }
    }

    if (!room) return;
    if (room.status === 'playing') {
      const recentKey = `${room.code}:${room.gameId}:${room.createdAt}`;
      if (recordedRecentRef.current !== recentKey) {
        recordedRecentRef.current = recentKey;
        recordRecentlyPlayed(room.gameId);
      }
    }
    const gs = room.gameState as { phase?: string; winnerId?: string | null } | null;
    const phase = gs?.phase;
    const isMatchEnd =
      phase === 'podium' ||
      phase === 'finished' ||
      phase === 'match-win' ||
      phase === 'match-summary';
    if (!isMatchEnd) {
      rewardedMatchRef.current = '';
      return;
    }
    const rewardKey = `${room.code}:${room.gameId}:${phase}:${room.createdAt}`;
    if (rewardedMatchRef.current === rewardKey) return;
    rewardedMatchRef.current = rewardKey;

    const allPlayers = Object.values(room.players || {});
    const maxScore = Math.max(0, ...allPlayers.map((p) => p.score || 0));
    const myScore = room.players?.[profile.id]?.score || 0;
    const isWinner =
      gs?.winnerId === profile.id || (maxScore > 0 && myScore >= maxScore);
    const coinsDelta = isWinner ? (allPlayers.length >= 4 ? 150 : 100) : 50;
    void awardMatrixCoins(
      profile.id,
      profile.name || 'Player 1',
      profile.avatar || AVATAR_OPTIONS[0].id,
      coinsDelta
    );
  }, [profile.avatar, profile.id, profile.name, room]);

  const value: RoomContextValue = {
    profile,
    updateProfile,
    room,
    playersList,
    currentPlayer,
    isHost,
    isOnline,
    syncMode,
    roomCreateCooldownSec,
    error,
    clearError,
    createRoom,
    createAiMatchRoom,
    quickMatch1v1,
    joinRoom,
    toggleRoomVisibility,
    toggleRoomLock,
    leaveRoom,
    kickPlayer,
    changeGame,
    addDemoBot,
    removeDemoBot,
    sendReaction,
    sendChatMessage,
    setRoomStatus,
    mutateRoomState,
    resetScores,
  };

  return <RoomContext.Provider value={value}>{children}</RoomContext.Provider>;
}

export function useRoom() {
  const ctx = useContext(RoomContext);
  if (!ctx) {
    throw new Error('useRoom must be used inside RoomProvider');
  }
  return ctx;
}
