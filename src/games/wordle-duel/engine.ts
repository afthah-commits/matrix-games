import type { Player } from '../../types/room';
import type {
  WordleGameState,
  WordleGuessRow,
  WordleLetterStatus,
  WordleSettings,
} from './types';

export const WORDLE_BANK = [
  'APPLE', 'BRAIN', 'BEACH', 'BREAD', 'BRICK', 'CHAIR', 'CHALK', 'CHESS',
  'CLOUD', 'CRANE', 'CROWN', 'DANCE', 'DREAM', 'EAGLE', 'EARTH', 'FEAST',
  'FLAME', 'FLASH', 'FRUIT', 'GHOST', 'GLASS', 'GRAPE', 'GREEN', 'HEART',
  'HOUSE', 'JUICE', 'KNIFE', 'LEMON', 'LIGHT', 'LOTUS', 'MAGIC', 'MANGO',
  'MATCH', 'MELON', 'MONEY', 'MOUSE', 'MUSIC', 'NIGHT', 'OCEAN', 'OLIVE',
  'ONION', 'PAINT', 'PAPER', 'PARTY', 'PEACH', 'PEARL', 'PHONE', 'PIANO',
  'PIZZA', 'PLANE', 'PLANT', 'PLATE', 'PRIZE', 'QUEEN', 'RADIO', 'RIVER',
  'ROBOT', 'ROUND', 'ROYAL', 'SCALE', 'SHARK', 'SHELL', 'SHIRT', 'SMILE',
  'SNAKE', 'SPACE', 'SPICE', 'SPOON', 'SPORT', 'STAGE', 'STAMP', 'STONE',
  'STORM', 'SUGAR', 'SWEET', 'TABLE', 'TIGER', 'TOAST', 'TOWER', 'TRAIN',
  'TULIP', 'VOICE', 'WATCH', 'WATER', 'WHALE', 'WHEEL', 'WORLD', 'ZEBRA',
];

export function evaluateWordleGuess(
  guessRaw: string,
  secretRaw: string
): WordleLetterStatus[] {
  const guess = guessRaw.toUpperCase().split('');
  const secret = secretRaw.toUpperCase().split('');
  const res: WordleLetterStatus[] = Array.from({ length: 5 }, () => 'absent');
  const counts: Record<string, number> = {};

  for (let i = 0; i < 5; i++) {
    if (guess[i] === secret[i]) {
      res[i] = 'correct';
    } else {
      counts[secret[i]] = (counts[secret[i]] ?? 0) + 1;
    }
  }

  for (let i = 0; i < 5; i++) {
    if (res[i] === 'correct') continue;
    const ch = guess[i];
    if ((counts[ch] ?? 0) > 0) {
      res[i] = 'present';
      counts[ch] -= 1;
    }
  }

  return res;
}

export function createWordleRoundState(
  players: Player[],
  settings: WordleSettings,
  roundNumber = 1,
  prevScores: Record<string, number> = {},
  usedWords: string[] = []
): WordleGameState {
  const active = players.slice(0, 6);
  const playerOrder = active.map((p) => p.id);
  const avail = WORDLE_BANK.filter((w) => !usedWords.includes(w));
  const pool = avail.length > 0 ? avail : WORDLE_BANK;
  const secretWord = pool[Math.floor(Math.random() * pool.length)];

  const guesses: Record<string, WordleGuessRow[]> = {};
  const finishedPlayers: Record<string, boolean> = {};
  const solvedBy: Record<string, boolean> = {};
  const scores: Record<string, number> = {};

  for (const pid of playerOrder) {
    guesses[pid] = [];
    finishedPlayers[pid] = false;
    solvedBy[pid] = false;
    scores[pid] = prevScores[pid] ?? 0;
  }

  return {
    phase: 'playing',
    settings,
    roundNumber,
    secretWord,
    usedWords: [...usedWords, secretWord],
    playerOrder,
    guesses,
    finishedPlayers,
    solvedBy,
    scores,
    lastAction: `Round ${roundNumber}/${settings.rounds}: Crack the 5-letter word in 6 tries!`,
  };
}

export function submitWordleGuess(
  state: WordleGameState,
  playerId: string,
  rawWord: string,
  playerName: string
): WordleGameState | null {
  if (state.phase !== 'playing') return null;
  const finishedMap = state.finishedPlayers || {};
  const guessesMap = state.guesses || {};
  const solvedMap = state.solvedBy || {};
  const scoresMap = state.scores || {};
  const playerOrder = state.playerOrder || [];
  if (finishedMap[playerId]) return null;

  const word = rawWord.toUpperCase().replace(/[^A-Z]/g, '');
  if (word.length !== 5) return null;

  const prevRows = guessesMap[playerId] || [];
  if (prevRows.length >= 6) return null;

  const statuses = evaluateWordleGuess(word, state.secretWord);
  const nextRows = [...prevRows, { word, statuses }];
  const didSolve = statuses.every((s) => s === 'correct');
  const didFinish = didSolve || nextRows.length >= 6;

  const nextGuesses = { ...guessesMap, [playerId]: nextRows };
  const nextFinished = { ...finishedMap, [playerId]: didFinish };
  const nextSolved = { ...solvedMap, [playerId]: didSolve };
  const nextScores = { ...scoresMap };

  if (didSolve) {
    const guessPts = (7 - nextRows.length) * 15;
    nextScores[playerId] = (nextScores[playerId] ?? 0) + guessPts;
  }

  const allDone = playerOrder.every((pid) => nextFinished[pid]);
  const nextPhase = allDone
    ? state.roundNumber >= state.settings.rounds
      ? 'podium'
      : 'roundEnd'
    : 'playing';

  return {
    ...state,
    phase: nextPhase,
    guesses: nextGuesses,
    finishedPlayers: nextFinished,
    solvedBy: nextSolved,
    scores: nextScores,
    lastAction: didSolve
      ? `🟩 ${playerName} ${nextRows.length} ശ്രമത്തിൽ കണ്ടെത്തി!`
      : allDone
        ? `റൗണ്ട് ${state.roundNumber} തീർന്നു! വാക്ക്: ${state.secretWord}`
        : state.lastAction,
  };
}

export function pickBotWordleGuess(
  state: WordleGameState,
  botId: string
): string {
  const rows = (state.guesses || {})[botId] || [];
  const used = new Set(rows.map((r) => r.word));
  if (rows.length >= 3 && Math.random() < 0.45) {
    return state.secretWord;
  }
  const cands = WORDLE_BANK.filter((w) => !used.has(w));
  return cands[Math.floor(Math.random() * cands.length)] ?? state.secretWord;
}
