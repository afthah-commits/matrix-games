import assert from 'node:assert/strict';
import path from 'node:path';
import { chromium } from 'playwright-core';

const CDP_URL = 'http://127.0.0.1:9222';
const BASE_URL = 'http://localhost:4173';
const ARTIFACT_DIR =
  'C:/Users/Afthah E/.gemini/antigravity/brain/a951e2e1-7e8b-4095-8c4a-9264e7b946e0';

async function tapEl(locator, timeout = 5000) {
  await locator.waitFor({ state: 'visible', timeout });
  await locator.scrollIntoViewIfNeeded();
  await locator.click({ timeout });
}

async function checkSingleScreenAndTheme(page, label, bottomLocators) {
  const metrics = await page.evaluate(() => ({
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    scrollY: window.scrollY,
  }));

  assert.ok(
    metrics.overflow <= 2,
    `${label}: horizontal overflow ${metrics.overflow}px (> 2px)`
  );
  assert.equal(metrics.scrollY, 0, `${label}: expected scrollY === 0, got ${metrics.scrollY}`);

  let maxBottom = 0;
  for (const loc of bottomLocators) {
    const box = await loc.boundingBox();
    assert.ok(box, `${label}: locator missing bounding box`);
    const bottom = Math.round(box.y + box.height);
    if (bottom > maxBottom) maxBottom = bottom;
    assert.ok(
      bottom <= metrics.innerHeight + 6,
      `${label}: element clipped past viewport (${bottom} > ${metrics.innerHeight})`
    );
  }

  // Cycle 3 themes via 🎨 button
  const themeBtn = page.locator('[data-testid="board-theme-btn"]');
  await themeBtn.waitFor({ state: 'visible', timeout: 4000 });
  const t0 = await themeBtn.getAttribute('data-board-theme');
  await tapEl(themeBtn, 3000);
  const t1 = await themeBtn.getAttribute('data-board-theme');
  await tapEl(themeBtn, 3000);
  const t2 = await themeBtn.getAttribute('data-board-theme');
  await tapEl(themeBtn, 3000);
  assert.notEqual(t1, t0, `${label}: Board theme did not cycle on tap 1`);
  assert.notEqual(t2, t1, `${label}: Board theme did not cycle on tap 2`);

  return { ...metrics, bottom: maxBottom };
}

async function testUtilities(page, label) {
  const reactChip = page.locator('button[aria-label^="React "]').first();
  if ((await reactChip.count()) > 0 && (await reactChip.isVisible().catch(() => false))) {
    await tapEl(reactChip, 3000);
  }
  const soundBtn = page.locator('[data-testid="toggle-sound-btn"]');
  await soundBtn.waitFor({ state: 'visible', timeout: 4000 });
  const sBefore = (await soundBtn.innerText()).trim();
  await tapEl(soundBtn, 3000);
  const sAfter = (await soundBtn.innerText()).trim();
  assert.notEqual(sAfter, sBefore, `${label}: sound button did not toggle`);
  await tapEl(soundBtn, 3000);

  const rulesBtn = page.locator('[data-testid="room-rules-btn"]');
  await rulesBtn.waitFor({ state: 'visible', timeout: 4000 });
  await tapEl(rulesBtn, 3000);
  const rulesModal = page.locator('[data-testid="compact-rules-modal"]');
  await rulesModal.waitFor({ state: 'visible', timeout: 3000 });
  await tapEl(rulesModal.locator('button[aria-label="Close rules"]'), 3000);
  await rulesModal.waitFor({ state: 'detached', timeout: 3000 });
}

