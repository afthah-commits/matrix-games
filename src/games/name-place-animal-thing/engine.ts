import type { Player } from '../../types/room';
import type {
  NpatCategoryKey,
  NpatGameState,
  NpatRoundOutcome,
  NpatSettings,
  ScriptMode,
} from './types';
import { isInNpatDictionary } from './dictionary';
import { ENGLISH_LETTERS, MALAYALAM_LETTERS, NPAT_CATEGORIES } from './wordBank';

export function pickRandomLetter(scriptMode: ScriptMode, usedLetters: string[]): string {
  const pool = scriptMode === 'malayalam' ? [...MALAYALAM_LETTERS] : [...ENGLISH_LETTERS];
  const unused = pool.filter((l) => !usedLetters.includes(l));
  const candidates = unused.length > 0 ? unused : pool;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

export function createInitialNpatState(settings?: Partial<NpatSettings>): NpatGameState {
  const scriptMode: ScriptMode = settings?.scriptMode ?? 'english';
  const letter = pickRandomLetter(scriptMode, []);

  return {
    roundNumber: 1,
    phase: 'wheel',
    settings: {
      scriptMode,
      totalRounds: settings?.totalRounds ?? 5,
      roundSeconds: settings?.roundSeconds ?? 45,
      allowStopButton: settings?.allowStopButton ?? true,
    },
    currentLetter: letter,
    usedLetters: [letter],
    wheelStartedAt: Date.now(),
    roundStartedAt: null,
    roundEndsAt: null,
    stoppedByPlayerId: null,
    submissions: {},
    peerOverrides: {},
    lastOutcome: null,
  };
}

/**
 * Normalizes a word and verifies it starts with the target letter.
 * Handles Malayalam vowel signs attached to the base consonant cleanly.
 */
export function isValidWordForLetter(
  rawWord: string,
  targetLetter: string,
  scriptMode: ScriptMode,
  category?: NpatCategoryKey,
  onlineValidated?: Record<string, boolean>
): boolean {
  const cleaned = rawWord.trim();
  if (cleaned.length < 2) return false;

  if (scriptMode === 'english') {
    const first = cleaned[0].toUpperCase();
    if (first !== targetLetter.toUpperCase()) return false;
  } else if (!cleaned.startsWith(targetLetter)) {
    return false;
  }

  if (!category) return true;

  const norm = normalizeWordKey(cleaned);
  if (onlineValidated?.[`${category}:${norm}`]) {
    return true;
  }

  return isInNpatDictionary(cleaned, targetLetter, category, scriptMode);
}

export function normalizeWordKey(rawWord: string): string {
  return rawWord.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function computeNpatScores(
  state: NpatGameState,
  players: Record<string, Player> = {}
): NpatRoundOutcome {
  const safePlayers = players || {};
  const safeSubmissions = state?.submissions || {};
  const safeOverrides = state?.peerOverrides || {};
  const safeOnline = state?.onlineValidated || {};
  const scriptMode = state?.settings?.scriptMode ?? 'english';
  const currentLetter = state?.currentLetter ?? 'A';
  const playerIds = Object.keys(safePlayers);
  const cellScores: Record<string, Record<NpatCategoryKey, number>> = {};
  const awardedPoints: Record<string, number> = {};

  playerIds.forEach((pid) => {
    awardedPoints[pid] = 0;
    cellScores[pid] = { name: 0, place: 0, animal: 0, thing: 0 };
  });

  NPAT_CATEGORIES.forEach(({ key }) => {
    const normalizedMap = new Map<string, string[]>();

    playerIds.forEach((pid) => {
      const rawValue = safeSubmissions[pid]?.answers?.[key];
      const raw = typeof rawValue === 'string' ? rawValue : '';
      const overrideKey = `${pid}:${key}`;
      const override = safeOverrides[overrideKey];

      const autoValid = isValidWordForLetter(
        raw,
        currentLetter,
        scriptMode,
        key,
        safeOnline
      );
      const isValid =
        override !== undefined ? Boolean(override) && raw.trim().length > 0 : autoValid;

      if (!isValid) return;

      const norm = normalizeWordKey(raw);
      if (!norm) return;
      const list = normalizedMap.get(norm) ?? [];
      list.push(pid);
      normalizedMap.set(norm, list);
    });

    normalizedMap.forEach((owners) => {
      const pts = owners.length === 1 ? 10 : 5;
      owners.forEach((pid) => {
        if (!cellScores[pid]) {
          cellScores[pid] = { name: 0, place: 0, animal: 0, thing: 0 };
        }
        cellScores[pid][key] = pts;
        awardedPoints[pid] = (awardedPoints[pid] ?? 0) + pts;
      });
    });
  });

  return {
    roundNumber: state?.roundNumber ?? 1,
    letter: currentLetter,
    awardedPoints,
    cellScores,
  };
}
