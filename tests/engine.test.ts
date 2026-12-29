import { receipts } from "../src/client/ui/feedback";
import { describe, expect, it } from 'vitest';
import { AVATARS, BANK_HOTELS, BANK_HOUSES, CHANCE_CARDS, COMMUNITY_CARDS, JAIL_FINE, JAIL_TILE_ID, NEIGHBORS, PASS_START_REWARD, STARTING_MONEY, TILES, roster } from '../src/shared/board';
import { evaluateAchievements, getAchievementProgress, getDailyMissions, getLevelFromXp } from '../src/shared/achievements';
import { decideBotAction } from '../src/shared/bots';
import { createActiveEvent, FESTIVAL_EVENTS, RANCH_DISCOVERIES } from '../src/shared/content';
import {
  acceptTrade,
  addBotPlayer,
  addOrReconnectPlayer,
  buildImprovement,
  buyProperty,
  calculateRent,
  createInitialState,
  declareBankruptcy,
  declineProperty,
  endTurn,
  getBuildingSupply,
  getJailFine,
  markPlayerDisconnected,
  mortgageProperty,
  passAuction,
  payJailFine,
  placeBid,
  proposeTrade,
  reconnectPlayer,
  rejectTrade,
  rematchGame,
  rollDice,
  resolveDebt,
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

function setupTwoPlayerGame(config?: Parameters<typeof createInitialState>[2]) {
  let state = createInitialState('TEST1', makeRng([0.1, 0.2]), config);
  const p1 = addOrReconnectPlayer(state, { name: 'Mateo', avatar: 'fox' });
  state = p1.state;
  const p2 = addOrReconnectPlayer(state, { name: 'Elena', avatar: 'cow' });
  state = p2.state;
  const started = startGame(state, p1.session!.playerId, makeRng([0.1, 0.2]));
  return {
    state: started.state,
    p1: p1.session!,
    p2: p2.session!,
  };
}

describe('Rancho Bravío', () => {
  it('offers both new characters in their map rosters with balanced abilities', () => {
    const pico = AVATARS.find((avatar) => avatar.id === 'pico_picoso')!;
    const nina = AVATARS.find((avatar) => avatar.id === 'nina_nimbo')!;
    expect(roster('mexico')).toContain(pico);
    expect(roster('valle')).toContain(nina);
    expect(NEIGHBORS).toContain(pico);
    expect(pico.perk).toMatch(/\$20/);
    expect(nina.perk).toMatch(/10%/);

    const { state, p1, p2 } = setupTwoPlayerGame();
    state.players[0].avatar = pico.id;
    state.players[0].position = 38;
    const passed = rollDice(state, p1.playerId, makeRng([0.5, 0]));
    expect(passed.state.players[0].money).toBe(STARTING_MONEY + PASS_START_REWARD + 20);
    expect(passed.state.recentMoneyEvents.some((event) => event.delta === 220 && event.kind === 'start')).toBe(true);

    state.properties[1].ownerId = p1.playerId;
    state.players.find((player) => player.id === p2.playerId)!.avatar = nina.id;
    expect(calculateRent(state, 1, 7)).toBe(6);
    expect(calculateRent(state, 1, 7, p2.playerId)).toBe(5);
  });

  it('aplica la vendimia y continúa desde el último evento de la mesa', () => {
    const {state,p1,p2} = setupTwoPlayerGame({mode:'fiesta',weatherEvents:true});
    const index = FESTIVAL_EVENTS.findIndex(e=>e.id==='vendimia');
    const event = FESTIVAL_EVENTS[index];
    state.activeEvent = createActiveEvent(event,1);
    state.marketMultiplier = event.marketMultiplier;
    state.properties[1].ownerId = p1.playerId;
    state.properties[1].level = 1;
    expect(calculateRent(state,1,7)).toBe(Math.round(22*.9*1.25));
    state.currentTurnIndex = 1;
    state.roundNumber = 2;
    state.phase = 'turn_end';
    const next = endTurn(state,p2.playerId).state;
    expect(next.activeEvent?.id).toBe(FESTIVAL_EVENTS[index+1].id);
  });

  it('rotates ranch events and records first-time board discoveries', () => {
    expect(FESTIVAL_EVENTS.map((event) => event.id)).toEqual(expect.arrayContaining([
      'lluvia_de_semillas',
      'trueque_de_faroles',
      'brisa_de_la_sierra',
    ]));
    expect(RANCH_DISCOVERIES).toHaveLength(4);

    let state = createInitialState('FIESTA', makeRng([0]), { mode: 'fiesta', weatherEvents: true });
    const p1 = addOrReconnectPlayer(state, { name: 'Nina', avatar: 'nina_nimbo' });
    state = p1.state;
    const p2 = addOrReconnectPlayer(state, { name: 'Mateo', avatar: 'fox' });
    state = p2.state;
    state = startGame(state, p1.session!.playerId, makeRng([0])).state;
    expect(state.activeEvent?.id).toBe(FESTIVAL_EVENTS[0].id);

    state.players[0].position = 5;
    const firstFind = rollDice(state, p1.session!.playerId, makeRng([0, 0]));
    expect(firstFind.state.discoveries[p1.session!.playerId]).toContain('arroyo_cantor');
    expect(firstFind.state.recentMoneyEvents.some(
      (event) => event.delta === 25 && event.reason === 'Descubrimiento: El arroyo cantor',
    )).toBe(true);
    expect(firstFind.state.log.some((entry) => entry.text.includes('El arroyo cantor'))).toBe(true);

    firstFind.state.phase = 'rolling';
    firstFind.state.weather = 'sol';
    firstFind.state.players[0].position = 29;
    const sunny = rollDice(firstFind.state, p1.session!.playerId, makeRng([0, 0.2]));
    expect(sunny.state.discoveries[p1.session!.playerId]).not.toContain('luciernagas_del_mirador');

    sunny.state.phase = 'rolling';
    sunny.state.weather = 'niebla';
    sunny.state.players[0].position = 29;
    const foggy = rollDice(sunny.state, p1.session!.playerId, makeRng([0, 0.2]));
    expect(foggy.state.discoveries[p1.session!.playerId]).toContain('luciernagas_del_mirador');
  });

  it('unlocks event and discovery achievements across persisted discoveries', () => {
    const { state, p1 } = setupTwoPlayerGame({ mode: 'fiesta', weatherEvents: true });
    state.discoveries[p1.playerId] = ['arroyo_cantor'];
    const result = evaluateAchievements(state.players[0].stats, state, p1.playerId, [], ['luciernagas_del_mirador']);
    expect(result.newlyUnlocked.map((achievement) => achievement.id)).toEqual(expect.arrayContaining([
      'ranch_event',
      'secret_scout',
      'secret_keeper',
    ]));
  });

  it('keeps character names unique, ranch-themed, and bots non-duplicating', () => {
    const names = AVATARS.map((a) => a.name);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) {
      expect(name.includes(' ')).toBe(true);
    }

    let state = createInitialState('BOTS');
    const host = addOrReconnectPlayer(state, { name: 'Toño Milpas', avatar: 'fox' });
    state = host.state;
    for (let i = 0; i < 4; i++) {
      state = addBotPlayer(state, host.session!.playerId, 'medium').state;
    }
    const playerNames = state.players.map((p) => p.name);
    expect(new Set(playerNames).size).toBe(playerNames.length);
  });

  it('includes 3.1.0 festivals, cards, discoveries, and achievement progress', () => {
    expect(FESTIVAL_EVENTS.map((e) => e.id)).toEqual(expect.arrayContaining([
      'serenata_dorada',
      'cosecha_agave',
      'chubasco_sierra',
    ]));
    expect(RANCH_DISCOVERIES.map((d) => d.id)).toEqual(expect.arrayContaining([
      'campana_fonda',
      'eco_del_pinar',
    ]));
    expect(CHANCE_CARDS.map((c) => c.id)).toEqual(expect.arrayContaining(['ch19', 'ch20', 'ch21', 'ch22']));
    expect(COMMUNITY_CARDS.map((c) => c.id)).toEqual(expect.arrayContaining(['co19', 'co20', 'co21', 'co22']));

    const { state, p1 } = setupTwoPlayerGame({ map: 'mexico' });
    state.players[0].stats.propertiesBought = 8;
    state.discoveries[p1.playerId] = ['arroyo_cantor', 'luciernagas_del_mirador', 'campana_fonda', 'eco_del_pinar'];
    const result = evaluateAchievements(state.players[0].stats, state, p1.playerId, []);
    expect(result.newlyUnlocked.map((a) => a.id)).toEqual(expect.arrayContaining([
      'secret_master',
      'property_mogul',
      'barrio_bonus',
    ]));

    expect(getAchievementProgress('property_mogul', {
      stats: { propertiesBought: 3, buildsDone: 0, rentCollected: 0, tradesCompleted: 0, auctionsWon: 0, timesPassedStart: 0 },
      wins: 0,
      discoveredSecrets: [],
    })).toEqual({ current: 3, target: 8 });
  });
  it('enforces 2-6 player lobby limits and reconnection preserves identity', () => {
    let state = createInitialState('ABCDE');
    const j1 = addOrReconnectPlayer(state, { name: 'Ana', avatar: 'fox' });
    state = j1.state;
    expect(startGame(state, j1.session!.playerId).error).toBeDefined();

    const j2 = addOrReconnectPlayer(state, { name: 'Beto', avatar: 'cow' });
    state = j2.state;
    state = startGame(state, j1.session!.playerId).state;

    expect(addOrReconnectPlayer(state, { name: 'Caro', avatar: 'bee' }).error).toBeDefined();

    state = markPlayerDisconnected(state, j2.session!.playerId).state;
    expect(state.players[1].connected).toBe(false);
    const rec = reconnectPlayer(state, j2.session!.playerId, j2.session!.sessionToken);
    expect(rec.error).toBeUndefined();
    expect(rec.state.players[1].connected).toBe(true);
    expect(rec.state.players[1].money).toBe(STARTING_MONEY);

    const clean = sanitizeStateForClient(rec.state);
    expect(clean.players.every((p) => p.sessionToken === undefined)).toBe(true);
  });

  it('handles dice rolls, passing Plaza del Valle (+$200 + MoneyEvent), and 3 consecutive doubles to Clínica', () => {
    let { state, p1 } = setupTwoPlayerGame();

    const r1 = rollDice(state, p1.playerId, makeRng([0.0, 0.25])); // 1+2=3 -> Cabaña del Granjero
    expect(r1.state.lastDice).toEqual([1, 2]);
    expect(r1.state.players[0].position).toBe(3);
    expect(r1.state.phase).toBe('awaiting_buy');

    state.players[0].position = 1;
    state.phase = 'rolling';
    state = rollDice(state, p1.playerId, makeRng([0.0, 0.0])).state; // 1+1=2
    expect(state.rolledDoubles).toBe(true);
    state.phase = 'turn_end';
    state = endTurn(state, p1.playerId).state;
    expect(state.phase).toBe('rolling');

    state = rollDice(state, p1.playerId, makeRng([0.4, 0.4])).state; // 3+3=6
    state.phase = 'turn_end';
    state = endTurn(state, p1.playerId).state;

    state = rollDice(state, p1.playerId, makeRng([0.2, 0.2])).state; // 3rd double -> Clínica
    expect(state.players[0].inJail).toBe(true);
    expect(state.players[0].position).toBe(JAIL_TILE_ID);

    // Passing Plaza del Valle (0) awards $200 and records start MoneyEvent
    state.players[0].inJail = false;
    state.players[0].doublesStreak = 0;
    state.players[0].position = 38;
    state.phase = 'rolling';
    const before = state.players[0].money;
    state = rollDice(state, p1.playerId, makeRng([0.5, 0.0])).state; // 4+1=5 -> tile 3
    expect(state.players[0].money).toBe(before + PASS_START_REWARD);
    expect(state.recentMoneyEvents.some((e) => e.kind === 'start' && e.delta === PASS_START_REWARD)).toBe(true);
  });

  it('supports buying, declining to auction, bidding, and resolving auction', () => {
    let { state, p1, p2 } = setupTwoPlayerGame();

    state.phase = 'awaiting_buy';
    state.pendingTileId = 1;
    const bought = buyProperty(state, p1.playerId);
    expect(bought.error).toBeUndefined();
    expect(bought.state.properties[1].ownerId).toBe(p1.playerId);
    expect(bought.state.players[0].money).toBe(STARTING_MONEY - 60);

    state.phase = 'awaiting_buy';
    state.pendingTileId = 3;
    state = declineProperty(state, p1.playerId).state;
    expect(state.phase).toBe('auction');

    state = placeBid(state, p2.playerId, 40).state;
    state = passAuction(state, p1.playerId).state;
    expect(state.phase).toBe('turn_end');
    expect(state.properties[3].ownerId).toBe(p2.playerId);
    expect(state.players[1].money).toBe(STARTING_MONEY - 40);
  });

  it('calculates rents across groups, upgrades, stations, utilities, and mortgages on 40-tile board', () => {
    let { state, p1 } = setupTwoPlayerGame();
    state.properties[1].ownerId = p1.playerId;
    expect(calculateRent(state, 1, 7)).toBe(6);

    state.properties[3].ownerId = p1.playerId;
    expect(calculateRent(state, 1, 7)).toBe(12);

    const b1 = buildImprovement(state, p1.playerId, 1);
    expect(b1.error).toBeUndefined();
    state = b1.state;
    expect(calculateRent(state, 1, 7)).toBe(22);

    // Even building enforced
    expect(buildImprovement(state, p1.playerId, 1).error).toBeDefined();

    state = buildImprovement(state, p1.playerId, 3).state;
    expect(sellImprovement(state, p1.playerId, 1).error).toBeUndefined();

    state.properties[1].level = 0;
    state.properties[3].level = 0;
    state = mortgageProperty(state, p1.playerId, 1).state;
    expect(calculateRent(state, 1, 7)).toBe(0);
    state = unmortgageProperty(state, p1.playerId, 1).state;
    expect(state.properties[1].mortgaged).toBe(false);

    // Stations (5, 15, 25, 35) & utilities (12, 28)
    state.properties[5].ownerId = p1.playerId;
    expect(calculateRent(state, 5, 7)).toBe(30);
    state.properties[15].ownerId = p1.playerId;
    expect(calculateRent(state, 5, 7)).toBe(60);

    state.properties[12].ownerId = p1.playerId;
    expect(calculateRent(state, 12, 8)).toBe(40);
    state.properties[28].ownerId = p1.playerId;
    expect(calculateRent(state, 12, 8)).toBe(96);
  });

  it('supports trading between players (propose, reject, accept)', () => {
    let { state, p1, p2 } = setupTwoPlayerGame();
    state.properties[1].ownerId = p1.playerId;
    state.properties[6].ownerId = p2.playerId;

    const prop = proposeTrade(state, p1.playerId, {
      toId: p2.playerId,
      offerMoney: 50,
      requestMoney: 0,
      offerTiles: [1],
      requestTiles: [6],
      offerJailCards: 0,
      requestJailCards: 0,
    });
    expect(prop.error).toBeUndefined();
    const tradeId = prop.state.pendingTrade!.id;

    const rej = rejectTrade(prop.state, p2.playerId, tradeId);
    expect(rej.state.pendingTrade).toBeNull();

    const prop2 = proposeTrade(rej.state, p1.playerId, {
      toId: p2.playerId,
      offerMoney: 50,
      requestMoney: 0,
      offerTiles: [1],
      requestTiles: [6],
      offerJailCards: 0,
      requestJailCards: 0,
    });
    const acc = acceptTrade(prop2.state, p2.playerId, prop2.state.pendingTrade!.id);
    expect(acc.error).toBeUndefined();
    expect(acc.state.properties[1].ownerId).toBe(p2.playerId);
    expect(acc.state.properties[6].ownerId).toBe(p1.playerId);
    expect(acc.state.players[0].money).toBe(STARTING_MONEY - 50);
    expect(acc.state.players[1].money).toBe(STARTING_MONEY + 50);
  });

  it('handles jail exits, bankruptcy transfer, and winner detection', () => {
    let { state, p1, p2 } = setupTwoPlayerGame();

    state.players[0].inJail = true;
    state.players[0].position = JAIL_TILE_ID;
    const before = state.players[0].money;
    state = payJailFine(state, p1.playerId).state;
    expect(state.players[0].inJail).toBe(false);
    expect(state.players[0].money).toBe(before - JAIL_FINE);

    state.players[0].inJail = true;
    state.players[0].jailCards = 1;
    state = useJailCard(state, p1.playerId).state;
    expect(state.players[0].inJail).toBe(false);
    expect(state.players[0].jailCards).toBe(0);

    state.properties[1].ownerId = p2.playerId;
    state.players[1].money = 50;
    state.phase = 'resolving_debt';
    state.pendingDebt = { debtorId: p2.playerId, creditorId: p1.playerId, amount: 500, reason: 'Renta' };
    const end = declareBankruptcy(state, p2.playerId);
    expect(end.state.phase).toBe('finished');
    expect(end.state.winnerId).toBe(p1.playerId);
    expect(end.state.properties[1].ownerId).toBe(p1.playerId);
  });

  it('supports game modes (quick, teams, coop) and deterministic bot turns without deadlocks', () => {
    const quick = setupTwoPlayerGame({ mode: 'quick', maxRounds: 20 });
    const ownedByP1 = Object.values(quick.state.properties).filter((p) => p.ownerId === quick.p1.playerId).length;
    expect(ownedByP1).toBe(2);

    const teams = setupTwoPlayerGame({ mode: 'teams' });
    expect(teams.state.players[0].team).toBeDefined();
    expect(teams.state.players[1].team).toBeDefined();

    // Bot simulation: add 2 bots and run 25 bot actions cleanly
    let s = createInitialState('BOTS1', makeRng([0.3, 0.7, 0.1, 0.9]));
    const host = addOrReconnectPlayer(s, { name: 'Host', avatar: 'fox' });
    s = addBotPlayer(host.state, host.session!.playerId, 'medium').state;
    s = addBotPlayer(s, host.session!.playerId, 'hard').state;
    s = startGame(s, host.session!.playerId, makeRng([0.3, 0.7])).state;
    for (let step = 0; step < 25; step++) {
      if (s.phase === 'finished') break;
      const curId = s.turnOrder[s.currentTurnIndex];
      const cur = s.players.find((p) => p.id === curId)!;
      if (!cur.isBot) {
        if (s.phase === 'rolling') s = rollDice(s, curId, makeRng([0.2, 0.5])).state;
        else if (s.phase === 'awaiting_buy') s = declineProperty(s, curId).state;
        else if (s.phase === 'turn_end') s = endTurn(s, curId).state;
        else if (s.phase === 'auction') s = passAuction(s, curId).state;
        else if (s.phase === 'resolving_debt') s = declareBankruptcy(s, curId).state;
      } else {
        const act = decideBotAction(s, curId, makeRng([0.4, 0.2]));
        if (!act) break;
        if (act.type === 'ROLL_DICE') s = rollDice(s, curId, makeRng([0.4, 0.2])).state;
        else if (act.type === 'BUY_PROPERTY') s = buyProperty(s, curId).state;
        else if (act.type === 'DECLINE_PROPERTY') s = declineProperty(s, curId).state;
        else if (act.type === 'END_TURN') s = endTurn(s, curId).state;
        else if (act.type === 'PASS_AUCTION') s = passAuction(s, curId).state;
        else if (act.type === 'PLACE_BID') s = placeBid(s, curId, act.amount).state;
        else if (act.type === 'RESOLVE_DEBT') s = declareBankruptcy(s, curId).state;
        else if (act.type === 'DECLARE_BANKRUPTCY') s = declareBankruptcy(s, curId).state;
      }
    }
    expect(['rolling', 'awaiting_buy', 'auction', 'resolving_debt', 'turn_end', 'finished']).toContain(s.phase);
  });

  it('evaluates achievements, XP levels, and daily missions', () => {
    const lvl = getLevelFromXp(350);
    expect(lvl.level).toBeGreaterThanOrEqual(2);
    const missions = getDailyMissions('2026-12-25');
    expect(missions.length).toBe(3);

    const { state, p1 } = setupTwoPlayerGame();
    state.players[0].stats.propertiesBought = 1;
    const res = evaluateAchievements(state.players[0].stats, state, p1.playerId, []);
    expect(res.newlyUnlocked.length).toBeGreaterThan(0);
    expect(res.xpEarned).toBeGreaterThan(0);
  });
});

