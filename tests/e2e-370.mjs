import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';

const BASE = process.env.E2E_HTTP || 'http://127.0.0.1:8787';
const CHROMIUM = process.env.CHROMIUM_PATH || '/usr/bin/google-chrome';
const CAP_DIR = process.env.CAPTURES || 'test-results/370';

await mkdir(CAP_DIR, { recursive: true });

const errors = [];
const watchErrors = (page, label) => {
  page.on('pageerror', (e) => errors.push(`[${label}] pageerror: ${e.message}`));
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(`[${label}] console.error: ${e.text()}`);
  });
};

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

// ===== 1. MOBILE 390×844 =====
const mBrowser = await chromium.launch({ executablePath: CHROMIUM, args: ['--enable-unsafe-swiftshader'] });
try {
  const mCtx = await mBrowser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const p = await mCtx.newPage();
  p.setDefaultTimeout(30000);
  watchErrors(p, 'mobile');

  await p.goto(BASE);
  assert.equal(await p.getAttribute('meta[name=app-version]', 'content'), '3.8.0');
  await p.waitForSelector('#btn-start-local');

  // Verify initial menu music theme
  const menuTheme = await p.evaluate(() => document.documentElement.dataset.musicTheme);
  console.log('Music theme (lobby):', menuTheme);
  assert.equal(menuTheme, 'valsecito_menu', `Expected valsecito_menu in lobby, got ${menuTheme}`);

  await p.fill('#input-name', 'Cassiel');
  await p.check('#shared');
  await p.click('[data-mode=classic]');
  await p.selectOption('#sel-bots', '1');
  await p.click('#btn-start-local');
  await p.waitForSelector('#btn-roll');

  // 1) Verify #route is COMPLETELY REMOVED on mobile
  assert.equal(await p.locator('#route').count(), 0, '#route strip must be removed on mobile');
  const gameTheme = await p.evaluate(() => document.documentElement.dataset.musicTheme);
  console.log('Music theme (active Valle):', gameTheme);
  assert.equal(gameTheme, 'son_del_valle', `Expected son_del_valle, got ${gameTheme}`);
  await p.screenshot({ path: `${CAP_DIR}/mobile-ingame.png` });

  // 2) Verify collectible deed cards from 3 distinct groups (zero scroll + distinct data-motif + swipe-down close)
  const testTiles = [
    { id: 1, motif: 'huertos', shot: 'mobile-deed-huertos' },
    { id: 9, motif: 'ribera', shot: 'mobile-deed-ribera' },
    { id: 24, motif: 'mercado', shot: 'mobile-deed-mercado' },
  ];
  const seenMotifs = new Set();
  for (const t of testTiles) {
    await seedSaveAndContinue(p, `
      const p0 = save.state.players[0];
      save.state.turnOrder = [p0.id, save.state.players[1].id];
      save.state.currentTurnIndex = 0;
      save.state.phase = 'awaiting_buy';
      save.state.pendingTileId = ${t.id};
      p0.position = ${t.id};
      p0.money = 1200;
      p0.inJail = false;
      save.state.properties[${t.id}].ownerId = null;
      save.state.properties[${t.id}].mortgaged = false;
      save.state.properties[${t.id}].level = 0;
    `);
    await p.waitForSelector('.action-parchment.buy-compact .buy-name-btn');
    const offerTheme = await p.evaluate(() => document.documentElement.dataset.musicTheme);
    if (t.id === 1) {
      console.log('Music theme (offer):', offerTheme);
      assert.equal(offerTheme, 'trato_de_plaza');
    }
    await p.click('.buy-name-btn');
    await p.waitForSelector('.modal-sheet.is-tile-sheet .deed-card');
    const info = await p.evaluate(() => {
      const sheet = document.querySelector('.modal-sheet.is-tile-sheet');
      const body = sheet?.querySelector('.modal-body');
      const svg = sheet?.querySelector('svg.postcard');
      const sr = sheet?.getBoundingClientRect();
      return {
        motif: svg?.getAttribute('data-motif') || '',
        sheetH: sr?.height || 0,
        bodyScrollH: body?.scrollHeight || 0,
        bodyClientH: body?.clientHeight || 0,
        text: sheet?.textContent || '',
      };
    });
    console.log(`Deed tile ${t.id}:`, {
      motif: info.motif,
      sheetH: Math.round(info.sheetH),
      pct: `${((info.sheetH / 844) * 100).toFixed(1)}%`,
      scrollH: info.bodyScrollH,
      clientH: info.bodyClientH,
    });
    assert.equal(info.motif, t.motif, `Expected motif ${t.motif} on tile ${t.id}, got ${info.motif}`);
    seenMotifs.add(info.motif);
    assert(info.bodyScrollH <= info.bodyClientH + 2, `Deed card ${t.id} overflows vertically: ${info.bodyScrollH} > ${info.bodyClientH}`);
    assert.match(info.text, /Base/i);
    assert.match(info.text, /Región ×2/i);
    assert.match(info.text, /Hipoteca/i);
    await p.screenshot({ path: `${CAP_DIR}/${t.shot}.png` });

    // Test swipe-down gesture on the first deed card, button close on the others
    if (t.id === 1) {
      const hdr = await p.locator('.modal-sheet.is-tile-sheet .modal-header').boundingBox();
      await p.mouse.move(hdr.x + 80, hdr.y + 12);
      await p.mouse.down();
      await p.mouse.move(hdr.x + 80, hdr.y + 140, { steps: 6 });
      await p.mouse.up();
      await p.waitForSelector('.modal-sheet.is-tile-sheet', { state: 'detached', timeout: 5000 });
      console.log('Swipe-down closed deed card cleanly!');
    } else {
      await p.click('#btn-close-modal');
      await p.waitForSelector('.modal-sheet.is-tile-sheet', { state: 'detached', timeout: 5000 });
    }
  }
  assert.equal(seenMotifs.size, 3, 'Expected 3 distinct SVG motifs across 3 groups');

  // 3) Force a DOUBLES roll + verify persistent dice card shows "<Name> sacó <N>" and "¡Dobles!"
  await seedSaveAndContinue(p, `
    const p0 = save.state.players[0];
    save.state.turnOrder = [p0.id, save.state.players[1].id];
    save.state.currentTurnIndex = 0;
    save.state.phase = 'rolling';
    p0.position = 0;
    p0.inJail = false;
    p0.doublesStreak = 0;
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
    save.rngState = chosen;
  `);
  await p.waitForSelector('#btn-roll');
  await p.evaluate(() => {
    window.__dObs?.disconnect();
    window.__dSeen = null;
    const grab = () => {
      const el = document.querySelector('.roll-result');
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.height <= 0) return;
      window.__dSeen = { txt: el.textContent?.trim() || '', y: r.y, h: r.height, pair: el.classList.contains('pair') };
    };
    window.__dObs = new MutationObserver(grab);
    window.__dObs.observe(document.body, { childList: true, subtree: true });
    grab();
  });
  await p.click('#btn-roll');
  const dHandle = await p.waitForFunction(() => window.__dSeen || null, null, { timeout: 15000 });
  const dInfo = await dHandle.jsonValue();
  await p.screenshot({ path: `${CAP_DIR}/mobile-dice-doubles.png` });
  await p.evaluate(() => window.__dObs?.disconnect());
  console.log('Persistent dice card (doubles):', dInfo);
  assert.match(dInfo.txt, /Cassiel sacó\d+/, `Dice card should show player name + total: ${dInfo.txt}`);
  assert.match(dInfo.txt, /¡Dobles!/, `Doubles roll should celebrate ¡Dobles!: ${dInfo.txt}`);
  assert(dInfo.y > 400 && dInfo.h <= 64, `Dice card should sit cleanly above dock: ${JSON.stringify(dInfo)}`);
  // Wait for walk to finish and confirm dice card eventually auto-dismisses
  await p.waitForSelector('#btn-buy, #btn-end-turn, #btn-pay-jail, #btn-resolve-debt', { timeout: 15000 });
  await p.waitForSelector('.roll-result', { state: 'detached', timeout: 8000 });
  console.log('Dice card stayed through move and auto-dismissed after resolution!');

  // 4) Force landing on tile 7 (Pregón / Chance) -> verify real protagonist Gaceta card (0 scroll)
  await seedSaveAndContinue(p, `
    const p0 = save.state.players[0];
    save.state.turnOrder = [p0.id, save.state.players[1].id];
    save.state.currentTurnIndex = 0;
    save.state.phase = 'rolling';
    p0.position = 4;
    p0.inJail = false;
    p0.doublesStreak = 0;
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
      if (Math.floor(r1 * 6) + 1 + Math.floor(r2 * 6) + 1 === 3) { chosen = s; break; }
    }
    save.rngState = chosen;
  `);
  await p.waitForSelector('#btn-roll');
  await p.click('#btn-roll');
  await p.waitForSelector('.modal-sheet.is-card-sheet .drawn-card-showcase.is-hero-card', { timeout: 20000 });
  await p.waitForTimeout(350);
  const cardInfo = await p.evaluate(() => {
    const sheet = document.querySelector('.modal-sheet.is-card-sheet');
    const body = sheet?.querySelector('.modal-body');
    const sr = sheet?.getBoundingClientRect();
    return {
      sheetH: sr?.height || 0,
      scrollH: body?.scrollHeight || 0,
      clientH: body?.clientHeight || 0,
      title: sheet?.querySelector('.dc-title')?.textContent?.trim() || '',
      effect: sheet?.querySelector('.card-effect-pill')?.textContent?.trim() || '',
      text: sheet?.querySelector('.dc-body')?.textContent?.trim() || '',
    };
  });
  console.log('Gaceta card info:', { ...cardInfo, sheetH: Math.round(cardInfo.sheetH), pct: `${((cardInfo.sheetH / 844) * 100).toFixed(1)}%` });
  assert(cardInfo.title.length > 0 && cardInfo.text.length > 0 && cardInfo.effect.length > 0, 'Gaceta card missing title/text/effect');
  assert(cardInfo.scrollH <= cardInfo.clientH + 2, `Gaceta card overflows vertically: ${cardInfo.scrollH} > ${cardInfo.clientH}`);
  await p.screenshot({ path: `${CAP_DIR}/mobile-card.png` });
  await p.click('#btn-dismiss-card');
  await p.waitForSelector('.modal-sheet.is-card-sheet', { state: 'detached', timeout: 5000 });

  // 5) Check jail & debt music themes
  await seedSaveAndContinue(p, `
    const p0 = save.state.players[0];
    save.state.turnOrder = [p0.id, save.state.players[1].id];
    save.state.currentTurnIndex = 0;
    save.state.phase = 'rolling';
    p0.position = 10;
    p0.inJail = true;
    p0.jailTurns = 0;
  `);
  await p.waitForSelector('.action-parchment.accent-jail');
  const jailTheme = await p.evaluate(() => document.documentElement.dataset.musicTheme);
  console.log('Music theme (jail):', jailTheme);
  assert.equal(jailTheme, 'celda_menor');

  await seedSaveAndContinue(p, `
    const p0 = save.state.players[0], p1 = save.state.players[1];
    save.state.turnOrder = [p0.id, p1.id];
    save.state.currentTurnIndex = 0;
    save.state.phase = 'resolving_debt';
    p0.money = 1200;
    save.state.pendingDebt = { debtorId: p0.id, creditorId: p1.id, amount: 45, reason: 'Renta', kind: 'rent', tileId: 9 };
  `);
  await p.waitForSelector('.action-parchment.debt-compact');
  const debtTheme = await p.evaluate(() => document.documentElement.dataset.musicTheme);
  console.log('Music theme (debt):', debtTheme);
  assert.equal(debtTheme, 'tension_deuda');

  await mCtx.close();
} finally {
  await mBrowser.close();
}

// ===== 2. DESKTOP 1280×800 =====
const dBrowser = await chromium.launch({ executablePath: CHROMIUM, args: ['--enable-unsafe-swiftshader'] });
try {
  const dCtx = await dBrowser.newContext({ viewport: { width: 1280, height: 800 } });
  const p = await dCtx.newPage();
  p.setDefaultTimeout(30000);
  watchErrors(p, 'desktop');

  await p.goto(BASE);
  await p.waitForSelector('#btn-start-local');
  await p.fill('#input-name', 'Manolo');
  await p.check('#shared');
  await p.click('[data-mode=classic]');
  await p.selectOption('#sel-bots', '2');
  await p.click('#btn-start-local');
  await p.waitForSelector('#btn-roll');
  assert.equal(await p.locator('#route').count(), 0, '#route strip must be removed on desktop');
  await p.waitForTimeout(450);
  await p.screenshot({ path: `${CAP_DIR}/desktop-board.png` });
  await dCtx.close();
} finally {
  await dBrowser.close();
}

assert.deepEqual(errors, [], `Console/page errors detected:\n${errors.join('\n')}`);
console.log('ALL E2E 3.8.0 CHECKS PASSED (mobile 390x844 + desktop 1280x800)');