async function launchGameFromHome(page, gameId) {
  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
  const welcomeModal = page.locator('[data-testid="welcome-modal"]');
  if ((await welcomeModal.count()) > 0 && (await welcomeModal.isVisible().catch(() => false))) {
    await page.fill('[data-testid="welcome-name-input"]', 'അഫ്ത്താഹ്');
    await tapEl(page.locator('[data-welcome-avatar="kallan"]'), 3000);
    await tapEl(page.locator('[data-testid="welcome-start-btn"]'), 3000);
    await welcomeModal.waitFor({ state: 'detached', timeout: 5000 });
  }

  const cardBtn = page.locator(`[data-play-game="${gameId}"]`);
  await tapEl(cardBtn, 8000);

  const launchModal = page.locator('[data-testid="two-button-launch-modal"]');
  await launchModal.waitFor({ state: 'visible', timeout: 5000 });
  await tapEl(page.locator('[data-start-ai-match="true"]'), 5000);
  await page.waitForURL(/\/room\/[A-Z0-9]+/, { timeout: 18000, waitUntil: 'commit' });
  await page.waitForSelector('[data-game-status-banner="true"]', { timeout: 10000 });
  await page.waitForTimeout(300);

  await page.evaluate(() => {
    if (document.fullscreenElement) {
      return document.exitFullscreen?.().catch(() => {});
    }
  });
  await page.waitForTimeout(150);
}

async function exitRoomCleanly(page) {
  await page.evaluate(() => window.scrollTo(0, 0));
  const leaveBtn = page
    .locator('[data-testid="room-leave-btn"], button[aria-label="ഇറങ്ങാം"], button[aria-label="Leave"]')
    .first();
  await tapEl(leaveBtn, 5000);
  await page.waitForURL(`${BASE_URL}/`, { timeout: 15000, waitUntil: 'commit' });
}

async function playHangmanRescue(page) {
  console.log('\n[1/4] Launching hangman-rescue on real A015...');
  await launchGameFromHome(page, 'hangman-rescue');

  const card = page.locator('[data-testid="hangman-word-card"]');
  const kbd = page.locator('[data-testid="hangman-keyboard"]');
  const keyM = page.locator('[data-testid="hangman-key-M"]');
  await card.waitFor({ state: 'visible', timeout: 8000 });
  await kbd.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkSingleScreenAndTheme(page, 'HangmanRescue', [card, kbd, keyM]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | scrollY=${m.scrollY} | Keyboard bottom=${m.bottom}`
  );

  for (const ch of ['E', 'A', 'R']) {
    const k = page.locator(`[data-testid="hangman-key-${ch}"]`);
    if (await k.isEnabled().catch(() => false)) {
      await tapEl(k, 3000);
      await page.waitForTimeout(350);
    }
  }

  await page.waitForTimeout(1400);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch12_hangman_rescue.png') });
  await testUtilities(page, 'HangmanRescue');
  await exitRoomCleanly(page);
  console.log('  PASS hangman-rescue');
}

async function playQuickMath(page) {
  console.log('\n[2/4] Launching quick-math on real A015...');
  await launchGameFromHome(page, 'quick-math');

  const card = page.locator('[data-testid="quickmath-card"]');
  const opt3 = page.locator('[data-testid="quickmath-opt-3"]');
  await card.waitFor({ state: 'visible', timeout: 8000 });
  await opt3.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkSingleScreenAndTheme(page, 'QuickMath', [card, opt3]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | scrollY=${m.scrollY} | Card bottom=${m.bottom}`
  );

  const opt0 = page.locator('[data-testid="quickmath-opt-0"]');
  if (await opt0.isEnabled().catch(() => false)) {
    await tapEl(opt0, 3000);
  }
  await page.waitForTimeout(450);
  const opt1 = page.locator('[data-testid="quickmath-opt-1"]');
  if (await opt1.isEnabled().catch(() => false)) {
    await tapEl(opt1, 3000);
  }

  await page.waitForTimeout(1600);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch12_quick_math.png') });
  await testUtilities(page, 'QuickMath');
  await exitRoomCleanly(page);
  console.log('  PASS quick-math');
}

