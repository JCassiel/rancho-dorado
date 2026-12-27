import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage();
  let requests = [];
  let pings = 0;
  page.on('request', req => requests.push(new URL(req.url()).pathname));
  page.on('websocket', ws => {
    requests.push('/ws/');
    ws.on('framesent', frame => {
      if (JSON.parse(frame.payload).type === 'PING') pings++;
    });
  });
  async function measure(label) {
    await page.waitForTimeout(60000);
    console.log(label, requests, { pings });
    assert(!requests.includes('/api/cuenta'));
    requests = [];
    pings = 0;
  }
  assert.equal((await page.goto(process.env.E2E_HTTP || 'http://127.0.0.1:8787')).status(), 200);
  await measure('lobby');
  await page.click('#tab-online');
  await page.fill('#input-name', 'Prueba');
  await page.click('#btn-create-room');
  await page.waitForSelector('#btn-add-bot-online');
  await measure('sala');
  await page.click('#btn-add-bot-online');
  await page.click('#btn-start-game');
  await page.waitForSelector('#btn-roll', {state:'attached'});
  await measure('partida');
} finally {
  await browser.close();
}
