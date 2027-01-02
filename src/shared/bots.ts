import { GROUP_META, JAIL_FINE, tilesFor } from './board';
import { calculateRent, getBuildingSupply, getJailFine, groupHasImprovements, groupHasMortgaged, ownsFullGroup, type RngFn } from './engine';
import type { BotDifficulty, ClientMessage, GameState, Player } from './types';

export type BotPersonality = 'ahorrador' | 'inversionista' | 'constructor' | 'negociador';

export const BOT_PERSONALITY_META: Record<BotPersonality, { label: string; trait: string; reserveMult: number; tradeMult: number; auctionMult: number }> = {
  ahorrador: { label: 'Ahorrador', trait: 'Cuida su efectivo', reserveMult: 1.25, tradeMult: 1.08, auctionMult: 0.9 },
  inversionista: { label: 'Inversionista', trait: 'Puja fuerte por zonas', reserveMult: 0.9, tradeMult: 1.02, auctionMult: 1.15 },
  constructor: { label: 'Constructor', trait: 'Prioriza obras y renta', reserveMult: 0.85, tradeMult: 1.0, auctionMult: 1.05 },
  negociador: { label: 'Negociador', trait: 'Abierto a trueques', reserveMult: 1.0, tradeMult: 0.9, auctionMult: 1.0 },
};

const PERSONALITIES: BotPersonality[] = ['ahorrador', 'inversionista', 'constructor', 'negociador'];

export function getBotPersonality(player: Pick<Player, 'id' | 'avatar' | 'name'>): BotPersonality {
  const key = `${player.avatar}:${player.id}:${player.name}`;
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return PERSONALITIES[(h >>> 0) % PERSONALITIES.length];
}

export function getRivalMemoryLine(
  name: string,
  personality: BotPersonality,
  record?: { winsAgainst: number; lossesAgainst: number },
): string {
  const wins = record?.winsAgainst ?? 0;
  const losses = record?.lossesAgainst ?? 0;
  if (wins > losses && wins > 0) {
    const winLines: Record<BotPersonality, string> = {
      ahorrador: `“Hoy no me confío, ya me ganaste ${wins} ${wins === 1 ? 'vez' : 'veces'}.”`,
      inversionista: `“Revancha pendiente: llevas ${wins} arriba sobre ${name}.”`,
      constructor: `“Esta vez voy a levantar obra más rápido que tú.”`,
      negociador: `“Buen rival: ya me sacaste ventaja en ${wins} partidas.”`,
    };
    return winLines[personality];
  }
  if (losses > wins && losses > 0) {
    const lossLines: Record<BotPersonality, string> = {
      ahorrador: `“Mi alcancía te lleva ${losses}-${wins}. ¿Te animas a empatar?”`,
      inversionista: `“Ya te vencí ${losses} ${losses === 1 ? 'vez' : 'veces'}, vamos por otra.”`,
      constructor: `“Mis fincas mandan (${losses}-${wins}). ¡A ver si remontas!”`,
      negociador: `“La suerte me ha sonreído ${losses}-${wins} contra ti.”`,
    };
    return lossLines[personality];
  }
  if (wins > 0 && wins === losses) {
    return `“Vamos empatados ${wins}-${losses}. ¡El desempate es hoy!”`;
  }
  const freshLines: Record<BotPersonality, string> = {
    ahorrador: '“Prefiero cuidar cada peso y comprar con calma.”',
    inversionista: '“Me encanta pujar fuerte por los mejores terrenos.”',
    constructor: '“Apenas completo un grupo, empiezo a construir.”',
    negociador: '“Siempre escucho un buen trueque entre vecinos.”',
  };
  return freshLines[personality];
}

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
function cashReserve(state: GameState, bot: Player, diff: BotDifficulty, personality: BotPersonality) {
  const pMeta = BOT_PERSONALITY_META[personality];
  const minimum = Math.round(getDifficultyReserve(diff) * pMeta.reserveMult);
  if (diff === 'easy') return minimum;
  let exposure = 0;
  const tiles = tilesFor(state.config.map);
  for (let roll = 2; roll <= 12; roll++) {
    const id = (bot.position + roll) % tiles.length;
    const owner = state.properties[id]?.ownerId;
    if (owner && owner !== bot.id) {
      const weight = (6 - Math.abs(7 - roll)) / 6;
      exposure = Math.max(exposure, calculateRent(state, id, roll, bot.id) * weight);
    }
  }
  return Math.max(minimum, Math.ceil(exposure * (diff === 'hard' ? 1 : 0.7) * pMeta.reserveMult));
}