describe('Movimientos compuestos y fondo vecinal', () => {
  it('conserva la tirada hasta el buzón cuando la carta desplaza al jugador', () => {
    const { state, p1 } = setupTwoPlayerGame();
    state.communityDeck = ['co9'];
    const result = rollDice(state, p1.playerId, () => 0).state;
    expect(result.lastMove?.path).toEqual([1, 2, JAIL_TILE_ID]);
    expect(result.lastMove?.from).toBe(0);
    expect(result.players[0].inJail).toBe(true);
  });

  it('mantiene el reparto cooperativo de una renta pagada después de hipotecar', () => {
    const { state, p1, p2 } = setupTwoPlayerGame({ mode: 'coop' });
    state.phase = 'resolving_debt';
    state.pendingDebt = { debtorId: p1.playerId, creditorId: p2.playerId, amount: 50, reason: 'Renta', kind: 'rent' };
    state.coopFund = state.coopTarget - 25;
    const result = resolveDebt(state, p1.playerId).state;
    expect(result.players[1].stats.rentCollected).toBe(25);
    expect(result.players[0].stats.rentPaid).toBe(50);
    expect(result.coopWon).toBe(true);
    expect(result.phase).toBe('finished');
  });
});

describe('Barrio del Comal',()=>{
  it('keeps maps isolated, including drawn cards and cash effects',()=>{
    for(const map of ['mexico','valle'] as const){
      const {state,p1}=setupTwoPlayerGame({map,mode:'classic'});
      state.communityDeck=['co15'];
      const next=rollDice(state,p1.playerId,()=>0).state;
      expect(next.lastCard?.card.title).toBe(map==='mexico'?'Corte de estreno':'Ajuste en la Quesería');
      expect(next.players[0].money).toBe(STARTING_MONEY-45);
    }
  });
  it('awards a third acquisition once in quick mode and preserves rents',()=>{
    const {state,p1}=setupTwoPlayerGame({mode:'quick',map:'mexico'});
    expect(state.players[0].stats.propertiesBought).toBe(2);
    const id=Number(Object.keys(state.properties).find(k=>!state.properties[Number(k)].ownerId));
    state.pendingTileId=id;
    state.phase='awaiting_buy';
    const result=buyProperty(state,p1.playerId).state;
    expect(result.recentMoneyEvents.at(-1)?.delta).toBe(75);
    expect(result.players[0].stats.propertiesBought).toBe(3);
    expect(buyProperty(result,p1.playerId).error).toBeDefined();
    expect(calculateRent(result,id,6)).toBeGreaterThan(0);
  });
});

