export type AvatarId =
  | 'chaya'
  | 'boat'
  | 'crown'
  | 'detective'
  | 'pencil'
  | 'coconut'
  | 'elephant'
  | 'schoolbag';

export interface Player {
  id: string;
  name: string;
  avatar: AvatarId;
  isHost: boolean;
  isBot?: boolean;
  score: number;
  roundScores: number[];
  connected: boolean;
  joinedAt: number;
}

export interface ReactionEvent {
  id: string;
  playerId: string;
  playerName: string;
  avatar: AvatarId;
  label: string;
  emoji: string;
  createdAt: number;
}

export interface ChatMessage {
  id: string;
  playerId: string;
  playerName: string;
  avatar: AvatarId;
  text: string;
  createdAt: number;
  system?: boolean;
}

export type RoomStatus = 'lobby' | 'playing';
export type RoomVisibility = 'private' | 'public';

export interface PublicRoomSummary {
  code: string;
  title: string;
  hostName: string;
  hostAvatar: AvatarId;
  gameId: string;
  playerCount: number;
  maxPlayers: number;
  status: RoomStatus;
  updatedAt: number;
  simulated?: boolean;
}

export interface RoomState<TGameState = unknown> {
  code: string;
  visibility: RoomVisibility;
  roomTitle?: string;
  maxPlayers?: number;
  hostId: string;
  gameId: string;
  status: RoomStatus;
  players: Record<string, Player>;
  kickedIds: string[];
  reactions: ReactionEvent[];
  chat: ChatMessage[];
  gameState: TGameState | null;
  createdAt: number;
  updatedAt: number;
}

export interface PlayerProfile {
  id: string;
  name: string;
  avatar: AvatarId;
}

export type SyncBackendMode = 'firebase' | 'local-broadcast';