async function playSlidePuzzle(page) {
  console.log('\n[3/4] Launching slide-puzzle on real A015...');
  await launchGameFromHome(page, 'slide-puzzle');

  const board = page.locator('[data-testid="slide-board"]');
  const lastTile = page.locator('[data-testid^="slide-tile-"]').last();
  await board.waitFor({ state: 'visible', timeout: 8000 });
  await lastTile.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkSingleScreenAndTheme(page, 'SlidePuzzle', [board, lastTile]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | scrollY=${m.scrollY} | Board bottom=${m.bottom}`
  );

  const count = await page.locator('[data-testid^="slide-tile-"]').count();
  const size = Math.round(Math.sqrt(count));
  const blankAttr = await page.locator('[data-slide-val="0"]').getAttribute('data-testid');
  const zIdx = Number((blankAttr || 'slide-tile-0').replace('slide-tile-', ''));
  const zRow = Math.floor(zIdx / size);
  const zCol = zIdx % size;
  const moveIdx = zCol > 0 ? zIdx - 1 : zRow > 0 ? zIdx - size : zIdx + 1;

  const targetTile = page.locator(`[data-testid="slide-tile-${moveIdx}"]`);
  await tapEl(targetTile, 3000);
  await page.waitForTimeout(250);
  const afterVal = await targetTile.getAttribute('data-slide-val');
  assert.equal(afterVal, '0', `SlidePuzzle: expected tile ${moveIdx} to become blank (0) after slide`);

  await page.waitForTimeout(1400);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch12_slide_puzzle.png') });
  await testUtilities(page, 'SlidePuzzle');
  await exitRoomCleanly(page);
  console.log('  PASS slide-puzzle');
}

async function playWordleDuel(page) {
  console.log('\n[4/4] Launching wordle-duel on real A015...');
  await launchGameFromHome(page, 'wordle-duel');

  const board = page.locator('[data-testid="wordle-board"]');
  const kbd = page.locator('[data-testid="wordle-keyboard"]');
  const enterKey = page.locator('[data-testid="wordle-key-ENTER"]');
  await board.waitFor({ state: 'visible', timeout: 8000 });
  await enterKey.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkSingleScreenAndTheme(page, 'WordleDuel', [board, kbd, enterKey]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | scrollY=${m.scrollY} | Keyboard bottom=${m.bottom}`
  );

  for (const k of ['C', 'H', 'A', 'Y', 'A', 'ENTER']) {
    await tapEl(page.locator(`[data-testid="wordle-key-${k}"]`), 3000);
    await page.waitForTimeout(140);
  }

  await page.waitForTimeout(1800);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch12_wordle_duel.png') });
  await testUtilities(page, 'WordleDuel');
  await exitRoomCleanly(page);
  console.log('  PASS wordle-duel');
}

async function verifyHomeTopOrder(page) {
  console.log('\n[5/6] Verifying homepage top-four game order...');
  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
  const welcomeModal = page.locator('[data-testid="welcome-modal"]');
  if ((await welcomeModal.count()) > 0 && (await welcomeModal.isVisible().catch(() => false))) {
    await page.fill('[data-testid="welcome-name-input"]', 'അഫ്ത്താഹ്');
    await tapEl(page.locator('[data-welcome-avatar="kallan"]'), 3000);
    await tapEl(page.locator('[data-testid="welcome-start-btn"]'), 3000);
    await welcomeModal.waitFor({ state: 'detached', timeout: 5000 });
  }
  await page.waitForSelector('[data-play-game]', { timeout: 10000 });
  const topFour = await page.$$eval('[data-play-game]', (els) =>
    els.slice(0, 4).map((el) => el.getAttribute('data-play-game'))
  );
  console.log(`  Homepage top four: ${topFour.join(' → ')}`);
  assert.deepEqual(
    topFour,
    ['kallanum-policeum', 'pambum-koniyum', 'bingo', 'sos-notebook'],
    `Homepage top order wrong: ${topFour.join(', ')}`
  );
  console.log('  PASS homepage top order');
}