it('doubles rent only in the second half of Hora pico',()=>{
  const {state,p1}=setupTwoPlayerGame({mode:'sprint'});
  expect(state.config.maxRounds).toBe(8);
  expect(state.config.auctionEnabled).toBe(false);
  state.properties[9].ownerId=p1.playerId;
  state.roundNumber=4;
  const base=calculateRent(state,9,4);
  state.roundNumber=5;
  expect(calculateRent(state,9,4)).toBe(2*base);
});

describe('Cosecha del Valle', () => {
  for (const map of ['valle', 'mexico'] as const) {
    it('liquida las mejoras al cruzar la plaza en ' + map, () => {
      const {state} = setupTwoPlayerGame({map});
      const player = state.players.find(p=>p.id===state.turnOrder[state.currentTurnIndex])!;
      player.position = 38;
      for (const id of [1,3]) state.properties[id].ownerId=player.id;
      const built = buildImprovement(state,player.id,1);
      expect(built.error).toBeUndefined();
      const after = rollDice(built.state,player.id,()=>0).state;
      const amount=map==='valle'?10:0;
      expect(after.players.find(p=>p.id===player.id)!.money).toBe(
        built.state.players.find(p=>p.id===player.id)!.money+PASS_START_REWARD+amount
      );
      expect(after.recentMoneyEvents.filter(e=>e.reason.includes('Cosecha'))).toHaveLength(amount?1:0);
    });
  }
});

