import type { AppLanguage } from '../context/SettingsContext';
import type { AvatarId } from '../types/room';

export interface BotCharacter {
  ml: string;
  en: string;
  avatar: AvatarId;
}

const RECENT_BOTS_STORAGE_KEY = 'matrix_recent_bots';
const SETTINGS_STORAGE_KEY = 'matrixgames_settings_v1';
const MAX_RECENT_MEMORY = 35;

/**
 * 50 nostalgic Kerala / Malabar village character names paired with thematic avatars.
 */
export const MALABAR_BOT_NAMES: readonly BotCharacter[] = [
  { ml: 'രമേശ്', en: 'Ramesh', avatar: 'chaya' },
  { ml: 'സുധീഷ്', en: 'Sudheesh', avatar: 'coconut' },
  { ml: 'ബാവ', en: 'Bava', avatar: 'boat' },
  { ml: 'അബൂബക്കർ', en: 'Aboobacker', avatar: 'crown' },
  { ml: 'സുലൈമാൻ', en: 'Sulaiman', avatar: 'detective' },
  { ml: 'കുഞ്ഞിമാൻ', en: 'Kunjiman', avatar: 'elephant' },
  { ml: 'മെയ്തുട്ടി', en: 'Moithutty', avatar: 'chaya' },
  { ml: 'കുന്നാപ്പൂ', en: 'Kunnappu', avatar: 'pencil' },
  { ml: 'കുഞ്ഞാപ്പു', en: 'Kunjappu', avatar: 'schoolbag' },
  { ml: 'മമ്മുട്ടി', en: 'Mammootty', avatar: 'crown' },
  { ml: 'ചെറിയാപ്പു', en: 'Cheriyappu', avatar: 'boat' },
  { ml: 'ഹംസ', en: 'Hamsa', avatar: 'chaya' },
  { ml: 'കോയ', en: 'Koya', avatar: 'detective' },
  { ml: 'മുത്തു', en: 'Muthu', avatar: 'coconut' },
  { ml: 'കണാരൻ', en: 'Kanaran', avatar: 'elephant' },
  { ml: 'ശങ്കരൻ', en: 'Sankaran', avatar: 'pencil' },
  { ml: 'വേലായുധൻ', en: 'Velayudhan', avatar: 'schoolbag' },
  { ml: 'ചാത്തു', en: 'Chathu', avatar: 'chaya' },
  { ml: 'കേളു', en: 'Kelu', avatar: 'boat' },
  { ml: 'കുഞ്ഞിരാമൻ', en: 'Kunjiraman', avatar: 'crown' },
  { ml: 'വാസു', en: 'Vasu', avatar: 'coconut' },
  { ml: 'കുട്ടൻ', en: 'Kuttan', avatar: 'pencil' },
  { ml: 'നാണു', en: 'Nanu', avatar: 'elephant' },
  { ml: 'പപ്പൻ', en: 'Pappan', avatar: 'detective' },
  { ml: 'തങ്കപ്പൻ', en: 'Thankappan', avatar: 'chaya' },
  { ml: 'പൊക്കൻ', en: 'Pokkan', avatar: 'schoolbag' },
  { ml: 'കറപ്പൻ', en: 'Karappan', avatar: 'boat' },
  { ml: 'മാമു', en: 'Mamu', avatar: 'crown' },
  { ml: 'ഉമ്മർ', en: 'Ummar', avatar: 'coconut' },
  { ml: 'സൈതലവി', en: 'Saidalavi', avatar: 'detective' },
  { ml: 'മൊയ്തീൻ', en: 'Moideen', avatar: 'chaya' },
  { ml: 'ആലി', en: 'Ali', avatar: 'elephant' },
  { ml: 'ബീരാൻ', en: 'Beeran', avatar: 'boat' },
  { ml: 'കാദർ', en: 'Kader', avatar: 'pencil' },
  { ml: 'ഹസ്സൻ', en: 'Hassan', avatar: 'schoolbag' },
  { ml: 'മരക്കാർ', en: 'Marakkar', avatar: 'crown' },
  { ml: 'കുഞ്ഞാലൻ', en: 'Kunjalan', avatar: 'coconut' },
  { ml: 'പാത്തു', en: 'Pathu', avatar: 'chaya' },
  { ml: 'ബീയ്യാത്തുമ്മ', en: 'Beeyathumma', avatar: 'crown' },
  { ml: 'ഖദീജ', en: 'Khadeeja', avatar: 'schoolbag' },
  { ml: 'ആമിന', en: 'Amina', avatar: 'pencil' },
  { ml: 'കുഞ്ഞിപ്പാത്തു', en: 'Kunjipathu', avatar: 'boat' },
  { ml: 'ശാരദ', en: 'Sharada', avatar: 'coconut' },
  { ml: 'ജാനകി', en: 'Janaki', avatar: 'chaya' },
  { ml: 'കല്യാണി', en: 'Kalyani', avatar: 'crown' },
  { ml: 'ചീരു', en: 'Cheeru', avatar: 'elephant' },
  { ml: 'മാധവി', en: 'Madhavi', avatar: 'pencil' },
  { ml: 'ദേവകി', en: 'Devaki', avatar: 'detective' },
  { ml: 'കുഞ്ഞിമാളു', en: 'Kunjimalu', avatar: 'schoolbag' },
  { ml: 'സുബൈദ', en: 'Subaida', avatar: 'boat' },
] as const;

