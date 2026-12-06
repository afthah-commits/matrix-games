import type { Player } from '../../types/room';
import type { VarayumGameState, VarayumSettings } from './types';
import { sampleThreeWords } from './wordPacks';

export function createInitialVarayumState(
  players: Player[],
  settings?: Partial<VarayumSettings>
): VarayumGameState {
  const turnOrder = players.map((p) => p.id);
  const wordPack = settings?.wordPack ?? 'nostalgia';
  const drawSeconds = settings?.drawSeconds ?? 60;
  const turnsPerPlayer = settings?.turnsPerPlayer ?? 2;

  return {
    phase: 'pick-word',
    settings: {
      wordPack,
      drawSeconds,
      turnsPerPlayer,
    },
    turnOrder,
    turnIndex: 0,
    totalTurns: turnOrder.length * turnsPerPlayer,
    drawerId: turnOrder[0],
    wordChoices: sampleThreeWords(wordPack),
    activePrompt: null,
    strokes: [],
    guessedPlayerIds: [],
    guesses: [],
    turnEndsAt: null,
    turnPoints: {},
  };
}

export function buildMaskedWordHint(word: string, revealLevel: 0 | 1 | 2): string {
  const chars = word.split('');
  let revealed = 0;
  const maxReveal = revealLevel === 2 ? 2 : revealLevel === 1 ? 1 : 0;

  return chars
    .map((ch, idx) => {
      if (ch === ' ') return '   ';
      if (revealed < maxReveal && (idx === 0 || idx === Math.floor(chars.length / 2))) {
        revealed += 1;
        return ch;
      }
      return '_';
    })
    .join(' ');
}

export function isGuessCorrect(guess: string, targetWord: string): boolean {
  const normalize = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  const g = normalize(guess);
  const t = normalize(targetWord);
  if (!g || !t) return false;
  return g === t;
}