it('keeps all 32 characters of a player name in the public room state', () => {
  const name = 'Alejandra Guadalupe Del Valle MX';
  expect(name.length).toBe(32);
  const joined = addOrReconnectPlayer(createInitialState('NAMES'), {name, avatar:'fox'});
  expect(sanitizeStateForClient(joined.state).players[0].name).toBe(name);
});

describe('Recibos', () => {
  it('separa la compra y el bono incluso después de otras operaciones', () => {
    const {state,p1} = setupTwoPlayerGame({map:'mexico'});
    state.players[0].stats.propertiesBought=2;
    state.phase='awaiting_buy';
    state.pendingTileId=9;
    const bought=buyProperty(state,p1.playerId).state;
    const pledged=mortgageProperty(bought,p1.playerId,9).state;
    const [sale, bonus, mortgage] = receipts(pledged);
    expect(sale).toMatchObject({title:'Compra',concept:'Papelería Domingo Noche',amount:120,balances:'Mateo $1380'});
    expect(bonus.balances).toBe('Mateo $1455');
    expect(mortgage.route).toBe('Banco → Mateo');
    expect(mortgage.balances).toBe('Mateo $'+pledged.players[0].money);
  });

  for(const mode of ['classic','coop'] as const) {
    it('agrupa los dos asientos de renta y muestra cada saldo en '+mode,()=>{
      const {state,p1,p2}=setupTwoPlayerGame({mode});
      state.phase='resolving_debt';
      state.pendingDebt={debtorId:p1.playerId,creditorId:p2.playerId,amount:51,reason:'Renta',kind:'rent',tileId:9};
      const paid=resolveDebt(state,p1.playerId).state;
      const bills=receipts(paid);
      expect(bills).toHaveLength(1);
      expect(bills[0].amount).toBe(51);
      expect(bills[0].route).toContain('Mateo → Elena');
      expect(bills[0].balances).toContain('Mateo $1449');
      expect(bills[0].balances).toContain(mode==='coop'?'Elena $1526 · Fondo $25':'Elena $1551');
    });
  }
});

