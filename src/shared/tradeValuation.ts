import { tilesFor } from './board';
import type { GameState, TradeOffer } from './types';

export type TradeVerdict = 'fair' | 'acceptable' | 'risky';

export interface TradeSideBreakdown {
  propertyValue: number;
  potentialRent: number;
  monopolyBonus: number;
  cashValue: number;
  jailCardsValue: number;
  completedGroups: string[];
  total: number;
}

export interface TradeValuation {
  verdict: TradeVerdict;
  symbol: '✓' | '≈' | '⚠';
  label: 'Justo' | 'Aceptable' | 'Riesgoso';
  explanation: string;
  delta: number; // receiveValue - giveValue from viewerId perspective
  give: TradeSideBreakdown;
  receive: TradeSideBreakdown;
}

export interface SmartCounterOffer {
  offerMoney: number;
  requestMoney: number;
  offerTiles: number[];
  requestTiles: number[];
  offerJailCards: number;
  requestJailCards: number;
  adjustmentNote: string;
}

const JAIL_CARD_VALUE = 50;
const MONOPOLY_BONUS = 160;

function computeCompletedGroups(
  state: GameState,
  nextProps: GameState['properties'],
  playerId: string,
): string[] {
  const tiles = tilesFor(state.config.map);
  const groups = new Set(
    tiles.map((t) => t.group).filter(Boolean) as NonNullable<(typeof tiles)[number]['group']>[],
  );
  const completed: string[] = [];
  for (const g of groups) {
    const gTiles = tiles.filter((t) => t.group === g);
    const had = gTiles.every((t) => state.properties[t.id]?.ownerId === playerId);
    const has = gTiles.every((t) => nextProps[t.id]?.ownerId === playerId);
    if (!had && has) {
      completed.push(gTiles[0]?.zone ?? g);
    }
  }
  return completed;
}

function buildSideBreakdown(
  state: GameState,
  tileIds: number[],
  cash: number,
  jailCards: number,
  completedGroups: string[],
  receiverId: string,
  nextProps: GameState['properties'],
): TradeSideBreakdown {
  const tiles = tilesFor(state.config.map);
  let propertyValue = 0;
  let potentialRent = 0;
  for (const tid of tileIds) {
    const tile = tiles[tid];
    if (!tile) continue;
    const prop = state.properties[tid];
    const basePrice = tile.price ?? 100;
    propertyValue += prop?.mortgaged ? Math.round(basePrice * 0.5) : basePrice;
    const baseRent = tile.rents?.[0] ?? 10;
    let rentScore = baseRent * 2.2;
    if (tile.group) {
      const gTiles = tiles.filter((t) => t.group === tile.group);
      if (gTiles.every((t) => nextProps[t.id]?.ownerId === receiverId)) {
        rentScore *= 1.6;
      }
    }
    potentialRent += Math.round(rentScore);
  }
  const monopolyBonus = completedGroups.length * MONOPOLY_BONUS;
  const cashValue = Math.max(0, Math.round(cash));
  const jailCardsValue = Math.max(0, Math.round(jailCards)) * JAIL_CARD_VALUE;
  const total = propertyValue + potentialRent + monopolyBonus + cashValue + jailCardsValue;
  return { propertyValue, potentialRent, monopolyBonus, cashValue, jailCardsValue, completedGroups, total };
}

