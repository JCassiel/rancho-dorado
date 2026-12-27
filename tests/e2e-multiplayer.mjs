import assert from 'node:assert/strict';
import WebSocket from 'ws';

const BASE_HTTP = process.env.E2E_HTTP || 'http://127.0.0.1:8787';
const BASE_WS = process.env.E2E_WS || 'ws://127.0.0.1:8787';

function createClient(code) {
  const ws = new WebSocket(`${BASE_WS}/ws/${code}`);
  let session = null;
  let lastState = null;
  let lastError = null;
  const waiters = [];

  function notify() {
    while (waiters.length > 0) {
      const w = waiters.shift();
      w();
    }
  }

  ws.on('message', (raw) => {
    const msg = JSON.parse(String(raw));
    if (msg.type === 'SESSION') session = msg;
    if (msg.type === 'STATE') lastState = msg.state;
    if (msg.type === 'ERROR') lastError = msg.message;
    notify();
  });

  async function waitOpen() {
    if (ws.readyState === WebSocket.OPEN) return;
    await new Promise((resolve, reject) => {
      ws.once('open', resolve);
      ws.once('error', reject);
    });
  }

  async function waitFor(predicate, label, timeoutMs = 6000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (predicate({ session, state: lastState, error: lastError })) return;
      await new Promise((r) => {
        const t = setTimeout(r, 150);
        waiters.push(() => {
          clearTimeout(t);
          r();
        });
      });
    }
    throw new Error(`Timeout waiting for ${label}. Last phase=${lastState?.phase} error=${lastError}`);
  }

  function send(msg) {
    ws.send(JSON.stringify(msg));
  }

  function close() {
    ws.close();
  }

  return {
    get session() {
      return session;
    },
    get state() {
      return lastState;
    },
    waitOpen,
    waitFor,
    send,
    close,
  };
}

async function run() {
  const city = process.env.E2E_MAP === 'mexico';
  console.log('1) Checking /api/health...');
  const h = await fetch(`${BASE_HTTP}/api/health`).then((r) => r.json());
  assert.equal(h.ok, true);

  console.log('2) Creating room via POST /api/rooms...');
  const created = await fetch(`${BASE_HTTP}/api/rooms`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: city ? JSON.stringify({ config: { mode: 'online', map: 'mexico' } }) : undefined,
  }).then((r) => r.json());
  assert.ok(created.code && created.code.length === 5, `Unexpected room code: ${JSON.stringify(created)}`);
  console.log(`   Room created: ${created.code}`);

  console.log('3) Connecting Client 1 (host) and Client 2...');
  let c1 = createClient(created.code);
  const c2 = createClient(created.code);
  await Promise.all([c1.waitOpen(), c2.waitOpen()]);

  c1.send({ type: 'JOIN', name: 'Lupita', avatar: city ? 'doctor' : 'fox' });
  await c1.waitFor((x) => x.session && x.state?.players.length === 1, 'c1 join');

  c2.send({ type: 'JOIN', name: 'Mateo', avatar: city ? 'bici' : 'cow' });
  await c2.waitFor((x) => x.session && x.state?.players.length === 2, 'c2 join');
  await c1.waitFor((x) => x.state?.players.length === 2, 'c1 sees c2');

  console.log('4) Host starting game...');
  c1.send({ type: 'START_GAME' });
  await c1.waitFor((x) => x.state?.phase === 'rolling', 'c1 rolling');
  await c2.waitFor((x) => x.state?.phase === 'rolling', 'c2 rolling');

  for (const client of [c1, c2]) {
    assert.equal(client.state.config.map, city ? 'mexico' : 'valle');
    assert.equal(client.state.players[0].avatar, city ? 'doctor' : 'fox');
  }

  console.log('Negotiating and reconnecting with a pending counteroffer...');
  const terms = { toId: c2.session.playerId, offerMoney: 15, requestMoney: 0,
    offerTiles: [], requestTiles: [], offerJailCards: 0, requestJailCards: 0 };
  c1.send({ type: 'PROPOSE_TRADE', offer: terms });
  await c2.waitFor(x => x.state?.pendingTrade, 'offer');
  const first = c2.state.pendingTrade.id;
  c2.send({ type: 'COUNTER_TRADE', tradeId: first,
    offer: { ...terms, toId: c1.session.playerId, offerMoney: 0, requestMoney: 20 } });
  await c1.waitFor(x => x.state?.pendingTrade?.fromId === c2.session.playerId, 'counter');
  const counter = c1.state.pendingTrade.id;
  assert.notEqual(first, counter);
  const host = c1.session;
  c1.close();
  await c2.waitFor(x => !x.state.players[0].connected, 'host offline');
  c1 = createClient(created.code);
  await c1.waitOpen();
  c1.send({ type: 'RECONNECT', playerId: host.playerId, sessionToken: host.sessionToken });
  await c1.waitFor(x => x.state?.pendingTrade?.id === counter, 'restored terms');
  c1.send({ type: 'ACCEPT_TRADE', tradeId: counter });
  for (const client of [c1, c2]) {
    await client.waitFor(x => x.state?.players[0].stats.tradesCompleted === 1, 'deal');
    assert.deepEqual(client.state.players.map(p => p.money), [1480, 1520]);
    assert.deepEqual(client.state.chanceDeck, []);
    assert.equal(client.state.pendingTrade, null);
  }

  console.log('5) Client 1 rolling dice...');
  c1.send({ type: 'ROLL_DICE' });
  await c1.waitFor((x) => x.state?.lastDice !== null, 'c1 dice result');
  await c2.waitFor((x) => x.state?.lastDice !== null, 'c2 synced dice');

  const phaseAfterRoll = c1.state.phase;
  console.log(
    `   After roll phase=${phaseAfterRoll}, dice=${c1.state.lastDice}, pos=${c1.state.players[0].position}`,
  );

  if (phaseAfterRoll === 'awaiting_buy') {
    c1.send({ type: 'BUY_PROPERTY' });
    await c1.waitFor((x) => x.state?.phase === 'turn_end', 'c1 buy property');
    console.log('   Client 1 bought property successfully.');
  }

  if (c1.state.phase === 'turn_end') {
    c1.send({ type: 'END_TURN' });
    await c1.waitFor((x) => x.state?.phase === 'rolling', 'c1 end turn');
  }

  console.log('6) Testing Client 2 disconnect & reconnect...');
  const savedP2Id = c2.session.playerId;
  const savedP2Tok = c2.session.sessionToken;
  c2.close();
  await c1.waitFor(
    (x) => x.state?.players.find((p) => p.id === savedP2Id)?.connected === false,
    'c1 sees c2 disconnected',
  );

  const c2Rec = createClient(created.code);
  await c2Rec.waitOpen();
  c2Rec.send({ type: 'RECONNECT', playerId: savedP2Id, sessionToken: savedP2Tok });
  await c2Rec.waitFor(
    (x) =>
      x.session?.playerId === savedP2Id &&
      x.state?.players.find((p) => p.id === savedP2Id)?.connected === true,
    'c2 reconnected',
  );
  console.log('   Client 2 reconnected cleanly with preserved identity and state.');

  c1.close();
  c2Rec.close();
  console.log('✅ E2E multiplayer verification PASSED!');
}

run().catch((err) => {
  console.error('❌ E2E failed:', err);
  process.exit(1);
});
