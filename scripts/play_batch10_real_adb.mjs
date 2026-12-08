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

async function playInkBlob(page) {
  console.log('\n[1/4] Launching ink-blob-io on real A015...');
  await launchGameFromHome(page, 'ink-blob-io');

  const canvas = page.locator('[data-testid="ink-blob-canvas"]');
  const splitBtn = page.locator('[data-testid="ink-blob-split-btn"]');
  await canvas.waitFor({ state: 'visible', timeout: 8000 });
  await splitBtn.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkSingleScreenAndTheme(page, 'InkBlob', [canvas, splitBtn]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | scrollY=${m.scrollY} | Split bottom=${m.bottom}`
  );

  const box = await canvas.boundingBox();
  assert.ok(box, 'InkBlob canvas missing box');
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.72, box.y + box.height * 0.4, { steps: 6 });
  await page.waitForTimeout(600);
  await page.mouse.move(box.x + box.width * 0.32, box.y + box.height * 0.65, { steps: 6 });
  await page.waitForTimeout(600);
  await page.mouse.up();

  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch10_ink_blob.png') });
  await testUtilities(page, 'InkBlob');
  await exitRoomCleanly(page);
  console.log('  PASS ink-blob-io');
}

async function playWhackMole(page) {
  console.log('\n[2/4] Launching whack-mole on real A015...');
  await launchGameFromHome(page, 'whack-mole');

  const grid = page.locator('[data-testid="whack-grid"]');
  const lastHole = page.locator('[data-testid="whack-hole-8"]');
  await grid.waitFor({ state: 'visible', timeout: 8000 });
  await lastHole.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkSingleScreenAndTheme(page, 'WhackMole', [grid, lastHole]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | scrollY=${m.scrollY} | Grid bottom=${m.bottom}`
  );

  // Actively scan & tap visible targets across spawn waves
  for (let round = 0; round < 4; round += 1) {
    for (let i = 0; i < 9; i += 1) {
      const hole = page.locator(`[data-testid="whack-hole-${i}"]`);
      const txt = (await hole.innerText().catch(() => '')).trim();
      if (txt.includes('👹') || txt.includes('👑')) {
        await tapEl(hole, 1500);
      }
    }
    await page.waitForTimeout(650);
  }

  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch10_whack_mole.png') });
  await testUtilities(page, 'WhackMole');
  await exitRoomCleanly(page);
  console.log('  PASS whack-mole');
}

async function playMemoryFlip(page) {
  console.log('\n[3/4] Launching memory-flip on real A015...');
  await launchGameFromHome(page, 'memory-flip');

  const grid = page.locator('[data-testid="memory-grid"]');
  const card0 = page.locator('[data-testid="memory-card-0"]');
  const card1 = page.locator('[data-testid="memory-card-1"]');
  const lastCard = page.locator('[data-testid="memory-card-15"]');
  await grid.waitFor({ state: 'visible', timeout: 8000 });
  await lastCard.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkSingleScreenAndTheme(page, 'MemoryFlip', [grid, lastCard]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | scrollY=${m.scrollY} | Grid bottom=${m.bottom}`
  );

  // Wait for 2s peek phase to complete so cards are clickable
  const deadline = Date.now() + 4500;
  while (Date.now() < deadline) {
    if (await card0.isEnabled().catch(() => false)) break;
    await page.waitForTimeout(200);
  }

  if (await card0.isEnabled().catch(() => false)) {
    await tapEl(card0, 3000);
    await page.waitForTimeout(250);
    await tapEl(card1, 3000);
  }

  await page.waitForTimeout(1600);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch10_memory_flip.png') });
  await testUtilities(page, 'MemoryFlip');
  await exitRoomCleanly(page);
  console.log('  PASS memory-flip');
}

async function playMinesweeperDuel(page) {
  console.log('\n[4/4] Launching minesweeper-duel on real A015...');
  await launchGameFromHome(page, 'minesweeper-duel');

  const board = page.locator('[data-testid="minesweeper-board"]');
  const flagBtn = page.locator('[data-testid="minesweeper-mode-flag"]');
  const digBtn = page.locator('[data-testid="minesweeper-mode-dig"]');
  const lastCell = page.locator('[data-testid="mine-cell-63"]');
  await board.waitFor({ state: 'visible', timeout: 8000 });
  await lastCell.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkSingleScreenAndTheme(page, 'MinesweeperDuel', [board, lastCell]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | scrollY=${m.scrollY} | Board bottom=${m.bottom}`
  );

  // Toggle Flag mode, flag cell 0, switch back to Dig mode, reveal cell 27
  await tapEl(flagBtn, 3000);
  await tapEl(page.locator('[data-testid="mine-cell-0"]'), 3000);
  await tapEl(digBtn, 3000);
  await tapEl(page.locator('[data-testid="mine-cell-27"]'), 3000);

  await page.waitForTimeout(1800);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch10_minesweeper_duel.png') });
  await testUtilities(page, 'MinesweeperDuel');
  await exitRoomCleanly(page);
  console.log('  PASS minesweeper-duel');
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
    await playInkBlob(page);
    await playWhackMole(page);
    await playMemoryFlip(page);
    await playMinesweeperDuel(page);

    assert.equal(errors.length, 0, `Errors encountered:\n${errors.join('\n')}`);
    console.log('\nALL 4 BATCH 10 GAMES PASSED 100% ON REAL ANDROID A015 (0 ERRORS)!');
  } finally {
    await page.close().catch(() => {});
    await browser.close().catch(() => {});
  }
  process.exit(0);
}

run().catch((err) => {
  console.error('\nBATCH 10 REAL ADB PLAYTEST FAILED:', err);
  process.exit(1);
});
