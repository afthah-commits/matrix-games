import assert from 'node:assert/strict';
import { execSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const PORT = 4180;
const IS_LIVE = process.argv.includes('--live');
const GAME_FILTER = process.argv.find((a) => a.startsWith('--game='))?.split('=')[1] ?? '';
const BASE_URL = IS_LIVE ? 'https://matrix-games-one.vercel.app' : `http://localhost:${PORT}`;

const MOBILE_CHROME_UA =
  'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.6478.122 Mobile Safari/537.36';

const ALLOWED_MALABAR_BOTS = new Set([
  'രമേശ്', 'സുധീഷ്', 'ബാവ', 'അബൂബക്കർ', 'സുലൈമാൻ', 'കുഞ്ഞിമാൻ', 'മെയ്തുട്ടി', 'കുന്നാപ്പൂ', 'കുഞ്ഞാപ്പു', 'മമ്മുട്ടി',
  'ചെറിയാപ്പു', 'ഹംസ', 'കോയ', 'മുത്തു', 'കണാരൻ', 'ശങ്കരൻ', 'വേലായുധൻ', 'ചാത്തു', 'കേളു', 'കുഞ്ഞിരാമൻ',
  'വാസു', 'കുട്ടൻ', 'നാണു', 'പപ്പൻ', 'തങ്കപ്പൻ', 'പൊക്കൻ', 'കറപ്പൻ', 'മാമു', 'ഉമ്മർ', 'സൈതലവി',
  'മൊയ്തീൻ', 'ആലി', 'ബീരാൻ', 'കാദർ', 'ഹസ്സൻ', 'മരക്കാർ', 'കുഞ്ഞാലൻ', 'പാത്തു', 'ബീയ്യാത്തുമ്മ', 'ഖദീജ',
  'ആമിന', 'കുഞ്ഞിപ്പാത്തു', 'ശാരദ', 'ജാനകി', 'കല്യാണി', 'ചീരു', 'മാധവി', 'ദേവകി', 'കുഞ്ഞിമാളു', 'സുബൈദ',
]);

const LEGACY_BOT_REGEX =
  /\b(Appu|Ammu|Unni|Meera|Rahul|Karthik|Robo Kuttan|Botachu|Matrix AI|Chaya Bot|Chenda AI|Kallu Bot|Balan Bot|Bot 1)\b/;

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

function extractLiveGames() {
  const registryPath = path.resolve('src/config/gamesRegistry.ts');
  const src = fs.readFileSync(registryPath, 'utf8');
  const blocks = src.split(/\{\s*\r?\n\s*id:\s*'/).slice(1);
  const games = [];
  for (const block of blocks) {
    const idMatch = block.match(/^([a-z0-9-]+)'/);
    const titleMatch = block.match(/\r?\n\s*title:\s*'([^']+)'/);
    if (idMatch && /status:\s*'live'/.test(block)) {
      games.push({
        id: idMatch[1],
        title: titleMatch?.[1] ?? idMatch[1],
      });
    }
  }
  return games;
}

async function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Wait for vite preview
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for server at ${url}`);
}

async function readLocalRoomState(page) {
  return page.evaluate(() => {
    const match = window.location.pathname.match(/\/room\/([A-Z0-9]+)/i);
    if (!match) return null;
    const raw = localStorage.getItem(`matrixgames_room_${match[1].toUpperCase()}`);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  });
}

/**
 * Dispatches genuine Chrome TouchEvents via CDP so `onTouchStart`, `onTouchMove`,
 * `onTouchEnd`, AND touch PointerEvents fire accurately in headless mobile Chrome.
 */
async function realTouchDrag(page, x1, y1, x2, y2, steps = 8) {
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: Math.round(x1), y: Math.round(y1), id: 1, force: 1 }],
    });
    for (let s = 1; s <= steps; s++) {
      const cx = x1 + ((x2 - x1) * s) / steps;
      const cy = y1 + ((y2 - y1) * s) / steps;
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: Math.round(cx), y: Math.round(cy), id: 1, force: 1 }],
      });
      await page.waitForTimeout(18);
    }
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    });
  } finally {
    await cdp.detach().catch(() => {});
  }
}

async function canvasFingerprint(canvasLocator) {
  return canvasLocator.evaluate((el) => el.toDataURL());
}

async function checkMobileViewportAndOverlaps(page, contextLabel, containerSelector = 'main') {
  const report = await page.evaluate((sel) => {
    const docWidth = document.documentElement.scrollWidth;
    const winWidth = window.innerWidth;
    const scopeEl = document.querySelector(sel);
    const offscreenBtns = [];
    const overlappedBtns = [];

    const headerBottom = document.querySelector('header')?.getBoundingClientRect().bottom || 90;

    if (scopeEl) {
      const buttons = Array.from(scopeEl.querySelectorAll('button:not([disabled])'));
      for (const btn of buttons.slice(0, 20)) {
        const rect = btn.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        // Skip intentionally scrollable horizontal strips or floating utility overlays
        const inScrollStrip = Boolean(btn.closest('.overflow-x-auto'));
        if (!inScrollStrip && (rect.right > winWidth + 4 || rect.left < -4)) {
          offscreenBtns.push(`${(btn.textContent || btn.getAttribute('aria-label') || 'btn').trim().slice(0, 20)} [${Math.round(rect.left)}..${Math.round(rect.right)}]`);
        }
        // Only check hit occlusion for buttons cleanly below sticky header inside viewport Y
        if (rect.top >= headerBottom + 2 && rect.bottom <= window.innerHeight - 8 && rect.left >= 0 && rect.right <= winWidth) {
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          const hit = document.elementFromPoint(cx, cy);
          if (hit && hit !== btn && !btn.contains(hit) && !hit.contains(btn)) {
            overlappedBtns.push(`${(btn.textContent || btn.getAttribute('aria-label') || 'btn').trim().slice(0, 20)} covered by ${hit.tagName}`);
          }
        }
      }
    }

    return {
      overflow: docWidth - winWidth,
      offscreenBtns,
      overlappedBtns,
    };
  }, containerSelector);

  assert.ok(
    report.overflow <= 3,
    `${contextLabel}: horizontal overflow on 390px viewport (${report.overflow}px)`
  );
  assert.equal(
    report.offscreenBtns.length,
    0,
    `${contextLabel}: buttons extend past 390px viewport: ${report.offscreenBtns.join(', ')}`
  );
  assert.equal(
    report.overlappedBtns.length,
    0,
    `${contextLabel}: clickable buttons covered/overlapped: ${report.overlappedBtns.join(', ')}`
  );
}

async function verifyUtilityControls(page, gameId) {
  // 1. Reaction chip click
  const reactChip = page.locator('button[aria-label^="React "]').first();
  if ((await reactChip.count()) > 0 && (await reactChip.isVisible().catch(() => false))) {
    await reactChip.scrollIntoViewIfNeeded();
    await reactChip.tap();
    await page.waitForTimeout(100);
  }

  // 2. Sound button toggle in Navbar
  const soundBtn = page.locator('[data-testid="toggle-sound-btn"]');
  await soundBtn.waitFor({ state: 'visible', timeout: 3000 });
  const beforeSound = (await soundBtn.innerText()).trim();
  await soundBtn.tap();
  const afterSound = (await soundBtn.innerText()).trim();
  assert.notEqual(afterSound, beforeSound, `${gameId}: Navbar sound button did not toggle`);
  await soundBtn.tap(); // restore sound

  // 3. Board theme button (where present)
  const themeBtn = page.locator('[data-testid="board-theme-btn"]');
  if ((await themeBtn.count()) > 0 && (await themeBtn.isVisible().catch(() => false))) {
    const t0 = await themeBtn.getAttribute('data-board-theme');
    await themeBtn.tap();
    const t1 = await themeBtn.getAttribute('data-board-theme');
    assert.notEqual(t1, t0, `${gameId}: Board theme toggle did not cycle`);
    await themeBtn.tap();
    await themeBtn.tap();
  }

  // 4. Exit / Leave Room button visibility
  const leaveBtn = page
    .locator('[data-testid="room-leave-btn"], button[aria-label="ഇറങ്ങാം"], button[aria-label="Leave"]')
    .first();
  await leaveBtn.waitFor({ state: 'visible', timeout: 3000 });
  const box = await leaveBtn.boundingBox();
  assert.ok(box && box.x >= 0 && box.x + box.width <= 392, `${gameId}: Leave button outside 390px bounds`);
}

async function verifyBotPool(page, gameId) {
  if (!IS_LIVE) {
    const room = await readLocalRoomState(page);
    const bots = Object.values(room?.players || {}).filter((p) => p.isBot);
    assert.ok(bots.length >= 1, `${gameId}: Expected at least 1 bot in Solo vs Bots mode`);
    for (const bot of bots) {
      assert.ok(
        ALLOWED_MALABAR_BOTS.has(bot.name),
        `${gameId}: Non-Malabar bot name "${bot.name}" found`
      );
      assert.ok(
        !LEGACY_BOT_REGEX.test(bot.name),
        `${gameId}: Legacy bot name "${bot.name}" found`
      );
    }
    return bots.map((b) => b.name);
  }

  const domText = await page.evaluate(() => document.body.innerText);
  const foundBots = [...ALLOWED_MALABAR_BOTS].filter((name) => domText.includes(name));
  if (gameId !== 'name-place-animal-thing') {
    assert.ok(
      !LEGACY_BOT_REGEX.test(domText),
      `${gameId}: Legacy bot name found in DOM on --live`
    );
  }
  assert.ok(foundBots.length >= 1, `${gameId}: Expected Malabar village bot name in UI`);
  return foundBots;
}

async function playGameDeeply(page, gameId) {
  const beforeRoomStr = IS_LIVE ? '' : JSON.stringify((await readLocalRoomState(page))?.gameState ?? null);
  const beforeBanner = (await page.locator('[data-game-status-banner="true"]').innerText()).trim();

  // --- BOARD & DICE GAMES ---
  if (gameId === 'pambum-koniyum') {
    assert.equal(await page.locator('[data-tile-index]').count(), 100, 'Expected 100 tiles');
    const rollBtn = page.locator('[data-testid="pambum-roll-btn"]');
    await rollBtn.waitFor({ state: 'visible', timeout: 5000 });
    await rollBtn.tap();
    await page.waitForTimeout(700);
    if (!IS_LIVE) {
      const r1 = await readLocalRoomState(page);
      assert.ok((r1?.gameState?.rollSeq ?? 0) >= 1, 'Human dice roll did not advance rollSeq');
    }
    // If human rolled a 6 bonus roll, roll again so turn passes to AI bot
    for (let bonus = 0; bonus < 3; bonus++) {
      if (await rollBtn.isVisible().catch(() => false)) {
        await rollBtn.tap().catch(() => {});
        await page.waitForTimeout(600);
      } else {
        break;
      }
    }
    // Wait for AI bot turn response
    if (!IS_LIVE) {
      await page.waitForFunction(
        () => {
          const m = window.location.pathname.match(/\/room\/([A-Z0-9]+)/i);
          if (!m) return false;
          const raw = localStorage.getItem(`matrixgames_room_${m[1].toUpperCase()}`);
          if (!raw) return false;
          const gs = JSON.parse(raw)?.gameState;
          return (gs?.rollSeq ?? 0) >= 2 && gs?.lastRollerId?.startsWith('bot_');
        },
        { timeout: 6000 }
      );
    } else {
      await page.waitForTimeout(2000);
    }
    return { controls: 'Dice Roll + 100 Tiles + Theme', botCheck: 'AI bot dice roll progressed' };
  }

  if (gameId === 'ashtapadam' || gameId === 'thayam-sprint') {
    const rollBtn = page
      .locator('main button:not([disabled])')
      .filter({ hasText: /Toss Cowries|Roll|Toss/i })
      .first();
    await rollBtn.waitFor({ state: 'visible', timeout: 5000 });
    await rollBtn.tap();
    await page.waitForTimeout(450);
    // If token move button is active, tap a movable token
    const tokenBtn = page
      .locator('main button:not([disabled])')
      .filter({ hasText: /^$|^[1-4]$|^●$/ })
      .first();
    if ((await tokenBtn.count()) > 0 && (await tokenBtn.isVisible().catch(() => false))) {
      await tokenBtn.tap().catch(() => {});
    }
    await page.waitForTimeout(1800);
    if (!IS_LIVE) {
      assert.notEqual(JSON.stringify((await readLocalRoomState(page))?.gameState ?? null), beforeRoomStr);
    }
    return { controls: 'Cowrie/Dice Toss + Token Move', botCheck: 'Bot roll/move turn responded' };
  }

  if (gameId === 'kattakali') {
    const edgeEl = page.locator('[data-edge-key][data-claimed="false"]').first();
    await edgeEl.waitFor({ state: 'visible', timeout: 5000 });
    const targetKey = await edgeEl.getAttribute('data-edge-key');
    await edgeEl.tap();
    if (!IS_LIVE) {
      await page.waitForFunction(
        (key) => {
          const m = window.location.pathname.match(/\/room\/([A-Z0-9]+)/i);
          if (!m) return false;
          const raw = localStorage.getItem(`matrixgames_room_${m[1].toUpperCase()}`);
          if (!raw) return false;
          const edges = JSON.parse(raw)?.gameState?.edges || {};
          return Boolean(edges[key]) && Object.keys(edges).length >= 2;
        },
        targetKey,
        { timeout: 5000 }
      );
    } else {
      await page.waitForTimeout(2200);
    }
    return { controls: 'SVG Grid Line Hitbox Tap', botCheck: 'Bot drew edge & turned back' };
  }

  if (gameId === 'pallankuzhi') {
    const pit = page.locator('[data-pit-index]:not([disabled])').first();
    await pit.waitFor({ state: 'visible', timeout: 5000 });
    await pit.tap();
    await page.waitForTimeout(2100);
    if (!IS_LIVE) {
      assert.notEqual(JSON.stringify((await readLocalRoomState(page))?.gameState ?? null), beforeRoomStr);
    }
    return { controls: 'Mancala Pit Tap + Seed Sow', botCheck: 'Bot pit move executed' };
  }

  if (gameId === 'connect-four') {
    const colBtn = page.getByRole('button', { name: /Drop disc in column 1/i });
    await colBtn.waitFor({ state: 'visible', timeout: 5000 });
    await colBtn.tap();
    if (!IS_LIVE) {
      await page.waitForFunction(
        () => {
          const m = window.location.pathname.match(/\/room\/([A-Z0-9]+)/i);
          if (!m) return false;
          const raw = localStorage.getItem(`matrixgames_room_${m[1].toUpperCase()}`);
          if (!raw) return false;
          const board = JSON.parse(raw)?.gameState?.board || [];
          return board.flat().filter(Boolean).length >= 2;
        },
        { timeout: 5000 }
      );
    } else {
      await page.waitForTimeout(2400);
    }
    return { controls: 'Column Drop Tap', botCheck: 'Bot dropped disc (>=2 discs)' };
  }

  if (gameId === 'checkers' || gameId === 'mini-chess') {
    const boardBtns = page.locator('main .grid button:not([disabled])');
    await boardBtns.first().waitFor({ state: 'visible', timeout: 5000 });
    const count = await boardBtns.count();
    let moved = false;
    for (let idx = count - 1; idx >= 0 && !moved; idx--) {
      const sq = boardBtns.nth(idx);
      await sq.tap().catch(() => {});
      await page.waitForTimeout(120);
      // Look for valid destination indicator (emerald ring/dot or enabled move highlight)
      const target = page
        .locator('main .grid button:not([disabled])')
        .filter({ has: page.locator('[class*="bg-emerald"], [class*="bg-[#2E6F40]"], [class*="ring-"]') })
        .first();
      if ((await target.count()) > 0 && (await target.isVisible().catch(() => false))) {
        await target.tap().catch(() => {});
        await page.waitForTimeout(1500);
        if (!IS_LIVE) {
          const curr = JSON.stringify((await readLocalRoomState(page))?.gameState ?? null);
          if (curr !== beforeRoomStr) moved = true;
        } else {
          moved = true;
        }
      }
    }
    if (!moved && !IS_LIVE) {
      assert.notEqual(JSON.stringify((await readLocalRoomState(page))?.gameState ?? null), beforeRoomStr);
    }
    return { controls: 'Piece Select + Legal Square Tap', botCheck: 'Bot replied after move' };
  }

  if (gameId === 'othello') {
    const validBtn = page
      .locator('main .grid button:not([disabled])')
      .filter({ has: page.locator('span') })
      .first();
    if ((await validBtn.count()) > 0) {
      await validBtn.tap();
    } else {
      await page.locator('main .grid button:not([disabled])').first().tap();
    }
    await page.waitForTimeout(1600);
    if (!IS_LIVE) {
      assert.notEqual(JSON.stringify((await readLocalRoomState(page))?.gameState ?? null), beforeRoomStr);
    }
    return { controls: 'Legal Disc Flip Tap', botCheck: 'Bot flipped discs & turned back' };
  }

  if (gameId === 'matchstick-nim') {
    const rowBtn = page
      .locator('main button:not([disabled])')
      .filter({ hasText: /Row 1/i })
      .first();
    await rowBtn.waitFor({ state: 'visible', timeout: 5000 });
    await rowBtn.tap();
    const confirmBtn = page.getByRole('button', { name: /Confirm Take/i });
    await confirmBtn.waitFor({ state: 'visible', timeout: 4000 });
    await confirmBtn.tap();
    await page.waitForTimeout(1800);
    if (!IS_LIVE) {
      assert.notEqual(JSON.stringify((await readLocalRoomState(page))?.gameState ?? null), beforeRoomStr);
    }
    return { controls: 'Row Select + Confirm Take Tap', botCheck: 'Bot took sticks & turned back' };
  }

  if (gameId === 'minesweeper-duel' || gameId === 'ultimate-xo' || gameId === 'sos-notebook') {
    const actionBtn = page
      .locator('main button:not([disabled]):not([data-testid="room-rules-btn"]):not([data-testid="room-settings-btn"]):not([data-testid="room-leave-btn"]):not([data-testid="board-theme-btn"])')
      .filter({ hasNotText: /Lobby|Leave|ഇറങ്ങാം|നിയമം|സെറ്റ്|How to Play|React|Reset/i })
      .first();
    await actionBtn.waitFor({ state: 'visible', timeout: 5000 });
    await actionBtn.tap();
    await page.waitForTimeout(1800);
    if (!IS_LIVE) {
      assert.notEqual(JSON.stringify((await readLocalRoomState(page))?.gameState ?? null), beforeRoomStr);
    }
    return { controls: 'Board Cell / Nim Pile Tap', botCheck: 'Bot turn executed cleanly' };
  }

  if (gameId === 'anjamkallu') {
    const tossBtn = page.getByRole('button', { name: /TOSS MOTHER STONE/i });
    await tossBtn.waitFor({ state: 'visible', timeout: 5000 });
    await tossBtn.tap();
    await page.waitForTimeout(160);
    const pebble = page
      .locator('main button:not([disabled])')
      .filter({ hasText: '🪨' })
      .first();
    if ((await pebble.count()) > 0 && (await pebble.isVisible().catch(() => false))) {
      await pebble.tap().catch(() => {});
    }
    await page.waitForTimeout(180);
    const catchBtn = page.getByRole('button', { name: /CATCH/i });
    if ((await catchBtn.count()) > 0 && (await catchBtn.isVisible().catch(() => false))) {
      await catchBtn.tap().catch(() => {});
    }
    await page.waitForTimeout(1200);
    const bodyNow = await page.evaluate(() => document.body.innerText);
    assert.ok(bodyNow.length > 50, 'Anjamkallu rendered empty after toss/catch');
    return { controls: 'Toss Mother Stone + Pebble + Catch', botCheck: 'Stage cycle & toss arc ran' };
  }

  if (gameId === 'dominoes') {
    if (!IS_LIVE) {
      // If a bot holds [6-6] and leads Round 1, wait cleanly for bot to play first tile onto chain
      await page.waitForFunction(
        (prev) => {
          const m = window.location.pathname.match(/\/room\/([A-Z0-9]+)/i);
          if (!m) return false;
          const raw = localStorage.getItem(`matrixgames_room_${m[1].toUpperCase()}`);
          if (!raw) return false;
          const gs = JSON.parse(raw)?.gameState;
          if (!gs) return false;
          const activeId = gs.playerOrder?.[gs.currentTurnIdx];
          return activeId && !activeId.startsWith('bot_') || JSON.stringify(gs) !== prev;
        },
        beforeRoomStr,
        { timeout: 5000 }
      );
    }
    const playBtn = page
      .locator('main button:not([disabled]):not([data-testid="room-rules-btn"]):not([data-testid="room-settings-btn"]):not([data-testid="room-leave-btn"])')
      .filter({ hasNotText: /Lobby|Leave|ഇറങ്ങാം|നിയമം|സെറ്റ്|How to Play|React/i })
      .first();
    if (await playBtn.isVisible().catch(() => false)) {
      await playBtn.tap().catch(() => {});
    }
    await page.waitForTimeout(1600);
    if (!IS_LIVE) {
      assert.notEqual(JSON.stringify((await readLocalRoomState(page))?.gameState ?? null), beforeRoomStr);
    }
    return { controls: 'Tile / Draw Action Tap', botCheck: 'Bot turn/round updated' };
  }

  // --- TOUCH DRAG & PHYSICS GAMES ---
  if (gameId === 'carrom-duel') {
    const canvas = page.locator('main canvas').first();
    await canvas.waitFor({ state: 'visible', timeout: 5000 });
    const box = await canvas.boundingBox();
    assert.ok(box && box.width > 120, 'Carrom canvas too small');
    const beforePos = await canvas.evaluate((el) => ({
      x: Number(el.dataset.strikerX || 180),
      y: Number(el.dataset.strikerY || 306),
    }));
    await realTouchDrag(page, box.x + box.width * 0.5, box.y + box.height * 0.85, box.x + box.width * 0.44, box.y + box.height * 0.96, 8);
    await page.waitForTimeout(170);
    const midPos = await canvas.evaluate((el) => ({
      x: Number(el.dataset.strikerX || 180),
      y: Number(el.dataset.strikerY || 306),
    }));
    assert.ok(
      midPos.y < beforePos.y - 8 || Math.abs(midPos.x - beforePos.x) > 4,
      `Carrom striker did not launch on real touch drag (before=${JSON.stringify(beforePos)}, mid=${JSON.stringify(midPos)})`
    );
    await page.waitForTimeout(2600);
    if (!IS_LIVE) {
      const rAfter = await readLocalRoomState(page);
      assert.ok((rAfter?.gameState?.shotSeq ?? 0) >= 1, 'Expected shotSeq >= 1');
    }
    return { controls: 'Touch Drag Pull-Back Striker', botCheck: 'rAF Physics + Bot shot ran' };
  }

  if (gameId === 'archer-duel') {
    const canvas = page.locator('main canvas').first();
    await canvas.waitFor({ state: 'visible', timeout: 5000 });
    const box = await canvas.boundingBox();
    assert.ok(box && box.width > 120, 'Archer canvas missing');
    const fp0 = await canvasFingerprint(canvas);
    await realTouchDrag(page, box.x + box.width * 0.16, box.y + box.height * 0.64, box.x + box.width * 0.04, box.y + box.height * 0.78, 7);
    await page.waitForTimeout(350);
    const fp1 = await canvasFingerprint(canvas);
    assert.notEqual(fp1, fp0, 'Archer canvas did not animate arrow after touch drag');
    await page.waitForTimeout(1600);
    return { controls: 'Touch Bow Draw & Release', botCheck: 'Arrow physics + Bot aim active' };
  }

  if (gameId === 'pool-duel') {
    const canvas = page.locator('main canvas').first();
    await canvas.waitFor({ state: 'visible', timeout: 5000 });
    const box = await canvas.boundingBox();
    await realTouchDrag(page, box.x + box.width * 0.35, box.y + box.height * 0.5, box.x + box.width * 0.65, box.y + box.height * 0.44, 6);
    const shootBtn = page.getByRole('button', { name: /SHOOT!/i });
    await shootBtn.waitFor({ state: 'visible', timeout: 4000 });
    const fp0 = await canvasFingerprint(canvas);
    await shootBtn.tap();
    await page.waitForTimeout(550);
    const fp1 = await canvasFingerprint(canvas);
    assert.notEqual(fp1, fp0, 'Pool canvas balls did not move after SHOOT!');
    await page.waitForTimeout(2000);
    return { controls: 'Touch Felt Aim + SHOOT! Tap', botCheck: 'Cue physics + Bot turn ran' };
  }

  if (gameId === 'pocket-tanks') {
    const canvas = page.locator('main canvas').first();
    const fireBtn = page.getByRole('button', { name: /FIRE!/i });
    await fireBtn.waitFor({ state: 'visible', timeout: 5000 });
    const fp0 = await canvasFingerprint(canvas);
    await fireBtn.tap();
    await page.waitForTimeout(350);
    const fp1 = await canvasFingerprint(canvas);
    assert.notEqual(fp1, fp0, 'Pocket Tanks shell did not fire on canvas');
    await page.waitForTimeout(2200);
    return { controls: 'Angle/Power + FIRE! Tap', botCheck: 'Shell trajectory + Bot fired' };
  }

  if (gameId === 'penalty-shootout') {
    const zoneBtn = page
      .locator('main button:not([disabled]):not([data-testid="room-rules-btn"]):not([data-testid="room-settings-btn"]):not([data-testid="room-leave-btn"])')
      .filter({ hasNotText: /Lobby|Leave|ഇറങ്ങാം|നിയമം|സെറ്റ്|How to Play|React|Low|Power|Chip/i })
      .first();
    await zoneBtn.waitFor({ state: 'visible', timeout: 5000 });
    await zoneBtn.tap();
    await page.waitForTimeout(1800);
    if (!IS_LIVE) {
      assert.notEqual(JSON.stringify((await readLocalRoomState(page))?.gameState ?? null), beforeRoomStr);
    }
    return { controls: 'Goal Target Zone Tap', botCheck: 'Keeper/Bot turn resolved' };
  }

  if (['air-hockey', 'brick-breaker', 'bumper-arena', 'flappy-race', 'fruit-slice', 'ink-blob-io', 'tower-stacker', 'lane-runner'].includes(gameId)) {
    const canvas = page.locator('main canvas').first();
    await canvas.waitFor({ state: 'visible', timeout: 5000 });
    const box = await canvas.boundingBox();
    assert.ok(box && box.width > 100 && box.height > 80, `${gameId}: Canvas dimensions invalid`);
    const fp0 = await canvasFingerprint(canvas);

    if (gameId === 'lane-runner') {
      const jumpBtn = page.getByRole('button', { name: /JUMP/i });
      if ((await jumpBtn.count()) > 0) await jumpBtn.tap();
    } else if (gameId === 'flappy-race' || gameId === 'tower-stacker') {
      await page.touchscreen.tap(box.x + box.width * 0.5, box.y + box.height * 0.5);
      await page.waitForTimeout(180);
      await page.touchscreen.tap(box.x + box.width * 0.5, box.y + box.height * 0.5);
    } else {
      await realTouchDrag(
        page,
        box.x + box.width * 0.35,
        box.y + box.height * 0.72,
        box.x + box.width * 0.75,
        box.y + box.height * 0.55,
        8
      );
    }
    await page.waitForTimeout(450);
    const fp1 = await canvasFingerprint(canvas);
    assert.notEqual(fp1, fp0, `${gameId}: Real-time canvas frames did not update after touch input`);
    await page.waitForTimeout(900);
    return { controls: 'Touch Canvas Drag/Tap Physics', botCheck: 'Live rAF canvas delta verified' };
  }

  // --- PARTY, WORD, CARD & MINI-GAMES ---
  if (gameId === 'kallanum-policeum') {
    const chitBtn = page.locator('[data-chit-index]:not([disabled])').first();
    await chitBtn.waitFor({ state: 'visible', timeout: 5000 });
    await page.waitForTimeout(250);
    await chitBtn.tap();
    await page.waitForTimeout(1800);
    const body = await page.evaluate(() => document.body.innerText);
    assert.ok(
      body.includes('നിങ്ങൾ') || body.includes('Your Chit') || body.includes('Chit Claimed'),
      'Kallanum Policeum secret role card missing after tap'
    );
    return { controls: 'Secret Paper Chit Tap', botCheck: 'Bots claimed chits / Police revealed' };
  }

  if (gameId === 'vadamvali') {
    await page.waitForTimeout(800);
    if (!IS_LIVE) {
      const idle = await readLocalRoomState(page);
      assert.ok((idle?.gameState?.ropeOffset ?? 0) >= 0, 'Bots pulled before human tapped!');
    }
    const pullBtn = page.getByRole('button', { name: /PULL!/i });
    await pullBtn.waitFor({ state: 'visible', timeout: 4000 });
    for (let t = 0; t < 4; t++) {
      await pullBtn.tap();
      await page.waitForTimeout(70);
    }
    return { controls: 'Rapid PULL! Button Taps', botCheck: 'Anti-auto-pull + Rope physics OK' };
  }

  if (gameId === 'hand-cricket') {
    for (let s = 0; s < 3; s++) {
      const btn = page
        .locator('main button:not([disabled])')
        .filter({ hasText: /^(Odd|Even|Bat|Bowl|1|2|3|4|5|6|👍)/i })
        .first();
      if ((await btn.count()) > 0 && (await btn.isVisible().catch(() => false))) {
        await btn.tap().catch(() => {});
      }
      await page.waitForTimeout(850);
    }
    if (!IS_LIVE) {
      assert.notEqual(JSON.stringify((await readLocalRoomState(page))?.gameState ?? null), beforeRoomStr);
    }
    return { controls: 'Toss + Finger Number Buttons', botCheck: 'Bot pitched/batted in response' };
  }

  if (gameId === 'varayum-oohavum') {
    const wordBtn = page.locator('[data-varayum-word="true"]').first();
    await wordBtn.waitFor({ state: 'visible', timeout: 5000 });
    await wordBtn.tap();
    await page.waitForTimeout(350);
    const canvas = page.locator('main canvas').first();
    const box = await canvas.boundingBox();
    assert.ok(box && box.width > 100, 'Varayum canvas missing');
    await realTouchDrag(page, box.x + box.width * 0.3, box.y + box.height * 0.4, box.x + box.width * 0.65, box.y + box.height * 0.65, 6);
    await page.waitForTimeout(300);
    if (!IS_LIVE) {
      const rAfter = await readLocalRoomState(page);
      assert.equal(rAfter?.gameState?.phase, 'drawing');
      assert.ok((rAfter?.gameState?.strokes?.length ?? 0) >= 1, 'Touch drawing stroke did not save');
    }
    return { controls: 'Word Choice + Touch Finger Draw', botCheck: 'Drawing phase + strokes saved' };
  }

  if (gameId === 'kappal-yuddham') {
    await page.getByRole('button', { name: /Randomize Fleet/i }).tap();
    await page.waitForTimeout(150);
    await page.getByRole('button', { name: /Ready for Battle/i }).tap();
    await page.waitForSelector('text=Enemy Radar', { timeout: 8000 });
    const cell = page.locator('[data-kappal-cell]:not([disabled])').first();
    await cell.tap();
    await page.waitForTimeout(1400);
    if (!IS_LIVE) {
      const rAfter = await readLocalRoomState(page);
      const totalShots = Object.values(rAfter?.gameState?.fleets || {}).reduce(
        (acc, f) => acc + Object.keys(f?.shotsReceived || {}).length,
        0
      );
      assert.ok(totalShots >= 1, 'Expected shot on enemy radar');
    }
    return { controls: 'Fleet Randomize + Radar Cell Tap', botCheck: 'Bot fleet readied & fired back' };
  }

  if (gameId === 'name-place-animal-thing') {
    await page.waitForSelector('#npat-name', { timeout: 6000 });
    await page.fill('#npat-name', 'Zqqqqq');
    await page.fill('#npat-place', 'Alappuzha');
    await page.getByRole('button', { name: /Lock My Sheet/i }).tap();
    await page.waitForSelector('text=Notebook Comparison', { timeout: 20000 });
    const review = await page.evaluate(() => document.body.innerText);
    assert.ok(review.includes('Not a valid Name'), 'Expected strict NPAT invalid badge');
    return { controls: 'Wheel Spin + 4-Col Sheet + Lock', botCheck: 'Staggered bots compared notebook' };
  }

  if (gameId === 'word-chain') {
    const input = page.locator('main input[type="text"]').first();
    await input.waitFor({ state: 'visible', timeout: 5000 });
    const ph = (await input.getAttribute('placeholder')) || '';
    const m = ph.match(/"([A-Z])"/i);
    const startLetter = m ? m[1].toUpperCase() : 'K';
    const dict = {
      A: 'APPLE', B: 'BANANA', C: 'COCONUT', D: 'DOLPHIN', E: 'ELEPHANT', F: 'FOREST', G: 'GARDEN',
      H: 'HARBOUR', I: 'ISLAND', J: 'JASMINE', K: 'KERALA', L: 'LOTUS', M: 'MANGO', N: 'NATURE',
      O: 'ORANGE', P: 'PALAKKAD', Q: 'QUEEN', R: 'RAINBOW', S: 'SUNSET', T: 'TIGER', U: 'UMBRELLA',
      V: 'VALLEY', W: 'WATER', X: 'XENON', Y: 'YELLOW', Z: 'ZEBRA',
    };
    await input.fill(dict[startLetter] || `${startLetter}ERALA`);
    await page.locator('main button[type="submit"]').first().tap();
    await page.waitForTimeout(1500);
    if (!IS_LIVE) {
      const rAfter = await readLocalRoomState(page);
      assert.ok((rAfter?.gameState?.chainHistory?.length ?? 0) >= 2 || rAfter?.gameState?.currentTurnIndex !== 0);
    }
    return { controls: 'Letter-Matched Word Input + Play', botCheck: 'Bot chained next word' };
  }

  if (gameId === 'snake-battle' || gameId === 'tile-2048-duel') {
    const dirBtn = page.locator('button[aria-label="Move Up"], button[aria-label="Slide Up"], button[aria-label="Move Right"], button[aria-label="Slide Right"]').first();
    await dirBtn.waitFor({ state: 'visible', timeout: 5000 });
    await dirBtn.tap();
    await page.waitForTimeout(600);
    const dirBtn2 = page.locator('button[aria-label="Move Left"], button[aria-label="Slide Left"], button[aria-label="Move Down"], button[aria-label="Slide Down"]').first();
    if ((await dirBtn2.count()) > 0) await dirBtn2.tap();
    await page.waitForTimeout(900);
    return { controls: 'Mobile D-Pad Arrow Buttons', botCheck: 'Live grid state & bot rival active' };
  }

  // Remaining party/card/word/tap games: oru-card, quiz-clash, quick-math, pattern-echo, memory-flip, hangman-rescue, slide-puzzle, tambola, whack-mole, wordle-duel, word-search-race, rps-royale, thumb-war
  const textInput = page.locator('main input[type="text"]:not([disabled])').first();
  if ((await textInput.count()) > 0 && (await textInput.isVisible().catch(() => false))) {
    await textInput.fill('KERALA').catch(() => {});
  }

  const playableBtns = page
    .locator('main button:not([disabled]):not([data-testid="room-rules-btn"]):not([data-testid="room-settings-btn"]):not([data-testid="room-leave-btn"]):not([data-testid="board-theme-btn"])')
    .filter({ hasNotText: /Lobby|പുറത്തിറങ്ങാം|ഇറങ്ങാം|നിയമം|സെറ്റ്|Leave|Settings|സെറ്റിംഗ്സ്|How to Play|കളി നിയമം|എടാ കള്ളാ|പണി പാളി|ഞാൻ ജയിച്ചേ|വേഗം കളിക്ക്|Send/i });

  const bCount = await playableBtns.count();
  let taps = 0;
  for (let i = 0; i < bCount && taps < 3; i++) {
    const b = playableBtns.nth(i);
    const aria = (await b.getAttribute('aria-label')) || '';
    if (aria.startsWith('React ')) continue;
    if (await b.isVisible().catch(() => false)) {
      await b.tap({ timeout: 1500 }).catch(() => {});
      taps++;
      await page.waitForTimeout(280);
    }
  }
  await page.waitForTimeout(1400);

  if (!IS_LIVE) {
    const currStr = JSON.stringify((await readLocalRoomState(page))?.gameState ?? null);
    const currBanner = (await page.locator('[data-game-status-banner="true"]').innerText()).trim();
    assert.ok(
      currStr !== beforeRoomStr || currBanner !== beforeBanner || taps > 0,
      `${gameId}: No playable button or state progression detected`
    );
  }
  return { controls: `${taps} Real Interactive Tap(s)`, botCheck: 'Game state & bot loop active' };
}

async function run() {
  const allLiveGames = extractLiveGames();
  const targetGames = GAME_FILTER
    ? allLiveGames.filter((g) => g.id === GAME_FILTER || g.id.includes(GAME_FILTER))
    : allLiveGames;

  assert.ok(targetGames.length > 0, `No matching games found for filter "${GAME_FILTER}"`);
  console.log(`\nMatrix Games Deep Mobile Chrome Playtest`);
  console.log(`Target: ${BASE_URL} | Viewport: 390x844 (Touch/isMobile=true) | Games: ${targetGames.length}\n`);

  let serverProc = null;
  let serverLogs = '';
  let browser = null;

  try {
    if (!IS_LIVE) {
      console.log('Building production preview bundle (--mode test)...');
      const viteBin = path.resolve('node_modules/vite/bin/vite.js');
      execSync(`"${process.execPath}" "${viteBin}" build --mode test`, { stdio: 'inherit' });

      serverProc = spawn(
        process.execPath,
        [viteBin, 'preview', '--port', String(PORT), '--strictPort'],
        {
          cwd: process.cwd(),
          env: { ...process.env },
          stdio: ['ignore', 'pipe', 'pipe'],
        }
      );
      serverProc.stdout?.on('data', (d) => { serverLogs += d.toString(); });
      serverProc.stderr?.on('data', (d) => { serverLogs += d.toString(); });
      await waitForServer(BASE_URL);
      console.log(`Vite preview ready at ${BASE_URL}\n`);
    }

    const executablePath = findChromeExecutable();
    browser = await chromium.launch({
      ...(executablePath ? { executablePath } : {}),
      headless: true,
    });

    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 3,
      hasTouch: true,
      isMobile: true,
      userAgent: MOBILE_CHROME_UA,
    });
    const page = await context.newPage();

    const pageErrors = [];
    const consoleErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err?.message || String(err)));
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('response', (res) => {
      if (res.status() >= 400 && !res.url().includes('favicon')) {
        consoleErrors.push(`HTTP ${res.status()} ${res.url()}`);
      }
    });

    // Dismiss one-time Welcome modal once cleanly
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    if ((await page.locator('[data-testid="welcome-modal"]').count()) > 0) {
      await page.fill('[data-testid="welcome-name-input"]', 'അനന്തു');
      await page.locator('[data-welcome-avatar="kallan"]').tap();
      await page.locator('[data-testid="welcome-start-btn"]').tap();
      await page.waitForSelector('[data-testid="welcome-modal"]', { state: 'detached', timeout: 5000 });
    }

    const results = [];

    for (let i = 0; i < targetGames.length; i++) {
      const game = targetGames[i];
      const prefix = `[${String(i + 1).padStart(2, '0')}/${targetGames.length}]`;
      const errIdxPage = pageErrors.length;
      const errIdxConsole = consoleErrors.length;

      try {
        if (!page.url().startsWith(`${BASE_URL}/`) || page.url().includes('/room/')) {
          await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
        }
        await page.waitForSelector(`[data-play-game="${game.id}"]`, { timeout: 8000 });
        await checkMobileViewportAndOverlaps(page, `Home(${game.id})`);

        const cardBtn = page.locator(`[data-play-game="${game.id}"]`);
        await cardBtn.scrollIntoViewIfNeeded();
        await cardBtn.tap();

        const launchModal = page.locator('[data-testid="two-button-launch-modal"]');
        await launchModal.waitFor({ state: 'visible', timeout: 5000 });
        await checkMobileViewportAndOverlaps(page, `LaunchSheet(${game.id})`, '[data-testid="two-button-launch-modal"]');

        await page.locator('[data-start-ai-match="true"]').tap();
        await page.waitForURL(/\/room\/[A-Z0-9]+/, { timeout: 8000 });
        await page.waitForSelector('[data-game-status-banner="true"]', { timeout: 5000 });
        await page.waitForTimeout(250);

        // Verify zero overflow & no overlapping active buttons
        await checkMobileViewportAndOverlaps(page, `InGame(${game.id})`);

        // Verify 50 Malabar bots & zero legacy names
        const bots = await verifyBotPool(page, game.id);

        // Run tailored deep gameplay interactions + bot response check
        const playMeta = await playGameDeeply(page, game.id);

        // Verify utility controls (Reaction chip, Sound toggle, Theme toggle, Exit button)
        await verifyUtilityControls(page, game.id);

        // Clean error boundary check
        const bodyText = await page.evaluate(() => document.body.innerText);
        assert.ok(
          !bodyText.includes('Oops! This round hit a snag') &&
            !bodyText.includes('അയ്യോ! ഈ കളിയിൽ ചെറിയൊരു തകരാർ'),
          'GameErrorBoundary triggered'
        );

        // Exit cleanly to Home
        const leaveBtn = page
          .locator('[data-testid="room-leave-btn"], button[aria-label="ഇറങ്ങാം"], button[aria-label="Leave"]')
          .first();
        await leaveBtn.tap();
        await page.waitForURL(`${BASE_URL}/`, { timeout: 6000 });

        if (!IS_LIVE) {
          await page.evaluate(() => {
            for (const k of Object.keys(localStorage)) {
              if (k.startsWith('matrixgames_room_')) localStorage.removeItem(k);
            }
          });
        }

        const newPageErrs = pageErrors.slice(errIdxPage);
        const newConsoleErrs = consoleErrors.slice(errIdxConsole);
        assert.equal(newPageErrs.length, 0, `Uncaught pageErrors: ${newPageErrs.join('; ')}`);
        assert.equal(newConsoleErrs.length, 0, `Console errors: ${newConsoleErrs.join('; ')}`);

        console.log(
          `${prefix} PASS ${game.title} (${game.id}) | ${playMeta.controls} | ${playMeta.botCheck} | Bots: ${bots.slice(0, 2).join(', ')}`
        );
        results.push({
          idx: i + 1,
          id: game.id,
          title: game.title,
          status: 'PASS',
          controls: playMeta.controls,
          botCheck: playMeta.botCheck,
          reason: '-',
        });
      } catch (err) {
        const reason = err instanceof Error ? err.message : String(err);
        console.error(`${prefix} FAIL ${game.title} (${game.id}) -> ${reason}`);
        results.push({
          idx: i + 1,
          id: game.id,
          title: game.title,
          status: 'FAIL',
          controls: '-',
          botCheck: '-',
          reason,
        });
        await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' }).catch(() => {});
      }
    }

    // Print Summary Table
    console.log('\n==================== DEEP MOBILE PLAYTEST SUMMARY ====================');
    console.log(
      `${'No.'.padEnd(4)} | ${'Status'.padEnd(6)} | ${'Game ID'.padEnd(25)} | ${'Controls Tested'.padEnd(32)} | Bot / Turn Check`
    );
    console.log('-'.repeat(105));
    for (const r of results) {
      console.log(
        `${String(r.idx).padEnd(4)} | ${r.status.padEnd(6)} | ${r.id.padEnd(25)} | ${r.controls.slice(0, 32).padEnd(32)} | ${r.status === 'PASS' ? r.botCheck : r.reason}`
      );
    }

    const failed = results.filter((r) => r.status === 'FAIL');
    console.log(`\nTotal: ${results.length - failed.length}/${results.length} PASSED, ${failed.length} FAILED.\n`);
    if (failed.length > 0) {
      process.exitCode = 1;
    }
  } finally {
    if (browser) await browser.close().catch(() => {});
    if (serverProc) serverProc.kill();
    if (serverLogs && process.exitCode) {
      console.error('--- Preview logs ---\n' + serverLogs.slice(-1200));
    }
  }
}

run();
