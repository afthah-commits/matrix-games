import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const PORT = 4179;
const BASE_URL = `http://localhost:${PORT}`;

const ALLOWED_MALABAR_BOTS = new Set([
  'രമേശ്', 'സുധീഷ്', 'ബാവ', 'അബൂബക്കർ', 'സുലൈമാൻ', 'കുഞ്ഞിമാൻ', 'മെയ്തുട്ടി', 'കുന്നാപ്പൂ', 'കുഞ്ഞാപ്പു', 'മമ്മുട്ടി',
  'ചെറിയാപ്പു', 'ഹംസ', 'കോയ', 'മുത്തു', 'കണാരൻ', 'ശങ്കരൻ', 'വേലായുധൻ', 'ചാത്തു', 'കേളു', 'കുഞ്ഞിരാമൻ',
  'വാസു', 'കുട്ടൻ', 'നാണു', 'പപ്പൻ', 'തങ്കപ്പൻ', 'പൊക്കൻ', 'കറപ്പൻ', 'മാമു', 'ഉമ്മർ', 'സൈതലവി',
  'മൊയ്തീൻ', 'ആലി', 'ബീരാൻ', 'കാദർ', 'ഹസ്സൻ', 'മരക്കാർ', 'കുഞ്ഞാലൻ', 'പാത്തു', 'ബീയ്യാത്തുമ്മ', 'ഖദീജ',
  'ആമിന', 'കുഞ്ഞിപ്പാത്തു', 'ശാരദ', 'ജാനകി', 'കല്യാണി', 'ചീരു', 'മാധവി', 'ദേവകി', 'കുഞ്ഞിമാളു', 'സുബൈദ',
]);

const BANNED_OLD_BOT_REGEX = /\b(Appu|Ammu|Unni|Meera|Rahul|Karthik|Robo Kuttan|Botachu|Matrix AI|Chaya Bot|Chenda AI|Kallu Bot|Balan Bot|Bot 1)\b/;

function findChromeExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);

  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

