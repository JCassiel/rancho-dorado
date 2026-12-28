import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';

const BASE = process.env.E2E_HTTP || 'http://127.0.0.1:8787';
const CHROMIUM = process.env.CHROMIUM_PATH || '/opt/ms-playwright/chromium-1255/chrome-linux64/chrome';
const CAP_DIR = process.env.CAPTURES || '/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/2fee3e0d-dbec-4b2d-80aa-80de3c60bee4/scratch/e2e-330';

await mkdir(CAP_DIR, { recursive: true });

const browser = await chromium.launch({
  executablePath: CHROMIUM,
  args: ['--enable-unsafe-swiftshader'],
});

const errors = [];
const watchErrors = (page, label) => {
  page.on('pageerror', (e) => errors.push(`[${label}] pageerror: ${e.message}`));
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(`[${label}] console.error: ${e.text()}`);
  });
};

async function shot(page, name) {
  await page.waitForTimeout(400);
  const path = `${CAP_DIR}/${name}.png`;
  await page.screenshot({ path });
  console.log(`SHOT ${name} -> ${path}`);
}

try {
  // ===== 1. MOBILE 390×844 FLOW =====
  const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const mPage = await mCtx.newPage();
  mPage.setDefaultTimeout(30000);
  watchErrors(mPage, 'mobile');

  // Make first RNG deterministic where useful
  await mPage.goto(BASE);
  assert.equal(await mPage.getAttribute('meta[name=app-version]', 'content'), '3.5.1');
  await mPage.waitForSelector('#btn-start-local');

  // Check daily streak toast appears softly and stays compact at top
  await mPage.waitForTimeout(900);
  const toastEl = mPage.locator('#toast-layer .toast').first();
  if (await toastEl.count()) {
    const tBox = await toastEl.boundingBox();
    console.log('Mobile toast box:', tBox);
    assert(tBox && (tBox.y + tBox.height <= 170 || tBox.y >= 700), `Toast overlapped content area: ${JSON.stringify(tBox)}`);
  }

  // Open House Rules and toggle freeParkingPot + doubleOnStart + jailFine=100
  await mPage.click('.house-rules-box summary');
  await mPage.check('#hr-pot');
  await mPage.check('#hr-double-start');
  await mPage.selectOption('#hr-jail-fine', '100');

  // Check locked unlockable avatar badge exists (comisario/catrina)
  assert.equal(await mPage.locator('.avatar-tile.is-locked').count() >= 1, true, 'Expected at least 1 locked unlockable avatar');

  // Enter player name & verify mobile lobby screenshot
  await mPage.fill('#input-name', 'Cassiel');
  await mPage.locator('#input-name').blur();
  await mPage.evaluate(() => document.querySelector('.lobby-viewport')?.scrollTo(0, 0));
  await shot(mPage, 'mobile-lobby');

  // Verify interactive tutorial 60s
  await mPage.click('#btn-open-tutorial');
  await mPage.waitForSelector('#btn-tut-next');
  await mPage.click('#btn-tut-next'); // step 1
  await mPage.click('#btn-tut-next'); // step 2 (Jail demo)
  await mPage.click('[data-tut-jail="bail"]');
  assert.match(await mPage.innerText('.tut-demo-out'), /fianza/i);
  await mPage.click('[data-tut-jail="card"]');
  assert.match(await mPage.innerText('.tut-demo-out'), /Carta de Libertad/i);
  await mPage.click('#btn-tut-prev');
  await mPage.click('#btn-tut-prev');
  await mPage.click('#btn-tut-skip');

  // Start local shared game with 2 humans so we can test Jail + Buy + Rent + Mortgage + Rematch cleanly
  await mPage.check('#shared');
  await mPage.click('[data-mode=classic]');
  await mPage.selectOption('#sel-bots', '1');
  await mPage.click('#btn-start-local');
  await mPage.waitForSelector('#btn-roll');

  // Check mobile in-game HUD and roll dice
  await mPage.click('#btn-roll');
  await mPage.waitForTimeout(2600);
  await shot(mPage, 'mobile-ingame-roll');

  // Wait for move to finish & inspect mobile receipt/action slot
  await mPage.waitForSelector('#btn-buy, #btn-end-turn, #btn-pay-jail, #btn-resolve-debt', { timeout: 15000 });
  const rBox = await mPage.evaluate(() => {
    const el = document.querySelector('.payment-slot .receipt');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  });
  if (rBox) {
    console.log('Mobile receipt box:', rBox);
    assert(rBox.y + rBox.height <= 230, `Receipt too tall on mobile: ${JSON.stringify(rBox)}`);
  }

  // Helper to seed rancho.local.v1 from the live save and reload + continue
  const seedSaveAndContinue = async (mutator) => {
    await mPage.evaluate((fnStr) => {
      const raw = JSON.parse(localStorage.getItem('rancho.local.v1'));
      if (!raw) throw new Error('No local save found');
      const fn = new Function('save', fnStr);
      fn(raw);
      raw.savedAt = Date.now();
      localStorage.setItem('rancho.local.v1', JSON.stringify(raw));
    }, mutator);
    await mPage.goto(BASE);
    await mPage.waitForSelector('#continue-local');
    await mPage.click('#continue-local');
    await mPage.waitForSelector('#hud-layer');
  };

  // --- Verify BUY + RENT + MORTGAGE/UNMORTGAGE + MOBILE RECEIPT ---
  await seedSaveAndContinue(`
    save.state.phase = 'awaiting_buy';
    save.state.pendingTileId = 9;
    save.state.turnOrder = [save.state.players[0].id, save.state.players[1].id];
    save.state.currentTurnIndex = 0;
    save.state.players[0].position = 9;
    save.state.players[0].money = 1200;
    save.state.players[0].inJail = false;
    save.state.properties[9].ownerId = null;
  `);
  await mPage.waitForSelector('#btn-buy');
  await mPage.click('#btn-buy');
  const buyRBoxHandle = await mPage.waitForFunction(() => {
    const el = document.querySelector('.payment-slot .receipt');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return r.height > 0 ? { x: r.x, y: r.y, width: r.width, height: r.height } : null;
  }, { timeout: 15000 });
  const buyRBox = await buyRBoxHandle.jsonValue();
  console.log('Mobile BUY receipt box:', buyRBox);
  assert(buyRBox && buyRBox.height <= 125, `BUY receipt too tall: ${JSON.stringify(buyRBox)}`);
  await shot(mPage, 'mobile-receipt');

  // Verify quick mortgage/unmortgage in #tab-props
  await mPage.click('#tab-props');
  await mPage.waitForSelector('[data-mortgage="9"]');
  assert.match(await mPage.innerText('.supply-bar'), /Casas:\s*32\/32/);
  await mPage.click('[data-mortgage="9"]');
  await mPage.waitForSelector('[data-unmortgage="9"]');
  await mPage.click('[data-unmortgage="9"]');
  await mPage.waitForSelector('[data-mortgage="9"]');
  await mPage.click('#btn-close-modal');

  // Verify queued receipts (buy + mortgage + unmortgage) auto-dismiss cleanly
  await mPage.waitForSelector('.payment-slot .receipt', { state: 'detached', timeout: 15000 });

  // --- Verify RENT ---
  await seedSaveAndContinue(`
    const p0 = save.state.players[0], p1 = save.state.players[1];
    save.state.turnOrder = [p0.id, p1.id];
    save.state.currentTurnIndex = 0;
    save.state.phase = 'resolving_debt';
    save.state.properties[9].ownerId = p1.id;
    save.state.properties[9].mortgaged = false;
    p0.position = 9;
    p0.money = 1200;
    save.state.pendingDebt = { debtorId: p0.id, creditorId: p1.id, amount: 45, reason: 'Renta', kind: 'rent', tileId: 9 };
  `);
  await mPage.waitForSelector('#btn-resolve-debt');
  await mPage.click('#btn-resolve-debt');
  const rentTextHandle = await mPage.waitForFunction(() => {
    const el = document.querySelector('.payment-slot .receipt');
    return el ? (el.textContent || '') : null;
  }, { timeout: 15000 });
  const rentText = await rentTextHandle.jsonValue();
  assert.match(rentText, /\$45/);

  // --- Verify CÁRCEL: Free Visit (tile 10, inJail=false) ---
  await seedSaveAndContinue(`
    const p0 = save.state.players[0], p1 = save.state.players[1];
    save.state.turnOrder = [p0.id, p1.id];
    save.state.currentTurnIndex = 0;
    save.state.phase = 'rolling';
    p0.position = 10;
    p0.inJail = false;
    p0.jailTurns = 0;
  `);
  await mPage.waitForSelector('#btn-roll');
  assert.equal(await mPage.locator('#btn-pay-jail').count(), 0, 'Free visit should NOT show bail button');

  // --- Verify CÁRCEL: Land on tile 30 (Ve a la Cárcel) -> sent to Jail (tile 10, inJail=true, no +$200) ---
  await mPage.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('rancho.local.v1'));
    const p0 = raw.state.players[0], p1 = raw.state.players[1];
    raw.state.turnOrder = [p0.id, p1.id];
    raw.state.currentTurnIndex = 0;
    raw.state.phase = 'rolling';
    p0.position = 26;
    p0.inJail = false;
    p0.jailTurns = 0;
    p0.doublesStreak = 0;
    p0.money = 1000;
    const nextFloat = (s) => {
      let t = (s + 0x6d2b79f5) | 0;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return [((t ^ (t >>> 14)) >>> 0) / 4294967296, (s + 0x6d2b79f5) >>> 0];
    };
    let chosen = 1;
    for (let s = 1; s < 5000; s++) {
      const [r1, s1] = nextFloat(s);
      const [r2] = nextFloat(s1);
      if (Math.floor(r1 * 6) + 1 + Math.floor(r2 * 6) + 1 === 4) { chosen = s; break; }
    }
    raw.rngState = chosen;
    raw.savedAt = Date.now();
    localStorage.setItem('rancho.local.v1', JSON.stringify(raw));
  });
  await mPage.goto(BASE);
  await mPage.waitForSelector('#continue-local');
  await mPage.click('#continue-local');
  await mPage.waitForSelector('#btn-roll');
  await mPage.click('#btn-roll');
  await mPage.waitForTimeout(3200);
  const saveAfterGoToJail = await mPage.evaluate(() => JSON.parse(localStorage.getItem('rancho.local.v1')));
  assert.equal(saveAfterGoToJail.state.players[0].inJail, true, 'Landing on tile 30 should send player to Jail');
  assert.equal(saveAfterGoToJail.state.players[0].position, 10, 'Jailed player must be placed on tile 10');
  assert.equal(saveAfterGoToJail.state.players[0].money, 1000, 'Go to Jail must NOT award $200 Start bonus');

  // --- Verify CÁRCEL: Exit 1 — BAIL (Fianza) + all 3 buttons visible ---
  await seedSaveAndContinue(`
    const p0 = save.state.players[0], p1 = save.state.players[1];
    save.state.turnOrder = [p0.id, p1.id];
    save.state.currentTurnIndex = 0;
    save.state.phase = 'rolling';
    p0.position = 10;
    p0.inJail = true;
    p0.jailTurns = 0;
    p0.jailCards = 1;
    p0.money = 1000;
    save.state.config.houseRules = { freeParkingPot: true, doubleOnStart: false, noRentInJail: false, buildingScarcity: true, jailFine: 100 };
    save.state.freeParkingPot = 0;
  `);
  await mPage.waitForSelector('#btn-pay-jail');
  await mPage.waitForSelector('#btn-use-jail-card');
  await mPage.waitForSelector('#btn-roll');
  assert.match(await mPage.innerText('.action-parchment.accent-jail'), /En la Cárcel/);
  await shot(mPage, 'mobile-jail-dock');
  await mPage.click('#btn-pay-jail');
  await mPage.waitForSelector('#btn-roll');
  assert.equal(await mPage.locator('#btn-pay-jail').count(), 0, 'Bail should exit Jail');
  assert.match(await mPage.innerText('.notice-pot'), /100/, 'Free parking pot should receive jail fine');

  // --- Verify CÁRCEL: Exit 2 — CARD (Carta de Libertad) ---
  await seedSaveAndContinue(`
    const p0 = save.state.players[0], p1 = save.state.players[1];
    save.state.turnOrder = [p0.id, p1.id];
    save.state.currentTurnIndex = 0;
    save.state.phase = 'rolling';
    p0.position = 10;
    p0.inJail = true;
    p0.jailTurns = 0;
    p0.jailCards = 1;
  `);
  await mPage.waitForSelector('#btn-use-jail-card');
  await mPage.click('#btn-use-jail-card');
  await mPage.waitForSelector('#btn-roll');
  assert.equal(await mPage.locator('#btn-use-jail-card').count(), 0, 'Jail card should exit Jail');

  // --- Verify CÁRCEL: Exit 3 — DOUBLES (deterministic mulberry32 seed? Search in-page!) ---
  await mPage.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('rancho.local.v1'));
    const p0 = raw.state.players[0], p1 = raw.state.players[1];
    raw.state.turnOrder = [p0.id, p1.id];
    raw.state.currentTurnIndex = 0;
    raw.state.phase = 'rolling';
    p0.position = 10;
    p0.inJail = true;
    p0.jailTurns = 0;
    p0.jailCards = 0;
    // Find a mulberry32 seed that rolls doubles on the first two calls
    const nextFloat = (s) => {
      let t = (s + 0x6d2b79f5) | 0;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return [((t ^ (t >>> 14)) >>> 0) / 4294967296, (s + 0x6d2b79f5) >>> 0];
    };
    let chosen = 1;
    for (let s = 1; s < 500; s++) {
      const [r1, s1] = nextFloat(s);
      const [r2] = nextFloat(s1);
      if (Math.floor(r1 * 6) === Math.floor(r2 * 6)) { chosen = s; break; }
    }
    raw.rngState = chosen;
    raw.savedAt = Date.now();
    localStorage.setItem('rancho.local.v1', JSON.stringify(raw));
  });
  await mPage.goto(BASE);
  await mPage.waitForSelector('#continue-local');
  await mPage.click('#continue-local');
  await mPage.waitForSelector('#btn-pay-jail');
  await mPage.click('#btn-roll');
  await mPage.waitForTimeout(3000);
  const saveAfterDoubles = await mPage.evaluate(() => JSON.parse(localStorage.getItem('rancho.local.v1')));
  assert.equal(saveAfterDoubles.state.players[0].inJail, false, 'Doubles roll should free player from Jail');
  assert.equal(saveAfterDoubles.state.players[0].stats.jailDoublesEscapes >= 1, true, 'jailDoublesEscapes should increment');

  // --- Verify QUICK EMOTE floating bubble ---
  await mPage.click('#tab-chat');
  await mPage.waitForSelector('[data-emote="👍"]');
  await mPage.click('[data-emote="👍"]');
  await mPage.waitForTimeout(200);
  assert.equal(await mPage.locator('.emote-float').count() >= 1, true, 'Floating emote bubble should appear');
  await mPage.click('#btn-close-modal');

  // --- Verify UNLOCKABLE / COSMETIC + RB1- BACKUP + RELOAD PERSISTENCE ---
  await mPage.evaluate(() => {
    const p = JSON.parse(localStorage.getItem('rancho_dorado_profile_v2'));
    p.seeds = Math.max(p.seeds || 0, 50);
    p.unlockedAchievements = Array.from(new Set([...(p.unlockedAchievements || []), 'jail_doubles']));
    localStorage.setItem('rancho_dorado_profile_v2', JSON.stringify(p));
  });
  await mPage.goto(BASE);
  await mPage.waitForSelector('#collection');
  await mPage.click('#collection');
  await mPage.waitForSelector('[data-dice="1"]');
  await mPage.click('[data-dice="1"]');
  await mPage.waitForSelector('[data-effect="1"]');
  await mPage.click('[data-effect="1"]');
  await mPage.waitForSelector('[data-title="fugitivo"]');
  await mPage.click('[data-title="fugitivo"]');
  await mPage.click('#btn-close-modal');

  // Reload and assert cosmetic + saved game persisted
  await mPage.reload();
  await mPage.waitForSelector('#continue-local');
  const persisted = await mPage.evaluate(() => JSON.parse(localStorage.getItem('rancho_dorado_profile_v2')));
  assert.equal(persisted.dice, 1, 'Equipped dice should persist after reload');
  assert.equal(persisted.equippedEffect, 1, 'Equipped effect should persist after reload');
  assert.equal(persisted.equippedTitle, 'fugitivo', 'Equipped title should persist after reload');
  assert.equal(persisted.playerName, 'Cassiel', 'Player name should persist after reload');

  // --- Verify ONE-TAP REMATCH ---
  await seedSaveAndContinue(`
    const p0 = save.state.players[0], p1 = save.state.players[1];
    save.state.turnOrder = [p0.id, p1.id];
    save.state.currentTurnIndex = 0;
    save.state.phase = 'resolving_debt';
    p0.money = 10;
    save.state.pendingDebt = { debtorId: p0.id, creditorId: p1.id, amount: 500, reason: 'Renta', kind: 'rent', tileId: 9 };
  `);
  // Trigger bankruptcy via UI confirm
  mPage.once('dialog', (d) => d.accept());
  await mPage.waitForSelector('#btn-bankrupt');
  await mPage.click('#btn-bankrupt');
  await mPage.waitForSelector('#btn-rematch');
  assert.equal(await mPage.locator('.winner-highlights > div').count(), 3, 'Winner highlights should have 3 cards');
  await mPage.click('#btn-rematch');
  await mPage.waitForSelector('#btn-roll');

  await mCtx.close();
  await browser.close();

  // ===== 2. DESKTOP 1280×800 + ONLINE + SPECTATOR =====
  const dBrowser = await chromium.launch({
    executablePath: CHROMIUM,
    args: ['--enable-unsafe-swiftshader'],
  });
  try {
  const dCtx = await dBrowser.newContext({ viewport: { width: 1280, height: 800 } });
  const hostPage = await dCtx.newPage();
  const specCtx = await dBrowser.newContext({ viewport: { width: 1280, height: 800 } });
  const specPage = await specCtx.newPage();
  hostPage.setDefaultTimeout(30000);
  specPage.setDefaultTimeout(60000);
  watchErrors(hostPage, 'desktop-host');
  watchErrors(specPage, 'desktop-spec');

  await hostPage.goto(BASE);
  await hostPage.click('#tab-online');
  await hostPage.fill('#input-name', 'Manolo');
  await hostPage.click('#btn-create-room');
  await hostPage.waitForSelector('#btn-add-bot-online');
  await hostPage.click('.house-rules-box summary');
  await hostPage.check('#hr-pot');
  const roomUrl = hostPage.url();
  const roomCode = new URL(roomUrl).searchParams.get('codigo');
  assert(roomCode && roomCode.length >= 4, `Expected room code in URL: ${roomUrl}`);
  await hostPage.click('#btn-add-bot-online');
  await hostPage.waitForSelector('#btn-start-game:not([disabled])');
  await hostPage.click('#btn-start-game');
  await hostPage.waitForSelector('#btn-roll');

  // Spectator joins via #btn-spectate-room
  await specPage.goto(BASE);
  await specPage.click('#tab-online');
  await specPage.fill('#input-join-code', roomCode);
  await specPage.click('#btn-spectate-room');
  await specPage.waitForSelector('.spectator-pill', { timeout: 60000 });
  assert.match(await specPage.innerText('.spectator-pill'), /Modo espectador/);

  // Host sees spectator count badge
  await hostPage.waitForSelector('.notice-spec', { timeout: 60000 });
  await hostPage.click('#btn-cam-reset');
  await shot(hostPage, 'desktop-ingame-host');
  await shot(specPage, 'desktop-spectator');

  await dCtx.close();
  await specCtx.close();
  } finally {
    await dBrowser.close();
  }

  assert.deepEqual(errors, [], `Console/page errors detected:\n${errors.join('\n')}`);
  console.log('ALL E2E 3.3.0 CHECKS PASSED (mobile 390x844 + desktop 1280x800 + spectator + Jail 3 exits + notices + persistence + rematch)');
} finally {
  await browser.close().catch(() => {});
}
