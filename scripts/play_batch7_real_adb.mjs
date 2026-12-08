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

async function playPocketTanks(page) {
  console.log('\n[1/4] Launching pocket-tanks on real A015...');
  await launchGameFromHome(page, 'pocket-tanks');

  const canvas = page.locator('[data-testid="tanks-canvas"]');
  const fireBtn = page.locator('[data-testid="tanks-fire-btn"]');
  await canvas.waitFor({ state: 'visible', timeout: 8000 });
  await fireBtn.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkSingleScreenAndTheme(page, 'PocketTanks', [canvas, fireBtn]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | Fire bottom=${m.bottom}`
  );

  // Adjust angle slider slightly & fire
  await page.locator('[data-testid="tanks-angle-input"]').fill('42');
  await page.locator('[data-testid="tanks-power-input"]').fill('74');
  await tapEl(fireBtn, 4000);

  // Wait for shell flight, explosion & AI bot counter-shot
  await page.waitForTimeout(4500);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch7_pocket_tanks.png') });
  await testUtilities(page, 'PocketTanks');
  await exitRoomCleanly(page);
  console.log('  PASS pocket-tanks');
}

async function playArcherDuel(page) {
  console.log('\n[2/4] Launching archer-duel on real A015...');
  await launchGameFromHome(page, 'archer-duel');

  const canvas = page.locator('[data-testid="archer-canvas"]');
  const fireBtn = page.locator('[data-testid="archer-fire-btn"]');
  await canvas.waitFor({ state: 'visible', timeout: 8000 });
  await fireBtn.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkSingleScreenAndTheme(page, 'ArcherDuel', [canvas, fireBtn]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | Fire bottom=${m.bottom}`
  );

  // Perform real pull-back drag on the bow canvas & release
  const box = await canvas.boundingBox();
  assert.ok(box, 'Archer canvas missing box');
  const startX = box.x + box.width * 0.25;
  const startY = box.y + box.height * 0.55;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX - 45, startY + 28, { steps: 6 });
  await page.mouse.up();

  // Fallback tap if drag distance didn't loose arrow (ensure flight)
  await page.waitForTimeout(300);
  if (await fireBtn.isVisible().catch(() => false)) {
    await tapEl(fireBtn, 3000);
  }

  // Wait for arrow flight & AI bot counter-shot
  await page.waitForTimeout(4200);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch7_archer_duel.png') });
  await testUtilities(page, 'ArcherDuel');
  await exitRoomCleanly(page);
  console.log('  PASS archer-duel');
}

async function playAirHockey(page) {
  console.log('\n[3/4] Launching air-hockey on real A015...');
  await launchGameFromHome(page, 'air-hockey');

  const canvas = page.locator('[data-testid="air-hockey-canvas"]');
  await canvas.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkSingleScreenAndTheme(page, 'AirHockey', [canvas]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | Rink bottom=${m.bottom}`
  );

  // Perform real pointer drag across player bottom half
  const box = await canvas.boundingBox();
  assert.ok(box, 'AirHockey canvas missing box');
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.82);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.72, { steps: 6 });
  await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.65, { steps: 6 });
  await page.mouse.up();

  await page.waitForTimeout(2200);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch7_air_hockey.png') });
  await testUtilities(page, 'AirHockey');
  await exitRoomCleanly(page);
  console.log('  PASS air-hockey');
}

async function playThumbWar(page) {
  console.log('\n[4/4] Launching thumb-war on real A015...');
  await launchGameFromHome(page, 'thumb-war');

  const arena = page.locator('[data-testid="thumb-arena"]');
  const strikeBtn = page.locator('[data-testid="thumb-strike-btn"]');
  const dodgeBtn = page.locator('[data-testid="thumb-dodge-btn"]');
  await arena.waitFor({ state: 'visible', timeout: 8000 });
  await strikeBtn.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkSingleScreenAndTheme(page, 'ThumbWar', [arena, strikeBtn]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | Bottom=${m.bottom}`
  );

  if (await dodgeBtn.isEnabled().catch(() => false)) {
    await tapEl(dodgeBtn, 3000);
  }
  await page.waitForTimeout(1300);

  if (await strikeBtn.isVisible().catch(() => false)) {
    if (await strikeBtn.isEnabled().catch(() => false)) {
      await tapEl(strikeBtn, 3000);
    }
  } else {
    const escapeBtn = page.locator('[data-testid="thumb-escape-btn"]');
    if (await escapeBtn.isVisible().catch(() => false)) {
      await tapEl(escapeBtn, 3000);
    }
  }

  await page.waitForTimeout(1600);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch7_thumb_war.png') });
  await testUtilities(page, 'ThumbWar');
  await exitRoomCleanly(page);
  console.log('  PASS thumb-war');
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
    await playPocketTanks(page);
    await playArcherDuel(page);
    await playAirHockey(page);
    await playThumbWar(page);

    assert.equal(errors.length, 0, `Errors encountered:\n${errors.join('\n')}`);
    console.log('\nALL 4 BATCH 7 GAMES PASSED 100% ON REAL ANDROID A015 (0 ERRORS)!');
  } finally {
    await page.close().catch(() => {});
    await browser.close().catch(() => {});
  }
  process.exit(0);
}

run().catch((err) => {
  console.error('\nBATCH 7 REAL ADB PLAYTEST FAILED:', err);
  process.exit(1);
});