it('aplica la renta doble y el aumento lineal de Bonanza', () => {
  const {state,p1}=setupTwoPlayerGame({mode:'boom'});
  state.properties[9].ownerId=p1.playerId;
  state.roundNumber=1;
  const base=calculateRent(state,9,4);
  expect(base).toBeGreaterThan(0);
  state.roundNumber=6;
  expect(calculateRent(state,9,4)).toBe(Math.round(1.5*base));
  state.config.mode='duel';
  expect(calculateRent(state,9,4)).toBe(2*base);
});

describe('Rancho Bravío 3.3.0 · Cárcel, reglas de casa, escasez, quiebra y revancha', () => {
  it('distingue Solo de visita en casilla 10 y envía a la Cárcel desde casilla 30 sin cobrar salida', () => {
    const { state, p1 } = setupTwoPlayerGame();
    expect(TILES[10].name).toBe('Cárcel');
    expect(TILES[30].name).toBe('Ve a la Cárcel');

    // Free visit: land on tile 10 normally from tile 6 (roll 2 + 2 = 4)
    state.players[0].position = 6;
    const visit = rollDice(state, p1.playerId, makeRng([1 / 6, 1 / 6])).state;
    expect(visit.players[0].position).toBe(JAIL_TILE_ID);
    expect(visit.players[0].inJail).toBe(false);

    // Go to jail from tile 26 (roll 2 + 2 = 4 -> tile 30)
    const beforeMoney = state.players[0].money;
    state.players[0].position = 26;
    state.phase = 'rolling';
    state.players[0].doublesStreak = 0;
    const jailed = rollDice(state, p1.playerId, makeRng([1 / 6, 1 / 6])).state;
    expect(jailed.players[0].position).toBe(JAIL_TILE_ID);
    expect(jailed.players[0].inJail).toBe(true);
    expect(jailed.players[0].money).toBe(beforeMoney);
    expect(jailed.players[0].stats.jailVisits).toBe(1);
  });

  it('permite salir de la Cárcel con dobles, fianza (50% Comisario), carta o fianza forzada al 3er turno', () => {
    // 1. Doubles escape
    const s1 = setupTwoPlayerGame();
    s1.state.players[0].position = JAIL_TILE_ID;
    s1.state.players[0].inJail = true;
    const dOut = rollDice(s1.state, s1.p1.playerId, makeRng([2 / 6, 2 / 6])).state; // 3 + 3 = 6
    expect(dOut.players[0].inJail).toBe(false);
    expect(dOut.players[0].position).toBe(JAIL_TILE_ID + 6);
    expect(dOut.players[0].stats.jailDoublesEscapes).toBe(1);

    // 2. Bail escape (classic + Comisario Bravo 50% discount)
    const s2 = setupTwoPlayerGame();
    s2.state.players[0].position = JAIL_TILE_ID;
    s2.state.players[0].inJail = true;
    const beforeBail = s2.state.players[0].money;
    const bOut = payJailFine(s2.state, s2.p1.playerId).state;
    expect(bOut.players[0].inJail).toBe(false);
    expect(bOut.players[0].money).toBe(beforeBail - JAIL_FINE);
    expect(bOut.players[0].stats.jailBailPaid).toBe(1);

    const sCom = setupTwoPlayerGame();
    sCom.state.players[0].avatar = 'comisario';
    expect(getJailFine(sCom.state, sCom.state.players[0])).toBe(Math.floor(JAIL_FINE / 2));

    // 3. Card escape
    const s3 = setupTwoPlayerGame();
    s3.state.players[0].position = JAIL_TILE_ID;
    s3.state.players[0].inJail = true;
    s3.state.players[0].jailCards = 1;
    const cOut = useJailCard(s3.state, s3.p1.playerId).state;
    expect(cOut.players[0].inJail).toBe(false);
    expect(cOut.players[0].jailCards).toBe(0);
    expect(cOut.players[0].stats.jailCardsUsed).toBe(1);

    // 4. 3rd failed roll forces bail and moves
    const s4 = setupTwoPlayerGame();
    s4.state.players[0].position = JAIL_TILE_ID;
    s4.state.players[0].inJail = true;
    s4.state.players[0].jailTurns = 2;
    const moneyBefore = s4.state.players[0].money;
    const forced = rollDice(s4.state, s4.p1.playerId, makeRng([0, 1 / 6])).state; // 1 + 2 = 3 (no doubles)
    expect(forced.players[0].inJail).toBe(false);
    expect(forced.players[0].money).toBe(moneyBefore - JAIL_FINE);
    expect(forced.players[0].position).toBe(JAIL_TILE_ID + 3);
  });

  it('aplica reglas de casa: Bote en Feria/Kiosco, Doble en Salida y Sin renta en Cárcel', () => {
    const { state, p1, p2 } = setupTwoPlayerGame({
      houseRules: { freeParkingPot: true, doubleOnStart: true, noRentInJail: true, buildingScarcity: true, jailFine: 100 },
    });
    // Jail fine feeds pot
    state.players[0].inJail = true;
    state.players[0].position = JAIL_TILE_ID;
    const afterBail = payJailFine(state, p1.playerId).state;
    expect(afterBail.freeParkingPot).toBe(100);

    // Landing on rest tile (20) collects pot
    afterBail.players[0].position = 16;
    afterBail.phase = 'rolling';
    const cashBefore = afterBail.players[0].money;
    const jackpot = rollDice(afterBail, p1.playerId, makeRng([1 / 6, 1 / 6])).state;
    expect(jackpot.players[0].position).toBe(20);
    expect(jackpot.players[0].money).toBe(cashBefore + 100);
    expect(jackpot.freeParkingPot).toBe(0);
    expect(jackpot.players[0].stats.jackpotsWon).toBe(1);

    // Exact landing on start (0) awards double ($400)
    const sStart = setupTwoPlayerGame({
      houseRules: { freeParkingPot: false, doubleOnStart: true, noRentInJail: false, buildingScarcity: true, jailFine: 50 },
    });
    sStart.state.players[0].position = 36;
    const beforeStart = sStart.state.players[0].money;
    const landedStart = rollDice(sStart.state, sStart.p1.playerId, makeRng([1 / 6, 1 / 6])).state;
    expect(landedStart.players[0].position).toBe(0);
    expect(landedStart.players[0].money).toBe(beforeStart + PASS_START_REWARD * 2);

    // Owner in jail collects no rent when noRentInJail is enabled
    const sNoRent = setupTwoPlayerGame({
      houseRules: { freeParkingPot: false, doubleOnStart: false, noRentInJail: true, buildingScarcity: true, jailFine: 50 },
    });
    sNoRent.state.properties[9].ownerId = sNoRent.p2.playerId;
    sNoRent.state.players[1].inJail = true;
    expect(calculateRent(sNoRent.state, 9, 4)).toBe(0);
    sNoRent.state.players[0].position = 5;
    const rentSkipped = rollDice(sNoRent.state, sNoRent.p1.playerId, makeRng([1 / 6, 1 / 6])).state;
    expect(rentSkipped.pendingDebt).toBeNull();
  });

  it('controla escasez de casas/haciendas (32/12) y degradación segura de hotel', () => {
    const { state, p1, p2 } = setupTwoPlayerGame({
      houseRules: { freeParkingPot: false, doubleOnStart: false, noRentInJail: false, buildingScarcity: true, jailFine: 50 },
    });
    // Give p1 brown group (1, 3) and fill all 32 bank houses on p2's properties
    state.properties[1].ownerId = p1.playerId;
    state.properties[3].ownerId = p1.playerId;
    for (const tid of [6, 8, 9, 11, 13, 14, 16, 18]) {
      state.properties[tid].ownerId = p2.playerId;
      state.properties[tid].level = 4;
    }
    expect(getBuildingSupply(state).housesLeft).toBe(0);
    expect(getBuildingSupply(state).hotelsLeft).toBe(BANK_HOTELS);

    const blocked = buildImprovement(state, p1.playerId, 1);
    expect(blocked.error).toBeDefined();

    // Hotel downgrade when < 4 houses remain drops directly to available houses
    state.properties[1].level = 5;
    state.properties[3].level = 5;
    const downgraded = sellImprovement(state, p1.playerId, 1);
    expect(downgraded.error).toBeUndefined();
    expect(downgraded.state.properties[1].level).toBe(0);
    expect(getBuildingSupply(downgraded.state).hotelsLeft).toBe(BANK_HOTELS - 1);
  });

  it('liquida mejoras al 50% en bancarrota y permite revancha en un toque', () => {
    const { state, p1, p2 } = setupTwoPlayerGame({
      houseRules: { freeParkingPot: true, doubleOnStart: false, noRentInJail: false, buildingScarcity: true, jailFine: 100 },
    });
    state.properties[1].ownerId = p1.playerId;
    state.properties[3].ownerId = p1.playerId;
    state.properties[1].level = 2;
    state.players[0].money = 50;
    state.phase = 'resolving_debt';
    state.pendingDebt = { debtorId: p1.playerId, creditorId: p2.playerId, amount: 300, reason: 'Renta', kind: 'rent', tileId: 9 };
    const p2Before = state.players[1].money;
    const done = declareBankruptcy(state, p1.playerId).state;
    expect(done.players[0].bankrupt).toBe(true);
    expect(done.properties[1].level).toBe(0);
    expect(done.properties[1].ownerId).toBe(p2.playerId);
    expect(done.players[1].money).toBeGreaterThan(p2Before + 50);
    expect(done.phase).toBe('finished');

    // One-tap rematch preserves roster and houseRules
    const rematch = rematchGame(done, p1.playerId, makeRng([0.3, 0.7])).state;
    expect(rematch.phase).toBe('rolling');
    expect(rematch.roundNumber).toBe(1);
    expect(rematch.players.length).toBe(2);
    expect(rematch.players.every((p) => !p.bankrupt && p.money === STARTING_MONEY)).toBe(true);
    expect(rematch.config.houseRules?.jailFine).toBe(100);
    expect(rematch.freeParkingPot).toBe(0);
  });

  it('evalúa los nuevos logros 3.3.0', () => {
    const { state, p1 } = setupTwoPlayerGame();
    state.players[0].stats.jailVisits = 2;
    state.players[0].stats.jailDoublesEscapes = 1;
    state.players[0].stats.jailBailPaid = 1;
    state.players[0].stats.jailCardsUsed = 1;
    state.players[0].stats.jackpotsWon = 1;
    state.players[0].stats.mortgagesDone = 1;
    state.players[0].stats.unmortgagesDone = 1;
    state.players[0].stats.debtsSurvived = 1;
    const res = evaluateAchievements(state.players[0].stats, state, p1.playerId, [], [], 3);
    const ids = new Set(res.newlyUnlocked.map((a) => a.id));
    expect(ids.has('jail_bird')).toBe(true);
    expect(ids.has('jail_doubles')).toBe(true);
    expect(ids.has('jail_bail')).toBe(true);
    expect(ids.has('jail_card_use')).toBe(true);
    expect(ids.has('free_parking_jackpot')).toBe(true);
    expect(ids.has('mortgage_pro')).toBe(true);
    expect(ids.has('debt_survivor')).toBe(true);
    expect(ids.has('win_streak_3')).toBe(true);
    expect(BANK_HOUSES).toBe(32);
  });
});
