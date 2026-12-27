import { expect, it } from 'vitest';
import { dispatchAction, findPendingBotId } from '../src/shared/actions';
import { decideBotAction } from '../src/shared/bots';
import {
  addOrReconnectPlayer, addBotPlayer, createInitialState, startGame, resolveAuction,
} from '../src/shared/engine';
import { mulberry32 } from '../src/shared/rng';
import type { MapId } from '../src/shared/types';

function play(map: MapId, maxRounds: number, seed: number) {
  const rng = mulberry32(seed);
  const initial = createInitialState('SIM', rng, {mode:'online', map, maxRounds});
  const host = addOrReconnectPlayer(initial, {name:'Eva', avatar:map === 'valle' ? 'fox' : 'chile'});
  const id = host.session!.playerId;
  let state = host.state;
  for (const level of ['easy','medium','hard'] as const) {
    state = addBotPlayer(state, id, level).state;
  }
  state = startGame(state, id, rng).state;
  // Automate the human seat with the default difficulty.
  state.players[0].isBot = true;
  let actions = 0;
  while (state.phase !== 'finished' && ++actions < 2000) {
    const actor = findPendingBotId(state);
    if (!actor && state.phase === 'auction') {
      state = resolveAuction(state).state;
      continue;
    }
    if (!actor) throw new Error(`No hay jugador en ${state.phase} (semilla ${seed})`);
    const message = decideBotAction(state, actor, rng);
    if (!message) throw new Error(`Sin decisión en ${state.phase} (semilla ${seed})`);
    const result = dispatchAction(state, actor, message, rng);
    if (!result || result.error) throw new Error(`${seed} · ${message.type} · ${result?.error}`);
    state = result.state;
  }
  expect(state.phase).toBe('finished');
  expect(state.winnerId).toBeTruthy();
  expect(state.roundNumber).toBeLessThanOrEqual(maxRounds);
  expect(state.players.every(p => Number.isSafeInteger(p.money) && p.money >= 0)).toBe(true);
  return state.players.reduce((sum, p) => sum + p.stats.auctionsWon, 0);
}

for (const map of ['valle','mexico'] as const) {
  it.each([12,20,30])(`${map} termina ocho mesas de %i rondas con cuatro jugadores`, maxRounds => {
    let auctions = 0;
    for (let seed = 1; seed <= 8; seed++) auctions += play(map, maxRounds, seed);
    console.log(map, maxRounds, 'rondas · subastas con ganador', auctions);
  }, 30000);
}