function extractLiveGameIds() {
  const registryPath = path.resolve('src/config/gamesRegistry.ts');
  const src = fs.readFileSync(registryPath, 'utf8');
  const blocks = src.split(/\{\s*\r?\n\s*id:\s*'/).slice(1);
  const ids = [];
  for (const block of blocks) {
    const idMatch = block.match(/^([a-z0-9-]+)'/);
    if (idMatch && /status:\s*'live'/.test(block)) {
      ids.push(idMatch[1]);
    }
  }
  return ids;
}

async function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Retry until Vite responds
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Vite dev server did not become ready within ${timeoutMs}ms`);
}

async function readCurrentRoomState(page) {
  return page.evaluate(() => {
    const codeMatch = window.location.pathname.match(/\/room\/([A-Z0-9]+)/i);
    if (!codeMatch) return null;
    const raw = localStorage.getItem(`matrixgames_room_${codeMatch[1].toUpperCase()}`);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  });
}

async function interactWithActiveGame(page, gameId) {
  const roomBefore = await readCurrentRoomState(page);
  const stateBeforeStr = JSON.stringify(roomBefore?.gameState ?? null);

  if (gameId === 'kallanum-policeum') {
    // 1. Go to Lobby briefly to verify Thief Count customizer (1-4 thieves) works cleanly
    const lobbyBtn = page.getByRole('button', { name: /Lobby/i }).first();
    await lobbyBtn.click();
    await page.waitForSelector('[data-testid="kallan-thief-count"]', { timeout: 5000 });
    const countBefore = Number(await page.locator('[data-testid="kallan-thief-count"]').innerText());
    const incBtn = page.locator('[data-testid="kallan-thief-inc"]');
    const decBtn = page.locator('[data-testid="kallan-thief-dec"]');
    if (await incBtn.isEnabled()) {
      await incBtn.click();
      const countAfterInc = Number(await page.locator('[data-testid="kallan-thief-count"]').innerText());
      assert.equal(countAfterInc, countBefore + 1, 'Expected Thief count stepper increment to work');
      await decBtn.click();
    } else if (await decBtn.isEnabled()) {
      await decBtn.click();
      const countAfterDec = Number(await page.locator('[data-testid="kallan-thief-count"]').innerText());
      assert.equal(countAfterDec, countBefore - 1, 'Expected Thief count stepper decrement to work');
    }
    const tossBtn = page.getByRole('button', { name: /Toss Chits & Start Match/i });
    await tossBtn.click();

    // 2. Claim an unclaimed chit and assert role reveal works cleanly
    const chitBtn = page.locator('[data-chit-index]:not([disabled])').first();
    await chitBtn.waitFor({ state: 'visible', timeout: 5000 });
    await page.waitForTimeout(350);
    await chitBtn.click({ force: true });
    await page.waitForTimeout(450);
    const body = await page.evaluate(() => document.body.innerText);
    assert.ok(
      body.includes('നിങ്ങൾ') || body.includes('Your Chit') || body.includes('Chit Claimed'),
      'Kallanum Policeum chit claim and role card did not register'
    );
    return;
  }

  if (gameId === 'kattakali') {
    const edgeEl = page.locator('[data-edge-key][data-claimed="false"]').first();
    await edgeEl.waitFor({ state: 'visible', timeout: 5000 });
    const targetKey = await edgeEl.getAttribute('data-edge-key');
    await edgeEl.click();
    await page.waitForTimeout(350);
    const roomAfter = await readCurrentRoomState(page);
    const edges = roomAfter?.gameState?.edges || {};
    assert.ok(edges[targetKey], `Expected clicked Kattakali edge ${targetKey} to be claimed`);
    return;
  }

  if (gameId === 'hand-cricket') {
    // Advance through toss or pick batting/bowling fingers and verify state advances without stalling
    for (let step = 0; step < 3; step++) {
      const btn = page
        .locator('main button:not([disabled])')
        .filter({ hasText: /^(Odd|Even|Bat|Bowl|1|2|3|4|5|6|👍)/i })
        .first();
      if ((await btn.count()) > 0 && (await btn.isVisible().catch(() => false))) {
        await btn.click().catch(() => {});
      }
      await page.waitForTimeout(900);
    }
    const roomAfter = await readCurrentRoomState(page);
    assert.notEqual(
      JSON.stringify(roomAfter?.gameState ?? null),
      stateBeforeStr,
      'Expected Hand Cricket state to progress without freezing'
    );
    return;
  }

  if (gameId === 'vadamvali') {
    // Wait for countdown to transition to pulling
    await page.waitForFunction(() => {
      const codeMatch = window.location.pathname.match(/\/room\/([A-Z0-9]+)/i);
      if (!codeMatch) return false;
      const raw = localStorage.getItem(`matrixgames_room_${codeMatch[1].toUpperCase()}`);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      return parsed?.gameState?.phase === 'pulling';
    }, { timeout: 6000 });

    const initialPullRoom = await readCurrentRoomState(page);
    const assignments = initialPullRoom?.gameState?.settings?.teamAssignments || {};
    const players = Object.values(initialPullRoom?.players || {});
    const human = players.find((p) => !p.isBot);
    const bots = players.filter((p) => p.isBot);
    assert.ok(human && bots.length > 0, 'Vadamvali requires human + bots');
    assert.equal(assignments[human.id], 'banana', 'Human must be on Banana Team');
    for (const bot of bots) {
      assert.equal(assignments[bot.id], 'laterite', 'All bots must be on rival Laterite Team in solo mode');
    }

    // Wait 900ms idle -> verify rope NEVER moves left (toward Banana / human) without human taps
    await page.waitForTimeout(900);
    const idleRoom = await readCurrentRoomState(page);
    assert.ok(
      (idleRoom?.gameState?.ropeOffset ?? 0) >= 0,
      `Bots pulled for idle human! ropeOffset=${idleRoom?.gameState?.ropeOffset}`
    );

    // Tap PULL! 5 times and verify pullCounts increments
    const pullBtn = page.getByRole('button', { name: /PULL!/i });
    for (let t = 0; t < 5; t++) {
      await pullBtn.click();
      await page.waitForTimeout(80);
    }
    const tappedRoom = await readCurrentRoomState(page);
    assert.ok(
      (tappedRoom?.gameState?.pullCounts?.[human.id] ?? 0) >= 4,
      'Expected human Vadamvali pull count to increment on tap'
    );
    return;
  }

  if (gameId === 'varayum-oohavum') {
    // Drawer picks one of the 3 word options -> must NOT throw undefined.length crash
    const wordBtn = page.locator('[data-varayum-word="true"]').first();
    await wordBtn.waitFor({ state: 'visible', timeout: 5000 });
    await wordBtn.click();
    await page.waitForTimeout(400);
    const canvas = page.locator('main canvas').first();
    await canvas.waitFor({ state: 'visible', timeout: 4000 });
    const box = await canvas.boundingBox();
    assert.ok(box && box.width > 100, 'Varayum canvas missing after word choice');
    await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.4);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.6, { steps: 5 });
    await page.mouse.up();
    await page.waitForTimeout(300);
    const roomAfter = await readCurrentRoomState(page);
    assert.equal(roomAfter?.gameState?.phase, 'drawing', 'Expected Varayum phase to be drawing');
    assert.ok((roomAfter?.gameState?.strokes?.length ?? 0) >= 1, 'Expected Varayum stroke to be saved');
    return;
  }

  if (gameId === 'pallankuzhi') {
    const pitBtn = page.locator('[data-pit-index]:not([disabled])').first();
    await pitBtn.waitFor({ state: 'visible', timeout: 5000 });
    await pitBtn.click();
    await page.waitForTimeout(700);
    const roomAfter = await readCurrentRoomState(page);
    assert.notEqual(
      JSON.stringify(roomAfter?.gameState ?? null),
      stateBeforeStr,
      'Expected Pallankuzhi pit tap to update board state'
    );
    return;
  }

  if (gameId === 'kallan-aaru') {
    const readyBtn = page.getByRole('button', { name: /Ready for Clues/i });
    await readyBtn.waitFor({ state: 'visible', timeout: 5000 });
    await readyBtn.click();
    await page.waitForTimeout(500);
    const roomAfter = await readCurrentRoomState(page);
    assert.ok(
      (roomAfter?.gameState?.readyPlayerIds?.length ?? 0) >= 1,
      'Expected Kallan Aaru Ready for Clues tap to register'
    );
    return;
  }

  if (gameId === 'kappal-yuddham') {
    const randBtn = page.getByRole('button', { name: /Randomize Fleet/i });
    await randBtn.waitFor({ state: 'visible', timeout: 5000 });
    await randBtn.click();
    await page.waitForTimeout(200);
    const readyBtn = page.getByRole('button', { name: /Ready for Battle/i });
    await readyBtn.waitFor({ state: 'visible', timeout: 4000 });
    await readyBtn.click();
    // Wait for bot captain to ready up into battle phase
    await page.waitForSelector('text=Enemy Radar', { timeout: 8000 });
    const targetCell = page.locator('[data-kappal-cell]:not([disabled])').first();
    await targetCell.click();
    await page.waitForTimeout(350);
    const roomAfter = await readCurrentRoomState(page);
    const fleets = Object.values(roomAfter?.gameState?.fleets || {});
    const totalShots = fleets.reduce((acc, f) => acc + Object.keys(f?.shotsReceived || {}).length, 0);
    assert.ok(totalShots >= 1, 'Expected Kappal Yuddham shot to register on enemy grid');
    return;
  }

  if (gameId === 'connect-four') {
    const dropBtn = page.getByRole('button', { name: /Drop disc in column 1/i });
    await dropBtn.waitFor({ state: 'visible', timeout: 5000 });
    await dropBtn.click();
    await page.waitForTimeout(350);
    const roomAfter = await readCurrentRoomState(page);
    assert.ok(
      (roomAfter?.gameState?.board || []).some((cell) => cell !== 0),
      'Expected Connect4 disc drop to place piece on board'
    );
    return;
  }

  if (gameId === 'word-chain') {
    const reqLetter = roomBefore?.gameState?.requiredLetter || 'A';
    const sampleWords = {
      A: 'APPLE', B: 'BANANA', C: 'COCONUT', D: 'DONKEY', E: 'ELEPHANT',
      F: 'FOREST', G: 'GARDEN', H: 'HOUSE', I: 'ISLAND', J: 'JUNGLE',
      K: 'KERALA', L: 'LOTUS', M: 'MANGO', N: 'NATURE', O: 'ORANGE',
      P: 'PEPPER', Q: 'QUEEN', R: 'RIVER', S: 'SCHOOL', T: 'TIGER',
      U: 'UMBRELLA', V: 'VILLAGE', W: 'WATER', X: 'XYLOPHONE', Y: 'YELLOW', Z: 'ZEBRA',
    };
    const wordInput = page.locator('main input[type="text"]:not([disabled])').first();
    await wordInput.waitFor({ state: 'visible', timeout: 5000 });
    await wordInput.fill(sampleWords[reqLetter.toUpperCase()] || `${reqLetter}PPLE`);
    await page.locator('main button[type="submit"]').first().click();
    await page.waitForTimeout(350);
    const roomAfter = await readCurrentRoomState(page);
    assert.ok(
      (roomAfter?.gameState?.chainHistory?.length ?? 0) >= 2 || roomAfter?.gameState?.currentTurnIndex !== 0,
      'Expected Word Chain submission to advance chain'
    );
    return;
  }

  if (gameId === 'lane-runner') {
    const jumpBtn = page.getByRole('button', { name: /JUMP/i });
    await jumpBtn.waitFor({ state: 'visible', timeout: 5000 });
    await jumpBtn.click();
    await page.waitForTimeout(1600);
    const roomAfter = await readCurrentRoomState(page);
    const scores = Object.values(roomAfter?.gameState?.scores || {});
    assert.ok(scores.some((s) => Number(s) > 0), 'Expected Lane Runner distance score to increase');
    return;
  }

  if (gameId === 'archer-duel') {
    const canvas = page.locator('main canvas').first();
    const box = await canvas.boundingBox();
    assert.ok(box && box.width > 120, 'Archer canvas missing');
    await page.mouse.move(box.x + 48, box.y + box.height * 0.65);
    await page.mouse.down();
    await page.mouse.move(box.x + 12, box.y + box.height * 0.78, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(600);
    const roomAfter = await readCurrentRoomState(page);
    assert.notEqual(
      JSON.stringify(roomAfter?.gameState ?? null),
      stateBeforeStr,
      'Expected Archer Duel drag-release to shoot arrow'
    );
    return;
  }

  if (gameId === 'name-place-animal-thing') {
    // Wait for 2.3s wheel spin to transition into writing sheet
    await page.waitForSelector('#npat-name', { timeout: 6000 });
    await page.fill('#npat-name', 'Zqqqqq'); // Invalid gibberish -> 0 pts
    await page.fill('#npat-place', 'Alappuzha');
    const lockBtn = page.getByRole('button', { name: /Lock My Sheet/i });
    await lockBtn.click();
    // Wait for all staggered bots (up to 3 bots * 3.5s = ~10.5s) to submit & enter review
    await page.waitForSelector('text=Notebook Comparison', { timeout: 20000 });
    const reviewText = await page.evaluate(() => document.body.innerText);
    assert.ok(
      reviewText.includes('Not a valid Name'),
      'Expected strict NPAT dictionary invalid badge for gibberish entry'
    );
    return;
  }

  if (gameId === 'pambum-koniyum') {
    const tilesCount = await page.locator('[data-tile-index]').count();
    assert.equal(tilesCount, 100, `Expected 100 board tiles in Pambum Koniyum, got ${tilesCount}`);
    const initialPos = Number(
      await page.locator('[data-pambum-pos]').first().getAttribute('data-pambum-pos')
    );
    assert.equal(initialPos, 1, `Expected player to start on tile 1, got ${initialPos}`);
    const themeBtn = page.locator('[data-testid="board-theme-btn"]');
    await themeBtn.waitFor({ state: 'visible', timeout: 4000 });
    const t0 = await themeBtn.getAttribute('data-board-theme');
    await themeBtn.click();
    const t1 = await themeBtn.getAttribute('data-board-theme');
    assert.notEqual(t1, t0, 'Expected board theme button to cycle theme in Pambum Koniyum');
    const rollBtn = page.locator('[data-testid="pambum-roll-btn"]');
    await rollBtn.waitFor({ state: 'visible', timeout: 5000 });
    await rollBtn.click();
    await page.waitForTimeout(700);
    const roomAfter = await readCurrentRoomState(page);
    const gsAfter = roomAfter?.gameState;
    assert.ok((gsAfter?.rollSeq ?? 0) >= 1, 'Expected Pambum Koniyum rollSeq to increment');
    const positions = Object.values(gsAfter?.positions || {}).map(Number);
    assert.ok(
      positions.some((pos) => pos > 1),
      `Expected player board position to advance past tile 1, got ${JSON.stringify(gsAfter?.positions)}`
    );
    return;
  }

  if (gameId === 'carrom-duel') {
    const themeBtn = page.locator('[data-testid="board-theme-btn"]');
    await themeBtn.waitFor({ state: 'visible', timeout: 4000 });
    const t0 = await themeBtn.getAttribute('data-board-theme');
    await themeBtn.click();
    const t1 = await themeBtn.getAttribute('data-board-theme');
    assert.notEqual(t1, t0, 'Expected board theme button to cycle theme in Carrom Duel');
    const canvas = page.locator('canvas').first();
    const box = await canvas.boundingBox();
    assert.ok(box && box.width > 100, 'Carrom canvas missing');
    const initialPos = await canvas.evaluate((el) => ({
      x: Number(el.dataset.strikerX || 180),
      y: Number(el.dataset.strikerY || 306),
    }));
    const startX = box.x + box.width * 0.5;
    const startY = box.y + box.height * 0.85;
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX - 20, startY + 55, { steps: 6 });
    await page.mouse.up();
    // Verify real requestAnimationFrame striker motion across the board right after release
    await page.waitForTimeout(160);
    const midPos = await canvas.evaluate((el) => ({
      x: Number(el.dataset.strikerX || 180),
      y: Number(el.dataset.strikerY || 306),
    }));
    assert.ok(
      midPos.y < initialPos.y - 10 || Math.abs(midPos.x - initialPos.x) > 5,
      `Expected Carrom striker to visibly move after drag release (before=${JSON.stringify(initialPos)}, mid=${JSON.stringify(midPos)})`
    );
    await page.waitForFunction(() => {
      const m = window.location.pathname.match(/\/room\/([A-Z0-9]+)/i);
      if (!m) return false;
      const raw = localStorage.getItem(`matrixgames_room_${m[1].toUpperCase()}`);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      return (parsed?.gameState?.shotSeq ?? 0) >= 1;
    }, { timeout: 5000 });
    const roomAfter = await readCurrentRoomState(page);
    assert.notEqual(
      JSON.stringify(roomAfter?.gameState ?? null),
      stateBeforeStr,
      'Expected Carrom Duel striker physics shot to commit updated board/turn state'
    );
    return;
  }

  // Generic interactive check for canvases + buttons + inputs across remaining games
  const canvasCount = await page.locator('main canvas').count();
  if (canvasCount > 0) {
    const box = await page.locator('main canvas').first().boundingBox();
    if (box && box.width > 40 && box.height > 40) {
      await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
      await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.6);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * 0.65, box.y + box.height * 0.45, { steps: 4 });
      await page.mouse.up();
    }
  }

  const textInputs = page.locator('main input[type="text"]:not([disabled])');
  if ((await textInputs.count()) > 0) {
    const firstInput = textInputs.first();
    if (await firstInput.isVisible()) {
      await firstInput.fill('KERALA').catch(() => {});
    }
  }

  // Click up to 2 playable interactive game buttons (skipping utility chrome buttons)
  const gameButtons = page.locator(
    'main button:not([disabled])'
  );
  const btnCount = await gameButtons.count();
  let clicked = 0;
  for (let b = 0; b < btnCount && clicked < 2; b++) {
    const btn = gameButtons.nth(b);
    const label = ((await btn.textContent()) || '') + ' ' + ((await btn.getAttribute('aria-label')) || '');
    if (/Lobby|പുറത്തിറങ്ങാം|Leave|Settings|സെറ്റിംഗ്സ്|How to Play|കളി നിയമം|Ayyo|Kitti|Suspicious|Mass|Pavam|Send|Njan alla|innocent|Check their|sweating|എടാ കള്ളാ|പണി പാളി|ഞാൻ ജയിച്ചേ|വേഗം കളിക്ക്|React/i.test(label)) {
      continue;
    }
    if (await btn.isVisible().catch(() => false)) {
      await btn.click({ timeout: 1500 }).catch(() => {});
      clicked++;
      await page.waitForTimeout(250);
    }
  }

  // Allow staggered bot turn / timer tick to execute cleanly
  await page.waitForTimeout(2300);
}

async function run() {
  const liveGameIds = extractLiveGameIds();
  assert.equal(liveGameIds.length, 51, `Expected 51 live games, found ${liveGameIds.length}`);
  console.log(`Discovered ${liveGameIds.length} live games in gamesRegistry.ts`);

  const viteBin = path.resolve('node_modules/vite/bin/vite.js');
  const serverProc = spawn(
    process.execPath,
    [viteBin, '--port', String(PORT), '--strictPort', '--bypass-lock', '--mode', 'test'],
    {
      cwd: process.cwd(),
      env: { ...process.env },
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  );

  let serverLogs = '';
  serverProc.stdout?.on('data', (d) => {
    serverLogs += d.toString();
  });
  serverProc.stderr?.on('data', (d) => {
    serverLogs += d.toString();
  });

  let browser;
  try {
    await waitForServer(BASE_URL);
    console.log(`Vite server ready at ${BASE_URL}`);

    const executablePath = findChromeExecutable();
    browser = await chromium.launch({
      ...(executablePath ? { executablePath } : {}),
      headless: true,
    });

    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const page = await context.newPage();

    const pageErrors = [];
    const consoleErrors = [];
    page.on('pageerror', (err) => {
      pageErrors.push(err?.message || String(err));
    });
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('response', (res) => {
      if (res.status() >= 400) {
        consoleErrors.push(`HTTP ${res.status()} ${res.url()}`);
      }
    });

    // 1. Verify One-Time Welcome Modal -> saves name & never re-appears after reload
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="welcome-modal"]', { timeout: 5000 });
    await page.fill('[data-testid="welcome-name-input"]', 'അനന്തു');
    await page.locator('[data-welcome-avatar="kallan"]').click();
    await page.locator('[data-testid="welcome-start-btn"]').click();
    await page.waitForSelector('[data-testid="welcome-modal"]', { state: 'detached', timeout: 4000 });
    assert.equal(await page.evaluate(() => localStorage.getItem('matrix_player_name')), 'അനന്തു');
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('[data-game-id]');
    assert.equal(await page.locator('[data-testid="welcome-modal"]').count(), 0, 'Welcome modal must not return on subsequent visits');

    // 2. Verify Night Mode, Surprise Me, Leaderboard, Bug Report, and /admin PIN Gate
    await page.locator('[data-testid="toggle-dark-mode"]').click();
    assert.equal(
      await page.evaluate(() => document.documentElement.classList.contains('matrix-dark')),
      true,
      'Night mode class did not activate'
    );
    await page.locator('[data-testid="toggle-dark-mode"]').click();
    assert.equal(
      await page.evaluate(() => document.documentElement.classList.contains('matrix-dark')),
      false,
      'Night mode class did not deactivate'
    );

    await page.locator('[data-testid="surprise-me-btn"]').click();
    await page.waitForSelector('[data-start-ai-match="true"]', { timeout: 4000 });
    await page.getByRole('button', { name: 'Close AI setup' }).click();

    await page.locator('[data-testid="open-leaderboard-btn"]').click();
    await page.waitForSelector('[data-testid="leaderboard-modal"]', { timeout: 4000 });
    await page.getByRole('button', { name: 'Close leaderboard' }).click();

    await page.locator('[data-testid="open-bug-report-btn"]').click();
    await page.waitForSelector('[data-testid="bug-report-modal"]', { timeout: 4000 });
    await page.fill('[data-testid="bug-note-input"]', 'Automated E2E verification note');
    await page.locator('[data-testid="bug-submit-btn"]').click();
    await page.waitForSelector('[data-testid="bug-report-modal"]', { state: 'detached', timeout: 4000 });

    await page.goto(`${BASE_URL}/admin`, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="admin-pin-input"]', { timeout: 4000 });
    await page.fill('[data-testid="admin-pin-input"]', '2121');
    await page.locator('[data-testid="admin-pin-submit"]').click();
    assert.equal(await page.locator('[data-testid="admin-dashboard"]').count(), 0, 'Old PIN 2121 must not unlock admin');
    await page.fill('[data-testid="admin-pin-input"]', '2122');
    await page.locator('[data-testid="admin-pin-submit"]').click();
    await page.waitForSelector('[data-testid="admin-dashboard"]', { timeout: 4000 });
    await page.waitForSelector('[data-testid="admin-presence-badge"]', { timeout: 4000 });
    const adminText = await page.locator('[data-testid="admin-dashboard"]').innerText();
    assert.ok(adminText.includes('Visitors (1)') && adminText.includes('Bugs (1)'), `Unexpected Admin counts: ${adminText}`);

    // 2b. Verify Real-Time Live Admin Dashboard updates from a second tab without reload
    const tab2 = await context.newPage();
    await tab2.goto(BASE_URL, { waitUntil: 'networkidle' });
    await tab2.locator('[data-testid="open-bug-report-btn"]').click();
    await tab2.waitForSelector('[data-testid="bug-report-modal"]', { timeout: 4000 });
    await tab2.fill('[data-testid="bug-note-input"]', 'Live tab2 real-time bug ping');
    await tab2.locator('[data-testid="bug-submit-btn"]').click();
    await tab2.waitForSelector('[data-testid="bug-report-modal"]', { state: 'detached', timeout: 4000 });
    await page.waitForFunction(
      () => document.body.innerText.includes('Bugs (2)'),
      { timeout: 5000 }
    );
    await page.getByRole('button', { name: /Bugs \(2\)/ }).click();
    await page.waitForFunction(
      () => document.body.innerText.includes('Live tab2 real-time bug ping') && document.body.innerText.includes('NEW'),
      { timeout: 4000 }
    );
    await tab2.close();

    // 3. Verify 2-Column Mobile Home + Clear Labeled Header/Action Buttons + 1-Card Rules + WhatsApp Room Join
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-game-id]');
    await page.waitForSelector('[data-testid="navbar-presence-badge"]', { timeout: 4000 });
    await page.waitForSelector('[data-testid="install-app-btn"]', { timeout: 4000 });
    const renderedCards = await page.locator('[data-game-id]').count();
    assert.equal(renderedCards, 51, `Expected 51 rendered GameCards, got ${renderedCards}`);

    // Verify clear Malayalam labels exist on all header & home action buttons (no icon-only guesswork)
    const homeAndHeaderText = await page.evaluate(() => document.body.innerText);
    for (const label of ['🏆 റാങ്ക്', '🌙 ഡാർക്ക്', '🔊 സൗണ്ട്', '📲 ഇൻസ്റ്റാൾ', '🎲 ഏതെങ്കിലും ഗെയിം', '❤️ ഇഷ്ടപ്പെട്ടവ']) {
      assert.ok(homeAndHeaderText.includes(label), `Missing clear UI button label: ${label}`);
    }

    // Verify 2-column grid layout & no horizontal overflow at 390px mobile width
    const initialHomeOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(initialHomeOverflow <= 2, `Home page overflowed horizontally at 390px width: ${initialHomeOverflow}px`);

    // Verify no inline PublicRoomsBoard on home screen & >= 4 cards visible above fold in 2-column grid
    assert.equal(await page.locator('#public-rooms-board').count(), 0, 'PublicRoomsBoard should be in modal, not inline');
    const aboveFoldCount = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll('[data-game-id]'));
      return cards.filter((c) => c.getBoundingClientRect().top < window.innerHeight).length;
    });
    assert.ok(aboveFoldCount >= 4, `Expected >= 4 game cards visible above fold on 2-col mobile, got ${aboveFoldCount}`);

    // Verify 1-card compact rules modal (?)
    await page.locator('[data-open-rules="pambum-koniyum"]').click();
    await page.waitForSelector('[data-testid="compact-rules-modal"]', { timeout: 4000 });
    await page.getByRole('button', { name: 'Close rules' }).click();
    await page.waitForSelector('[data-testid="compact-rules-modal"]', { state: 'detached', timeout: 4000 });

    // Open Public Rooms modal from top header button
    await page.locator('[data-open-public-rooms="true"]').click();
    await page.waitForSelector('#public-rooms-board');
    await page.getByRole('button', { name: 'Close Public Rooms' }).click();

    // Verify WhatsApp Friends Room + Exact Share Format + Copy Toast + QR Modal + Direct /room/:code Link Auto-Seat Join
    await page.locator('[data-play-game="pambum-koniyum"]').click();
    await page.waitForSelector('[data-testid="two-button-launch-modal"]', { timeout: 4000 });
    await page.locator('[data-open-friends-room="true"]').click();
    await page.waitForURL(/\/room\/[A-Z0-9]+/, { timeout: 6000 });
    const friendsCode = page.url().match(/\/room\/([A-Z0-9]+)/i)?.[1]?.toUpperCase();
    assert.ok(friendsCode, 'Expected created friends room code in URL');

    const waBtn = page.locator('[data-testid="whatsapp-share-btn"]');
    await waBtn.waitFor({ state: 'visible', timeout: 4000 });
    const waText = await waBtn.getAttribute('data-whatsapp-text');
    assert.ok(
      waText &&
        waText.includes('— ഒരു കൈ നോക്കിയാലോ? ✨') &&
        waText.includes(`റൂം കോഡ്: ${friendsCode} | Matrix Games`) &&
        waText.includes(`https://matrix-games-one.vercel.app/room/${friendsCode}`),
      `Unexpected WhatsApp share format: ${waText}`
    );

    await page.locator('[data-testid="room-code-copy-pill"]').click();
    await page.waitForSelector('[data-testid="copy-code-toast"]', { timeout: 3000 });

    await page.locator('[data-testid="open-qr-btn"]').click();
    await page.waitForSelector('[data-testid="qr-invite-modal"]', { timeout: 4000 });
    await page.getByRole('button', { name: 'Close QR' }).click();
    await page.waitForSelector('[data-testid="qr-invite-modal"]', { state: 'detached', timeout: 3000 });

    // Simulate a first-time guest opening the shared /room/:code link directly (clears saved name/profile temporarily)
    const savedHostAuth = await page.evaluate(() => ({
      name: localStorage.getItem('matrix_player_name'),
      avatar: localStorage.getItem('matrix_player_avatar'),
      profile: localStorage.getItem('matrixgames_player_profile_v1'),
    }));
    const guestPage = await context.newPage();
    await guestPage.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
    await guestPage.evaluate(() => {
      localStorage.removeItem('matrix_player_name');
      localStorage.removeItem('matrixgames_player_profile_v1');
      localStorage.removeItem('matrixgames_active_room_v1');
    });
    await guestPage.goto(`${BASE_URL}/room/${friendsCode}`, { waitUntil: 'networkidle' });
    await guestPage.waitForSelector('[data-testid="room-inline-join"]', { timeout: 5000 });
    await guestPage.fill('#inline-join-name', 'നിഖിൽ');
    await guestPage.locator('[data-testid="inline-join-submit"]').click();
    await guestPage.waitForSelector('[data-testid="room-inline-join"]', { state: 'detached', timeout: 5000 });
    await guestPage.waitForSelector('text=✅ Ready', { timeout: 4000 });
    const guestRoom = await readCurrentRoomState(guestPage);
    assert.ok(
      Object.values(guestRoom?.players || {}).some((p) => p.name === 'നിഖിൽ' && p.connected),
      'Expected direct /room/:code guest join to create a real ready player slot'
    );
    await guestPage.close();

    // Restore host profile & leave lobby cleanly back to Home
    await page.evaluate((auth) => {
      if (auth.name) localStorage.setItem('matrix_player_name', auth.name);
      if (auth.avatar) localStorage.setItem('matrix_player_avatar', auth.avatar);
      if (auth.profile) localStorage.setItem('matrixgames_player_profile_v1', auth.profile);
      for (const k of Object.keys(localStorage)) {
        if (k.startsWith('matrixgames_room_')) localStorage.removeItem(k);
      }
      localStorage.removeItem('matrixgames_active_room_v1');
    }, savedHostAuth);
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-game-id]');

    const homeOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    assert.ok(homeOverflow <= 4, `HomePage horizontal overflow on mobile: ${homeOverflow}px`);

    const failedGames = [];

    for (let i = 0; i < liveGameIds.length; i++) {
      const gameId = liveGameIds[i];
      const errStartPage = pageErrors.length;
      const errStartConsole = consoleErrors.length;

      try {
        if (!page.url().startsWith(`${BASE_URL}/`) || page.url().includes('/room/')) {
          await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
          await page.waitForSelector(`[data-play-game="${gameId}"]`);
        }

        const playBtn = page.locator(`[data-play-game="${gameId}"]`);
        await playBtn.scrollIntoViewIfNeeded();
        await playBtn.click();

        const startAiBtn = page.locator('[data-start-ai-match="true"]');
        await startAiBtn.waitFor({ state: 'visible', timeout: 5000 });
        await startAiBtn.click();

        await page.waitForURL(/\/room\/[A-Z0-9]+/, { timeout: 6000 });
        await page.waitForTimeout(250);

        // Verify auto-scroll to top & live Role/Turn/Action status banner on game launch
        const scrollY = await page.evaluate(() => window.scrollY);
        assert.ok(scrollY <= 10, `Expected page scrolled to top on launch of ${gameId}, got scrollY=${scrollY}`);

        const banner = page.locator('[data-game-status-banner="true"]');
        await banner.waitFor({ state: 'visible', timeout: 4000 });
        const bannerText = (await banner.innerText()).trim();
        assert.ok(bannerText.length > 8, `Empty GameStatusBanner in ${gameId}`);

        const gameOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth
        );
        assert.ok(gameOverflow <= 4, `Horizontal overflow in ${gameId}: ${gameOverflow}px`);

        // Run real interactive gameplay check
        await interactWithActiveGame(page, gameId);

        // Verify all spawned bots strictly belong to the 50 Kerala Malabar pool and no legacy bot names appear
        const currentRoomCheck = await readCurrentRoomState(page);
        const roomBots = Object.values(currentRoomCheck?.players || {}).filter((p) => p.isBot);
        for (const bot of roomBots) {
          assert.ok(
            ALLOWED_MALABAR_BOTS.has(bot.name),
            `Unexpected non-Malabar bot name "${bot.name}" in ${gameId}`
          );
        }

        const bodyText = await page.evaluate(() => document.body.innerText.trim());
        const domBotRegex =
          gameId === 'name-place-animal-thing'
            ? /\b(Robo Kuttan|Botachu|Matrix AI|Chaya Bot|Chenda AI|Kallu Bot|Balan Bot|Bot 1)\b/
            : BANNED_OLD_BOT_REGEX;
        assert.ok(
          !domBotRegex.test(bodyText),
          `Found legacy bot name in DOM of ${gameId}`
        );
        assert.ok(bodyText.length > 40, `Empty/white-screen UI for ${gameId}`);
        assert.ok(
          !bodyText.includes('Oops! This round hit a snag') &&
            !bodyText.includes('അയ്യോ! ഈ കളിയിൽ ചെറിയൊരു തകരാർ'),
          `GameErrorBoundary triggered for ${gameId}`
        );

        // Verify leaving room returns cleanly to Home and stays on '/'
        const leaveBtn = page
          .locator('button[aria-label="പുറത്തിറങ്ങാം"], button[aria-label="Leave Room"]')
          .first();
        if (await leaveBtn.count()) {
          await leaveBtn.click();
          await page.waitForURL(`${BASE_URL}/`, { timeout: 5000 });
          await page.waitForTimeout(300);
          assert.ok(!page.url().includes('/room/'), `Auto-rejoined room after leaving ${gameId}`);
        } else {
          await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
        }

        await page.evaluate(() => {
          for (const k of Object.keys(localStorage)) {
            if (k.startsWith('matrixgames_room_')) {
              localStorage.removeItem(k);
            }
          }
        });

        const newPageErrs = pageErrors.slice(errStartPage);
        const newConsoleErrs = consoleErrors.slice(errStartConsole);
        if (newPageErrs.length > 0 || newConsoleErrs.length > 0) {
          throw new Error(
            `Errors in ${gameId}: pageErrors=${JSON.stringify(newPageErrs)} consoleErrors=${JSON.stringify(newConsoleErrs)}`
          );
        }

        console.log(`[${String(i + 1).padStart(2, '0')}/51] PASS ${gameId}`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.error(`[${String(i + 1).padStart(2, '0')}/51] FAIL ${gameId}: ${msg}`);
        failedGames.push({ gameId, msg });
        await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' }).catch(() => {});
      }
    }

    if (failedGames.length > 0) {
      throw new Error(
        `${failedGames.length} game(s) failed interactive E2E test:\n${failedGames
          .map((f) => `- ${f.gameId}: ${f.msg}`)
          .join('\n')}`
      );
    }

    console.log('\nALL 51 GAMES PASSED INTERACTIVE CHROME E2E TEST (0 ERRORS)!');
  } catch (err) {
    console.error('Interactive E2E test failed:', err);
    if (serverLogs) {
      console.error('--- Vite server logs ---\n' + serverLogs.slice(-1500));
    }
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close().catch(() => {});
    serverProc.kill();
  }
}

run();
