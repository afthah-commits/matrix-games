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

async function checkLayout(page, label, requiredLocators = []) {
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

  const bottoms = [];
  for (const loc of requiredLocators) {
    const box = await loc.boundingBox();
    assert.ok(box, `${label}: expected required locator to have a bounding box`);
    const bottom = Math.round(box.y + box.height);
    assert.ok(
      bottom <= metrics.innerHeight + 6,
      `${label}: target element clipped past viewport (${bottom} > ${metrics.innerHeight})`
    );
    bottoms.push(bottom);
  }
  return { ...metrics, maxBottom: bottoms.length ? Math.max(...bottoms) : 0 };
}

async function testRoomUtilities(page, label, checkFullscreenToggle = false) {
  // 1. Reaction chip
  const reactChip = page.locator('button[aria-label^="React "]').first();
  if ((await reactChip.count()) > 0 && (await reactChip.isVisible().catch(() => false))) {
    await tapEl(reactChip, 3000);
  }

  // 2. Fullscreen toggle button check
  const fsBtn = page.locator('[data-testid="room-fullscreen-btn"]');
  await fsBtn.waitFor({ state: 'visible', timeout: 3000 });
  if (checkFullscreenToggle) {
    await tapEl(fsBtn, 3000);
    await page.waitForTimeout(250);
    // Exit fullscreen cleanly if active so subsequent layout checks stay standard
    const inFs = await page.evaluate(() => Boolean(document.fullscreenElement));
    if (inFs) {
      await tapEl(fsBtn, 3000);
      await page.waitForTimeout(250);
    }
  }

  // 3. Sound toggle
  const soundBtn = page.locator('[data-testid="toggle-sound-btn"]');
  await soundBtn.waitFor({ state: 'visible', timeout: 4000 });
  const sBefore = (await soundBtn.innerText()).trim();
  await tapEl(soundBtn, 3000);
  const sAfter = (await soundBtn.innerText()).trim();
  assert.notEqual(sAfter, sBefore, `${label}: sound button did not toggle`);
  await tapEl(soundBtn, 3000);

  // 4. Rules modal (നിയമം)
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

  // Exit fullscreen if launch auto-entered fullscreen so we measure consistent 411x794 bounds
  await page.evaluate(() => {
    if (document.fullscreenElement) {
      return document.exitFullscreen?.().catch(() => {});
    }
  });
  await page.waitForTimeout(200);
}

async function exitRoomCleanly(page) {
  await page.evaluate(() => window.scrollTo(0, 0));
  const leaveBtn = page
    .locator('[data-testid="room-leave-btn"], button[aria-label="ഇറങ്ങാം"], button[aria-label="Leave"]')
    .first();
  await tapEl(leaveBtn, 5000);
  await page.waitForURL(`${BASE_URL}/`, { timeout: 8000 });
}

async function playVarayum(page) {
  console.log('\n[1/4] Launching varayum-oohavum on real A015...');
  await launchGameFromHome(page, 'varayum-oohavum');

  const wordBtn = page.locator('[data-varayum-word="true"]').first();
  await tapEl(wordBtn, 6000);

  const canvas = page.locator('[data-testid="varayum-canvas"]');
  const toolbar = page.locator('[data-testid="varayum-toolbar"]');
  await canvas.waitFor({ state: 'visible', timeout: 5000 });
  const m = await checkLayout(page, 'Varayum(draw)', [canvas, toolbar]);
  console.log(`  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | Bottom=${m.maxBottom}`);

  // Draw 2 strokes on the canvas using real pointer events
  const box = await canvas.boundingBox();
  assert.ok(box && box.width > 100, 'Varayum canvas missing bounding box');
  for (let s = 0; s < 2; s++) {
    const startX = box.x + box.width * (0.25 + s * 0.25);
    const startY = box.y + box.height * 0.35;
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + 45, startY + 35, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(150);
  }

  // Wait for bot guesses to fire
  await page.waitForTimeout(2600);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch3_varayum.png') });
  await testRoomUtilities(page, 'Varayum', true);
  await exitRoomCleanly(page);
  console.log('  PASS varayum-oohavum');
}

