import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
const output = process.env.CAPTURES || 'test-results';
await mkdir(output, { recursive: true });
try {
  for (const width of [360, 390, 1280]) {
    const mobile = width <= 390;
    const page = await browser.newPage({
      viewport: { width, height: width===360 ? 740 : mobile ? 844 : 800 },
      isMobile: mobile,
      hasTouch: mobile,
      deviceScaleFactor: width===390 ? 2 : 1,
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (['error', 'assert'].includes(m.type())) errors.push(m.text());
    });
    page.setDefaultTimeout(90000);
    await page.addInitScript(() => {
      const get = crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues = (a) => (a instanceof Uint32Array ? a.fill(21393250) : get(a));
      window.steps = [];
      window.coins = 0;
      window.bills = new Set();
      new MutationObserver(() => {
        const bill = document.querySelector('.receipt');
        if (bill) window.bills.add(bill.innerText);
        window.coins = Math.max(window.coins, document.querySelectorAll('.edge-flash i').length);
      }).observe(document, { childList: true, subtree: true });
      addEventListener('rancho:step', (e) => window.steps.push(e.detail));
      window.channels = [];
      window.AudioContext = class extends AudioContext {
        createGain() {
          const gain = super.createGain();
          if (channels.length < 3) {
            const analyser = this.createAnalyser();
            // Retain ~700 ms of audio: software WebGL may delay the timer
            // beyond an entire 65 ms footstep, especially on the larger canvas.
            analyser.fftSize = 32768;
            gain.connect(analyser);
            channels.push(analyser);
          }
          return gain;
        }
      };
      window.peaks = [0, 0, 0];
      const samples = new Float32Array(32768);
      setInterval(
        () =>
          channels.forEach((node, i) => {
            node.getFloatTimeDomainData(samples);
            let peak = peaks[i];
            for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
            peaks[i] = peak;
          }),
        50,
      );
    });
    await page.goto(process.env.E2E_HTTP || 'http://127.0.0.1:8787');
    assert.equal(await page.evaluate(() => channels.length), 0);
    await page.click('[data-map=mexico]');
    await page.fill('#input-name', 'Luna');
    await page.click('[data-avatar=' + (mobile ? 'doctor' : 'bici') + ']');
    await page.click('#shared');
    await page.click('[data-mode=quick]');
    await page.selectOption('#sel-bots', '1');
    await page.click('#btn-start-local');
    await page.click('#btn-roll');
    await page.waitForSelector('#btn-buy');
    await page.waitForTimeout(3200);
    await page.screenshot({ path: output + '/barrio-' + width + '.png' });
    const data = await page.evaluate(() => ({
      steps,
      peaks,
      state: JSON.parse(localStorage['rancho.local.v1']).state,
    }));
    console.log(width, data.steps, data.peaks);
    assert.equal(data.state.config.map, 'mexico');
    assert.equal(data.state.players[0].position, 9);
    assert.deepEqual(
      data.steps.map((s) => s.id),
      [1, 2, 3, 4, 5, 6, 7, 8, 9],
    );
    assert(data.steps.every((s) => s.error < 0.00001));
    assert(data.peaks.every((p) => p > 0.0001));
    assert.match(await page.locator('body').innerText(), /Papelería Domingo Noche/i);
    assert.match(await page.innerText('.ap-title'), /Papelería Domingo Noche/);
    assert.equal(await page.textContent('.ap-title .group-seal'),'◆');
    await page.click('#btn-buy');
    await page.waitForTimeout(450);
    await page.screenshot({ path: output + '/compra-' + width + '.png' });
    await page.waitForFunction(() => Array.from(window.bills).some(b => b.includes('$1155')));
    const bills = await page.evaluate(() => Array.from(window.bills));
    assert(bills.some(b => b.includes('Papelería Domingo Noche') && b.includes('$120') && b.includes('$1080')));
    assert(bills.some(b => b.includes('$75') && b.includes('$1155')));
    await page.waitForSelector('#btn-end-turn');
    assert.equal(
      await page.evaluate(() => JSON.parse(localStorage['rancho.local.v1']).state.players[0].money),
      1155,
    );
    assert.equal(await page.evaluate(() => window.coins), 14);
    await page.click('#btn-hud-mute');
    await page.waitForTimeout(600);
    assert.equal(
      await page.evaluate(() => JSON.parse(localStorage.rancho_dorado_profile_v2).settings.muted),
      true,
    );
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
