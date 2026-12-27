import { GROUP_META, JAIL_FINE, tilesFor } from './board';
import { calculateRent, getBuildingSupply, getJailFine, groupHasImprovements, groupHasMortgaged, ownsFullGroup, type RngFn } from './engine';
import type { BotDifficulty, ClientMessage, GameState, Player } from './types';

function getDifficultyReserve(diff: BotDifficulty): number {
  switch (diff) {
    case 'easy':
      return 250;
    case 'hard':
      return 120;
    case 'medium':
    default:
      return 180;
  }
}

// Budget for the most expensive reachable opponent within a single roll.
// Use the actual season, mode and utility multiplier for each landing.
function cashReserve(state: GameState, bot: Player, diff: BotDifficulty) {
  const minimum = getDifficultyReserve(diff);
  if (diff === 'easy') return minimum;
  let exposure = 0;
  for (let roll = 2; roll <= 12; roll++) {
    const id = (bot.position + roll) % tilesFor(state.config.map).length;
    const owner = state.properties[id]?.ownerId;
    if (owner && owner !== bot.id) {
      const weight = (6 - Math.abs(7 - roll)) / 6;
      exposure = Math.max(exposure, calculateRent(state, id, roll, bot.id) * weight);
    }
  }
  return Math.max(minimum, Math.ceil(exposure * (diff === 'hard' ? 1 : .7)));
}

function estimateTileValue(state: GameState, bot: Player, tileId: number, diff: BotDifficulty): number {
  const tile = tilesFor(state.config.map)[tileId];
  if (!tile || !tile.price) return 0;
  let value = tile.price;
  if (tile.group) {
    const groupTiles = GROUP_META[tile.group].tiles;
    const ownedByBot = groupTiles.filter((tid) => state.properties[tid]?.ownerId === bot.id).length;
    if (ownedByBot === groupTiles.length - 1) value *= 1.35;
    else if (ownedByBot > 0) value *= 1.15;
  }
  if (diff === 'easy') value *= 0.75;
  if (diff === 'hard') value *= 1.1;
  return Math.round(value);
}

