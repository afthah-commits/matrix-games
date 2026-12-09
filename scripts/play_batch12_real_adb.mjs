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

async function playHangmanRescue(page) {
  console.log('\n[1/4] Launching hangman-rescue on real A015...');
  await launchGameFromHome(page, 'hangman-rescue');

  const card = page.locator('[data-testid="hangman-word-card"]');
  const kbd = page.locator('[data-testid="hangman-keyboard"]');
  const keyM = page.locator('[data-testid="hangman-key-M"]');
  await card.waitFor({ state: 'visible', timeout: 8000 });
  await kbd.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkSingleScreenAndTheme(page, 'HangmanRescue', [card, kbd, keyM]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | scrollY=${m.scrollY} | Keyboard bottom=${m.bottom}`
  );

  for (const ch of ['E', 'A', 'R']) {
    const k = page.locator(`[data-testid="hangman-key-${ch}"]`);
    if (await k.isEnabled().catch(() => false)) {
      await tapEl(k, 3000);
      await page.waitForTimeout(350);
    }
  }

  await page.waitForTimeout(1400);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch12_hangman_rescue.png') });
  await testUtilities(page, 'HangmanRescue');
  await exitRoomCleanly(page);
  console.log('  PASS hangman-rescue');
}

async function playQuickMath(page) {
  console.log('\n[2/4] Launching quick-math on real A015...');
  await launchGameFromHome(page, 'quick-math');

  const card = page.locator('[data-testid="quickmath-card"]');
  const opt3 = page.locator('[data-testid="quickmath-opt-3"]');
  await card.waitFor({ state: 'visible', timeout: 8000 });
  await opt3.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkSingleScreenAndTheme(page, 'QuickMath', [card, opt3]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | scrollY=${m.scrollY} | Card bottom=${m.bottom}`
  );

  const opt0 = page.locator('[data-testid="quickmath-opt-0"]');
  if (await opt0.isEnabled().catch(() => false)) {
    await tapEl(opt0, 3000);
  }
  await page.waitForTimeout(450);
  const opt1 = page.locator('[data-testid="quickmath-opt-1"]');
  if (await opt1.isEnabled().catch(() => false)) {
    await tapEl(opt1, 3000);
  }

  await page.waitForTimeout(1600);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch12_quick_math.png') });
  await testUtilities(page, 'QuickMath');
  await exitRoomCleanly(page);
  console.log('  PASS quick-math');
}

async function playSlidePuzzle(page) {
  console.log('\n[3/4] Launching slide-puzzle on real A015...');
  await launchGameFromHome(page, 'slide-puzzle');

  const board = page.locator('[data-testid="slide-board"]');
  const lastTile = page.locator('[data-testid^="slide-tile-"]').last();
  await board.waitFor({ state: 'visible', timeout: 8000 });
  await lastTile.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkSingleScreenAndTheme(page, 'SlidePuzzle', [board, lastTile]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | scrollY=${m.scrollY} | Board bottom=${m.bottom}`
  );

  const count = await page.locator('[data-testid^="slide-tile-"]').count();
  const size = Math.round(Math.sqrt(count));
  const blankAttr = await page.locator('[data-slide-val="0"]').getAttribute('data-testid');
  const zIdx = Number((blankAttr || 'slide-tile-0').replace('slide-tile-', ''));
  const zRow = Math.floor(zIdx / size);
  const zCol = zIdx % size;
  const moveIdx = zCol > 0 ? zIdx - 1 : zRow > 0 ? zIdx - size : zIdx + 1;

  const targetTile = page.locator(`[data-testid="slide-tile-${moveIdx}"]`);
  await tapEl(targetTile, 3000);
  await page.waitForTimeout(250);
  const afterVal = await targetTile.getAttribute('data-slide-val');
  assert.equal(afterVal, '0', `SlidePuzzle: expected tile ${moveIdx} to become blank (0) after slide`);

  await page.waitForTimeout(1400);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch12_slide_puzzle.png') });
  await testUtilities(page, 'SlidePuzzle');
  await exitRoomCleanly(page);
  console.log('  PASS slide-puzzle');
}

async function playWordleDuel(page) {
  console.log('\n[4/4] Launching wordle-duel on real A015...');
  await launchGameFromHome(page, 'wordle-duel');

  const board = page.locator('[data-testid="wordle-board"]');
  const kbd = page.locator('[data-testid="wordle-keyboard"]');
  const enterKey = page.locator('[data-testid="wordle-key-ENTER"]');
  await board.waitFor({ state: 'visible', timeout: 8000 });
  await enterKey.waitFor({ state: 'visible', timeout: 8000 });
  const m = await checkSingleScreenAndTheme(page, 'WordleDuel', [board, kbd, enterKey]);
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | scrollY=${m.scrollY} | Keyboard bottom=${m.bottom}`
  );

  for (const k of ['C', 'H', 'A', 'Y', 'A', 'ENTER']) {
    await tapEl(page.locator(`[data-testid="wordle-key-${k}"]`), 3000);
    await page.waitForTimeout(140);
  }

  await page.waitForTimeout(1800);
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch12_wordle_duel.png') });
  await testUtilities(page, 'WordleDuel');
  await exitRoomCleanly(page);
  console.log('  PASS wordle-duel');
}

