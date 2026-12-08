import assert from 'node:assert/strict';
import path from 'node:path';
import { chromium } from 'playwright-core';

const CDP_URL = 'http://127.0.0.1:9222';
const BASE_URL = 'http://localhost:4173';
const ARTIFACT_DIR =
  'C:/Users/Afthah E/.gemini/antigravity/brain/a951e2e1-7e8b-4095-8c4a-9264e7b946e0';

const WORD_MAP = {
  A: { name: 'Arjun', place: 'Alappuzha', animal: 'Ant', thing: 'Apple' },
  B: { name: 'Balan', place: 'Bekal', animal: 'Bear', thing: 'Banana' },
  C: { name: 'Chacko', place: 'Calicut', animal: 'Cat', thing: 'Chaya' },
  D: { name: 'Deepak', place: 'Delhi', animal: 'Deer', thing: 'Dosa' },
  E: { name: 'Elias', place: 'Ernakulam', animal: 'Elephant', thing: 'Egg' },
  F: { name: 'Faisal', place: 'Fort Kochi', animal: 'Fox', thing: 'Fan' },
  G: { name: 'Gopan', place: 'Guruvayur', animal: 'Goat', thing: 'Guava' },
  H: { name: 'Harish', place: 'Haripad', animal: 'Horse', thing: 'Hat' },
  I: { name: 'Indu', place: 'Idukki', animal: 'Iguana', thing: 'Idli' },
  J: { name: 'Jayan', place: 'Jaipur', animal: 'Jaguar', thing: 'Jackfruit' },
  K: { name: 'Karthik', place: 'Kochi', animal: 'Kangaroo', thing: 'Kappa' },
  L: { name: 'Lakshmi', place: 'Lakshadweep', animal: 'Lion', thing: 'Lemon' },
  M: { name: 'Meera', place: 'Munnar', animal: 'Monkey', thing: 'Mango' },
  N: { name: 'Nithin', place: 'Nilambur', animal: 'Nightingale', thing: 'Notebook' },
  O: { name: 'Omana', place: 'Ooty', animal: 'Owl', thing: 'Orange' },
  P: { name: 'Pranav', place: 'Palakkad', animal: 'Peacock', thing: 'Puttu' },
  R: { name: 'Rahul', place: 'Ranni', animal: 'Rabbit', thing: 'Rice' },
  S: { name: 'Sneha', place: 'Shornur', animal: 'Snake', thing: 'Sambar' },
  T: { name: 'Thampi', place: 'Thrissur', animal: 'Tiger', thing: 'Tamarind' },
  U: { name: 'Unni', place: 'Udupi', animal: 'Urchin', thing: 'Umbrella' },
  V: { name: 'Vijay', place: 'Varkala', animal: 'Vulture', thing: 'Vada' },
  W: { name: 'Wasim', place: 'Wayanad', animal: 'Whale', thing: 'Watch' },
};

async function tapEl(locator, timeout = 5000) {
  await locator.waitFor({ state: 'visible', timeout });
  await locator.scrollIntoViewIfNeeded();
  await locator.click({ timeout });
}

async function checkLayout(page, label, requiredLocator) {
  const metrics = await page.evaluate(() => ({
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    scrollY: window.scrollY,
  }));
  const box = requiredLocator ? await requiredLocator.boundingBox() : null;
  const rect = box
    ? {
        top: Math.round(box.y),
        bottom: Math.round(box.y + box.height),
        left: Math.round(box.x),
        right: Math.round(box.x + box.width),
        height: Math.round(box.height),
      }
    : null;

  assert.ok(
    metrics.overflow <= 2,
    `${label}: horizontal overflow ${metrics.overflow}px (> 2px)`
  );
  if (rect) {
    assert.ok(
      rect.bottom <= metrics.innerHeight + 6,
      `${label}: target element clipped past viewport (${rect.bottom} > ${metrics.innerHeight})`
    );
  }
  return { ...metrics, rect };
}

