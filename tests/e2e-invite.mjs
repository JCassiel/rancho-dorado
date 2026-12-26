import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({
    viewport: { width: 360, height: 740 },
    permissions: ['clipboard-write','clipboard-read'],
    reducedMotion: 'reduce',
  });
  page.setDefaultTimeout(120000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => {
    window.WebSocket = class extends WebSocket {
      constructor(...args) {
        super(...args);
        if (!this.url.includes('/ws/')) return;
        window.roomSocket = this;
        this.addEventListener('message', event => {
          if (JSON.parse(event.data).type === 'SESSION') window.sessions = (window.sessions ?? 0) + 1;
        });
      }
    };
  });
  await page.goto(process.env.E2E_HTTP || 'http://127.0.0.1:8787');
  await page.click('#tab-online');
  await page.fill('#input-name','MaximilianoDelMarX');
  await page.click('#btn-create-room');
  const code = await page.textContent('#invite-code-display');
  const identity = () => page.evaluate(() => JSON.parse(localStorage.rancho_dorado_session_v1).playerId);
  const id = await identity();
  await page.evaluate(() => {
    window.roomSocket.close();
  });
  await page.waitForFunction(() => window.sessions >= 2);
  await page.click('#btn-add-bot-online');
  await page.click('#btn-start-game');
  assert.equal(await identity(),id);
  assert.equal(await page.textContent('.htb-name'),'MaximilianoDelMarX');
  await page.click('#btn-hud-settings');
  assert.equal(await page.textContent('.invite strong'),'Sala '+code);
  await page.click('#invite-copy');
  await page.waitForFunction(expected => navigator.clipboard.readText().then(text=>text===expected),code);
  assert.deepEqual(errors,[]);
  console.log('Reconexión, nombre y código de sala verificados');
} finally {
  await browser.close();
}
