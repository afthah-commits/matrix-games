import type { BotDifficulty, DefaultTurnTimerPref } from '../context/SettingsContext';
import { createInitialAirHockeyState } from '../games/air-hockey/engine';
import { createInitialAnjamState } from '../games/anjamkallu/engine';
import { createInitialArcherState } from '../games/archer-duel/engine';
import { createInitialAshtapadamState } from '../games/ashtapadam/engine';
import { createInitialBrickBreakerState } from '../games/brick-breaker/engine';
import { createInitialBingoState } from '../games/bingo/engine';
import { createInitialBumperState } from '../games/bumper-arena/engine';
import { createInitialCarromState } from '../games/carrom-duel/engine';
import { createInitialCheckersState } from '../games/checkers/engine';
import { createInitialConnect4State } from '../games/connect-four/engine';
import { createDominoRoundState } from '../games/dominoes/engine';
import { createInitialFlappyState } from '../games/flappy-race/engine';
import { createInitialFruitSliceState } from '../games/fruit-slice/engine';
import { createInitialHandCricketState } from '../games/hand-cricket/engine';
import { createHangmanRoundState } from '../games/hangman-rescue/engine';
import { createInitialInkBlobState } from '../games/ink-blob-io/engine';
import { createInitialKallanAaruState } from '../games/kallan-aaru/engine';
import { createInitialGameState as createInitialKallanumState } from '../games/kallanum-policeum/engine';
import { getPresetRoles } from '../games/kallanum-policeum/presets';
import { createInitialKappalState } from '../games/kappal-yuddham/engine';
import { createInitialKattakaliState } from '../games/kattakali/engine';
import { createInitialLaneRunnerState } from '../games/lane-runner/engine';
import { createInitialNimState } from '../games/matchstick-nim/engine';
import { createInitialMemoryState } from '../games/memory-flip/engine';
import { createInitialMinesweeperState } from '../games/minesweeper-duel/engine';
import { createInitialChessState } from '../games/mini-chess/engine';
import { createInitialNpatState } from '../games/name-place-animal-thing/engine';
import { createInitialOruState } from '../games/oru-card/engine';
import { createInitialOthelloState } from '../games/othello/engine';
import { createInitialPallankuzhiState } from '../games/pallankuzhi/engine';
import { createInitialPambumState } from '../games/pambum-koniyum/engine';
import { createInitialPatternEchoState } from '../games/pattern-echo/engine';
import { createInitialPenaltyState } from '../games/penalty-shootout/engine';
import { createInitialTanksState } from '../games/pocket-tanks/engine';
import { createInitialPoolState } from '../games/pool-duel/engine';
import { createInitialQuickMathState } from '../games/quick-math/engine';
import { createInitialQuizState } from '../games/quiz-clash/engine';
import { createInitialRpsState } from '../games/rps-royale/engine';
import { createInitialSlidePuzzleState } from '../games/slide-puzzle/engine';
import { createInitialSnakeState } from '../games/snake-battle/engine';
import { createInitialSosState } from '../games/sos-notebook/engine';
import { createInitialTambolaState } from '../games/tambola/engine';
import { createInitialThayamState } from '../games/thayam-sprint/engine';
import { createInitialThumbWarState } from '../games/thumb-war/engine';
import { createInitial2048State } from '../games/tile-2048-duel/engine';
import { createInitialTowerStackerState } from '../games/tower-stacker/engine';
import { createInitialUltimateState } from '../games/ultimate-xo/engine';
import { autoBalanceTeams, createInitialVadamvaliState } from '../games/vadamvali/engine';
import { createInitialVarayumState } from '../games/varayum-oohavum/engine';
import { createInitialWhackState } from '../games/whack-mole/engine';
import { createInitialWordChainState } from '../games/word-chain/engine';
import { createInitialWordSearchState } from '../games/word-search-race/engine';
import { createWordleRoundState } from '../games/wordle-duel/engine';
import type { Player } from '../types/room';

export interface QuickMatchOptions {
  turnTimer: DefaultTurnTimerPref;
  difficulty: BotDifficulty;
}

function toTimerSeconds(pref: DefaultTurnTimerPref): 0 | 15 | 25 | 30 {
  if (pref === 'off') return 0;
  if (pref === 15) return 15;
  return 30;
}

