/**
 * Fast routine/simultaneous bot pacing (600ms - 1100ms):
 * Used for chit picking, dice rolls, ready taps, card flips, and quick picks.
 */
export function getBotRoutineDelayMs(botIndex = 0): number {
  const stagger = (Math.max(0, botIndex) % 4) * 110;
  const jitter = Math.floor(Math.random() * 140);
  return Math.min(1100, Math.max(600, 620 + stagger + jitter));
}

/**
 * Strategic/thinking bot pacing (1500ms - 2200ms):
 * Used for guessing thieves, chess/carrom/checkers/board moves, and clues.
 */
export function getBotThinkDelayMs(botIndex = 0, jitterMs = 240): number {
  const stagger = (Math.max(0, botIndex) % 4) * 140;
  const jitter = Math.floor(Math.random() * jitterMs);
  return Math.min(2200, Math.max(1500, 1520 + stagger + jitter));
}

/**
 * Generates an initial staggered timestamp for multi-bot arcade/race intervals.
 */
export function getInitialBotNextActAt(botIndex = 0, now = Date.now()): number {
  return now + getBotRoutineDelayMs(botIndex) + 350;
}