function estimateTileValue(
  state: GameState,
  bot: Player,
  tileId: number,
  diff: BotDifficulty,
  personality: BotPersonality,
): number {
  const tiles = tilesFor(state.config.map);
  const tile = tiles[tileId];
  if (!tile || !tile.price) return 0;
  let value = tile.price;

  if (tile.group) {
    const groupTiles = GROUP_META[tile.group].tiles;
    const ownedByBot = groupTiles.filter((tid) => state.properties[tid]?.ownerId === bot.id).length;
    if (ownedByBot === groupTiles.length - 1) {
      value *= personality === 'constructor' ? 1.48 : 1.35;
    } else if (ownedByBot > 0) {
      value *= 1.15;
    }

    // Anti-monopoly blocking: boost value if any rival is one tile away from completing this group
    const rivalThreat = state.players.some((p) => {
      if (p.id === bot.id || p.bankrupt) return false;
      const ownedByRival = groupTiles.filter((tid) => state.properties[tid]?.ownerId === p.id).length;
      return ownedByRival === groupTiles.length - 1;
    });
    if (rivalThreat && diff !== 'easy') {
      value *= diff === 'hard' ? 1.38 : 1.2;
    }
  } else if (tile.type === 'station') {
    const ownedStations = tiles.filter(
      (t) => t.type === 'station' && t.id !== tile.id && state.properties[t.id]?.ownerId === bot.id,
    ).length;
    const stationScale = [1.0, 1.2, 1.45, 1.7][Math.min(3, ownedStations)];
    value *= stationScale;
  }

  if (diff === 'easy') value *= 0.75;
  if (diff === 'hard') value *= 1.1;
  return Math.round(value);
}

function isLateGameDanger(state: GameState, botId: string): boolean {
  const tiles = tilesFor(state.config.map);
  const buyables = tiles.filter((t) => Boolean(t.price));
  if (!buyables.length) return false;
  const ownedCount = buyables.filter((t) => Boolean(state.properties[t.id]?.ownerId)).length;
  const rivalsHaveBuilds = Object.values(state.properties).some(
    (p) => p.ownerId && p.ownerId !== botId && !p.mortgaged && p.level >= 1,
  );
  return ownedCount / buyables.length >= 0.6 && rivalsHaveBuilds;
}

