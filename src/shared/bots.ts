import { GROUP_META, JAIL_FINE, TILES } from './board';
import { groupHasImprovements, groupHasMortgaged, ownsFullGroup, type RngFn } from './engine';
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

function estimateTileValue(state: GameState, bot: Player, tileId: number, diff: BotDifficulty): number {
  const tile = TILES[tileId];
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
    let offerScore = trade.offerMoney + trade.offerJailCards * 50;
    let requestScore = trade.requestMoney + trade.requestJailCards * 50;
    for (const tid of trade.offerTiles) offerScore += estimateTileValue(state, bot, tid, diff);
    for (const tid of trade.requestTiles) requestScore += estimateTileValue(state, bot, tid, diff);

    const threshold = diff === 'hard' ? 1.05 : diff === 'easy' ? 0.8 : 0.95;
    if (offerScore >= requestScore * threshold && bot.money >= trade.requestMoney) {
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
      bot.money - Math.floor(getDifficultyReserve(diff) * 0.5),
      estimateTileValue(state, bot, auction.tileId, diff),
    );
    if (bot.money >= minBid && minBid <= maxWilling) {
      const bump = diff === 'hard' && minBid + 10 <= maxWilling && rng() > 0.5 ? 10 : 0;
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
      const tile = TILES[tid];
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
      const tile = TILES[tid];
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
      if (bot.money >= JAIL_FINE + getDifficultyReserve(diff) && bot.jailTurns >= 1) {
        return { type: 'PAY_JAIL_FINE' };
      }
    }
    return { type: 'ROLL_DICE' };
  }

  if (state.phase === 'awaiting_buy' && state.pendingTileId !== null) {
    const tile = TILES[state.pendingTileId];
    const price = tile?.price ?? 0;
    const reserve = getDifficultyReserve(diff);
    if (bot.money >= price + (diff === 'hard' ? 40 : reserve * 0.4)) {
      return { type: 'BUY_PROPERTY' };
    }
    if (bot.money >= price && diff === 'easy' && rng() > 0.35) {
      return { type: 'BUY_PROPERTY' };
    }
    return { type: 'DECLINE_PROPERTY' };
  }

  if (state.phase === 'turn_end') {
    const reserve = getDifficultyReserve(diff);
    for (const [tidStr, prop] of Object.entries(state.properties)) {
      if (prop.ownerId !== bot.id || prop.level >= 5 || prop.mortgaged) continue;
      const tid = Number(tidStr);
      const tile = TILES[tid];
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
