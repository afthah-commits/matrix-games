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

async function checkLayoutAndTheme(page, label, boardLocator) {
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

  const box = await boardLocator.boundingBox();
  assert.ok(box, `${label}: board locator missing bounding box`);
  const bottom = Math.round(box.y + box.height);
  assert.ok(
    bottom <= metrics.innerHeight + 6,
    `${label}: board clipped past viewport (${bottom} > ${metrics.innerHeight})`
  );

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

  return { ...metrics, bottom };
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
  await page.waitForURL(/\/room\/[A-Z0-9]+/, { timeout: 10000 });
  await page.waitForSelector('[data-game-status-banner="true"]', { timeout: 8000 });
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
  await page.waitForURL(`${BASE_URL}/`, { timeout: 8000 });
}

async function playConnectFour(page) {
  console.log('\n[1/4] Launching connect-four on real A015...');
  await launchGameFromHome(page, 'connect-four');

  const board = page.locator('[data-testid="connect4-board"]');
  await board.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkLayoutAndTheme(page, 'Connect4', board);
  console.log(`  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | Board bottom=${m.bottom}`);

  const col4Btn = page.getByRole('button', { name: /Drop disc in column 4/i });
  await tapEl(col4Btn, 4000);

  // Wait for human + bot disc drop (>= 2 discs inside board)
  await page.waitForFunction(
    () => {
      const b = document.querySelector('[data-testid="connect4-board"]');
      return b ? b.querySelectorAll('button.rounded-full div.rounded-full').length >= 2 : false;
    },
    { timeout: 6000 }
  );

  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch4_connect4.png') });
  await testUtilities(page, 'Connect4');
  await exitRoomCleanly(page);
  console.log('  PASS connect-four');
}

async function playMiniChess(page) {
  console.log('\n[2/4] Launching mini-chess on real A015...');
  await launchGameFromHome(page, 'mini-chess');

  const board = page.locator('[data-testid="mini-chess-board"]');
  await board.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkLayoutAndTheme(page, 'MiniChess', board);
  console.log(`  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | Board bottom=${m.bottom}`);

  // Tap squares from bottom row upwards until legal destinations appear, then move
  const squares = board.locator('[data-chess-square]');
  const count = await squares.count();
  let moved = false;
  for (let i = count - 1; i >= 0 && !moved; i--) {
    await squares.nth(i).click();
    await page.waitForTimeout(80);
    const dest = board.locator('[data-legal-dest="true"]').first();
    if ((await dest.count()) > 0 && (await dest.isVisible().catch(() => false))) {
      await dest.click();
      moved = true;
    }
  }
  assert.ok(moved, 'MiniChess: failed to find & execute a legal white move');

  // Wait for bot move reply (lastAction changes to Black/White)
  await page.waitForTimeout(2400);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch4_mini_chess.png') });
  await testUtilities(page, 'MiniChess');
  await exitRoomCleanly(page);
  console.log('  PASS mini-chess');
}

async function playCheckers(page) {
  console.log('\n[3/4] Launching checkers on real A015...');
  await launchGameFromHome(page, 'checkers');

  const board = page.locator('[data-testid="checkers-board"]');
  await board.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkLayoutAndTheme(page, 'Checkers', board);
  console.log(`  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | Board bottom=${m.bottom}`);

  const squares = board.locator('[data-checker-square]');
  const count = await squares.count();
  let moved = false;
  for (let i = count - 1; i >= 0 && !moved; i--) {
    await squares.nth(i).click();
    await page.waitForTimeout(80);
    const dest = board.locator('[data-checker-dest="true"]').first();
    if ((await dest.count()) > 0 && (await dest.isVisible().catch(() => false))) {
      await dest.click();
      moved = true;
    }
  }
  assert.ok(moved, 'Checkers: failed to find & execute a legal red checker move');

  // Wait for bot move reply
  await page.waitForTimeout(2400);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch4_checkers.png') });
  await testUtilities(page, 'Checkers');
  await exitRoomCleanly(page);
  console.log('  PASS checkers');
}

async function playOthello(page) {
  console.log('\n[4/4] Launching othello on real A015...');
  await launchGameFromHome(page, 'othello');

  const board = page.locator('[data-testid="othello-board"]');
  await board.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkLayoutAndTheme(page, 'Othello', board);
  console.log(`  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | Board bottom=${m.bottom}`);

  const validCell = board.locator('[data-othello-valid="true"]').first();
  await tapEl(validCell, 4000);

  // Wait for disc flips + AI bot reply (>= 6 discs on board)
  await page.waitForFunction(
    () => {
      const b = document.querySelector('[data-testid="othello-board"]');
      return b ? b.querySelectorAll('button > div.rounded-full').length >= 6 : false;
    },
    { timeout: 6000 }
  );

  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch4_othello.png') });
  await testUtilities(page, 'Othello');
  await exitRoomCleanly(page);
  console.log('  PASS othello');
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
    await playConnectFour(page);
    await playMiniChess(page);
    await playCheckers(page);
    await playOthello(page);

    assert.equal(errors.length, 0, `Errors encountered:\n${errors.join('\n')}`);
    console.log('\nALL 4 BATCH 4 GAMES PASSED 100% ON REAL ANDROID A015 (0 ERRORS)!');
  } finally {
    await page.close().catch(() => {});
    await browser.close().catch(() => {});
  }
  process.exit(0);
}

run().catch((err) => {
  console.error('\nBATCH 4 REAL ADB PLAYTEST FAILED:', err);
  process.exit(1);
});
