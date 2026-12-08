import type { RoleDefinition } from './types';

const ROLE_BANK = {
  rajavu: {
    label: 'Rajavu',
    malayalamLabel: 'രാജാവ്',
    emoji: '👑',
    points: 1000,
    kind: 'royal' as const,
  },
  rani: {
    label: 'Rani',
    malayalamLabel: 'റാണി',
    emoji: '👸',
    points: 700,
    kind: 'royal' as const,
  },
  manthri: {
    label: 'Manthri',
    malayalamLabel: 'മന്ത്രി',
    emoji: '📜',
    points: 800,
    kind: 'royal' as const,
  },
  senapathi: {
    label: 'Senapathi',
    malayalamLabel: 'സേനാപതി',
    emoji: '🛡️',
    points: 400,
    kind: 'royal' as const,
  },
  police: {
    label: 'Police',
    malayalamLabel: 'പോലീസ്',
    emoji: '🚔',
    points: 500,
    kind: 'police' as const,
  },
  kallan: {
    label: 'Kallan',
    malayalamLabel: 'കള്ളൻ',
    emoji: '🕵️',
    points: 0,
    kind: 'thief' as const,
  },
};

function makeRole(
  key: keyof typeof ROLE_BANK,
  suffix = '',
  idSuffix = '1'
): RoleDefinition {
  const base = ROLE_BANK[key];
  return {
    id: `${key}_${idSuffix}`,
    label: suffix ? `${base.label} ${suffix}` : base.label,
    malayalamLabel: suffix ? `${base.malayalamLabel} ${suffix}` : base.malayalamLabel,
    emoji: base.emoji,
    points: base.points,
    kind: base.kind,
  };
}

/**
 * Generates smart auto-preset roles for 3 to 8 players.
 */
export function getPresetRoles(
  playerCount: number,
  twoThievesMode = false
): RoleDefinition[] {
  const count = Math.max(3, Math.min(8, playerCount));

  if (count === 3) {
    return [makeRole('rajavu'), makeRole('police'), makeRole('kallan')];
  }

  if (count === 4) {
    if (twoThievesMode) {
      return [
        makeRole('rajavu'),
        makeRole('police'),
        makeRole('kallan', '1', '1'),
        makeRole('kallan', '2', '2'),
      ];
    }
    return [makeRole('rajavu'), makeRole('manthri'), makeRole('police'), makeRole('kallan')];
  }

  if (count === 5) {
    if (twoThievesMode) {
      return [
        makeRole('rajavu'),
        makeRole('rani'),
        makeRole('police'),
        makeRole('kallan', '1', '1'),
        makeRole('kallan', '2', '2'),
      ];
    }
    return [
      makeRole('rajavu'),
      makeRole('rani'),
      makeRole('manthri'),
      makeRole('police'),
      makeRole('kallan'),
    ];
  }

  if (count === 6) {
    return [
      makeRole('rajavu'),
      makeRole('rani'),
      makeRole('manthri'),
      makeRole('police'),
      makeRole('kallan', '1', '1'),
      makeRole('kallan', '2', '2'),
    ];
  }

  if (count === 7) {
    return [
      makeRole('rajavu'),
      makeRole('rani'),
      makeRole('manthri'),
      makeRole('senapathi'),
      makeRole('police'),
      makeRole('kallan', '1', '1'),
      makeRole('kallan', '2', '2'),
    ];
  }

  // 8 players
  return [
    makeRole('rajavu'),
    makeRole('rani'),
    makeRole('manthri'),
    makeRole('senapathi'),
    makeRole('police'),
    makeRole('kallan', '1', '1'),
    makeRole('kallan', '2', '2'),
    makeRole('kallan', '3', '3'),
  ];
}

export interface CustomDeckOptions {
  thiefCount: number;
  policeCount: number;
  includeKing: boolean;
  includeMinister: boolean;
}

/**
 * Builds a role deck honoring exact Host counts for Thieves (1-4), Police (1-2),
 * and King / Minister toggles while always matching `playerCount` (3..8).
 */
export function buildCustomRoles(
  playerCount: number,
  options: CustomDeckOptions
): RoleDefinition[] {
  const count = Math.max(3, Math.min(8, playerCount));
  const safePolice = Math.max(1, Math.min(count >= 5 ? 2 : 1, options.policeCount));
  const maxThieves = Math.max(1, Math.min(4, count - safePolice - 1));
  const safeThieves = Math.max(1, Math.min(maxThieves, options.thiefCount));

  const roles: RoleDefinition[] = [];

  for (let i = 1; i <= safePolice; i += 1) {
    roles.push(
      safePolice === 1 ? makeRole('police') : makeRole('police', String(i), String(i))
    );
  }

  for (let i = 1; i <= safeThieves; i += 1) {
    roles.push(
      safeThieves === 1 ? makeRole('kallan') : makeRole('kallan', String(i), String(i))
    );
  }

  const royalSlots = count - roles.length;
  const royalPool: RoleDefinition[] = [];
  if (options.includeKing) royalPool.push(makeRole('rajavu'));
  if (options.includeMinister) royalPool.push(makeRole('manthri'));
  royalPool.push(makeRole('rani'));
  royalPool.push(makeRole('senapathi'));

  // Extra noble/helper slots if 7-8 players with only 1 thief
  const extraNobles: Array<{ label: string; ml: string; emoji: string; pts: number }> = [
    { label: 'Thalavai', ml: 'തലവൻ', emoji: '⚔️', pts: 350 },
    { label: 'Kaval', ml: 'കാവൽ', emoji: '🏮', pts: 300 },
    { label: 'Doothan', ml: 'ദൂതൻ', emoji: '🕊️', pts: 250 },
  ];

  for (let i = 0; i < royalSlots; i += 1) {
    if (i < royalPool.length) {
      roles.push(royalPool[i]);
    } else {
      const extra = extraNobles[(i - royalPool.length) % extraNobles.length];
      roles.push({
        id: `royal_extra_${i + 1}`,
        label: extra.label,
        malayalamLabel: extra.ml,
        emoji: extra.emoji,
        points: extra.pts,
        kind: 'royal',
      });
    }
  }

  return roles;
}
