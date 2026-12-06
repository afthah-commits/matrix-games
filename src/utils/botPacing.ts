/**
 * Returns a realistic staggered thinking delay between 2000ms and 3500ms
 * so AI bots feel natural and never fire simultaneously at 0ms.
 */
export function getBotThinkDelayMs(botIndex = 0, jitterMs = 550): number {
  const stagger = (Math.max(0, botIndex) % 5) * 280;
  const jitter = Math.floor(Math.random() * jitterMs);
  return Math.min(3500, Math.max(2000, 2050 + stagger + jitter));
}

/**
 * Generates an initial staggered timestamp spread across 2.0s-3.5s
 * for multi-bot interval/loop pacing.
 */
export function getInitialBotNextActAt(botIndex = 0, now = Date.now()): number {
  return now + getBotThinkDelayMs(botIndex, 400);
}
