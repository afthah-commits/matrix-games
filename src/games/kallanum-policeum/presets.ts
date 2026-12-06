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
    points: 800,
    kind: 'royal' as const,
  },
  manthri: {
    label: 'Manthri',
    malayalamLabel: 'മന്ത്രി',
    emoji: '📜',
    points: 600,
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
    return [makeRole('rajavu'), makeRole('rani'), makeRole('police'), makeRole('kallan')];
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
