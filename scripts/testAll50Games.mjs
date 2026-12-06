import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const PORT = 4179;
const BASE_URL = `http://localhost:${PORT}`;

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

async function interactWithActiveGame(page, gameId) {
  if (gameId === 'kallanum-policeum') {
    const chitBtn = page.locator('[data-chit-index]').first();
    await chitBtn.waitFor({ state: 'visible', timeout: 5000 });
    await chitBtn.click();
    await page.waitForTimeout(450);
    const body = await page.evaluate(() => document.body.innerText);
    assert.ok(
      body.includes('നിങ്ങൾ') || body.includes('Your Chit') || body.includes('Chit Claimed'),
      'Kallanum Policeum chit claim and role card did not register'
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
    await page.waitForSelector('text=Notebook Comparison', { timeout: 14000 });
    const reviewText = await page.evaluate(() => document.body.innerText);
    assert.ok(
      reviewText.includes('Not a valid Name'),
      'Expected strict NPAT dictionary invalid badge for gibberish entry'
    );
    return;
  }

  if (gameId === 'carrom-duel') {
    const canvas = page.locator('canvas').first();
    const box = await canvas.boundingBox();
    assert.ok(box && box.width > 100, 'Carrom canvas missing');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height - 45);
    await page.mouse.down();
    await page.mouse.move(box.x - 30, box.y + box.height + 40, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(500);
    return;
  }

  // Generic interactive check for canvases + buttons + inputs across all remaining 47 games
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
    if (/Lobby|പുറത്തിറങ്ങാം|Leave|Settings|സെറ്റിംഗ്സ്|How to Play|കളി നിയമം|Ayyo|Kitti|Suspicious|Mass|Pavam|Send|Njan alla|innocent|Check their|sweating/i.test(label)) {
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
  assert.equal(liveGameIds.length, 50, `Expected 50 live games, found ${liveGameIds.length}`);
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

    // 1. Verify Compact Home Page + Public Rooms Header Modal + Join Modal
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-game-id]');
    const renderedCards = await page.locator('[data-game-id]').count();
    assert.equal(renderedCards, 50, `Expected 50 rendered GameCards, got ${renderedCards}`);

    // Verify no inline PublicRoomsBoard on home screen & cards start immediately near top
    assert.equal(await page.locator('#public-rooms-board').count(), 0, 'PublicRoomsBoard should be in modal, not inline');
    const aboveFoldCount = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll('[data-game-id]'));
      return cards.filter((c) => c.getBoundingClientRect().top < window.innerHeight).length;
    });
    assert.ok(aboveFoldCount >= 6, `Expected >= 6 game cards visible above fold on mobile, got ${aboveFoldCount}`);

    // Open Public Rooms modal from top header button
    await page.locator('[data-open-public-rooms="true"]').click();
    await page.waitForSelector('#public-rooms-board');
    await page.getByRole('button', { name: 'Close Public Rooms' }).click();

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

        const bodyText = await page.evaluate(() => document.body.innerText.trim());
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

        console.log(`[${String(i + 1).padStart(2, '0')}/50] PASS ${gameId}`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.error(`[${String(i + 1).padStart(2, '0')}/50] FAIL ${gameId}: ${msg}`);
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

    console.log('\nALL 50 GAMES PASSED INTERACTIVE CHROME E2E TEST (0 ERRORS)!');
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
