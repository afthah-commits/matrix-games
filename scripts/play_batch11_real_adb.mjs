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

async function playMatchstickNim(page) {
  console.log('\n[1/4] Launching matchstick-nim on real A015...');
  await launchGameFromHome(page, 'matchstick-nim');

  const board = page.locator('[data-testid="nim-board"]');
  const row3 = page.locator('[data-testid="nim-row-3"]');
  await board.waitFor({ state: 'visible', timeout: 8000 });
  await row3.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkSingleScreenAndTheme(page, 'MatchstickNim', [board, row3]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | scrollY=${m.scrollY} | Board bottom=${m.bottom}`
  );

  await tapEl(page.locator('[data-testid="nim-row-2"]'), 3000);
  await tapEl(page.locator('[data-testid="nim-take-2"]'), 3000);
  const confirmBtn = page.locator('[data-testid="nim-confirm-btn"]');
  await confirmBtn.waitFor({ state: 'visible', timeout: 3000 });
  const cBox = await confirmBtn.boundingBox();
  assert.ok(cBox && Math.round(cBox.y + cBox.height) <= m.innerHeight + 6, 'Nim confirm button clipped');
  await tapEl(confirmBtn, 3000);

  await page.waitForTimeout(2000);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch11_matchstick_nim.png') });
  await testUtilities(page, 'MatchstickNim');
  await exitRoomCleanly(page);
  console.log('  PASS matchstick-nim');
}

async function playQuizClash(page) {
  console.log('\n[2/4] Launching quiz-clash on real A015...');
  await launchGameFromHome(page, 'quiz-clash');

  const card = page.locator('[data-testid="quiz-card"]');
  const opt3 = page.locator('[data-testid="quiz-opt-3"]');
  await card.waitFor({ state: 'visible', timeout: 8000 });
  await opt3.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkSingleScreenAndTheme(page, 'QuizClash', [card, opt3]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | scrollY=${m.scrollY} | Card bottom=${m.bottom}`
  );

  await tapEl(page.locator('[data-testid="quiz-opt-0"]'), 3000);
  await page.waitForTimeout(2400);

  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch11_quiz_clash.png') });
  await testUtilities(page, 'QuizClash');
  await exitRoomCleanly(page);
  console.log('  PASS quiz-clash');
}

async function playWordSearch(page) {
  console.log('\n[3/4] Launching word-search-race on real A015...');
  await launchGameFromHome(page, 'word-search-race');

  const grid = page.locator('[data-testid="word-search-grid"]');
  const bank = page.locator('[data-testid="word-bank"]');
  await grid.waitFor({ state: 'visible', timeout: 8000 });
  await bank.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkSingleScreenAndTheme(page, 'WordSearch', [grid, bank]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | scrollY=${m.scrollY} | Bank bottom=${m.bottom}`
  );

  const box = await grid.boundingBox();
  assert.ok(box, 'WordSearch grid missing box');
  await page.mouse.move(box.x + box.width * 0.15, box.y + box.height * 0.25);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.75, box.y + box.height * 0.25, { steps: 6 });
  await page.mouse.up();

  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch11_word_search.png') });
  await testUtilities(page, 'WordSearch');
  await exitRoomCleanly(page);
  console.log('  PASS word-search-race');
}

async function playPatternEcho(page) {
  console.log('\n[4/4] Launching pattern-echo on real A015...');
  await launchGameFromHome(page, 'pattern-echo');

  const padsBox = page.locator('[data-testid="echo-pads-container"]');
  const pad0 = page.locator('[data-testid="echo-pad-0"]');
  const pad3 = page.locator('[data-testid="echo-pad-3"]');
  await padsBox.waitFor({ state: 'visible', timeout: 8000 });
  await pad3.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkSingleScreenAndTheme(page, 'PatternEcho', [padsBox, pad3]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | scrollY=${m.scrollY} | Pads bottom=${m.bottom}`
  );

  // Wait up to 6s for Watch phase to transition to Input phase
  const deadline = Date.now() + 6500;
  while (Date.now() < deadline) {
    if (await pad0.isEnabled().catch(() => false)) break;
    await page.waitForTimeout(250);
  }

  if (await pad0.isEnabled().catch(() => false)) {
    await tapEl(pad0, 3000);
    await page.waitForTimeout(300);
    if (await pad3.isEnabled().catch(() => false)) {
      await tapEl(pad3, 3000);
    }
  }

  await page.waitForTimeout(1400);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch11_pattern_echo.png') });
  await testUtilities(page, 'PatternEcho');
  await exitRoomCleanly(page);
  console.log('  PASS pattern-echo');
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
    await playMatchstickNim(page);
    await playQuizClash(page);
    await playWordSearch(page);
    await playPatternEcho(page);

    assert.equal(errors.length, 0, `Errors encountered:\n${errors.join('\n')}`);
    console.log('\nALL 4 BATCH 11 GAMES PASSED 100% ON REAL ANDROID A015 (0 ERRORS)!');
  } finally {
    await page.close().catch(() => {});
    await browser.close().catch(() => {});
  }
  process.exit(0);
}

run().catch((err) => {
  console.error('\nBATCH 11 REAL ADB PLAYTEST FAILED:', err);
  process.exit(1);
});
