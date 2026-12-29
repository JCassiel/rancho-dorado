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
      deviceScaleFactor: mobile ? 2 : 1,
      reducedMotion: 'reduce',
    });
    page.setDefaultTimeout(60000);
    const errors = [];
    page.on('pageerror', e=>errors.push(e.message));
    await page.goto(process.env.E2E_HTTP || 'http://127.0.0.1:8787');
    if (width===390) await page.click('[data-map=mexico]');
    await page.waitForSelector(".brand-copy h1");
    if(width===390) await page.screenshot({path: output+"/titulo.png"});
    await page.fill('#input-name','Alejandra Guadalupe Del Valle');
    await page.click('#btn-start-local');
    const shot = async name => {
      await page.waitForTimeout(1500);
      await page.screenshot({path: output+'/'+name+'-'+width+'.png'});
    };
    await page.click('#btn-cam-reset');
    await shot('plaza');
    // Tap the workshop roof, one pitch above the station, in the full map.
    const [x,y] = width===360 ? [28,311] : width===390 ? [30,358] : [80,329];
    if (mobile) await page.touchscreen.tap(x,y);
    else await page.mouse.click(x,y);
    const inspector = page.locator('.tile-inspector');
    await inspector.waitFor({timeout:15000});
    assert.match(await page.locator('#btn-close-modal').locator('..').innerText(),
      width===390 ? /Refaccionaria “La Bujía”/ : /Herrería “El Yunque Bravo”/);
    console.log(width,'selección correcta');
    await page.click('#btn-close-modal');
    await page.click('#btn-cam-follow');
    await shot('inicio');
    await page.click('#trail');
    await shot('paseo-plaza');
    assert.deepEqual(errors,[]);
    await page.close();
  }
} finally { await browser.close(); }
