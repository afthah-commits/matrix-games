import type { Player } from '../../types/room';
import { getPresetRoles } from './presets';
import type {
  ChitItem,
  KallanGameState,
  KallanSettings,
  RoleDefinition,
  RoundOutcome,
} from './types';

export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Ensures the role deck always matches the exact number of seated players
 * and guarantees 1 Police + at least 1 Kallan.
 */
export function normalizeRolesForPlayers(
  roles: RoleDefinition[],
  playerCount: number,
  twoThievesMode: boolean
): RoleDefinition[] {
  const target = Math.max(3, Math.min(8, playerCount));
  if (!Array.isArray(roles) || roles.length !== target) {
    return getPresetRoles(target, twoThievesMode);
  }

  const policeCount = roles.filter((r) => r.kind === 'police').length;
  const thiefCount = roles.filter((r) => r.kind === 'thief').length;

  if (policeCount < 1 || policeCount > 2 || thiefCount < 1 || thiefCount > 4) {
    return getPresetRoles(target, twoThievesMode);
  }

  return roles;
}

export function buildChitDeck(roles: RoleDefinition[]): ChitItem[] {
  const shuffled = shuffleArray(roles);
  return shuffled.map((role, index) => ({
    chitIndex: index,
    roleId: role.id,
    label: role.label,
    malayalamLabel: role.malayalamLabel,
    emoji: role.emoji,
    points: role.points,
    kind: role.kind,
    claimedBy: null,
    rotation: Math.round((Math.random() * 14 - 7) * 10) / 10,
    offsetX: Math.round(Math.random() * 12 - 6),
    offsetY: Math.round(Math.random() * 10 - 5),
  }));
}

export function createInitialGameState(
  playerCount: number,
  settings?: Partial<KallanSettings>
): KallanGameState {
  const twoThievesMode = settings?.twoThievesMode ?? playerCount >= 6;
  const normalizedRoles = normalizeRolesForPlayers(
    settings?.customRoles ?? getPresetRoles(playerCount, twoThievesMode),
    playerCount,
    twoThievesMode
  );

  const mergedSettings: KallanSettings = {
    totalRounds: settings?.totalRounds ?? 5,
    turnSeconds: settings?.turnSeconds ?? 30,
    twoThievesMode,
    customRoles: normalizedRoles,
  };

  return {
    roundNumber: 1,
    phase: 'chit-toss',
    settings: mergedSettings,
    chits: buildChitDeck(normalizedRoles),
    policePlayerId: null,
    policeRevealedAt: null,
    investigationEndsAt: null,
    selectedSuspectIds: [],
    lastOutcome: null,
    roundHistory: [],
  };
}

export function computeRoundOutcome(
  state: KallanGameState,
  players: Record<string, Player>,
  accusedPlayerIds: string[],
  timedOut = false
): RoundOutcome {
  const rolesByPlayer: Record<string, RoleDefinition> = {};
  let policePlayerId = state.policePlayerId || '';
  const policePlayerIds: string[] = [];
  let policePoints = 500;
  const thiefPlayerIds: string[] = [];

  (state.chits ?? []).forEach((chit) => {
    if (!chit.claimedBy) return;
    rolesByPlayer[chit.claimedBy] = {
      id: chit.roleId,
      label: chit.label,
      malayalamLabel: chit.malayalamLabel,
      emoji: chit.emoji,
      points: chit.points,
      kind: chit.kind,
    };
    if (chit.kind === 'police') {
      if (!policePlayerId) policePlayerId = chit.claimedBy;
      policePlayerIds.push(chit.claimedBy);
      policePoints = chit.points;
    } else if (chit.kind === 'thief') {
      thiefPlayerIds.push(chit.claimedBy);
    }
  });

  const uniqueAccused = Array.from(new Set(accusedPlayerIds));
  const caughtPlayerIds = uniqueAccused.filter((id) => thiefPlayerIds.includes(id));
  const escapedThieves = thiefPlayerIds.filter((id) => !caughtPlayerIds.includes(id));

  const allThievesCaught =
    thiefPlayerIds.length > 0 && caughtPlayerIds.length === thiefPlayerIds.length && !timedOut;
  const partialCatch =
    !allThievesCaught && caughtPlayerIds.length > 0 && !timedOut;

  const awardedPoints: Record<string, number> = {};

  Object.keys(players).forEach((pid) => {
    const role = rolesByPlayer[pid];
    if (!role) {
      awardedPoints[pid] = 0;
      return;
    }
    if (role.kind === 'royal') {
      awardedPoints[pid] = role.points;
    } else {
      awardedPoints[pid] = 0;
    }
  });

  const policeRecipients = policePlayerIds.length > 0 ? policePlayerIds : policePlayerId ? [policePlayerId] : [];

  if (allThievesCaught) {
    policeRecipients.forEach((pid) => {
      awardedPoints[pid] = policePoints;
    });
  } else if (partialCatch) {
    const policeHalf = Math.round(policePoints / 2);
    policeRecipients.forEach((pid) => {
      awardedPoints[pid] = policeHalf;
    });
    const stealShare =
      escapedThieves.length > 0 ? Math.round((policePoints - policeHalf) / escapedThieves.length) : 0;
    escapedThieves.forEach((tid) => {
      awardedPoints[tid] = stealShare;
    });
  } else {
    // Police missed completely or timed out — thieves steal Police's points!
    policeRecipients.forEach((pid) => {
      awardedPoints[pid] = 0;
    });
    const share =
      thiefPlayerIds.length > 0 ? Math.round(policePoints / thiefPlayerIds.length) : policePoints;
    thiefPlayerIds.forEach((tid) => {
      awardedPoints[tid] = share;
    });
  }

  const policeName = players[policePlayerId]?.name || 'Police';
  const thiefNames = thiefPlayerIds.map((id) => players[id]?.name || 'Kallan').join(' & ');

  let headline = '';
  let subline = '';

  if (timedOut) {
    headline = `Time Up! ${thiefNames} escaped!`;
    subline = `${policeName} took too long — the Kallan slipped away with ${policePoints} pts!`;
  } else if (allThievesCaught) {
    headline = `Kallane Pidichu! ${policeName} nailed it!`;
    subline = `Caught ${thiefNames} red-handed and secured ${policePoints} pts.`;
  } else if (partialCatch) {
    headline = `Half Catch! One Kallan got away!`;
    subline = `${policeName} caught ${caughtPlayerIds.length}/${thiefPlayerIds.length} thieves and kept half the points.`;
  } else {
    headline = `Ayyo! Wrong Arrest!`;
    const wrongNames = uniqueAccused.map((id) => players[id]?.name || 'Someone').join(' & ');
    subline = `${policeName} accused ${wrongNames || 'nobody'}, so ${thiefNames} stole ${policePoints} pts!`;
  }

  return {
    roundNumber: state.roundNumber,
    policePlayerId,
    thiefPlayerIds,
    accusedPlayerIds: uniqueAccused,
    caughtPlayerIds,
    allThievesCaught,
    partialCatch,
    timedOut,
    awardedPoints,
    rolesByPlayer,
    headline,
    subline,
  };
}
