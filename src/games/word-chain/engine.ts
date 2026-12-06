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
  usedWords: string[]
): { ok: true; word: string } | { ok: false; reason: string } {
  const clean = rawWord.trim().toUpperCase();
  if (!/^[A-Z]+$/.test(clean)) {
    return { ok: false, reason: 'Use English letters A–Z only (no spaces or numbers).' };
  }
  if (clean.length < 3) {
    return { ok: false, reason: 'Word must be at least 3 letters long.' };
  }
  if (!clean.startsWith(requiredLetter.toUpperCase())) {
    return { ok: false, reason: `Word must start with "${requiredLetter}"!` };
  }
  if (usedWords.includes(clean)) {
    return { ok: false, reason: `"${clean}" was already used in this chain!` };
  }

  // Accept dictionary words directly; also allow real-looking English words with vowel/consonant sanity
  const inDict = WORD_DICTIONARY.has(clean);
  const hasVowel = /[AEIOUY]/.test(clean);
  const hasTripleRepeat = /(.)\1\1/.test(clean);
  if (!inDict && (!hasVowel || hasTripleRepeat || clean.length > 20)) {
    return { ok: false, reason: `"${clean}" is not recognized — try a common English word!` };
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
  if (state.turnOrder[state.currentTurnIndex] !== playerId) {
    return { state, error: 'Wait for your turn!' };
  }

  const check = validateWordSubmission(rawWord, state.requiredLetter, state.usedWords);
  if (!check.ok) {
    return { state, error: check.reason };
  }

  const word = check.word;
  const nextLetter = word[word.length - 1];
  const nextHistory = [
    ...(state.chainHistory || []),
    { word, playerId, playerName },
  ];
  const nextUsed = [...state.usedWords, word];
  const nextTurnIdx = findNextAliveTurnIndex(
    state.turnOrder,
    state.lives,
    state.currentTurnIndex
  );
  const turnSecs = computeTurnSeconds(state.settings.baseSeconds, nextHistory.length);

  return {
    state: {
      ...state,
      currentTurnIndex: nextTurnIdx,
      currentWord: word,
      requiredLetter: nextLetter,
      usedWords: nextUsed,
      chainHistory: nextHistory,
      turnEndsAt: Date.now() + turnSecs * 1000,
      lastEventMessage: `${playerName} played ${word}! Next letter: "${nextLetter}" (${turnSecs}s)`,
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
  usedWords: string[]
): string | null {
  const pool = WORDS_BY_LETTER[requiredLetter.toUpperCase()] || [];
  const unused = pool.filter((w) => !usedWords.includes(w));
  if (unused.length === 0) return null;
  return unused[Math.floor(Math.random() * unused.length)];
}