export function createQuickMatchGameState(
  gameId: string,
  players: Player[],
  options: QuickMatchOptions
): unknown {
  const ordered = [...players].sort((a, b) => a.joinedAt - b.joinedAt);
  const timerSec = toTimerSeconds(options.turnTimer);

  switch (gameId) {
    case 'kallanum-policeum': {
      const count = Math.max(3, Math.min(8, ordered.length));
      const sec = options.turnTimer === 15 ? 15 : options.turnTimer === 45 ? 45 : 30;
      return createInitialKallanumState(count, {
        totalRounds: 5,
        turnSeconds: sec,
        twoThievesMode: count >= 6,
        customRoles: getPresetRoles(count, count >= 6),
      });
    }
    case 'name-place-animal-thing': {
      const roundSeconds =
        options.turnTimer === 15 || options.turnTimer === 30 ? 30 : 45;
      return createInitialNpatState({
        scriptMode: 'english',
        totalRounds: 3,
        roundSeconds,
        allowStopButton: true,
      });
    }
    case 'kattakali':
      return createInitialKattakaliState(ordered, {
        gridSize: 4,
        turnSeconds: timerSec === 25 ? 30 : (timerSec as 0 | 15 | 30),
      });
    case 'sos-notebook':
      return createInitialSosState(ordered, {
        gridSize: 6,
        turnSeconds: timerSec === 25 ? 30 : (timerSec as 0 | 15 | 30),
      });
    case 'hand-cricket':
      return createInitialHandCricketState(ordered, { wickets: 2, maxBalls: 6 });
    case 'vadamvali':
      return createInitialVadamvaliState(ordered, {
        bestOf: 3,
        mode: options.difficulty === 'pro' ? 'rhythm' : 'classic',
        teamAssignments: autoBalanceTeams(ordered),
      });
    case 'varayum-oohavum':
      return createInitialVarayumState(ordered, {
        wordPack: 'mixed',
        drawSeconds: options.turnTimer === 15 || options.turnTimer === 30 ? 45 : 60,
        turnsPerPlayer: 2,
      });
    case 'pallankuzhi':
      return createInitialPallankuzhiState(ordered, { seedsPerPit: 5 });
    case 'kallan-aaru':
      return createInitialKallanAaruState(ordered, {
        packId: 'spots',
        discussionSeconds: options.turnTimer === 45 ? 45 : 60,
        totalRounds: 3,
      });
    case 'kappal-yuddham':
      return createInitialKappalState(ordered, { gridSize: 6 });
    case 'connect-four':
      return createInitialConnect4State(ordered, {
        bestOf: 3,
        turnSeconds:
          options.turnTimer === 'off' ? 0 : options.turnTimer === 15 ? 15 : 25,
      });
    case 'word-chain':
      return createInitialWordChainState(ordered, {
        baseSeconds: options.turnTimer === 15 ? 12 : options.turnTimer === 45 ? 20 : 15,
        startingLives: 3,
      });
    case 'memory-flip':
      return createInitialMemoryState(ordered, { boardSize: '4x4', peekSeconds: 2 });
    case 'minesweeper-duel':
      return createInitialMinesweeperState(ordered, {
        gridSize: 8,
        turnSeconds: options.turnTimer === 15 ? 15 : 25,
      });
    case 'thumb-war':
      return createInitialThumbWarState(ordered, {
        bestOf: 3,
        pinHoldMs: options.difficulty === 'pro' ? 2500 : 3500,
      });
    case 'ultimate-xo':
      return createInitialUltimateState(ordered, {
        turnSeconds:
          options.turnTimer === 'off' ? 0 : options.turnTimer === 15 ? 20 : 35,
      });
    case 'ashtapadam':
      return createInitialAshtapadamState(ordered, { tokensPerPlayer: 2 });
    case 'air-hockey':
      return createInitialAirHockeyState(ordered, {
        targetScore: 5,
        speed: options.difficulty === 'pro' ? 'turbo' : 'normal',
      });
    case 'snake-battle':
      return createInitialSnakeState(ordered, {
        speed: options.difficulty === 'pro' ? 'fast' : 'chill',
        mode: 'lms',
      });
    case 'quiz-clash':
      return createInitialQuizState({ category: 'mixed', questionCount: 5 });
    case 'oru-card':
      return createInitialOruState(ordered, {
        startingCards: 7,
        stackDrawTwo: true,
      });
    case 'anjamkallu':
      return createInitialAnjamState(ordered, { maxStages: 3 });
    case 'thayam-sprint':
      return createInitialThayamState(ordered, { trackLength: 24 });
    case 'tile-2048-duel':
      return createInitial2048State(ordered, { durationSeconds: 90 });
    case 'carrom-duel':
      return createInitialCarromState(ordered, {
        mode: options.difficulty === 'easy' ? 'quick' : 'queen',
      });
    case 'dominoes':
      return createDominoRoundState(ordered, { startingTiles: 7, targetScore: 50 });
    case 'word-search-race':
      return createInitialWordSearchState(ordered, {
        theme: 'kerala',
        durationSec: 60,
      });
    case 'rps-royale':
      return createInitialRpsState(ordered, { format: 'lives' });
    case 'mini-chess':
      return createInitialChessState(ordered, {
        variant: 'los-alamos-6x6',
        clockMode: '3min',
      });
    case 'checkers':
      return createInitialCheckersState(ordered, {
        mandatoryCapture: options.difficulty !== 'easy',
      });
    case 'tambola':
      return createInitialTambolaState(ordered, { pace: 'auto4s' });
    case 'pattern-echo':
      return createInitialPatternEchoState(ordered, {
        padCount: options.difficulty === 'pro' ? 6 : 4,
        speed: options.difficulty === 'pro' ? 'turbo' : 'normal',
      });
    case 'penalty-shootout':
      return createInitialPenaltyState(ordered, { format: 'bo5' });
    case 'hangman-rescue':
      return createHangmanRoundState(ordered, {
        mode: 'competitive',
        category: 'mixed',
      });
    case 'othello':
      return createInitialOthelloState(ordered, {
        turnTimerSec:
          options.turnTimer === 'off' ? 0 : options.turnTimer === 15 ? 20 : 35,
      });
    case 'quick-math':
      return createInitialQuickMathState(ordered, {
        difficulty: options.difficulty === 'pro' ? 'brain' : 'arithmetic',
        durationSec: 45,
      });
    case 'bumper-arena':
      return createInitialBumperState(ordered, { mode: 'royale' });
    case 'pool-duel':
      return createInitialPoolState(ordered, { rack: '9ball' });
    case 'pocket-tanks':
      return createInitialTanksState(ordered, {
        shotsPerPlayer: 5,
        windMode: options.difficulty === 'easy' ? 'calm' : 'monsoon',
      });
    case 'ink-blob-io':
      return createInitialInkBlobState(ordered, { durationSec: 90 });
    case 'flappy-race':
      return createInitialFlappyState(ordered, {
        speed: options.difficulty === 'pro' ? 'turbo' : 'normal',
      });
    case 'fruit-slice':
      return createInitialFruitSliceState(ordered, { durationSec: 45 });
    case 'archer-duel':
      return createInitialArcherState(ordered, {
        windEnabled: options.difficulty !== 'easy',
        startingHp: 100,
      });
    case 'lane-runner':
      return createInitialLaneRunnerState(ordered, { durationSec: 45 });
    case 'whack-mole':
      return createInitialWhackState(ordered, {
        speed: options.difficulty === 'pro' ? 'turbo' : 'normal',
      });
    case 'slide-puzzle':
      return createInitialSlidePuzzleState(ordered, {
        size: options.difficulty === 'easy' ? 3 : 4,
      });
    case 'wordle-duel':
      return createWordleRoundState(ordered, { rounds: 1 }, 1, {}, []);
    case 'matchstick-nim':
      return createInitialNimState(ordered, { rule: 'misere' });
    case 'brick-breaker':
      return createInitialBrickBreakerState(ordered, { targetRows: 4 });
    case 'tower-stacker':
      return createInitialTowerStackerState(ordered, {
        speed: options.difficulty === 'pro' ? 'turbo' : 'normal',
        targetBlocks: 15,
      });
    case 'pambum-koniyum':
      return createInitialPambumState(ordered, {
        exactFinish: true,
        bonusOnSix: true,
      });
    case 'bingo':
      return createInitialBingoState(ordered, { lineTarget: 5 });
    default:
      return null;
  }
}
