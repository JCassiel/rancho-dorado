import { describe, expect, it } from 'vitest';
import { JAIL_FINE, JAIL_TILE_ID, PASS_START_REWARD, STARTING_MONEY } from '../src/shared/board';
import {
  addOrReconnectPlayer,
  buildImprovement,
  buyProperty,
  calculateRent,
  createInitialState,
  declareBankruptcy,
  declineProperty,
  endTurn,
  markPlayerDisconnected,
  mortgageProperty,
  passAuction,
  payJailFine,
  placeBid,
  reconnectPlayer,
  rollDice,
  sanitizeStateForClient,
  sellImprovement,
  startGame,
  unmortgageProperty,
  useJailCard,
} from '../src/shared/engine';

function makeRng(seq: number[]): () => number {
  let i = 0;
  return () => {
    const val = seq[i % seq.length];
    i += 1;
    return val;
  };
}

function setupTwoPlayerGame() {
  let state = createInitialState('TEST1');
  const p1 = addOrReconnectPlayer(state, { name: 'Lupita', avatar: 'fox' });
  state = p1.state;
  const p2 = addOrReconnectPlayer(state, { name: 'Mateo', avatar: 'cow' });
  state = p2.state;
  const started = startGame(state, p1.session!.playerId, makeRng([0.1, 0.2]));
  return {
    state: started.state,
    p1: p1.session!,
    p2: p2.session!,
  };
}

