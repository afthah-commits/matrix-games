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

async function playBumperArena(page) {
  console.log('\n[1/4] Launching bumper-arena on real A015...');
  await launchGameFromHome(page, 'bumper-arena');

  const canvas = page.locator('[data-testid="bumper-canvas"]');
  const boostBtn = page.locator('[data-testid="bumper-boost-btn"]');
  await canvas.waitFor({ state: 'visible', timeout: 8000 });
  await boostBtn.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkSingleScreenAndTheme(page, 'BumperArena', [canvas, boostBtn]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | scrollY=${m.scrollY} | Boost bottom=${m.bottom}`
  );

  // Floating joystick drag steer + BOOST! tap
  const box = await canvas.boundingBox();
  assert.ok(box, 'Bumper canvas missing box');
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.68, box.y + box.height * 0.42, { steps: 6 });
  if (await boostBtn.isEnabled().catch(() => false)) {
    await tapEl(boostBtn, 3000);
  }
  await page.mouse.move(box.x + box.width * 0.35, box.y + box.height * 0.62, { steps: 6 });
  await page.mouse.up();

  await page.waitForTimeout(2200);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch8_bumper_arena.png') });
  await testUtilities(page, 'BumperArena');
  await exitRoomCleanly(page);
  console.log('  PASS bumper-arena');
}

async function playSnakeBattle(page) {
  console.log('\n[2/4] Launching snake-battle on real A015...');
  await launchGameFromHome(page, 'snake-battle');

  const canvas = page.locator('[data-testid="snake-canvas"]');
  const dpadDown = page.locator('[data-testid="snake-dir-DOWN"]');
  await canvas.waitFor({ state: 'visible', timeout: 8000 });
  await dpadDown.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkSingleScreenAndTheme(page, 'SnakeBattle', [canvas, dpadDown]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | scrollY=${m.scrollY} | D-Pad bottom=${m.bottom}`
  );

  await tapEl(page.locator('[data-testid="snake-dir-UP"]'), 3000);
  await page.waitForTimeout(450);
  await tapEl(page.locator('[data-testid="snake-dir-RIGHT"]'), 3000);
  await page.waitForTimeout(450);
  await tapEl(dpadDown, 3000);
  await page.waitForTimeout(1400);

  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch8_snake_battle.png') });
  await testUtilities(page, 'SnakeBattle');
  await exitRoomCleanly(page);
  console.log('  PASS snake-battle');
}

async function playTile2048(page) {
  console.log('\n[3/4] Launching tile-2048-duel on real A015...');
  await launchGameFromHome(page, 'tile-2048-duel');

  const board = page.locator('[data-testid="tile-2048-board"]');
  const dpadDown = page.locator('[data-testid="tile-dir-DOWN"]');
  await board.waitFor({ state: 'visible', timeout: 8000 });
  await dpadDown.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkSingleScreenAndTheme(page, 'Tile2048Duel', [board, dpadDown]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | scrollY=${m.scrollY} | D-Pad bottom=${m.bottom}`
  );

  await tapEl(page.locator('[data-testid="tile-dir-LEFT"]'), 3000);
  await tapEl(dpadDown, 3000);
  await tapEl(page.locator('[data-testid="tile-dir-RIGHT"]'), 3000);
  await tapEl(dpadDown, 3000);
  await tapEl(page.locator('[data-testid="tile-dir-UP"]'), 3000);
  await tapEl(page.locator('[data-testid="tile-dir-LEFT"]'), 3000);

  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch8_tile_2048.png') });
  await testUtilities(page, 'Tile2048Duel');
  await exitRoomCleanly(page);
  console.log('  PASS tile-2048-duel');
}

async function playBrickBreaker(page) {
  console.log('\n[4/4] Launching brick-breaker on real A015...');
  await launchGameFromHome(page, 'brick-breaker');

  const canvas = page.locator('[data-testid="brick-canvas"]');
  await canvas.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkSingleScreenAndTheme(page, 'BrickBreaker', [canvas]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | scrollY=${m.scrollY} | Canvas bottom=${m.bottom}`
  );

  const box = await canvas.boundingBox();
  assert.ok(box, 'Brick canvas missing box');
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.85);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.85, { steps: 6 });
  await page.waitForTimeout(500);
  await page.mouse.move(box.x + box.width * 0.72, box.y + box.height * 0.85, { steps: 6 });
  await page.waitForTimeout(700);
  await page.mouse.move(box.x + box.width * 0.45, box.y + box.height * 0.85, { steps: 6 });
  await page.mouse.up();

  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch8_brick_breaker.png') });
  await testUtilities(page, 'BrickBreaker');
  await exitRoomCleanly(page);
  console.log('  PASS brick-breaker');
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
    await playBumperArena(page);
    await playSnakeBattle(page);
    await playTile2048(page);
    await playBrickBreaker(page);

    assert.equal(errors.length, 0, `Errors encountered:\n${errors.join('\n')}`);
    console.log('\nALL 4 BATCH 8 GAMES PASSED 100% ON REAL ANDROID A015 (0 ERRORS)!');
  } finally {
    await page.close().catch(() => {});
    await browser.close().catch(() => {});
  }
  process.exit(0);
}

run().catch((err) => {
  console.error('\nBATCH 8 REAL ADB PLAYTEST FAILED:', err);
  process.exit(1);
});