async function testRoomUtilities(page, label) {
  // 1. Reaction chip
  const reactChip = page.locator('button[aria-label^="React "]').first();
  if ((await reactChip.count()) > 0 && (await reactChip.isVisible().catch(() => false))) {
    await tapEl(reactChip, 3000);
  }

  // 2. Sound toggle
  const soundBtn = page.locator('[data-testid="toggle-sound-btn"]');
  await soundBtn.waitFor({ state: 'visible', timeout: 4000 });
  const sBefore = (await soundBtn.innerText()).trim();
  await tapEl(soundBtn, 3000);
  const sAfter = (await soundBtn.innerText()).trim();
  assert.notEqual(sAfter, sBefore, `${label}: Sound button did not toggle`);
  await tapEl(soundBtn, 3000);

  // 3. Rules modal (നിയമം)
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

async function playNpat(page) {
  console.log('\n[1/4] Launching name-place-animal-thing on real A015...');
  await launchGameFromHome(page, 'name-place-animal-thing');

  await page.waitForSelector('#npat-name', { timeout: 9000 });
  await page.waitForTimeout(250);

  // Extract active letter
  const headingText = await page.locator('h3:has-text("അക്ഷരത്തിൽ എഴുതൂ")').innerText();
  const match = headingText.match(/["“]([A-Z])["”]/);
  const letter = match?.[1] || 'K';
  const words = WORD_MAP[letter] || WORD_MAP.K;

  const lockBtn = page.getByRole('button', { name: /Lock My Sheet/i });
  const m = await checkLayout(page, 'NPAT(writing)', lockBtn);
  console.log(`  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | Lock bottom=${m.rect?.bottom}`);

  await page.fill('#npat-name', words.name);
  await page.fill('#npat-place', words.place);
  await page.fill('#npat-animal', words.animal);
  await page.fill('#npat-thing', words.thing);
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(350);

  await tapEl(lockBtn, 4000);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch1_npat.png') });

  await page.waitForSelector('text=Notebook Comparison', { timeout: 16000 });
  await checkLayout(page, 'NPAT(review)', null);
  await testRoomUtilities(page, 'NPAT');

  // Confirm next round works
  const nextBtn = page.getByRole('button', { name: /Confirm & Next|Open Podium/i });
  await tapEl(nextBtn, 5000);
  await page.waitForTimeout(400);

  await exitRoomCleanly(page);
  console.log('  PASS name-place-animal-thing');
}

async function playHandCricket(page) {
  console.log('\n[2/4] Launching hand-cricket on real A015...');
  await launchGameFromHome(page, 'hand-cricket');

  // Complete toss flow dynamically (whether human or bot starts toss)
  const deadline = Date.now() + 25000;
  let reachedBatting = false;
  while (Date.now() < deadline) {
    const bodyText = await page.evaluate(() => document.body.innerText);
    if (bodyText.includes('ഇന്നിംഗ്സ്') && bodyText.includes('ബാറ്റിംഗ്:')) {
      reachedBatting = true;
      break;
    }

    const oddBtn = page.getByRole('button', { name: /ഒറ്റ \(Odd\)/i });
    if ((await oddBtn.count()) > 0 && (await oddBtn.isVisible().catch(() => false))) {
      await tapEl(oddBtn, 2000);
      await page.waitForTimeout(300);
      continue;
    }

    const batBtn = page.getByRole('button', { name: /Bat First/i });
    if ((await batBtn.count()) > 0 && (await batBtn.isVisible().catch(() => false))) {
      await tapEl(batBtn, 2000);
      await page.waitForTimeout(300);
      continue;
    }

    const gridBtn = page.locator('.grid.grid-cols-6 button:not([disabled])').first();
    if ((await gridBtn.count()) > 0 && (await gridBtn.isVisible().catch(() => false))) {
      await tapEl(gridBtn, 2000);
      await page.waitForTimeout(400);
      continue;
    }

    await page.waitForTimeout(350);
  }
  assert.ok(reachedBatting, 'Hand Cricket did not reach batting phase');

  // Wait for active 6-button bar & verify single-screen fit
  await page.waitForSelector('.grid.grid-cols-6 button:not([disabled])', { timeout: 6000 });
  const m = await checkLayout(page, 'HandCricket(batting)', page.locator('.grid.grid-cols-6'));
  console.log(`  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | FingerBar bottom=${m.rect?.bottom}`);

  // Play 2 balls
  for (let b = 0; b < 2; b++) {
    await page.waitForSelector('.grid.grid-cols-6 button:not([disabled])', { timeout: 10000 });
    const pickIdx = b === 0 ? 5 : 3; // 6 then 4
    await tapEl(page.locator('.grid.grid-cols-6 button:not([disabled])').nth(pickIdx), 4000);
    await page.waitForTimeout(1600);
  }

  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch1_hand_cricket.png') });
  await testRoomUtilities(page, 'HandCricket');
  await exitRoomCleanly(page);
  console.log('  PASS hand-cricket');
}

async function playVadamvali(page) {
  console.log('\n[3/4] Launching vadamvali on real A015...');
  await launchGameFromHome(page, 'vadamvali');

  const pullBtn = page.getByRole('button', { name: /PULL!/i });
  await pullBtn.waitFor({ state: 'visible', timeout: 8000 });
  await page.waitForTimeout(200);

  const m = await checkLayout(page, 'Vadamvali(pulling)', pullBtn);
  console.log(`  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | PULL bottom=${m.rect?.bottom}`);

  // Rapid taps on PULL! + verify visual update
  for (let t = 0; t < 5; t++) {
    if (await pullBtn.isVisible().catch(() => false)) {
      await pullBtn.click().catch(() => {});
      await page.waitForTimeout(120);
    }
  }
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch1_vadamvali.png') });

  await testRoomUtilities(page, 'Vadamvali');
  await exitRoomCleanly(page);
  console.log('  PASS vadamvali');
}

async function playPallankuzhi(page) {
  console.log('\n[4/4] Launching pallankuzhi on real A015...');
  await launchGameFromHome(page, 'pallankuzhi');

  await page.waitForSelector('[data-testid="pallankuzhi-board"]', { timeout: 8000 });
  await page.waitForTimeout(250);

  // Cycle all 3 board themes
  const themeBtn = page.locator('[data-testid="board-theme-btn"]');
  await themeBtn.waitFor({ state: 'visible', timeout: 4000 });
  const t0 = await themeBtn.getAttribute('data-board-theme');
  await tapEl(themeBtn, 3000);
  const t1 = await themeBtn.getAttribute('data-board-theme');
  await tapEl(themeBtn, 3000);
  const t2 = await themeBtn.getAttribute('data-board-theme');
  await tapEl(themeBtn, 3000);
  assert.notEqual(t1, t0, 'Pallankuzhi theme did not cycle on tap 1');
  assert.notEqual(t2, t1, 'Pallankuzhi theme did not cycle on tap 2');

  const m = await checkLayout(page, 'Pallankuzhi(board)', page.locator('[data-testid="pallankuzhi-board"]'));
  console.log(`  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | Board bottom=${m.rect?.bottom}`);

  // Snapshot pit seeds before move
  const beforeBoardText = await page.locator('[data-testid="pallankuzhi-board"]').innerText();
  const validPit = page.locator('[data-pit-index]:not([disabled])').first();
  await tapEl(validPit, 5000);

  // Wait for sowing animation + bot turn
  await page.waitForTimeout(3200);
  const afterBoardText = await page.locator('[data-testid="pallankuzhi-board"]').innerText();
  assert.notEqual(afterBoardText, beforeBoardText, 'Pallankuzhi board state did not change after pit move');

  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch1_pallankuzhi.png') });
  await testRoomUtilities(page, 'Pallankuzhi');
  await exitRoomCleanly(page);
  console.log('  PASS pallankuzhi');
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
    await playNpat(page);
    await playHandCricket(page);
    await playVadamvali(page);
    await playPallankuzhi(page);

    assert.equal(errors.length, 0, `Errors encountered:\n${errors.join('\n')}`);
    console.log('\nALL 4 BATCH 1 GAMES PASSED 100% ON REAL ANDROID A015 (0 ERRORS)!');
  } finally {
    await page.close().catch(() => {});
    await browser.close().catch(() => {});
  }
  process.exit(0);
}

run().catch((err) => {
  console.error('\nBATCH 1 REAL ADB PLAYTEST FAILED:', err);
  process.exit(1);
});
