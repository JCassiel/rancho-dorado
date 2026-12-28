import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const base = process.env.E2E_HTTP || 'http://127.0.0.1:8787';
await mkdir('test-results', { recursive: true });
const errors = [];
for (const width of [390, 1280]) {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage({
      viewport: { width, height: width === 390 ? 844 : 800 },
      isMobile: width === 390, hasTouch: width === 390,
    });
    page.setDefaultTimeout(90000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (['error','assert'].includes(m.type())) errors.push(m.text()); });
    await page.addInitScript(low => {
      if (low) localStorage.setItem('rancho_dorado_profile_v2', JSON.stringify({
        settings: {quality:'low', shadows:false, reducedMotion:true},
      }));
      const get = crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues = a => a instanceof Uint32Array ? a.fill(7) : get(a);
      window.steps = [];
      document.addEventListener('rancho:step', e => window.steps.push(e.detail));
    }, process.env.LOW_POWER === '1');
    const game = () => page.evaluate(() => JSON.parse(localStorage['rancho.local.v1']).state);
    const click = async selector => {
      await page.click(selector);
      console.log(width, selector);
    };
    await page.goto(base);
    await click('[data-map=mexico]');
    await click('[data-avatar=chile]');
    await page.fill('#input-name','Pico');
    await click('#shared');
    await click('[data-mode=quick]');
    await page.selectOption('#sel-bots','1');
    await click('#btn-start-local');
    await click('#btn-roll');
    await page.waitForSelector('#btn-buy');
    assert.deepEqual((await game()).lastDice, [4,1]);
    assert.equal(await page.locator('#route').count(), 0);
    assert.match(await page.innerText('.action-parchment.buy-compact'), /Ruta Los Adobes/);
    assert.match(await page.innerText('.purchase-quote'), /1075/);
    assert.match(await page.innerText('.purchase-quote'), /35/);
    await page.screenshot({path: 'test-results/buy-'+width+'.png'});
    await click('#btn-buy');
    assert.equal((await game()).properties[5].ownerId, (await game()).players[0].id);
    await click('#btn-end-turn');
    await click('#ready');
    await click('#btn-roll');
    await page.waitForSelector('#btn-end-turn');
    const state = await game();
    assert.deepEqual(state.lastDice,[3,2]);
    assert.deepEqual(state.players.map(p=>p.position),[5,5]);
    assert.equal(state.players[0].stats.rentCollected,35);
    assert.equal(state.players[1].stats.rentPaid,35);
    const steps = await page.evaluate(()=>window.steps);
    assert.deepEqual(steps.map(s=>s.id),[1,2,3,4,5,1,2,3,4,5]);
    assert(steps.every(s=>s.error < 1e-5));
    console.log(width, 'renta 35, error máximo', Math.max(...steps.map(s=>s.error)));
    await click('#tab-trade');
    await page.fill('#trade-offer-money','210');
    await page.check('[name=reqTiles][value="5"]');
    await click('#trade-form button[type=submit]');
    await click('#ready');
    await click('#btn-open-trade-detail');
    await click('#btn-counter');
    assert(await page.isChecked('[name=offerTiles][value="5"]'));
    assert.equal(await page.inputValue('#trade-req-money'),'210');
    await page.fill('#trade-req-money','225');
    await page.screenshot({path:'test-results/deal-'+width+'.png'});
    await click('#trade-form button[type=submit]');
    await click('#ready');
    await click('#btn-accept-trade');
    const result = await game();
    assert.equal(result.properties[5].ownerId, result.players[1].id);
    assert.deepEqual(result.players.map(p=>p.money),[1335,940]);
    await click('#btn-end-turn');
    await click('#ready');
    await page.waitForSelector('#btn-roll');
    assert.equal((await game()).roundNumber,2);
    assert.deepEqual(errors,[]);
    await page.close();
  } finally { await browser.close(); }
}
