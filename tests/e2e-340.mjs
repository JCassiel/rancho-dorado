import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';

const BASE = process.env.E2E_HTTP || 'http://127.0.0.1:8787';
const CHROMIUM = process.env.CHROMIUM_PATH || '/usr/bin/google-chrome';
const CAP_DIR = process.env.CAPTURES || 'test-results/340';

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
  await page.waitForTimeout(450);
  const path = `${CAP_DIR}/${name}.png`;
  await page.screenshot({ path });
  console.log(`SHOT ${name} -> ${path}`);
}

const seedSaveAndContinue = async (page, mutator) => {
  await page.evaluate((fnStr) => {
    const raw = JSON.parse(localStorage.getItem('rancho.local.v1'));
    if (!raw) throw new Error('No local save found');
    const fn = new Function('save', fnStr);
    fn(raw);
    raw.savedAt = Date.now();
    localStorage.setItem('rancho.local.v1', JSON.stringify(raw));
  }, mutator);
  await page.goto(BASE);
  await page.waitForSelector('#continue-local');
  await page.click('#continue-local');
  await page.waitForSelector('#hud-layer');
};

try {
  // ===== 1. MOBILE 390×844 =====
  const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const mPage = await mCtx.newPage();
  mPage.setDefaultTimeout(30000);
  watchErrors(mPage, 'mobile');

  await mPage.goto(BASE);
  assert.equal(await mPage.getAttribute('meta[name=app-version]', 'content'), '3.7.1');
  await mPage.waitForSelector('#btn-start-local');

  // Verify 3D rotating character preview renders in lobby
  await mPage.waitForSelector('.preview-3d-canvas', { timeout: 10000 });
  const mPreviewBox = await mPage.locator('.preview-3d-canvas').boundingBox();
  console.log('Mobile 3D preview box:', mPreviewBox);
  assert(mPreviewBox && mPreviewBox.width > 0 && mPreviewBox.height > 0, `Preview 3D canvas empty: ${JSON.stringify(mPreviewBox)}`);

  await mPage.fill('#input-name', 'Cassiel');
  await mPage.locator('#input-name').blur();
  await mPage.evaluate(() => document.querySelector('.lobby-viewport')?.scrollTo(0, 0));
  await shot(mPage, 'mobile-lobby');

  // Tutorial check: Banca/Billetes + Cárcel 3 turnos / fianza / Carta de Libertad
  await mPage.click('#btn-open-tutorial');
  await mPage.waitForSelector('#btn-tut-next');
  const tutTexts = [];
  for (let i = 0; i < 5; i++) {
    tutTexts.push(await mPage.innerText('.modal-card, .tut-card, [role="dialog"]').catch(() => mPage.innerText('body')));
    const nextBtn = mPage.locator('#btn-tut-next');
    if (i === 2) {
      await mPage.click('[data-tut-jail="bail"]');
      assert.match(await mPage.innerText('.tut-demo-out'), /fianza/i);
      await mPage.click('[data-tut-jail="card"]');
      assert.match(await mPage.innerText('.tut-demo-out'), /Carta de Libertad/i);
    }
    if (await nextBtn.count() && await nextBtn.isVisible()) {
      await nextBtn.click();
    } else {
      break;
    }
  }
  const allTut = tutTexts.join('\n');
  assert.match(allTut, /banca|billetes/i, 'Tutorial should mention Banca/Billetes');
  assert.match(allTut, /cárcel/i, 'Tutorial should mention Cárcel');
  assert.match(allTut, /3\s*(turnos|intentos)/i, 'Tutorial should mention 3 turnos/intentos in Cárcel');
  await mPage.click('#btn-tut-skip, #btn-close-modal').catch(() => {});

  // Organized settings modal check
  await mPage.waitForSelector('#preferences');
  await mPage.click('#preferences');
  await mPage.waitForSelector('#chk-fast-anim');
  await mPage.waitForSelector('#sel-board-theme');
  await mPage.waitForSelector('#sel-text-scale');
  await mPage.waitForSelector('#chk-contrast');
  const themeLabels = await mPage.locator('#sel-board-theme option').evaluateAll((els) => els.map((e) => e.textContent?.trim() || ''));
  assert(themeLabels.length === 8, `Expected 8 board themes, got ${themeLabels.length}`);
  assert(themeLabels.some((t) => /lluvias/i.test(t)), `Expected Temporada de Lluvias in board themes: ${themeLabels.join(', ')}`);
  assert(themeLabels.some((t) => /cempasúchil/i.test(t)), `Expected Flor de Cempasúchil in board themes: ${themeLabels.join(', ')}`);
  await shot(mPage, 'mobile-settings');
  await mPage.click('#btn-close-modal');

  // Start local classic game (2 humans shared mode for clean deterministic checks)
  await mPage.check('#shared');
  await mPage.click('[data-mode=classic]');
  await mPage.selectOption('#sel-bots', '1');
  await mPage.click('#btn-start-local');
  await mPage.waitForSelector('#btn-roll');

  // Verify #btn-hud-bank shows Pat. $ and #btn-fast-mode toggles
  assert.match(await mPage.innerText('#btn-hud-bank'), /Pat\.\s*\$/);
  const fastBefore = await mPage.getAttribute('#btn-fast-mode', 'aria-pressed');
  await mPage.click('#btn-fast-mode');
  const fastAfter = await mPage.getAttribute('#btn-fast-mode', 'aria-pressed');
  assert.notEqual(fastBefore, fastAfter, '#btn-fast-mode should toggle aria-pressed');
  await shot(mPage, 'mobile-ingame');

  // Roll once and capture top Monopoly-style dice pill (no bottom .moving-dice-bar!)
  await mPage.evaluate(() => {
    window.__diceObs?.disconnect();
    window.__diceCapture = null;
    const grab = () => {
      const el = document.querySelector('.roll-result');
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.height <= 0) return;
      window.__diceCapture = {
        box: { x: r.x, y: r.y, width: r.width, height: r.height },
        movingBarCount: document.querySelectorAll('.moving-dice-bar').length,
      };
    };
    window.__diceObs = new MutationObserver(grab);
    window.__diceObs.observe(document.body, { childList: true, subtree: true });
    grab();
  });
  await mPage.click('#btn-roll');
  const diceCapHandle = await mPage.waitForFunction(() => window.__diceCapture || null, null, { timeout: 15000 });
  const diceCap = await diceCapHandle.jsonValue();
  await mPage.evaluate(() => window.__diceObs?.disconnect());
  console.log('Mobile DICE pill box:', diceCap.box, `${((diceCap.box.height / 844) * 100).toFixed(1)}%`, 'movingBarCount:', diceCap.movingBarCount);
  assert.equal(diceCap.movingBarCount, 0, '.moving-dice-bar must be removed');
  assert(diceCap.box.y > 400, `Dice pill should sit cleanly above bottom dock: ${JSON.stringify(diceCap.box)}`);
  assert(diceCap.box.height <= 64, `Dice pill too tall: ${JSON.stringify(diceCap.box)}`);
  await mPage.screenshot({ path: `${CAP_DIR}/mobile-dice-roll.png` });
  await mPage.waitForSelector('#btn-buy, #btn-end-turn, #btn-pay-jail, #btn-resolve-debt', { timeout: 15000 });

  // Seed awaiting_buy on tile 9 -> verify compact buy card (no Hip. or 0/3; tap name opens full sheet)
  await seedSaveAndContinue(mPage, `
    const p0 = save.state.players[0], p1 = save.state.players[1];
    save.state.turnOrder = [p0.id, p1.id];
    save.state.currentTurnIndex = 0;
    save.state.phase = 'awaiting_buy';
    save.state.pendingTileId = 9;
    p0.position = 9;
    p0.money = 1200;
    p0.inJail = false;
    save.state.properties[9].ownerId = null;
    save.state.properties[9].mortgaged = false;
    save.state.properties[9].level = 0;
  `);
  await mPage.waitForSelector('.action-parchment.buy-compact #btn-buy');
  const buyBox = await mPage.locator('.action-parchment.buy-compact').boundingBox();
  console.log('Mobile BUY card box:', buyBox, `${((buyBox.height / 844) * 100).toFixed(1)}%`);
  assert(buyBox && buyBox.height <= 211, `Compact buy card exceeds 25% of 844px: ${JSON.stringify(buyBox)}`);
  const deedText = await mPage.innerText('.action-parchment.buy-compact');
  assert.match(deedText, /renta/i, 'Buy card should show rent info');
  assert.doesNotMatch(deedText, /hip\.|hipoteca|0\/3/i, 'Compact buy card should omit Hip. and region 0/3');
  await shot(mPage, 'mobile-buy-deed');
  // Tapping property name opens full inspector with mortgage info
  await mPage.click('.buy-name-btn');
  await mPage.waitForSelector('.modal-sheet');
  assert.match(await mPage.innerText('.modal-sheet'), /hipoteca/i, 'Full deed sheet should show Hipoteca');
  await mPage.click('#btn-close-modal');
  await mPage.click('#btn-buy');
  await mPage.waitForFunction(() => !!document.querySelector('.payment-slot .receipt'), null, { timeout: 15000 });

  // Open #btn-hud-bank -> verify Turista bills breakdown & Patrimonio
  await mPage.click('#btn-hud-bank');
  await mPage.waitForSelector('.modal-content, .modal-card, [role="dialog"]');
  const bankText = await mPage.innerText('.modal-content, .modal-card, [role="dialog"]');
  assert.match(bankText, /banca/i, 'Bank modal should show Banca');
  assert.match(bankText, /billete|\$500|\$100|\$50|\$20|\$10|\$5|\$1/i, 'Bank modal should show Turista bill denominations');
  assert.match(bankText, /patrimonio/i, 'Bank modal should show Patrimonio');
  await shot(mPage, 'mobile-bank');
  await mPage.click('#btn-close-modal');

  // Open #tab-props (Mis Fincas) -> verify region grouping, rent display, mortgage/unmortgage, Negociar button
  await mPage.click('#tab-props');
  await mPage.waitForSelector('[data-mortgage="9"]');
  await mPage.waitForSelector('[data-trade-tile="9"]');
  const propsText = await mPage.innerText('.modal-content, .modal-card, [role="dialog"]');
  assert.match(propsText, /renta/i, 'Mis Fincas should display rent');
  await shot(mPage, 'mobile-props');
  await mPage.click('[data-mortgage="9"]');
  await mPage.waitForSelector('[data-unmortgage="9"]');
  await mPage.click('[data-unmortgage="9"]');
  await mPage.waitForSelector('[data-mortgage="9"]');

  // Click Negociar button directly from Mis Fincas -> opens trade modal with tile 9 pre-checked
  await mPage.click('[data-trade-tile="9"]');
  await mPage.waitForSelector('input[name="offerTiles"][value="9"]');
  assert.equal(await mPage.isChecked('input[name="offerTiles"][value="9"]'), true, 'Tile 9 should be pre-checked in trade modal');
  await mPage.click('#btn-close-modal');

  // Compact RENT / DEBT card
  await seedSaveAndContinue(mPage, `
    const p0 = save.state.players[0], p1 = save.state.players[1];
    save.state.turnOrder = [p0.id, p1.id];
    save.state.currentTurnIndex = 0;
    save.state.phase = 'resolving_debt';
    p0.position = 9;
    p0.money = 1200;
    save.state.properties[9].ownerId = p1.id;
    save.state.properties[9].mortgaged = false;
    save.state.pendingDebt = { debtorId: p0.id, creditorId: p1.id, amount: 45, reason: 'Renta', kind: 'rent', tileId: 9 };
  `);
  await mPage.waitForSelector('.action-parchment.debt-compact');
  const debtBox = await mPage.locator('.action-parchment.debt-compact').boundingBox();
  console.log('Mobile RENT/DEBT card box:', debtBox, `${((debtBox.height / 844) * 100).toFixed(1)}%`);
  await shot(mPage, 'mobile-rent');

  // Compact CARD modal
  await seedSaveAndContinue(mPage, `
    const p0 = save.state.players[0];
    save.state.phase = 'turn_end';
    save.state.lastCard = {
      seq: 99,
      playerId: p0.id,
      playerName: p0.name,
      card: { id: 'ch_demo', deck: 'chance', title: 'Bono de Cosecha', text: 'Cobra $75 por tu buena siembra.', icon: 'sunflower', effect: { kind: 'cash', amount: 75 } },
    };
  `);
  await mPage.waitForSelector('#btn-end-turn');
  await mPage.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('rancho.local.v1'));
    raw.state.lastCard = {
      seq: 100,
      playerId: raw.state.players[0].id,
      playerName: raw.state.players[0].name,
      card: { id: 'ch_demo2', deck: 'chance', title: 'Bono de Cosecha', text: 'Cobra $75 por tu buena siembra.', icon: 'sunflower', effect: { kind: 'cash', amount: 75 } },
    };
    raw.savedAt = Date.now();
    localStorage.setItem('rancho.local.v1', JSON.stringify(raw));
  });
  await mPage.goto(BASE);
  await mPage.waitForSelector('#continue-local');
  await mPage.click('#continue-local');
  // Open Diario -> verify lastCard mini-banner works even when resuming
  await mPage.waitForSelector('#btn-end-turn');
  await mPage.click('#tab-log');
  await mPage.waitForSelector('.last-card-mini');
  await mPage.click('#btn-close-modal');

  // Compact JAIL card
  await seedSaveAndContinue(mPage, `
    const p0 = save.state.players[0], p1 = save.state.players[1];
    save.state.turnOrder = [p0.id, p1.id];
    save.state.currentTurnIndex = 0;
    save.state.phase = 'rolling';
    p0.position = 10;
    p0.inJail = true;
    p0.jailTurns = 0;
    p0.jailCards = 1;
    p0.money = 1000;
  `);
  await mPage.waitForSelector('.action-parchment.accent-jail');
  const jailBox = await mPage.locator('.action-parchment.accent-jail').boundingBox();
  console.log('Mobile JAIL card box:', jailBox, `${((jailBox.height / 844) * 100).toFixed(1)}%`);
  assert(jailBox && jailBox.height <= 180, `Compact jail card too tall: ${JSON.stringify(jailBox)}`);
  await shot(mPage, 'mobile-jail');

  // Verify tile 10 "Solo de visita" chip when not jailed
  await seedSaveAndContinue(mPage, `
    const p0 = save.state.players[0], p1 = save.state.players[1];
    save.state.turnOrder = [p0.id, p1.id];
    save.state.currentTurnIndex = 0;
    save.state.phase = 'rolling';
    p0.position = 10;
    p0.inJail = false;
    p0.jailTurns = 0;
  `);
  await mPage.waitForSelector('#btn-roll');
  assert.match(await mPage.innerText('#hud-layer'), /solo de visita/i, 'Tile 10 free visit should show Solo de visita');

  // Verify winner screen with .winner-stats-table and #btn-rematch
  await seedSaveAndContinue(mPage, `
    const p0 = save.state.players[0], p1 = save.state.players[1];
    save.state.turnOrder = [p0.id, p1.id];
    save.state.currentTurnIndex = 0;
    save.state.phase = 'resolving_debt';
    p0.money = 10;
    save.state.pendingDebt = { debtorId: p0.id, creditorId: p1.id, amount: 500, reason: 'Renta', kind: 'rent', tileId: 9 };
  `);
  mPage.once('dialog', (d) => d.accept());
  await mPage.waitForSelector('#btn-bankrupt');
  await mPage.click('#btn-bankrupt');
  await mPage.waitForSelector('.winner-stats-table');
  await mPage.waitForSelector('#btn-rematch');
  assert.equal(await mPage.locator('.winner-highlights > div').count(), 3, 'Winner highlights should have 3 cards');
  const tblFit = await mPage.locator('.winner-table-wrap').evaluate((el) => ({ scrollWidth: el.scrollWidth, clientWidth: el.clientWidth }));
  console.log('Mobile .winner-table-wrap fit:', tblFit);
  assert(tblFit.scrollWidth <= tblFit.clientWidth + 1, `Winner table overflows horizontally on 390x844: ${JSON.stringify(tblFit)}`);
  await shot(mPage, 'mobile-winner');
  await mCtx.close();
  await browser.close();

  // ===== 2. DESKTOP 1280×800 =====
  const dBrowser = await chromium.launch({
    executablePath: CHROMIUM,
    args: ['--enable-unsafe-swiftshader'],
  });
  try {
  const dCtx = await dBrowser.newContext({ viewport: { width: 1280, height: 800 } });
  const dPage = await dCtx.newPage();
  dPage.setDefaultTimeout(30000);
  watchErrors(dPage, 'desktop');

  await dPage.goto(BASE);
  await dPage.waitForSelector('#btn-start-local');
  await dPage.waitForSelector('.preview-3d-canvas', { timeout: 10000 });
  const dPreviewBox = await dPage.locator('.preview-3d-canvas').boundingBox();
  console.log('Desktop 3D preview box:', dPreviewBox);
  assert(dPreviewBox && dPreviewBox.width > 0 && dPreviewBox.height > 0, 'Desktop preview 3D canvas empty');
  await dPage.fill('#input-name', 'Manolo');
  await dPage.locator('#input-name').blur();
  await shot(dPage, 'desktop-lobby');

  // Start local classic game with 2 bots (3 players) so villagers rail is populated
  await dPage.check('#shared');
  await dPage.click('[data-mode=classic]');
  await dPage.selectOption('#sel-bots', '2');
  await dPage.click('#btn-start-local');
  await dPage.waitForSelector('#btn-roll');

  // Verify viewport width >= 800 at 1280x800
  const vpBox = await dPage.locator('#viewport-3d').boundingBox();
  console.log('Desktop #viewport-3d box:', vpBox);
  assert(vpBox && vpBox.width >= 800, `#viewport-3d too narrow: ${JSON.stringify(vpBox)}`);

  // Seed awaiting_buy on tile 9, buy it, and verify .desktop-villagers-rail doesn't squish during receipt
  await seedSaveAndContinue(dPage, `
    const p0 = save.state.players[0], p1 = save.state.players[1];
    save.state.turnOrder = save.state.players.map(p => p.id);
    save.state.currentTurnIndex = 0;
    save.state.phase = 'awaiting_buy';
    save.state.pendingTileId = 9;
    p0.position = 9;
    p0.money = 1200;
    p0.inJail = false;
    save.state.properties[9].ownerId = null;
  `);
  await dPage.waitForSelector('#btn-buy');
  await dPage.evaluate(() => {
    window.__buyReceiptObs?.disconnect();
    window.__buyCapture = null;
    const grab = () => {
      const rec = document.querySelector('.payment-slot .receipt');
      const rail = document.querySelector('.desktop-villagers-rail');
      if (!rec || !rail) return;
      const rr = rec.getBoundingClientRect();
      const rl = rail.getBoundingClientRect();
      if (rr.height <= 0 || rl.height <= 0) return;
      window.__buyCapture = {
        receipt: { x: rr.x, y: rr.y, width: rr.width, height: rr.height },
        rail: { x: rl.x, y: rl.y, width: rl.width, height: rl.height },
      };
    };
    window.__buyReceiptObs = new MutationObserver(grab);
    window.__buyReceiptObs.observe(document.body, { childList: true, subtree: true });
    grab();
  });
  await dPage.click('#btn-buy');
  const deskBoxesHandle = await dPage.waitForFunction(() => window.__buyCapture || null, null, { timeout: 15000 });
  const { receipt: dReceiptBox, rail: railBox } = await deskBoxesHandle.jsonValue();
  await dPage.evaluate(() => window.__buyReceiptObs?.disconnect());
  console.log('Desktop BUY receipt box:', dReceiptBox);
  console.log('Desktop .desktop-villagers-rail box during receipt:', railBox);
  assert(dReceiptBox && dReceiptBox.height > 0, `Desktop receipt missing/empty: ${JSON.stringify(dReceiptBox)}`);
  assert(railBox && railBox.height >= 120, `.desktop-villagers-rail squished during receipt: ${JSON.stringify(railBox)}`);
  await shot(dPage, 'desktop-ingame-receipt');

  // Desktop Bank modal
  await dPage.click('#btn-hud-bank');
  await dPage.waitForSelector('.modal-content, .modal-card, [role="dialog"]');
  await shot(dPage, 'desktop-bank');
  await dPage.click('#btn-close-modal');

  // Desktop Mis Fincas modal
  await dPage.click('#tab-props');
  await dPage.waitForSelector('[data-trade-tile="9"]');
  await shot(dPage, 'desktop-props');
  await dPage.click('#btn-close-modal');

  // Switch to overview/reset camera for clean desktop board shot
  await dPage.click('#btn-cam-reset').catch(() => {});
  await shot(dPage, 'desktop-board');

  await dCtx.close();
  } finally {
    await dBrowser.close();
  }

  assert.deepEqual(errors, [], `Console/page errors detected:\n${errors.join('\n')}`);
  console.log('ALL E2E 3.4.0 CHECKS PASSED (mobile 390x844 + desktop 1280x800)');
} finally {
  await browser.close().catch(() => {});
}