async function verifyHomeTopOrder(page) {
  console.log('\n[5/6] Verifying homepage top-four game order...');
  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
  const welcomeModal = page.locator('[data-testid="welcome-modal"]');
  if ((await welcomeModal.count()) > 0 && (await welcomeModal.isVisible().catch(() => false))) {
    await page.fill('[data-testid="welcome-name-input"]', 'അഫ്ത്താഹ്');
    await tapEl(page.locator('[data-welcome-avatar="kallan"]'), 3000);
    await tapEl(page.locator('[data-testid="welcome-start-btn"]'), 3000);
    await welcomeModal.waitFor({ state: 'detached', timeout: 5000 });
  }
  await page.waitForSelector('[data-play-game]', { timeout: 10000 });
  const topFour = await page.$$eval('[data-play-game]', (els) =>
    els.slice(0, 4).map((el) => el.getAttribute('data-play-game'))
  );
  console.log(`  Homepage top four: ${topFour.join(' → ')}`);
  assert.deepEqual(
    topFour,
    ['kallanum-policeum', 'pambum-koniyum', 'bingo', 'sos-notebook'],
    `Homepage top order wrong: ${topFour.join(', ')}`
  );
  console.log('  PASS homepage top order');
}

const BINGO_LINE_CELLS = (() => {
  const lines = [];
  for (let r = 0; r < 5; r += 1) {
    lines.push(Array.from({ length: 5 }, (_, c) => r * 5 + c));
  }
  for (let c = 0; c < 5; c += 1) {
    lines.push(Array.from({ length: 5 }, (_, r) => r * 5 + c));
  }
  lines.push([0, 6, 12, 18, 24]);
  lines.push([4, 8, 12, 16, 20]);
  return lines;
})();

function countBingoLines(card, called) {
  const calledSet = new Set(called);
  return BINGO_LINE_CELLS.filter((cells) =>
    cells.every((idx) => card[idx] > 0 && calledSet.has(card[idx]))
  ).length;
}

function pickBestBingoCall(card, called) {
  const current = countBingoLines(card, called);
  let best = null;
  let bestGain = -1;
  for (const num of card) {
    if (num <= 0 || called.includes(num)) continue;
    const gain = countBingoLines(card, [...called, num]) - current;
    if (gain > bestGain) {
      bestGain = gain;
      best = num;
    }
  }
  return best;
}

async function readBingoCard(page) {
  return page.$$eval('[data-testid="bingo-card"] [data-bingo-idx]', (els) =>
    els.map((el) => Number(el.getAttribute('data-bingo-num')))
  );
}

async function waitForBingoCard(page, predicate, label, timeout = 9000) {
  const start = Date.now();
  let card = await readBingoCard(page);
  while (Date.now() - start < timeout) {
    if (predicate(card)) return card;
    await page.waitForTimeout(150);
    card = await readBingoCard(page);
  }
  assert.ok(false, `Bingo: ${label} (card = [${card.join(',')}])`);
  return card;
}