async function playBingo(page) {
  console.log('\n[6/6] Launching bingo 5x5 on real A015...');
  await launchGameFromHome(page, 'bingo');

  const card = page.locator('[data-testid="bingo-card"]');
  const readyBtn = page.locator('[data-testid="bingo-ready-btn"]');
  await card.waitFor({ state: 'visible', timeout: 8000 });
  await readyBtn.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkSingleScreenAndTheme(page, 'Bingo', [card, readyBtn]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | scrollY=${m.scrollY} | Card bottom=${m.bottom}`
  );

  const shuffleBtn = page.locator('[data-testid="bingo-shuffle-btn"]');
  await tapEl(shuffleBtn, 3000);
  await page.waitForTimeout(350);
  await tapEl(readyBtn, 3000);

  const pad = page.locator('[data-testid="bingo-number-pad"]');
  await pad.waitFor({ state: 'visible', timeout: 12000 });
  const padBox = await pad.boundingBox();
  assert.ok(padBox, 'Bingo number pad missing bounding box');
  assert.ok(
    Math.round(padBox.y + padBox.height) <= m.innerHeight + 6,
    'Bingo number pad clipped past viewport'
  );

  const callButtons = page.locator('[data-testid^="bingo-call-"]');
  await callButtons.first().waitFor({ state: 'visible', timeout: 5000 });
  const total = await callButtons.count();
  let calledNum = null;
  for (let i = 0; i < total; i += 1) {
    const btn = callButtons.nth(i);
    if (await btn.isEnabled().catch(() => false)) {
      calledNum = Number((await btn.getAttribute('data-testid')).replace('bingo-call-', ''));
      await tapEl(btn, 3000);
      break;
    }
  }
  assert.ok(calledNum, 'Bingo: no enabled call button on my turn');

  await page.waitForTimeout(500);
  const cell = page.locator(`[data-testid="bingo-cell-${calledNum}"]`);
  assert.equal(
    await cell.getAttribute('data-bingo-called'),
    'true',
    `Bingo: number ${calledNum} was not crossed off on the card`
  );

  // Let the smart bot take its paced turn.
  await page.waitForTimeout(2600);
  const calledCount = await page.$$eval('[data-bingo-called="true"]', (els) => els.length);
  console.log(`  Called ${calledCount} numbers on my card; bot pace honoured.`);
  assert.ok(calledCount >= 2, 'Bingo: bots did not call a number on their paced turn');

  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch12_bingo.png') });
  await testUtilities(page, 'Bingo');
  await exitRoomCleanly(page);
  console.log('  PASS bingo');
}

async function run() {
  const browser = await chromium.connectOverCDP(CDP_URL);
  const context = browser.contexts()[0];
  assert.ok(context, 'No Chrome context found on ADB CDP port 9222');
  const page = await context.newPage();

  const errors = [];
  page.on('pageerror', (err) => errors.push(`PAGEERROR: ${err?.message || err}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const txt = msg.text();
      if (txt.includes('Permissions policy violation: unload')) return;
      errors.push(`CONSOLE: ${txt}`);
    }
  });

  try {
    await playHangmanRescue(page);
    await playQuickMath(page);
    await playSlidePuzzle(page);
    await playWordleDuel(page);
    await verifyHomeTopOrder(page);
    await playBingo(page);

    assert.equal(errors.length, 0, `Errors encountered:\n${errors.join('\n')}`);
    console.log(
      '\nALL 4 BATCH 12 GAMES + BINGO + HOMEPAGE ORDER PASSED 100% ON REAL ANDROID A015 (0 ERRORS)!'
    );
  } finally {
    await page.close().catch(() => {});
    await browser.close().catch(() => {});
  }
  process.exit(0);
}

run().catch((err) => {
  console.error('\nBATCH 12 REAL ADB PLAYTEST FAILED:', err);
  process.exit(1);
});
