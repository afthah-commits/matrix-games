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

async function playTowerStacker(page) {
  console.log('\n[1/4] Launching tower-stacker on real A015...');
  await launchGameFromHome(page, 'tower-stacker');

  const canvas = page.locator('[data-testid="tower-canvas"]');
  const dropBtn = page.locator('[data-testid="tower-drop-btn"]');
  await canvas.waitFor({ state: 'visible', timeout: 8000 });
  await dropBtn.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkSingleScreenAndTheme(page, 'TowerStacker', [canvas, dropBtn]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | scrollY=${m.scrollY} | Drop bottom=${m.bottom}`
  );

  for (let i = 0; i < 3; i += 1) {
    if (await dropBtn.isEnabled().catch(() => false)) {
      await tapEl(dropBtn, 3000);
      await page.waitForTimeout(550);
    }
  }

  await page.waitForTimeout(1400);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch9_tower_stacker.png') });
  await testUtilities(page, 'TowerStacker');
  await exitRoomCleanly(page);
  console.log('  PASS tower-stacker');
}

async function playFlappyRace(page) {
  console.log('\n[2/4] Launching flappy-race on real A015...');
  await launchGameFromHome(page, 'flappy-race');

  const canvas = page.locator('[data-testid="flappy-canvas"]');
  const flapBtn = page.locator('[data-testid="flappy-flap-btn"]');
  await canvas.waitFor({ state: 'visible', timeout: 8000 });
  await flapBtn.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkSingleScreenAndTheme(page, 'FlappyRace', [canvas, flapBtn]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | scrollY=${m.scrollY} | Flap bottom=${m.bottom}`
  );

  for (let i = 0; i < 5; i += 1) {
    await tapEl(flapBtn, 3000);
    await page.waitForTimeout(260);
  }

  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch9_flappy_race.png') });
  await testUtilities(page, 'FlappyRace');
  await exitRoomCleanly(page);
  console.log('  PASS flappy-race');
}

async function playFruitSlice(page) {
  console.log('\n[3/4] Launching fruit-slice on real A015...');
  await launchGameFromHome(page, 'fruit-slice');

  const canvas = page.locator('[data-testid="fruit-canvas"]');
  await canvas.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkSingleScreenAndTheme(page, 'FruitSlice', [canvas]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | scrollY=${m.scrollY} | Canvas bottom=${m.bottom}`
  );

  const box = await canvas.boundingBox();
  assert.ok(box, 'Fruit canvas missing box');
  for (let i = 0; i < 3; i += 1) {
    const sy = box.y + box.height * (0.35 + i * 0.15);
    await page.mouse.move(box.x + box.width * 0.15, sy);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.85, sy - 24, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(450);
  }

  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch9_fruit_slice.png') });
  await testUtilities(page, 'FruitSlice');
  await exitRoomCleanly(page);
  console.log('  PASS fruit-slice');
}

async function playLaneRunner(page) {
  console.log('\n[4/4] Launching lane-runner on real A015...');
  await launchGameFromHome(page, 'lane-runner');

  const canvas = page.locator('[data-testid="runner-canvas"]');
  const leftBtn = page.locator('[data-testid="runner-left-btn"]');
  const jumpBtn = page.locator('[data-testid="runner-jump-btn"]');
  const rightBtn = page.locator('[data-testid="runner-right-btn"]');
  await canvas.waitFor({ state: 'visible', timeout: 8000 });
  await jumpBtn.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkSingleScreenAndTheme(page, 'LaneRunner', [canvas, jumpBtn]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | scrollY=${m.scrollY} | Buttons bottom=${m.bottom}`
  );

  await tapEl(leftBtn, 3000);
  await page.waitForTimeout(350);
  await tapEl(jumpBtn, 3000);
  await page.waitForTimeout(400);
  await tapEl(rightBtn, 3000);
  await page.waitForTimeout(900);

  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch9_lane_runner.png') });
  await testUtilities(page, 'LaneRunner');
  await exitRoomCleanly(page);
  console.log('  PASS lane-runner');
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
    await playTowerStacker(page);
    await playFlappyRace(page);
    await playFruitSlice(page);
    await playLaneRunner(page);

    assert.equal(errors.length, 0, `Errors encountered:\n${errors.join('\n')}`);
    console.log('\nALL 4 BATCH 9 GAMES PASSED 100% ON REAL ANDROID A015 (0 ERRORS)!');
  } finally {
    await page.close().catch(() => {});
    await browser.close().catch(() => {});
  }
  process.exit(0);
}

run().catch((err) => {
  console.error('\nBATCH 9 REAL ADB PLAYTEST FAILED:', err);
  process.exit(1);
});
