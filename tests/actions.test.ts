import { describe, expect, it } from 'vitest';
import { dispatchAction, findPendingBotId } from '../src/shared/actions';
import { evaluateAchievements } from '../src/shared/achievements';
import { decideBotAction } from '../src/shared/bots';
import {
  addOrReconnectPlayer, createInitialState, declineProperty, handleTurnTimeout,
  normalizeState, passAuction, placeBid, reconnectPlayer, rollDice, startGame,
} from '../src/shared/engine';
import { parseMessage, validConfig } from '../src/worker/protocol';
import { renderActionDock } from '../src/client/ui/controls';

function game() {
  const host = addOrReconnectPlayer(createInitialState('TRATO'), {name:'Maya',avatar:'cow'});
  const joined = addOrReconnectPlayer(host.state, {name:'Luz',avatar:'cow'});
  const a = host.session!.playerId;
  const b = joined.session!.playerId;
  const state = startGame(joined.state,a).state;
  state.properties[1].ownerId = a;
  state.properties[3].ownerId = b;
  state.players[0].jailCards = 1;
  const offer = { toId:b, offerMoney:70, requestMoney:0, offerTiles:[], requestTiles:[3],
    offerJailCards:1, requestJailCards:0 };
  return { state,a,b,offer };
}

describe('Mesa de negociación', () => {
  it('conserva la oferta válida, admite contraofertas y liquida una sola vez', () => {
    const { state,a,b,offer } = game();
    const open = dispatchAction(state,a,{type:'PROPOSE_TRADE',offer})!.state;
    const tradeId = open.pendingTrade!.id;
    const counter = {toId:a, offerMoney:0, requestMoney:80, offerTiles:[3],requestTiles:[],
      offerJailCards:0,requestJailCards:1};
    expect(dispatchAction(open,b,{type:'COUNTER_TRADE',tradeId,
      offer:{...counter,offerTiles:[3,3]}})!.state).toBe(open);
    const next = dispatchAction(open,b,{type:'COUNTER_TRADE',tradeId,offer:counter})!.state;
    expect(dispatchAction(next,b,{type:'ACCEPT_TRADE',tradeId})!.error).toBeTruthy();
    const accept = {type:'ACCEPT_TRADE',tradeId:next.pendingTrade!.id} as const;
    const closed = dispatchAction(normalizeState(next),a,accept)!.state;
    expect(closed.players.map(p=>[p.money,p.jailCards,p.stats.tradesCompleted])).toEqual([[1420,0,1],[1580,1,1]]);
    expect(closed.properties[3].ownerId).toBe(a);
    expect(dispatchAction(closed,a,accept)!.error).toBeTruthy();
    closed.phase = 'finished';
    expect(evaluateAchievements(closed.players[0].stats,closed,a,[]).newlyUnlocked.map(x=>x.id)).toContain('handshake');
  });

  it('no mueve dinero si la zona tiene mejoras o cambió de dueño', () => {
    const { state,a,b,offer } = game();
    const open = dispatchAction(state,a,{type:'PROPOSE_TRADE',offer})!.state;
    const accept = {type:'ACCEPT_TRADE',tradeId:open.pendingTrade!.id} as const;
    open.properties[3].ownerId = null;
    expect(dispatchAction(open,b,accept)!.state).toBe(open);
    open.properties[3].ownerId = b;
    open.properties[1].ownerId = b;
    open.properties[1].level = 1;
    expect(dispatchAction(open,b,accept)!.error).toBeTruthy();
    expect(open.players[0].money).toBe(1500);
  });

  it('rechaza términos inválidos y ofertas fuera de turno', () => {
    const { state,a,b,offer } = game();
    for (const patch of [{offerMoney:-1},{requestMoney:0.5},{offerJailCards:2},
      {offerMoney:NaN},{requestTiles:[3,3]},{requestTiles:[41]}])
      expect(dispatchAction(state,a,{type:'PROPOSE_TRADE',offer:{...offer,...patch}})!.error).toBeTruthy();
    expect(dispatchAction(state,b,{type:'PROPOSE_TRADE',offer:{...offer,toId:a,requestTiles:[1],offerJailCards:0}})!.error).toBeTruthy();
  });

  it('un chat conserva el trato, una tirada o el reloj lo vencen', () => {
    const { state,a,b,offer } = game();
    const open = dispatchAction(state,a,{type:'PROPOSE_TRADE',offer})!.state;
    const chat = dispatchAction(open,b,{type:'CHAT',text:'¡Va!'})!.state;
    expect(chat.pendingTrade).toEqual(open.pendingTrade);
    expect(dispatchAction(chat,a,{type:'ROLL_DICE'})!.state.pendingTrade).toBeNull();
    chat.turnDeadlineAt = 100;
    expect(handleTurnTimeout(chat,101).state.pendingTrade).toBeNull();
  });

  it('la IA descuenta la hipoteca y conserva efectivo', () => {
    const { state,a,b,offer } = game();
    state.players[1].isBot = true;
    state.properties[1].mortgaged = true;
    const open = dispatchAction(state,a,{type:'PROPOSE_TRADE',offer:{
      ...offer,offerMoney:1000,requestMoney:1050,offerTiles:[1],requestTiles:[],offerJailCards:0,
    }})!.state;
    expect(findPendingBotId(open)).toBe(b);
    expect(decideBotAction(open,b)?.type).toBe('REJECT_TRADE');
  });
});

it('no expone el asiento de la IA y evita dos fichas iguales', () => {
  const { state,b } = game();
  expect(state.players[1].avatar).not.toBe(state.players[0].avatar);
  state.players[1].isBot = true;
  expect(reconnectPlayer(state,b,state.players[1].sessionToken!).error).toBeTruthy();
});

it('valida los mensajes y los límites de sala', () => {
  for (const text of ['null','{','{"type":"CHAT","text":[]}','{"type":"UNKNOWN"}',
    '{"type":"BUILD","tileId":40}','{"type":"RECONNECT","playerId":"bot"}'])
    expect(parseMessage(text)).toBeNull();
  expect(validConfig({mode:'online',maxRounds:null})).toBe(true);
  expect(validConfig({startingMoney:'100'})).toBe(false);
  expect(validConfig({turnTimerSec:-10})).toBe(false);
});

it('muestra el bono del barrio y la renta real antes de comprar', () => {
  const { state,a } = game();
  state.config.map = 'mexico';
  state.config.mode = 'quick';
  state.players[0].stats.propertiesBought = 2;
  state.pendingTileId = 5;
  state.phase = 'awaiting_buy';
  const html = renderActionDock(state,a);
  expect(html).toContain('Saldo $1375');
  expect(html).toContain('Renta $35');
});

it('cierra la subasta sin permitir superar la puja propia ni ofertar tarde', () => {
  const { state,a,b } = game();
  const rolled = rollDice(state,a,()=>.4).state;
  const auction = declineProperty(rolled,a).state;
  const bid = placeBid(auction,b,50).state;
  expect(placeBid(bid,b,60).error).toBeTruthy();
  expect(passAuction(bid,b).error).toBeTruthy();
  expect(placeBid(bid,a,60,bid.auction!.endsAt).error).toBeTruthy();
  expect(passAuction(bid,a).state.properties[6].ownerId).toBe(b);
});
