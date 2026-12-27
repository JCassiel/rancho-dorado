import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: Number(process.env.DPR || 1),
});
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
page.setDefaultTimeout(120000);
const directory = process.env.CAPTURES || 'test-results';
await mkdir(directory, { recursive: true });
const shot = async (name) => {
  await page.waitForTimeout(4200);
  await page.screenshot({ path: directory + '/' + name + '.png' });
};
const click = async (selector) => {
  console.log(selector);
  await page.locator(selector).first().click();
};
const game = () => page.evaluate(() => JSON.parse(localStorage['rancho.local.v1']).state);
const profile = () => page.evaluate(() => JSON.parse(localStorage.rancho_dorado_profile_v2));
try {
  // Fix only the initial 32-bit game seed. Player identifiers still use the browser RNG.
  await page.addInitScript(() => {
    const get = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = (a) => (a instanceof Uint32Array ? a.fill(21393250) : get(a));
  });
  await page.goto(process.env.E2E_HTTP || 'http://127.0.0.1:8787');
  await page.fill('#input-name', 'Alejandra Guadalupe Del Valle');
  await click('#shared');
  await click('[data-mode=quick]');
  await page.selectOption('#sel-bots', '1');
  await click('#btn-start-local');
  let state = await game();
  assert.equal(state.players.length, 2);
  assert.equal(state.players[0].name, 'Alejandra Guadalupe Del Valle');
  assert.equal(state.properties[3].ownerId, state.players[0].id);
  await shot('valle');
  await click('#trail');
  assert.equal(await page.getAttribute('#trail','aria-pressed'), 'true');
  await shot('paseo');
  await click('#trail');
  assert.equal(await page.getAttribute('#trail','aria-pressed'), 'false');
  await click('#tab-players');
  await click('details.portfolio:nth-of-type(2) summary');
  await click('[data-trade-owner]');
  assert.equal(await page.inputValue('#trade-partner'),state.players[1].id);
  await click('#btn-close-modal');
  await click('#btn-roll');
  await page.waitForSelector('#btn-buy');
  assert.equal((await game()).players[0].position, 9);
  await shot('arroyo');
  await click('#btn-buy');
  assert.equal((await game()).players[0].stats.propertiesBought, 3);
  await click('#tab-props');
  await click('[data-inspect="3"]');
  await shot("propiedad");
  await click('[data-build="3"]');
  assert.equal((await game()).properties[3].level, 1);
  await click('#btn-close-modal');
  await click('#btn-end-turn');
  await click('#ready');
  await click('#btn-roll');
  await page.waitForSelector('#btn-end-turn');
  state = await game();
  assert.equal(state.players[0].stats.rentCollected, 32);
  assert.equal(state.players[1].stats.rentPaid, 32);
  await shot('trigal');
  await click('#btn-end-turn');
  await click('#ready');
  await click('#btn-roll');
  await page.waitForSelector('#btn-dismiss-card');
  assert.equal((await game()).lastCard.card.title, 'Herradura Nueva');
  await click('#btn-dismiss-card');
  await click('#btn-hud-settings');
  await click('#btn-open-ach-from-set');
  await click('[data-dice="1"]');
  assert((await profile()).unlockedAchievements.includes('first_build'));
  state = await game();
  await page.reload();
  await click('#continue-local');
  assert.equal((await profile()).dice, 1);
  assert.deepEqual((await game()).properties, state.properties);
  assert.equal((await game()).turnNumber, state.turnNumber);
  assert.deepEqual(errors, []);
  console.log('Partida móvil verificada');
} finally {
  if (errors.length) console.error(errors);
  await browser.close();
}