export function evaluateTradeFairness(
  state: GameState,
  viewerId: string,
  fromId: string,
  toId: string,
  offerMoney: number,
  requestMoney: number,
  offerTiles: number[],
  requestTiles: number[],
  offerJailCards = 0,
  requestJailCards = 0,
): TradeValuation {
  const nextProps: GameState['properties'] = { ...state.properties };
  for (const tid of offerTiles) {
    if (nextProps[tid]) nextProps[tid] = { ...nextProps[tid], ownerId: toId };
  }
  for (const tid of requestTiles) {
    if (nextProps[tid]) nextProps[tid] = { ...nextProps[tid], ownerId: fromId };
  }

  const fromCompletes = computeCompletedGroups(state, nextProps, fromId);
  const toCompletes = computeCompletedGroups(state, nextProps, toId);

  const fromGives = buildSideBreakdown(state, offerTiles, offerMoney, offerJailCards, toCompletes, toId, nextProps);
  const toGives = buildSideBreakdown(state, requestTiles, requestMoney, requestJailCards, fromCompletes, fromId, nextProps);

  const viewerIsFrom = viewerId === fromId;
  const give = viewerIsFrom ? fromGives : toGives;
  const receive = viewerIsFrom ? toGives : fromGives;

  const isEmpty =
    offerMoney === 0 &&
    requestMoney === 0 &&
    offerTiles.length === 0 &&
    requestTiles.length === 0 &&
    offerJailCards === 0 &&
    requestJailCards === 0;

  if (isEmpty) {
    return {
      verdict: 'fair',
      symbol: '✓',
      label: 'Justo',
      explanation: 'Añade propiedades o dinero para valorar el trato.',
      delta: 0,
      give,
      receive,
    };
  }

  const delta = receive.total - give.total;
  const ratio = Math.abs(delta) / Math.max(120, give.total, receive.total);
  const rivalGetsMonopolyAlone = give.completedGroups.length > 0 && receive.completedGroups.length === 0;
  const viewerGetsMonopolyAlone = receive.completedGroups.length > 0 && give.completedGroups.length === 0;

  let verdict: TradeVerdict = 'acceptable';
  if (delta <= -120 || (ratio >= 0.35 && delta < 0) || (rivalGetsMonopolyAlone && delta < 40)) {
    verdict = 'risky';
  } else if (Math.abs(delta) <= 75 && ratio <= 0.22 && !rivalGetsMonopolyAlone) {
    verdict = 'fair';
  }

  const symbol = verdict === 'fair' ? '✓' : verdict === 'acceptable' ? '≈' : '⚠';
  const label = verdict === 'fair' ? 'Justo' : verdict === 'acceptable' ? 'Aceptable' : 'Riesgoso';

  let explanation: string;
  if (rivalGetsMonopolyAlone && verdict === 'risky') {
    explanation = `El rival completaría ${give.completedGroups[0]} (renta alta). Pide más efectivo o propiedad.`;
  } else if (viewerGetsMonopolyAlone && delta >= -40) {
    explanation = `Completarías ${receive.completedGroups[0]} con gran potencial de renta.`;
  } else if (verdict === 'fair') {
    explanation = `Equilibrio cercano (dif. ${delta >= 0 ? '+' : '−'}$${Math.abs(delta)}) entre propiedades, efectivo y renta potencial.`;
  } else if (delta < 0) {
    explanation = `Entregas ~$${Math.abs(delta)} más de valor real (considerando renta y monopolios).`;
  } else {
    explanation = `Trato favorable (+$${delta} en valor estimado). Puede que el rival contraoferte.`;
  }

  return { verdict, symbol, label, explanation, delta, give, receive };
}

export function buildSmartCounterOffer(state: GameState, trade: TradeOffer): SmartCounterOffer {
  const me = state.players.find((p) => p.id === trade.toId);
  const partner = state.players.find((p) => p.id === trade.fromId);
  const myMaxCash = Math.max(0, me?.money ?? 0);
  const partnerMaxCash = Math.max(0, partner?.money ?? 0);

  // Swap perspective: as trade.toId, I offer trade.request* and ask for trade.offer*
  const baseEval = evaluateTradeFairness(
    state,
    trade.toId,
    trade.toId,
    trade.fromId,
    trade.requestMoney,
    trade.offerMoney,
    trade.requestTiles,
    trade.offerTiles,
    trade.requestJailCards,
    trade.offerJailCards,
  );

  // Need to shift net cash by -delta (rounded to $10) so my delta moves near 0
  let offerMoney = Math.max(0, trade.requestMoney);
  let requestMoney = Math.max(0, trade.offerMoney);
  const targetShift = Math.round(-baseEval.delta / 10) * 10;

  if (targetShift > 0) {
    // I am losing value -> ask partner for more cash, or reduce cash I offer first
    const cutOffer = Math.min(offerMoney, targetShift);
    offerMoney -= cutOffer;
    const rem = targetShift - cutOffer;
    requestMoney = Math.min(partnerMaxCash, requestMoney + rem);
  } else if (targetShift < 0) {
    // I am getting too much value -> offer a bit more cash or reduce cash I request
    const giveBack = Math.abs(targetShift);
    const cutReq = Math.min(requestMoney, giveBack);
    requestMoney -= cutReq;
    const rem = giveBack - cutReq;
    offerMoney = Math.min(myMaxCash, offerMoney + rem);
  }

  const netShift = (requestMoney - trade.offerMoney) - (offerMoney - trade.requestMoney);
  const adjustmentNote =
    netShift > 0
      ? `Ajuste sugerido: +$${netShift} a tu favor para equilibrar el trato.`
      : netShift < 0
        ? `Ajuste sugerido: −$${Math.abs(netShift)} para hacerlo más justo al rival.`
        : 'El trato ya está equilibrado en efectivo.';

  return {
    offerMoney,
    requestMoney,
    offerTiles: [...trade.requestTiles],
    requestTiles: [...trade.offerTiles],
    offerJailCards: trade.requestJailCards,
    requestJailCards: trade.offerJailCards,
    adjustmentNote,
  };
}
