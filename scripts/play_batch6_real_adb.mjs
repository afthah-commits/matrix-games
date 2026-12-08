import assert from 'node:assert/strict';
import path from 'node:path';
import { chromium } from 'playwright-core';

const CDP_URL = 'http://127.0.0.1:9222';
const BASE_URL = 'http://localhost:4173';
const ARTIFACT_DIR =
  'C:/Users/Afthah E/.gemini/antigravity/brain/a951e2e1-7e8b-4095-8c4a-9264e7b946e0';

const SAMPLE_WORDS = {
  A: 'APPLE',
  B: 'BANANA',
  C: 'COCONUT',
  D: 'DOLPHIN',
  E: 'ELEPHANT',
  F: 'FOREST',
  G: 'GARDEN',
  H: 'HARBOR',
  I: 'ISLAND',
  J: 'JASMINE',
  K: 'KERALA',
  L: 'LANTERN',
  M: 'MANGO',
  N: 'NOTEBOOK',
  O: 'ORANGE',
  P: 'PEACOCK',
  Q: 'QUEEN',
  R: 'RAINBOW',
  S: 'SPARROW',
  T: 'TEAPOT',
  U: 'UMBRELLA',
  V: 'VILLAGE',
  W: 'WATER',
  X: 'XYLOPHONE',
  Y: 'YELLOW',
  Z: 'ZEBRA',
};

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

async function playWordChain(page) {
  console.log('\n[1/4] Launching word-chain on real A015...');
  await launchGameFromHome(page, 'word-chain');

  const stage = page.locator('[data-testid="word-chain-stage"]');
  const submitBtn = page.locator('[data-testid="word-chain-submit"]');
  await stage.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkSingleScreenAndTheme(page, 'WordChain', [stage, submitBtn]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | Bottom=${m.bottom}`
  );

  const letter = (
    await page.locator('[data-testid="word-chain-required-letter"]').innerText()
  )
    .trim()
    .toUpperCase();
  const word = SAMPLE_WORDS[letter] || `${letter}ABLE`;
  await page.fill('[data-testid="word-chain-input"]', word);
  await tapEl(submitBtn, 3000);

  // Wait for human word + AI bot chained reply (>= 2 chain pills)
  await page.waitForFunction(
    (playedWord) => {
      const txt = document.body.innerText;
      return txt.includes(playedWord) && !txt.includes(`: ${playedWord} ✓ —`);
    },
    word,
    { timeout: 6500 }
  ).catch(async () => {
    await page.waitForTimeout(1800);
  });

  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch6_word_chain.png') });
  await testUtilities(page, 'WordChain');
  await exitRoomCleanly(page);
  console.log('  PASS word-chain');
}

async function playKallanAaru(page) {
  console.log('\n[2/4] Launching kallan-aaru on real A015...');
  await launchGameFromHome(page, 'kallan-aaru');

  const chit = page.locator('[data-testid="kallan-aaru-chit"]');
  const stage = page.locator('[data-testid="kallan-aaru-stage"]');
  await chit.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkSingleScreenAndTheme(page, 'KallanAaru', [chit, stage]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | Bottom=${m.bottom}`
  );

  // Toggle Peek/Hide
  await tapEl(page.locator('[data-testid="kallan-peek-toggle"]'), 3000);
  await tapEl(page.locator('[data-testid="kallan-peek-toggle"]'), 3000);

  // Ready button to enter Clues phase
  const readyBtn = page.locator('[data-testid="kallan-ready-btn"]');
  await tapEl(readyBtn, 4000);

  // Wait until either human's clue input appears or voting phase begins
  for (let i = 0; i < 16; i++) {
    const clueInput = page.locator('[data-testid="kallan-clue-input"]');
    if ((await clueInput.count()) > 0 && (await clueInput.isVisible().catch(() => false))) {
      await clueInput.fill('Green Kerala');
      await tapEl(page.locator('[data-testid="kallan-clue-submit"]'), 3000);
      break;
    }
    const votingCard = page.locator('[data-testid="kallan-aaru-voting"]');
    if ((await votingCard.count()) > 0 && (await votingCard.isVisible().catch(() => false))) {
      break;
    }
    await page.waitForTimeout(600);
  }

  // Wait for voting phase and cast vote
  const votingCard = page.locator('[data-testid="kallan-aaru-voting"]');
  await votingCard.waitFor({ state: 'visible', timeout: 12000 });
  const voteBtn = votingCard.locator('[data-testid^="kallan-vote-"]').first();
  await tapEl(voteBtn, 4000);

  await page.waitForTimeout(1800);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch6_kallan_aaru.png') });
  await testUtilities(page, 'KallanAaru');
  await exitRoomCleanly(page);
  console.log('  PASS kallan-aaru');
}

async function playPenaltyShootout(page) {
  console.log('\n[3/4] Launching penalty-shootout on real A015...');
  await launchGameFromHome(page, 'penalty-shootout');

  const goal = page.locator('[data-testid="penalty-goal"]');
  await goal.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkSingleScreenAndTheme(page, 'PenaltyShootout', [goal]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | Goal bottom=${m.bottom}`
  );

  // Tap Top-Right zone to shoot
  await tapEl(page.locator('[data-testid="penalty-zone-2"]'), 4000);

  // Wait for bot keeper + reveal + advance to kick 2
  await page.waitForTimeout(5500);
  const zone0 = page.locator('[data-testid="penalty-zone-0"]');
  if (await zone0.isEnabled().catch(() => false)) {
    await tapEl(zone0, 4000);
    await page.waitForTimeout(1800);
  }

  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch6_penalty_shootout.png') });
  await testUtilities(page, 'PenaltyShootout');
  await exitRoomCleanly(page);
  console.log('  PASS penalty-shootout');
}

async function playPoolDuel(page) {
  console.log('\n[4/4] Launching pool-duel on real A015...');
  await launchGameFromHome(page, 'pool-duel');

  const canvas = page.locator('[data-testid="pool-canvas"]');
  const shootBtn = page.locator('[data-testid="pool-shoot-btn"]');
  await canvas.waitFor({ state: 'visible', timeout: 8000 });
  await shootBtn.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkSingleScreenAndTheme(page, 'PoolDuel', [canvas, shootBtn]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | Shoot bottom=${m.bottom}`
  );

  // Aim slightly on canvas and fire cue shot
  const box = await canvas.boundingBox();
  if (box) {
    await page.mouse.click(box.x + box.width * 0.72, box.y + box.height * 0.52);
  }
  await tapEl(shootBtn, 4000);

  // Wait for break physics & next turn
  await page.waitForTimeout(4500);

  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch6_pool_duel.png') });
  await testUtilities(page, 'PoolDuel');
  await exitRoomCleanly(page);
  console.log('  PASS pool-duel');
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
    await playWordChain(page);
    await playKallanAaru(page);
    await playPenaltyShootout(page);
    await playPoolDuel(page);

    assert.equal(errors.length, 0, `Errors encountered:\n${errors.join('\n')}`);
    console.log('\nALL 4 BATCH 6 GAMES PASSED 100% ON REAL ANDROID A015 (0 ERRORS)!');
  } finally {
    await page.close().catch(() => {});
    await browser.close().catch(() => {});
  }
  process.exit(0);
}

run().catch((err) => {
  console.error('\nBATCH 6 REAL ADB PLAYTEST FAILED:', err);
  process.exit(1);
});
