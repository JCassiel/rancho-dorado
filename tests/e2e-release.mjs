import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const dir = process.env.CAPTURES || 'test-results/release';
  await mkdir(dir, {recursive:true});
  const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  page.setDefaultTimeout(150000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', e => { if(e.type()==='error') errors.push(e.text()); });
  await page.addInitScript(() => {
    const get = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = a => a instanceof Uint32Array ? a.fill(21393250) : get(a);
  });
  const shot = async name => {
    await page.waitForTimeout(2500);
    await page.screenshot({path:dir+'/'+name+'.png'});
    console.log(name);
  };
  await page.goto(process.env.E2E_HTTP || 'http://127.0.0.1:8787');
  assert.equal(await page.getAttribute('meta[name=app-version]','content'),'3.5.1');
  await page.click('[data-map=mexico]');
  await page.click('[data-avatar=chile]');
  await page.fill('#input-name','Pico');
  assert.match(await page.locator('.brand-copy h1').innerText(),/Rancho Bravío/);
  assert.match(await page.locator('.brand-copy h1').evaluate(h=>getComputedStyle(h).animationName),/destello/);
  await page.evaluate(()=>{document.activeElement.blur();document.querySelectorAll("*").forEach(el=>{if(el.scrollTop) el.scrollTop=0;});});
  await shot('titulo');
  await page.click('#shared');
  await page.click('[data-mode=quick]');
  await page.selectOption('#sel-bots','1');
  await page.click('#btn-start-local');
  await page.waitForSelector('#btn-roll');
  assert.equal(await page.locator('#route button').count(),40);
  assert.match(await page.innerText('#route [aria-current]'),/Salida/);
  await shot('movil');
  await page.click('#trail');
  await shot('camara');
  await page.click('#btn-roll');
  await page.waitForSelector('#btn-buy');
  assert.match(await page.innerText('.ap-title'),/Taquería El Comal Rojo/);
  assert.match(await page.innerText('#route [aria-current]'),/Taquería El Comal Rojo/);
  assert.match(await page.innerText('.ap-sub'),/Saldo \$1155/);
  await shot('compra');
  await page.click('#btn-buy');
  await page.waitForSelector('#btn-end-turn');
  await page.setViewportSize({width:1280,height:800});
  await page.click('#btn-cam-reset');
  await page.locator('.receipt').waitFor({state:'hidden'});
  const canvas = await page.locator('#viewport-3d').boundingBox();
  const panel = await page.locator('#hud-layer').boundingBox();
  assert(canvas.width >= 800 && canvas.width <= panel.x);
  await shot('escritorio');
  assert.deepEqual(errors,[]);
} finally {await browser.close()}
