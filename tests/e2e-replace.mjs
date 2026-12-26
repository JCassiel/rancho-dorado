import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

await mkdir('test-results', { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({
    viewport: { width: 360, height: 740 },
    isMobile: true,
    hasTouch: true,
  });
  page.setDefaultTimeout(120000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('dialog', async dialog => {
    errors.push('Unexpected browser dialog: ' + dialog.type());
    await dialog.dismiss();
  });
  const fullName = 'Alejandra Guadalupe Del Valle';
  const saved = () => page.evaluate(() => JSON.parse(localStorage['rancho.local.v1']).state);
  const enter = () => page.tap('#btn-start-local');
  const choose = value => page.tap(`.save-choice button[value="${value}"]`);
  await page.goto(process.env.E2E_HTTP || 'http://127.0.0.1:8787');
  await page.fill('#input-name', 'Elena');
  await enter();
  assert.equal(await page.textContent('.htb-name'), 'Elena');
  const original = await saved();

  await page.reload();
  await page.fill('#input-name', fullName);
  await enter();
  await page.waitForSelector('.save-choice[open]');
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/reemplazar.png' });
  await choose('cancel');
  await page.waitForSelector('.save-choice', { state: 'detached' });
  assert.equal(await page.inputValue('#input-name'), fullName);
  assert.deepEqual(await saved(), original);

  await enter();
  await choose('continue');
  assert.equal(await page.textContent('.htb-name'), 'Elena');
  assert.equal((await saved()).players[0].id, original.players[0].id);

  await page.reload();
  await page.fill('#input-name', fullName);
  await enter();
  await choose('replace');
  assert.equal(await page.textContent('.htb-name'), fullName);
  const fresh = await saved();
  assert.notEqual(fresh.players[0].id, original.players[0].id);
  assert.equal(fresh.players[0].name, fullName);
  await page.screenshot({ path: 'test-results/nueva-partida.png' });
  assert.deepEqual(errors, []);
  console.log('Guardado previo: cancelar, continuar y reemplazar verificados');
} finally {
  await browser.close();
}
