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

async function testRoomUtilities(page, label, checkTheme = false) {
  // 1. Reaction chip
  const reactChip = page.locator('button[aria-label^="React "]').first();
  if ((await reactChip.count()) > 0 && (await reactChip.isVisible().catch(() => false))) {
    await tapEl(reactChip, 3000);
  }

  // 2. Theme toggle when applicable
  if (checkTheme) {
    const themeBtn = page.locator('[data-testid="board-theme-btn"]');
    await themeBtn.waitFor({ state: 'visible', timeout: 3000 });
    const t0 = await themeBtn.getAttribute('data-board-theme');
    await tapEl(themeBtn, 3000);
    const t1 = await themeBtn.getAttribute('data-board-theme');
    assert.notEqual(t1, t0, `${label}: theme button did not cycle on tap 1`);
    await tapEl(themeBtn, 3000);
    await tapEl(themeBtn, 3000);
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
}

async function exitRoomCleanly(page) {
  await page.evaluate(() => window.scrollTo(0, 0));
  const leaveBtn = page
    .locator('[data-testid="room-leave-btn"], button[aria-label="ഇറങ്ങാം"], button[aria-label="Leave"]')
    .first();
  await tapEl(leaveBtn, 5000);
  await page.waitForURL(`${BASE_URL}/`, { timeout: 8000 });
}

async function playKattakali(page) {
  console.log('\n[1/4] Launching kattakali on real A015...');
  await launchGameFromHome(page, 'kattakali');

  const board = page.locator('[data-testid="kattakali-board"]');
  await board.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkLayout(page, 'Kattakali', [board]);
  console.log(`  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | Board bottom=${m.maxBottom}`);

  const edge = page.locator('[data-edge-key][data-claimed="false"]').first();
  await edge.waitFor({ state: 'visible', timeout: 5000 });
  await edge.click({ force: true });

  // Wait for AI bot response edge
  await page.waitForFunction(
    () => document.querySelectorAll('[data-claimed="true"]').length >= 2,
    { timeout: 6000 }
  );
  const claimedCount = await page.locator('[data-claimed="true"]').count();
  console.log(`  Claimed edges after human + bot turn: ${claimedCount}`);

  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch2_kattakali.png') });
  await testRoomUtilities(page, 'Kattakali', true);
  await exitRoomCleanly(page);
  console.log('  PASS kattakali');
}

async function playAshtapadam(page) {
  console.log('\n[2/4] Launching ashtapadam on real A015...');
  await launchGameFromHome(page, 'ashtapadam');

  const board = page.locator('[data-testid="ashtapadam-board"]');
  const tossBtn = page.locator('[data-testid="ashtapadam-toss-btn"]');
  await board.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkLayout(page, 'Ashtapadam', [board, tossBtn]);
  console.log(`  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | Bottom=${m.maxBottom}`);

  await tapEl(tossBtn, 5000);
  await page.waitForTimeout(450);

  // If a human token became movable on this cowrie toss, tap it
  const movable = page.locator('[data-movable="true"]').first();
  if ((await movable.count()) > 0 && (await movable.isVisible().catch(() => false))) {
    await tapEl(movable, 3000);
  }

  // Wait for AI bot turn progression
  await page.waitForTimeout(2200);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch2_ashtapadam.png') });
  await testRoomUtilities(page, 'Ashtapadam', true);
  await exitRoomCleanly(page);
  console.log('  PASS ashtapadam');
}

async function playThayamSprint(page) {
  console.log('\n[3/4] Launching thayam-sprint on real A015...');
  await launchGameFromHome(page, 'thayam-sprint');

  const board = page.locator('[data-testid="thayam-board"]');
  const rollBtn = page.locator('[data-testid="thayam-roll-btn"]');
  await board.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkLayout(page, 'ThayamSprint', [board, rollBtn]);
  console.log(`  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | Bottom=${m.maxBottom}`);

  await tapEl(rollBtn, 5000);
  await page.waitForTimeout(2200);

  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch2_thayam_sprint.png') });
  await testRoomUtilities(page, 'ThayamSprint', false);
  await exitRoomCleanly(page);
  console.log('  PASS thayam-sprint');
}

async function playAnjamkallu(page) {
  console.log('\n[4/4] Launching anjamkallu on real A015...');
  await launchGameFromHome(page, 'anjamkallu');

  const arena = page.locator('[data-testid="anjam-arena"]');
  const actionBtn = page.locator('[data-testid="anjam-action-btn"]');
  await arena.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkLayout(page, 'Anjamkallu', [arena, actionBtn]);
  console.log(`  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | Bottom=${m.maxBottom}`);

  // Execute Toss -> Pick Pebble 0 -> Catch within 3.2s arc
  await tapEl(actionBtn, 4000);
  const pebble0 = page.locator('[data-testid="anjam-pebble-0"]');
  await tapEl(pebble0, 3000);
  await tapEl(actionBtn, 3000);

  await page.waitForTimeout(500);
  const scoreText = await page.locator('main').innerText();
  assert.ok(scoreText.includes('(20)') || scoreText.includes('(60)'), 'Expected Anjamkallu catch points (20) after Stage 1 catch');

  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch2_anjamkallu.png') });
  await testRoomUtilities(page, 'Anjamkallu', false);
  await exitRoomCleanly(page);
  console.log('  PASS anjamkallu');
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
    await playKattakali(page);
    await playAshtapadam(page);
    await playThayamSprint(page);
    await playAnjamkallu(page);

    assert.equal(errors.length, 0, `Errors encountered:\n${errors.join('\n')}`);
    console.log('\nALL 4 BATCH 2 GAMES PASSED 100% ON REAL ANDROID A015 (0 ERRORS)!');
  } finally {
    await page.close().catch(() => {});
    await browser.close().catch(() => {});
  }
  process.exit(0);
}

run().catch((err) => {
  console.error('\nBATCH 2 REAL ADB PLAYTEST FAILED:', err);
  process.exit(1);
});
