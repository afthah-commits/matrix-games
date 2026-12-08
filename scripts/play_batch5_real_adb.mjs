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

async function playSosNotebook(page) {
  console.log('\n[1/4] Launching sos-notebook on real A015...');
  await launchGameFromHome(page, 'sos-notebook');

  const board = page.locator('[data-testid="sos-board"]');
  const letterS = page.locator('[data-testid="sos-letter-S"]');
  const letterO = page.locator('[data-testid="sos-letter-O"]');
  await board.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkSingleScreenAndTheme(page, 'SOSNotebook', [board, letterO]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | Bottom=${m.bottom}`
  );

  await tapEl(letterO, 3000);
  await tapEl(letterS, 3000);
  await tapEl(page.locator('[data-testid="sos-cell-0-0"]'), 4000);

  // Wait for human placement + AI bot move (>= 2 filled cells)
  await page.waitForFunction(
    () => {
      const b = document.querySelector('[data-testid="sos-board"]');
      if (!b) return false;
      return b.querySelectorAll('button span').length >= 2;
    },
    { timeout: 6000 }
  );

  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch5_sos_notebook.png') });
  await testUtilities(page, 'SOSNotebook');
  await exitRoomCleanly(page);
  console.log('  PASS sos-notebook');
}

async function playUltimateXo(page) {
  console.log('\n[2/4] Launching ultimate-xo on real A015...');
  await launchGameFromHome(page, 'ultimate-xo');

  const board = page.locator('[data-testid="ultimate-xo-board"]');
  await board.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkSingleScreenAndTheme(page, 'UltimateXO', [board]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | Board bottom=${m.bottom}`
  );

  // Tap center cell of center mini-board (4, 4) or first valid cell in a target mini-board
  const targetCell = board
    .locator('[data-target="true"] button:not([disabled])')
    .first();
  await tapEl(targetCell, 4000);

  // Wait for human move + AI bot move (>= 2 marks placed)
  await page.waitForFunction(
    () => {
      const b = document.querySelector('[data-testid="ultimate-xo-board"]');
      if (!b) return false;
      const placed = Array.from(b.querySelectorAll('button')).filter(
        (btn) => btn.textContent?.trim() === 'X' || btn.textContent?.trim() === 'O'
      );
      return placed.length >= 2;
    },
    { timeout: 6000 }
  );

  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch5_ultimate_xo.png') });
  await testUtilities(page, 'UltimateXO');
  await exitRoomCleanly(page);
  console.log('  PASS ultimate-xo');
}

async function playDominoes(page) {
  console.log('\n[3/4] Launching dominoes on real A015...');
  await launchGameFromHome(page, 'dominoes');

  const board = page.locator('[data-testid="dominoes-board"]');
  const hand = page.locator('[data-testid="dominoes-hand"]');
  await board.waitFor({ state: 'visible', timeout: 8000 });
  await hand.waitFor({ state: 'visible', timeout: 8000 });

  const m = await checkSingleScreenAndTheme(page, 'Dominoes', [board, hand]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | Hand bottom=${m.bottom}`
  );

  // Wait until it is human's turn (either playable tile or draw/pass button appears)
  await page.waitForFunction(
    () => {
      const h = document.querySelector('[data-testid="dominoes-hand"]');
      if (!h) return false;
      return Boolean(
        h.querySelector('[data-playable="true"]') ||
          h.querySelector('[data-testid="domino-draw-btn"]') ||
          h.querySelector('[data-testid="domino-pass-btn"]')
      );
    },
    { timeout: 10000 }
  );

  // Play or draw until human completes a turn
  let acted = false;
  for (let tries = 0; tries < 6 && !acted; tries++) {
    const playable = hand.locator('[data-playable="true"]').first();
    if ((await playable.count()) > 0 && (await playable.isVisible().catch(() => false))) {
      await tapEl(playable, 3000);
      // Handle dual-end prompt if shown
      const leftChoice = hand.locator('button:has-text("ഇടത്")').first();
      if ((await leftChoice.count()) > 0 && (await leftChoice.isVisible().catch(() => false))) {
        await tapEl(leftChoice, 2000);
      }
      acted = true;
      break;
    }
    const drawBtn = hand.locator('[data-testid="domino-draw-btn"]');
    if ((await drawBtn.count()) > 0 && (await drawBtn.isVisible().catch(() => false))) {
      await tapEl(drawBtn, 3000);
      await page.waitForTimeout(300);
      continue;
    }
    const passBtn = hand.locator('[data-testid="domino-pass-btn"]');
    if ((await passBtn.count()) > 0 && (await passBtn.isVisible().catch(() => false))) {
      await tapEl(passBtn, 3000);
      acted = true;
      break;
    }
    await page.waitForTimeout(300);
  }
  assert.ok(acted, 'Dominoes: failed to execute a turn action');

  await page.waitForTimeout(1800);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch5_dominoes.png') });
  await testUtilities(page, 'Dominoes');
  await exitRoomCleanly(page);
  console.log('  PASS dominoes');
}

async function playTambola(page) {
  console.log('\n[4/4] Launching tambola on real A015...');
  await launchGameFromHome(page, 'tambola');

  const caller = page.locator('[data-testid="tambola-caller"]');
  const ticket = page.locator('[data-testid="tambola-ticket"]');
  const claimFull = page.locator('[data-testid="tambola-claim-fullHouse"]');
  await ticket.waitFor({ state: 'visible', timeout: 8000 });

  const m = await checkSingleScreenAndTheme(page, 'Tambola', [caller, ticket, claimFull]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | Claim bottom=${m.bottom}`
  );

  // Ensure at least one called number appears on our ticket so we can daub it
  const callBtn = page.locator('[data-testid="tambola-call-btn"]');
  let calledCell = ticket.locator('[data-called="true"]').first();
  for (let i = 0; i < 18; i++) {
    if ((await calledCell.count()) > 0) break;
    if ((await callBtn.count()) > 0 && (await callBtn.isVisible().catch(() => false))) {
      await tapEl(callBtn, 3000);
    }
    await page.waitForTimeout(350);
  }
  assert.ok((await calledCell.count()) > 0, 'Tambola: no called number appeared on ticket');

  const testId = await calledCell.getAttribute('data-testid');
  await tapEl(calledCell, 3000);
  await page.waitForFunction(
    (id) => document.querySelector(`[data-testid="${id}"]`)?.getAttribute('data-daubed') === 'true',
    testId,
    { timeout: 3000 }
  );

  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch5_tambola.png') });
  await testUtilities(page, 'Tambola');
  await exitRoomCleanly(page);
  console.log('  PASS tambola');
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
    await playSosNotebook(page);
    await playUltimateXo(page);
    await playDominoes(page);
    await playTambola(page);

    assert.equal(errors.length, 0, `Errors encountered:\n${errors.join('\n')}`);
    console.log('\nALL 4 BATCH 5 GAMES PASSED 100% ON REAL ANDROID A015 (0 ERRORS)!');
  } finally {
    await page.close().catch(() => {});
    await browser.close().catch(() => {});
  }
  process.exit(0);
}

run().catch((err) => {
  console.error('\nBATCH 5 REAL ADB PLAYTEST FAILED:', err);
  process.exit(1);
});
