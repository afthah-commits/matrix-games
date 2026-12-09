import type { Player, RoomState } from '../types/room';

type Dict = Record<string, unknown>;

/**
 * Safely converts a Firebase RTDB value (which may be `undefined`, `null`,
 * a genuine array, or a numeric-keyed object like `{ "0": x }`) back into an array.
 */
export function ensureArray<T = unknown>(val: unknown): T[] {
  if (Array.isArray(val)) return val as T[];
  if (val && typeof val === 'object') {
    const entries = Object.entries(val as Dict);
    if (entries.length > 0 && entries.every(([k]) => /^\d+$/.test(k))) {
      return entries
        .sort((a, b) => Number(a[0]) - Number(b[0]))
        .map(([, v]) => v as T);
    }
  }
  return [];
}

function ensureRecord<T = unknown>(val: unknown): Record<string, T> {
  if (val && typeof val === 'object' && !Array.isArray(val)) {
    return val as Record<string, T>;
  }
  return {};
}

/**
 * Normalizes every player record inside `room.players` so arrays stripped
 * by Firebase Realtime Database (`roundScores: []`) always exist.
 */
function normalizePlayers(playersRaw: unknown): Record<string, Player> {
  const players = ensureRecord<Player>(playersRaw);
  const out: Record<string, Player> = {};
  for (const [id, p] of Object.entries(players)) {
    if (!p || typeof p !== 'object') continue;
    out[id] = {
      ...p,
      roundScores: ensureArray<number>(p.roundScores),
    };
  }
  return out;
}

const KNOWN_ARRAY_FIELDS = [
  'chits',
  'selectedSuspectIds',
  'roundHistory',
  'log',
  'strokes',
  'guessedPlayerIds',
  'guesses',
  'wordChoices',
  'clues',
  'readyPlayerIds',
  'imposterIds',
  'usedWords',
  'turnOrder',
  'activePlayerIds',
  'playerOrder',
  'lastMovePath',
  'chainHistory',
  'chain',
  'boneyard',
  'sequence',
  'words',
  'eliminatedIds',
  'winningCells',
  'rotationOrder',
  'lastSteps',
  'calledNumbers',
  'flippedIndices',
  'matchedPairs',
  'deck',
  'discardPile',
  'questions',
  'coins',
  'usedLetters',
  'roundResults',
];

const KNOWN_RECORD_FIELDS = [
  'edges',
  'boxes',
  'scores',
  'ballPicks',
  'fleets',
  'tapsByPlayer',
  'votes',
  'daubs',
  'submissions',
  'peerOverrides',
  'teams',
  'playerTeams',
  'cardsByPlayer',
  'hands',
  'pointsByPlayer',
];

/**
 * Normalizes a game's `gameState` object against Firebase RTDB's quirk of
 * stripping empty arrays (`[]`) and empty objects (`{}`).
 */
