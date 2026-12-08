import type { Player } from '../../types/room';
import { STARTER_WORDS, WORD_DICTIONARY, WORDS_BY_LETTER } from './dictionary';
import type { WordChainGameState, WordChainSettings } from './types';

export function computeTurnSeconds(baseSeconds: number, chainLength: number): number {
  const speedup = Math.floor(chainLength / 4);
  return Math.max(7, baseSeconds - speedup);
}

export function createInitialWordChainState(
  players: Player[],
  settings?: Partial<WordChainSettings>
): WordChainGameState {
  const baseSeconds = settings?.baseSeconds ?? 15;
  const startingLives = settings?.startingLives ?? 3;
  const starter = STARTER_WORDS[Math.floor(Math.random() * STARTER_WORDS.length)];
  const requiredLetter = starter[starter.length - 1];
  const turnOrder = players.map((p) => p.id);
  const lives: Record<string, number> = {};
  turnOrder.forEach((id) => {
    lives[id] = startingLives;
  });

  return {
    phase: 'playing',
    settings: { baseSeconds, startingLives },
    turnOrder,
    currentTurnIndex: 0,
    lives,
    currentWord: starter,
    requiredLetter,
    usedWords: [starter],
    chainHistory: [],
    turnEndsAt: Date.now() + baseSeconds * 1000,
    lastEventMessage: `Starter word: ${starter} — next word must start with "${requiredLetter}"!`,
    winnerId: null,
  };
}

export function findNextAliveTurnIndex(
  turnOrder: string[],
  lives: Record<string, number>,
  fromIndex: number
): number {
  const len = turnOrder.length;
  for (let offset = 1; offset <= len; offset += 1) {
    const idx = (fromIndex + offset) % len;
    if ((lives[turnOrder[idx]] ?? 0) > 0) return idx;
  }
  return fromIndex;
}

export function validateWordSubmission(
  rawWord: string,
  requiredLetter: string,
  usedWords: string[] | undefined
): { ok: true; word: string } | { ok: false; reason: string } {
  const clean = rawWord.trim().toUpperCase();
  const used = usedWords || [];
  if (!/^[A-Z]+$/.test(clean)) {
    return { ok: false, reason: 'ഇംഗ്ലീഷ് അക്ഷരങ്ങൾ (A–Z) മാത്രം ഉപയോഗിക്കൂ.' };
  }
  if (clean.length < 3) {
    return { ok: false, reason: 'കുറഞ്ഞത് 3 അക്ഷരങ്ങളെങ്കിലും വേണം!' };
  }
  if (!clean.startsWith(requiredLetter.toUpperCase())) {
    return { ok: false, reason: `"${requiredLetter}" എന്ന അക്ഷരത്തിൽ തുടങ്ങുന്ന വാക്ക് നൽകൂ!` };
  }
  if (used.includes(clean)) {
    return { ok: false, reason: `"${clean}" നേരത്തെ ഉപയോഗിച്ചു! വേറെ വാക്ക് നൽകൂ.` };
  }

  // Accept dictionary words directly; also allow real-looking English words with vowel/consonant sanity
  const inDict = WORD_DICTIONARY.has(clean);
  const hasVowel = /[AEIOUY]/.test(clean);
  const hasTripleRepeat = /(.)\1\1/.test(clean);
  if (!inDict && (!hasVowel || hasTripleRepeat || clean.length > 20)) {
    return { ok: false, reason: `"${clean}" ശരിയായ വാക്കല്ല — മറ്റൊരു ഇംഗ്ലീഷ് വാക്ക് ശ്രമിക്കൂ!` };
  }

  return { ok: true, word: clean };
}

export function submitChainWord(
  state: WordChainGameState,
  playerId: string,
  playerName: string,
  rawWord: string
): { state: WordChainGameState; error?: string } {
  if (state.phase !== 'playing') return { state };
  const turnOrder = state.turnOrder || [];
  const usedWords = state.usedWords || [];
  const lives = state.lives || {};
  if (turnOrder[state.currentTurnIndex] !== playerId) {
    return { state, error: 'നിങ്ങളുടെ ഊഴത്തിനായി കാത്തിരിക്കൂ!' };
  }

  const check = validateWordSubmission(rawWord, state.requiredLetter, usedWords);
  if (!check.ok) {
    return { state, error: check.reason };
  }

  const word = check.word;
  const nextLetter = word[word.length - 1];
  const nextHistory = [
    ...(state.chainHistory || []),
    { word, playerId, playerName },
  ];
  const nextUsed = [...usedWords, word];
  const nextTurnIdx = findNextAliveTurnIndex(
    turnOrder,
    lives,
    state.currentTurnIndex
  );
  const turnSecs = computeTurnSeconds(state.settings.baseSeconds, nextHistory.length);

  return {
    state: {
      ...state,
      turnOrder,
      lives,
      currentTurnIndex: nextTurnIdx,
      currentWord: word,
      requiredLetter: nextLetter,
      usedWords: nextUsed,
      chainHistory: nextHistory,
      turnEndsAt: Date.now() + turnSecs * 1000,
      lastEventMessage: `${playerName}: ${word} ✓ — അടുത്ത അക്ഷരം "${nextLetter}" (${turnSecs}s)`,
    },
  };
}

export function applyTimeoutPenalty(
  state: WordChainGameState,
  players: Record<string, Player>
): WordChainGameState {
  if (state.phase !== 'playing') return state;
  const turnOrder = state.turnOrder ?? [];
  const chainHistory = state.chainHistory ?? [];
  const timedOutId = turnOrder[state.currentTurnIndex];
  const nextLives = {
    ...(state.lives || {}),
    [timedOutId]: Math.max(0, (state.lives?.[timedOutId] ?? 1) - 1),
  };

  const aliveIds = turnOrder.filter((id) => (nextLives[id] ?? 0) > 0);
  if (aliveIds.length <= 1) {
    return {
      ...state,
      phase: 'podium',
      lives: nextLives,
      winnerId: aliveIds[0] ?? timedOutId,
      lastEventMessage: `${players[timedOutId]?.name || 'Player'} ran out of hearts!`,
    };
  }

  const nextTurnIdx = findNextAliveTurnIndex(
    turnOrder,
    nextLives,
    state.currentTurnIndex
  );
  const turnSecs = computeTurnSeconds(
    state.settings.baseSeconds,
    chainHistory.length
  );

  return {
    ...state,
    lives: nextLives,
    currentTurnIndex: nextTurnIdx,
    turnEndsAt: Date.now() + turnSecs * 1000,
    lastEventMessage: `💔 ${players[timedOutId]?.name || 'Player'} missed! Letter stays "${state.requiredLetter}".`,
  };
}

export function pickWordChainBotWord(
  requiredLetter: string,
  usedWords: string[] | undefined
): string | null {
  const used = usedWords || [];
  const pool = WORDS_BY_LETTER[requiredLetter.toUpperCase()] || [];
  const unused = pool.filter((w) => !used.includes(w));
  if (unused.length === 0) return null;
  return unused[Math.floor(Math.random() * unused.length)];
}
