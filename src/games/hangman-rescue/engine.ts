import type { Player } from '../../types/room';
import type { HangmanGameState, HangmanSettings } from './types';
import { HANGMAN_PROMPTS } from './wordBank';

export const MAX_LIVES = 7;
export const TOTAL_ROUNDS = 3;

function pickPrompt(category: HangmanSettings['category'], usedWords: string[]) {
  const pool =
    category === 'mixed'
      ? HANGMAN_PROMPTS
      : HANGMAN_PROMPTS.filter((p) => p.category === category);
  const unused = pool.filter((p) => !usedWords.includes(p.word));
  const list = unused.length > 0 ? unused : pool;
  return list[Math.floor(Math.random() * list.length)];
}

export function createHangmanRoundState(
  players: Player[],
  settings: HangmanSettings,
  roundNumber = 1,
  prevScores: Record<string, number> = {},
  usedWords: string[] = []
): HangmanGameState {
  const active = players.slice(0, 8);
  const playerOrder = active.map((p) => p.id);
  const scores: Record<string, number> = {};
  playerOrder.forEach((pid) => {
    scores[pid] = prevScores[pid] ?? 0;
  });

  const prompt = pickPrompt(settings.category, usedWords);

  return {
    phase: 'playing',
    settings,
    roundNumber,
    totalRounds: TOTAL_ROUNDS,
    playerOrder,
    currentTurnIdx: (roundNumber - 1) % playerOrder.length,
    secretWord: prompt.word,
    hint: prompt.hint,
    usedWords: [...usedWords, prompt.word],
    guessedLetters: [],
    wrongLetters: [],
    livesLeft: MAX_LIVES,
    maxLives: MAX_LIVES,
    scores,
    roundWon: false,
    lastAction: `Word ${roundNumber} of ${TOTAL_ROUNDS}: Save all ${MAX_LIVES} coconuts!`,
  };
}

export function isWordSolved(secretWord: string, guessedLetters: string[]): boolean {
  const set = new Set(guessedLetters);
  for (const ch of secretWord) {
    if (ch >= 'A' && ch <= 'Z' && !set.has(ch)) return false;
  }
  return true;
}

export function guessHangmanLetter(
  state: HangmanGameState,
  playerId: string,
  rawLetter: string,
  playerName: string
): HangmanGameState | null {
  if (state.phase !== 'playing') return null;
  const playerOrder = state.playerOrder || [];
  const guessedLetters = state.guessedLetters || [];
  const wrongLetters = state.wrongLetters || [];
  const scoresMap = state.scores || {};

  if (
    state.settings.mode === 'competitive' &&
    playerOrder[state.currentTurnIdx] !== playerId
  ) {
    return null;
  }

  const letter = rawLetter.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 1);
  if (!letter || guessedLetters.includes(letter)) return null;

  const nextGuessed = [...guessedLetters, letter];
  const occurrences = state.secretWord
    .split('')
    .filter((ch) => ch === letter).length;

  if (occurrences > 0) {
    const pts = occurrences * 10;
    const solved = isWordSolved(state.secretWord, nextGuessed);
    const nextScores = {
      ...scoresMap,
      [playerId]: (scoresMap[playerId] ?? 0) + pts + (solved ? 15 : 0),
    };

    const nextPhase = solved
      ? state.roundNumber >= state.totalRounds
        ? 'podium'
        : 'roundEnd'
      : 'playing';

    return {
      ...state,
      phase: nextPhase,
      guessedLetters: nextGuessed,
      scores: nextScores,
      roundWon: solved,
      lastAction: solved
        ? `🌴 വാക്ക് കണ്ടെത്തി! ${playerName}: "${state.secretWord}" (+${pts + 15})`
        : `${playerName}: "${letter}" ×${occurrences} (+${pts})`,
    };
  }

  const nextWrong = [...wrongLetters, letter];
  const nextLives = Math.max(0, state.livesLeft - 1);
  const failed = nextLives === 0;
  const nextTurnIdx =
    state.settings.mode === 'competitive' && playerOrder.length > 0
      ? (state.currentTurnIdx + 1) % playerOrder.length
      : state.currentTurnIdx;

  const nextPhase = failed
    ? state.roundNumber >= state.totalRounds
      ? 'podium'
      : 'roundEnd'
    : 'playing';

  return {
    ...state,
    phase: nextPhase,
    guessedLetters: nextGuessed,
    wrongLetters: nextWrong,
    livesLeft: nextLives,
    currentTurnIdx: nextTurnIdx,
    roundWon: false,
    lastAction: failed
      ? `🥥 തേങ്ങ എല്ലാം വീണു! വാക്ക്: "${state.secretWord}"`
      : `🥥 "${letter}" തെറ്റാണ്! (${nextLives} ബാക്കി)`,
  };
}

export function solveHangmanWord(
  state: HangmanGameState,
  playerId: string,
  attempt: string,
  playerName: string
): HangmanGameState | null {
  if (state.phase !== 'playing') return null;
  if (
    state.settings.mode === 'competitive' &&
    state.playerOrder[state.currentTurnIdx] !== playerId
  ) {
    return null;
  }

  const normalizedAttempt = attempt.trim().toUpperCase().replace(/\s+/g, ' ');
  if (!normalizedAttempt) return null;

  if (normalizedAttempt === state.secretWord) {
    const allLetters = Array.from(
      new Set(state.secretWord.replace(/[^A-Z]/g, '').split(''))
    );
    const nextScores = {
      ...state.scores,
      [playerId]: (state.scores[playerId] ?? 0) + 30,
    };
    const nextPhase =
      state.roundNumber >= state.totalRounds ? 'podium' : 'roundEnd';

    return {
      ...state,
      phase: nextPhase,
      guessedLetters: allLetters,
      scores: nextScores,
      roundWon: true,
      lastAction: `⚡ Full Solve! ${playerName} rescued "${state.secretWord}" (+30 pts)!`,
    };
  }

  const nextLives = Math.max(0, state.livesLeft - 1);
  const failed = nextLives === 0;
  const nextTurnIdx =
    state.settings.mode === 'competitive'
      ? (state.currentTurnIdx + 1) % state.playerOrder.length
      : state.currentTurnIdx;

  const nextPhase = failed
    ? state.roundNumber >= state.totalRounds
      ? 'podium'
      : 'roundEnd'
    : 'playing';

  return {
    ...state,
    phase: nextPhase,
    livesLeft: nextLives,
    currentTurnIdx: nextTurnIdx,
    roundWon: false,
    lastAction: failed
      ? `🥥 Wrong solve dropped the last coconut! Word was "${state.secretWord}".`
      : `🥥 "${normalizedAttempt}" wasn't right — lost 1 coconut!`,
  };
}

const BOT_PRIORITY_LETTERS = 'ETAOINSHRDLCUMWFGYPBVKJXQZ'.split('');

export function pickHangmanBotLetter(state: HangmanGameState): string | null {
  const guessed = state.guessedLetters || [];
  const remaining = BOT_PRIORITY_LETTERS.filter(
    (ch) => !guessed.includes(ch)
  );
  if (remaining.length === 0) return null;
  const pool = remaining.slice(0, 6);
  return pool[Math.floor(Math.random() * pool.length)];
}
