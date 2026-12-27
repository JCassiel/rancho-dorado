import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const base = process.env.E2E_HTTP || 'http://127.0.0.1:8787';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
const errors = [];
async function player(name, mobile) {
  const page = await browser.newPage({
    viewport: mobile ? {width:390,height:844} : {width:1280,height:800},
    isMobile:mobile, hasTouch:mobile,
  });
  page.setDefaultTimeout(150000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    // Use the game's battery-saving settings for two concurrent software WebGL contexts.
    localStorage.setItem('rancho_dorado_profile_v2', JSON.stringify({
      settings: {quality:'low', shadows:false, reducedMotion:true},
    }));
    window.WebSocket = class extends WebSocket {
      constructor(...args) {
        super(...args);
        window.room = this;
        this.addEventListener('message', e=>{
          const msg = JSON.parse(e.data);
          if(msg.type === 'STATE') window.snapshot = msg.state;
          if(msg.type === 'SESSION') window.sessions = (window.sessions || 0) + 1;
          if(msg.type === 'ERROR') throw new Error(msg.message);
        });
      }
    };
  });
  await page.goto(base);
  await page.click('#tab-online');
  await page.fill('#input-name',name);
  return page;
}
try {
  const host = await player('Pilar',true);
  await host.click('#btn-create-room');
  const code = await host.innerText('#invite-code-display');
  assert.equal(await host.inputValue('#room-rounds'),'20');
  await host.selectOption('#room-rounds','12');
  await host.waitForFunction(()=>window.snapshot.config.maxRounds === 12);
  const guest = await player('Pedro',false);
  await guest.fill('#input-join-code',code);
  await guest.click('#btn-join-room');
  await guest.waitForFunction(()=>window.snapshot?.players.length === 2);
  assert.match(await guest.innerText('.deal-note'),/12/);
  const seats = await guest.evaluate(()=>window.snapshot.players.map(p=>p.avatar));
  assert.notEqual(seats[0],seats[1]);
  await guest.evaluate(()=>window.room.close());
  await guest.waitForFunction(()=>window.sessions === 2);
  console.log(code,'390×844 creó, 1280×800 entró y reconectó',seats);
  await host.click('#btn-start-game');
  await host.waitForSelector('#btn-roll');
  await host.evaluate(()=>{
    window.originalCanvas = document.querySelector('#viewport-3d canvas');
    window.room.close();
  });
  await host.waitForFunction(()=>window.sessions === 2 && !document.body.innerText.includes('Recuperando conexión'));
  assert(await host.evaluate(()=>window.originalCanvas && window.originalCanvas === document.querySelector('#viewport-3d canvas')));
  console.log('Reconexión durante la partida sin perder el tablero');
  await host.click('#btn-roll');
  await guest.waitForFunction(()=>!!window.snapshot?.lastDice);
  const game = await guest.evaluate(()=>window.snapshot);
  console.log('Tirada',game.lastDice,'destino',game.players[0].position);
  if (game.lastCard) await host.click('#btn-dismiss-card');
  if (game.phase === 'awaiting_buy') {
    await host.click('#btn-buy');
    await guest.waitForFunction(()=>window.snapshot.players[0].stats.propertiesBought === 1);
    console.log('Compra replicada');
  }
  await host.click('#btn-end-turn');
  await guest.waitForFunction(()=>window.snapshot.phase === 'rolling');
  assert.equal(await guest.evaluate(()=>window.snapshot.currentTurnIndex),game.rolledDoubles && !game.players[0].inJail ? 0 : 1);
  assert.deepEqual(errors,[]);
  console.log('Turno sincronizado');
} finally { await browser.close(); }