export function decideBotAction(
  state: GameState,
  botId: string,
  rng: RngFn = Math.random,
): ClientMessage | null {
  const bot = state.players.find((p) => p.id === botId);
  if (!bot || bot.bankrupt) return null;
  const diff: BotDifficulty = bot.botDifficulty ?? state.config.botDifficulty ?? 'medium';
  const personality = getBotPersonality(bot);
  const pMeta = BOT_PERSONALITY_META[personality];

  // Respond to pending trade directed at the bot
  if (state.pendingTrade && state.pendingTrade.toId === bot.id) {
    const trade = state.pendingTrade;
    const tiles = tilesFor(state.config.map);
    const value = (ids: number[], selling: boolean) => ids.reduce((sum, id) => {
      const tile = tiles[id];
      const price = tile.price ?? 0;
      if (state.properties[id].mortgaged) return sum + Math.floor(price * 0.45);
      if (selling && tile.group && ownsFullGroup(state, botId, tile.group))
        return sum + price * (diff === 'hard' ? 2 : 1.5);
      return sum + estimateTileValue(state, bot, id, diff, personality);
    }, 0);
    const cash = trade.offerMoney - trade.requestMoney;
    const passes = trade.offerJailCards - trade.requestJailCards;
    const offerScore = value(trade.offerTiles, false) + Math.max(0, cash) + Math.max(0, passes) * JAIL_FINE;
    const requestScore = value(trade.requestTiles, true) + Math.max(0, -cash) + Math.max(0, -passes) * JAIL_FINE;
    const threshold = (diff === 'hard' ? 1.05 : diff === 'easy' ? 0.8 : 0.95) * pMeta.tradeMult;
    if (offerScore >= requestScore * threshold && bot.money >= trade.requestMoney &&
        (cash >= 0 || bot.money + cash >= cashReserve(state, bot, diff, personality))) {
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
      bot.money - Math.floor(cashReserve(state, bot, diff, personality) * 0.5),
      Math.round(estimateTileValue(state, bot, auction.tileId, diff, personality) * pMeta.auctionMult),
    );
    if (bot.money >= minBid && minBid <= maxWilling) {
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
    if (state.config.houseRules?.modernBank && !bot.bankLoan && bot.money + 200 >= state.pendingDebt.amount) {
      return { type: 'TAKE_LOAN' };
    }
    const tiles = tilesFor(state.config.map);
    // Try selling an improvement evenly
    for (const [tidStr, prop] of Object.entries(state.properties)) {
      if (prop.ownerId !== bot.id || prop.level <= 0) continue;
      const tid = Number(tidStr);
      const tile = tiles[tid];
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
      const tile = tiles[tid];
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
      const lateDanger = diff !== 'easy' && isLateGameDanger(state, bot.id);
      if (lateDanger && bot.jailTurns < 2) {
        // Smart late-game shelter: try rolling doubles instead of paying/spending card early
        return { type: 'ROLL_DICE' };
      }
      if (bot.jailCards > 0) return { type: 'USE_JAIL_CARD' };
      const fine = getJailFine(state, bot);
      if (bot.money >= fine + getDifficultyReserve(diff) && bot.jailTurns >= 1) {
        return { type: 'PAY_JAIL_FINE' };
      }
    }
    return { type: 'ROLL_DICE' };
  }

  if (state.phase === 'awaiting_buy' && state.pendingTileId !== null) {
    const tiles = tilesFor(state.config.map);
    const tile = tiles[state.pendingTileId];
    const price = tile?.price ?? 0;
    const reserve = cashReserve(state, bot, diff, personality);
    const discounted = Math.max(10, Math.round(price * 0.75));
    if (state.config.houseRules?.dealCards && bot.dealCards?.includes('descuento_25') && bot.money >= discounted + reserve * 0.3) {
      return { type: 'PLAY_DEAL_CARD', cardId: 'descuento_25' };
    }
    const group = tile.group && GROUP_META[tile.group].tiles;
    const completes = group && group.every((id) => id === tile.id || state.properties[id].ownerId === bot.id);
    const blocksRival = Boolean(
      group &&
      diff !== 'easy' &&
      state.players.some(
        (p) => p.id !== bot.id && !p.bankrupt && group.filter((id) => state.properties[id]?.ownerId === p.id).length === group.length - 1,
      ),
    );
    const protectedCash = completes ? reserve * 0.3 : blocksRival ? reserve * 0.55 : reserve * 0.85;
    if (bot.money >= price + protectedCash) {
      return { type: 'BUY_PROPERTY' };
    }
    if (bot.money >= price && diff === 'easy' && rng() > 0.35) {
      return { type: 'BUY_PROPERTY' };
    }
    return { type: 'DECLINE_PROPERTY' };
  }

  if (state.phase === 'turn_end') {
    const reserve = cashReserve(state, bot, diff, personality);
    const tiles = tilesFor(state.config.map);

    if (state.config.houseRules?.dealCards && bot.dealCards?.length) {
      if (bot.dealCards.includes('bono_plaza') && bot.money < reserve + 160) {
        return { type: 'PLAY_DEAL_CARD', cardId: 'bono_plaza' };
      }
      if (bot.dealCards.includes('escudo_renta') && !bot.rentShield && isLateGameDanger(state, bot.id)) {
        return { type: 'PLAY_DEAL_CARD', cardId: 'escudo_renta' };
      }
    }

    if (bot.bankLoan && bot.bankLoan > 0 && bot.money >= bot.bankLoan + reserve) {
      return { type: 'REPAY_LOAN' };
    }

    // 1. Unmortgage recovery (prioritize properties that complete a full color group)
    let bestUnmortgage: number | null = null;
    let bestUnmortgageCompletes = false;
    for (const [tidStr, prop] of Object.entries(state.properties)) {
      if (prop.ownerId !== bot.id || !prop.mortgaged) continue;
      const tid = Number(tidStr);
      const tile = tiles[tid];
      if (!tile?.price) continue;
      const cost = Math.ceil(tile.price * 0.55);
      if (bot.money < cost + reserve) continue;
      const completes = Boolean(tile.group && ownsFullGroup(state, bot.id, tile.group));
      if (bestUnmortgage === null || (completes && !bestUnmortgageCompletes)) {
        bestUnmortgage = tid;
        bestUnmortgageCompletes = completes;
      }
    }
    if (bestUnmortgage !== null && (bestUnmortgageCompletes || personality !== 'constructor')) {
      return { type: 'UNMORTGAGE', tileId: bestUnmortgage };
    }

    // 2. Build evenly on completed groups
    const scarcity = state.config.houseRules?.buildingScarcity !== false;
    const supply = scarcity ? getBuildingSupply(state) : null;
    const buildReserve = personality === 'constructor' ? Math.round(reserve * 0.75) : reserve;
    for (const [tidStr, prop] of Object.entries(state.properties)) {
      if (prop.ownerId !== bot.id || prop.level >= 5 || prop.mortgaged) continue;
      if (supply && (prop.level < 4 ? supply.housesLeft < 1 : supply.hotelsLeft < 1)) continue;
      const tid = Number(tidStr);
      const tile = tiles[tid];
      if (!tile || tile.type !== 'property' || !tile.group || !tile.upgradeCost) continue;
      if (!ownsFullGroup(state, bot.id, tile.group)) continue;
      if (groupHasMortgaged(state, tile.group)) continue;
      const minLvl = Math.min(...GROUP_META[tile.group].tiles.map((id) => state.properties[id]?.level ?? 0));
      if (prop.level > minLvl) continue;
      if (bot.money >= tile.upgradeCost + buildReserve) {
        return { type: 'BUILD', tileId: tid };
      }
    }

    // 2b. Build group specialty 3D upgrade (+20% rent)
    if (state.config.houseRules?.groupUpgrades && bot.money >= 80 + buildReserve) {
      for (const [tidStr, prop] of Object.entries(state.properties)) {
        if (prop.ownerId !== bot.id || prop.level < 1 || prop.specialty || prop.mortgaged) continue;
        const tid = Number(tidStr);
        const tile = tiles[tid];
        if (!tile?.group || !ownsFullGroup(state, bot.id, tile.group) || groupHasMortgaged(state, tile.group)) continue;
        return { type: 'BUILD_SPECIALTY', tileId: tid };
      }
    }

    if (state.config.houseRules?.modernBank && !bot.rentInsurance && bot.money >= 240 + reserve && isLateGameDanger(state, bot.id)) {
      return { type: 'BUY_INSURANCE' };
    }

    if (bestUnmortgage !== null) {
      return { type: 'UNMORTGAGE', tileId: bestUnmortgage };
    }

    return { type: 'END_TURN' };
  }

  return null;
}

/** v3.41 · Frases cortas de bots al hacer jugadas grandes (sin apilar mensajes). */
export function getBotBigPlayLine(
  personality: BotPersonality,
  kind: 'buy' | 'build' | 'rent_in' | 'auction',
): string {
  const lines: Record<BotPersonality, Record<'buy' | 'build' | 'rent_in' | 'auction', string>> = {
    inversionista: {
      buy: '¡Buena inversión!',
      build: 'A subir la renta',
      rent_in: 'Gracias por la renta',
      auction: '¡Mía en subasta!',
    },
    negociador: {
      buy: 'Buen terreno para tratar',
      build: 'Esto ya vale oro',
      rent_in: 'Todo suma al negocio',
      auction: '¡Gran trato cerrado!',
    },
    ahorrador: {
      buy: 'Compra segura',
      build: 'Con calma y firme',
      rent_in: 'Un respiro extra',
      auction: 'Dentro del presupuesto',
    },
    constructor: {
      buy: '¡Me la juego!',
      build: '¡A lo grande!',
      rent_in: '¡Qué buen cobro!',
      auction: '¡Suerte y al martillo!',
    },
  };
  return lines[personality]?.[kind] ?? '¡Buena jugada!';
}
