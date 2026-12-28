import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const BASE = process.env.E2E_HTTP || 'http://127.0.0.1:8787';
const CHROMIUM = process.env.CHROMIUM_PATH || '/usr/bin/google-chrome';
const CAP_DIR = 'test-results/371';

await mkdir(CAP_DIR, { recursive: true });
const errors = [];

const overlapArea = (a, b) => {
  if (!a || !b) return 0;
  const x = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x));
  const y = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
  return x * y;
};

async function runViewport(label, viewport, isMobile, shotName) {
  const browser = await chromium.launch({
    executablePath: CHROMIUM,
    args: ['--enable-unsafe-swiftshader'],
  });
  try {
    const ctx = await browser.newContext({ viewport, isMobile, hasTouch: isMobile });
    const p = await ctx.newPage();
    p.setDefaultTimeout(30000);
    p.on('pageerror', (e) => errors.push(`[${label}:pageerror] ${e.message}`));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(`[${label}:console] ${m.text()}`);
    });

    await p.goto(BASE);
    assert.equal(await p.getAttribute('meta[name=app-version]', 'content'), '3.8.0');
    await p.waitForSelector('#btn-start-local');
    await p.click('[data-map=mexico]');
    await p.click('[data-avatar=chile]');
    await p.fill('#input-name', 'Granjero');
    await p.click('#shared');
    await p.click('[data-mode=quick]');
    await p.selectOption('#sel-bots', '1');
    await p.click('#btn-start-local');
    await p.waitForSelector('#btn-roll');
    await p.waitForSelector('.game-notices .street-chip');

    // Verify Barrio del Comal chip is visible in live DOM
    const chipText = (await p.innerText('.game-notices .street-chip')).replace(/\s+/g, ' ').trim();
    assert.match(chipText, /Barrio del Comal/, `Expected Barrio del Comal chip, got: ${chipText}`);

    // Start observing #dice-layer .roll-result as soon as roll triggers
    await p.evaluate(() => {
      // Inject a live toast matching real app toast styling to force exact coincidence
      let tl = document.body.querySelector(':scope > #toast-layer');
      if (!tl) {
        tl = document.createElement('div');
        tl.id = 'toast-layer';
        document.body.appendChild(tl);
      }
      tl.innerHTML = '';
      const t = document.createElement('div');
      t.className = 'toast toast-good';
      t.role = 'status';
      t.textContent = 'Barrio del Comal · ◆◇◇ +$75';
      tl.appendChild(t);

      window.__ovObs?.disconnect();
      window.__ov = null;
      const grab = () => {
        const rr = document.querySelector('#dice-layer .roll-result');
        if (!rr) return;
        const r = rr.getBoundingClientRect();
        if (r.height <= 0) return;
        const diceLayer = document.getElementById('dice-layer');
        const toastLayer = document.getElementById('toast-layer');
        const toast = document.querySelector('#toast-layer .toast');
        const chip = document.querySelector('.game-notices .street-chip');
        const dock = document.querySelector('.hud-dock-wrap');
        const faces = Array.from(rr.querySelectorAll('.die-face')).map((el) => Number(el.textContent?.trim()));
        const total = Number(rr.querySelector('.rr-total')?.textContent?.trim());
        const rect = (el) => {
          if (!el) return null;
          const b = el.getBoundingClientRect();
          return { x: b.x, y: b.y, width: b.width, height: b.height };
        };
        window.__ov = {
          diceZ: Number(getComputedStyle(diceLayer).zIndex || 0),
          toastZ: Number(getComputedStyle(toastLayer).zIndex || 0),
          faces,
          total,
          text: rr.textContent?.replace(/\s+/g, ' ').trim() || '',
          rollRect: rect(rr),
          chipRect: rect(chip),
          toastRect: rect(toast),
          dockRect: rect(dock),
        };
      };
      window.__ovObs = new MutationObserver(grab);
      window.__ovObs.observe(document.body, { childList: true, subtree: true });
      grab();
    });

    await p.click('#btn-roll');
    const ovHandle = await p.waitForFunction(() => window.__ov || null, null, { timeout: 15000 });
    const ov = await ovHandle.jsonValue();
    await p.waitForTimeout(350);
    await p.screenshot({ path: `${CAP_DIR}/${shotName}` });
    await p.evaluate(() => window.__ovObs?.disconnect());

    const ovChip = overlapArea(ov.rollRect, ov.chipRect);
    const ovToast = overlapArea(ov.rollRect, ov.toastRect);
    const ovDock = overlapArea(ov.rollRect, ov.dockRect);

    console.log(`[${label}] chip="${chipText}" z(${ov.diceZ} vs ${ov.toastZ}) faces=${ov.faces.join('+')} total=${ov.total} text="${ov.text}"`);
    console.log(`[${label}] rects roll=${JSON.stringify(ov.rollRect)} overlap(chip=${ovChip}, toast=${ovToast}, dock=${ovDock})`);

    assert(ov.diceZ > ov.toastZ, `[${label}] #dice-layer z-index (${ov.diceZ}) must be > #toast-layer (${ov.toastZ})`);
    assert.equal(ov.faces.length, 2, `[${label}] Must render 2 die faces`);
    assert.equal(ov.total, ov.faces[0] + ov.faces[1], `[${label}] Total (${ov.total}) must equal sum of faces (${ov.faces})`);
    assert.equal(ovChip, 0, `[${label}] .roll-result overlapped .street-chip by ${ovChip}px²`);
    assert.equal(ovToast, 0, `[${label}] .roll-result overlapped .toast by ${ovToast}px²`);
    assert.equal(ovDock, 0, `[${label}] .roll-result overlapped .hud-dock-wrap by ${ovDock}px²`);

    // Confirm it stays through move and auto-dismisses after resolution
    await p.waitForSelector('#btn-buy, #btn-end-turn, #btn-pay-jail, #btn-resolve-debt', { timeout: 15000 });
    await p.waitForSelector('.roll-result', { state: 'detached', timeout: 8000 });
    await ctx.close();
  } finally {
    await browser.close();
  }
}

await runViewport('mobile-390x844', { width: 390, height: 844 }, true, 'mobile-dice-comal-overlap.png');
await runViewport('desktop-1280x800', { width: 1280, height: 800 }, false, 'desktop-dice-comal-overlap.png');

assert.deepEqual(errors, [], `Console/page errors detected:\n${errors.join('\n')}`);
console.log('ALL E2E 3.8.0 DICE NON-OVERLAP CHECKS PASSED!');