export function normalizeGameState(gameId: string, rawState: unknown): unknown {
  if (!rawState || typeof rawState !== 'object' || Array.isArray(rawState)) {
    return rawState ?? null;
  }

  const gs: Dict = { ...(rawState as Dict) };

  // 1. Repair any known array or object-encoded array fields already expected across games
  for (const field of KNOWN_ARRAY_FIELDS) {
    if (field in gs) {
      gs[field] = ensureArray(gs[field]);
    }
  }

  for (const field of KNOWN_RECORD_FIELDS) {
    if (field in gs && (gs[field] === null || gs[field] === undefined)) {
      gs[field] = {};
    }
  }

  // 2. Game-specific schema defaults for arrays & nested objects Firebase may omit completely
  switch (gameId) {
    case 'kallanum-policeum': {
      gs.chits = ensureArray(gs.chits);
      gs.selectedSuspectIds = ensureArray(gs.selectedSuspectIds);
      gs.roundHistory = ensureArray(gs.roundHistory);
      if (gs.settings && typeof gs.settings === 'object') {
        const s = { ...(gs.settings as Dict) };
        s.roles = ensureArray(s.roles);
        gs.settings = s;
      }
      break;
    }
    case 'kattakali': {
      gs.edges = ensureRecord(gs.edges);
      gs.boxes = ensureRecord(gs.boxes);
      gs.scores = ensureRecord(gs.scores);
      gs.turnOrder = ensureArray(gs.turnOrder);
      gs.activePlayerIds = ensureArray(gs.activePlayerIds);
      break;
    }
    case 'hand-cricket': {
      gs.ballPicks = ensureRecord(gs.ballPicks);
      gs.turnOrder = ensureArray(gs.turnOrder);
      if (gs.innings1 && typeof gs.innings1 === 'object') {
        const i1 = { ...(gs.innings1 as Dict) };
        i1.log = ensureArray(i1.log);
        gs.innings1 = i1;
      }
      if (gs.innings2 && typeof gs.innings2 === 'object') {
        const i2 = { ...(gs.innings2 as Dict) };
        i2.log = ensureArray(i2.log);
        gs.innings2 = i2;
      }
      break;
    }
    case 'vadamvali': {
      gs.playerTeams = ensureRecord(gs.playerTeams);
      gs.tapsByPlayer = ensureRecord(gs.tapsByPlayer);
      gs.roundHistory = ensureArray(gs.roundHistory);
      break;
    }
    case 'pambum-koniyum': {
      gs.playerOrder = ensureArray(gs.playerOrder);
      gs.lastMovePath = ensureArray(gs.lastMovePath);
      gs.positions = ensureRecord(gs.positions);
      break;
    }
    case 'varayum-oohavum': {
      gs.turnOrder = ensureArray(gs.turnOrder);
      gs.wordChoices = ensureArray(gs.wordChoices);
      gs.strokes = ensureArray(gs.strokes).map((st) => {
        if (!st || typeof st !== 'object') return st;
        const stroke = st as Dict;
        return { ...stroke, points: ensureArray(stroke.points) };
      });
      gs.guesses = ensureArray(gs.guesses);
      gs.guessedPlayerIds = ensureArray(gs.guessedPlayerIds);
      gs.roundHistory = ensureArray(gs.roundHistory);
      break;
    }
    case 'pallankuzhi': {
      const pits = ensureArray<number>(gs.pits);
      gs.pits = pits.length === 14 ? pits : Array.from({ length: 14 }, (_, i) => pits[i] ?? 0);
      gs.lastSteps = ensureArray(gs.lastSteps);
      gs.playerIds = ensureArray(gs.playerIds);
      gs.scores = ensureRecord(gs.scores);
      break;
    }
    case 'kallan-aaru': {
      gs.turnOrder = ensureArray(gs.turnOrder);
      gs.readyPlayerIds = ensureArray(gs.readyPlayerIds);
      gs.clues = ensureArray(gs.clues);
      gs.imposterIds = ensureArray(gs.imposterIds);
      gs.usedWords = ensureArray(gs.usedWords);
      gs.votes = ensureRecord(gs.votes);
      gs.roundHistory = ensureArray(gs.roundHistory);
      break;
    }
    case 'kappal-yuddham': {
      gs.turnOrder = ensureArray(gs.turnOrder);
      const rawFleets = ensureRecord<Dict>(gs.fleets);
      const normalizedFleets: Record<string, Dict> = {};
      for (const [pid, fleet] of Object.entries(rawFleets)) {
        if (!fleet || typeof fleet !== 'object') continue;
        const ships = ensureArray<Dict>(fleet.ships).map((sh) => ({
          ...sh,
          cells: ensureArray(sh.cells),
        }));
        normalizedFleets[pid] = {
          ...fleet,
          ships,
          shotsReceived: ensureRecord(fleet.shotsReceived),
        };
      }
      gs.fleets = normalizedFleets;
      break;
    }
    case 'connect-four': {
      gs.rotationOrder = ensureArray(gs.rotationOrder);
      gs.winningCells = ensureArray(gs.winningCells);
      const board = ensureArray<number>(gs.board);
      gs.board = board.length === 42 ? board : Array.from({ length: 42 }, (_, i) => board[i] ?? 0);
      break;
    }
    case 'word-chain': {
      gs.turnOrder = ensureArray(gs.turnOrder);
      gs.chainHistory = ensureArray(gs.chainHistory);
      gs.usedWords = ensureArray(gs.usedWords);
      gs.eliminatedIds = ensureArray(gs.eliminatedIds);
      break;
    }
    case 'carrom-duel': {
      gs.rotationOrder = ensureArray(gs.rotationOrder);
      gs.playerIds = ensureArray(gs.playerIds);
      gs.coins = ensureArray(gs.coins);
      break;
    }
    case 'bingo': {
      gs.playerOrder = ensureArray(gs.playerOrder);
      gs.calledNumbers = ensureArray(gs.calledNumbers);
      gs.scores = ensureRecord(gs.scores);
      gs.readyPlayers = ensureRecord(gs.readyPlayers);
      const rawCards = ensureRecord<unknown>((rawState as Dict).cards);
      const cards: Record<string, number[]> = {};
      for (const [pid, card] of Object.entries(rawCards)) {
        const values = ensureArray<number>(card);
        // 0 marks an empty cell — the grid starts blank and fills up as the
        // player places numbers 1..25 by drag or tap.
        cards[pid] = Array.from({ length: 25 }, (_, i) => {
          const v = values[i];
          return typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 25 ? v : 0;
        });
      }
      gs.cards = cards;
      const rawLines = ensureRecord<unknown>(gs.linesByPlayer);
      const linesByPlayer: Record<string, string[]> = {};
      for (const [pid, lines] of Object.entries(rawLines)) {
        linesByPlayer[pid] = ensureArray<string>(lines);
      }
      gs.linesByPlayer = linesByPlayer;
      break;
    }
    case 'tambola': {
      gs.calledNumbers = ensureArray(gs.calledNumbers);
      gs.turnOrder = ensureArray(gs.turnOrder);
      gs.daubs = ensureRecord(gs.daubs);
      gs.cardsByPlayer = ensureRecord(gs.cardsByPlayer);
      gs.winners = ensureRecord(gs.winners);
      break;
    }
    case 'memory-flip': {
      gs.cards = ensureArray(gs.cards);
      gs.flippedIndices = ensureArray(gs.flippedIndices);
      gs.scores = ensureRecord(gs.scores);
      gs.turnOrder = ensureArray(gs.turnOrder);
      break;
    }
    case 'name-place-animal-thing': {
      gs.usedLetters = ensureArray(gs.usedLetters);
      gs.submissions = ensureRecord(gs.submissions);
      gs.peerOverrides = ensureRecord(gs.peerOverrides);
      gs.roundResults = ensureArray(gs.roundResults);
      break;
    }
    default:
      break;
  }

  return gs;
}

/**
 * Ensures any `RoomState` read from Firebase RTDB, localStorage, or BroadcastChannel
 * has all expected arrays/objects initialized instead of `undefined`.
 */
export function normalizeRoomState<TGame = unknown>(
  room: RoomState<TGame> | null | undefined
): RoomState<TGame> | null {
  if (!room || typeof room !== 'object') return null;

  const players = normalizePlayers(room.players);
  const gameState = normalizeGameState(room.gameId, room.gameState) as TGame | null;

  return {
    ...room,
    players,
    kickedIds: ensureArray<string>(room.kickedIds),
    reactions: ensureArray(room.reactions),
    chat: ensureArray(room.chat),
    gameState,
  };
}
