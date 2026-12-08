import type { Player } from '../../types/room';
import type {
  ImposterPackId,
  KallanAaruGameState,
  KallanAaruOutcome,
  KallanAaruSettings,
} from './types';
import { IMPOSTER_PACKS, pickSecretWord } from './wordPacks';

function shuffleIds(ids: string[]): string[] {
  const arr = [...ids];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function pickImpostersForCount(playerIds: string[]): string[] {
  const count = playerIds.length >= 7 ? 2 : 1;
  return shuffleIds(playerIds).slice(0, count);
}

export function createInitialKallanAaruState(
  players: Player[],
  settings?: Partial<KallanAaruSettings>,
  roundNumber = 1,
  usedWords: string[] = []
): KallanAaruGameState {
  const packId: ImposterPackId = settings?.packId ?? 'spots';
  const discussionSeconds = settings?.discussionSeconds ?? 60;
  const totalRounds = settings?.totalRounds ?? 3;
  const turnOrder = shuffleIds(players.map((p) => p.id));
  const imposterIds = pickImpostersForCount(turnOrder);
  const secretEntry = pickSecretWord(packId, usedWords);

  return {
    phase: 'chit-peek',
    roundNumber,
    settings: {
      packId,
      discussionSeconds,
      totalRounds,
    },
    turnOrder,
    imposterIds,
    secretEntry,
    usedWords: [...usedWords, secretEntry.word],
    readyPlayerIds: [],
    clueTurnIndex: 0,
    clues: [],
    votes: {},
    votingEndsAt: null,
    caughtImposterId: null,
    lastOutcome: null,
  };
}

export function tallyVotes(votes: Record<string, string> | undefined): string | null {
  const counts: Record<string, number> = {};
  Object.values(votes || {}).forEach((target) => {
    counts[target] = (counts[target] || 0) + 1;
  });
  let topId: string | null = null;
  let topCount = 0;
  let tie = false;

  Object.entries(counts).forEach(([pid, cnt]) => {
    if (cnt > topCount) {
      topId = pid;
      topCount = cnt;
      tie = false;
    } else if (cnt === topCount) {
      tie = true;
    }
  });

  return tie ? null : topId;
}

export function resolveKallanAaruRound(
  state: KallanAaruGameState,
  players: Record<string, Player>,
  votedOutId: string | null,
  imposterGuessedWord: string | null = null
): KallanAaruOutcome {
  const imposterIds = state.imposterIds || [];
  const imposterCaught = Boolean(votedOutId && imposterIds.includes(votedOutId));
  const normalize = (s: string) =>
    s.toLowerCase().replace(/[^a-z0-9]/g, '').trim();

  const imposterStoleHalf = Boolean(
    imposterCaught &&
      imposterGuessedWord &&
      normalize(imposterGuessedWord) === normalize(state.secretEntry.word)
  );

  const awardedPoints: Record<string, number> = {};
  Object.keys(players || {}).forEach((pid) => {
    const isImp = imposterIds.includes(pid);
    if (!imposterCaught) {
      awardedPoints[pid] = isImp ? 100 : 0;
    } else if (imposterStoleHalf) {
      awardedPoints[pid] = isImp ? 50 : 50;
    } else {
      awardedPoints[pid] = isImp ? 0 : 100;
    }
  });

  const imposterNames = imposterIds
    .map((id) => players[id]?.name || 'Kallan')
    .join(' & ');

  let headline = '';
  let subline = '';

  if (!imposterCaught) {
    headline = `${imposterNames} Fooled Everyone!`;
    subline = votedOutId
      ? `The room wrongly voted out ${players[votedOutId]?.name || 'an innocent'}! Imposter takes +100 pts.`
      : `Votes tied! ${imposterNames} slipped away with +100 pts.`;
  } else if (imposterStoleHalf) {
    headline = `Caught... But ${imposterNames} Guessed "${state.secretEntry.word}"!`;
    subline = `Quick ears! Imposter stole half the points (50 pts each).`;
  } else {
    headline = `Kallane Pidichu! ${imposterNames} Caught!`;
    subline = `Regular players protected "${state.secretEntry.word}" and scored +100 pts!`;
  }

  return {
    roundNumber: state.roundNumber,
    word: state.secretEntry.word,
    malayalam: state.secretEntry.malayalam,
    imposterIds: state.imposterIds,
    votedOutId,
    imposterCaught,
    imposterGuessedWord,
    imposterStoleHalf,
    awardedPoints,
    headline,
    subline,
  };
}

export function getBotWordChoicesForImposter(packId: ImposterPackId): string[] {
  return IMPOSTER_PACKS[packId].map((w) => w.word);
}