async function tapBingoCell(page, idx) {
  await tapEl(page.locator(`[data-testid="bingo-card"] [data-bingo-idx="${idx}"]`), 4000);
}

async function dragBingo(page, fromLocator, toLocator) {
  const fromBox = await fromLocator.boundingBox();
  const toBox = await toLocator.boundingBox();
  assert.ok(fromBox, 'Bingo drag: source has no bounding box');
  assert.ok(toBox, 'Bingo drag: target has no bounding box');
  const fx = fromBox.x + fromBox.width / 2;
  const fy = fromBox.y + fromBox.height / 2;
  const tx = toBox.x + toBox.width / 2;
  const ty = toBox.y + toBox.height / 2;
  await page.mouse.move(fx, fy);
  await page.mouse.down();
  await page.mouse.move(fx + 14, fy + 14, { steps: 3 });
  await page.mouse.move(tx, ty, { steps: 10 });
  await page.mouse.up();
}

async function playBingo(page) {
  console.log('\n[6/6] Launching bingo 5x5 on real A015...');
  await launchGameFromHome(page, 'bingo');

  const card = page.locator('[data-testid="bingo-card"]');
  const readyBtn = page.locator('[data-testid="bingo-ready-btn"]');
  const shuffleBtn = page.locator('[data-testid="bingo-shuffle-btn"]');
  const clearBtn = page.locator('[data-testid="bingo-clear-btn"]');
  const tray = page.locator('[data-testid="bingo-tray"]');
  await card.waitFor({ state: 'visible', timeout: 10000 });
  await readyBtn.waitFor({ state: 'visible', timeout: 10000 });
  await tray.waitFor({ state: 'visible', timeout: 10000 });

  // 1) Classic manual placement: the grid must start totally empty.
  const startCard = await readBingoCard(page);
  assert.equal(startCard.length, 25, `Bingo: expected 25 cells, got ${startCard.length}`);
  const startFilled = startCard.filter((n) => n > 0).length;
  assert.equal(startFilled, 0, `Bingo: board must start empty, found ${startFilled} filled cells`);
  const trayChips = await page.$$eval('[data-bingo-in-tray="true"]', (els) => els.length);
  assert.equal(trayChips, 25, `Bingo: tray must hold 1–25, found ${trayChips} chips`);
  assert.equal(
    await readyBtn.isDisabled(),
    true,
    'Bingo: റെഡി ✅ must stay disabled while the grid is empty'
  );

  const m = await checkSingleScreenAndTheme(page, 'Bingo', [card, readyBtn, tray]);
  assert.ok(
    m.bottom <= m.innerHeight - 16,
    `Bingo: arrange content ends at ${m.bottom}px, too close to the ${m.innerHeight}px edge`
  );
  console.log(
    `  Viewport: ${m.innerWidth}x${m.innerHeight} | overflow=${m.overflow}px | scrollY=${m.scrollY} | Arrange bottom=${m.bottom} | empty start OK`
  );
  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch12_bingo_arrange.png') });

  // 2) Tap-to-place: an empty cell takes the lowest tray number, a second tap clears it.
  await tapBingoCell(page, 7);
  let current = await waitForBingoCard(page, (c) => c[7] === 1, 'tap on cell 7 did not place number 1');
  assert.equal(current.filter((n) => n > 0).length, 1, 'Bingo: tap must place exactly one number');
  await tapBingoCell(page, 7);
  current = await waitForBingoCard(page, (c) => c[7] === 0, 'second tap on cell 7 did not clear it');
  const trayAfterClear = await page.$$eval('[data-bingo-in-tray="true"]', (els) => els.length);
  assert.equal(trayAfterClear, 25, 'Bingo: cleared number did not return to the tray');
  console.log('  Tap-to-place + tap-to-clear OK');

  // 3) Selected tray chip lands in a chosen cell.
  await tapEl(page.locator('[data-testid="bingo-chip-9"]'), 3000);
  await tapBingoCell(page, 12);
  current = await waitForBingoCard(page, (c) => c[12] === 9, 'selected chip 9 did not land in cell 12');
  assert.equal(
    await page.locator('[data-testid="bingo-chip-9"]').getAttribute('data-bingo-in-tray'),
    'false',
    'Bingo: placed chip 9 must leave the tray'
  );
  console.log('  Tap-to-place of a chosen tray number OK');

  // 4) Drag & drop: chip → cell, then cell → cell rearrange, then cell → tray.
  const cellAt = (idx) => page.locator(`[data-testid="bingo-card"] [data-bingo-idx="${idx}"]`);
  await dragBingo(page, page.locator('[data-testid="bingo-chip-20"]'), cellAt(0));
  current = await waitForBingoCard(page, (c) => c[0] === 20, 'drag of chip 20 into cell 0 failed');
  await dragBingo(page, cellAt(0), cellAt(24));
  current = await waitForBingoCard(
    page,
    (c) => c[24] === 20 && c[0] === 0,
    'drag of cell 0 onto cell 24 did not move 20'
  );
  await dragBingo(page, cellAt(12), tray);
  current = await waitForBingoCard(page, (c) => c[12] === 0, 'drag back to the tray did not clear cell 12');
  console.log('  Drag chip → cell, cell → cell swap, cell → tray OK');

  // 5) Clear empties every cell back into the tray.
  await tapEl(clearBtn, 3000);
  await waitForBingoCard(
    page,
    (c) => c.every((n) => n === 0),
    'ക്ലിയർ 🗑️ did not empty the grid'
  );
  assert.equal(
    await page.$$eval('[data-bingo-in-tray="true"]', (els) => els.length),
    25,
    'Bingo: clear must put 1–25 back in the tray'
  );
  console.log('  ക്ലിയർ 🗑️ OK');

  // 6) Shuffle fills all 25 numbers and never repeats the same arrangement twice.
  const isPermutation = (c) => {
    if (c.filter((n) => n > 0).length !== 25) return false;
    return new Set(c).size === 25 && c.every((n) => n >= 1 && n <= 25);
  };

  let previous = null;
  for (let click = 1; click <= 5; click += 1) {
    await tapEl(shuffleBtn, 3000);
    const shuffled = await waitForBingoCard(
      page,
      (c) => isPermutation(c) && (previous === null || c.join(',') !== previous),
      `ഷഫിൾ 🎲 click ${click} did not give a fresh 1–25 arrangement`
    );
    if (click === 2) {
      assert.notEqual(
        shuffled.join(','),
        previous,
        'Bingo: the second shuffle repeated the same arrangement'
      );
    }
    previous = shuffled.join(',');
  }
  console.log('  5 consecutive shuffles each gave a new 1–25 arrangement');

  // Shuffle also works on an already filled board after the grid was cleared.
  const filledCard = await readBingoCard(page);
  assert.equal(filledCard.filter((n) => n > 0).length, 25, 'Bingo: shuffle did not fill the board');
  assert.equal(
    await readyBtn.isDisabled(),
    false,
    'Bingo: റെഡി ✅ must enable once all 25 numbers are placed'
  );

  // 7) Ready starts the calling phase once the bots are ready too.
  await tapEl(readyBtn, 3000);
  const pad = page.locator('[data-testid="bingo-number-pad"]');
  await pad.waitFor({ state: 'visible', timeout: 18000 });
  const padBox = await pad.boundingBox();
  assert.ok(padBox, 'Bingo number pad missing bounding box');
  assert.ok(
    Math.round(padBox.y + padBox.height) <= m.innerHeight + 6,
    'Bingo number pad clipped past viewport'
  );
  console.log('  റെഡി ✅ started the calling phase');

  await testUtilities(page, 'Bingo');

  // 8) Call numbers on my turn until a player completes 5 B-I-N-G-O lines.
  const podium = page.locator('[data-testid="instant-rematch-btn"]');
  let maxLetters = 0;
  let calledMine = 0;
  let firstCallCrossed = false;

  for (let turn = 0; turn < 30; turn += 1) {
    if (await podium.isVisible().catch(() => false)) break;
    const enabledCalls = page.locator('[data-testid^="bingo-call-"]:not([disabled])');
    const ready = await enabledCalls
      .first()
      .waitFor({ state: 'visible', timeout: 14000 })
      .then(() => true)
      .catch(() => false);
    if (!ready) break;

    const myCard = await readBingoCard(page);
    const calledOnCard = await page.$$eval('[data-bingo-called="true"]', (els) =>
      els.map((el) => Number(el.getAttribute('data-bingo-num')))
    );
    const pick = pickBestBingoCall(myCard, calledOnCard);
    if (pick == null) break;

    await tapEl(page.locator(`[data-testid="bingo-call-${pick}"]`), 4000);
    calledMine += 1;

    if (!firstCallCrossed) {
      await page
        .locator(`[data-testid="bingo-call-${pick}"]`)
        .waitFor({ state: 'visible', timeout: 3000 });
      const crossed = await waitForBingoCard(
        page,
        (c) => c.includes(pick),
        'called number missing from my card'
      );
      assert.ok(crossed.includes(pick), 'Bingo: called number is not on my card');
      assert.equal(
        await page
          .locator(`[data-testid="bingo-card"] [data-bingo-num="${pick}"]`)
          .getAttribute('data-bingo-called'),
        'true',
        `Bingo: number ${pick} was not crossed off after calling it`
      );
      firstCallCrossed = true;
    }

    await page.waitForTimeout(400);
    if (await podium.isVisible().catch(() => false)) break;
    const letters = await page.locator('[data-bingo-lit="true"]').count();
    const myLines = Math.min(5, countBingoLines(myCard, [...calledOnCard, pick]));
    assert.ok(
      letters >= myLines,
      `Bingo: only ${letters} B-I-N-G-O letters lit for ${myLines} completed lines on turn ${turn}`
    );
    if (letters > maxLetters) maxLetters = letters;
    console.log(
      `  turn ${turn}: called ${pick} | my crossed numbers ${calledOnCard.length + 1} | B-I-N-G-O letters ${letters}`
    );
    await page.waitForTimeout(2400);
  }

  await podium.waitFor({ state: 'visible', timeout: 15000 });
  const bodyText = await page.locator('body').innerText();
  const scores = [...bodyText.matchAll(/(\d+)\s*pts/g)].map((mm) => Number(mm[1]));
  const bestScore = scores.length ? Math.max(...scores) : 0;
  console.log(
    `  Called ${calledMine} numbers | max B-I-N-G-O letters lit: ${maxLetters} | best score: ${bestScore} pts`
  );
  assert.ok(firstCallCrossed, 'Bingo: calling a number never crossed it off');
  assert.ok(maxLetters >= 1, 'Bingo: completed lines never lit a B-I-N-G-O letter');
  assert.ok(
    bestScore >= 5,
    `Bingo: match did not finish on a full 5-line B-I-N-G-O (best ${bestScore} pts)`
  );

  await page.screenshot({ path: path.join(ARTIFACT_DIR, 'batch12_bingo_podium.png') });
  await exitRoomCleanly(page);
  console.log('  PASS bingo (empty start, tap, drag, clear, shuffle, 5-line win)');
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
    // BINGO_ONLY=1 reruns just the bingo section on the phone.
    if (!process.env.BINGO_ONLY) {
      await playHangmanRescue(page);
      await playQuickMath(page);
      await playSlidePuzzle(page);
      await playWordleDuel(page);
      await verifyHomeTopOrder(page);
    }
    await playBingo(page);

    assert.equal(errors.length, 0, `Errors encountered:\n${errors.join('\n')}`);
    console.log(
      '\nALL 4 BATCH 12 GAMES + BINGO MANUAL PLACEMENT + HOMEPAGE ORDER PASSED 100% ON REAL ANDROID A015 (0 ERRORS)!'
    );
  } finally {
    await page.close().catch(() => {});
    await browser.close().catch(() => {});
  }
  process.exit(0);
}

run().catch((err) => {
  console.error('\nBATCH 12 REAL ADB PLAYTEST FAILED:', err);
  process.exit(1);
});