export const KERALA_BOT_CHARACTERS = MALABAR_BOT_NAMES;

/**
 * Unbiased Fisher-Yates shuffle returning a new shuffled array.
 */
export function fisherYatesShuffle<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function getActiveLanguageFallback(): AppLanguage {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { language?: string };
      if (parsed.language === 'en') return 'en';
    }
  } catch {
    // Ignore storage issues
  }
  return 'ml';
}

function readRecentBotIndices(): number[] {
  try {
    const raw = sessionStorage.getItem(RECENT_BOTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (n): n is number =>
        typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < MALABAR_BOT_NAMES.length
    );
  } catch {
    return [];
  }
}

function writeRecentBotIndices(indices: number[]) {
  try {
    sessionStorage.setItem(
      RECENT_BOTS_STORAGE_KEY,
      JSON.stringify(indices.slice(-MAX_RECENT_MEMORY))
    );
  } catch {
    // Ignore storage issues
  }
}

export interface SelectedBot {
  index: number;
  name: string;
  avatar: AvatarId;
}

/**
 * Picks `count` completely randomized, non-repeating Kerala/Malabar village AI bots
 * using a Fisher-Yates shuffle while deprioritizing recently used bot indices
 * stored in `sessionStorage` (`matrix_recent_bots`) so consecutive matches feel fresh.
 */
export function pickRandomBotCharacters(
  count: number,
  existingNames: Iterable<string> = [],
  language?: AppLanguage
): SelectedBot[] {
  const activeLang = language ?? getActiveLanguageFallback();
  const takenNames = new Set(existingNames);
  const recentList = readRecentBotIndices();
  const recentSet = new Set(recentList);

  const allIndices = MALABAR_BOT_NAMES.map((_, idx) => idx).filter((idx) => {
    const ch = MALABAR_BOT_NAMES[idx];
    return !takenNames.has(ch.ml) && !takenNames.has(ch.en);
  });

  const freshPool = fisherYatesShuffle(allIndices.filter((idx) => !recentSet.has(idx)));
  const olderRecentPool = fisherYatesShuffle(allIndices.filter((idx) => recentSet.has(idx)));
  const orderedCandidates = [...freshPool, ...olderRecentPool];

  const picked: SelectedBot[] = [];
  const nextRecent = [...recentList];

  for (let i = 0; i < count; i += 1) {
    if (i < orderedCandidates.length) {
      const idx = orderedCandidates[i];
      const ch = MALABAR_BOT_NAMES[idx];
      const name = activeLang === 'en' ? ch.en : ch.ml;
      takenNames.add(name);
      picked.push({ index: idx, name, avatar: ch.avatar });

      const existingPos = nextRecent.indexOf(idx);
      if (existingPos !== -1) nextRecent.splice(existingPos, 1);
      nextRecent.push(idx);
    } else {
      // Fallback only if room ever asks for >50 bots at once
      const fallbackIdx = i % MALABAR_BOT_NAMES.length;
      const ch = MALABAR_BOT_NAMES[fallbackIdx];
      const baseName = activeLang === 'en' ? ch.en : ch.ml;
      let suffix = 2;
      let uniqueName = `${baseName} ${suffix}`;
      while (takenNames.has(uniqueName)) {
        suffix += 1;
        uniqueName = `${baseName} ${suffix}`;
      }
      takenNames.add(uniqueName);
      picked.push({ index: fallbackIdx, name: uniqueName, avatar: ch.avatar });
    }
  }

  if (picked.length > 0) {
    writeRecentBotIndices(nextRecent);
  }

  return picked;
}