describe('Rancho Dorado game engine', () => {
  it('enforces 2-6 player lobby limits and reconnection preserves identity', () => {
    let state = createInitialState('ABCDE');
    const j1 = addOrReconnectPlayer(state, { name: 'Ana', avatar: 'fox' });
    state = j1.state;
    const failStart = startGame(state, j1.session!.playerId);
    expect(failStart.error).toBeDefined();

    const j2 = addOrReconnectPlayer(state, { name: 'Beto', avatar: 'cow' });
    state = j2.state;
    state = startGame(state, j1.session!.playerId).state;

    // Cannot join as new player mid-game
    const late = addOrReconnectPlayer(state, { name: 'Caro', avatar: 'bee' });
    expect(late.error).toBeDefined();

    // Disconnect and reconnect preserves state
    state = markPlayerDisconnected(state, j2.session!.playerId).state;
    expect(state.players[1].connected).toBe(false);
    const rec = reconnectPlayer(state, j2.session!.playerId, j2.session!.sessionToken);
    expect(rec.error).toBeUndefined();
    expect(rec.state.players[1].connected).toBe(true);
    expect(rec.state.players[1].money).toBe(STARTING_MONEY);

    // Sanitize strips tokens
    const clean = sanitizeStateForClient(rec.state);
    expect(clean.players.every((p) => p.sessionToken === undefined)).toBe(true);
  });

  it('handles dice rolls, passing Plaza del Sol, and 3 consecutive doubles to El Corral', () => {
    let { state, p1 } = setupTwoPlayerGame();

    // Roll 1 + 2 = 3 (Parcela de Calabazas, unowned)
    const r1 = rollDice(state, p1.playerId, makeRng([0.0, 0.25]));
    expect(r1.state.lastDice).toEqual([1, 2]);
    expect(r1.state.players[0].position).toBe(3);
    expect(r1.state.phase).toBe('awaiting_buy');

    // Three doubles in a row sends player to jail
    state.players[0].position = 1;
    state.phase = 'rolling';
    state = rollDice(state, p1.playerId, makeRng([0.0, 0.0])).state; // 1+1=2 -> tile 3
    expect(state.rolledDoubles).toBe(true);
    state.phase = 'turn_end';
    state = endTurn(state, p1.playerId).state;
    expect(state.phase).toBe('rolling');

    state = rollDice(state, p1.playerId, makeRng([0.4, 0.4])).state; // 3+3=6 -> tile 9
    state.phase = 'turn_end';
    state = endTurn(state, p1.playerId).state;

    state = rollDice(state, p1.playerId, makeRng([0.2, 0.2])).state; // 3rd double -> jail
    expect(state.players[0].inJail).toBe(true);
    expect(state.players[0].position).toBe(JAIL_TILE_ID);

    // Passing Plaza del Sol awards $200
    state.players[0].inJail = false;
    state.players[0].doublesStreak = 0;
    state.players[0].position = 26;
    state.phase = 'rolling';
    const before = state.players[0].money;
    state = rollDice(state, p1.playerId, makeRng([0.5, 0.0])).state; // 4+1=5 -> tile 3 (passed 0)
    expect(state.players[0].money).toBe(before + PASS_START_REWARD);
  });

  it('supports buying, declining to auction, bidding, and resolving auction', () => {
    let { state, p1, p2 } = setupTwoPlayerGame();

    // Land on tile 1 (Huerto de Rábanos, $60)
    state.players[0].position = 0;
    state = rollDice(state, p1.playerId, makeRng([0.0, 0.0])).state; // 1+1=2 -> Canasta, let's test direct tile 1
    state.phase = 'awaiting_buy';
    state.pendingTileId = 1;

    const bought = buyProperty(state, p1.playerId);
    expect(bought.error).toBeUndefined();
    expect(bought.state.properties[1].ownerId).toBe(p1.playerId);
    expect(bought.state.players[0].money).toBe(STARTING_MONEY - 60);

    // Decline tile 3 -> auction
    state.phase = 'awaiting_buy';
    state.pendingTileId = 3;
    state = declineProperty(state, p1.playerId).state;
    expect(state.phase).toBe('auction');
    expect(state.auction?.tileId).toBe(3);

    // P2 bids $40, P1 passes -> P2 wins
    state = placeBid(state, p2.playerId, 40).state;
    expect(state.auction?.highestBid).toBe(40);
    state = passAuction(state, p1.playerId).state;
    expect(state.phase).toBe('turn_end');
    expect(state.properties[3].ownerId).toBe(p2.playerId);
    expect(state.players[1].money).toBe(STARTING_MONEY - 40);
  });

  it('calculates rents accurately across monopolies, graneros, hacienda, stations, utilities, and mortgages', () => {
    let { state, p1 } = setupTwoPlayerGame();
    state.properties[1].ownerId = p1.playerId;
    expect(calculateRent(state, 1, 7)).toBe(6);

    // Full huerta group (1 & 3) doubles base rent
    state.properties[3].ownerId = p1.playerId;
    expect(calculateRent(state, 1, 7)).toBe(12);

    // Even building enforced
    const b1 = buildImprovement(state, p1.playerId, 1);
    expect(b1.error).toBeUndefined();
    state = b1.state;
    expect(calculateRent(state, 1, 7)).toBe(20);

    // Cannot build level 2 on tile 1 while tile 3 is level 0
    const bad = buildImprovement(state, p1.playerId, 1);
    expect(bad.error).toBeDefined();

    // Build tile 3 to level 1, then can sell evenly
    state = buildImprovement(state, p1.playerId, 3).state;
    expect(sellImprovement(state, p1.playerId, 1).error).toBeUndefined();

    // Mortgage gives $0 rent
    state.properties[1].level = 0;
    state.properties[3].level = 0;
    state = mortgageProperty(state, p1.playerId, 1).state;
    expect(calculateRent(state, 1, 7)).toBe(0);
    state = unmortgageProperty(state, p1.playerId, 1).state;
    expect(state.properties[1].mortgaged).toBe(false);

    // Stations & utilities
    state.properties[5].ownerId = p1.playerId;
    expect(calculateRent(state, 5, 7)).toBe(30);
    state.properties[13].ownerId = p1.playerId;
    expect(calculateRent(state, 5, 7)).toBe(60);

    state.properties[9].ownerId = p1.playerId;
    expect(calculateRent(state, 9, 8)).toBe(40);
    state.properties[23].ownerId = p1.playerId;
    expect(calculateRent(state, 9, 8)).toBe(96);
  });

  it('handles jail exits, debt resolution, bankruptcy transfer, and winner detection', () => {
    let { state, p1, p2 } = setupTwoPlayerGame();

    // Pay jail fine
    state.players[0].inJail = true;
    state.players[0].position = JAIL_TILE_ID;
    const before = state.players[0].money;
    state = payJailFine(state, p1.playerId).state;
    expect(state.players[0].inJail).toBe(false);
    expect(state.players[0].money).toBe(before - JAIL_FINE);

    // Use jail card
    state.players[0].inJail = true;
    state.players[0].jailCards = 1;
    state = useJailCard(state, p1.playerId).state;
    expect(state.players[0].inJail).toBe(false);
    expect(state.players[0].jailCards).toBe(0);

    // Bankruptcy transfers properties to creditor and declares winner
    state.properties[1].ownerId = p2.playerId;
    state.players[1].money = 50;
    state.phase = 'resolving_debt';
    state.pendingDebt = {
      debtorId: p2.playerId,
      creditorId: p1.playerId,
      amount: 500,
      reason: 'Renta',
    };
    const end = declareBankruptcy(state, p2.playerId);
    expect(end.state.phase).toBe('finished');
    expect(end.state.winnerId).toBe(p1.playerId);
    expect(end.state.properties[1].ownerId).toBe(p1.playerId);
  });
});