export function decideBotAction(
  state: GameState,
  botId: string,
  rng: RngFn = Math.random,
): ClientMessage | null {
  const bot = state.players.find((p) => p.id === botId);
  if (!bot || bot.bankrupt) return null;
  const diff: BotDifficulty = bot.botDifficulty ?? state.config.botDifficulty ?? 'medium';

  // Respond to pending trade directed at the bot
  if (state.pendingTrade && state.pendingTrade.toId === bot.id) {
    const trade = state.pendingTrade;
    // Evaluate the net difference so adding the same cash on both sides cannot
    // inflate the bot's tolerance. Breaking a complete zone costs future rent.
    const value = (ids: number[], selling: boolean) => ids.reduce((sum, id) => {
      const tile = tilesFor(state.config.map)[id];
      const price = tile.price ?? 0;
      if (state.properties[id].mortgaged) return sum + Math.floor(price * .45);
      if (selling && tile.group && ownsFullGroup(state, botId, tile.group))
        return sum + price * (diff === 'hard' ? 2 : 1.5);
      return sum + estimateTileValue(state, bot, id, diff);
    }, 0);
    const cash = trade.offerMoney - trade.requestMoney;
    const passes = trade.offerJailCards - trade.requestJailCards;
    const offerScore = value(trade.offerTiles, false) + Math.max(0, cash) + Math.max(0, passes) * JAIL_FINE;
    const requestScore = value(trade.requestTiles, true) + Math.max(0, -cash) + Math.max(0, -passes) * JAIL_FINE;
    const threshold = diff === 'hard' ? 1.05 : diff === 'easy' ? 0.8 : 0.95;
    if (offerScore >= requestScore * threshold && bot.money >= trade.requestMoney &&
        (cash >= 0 || bot.money + cash >= cashReserve(state, bot, diff))) {
      return { type: 'ACCEPT_TRADE', tradeId: trade.id };
    }
    return { type: 'REJECT_TRADE', tradeId: trade.id };
  }

  // Auction phase
  if (state.phase === 'auction' && state.auction) {
    const auction = state.auction;
    if (auction.passedIds.includes(bot.id)) return null;
    if (auction.highestBidderId === bot.id) return null;
    const minBid = Math.max(10, auction.highestBid + 10);
    const maxWilling = Math.min(
      bot.money - Math.floor(cashReserve(state, bot, diff) * 0.5),
      estimateTileValue(state, bot, auction.tileId, diff),
    );
    if (bot.money >= minBid && minBid <= maxWilling) {
      // Move quickly through early bids, slowing near the valuation ceiling.
      const bump = Math.floor((maxWilling - minBid) / 40) * 10;
      return { type: 'PLACE_BID', amount: minBid + bump };
    }
    return { type: 'PASS_AUCTION' };
  }

  // Debt resolution phase
  if (state.phase === 'resolving_debt' && state.pendingDebt?.debtorId === bot.id) {
    if (bot.money >= state.pendingDebt.amount) {
      return { type: 'RESOLVE_DEBT' };
    }
    // Try selling an improvement evenly
    for (const [tidStr, prop] of Object.entries(state.properties)) {
      if (prop.ownerId !== bot.id || prop.level <= 0) continue;
      const tid = Number(tidStr);
      const tile = tilesFor(state.config.map)[tid];
      if (!tile?.group) continue;
      const maxLvl = Math.max(...GROUP_META[tile.group].tiles.map((id) => state.properties[id]?.level ?? 0));
      if (prop.level === maxLvl) {
        return { type: 'SELL_IMPROVEMENT', tileId: tid };
      }
    }
    // Try mortgaging an unmortgaged property without group improvements
    for (const [tidStr, prop] of Object.entries(state.properties)) {
      if (prop.ownerId !== bot.id || prop.mortgaged) continue;
      const tid = Number(tidStr);
      const tile = tilesFor(state.config.map)[tid];
      if (!tile) continue;
      if (tile.group && groupHasImprovements(state, tile.group)) continue;
      return { type: 'MORTGAGE', tileId: tid };
    }
    return { type: 'DECLARE_BANKRUPTCY' };
  }

  const currentId = state.turnOrder[state.currentTurnIndex];
  if (currentId !== bot.id) return null;

  if (state.phase === 'rolling') {
    if (bot.inJail) {
      if (bot.jailCards > 0) return { type: 'USE_JAIL_CARD' };
      const fine = getJailFine(state, bot);
      if (bot.money >= fine + getDifficultyReserve(diff) && bot.jailTurns >= 1) {
        return { type: 'PAY_JAIL_FINE' };
      }
    }
    return { type: 'ROLL_DICE' };
  }

  if (state.phase === 'awaiting_buy' && state.pendingTileId !== null) {
    const tile = tilesFor(state.config.map)[state.pendingTileId];
    const price = tile?.price ?? 0;
    const reserve = cashReserve(state, bot, diff);
    const group = tile.group && GROUP_META[tile.group].tiles;
    const completes = group && group.every(id => id === tile.id || state.properties[id].ownerId === bot.id);
    const protectedCash = completes ? reserve * .35 : reserve * .85;
    if (bot.money >= price + protectedCash) {
      return { type: 'BUY_PROPERTY' };
    }
    if (bot.money >= price && diff === 'easy' && rng() > 0.35) {
      return { type: 'BUY_PROPERTY' };
    }
    return { type: 'DECLINE_PROPERTY' };
  }

  if (state.phase === 'turn_end') {
    const reserve = cashReserve(state, bot, diff);
    const scarcity = state.config.houseRules?.buildingScarcity !== false;
    const supply = scarcity ? getBuildingSupply(state) : null;
    for (const [tidStr, prop] of Object.entries(state.properties)) {
      if (prop.ownerId !== bot.id || prop.level >= 5 || prop.mortgaged) continue;
      if (supply && (prop.level < 4 ? supply.housesLeft < 1 : supply.hotelsLeft < 1)) continue;
      const tid = Number(tidStr);
      const tile = tilesFor(state.config.map)[tid];
      if (!tile || tile.type !== 'property' || !tile.group || !tile.upgradeCost) continue;
      if (!ownsFullGroup(state, bot.id, tile.group)) continue;
      if (groupHasMortgaged(state, tile.group)) continue;
      const minLvl = Math.min(...GROUP_META[tile.group].tiles.map((id) => state.properties[id]?.level ?? 0));
      if (prop.level > minLvl) continue;
      if (bot.money >= tile.upgradeCost + reserve) {
        return { type: 'BUILD', tileId: tid };
      }
    }
    return { type: 'END_TURN' };
  }

  return null;
}