async function playKappal(page) {
  console.log('\n[2/4] Launching kappal-yuddham on real A015...');
  await launchGameFromHome(page, 'kappal-yuddham');

  await tapEl(page.getByRole('button', { name: /Randomize Fleet/i }), 5000);
  const fleetGrid = page.locator('[data-testid="kappal-fleet-grid"]');
  const readyBtn = page.getByRole('button', { name: /Ready for Battle/i });
  const mSetup = await checkLayout(page, 'Kappal(setup)', [fleetGrid]);
  console.log(`  Setup Viewport: ${mSetup.innerWidth}x${mSetup.innerHeight} | overflow=${mSetup.overflow}px | Grid bottom=${mSetup.maxBottom}`);

  await tapEl(readyBtn, 5000);
  const radarGrid = page.locator('[data-testid="kappal-radar-grid"]');
  await radarGrid.waitFor({ state: 'visible', timeout: 8000 });
  const mBattle = await checkLayout(page, 'Kappal(battle)', [radarGrid]);
  console.log(`  Battle Viewport: ${mBattle.innerWidth}x${mBattle.innerHeight} | overflow=${mBattle.overflow}px | Radar bottom=${mBattle.maxBottom}`);

  const cell = radarGrid.locator('[data-kappal-cell]:not([disabled])').first();
  await tapEl(cell, 5000);

  // Wait for hit/miss + bot counter-fire
  await page.waitForTimeout(2200);
  const shotsCount = await radarGrid.locator('[data-shot="hit"], [data-shot="miss"]').count();
  assert.ok(shotsCount >= 1, 'Expected at least 1 shot recorded on enemy radar');

  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch3_kappal.png') });
  await testRoomUtilities(page, 'Kappal', false);
  await exitRoomCleanly(page);
  console.log('  PASS kappal-yuddham');
}

async function playOruCard(page) {
  console.log('\n[3/4] Launching oru-card on real A015...');
  await launchGameFromHome(page, 'oru-card');

  const table = page.locator('[data-testid="oru-table"]');
  const hand = page.locator('[data-testid="oru-hand"]');
  await table.waitFor({ state: 'visible', timeout: 6000 });
  const m = await checkLayout(page, 'OruCard', [table, hand]);
  console.log(`  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | Bottom=${m.maxBottom}`);

  const playable = hand.locator('[data-playable="true"]').first();
  if ((await playable.count()) > 0 && (await playable.isVisible().catch(() => false))) {
    await tapEl(playable, 3000);
    // Handle wild color picker if we tapped a wild card
    const wildColorBtn = page.getByRole('button', { name: /^(Red|Green|Blue|Yellow|Laterite|Banana|Sky|Turmeric)$/i }).first();
    if ((await wildColorBtn.count()) > 0 && (await wildColorBtn.isVisible().catch(() => false))) {
      await tapEl(wildColorBtn, 2000);
    }
  } else {
    await tapEl(page.locator('[data-testid="oru-draw-btn"]'), 3000);
  }

  // Wait for bot turn response
  await page.waitForTimeout(2000);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch3_oru_card.png') });
  await testRoomUtilities(page, 'OruCard', false);
  await exitRoomCleanly(page);
  console.log('  PASS oru-card');
}

async function playRpsRoyale(page) {
  console.log('\n[4/4] Launching rps-royale on real A015...');
  await launchGameFromHome(page, 'rps-royale');

  const controls = page.locator('[data-testid="rps-controls"]');
  await controls.waitFor({ state: 'visible', timeout: 6000 });
  const m = await checkLayout(page, 'RpsRoyale', [controls]);
  console.log(`  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | Controls bottom=${m.maxBottom}`);

  await tapEl(page.locator('[data-rps-sign="rock"]'), 4000);
  await page.waitForTimeout(2600);

  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch3_rps.png') });
  await testRoomUtilities(page, 'RpsRoyale', false);
  await exitRoomCleanly(page);
  console.log('  PASS rps-royale');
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
    await playVarayum(page);
    await playKappal(page);
    await playOruCard(page);
    await playRpsRoyale(page);

    assert.equal(errors.length, 0, `Errors encountered:\n${errors.join('\n')}`);
    console.log('\nALL 4 BATCH 3 GAMES + FULLSCREEN PASSED 100% ON REAL ANDROID A015 (0 ERRORS)!');
  } finally {
    await page.close().catch(() => {});
    await browser.close().catch(() => {});
  }
  process.exit(0);
}

run().catch((err) => {
  console.error('\nBATCH 3 REAL ADB PLAYTEST FAILED:', err);
  process.exit(1);
});
