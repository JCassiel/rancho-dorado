import {
  AUCTION_DURATION_MS,
  BANK_HOTELS,
  BANK_HOUSES,
  MAX_PLAYER_NAME_LENGTH,
  AVATARS,
  BOARD_SIZE,
  BUYABLE_TYPES,
  cardFor, roster, tilesFor,
  CHANCE_CARDS,
  COMMUNITY_CARDS,
  GROUP_META,
  JAIL_FINE,
  JAIL_TILE_ID,
  MAX_PLAYERS,
  MIN_PLAYERS,
  PASS_START_REWARD,
  REST_TILE_ID,
  STARTING_MONEY,
  STATION_IDS,
  TILES,
  UTILITY_IDS,
  getMortgageValue,
  getUnmortgageCost,
} from './board';
import {
  FESTIVAL_EVENTS,
  RANCH_DISCOVERIES,
  SEASON_ORDER,
  createActiveEvent,
} from './content';
import { getDailySeedString, hashSeed, mulberry32 } from './rng';
import type {
  AvatarId,
  BotDifficulty,
  Card,
  CardDeckType,
  GameConfig,
  GameState,
  HouseRules,
  LogEntry,
  MoneyEventKind,
  Player,
  PlayerStats,
  PropertyState,
  TeamId,
  Tile,
  TradeOffer,
} from './types';

export type RngFn = () => number;

export interface EngineResult {
  state: GameState;
  error?: string;
  session?: { playerId: string; sessionToken: string };
}

const BOT_NAMES = ['Don Aurelio', 'Doña Lupita', 'Mateo Zarza', 'Carmela Sol', 'Pancho Yunque', 'Fabiola Trigo', 'Chava Agave', 'Ofelia Miel', 'Ramiro Sierra', 'Paloma Alba'];

function nowMs(): number {
  return Date.now();
}

function randomId(prefix = 'id'): string {
  const bytes = new Uint8Array(prefix === 'tok' ? 24 : 6);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${hex}`;
}

function shuffle<T>(arr: T[], rng: RngFn): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function cloneState(state: GameState): GameState {
  return structuredClone(state);
}

function createEmptyStats(): PlayerStats {
  return {
    turnsTaken: 0,
    propertiesBought: 0,
    rentCollected: 0,
    rentPaid: 0,
    timesPassedStart: 0,
    doublesRolled: 0,
    tradesCompleted: 0,
    auctionsWon: 0,
    buildsDone: 0,
    jailVisits: 0,
    jailEscapes: 0,
    jailDoublesEscapes: 0,
    jailBailPaid: 0,
    jailCardsUsed: 0,
    jackpotsWon: 0,
    mortgagesDone: 0,
    unmortgagesDone: 0,
    debtsSurvived: 0,
  };
}

export function normalizeHouseRules(rules?: HouseRules): Required<HouseRules> {
  const fine = typeof rules?.jailFine === 'number' && Number.isSafeInteger(rules.jailFine)
    ? Math.max(10, Math.min(500, rules.jailFine))
    : JAIL_FINE;
  return {
    freeParkingPot: Boolean(rules?.freeParkingPot),
    doubleOnStart: Boolean(rules?.doubleOnStart),
    noRentInJail: Boolean(rules?.noRentInJail),
    buildingScarcity: rules?.buildingScarcity !== undefined ? Boolean(rules.buildingScarcity) : true,
    valleyEvents: Boolean(rules?.valleyEvents),
    jailFine: fine,
  };
}

export function createDefaultConfig(partial?: Partial<GameConfig>): GameConfig {
  const mode = partial?.mode ?? 'classic';
  const defaultMaxRounds =
    mode === 'duel' ? 5 : mode === 'boom' ? 12 : mode === 'sprint' ? 8 : mode === 'quick'
      ? 20
      : mode === 'coop'
        ? 25
        : mode === 'teams'
          ? 25
          : mode === 'fiesta'
            ? 24
            : mode === 'daily'
              ? 18
              : null;

  return {
    mode,
    map: partial?.map === 'mexico' ? 'mexico' : 'valle',
    startingMoney: partial?.startingMoney ?? (mode === 'duel' ? 800 : mode === 'boom' ? 2000 : mode === 'sprint' ? 1000 : mode === 'quick' ? 1200 : mode === 'fiesta' ? 1600 : STARTING_MONEY),
    maxRounds: partial?.maxRounds !== undefined ? partial.maxRounds : defaultMaxRounds,
    turnTimerSec: partial?.turnTimerSec !== undefined ? partial.turnTimerSec : null,
    botDifficulty: partial?.botDifficulty ?? 'medium',
    auctionEnabled: partial?.auctionEnabled !== undefined ? partial.auctionEnabled : mode !== 'coop' && mode !== 'sprint' && mode !== 'duel',
    weatherEvents: partial?.weatherEvents !== undefined ? partial.weatherEvents : true,
    seed: partial?.seed,
    coopTarget: partial?.coopTarget ?? 2500,
    houseRules: normalizeHouseRules(partial?.houseRules),
  };
}

function cleanLogText(text: string): string {
  return text
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function addLog(state: GameState, text: string, tone: LogEntry['tone'] = 'info'): void {
  state.log.unshift({
    id: randomId('lg'),
    ts: nowMs(),
    text: cleanLogText(text),
    tone,
  });
  if (state.log.length > 80) state.log.length = 80;
}

function recordMoneyEvent(
  state: GameState,
  playerId: string,
  delta: number,
  reason: string,
  kind: MoneyEventKind,
  opts?: { otherPlayerId?: string; tileId?: number },
): void {
  if (delta === 0) return;
  state.seq += 1;
  state.recentMoneyEvents.push({
    seq: state.seq,
    ts: nowMs(),
    playerId,
    otherPlayerId: opts?.otherPlayerId,
    delta: Math.round(delta),
    reason,
    kind,
    tileId: opts?.tileId,
  });
  if (state.recentMoneyEvents.length > 24) {
    state.recentMoneyEvents = state.recentMoneyEvents.slice(-24);
  }
}

function setTurnDeadline(state: GameState, now = nowMs()): void {
  if (
    state.config.turnTimerSec &&
    state.config.turnTimerSec > 0 &&
    (state.phase === 'rolling' ||
      state.phase === 'awaiting_buy' ||
      state.phase === 'turn_end' ||
      state.phase === 'resolving_debt')
  ) {
    state.turnDeadlineAt = now + state.config.turnTimerSec * 1000;
  } else {
    state.turnDeadlineAt = null;
  }
}

function getTile(state: GameState, tileId: number): Tile {
  return tilesFor(state.config.map)[((tileId % BOARD_SIZE) + BOARD_SIZE) % BOARD_SIZE];
}

function getCurrentPlayer(state: GameState): Player | undefined {
  const id = state.turnOrder[state.currentTurnIndex];
  return state.players.find((p) => p.id === id);
}

function getPlayer(state: GameState, playerId: string): Player | undefined {
  return state.players.find((p) => p.id === playerId);
}

function getActivePlayers(state: GameState): Player[] {
  return state.players.filter((p) => !p.bankrupt);
}

function sanitizeName(name: string): string {
  const cleaned = name.replace(/\s+/g, ' ').trim().slice(0, MAX_PLAYER_NAME_LENGTH);
  return cleaned || 'Granjero';
}

function buildPath(from: number, to: number, forward = true): number[] {
  const path: number[] = [];
  if (from === to) return path;
  let cur = from;
  const step = forward ? 1 : -1;
  for (let i = 0; i < BOARD_SIZE; i++) {
    cur = (cur + step + BOARD_SIZE) % BOARD_SIZE;
    path.push(cur);
    if (cur === to) break;
  }
  return path;
}

export function createInitialProperties(): Record<number, PropertyState> {
  const props: Record<number, PropertyState> = {};
  for (const tile of TILES) {
    if (BUYABLE_TYPES.has(tile.type)) {
      props[tile.id] = { ownerId: null, level: 0, mortgaged: false };
    }
  }
  return props;
}

export function createInitialState(
  roomCode: string,
  rng: RngFn = Math.random,
  config?: Partial<GameConfig>,
): GameState {
  const resolvedConfig = createDefaultConfig(config);
  const actualRng =
    resolvedConfig.mode === 'daily'
      ? mulberry32(hashSeed(resolvedConfig.seed || getDailySeedString()))
      : rng;

  return {
    roomCode: roomCode.toUpperCase(),
    phase: 'lobby',
    config: resolvedConfig,
    players: [],
    turnOrder: [],
    currentTurnIndex: 0,
    properties: createInitialProperties(),
    lastDice: null,
    rolledDoubles: false,
    pendingTileId: null,
    auction: null,
    pendingDebt: null,
    pendingTrade: null,
    lastMove: null,
    lastCard: null,
    recentMoneyEvents: [],
    chanceDeck: shuffle(
      CHANCE_CARDS.map((c) => c.id),
      actualRng,
    ),
    communityDeck: shuffle(
      COMMUNITY_CARDS.map((c) => c.id),
      actualRng,
    ),
    log: [
      {
        id: randomId('lg'),
        ts: nowMs(),
        text: `¡Sala ${roomCode.toUpperCase()} creada! Esperando jugadores.`,
        tone: 'info',
      },
    ],
    chat: [],
    winnerId: null,
    winnerTeam: null,
    coopFund: 0,
    coopTarget: resolvedConfig.coopTarget ?? 2500,
    coopWon: false,
    turnNumber: 0,
    roundNumber: 0,
    season: 'primavera',
    weather: 'sol',
    marketMultiplier: 1,
    activeEvent: null,
    discoveries: {},
    turnDeadlineAt: null,
    freeParkingPot: 0,
    seq: 1,
    updatedAt: nowMs(),
  };
}

export function normalizeState(raw: Partial<GameState>): GameState {
  const base = createInitialState(raw.roomCode || 'RANCHO', Math.random, raw.config);
  const players: Player[] = (raw.players ?? []).map((p) => ({
    ...p,
    isBot: Boolean(p.isBot),
    stats: { ...createEmptyStats(), ...(p.stats ?? {}) },
  }));

  return {
    ...base,
    ...raw,
    config: createDefaultConfig(raw.config),
    players,
    turnOrder: raw.turnOrder ?? [],
    currentTurnIndex: raw.currentTurnIndex ?? 0,
    properties: raw.properties ?? createInitialProperties(),
    lastDice: raw.lastDice ?? null,
    rolledDoubles: Boolean(raw.rolledDoubles),
    pendingTileId: raw.pendingTileId ?? null,
    auction: raw.auction ?? null,
    pendingDebt: raw.pendingDebt ?? null,
    pendingTrade: raw.pendingTrade ?? null,
    lastMove: raw.lastMove ?? null,
    lastCard: raw.lastCard ?? null,
    recentMoneyEvents: Array.isArray(raw.recentMoneyEvents) ? raw.recentMoneyEvents.slice(-24) : [],
    chanceDeck: raw.chanceDeck ?? base.chanceDeck,
    communityDeck: raw.communityDeck ?? base.communityDeck,
    log: Array.isArray(raw.log) ? raw.log : base.log,
    chat: Array.isArray(raw.chat) ? raw.chat : [],
    winnerId: raw.winnerId ?? null,
    winnerTeam: raw.winnerTeam ?? null,
    coopFund: raw.coopFund ?? 0,
    coopTarget: raw.coopTarget ?? raw.config?.coopTarget ?? 2500,
    coopWon: Boolean(raw.coopWon),
    turnNumber: raw.turnNumber ?? 0,
    roundNumber: raw.roundNumber ?? (raw.turnNumber ? Math.ceil(raw.turnNumber / Math.max(1, players.length)) : 0),
    season: raw.season ?? 'primavera',
    weather: raw.weather ?? 'sol',
    marketMultiplier: raw.marketMultiplier ?? 1,
    activeEvent: raw.activeEvent ?? null,
    discoveries: Object.fromEntries(
      Object.entries(raw.discoveries ?? {}).map(([playerId, ids]) => [
        playerId,
        Array.isArray(ids) ? [...ids] : [],
      ]),
    ),
    turnDeadlineAt: raw.turnDeadlineAt ?? null,
    freeParkingPot: typeof raw.freeParkingPot === 'number' && Number.isFinite(raw.freeParkingPot) ? Math.max(0, Math.floor(raw.freeParkingPot)) : 0,
    seq: raw.seq ?? 1,
    updatedAt: raw.updatedAt ?? nowMs(),
  };
}

export function getJailFine(state: GameState, player?: Player): number {
  const base = state.config.houseRules?.jailFine ?? JAIL_FINE;
  if (player?.avatar === 'comisario') return Math.max(10, Math.floor(base / 2));
  return base;
}

export function getBuildingSupply(state: GameState): {
  housesUsed: number;
  housesLeft: number;
  hotelsUsed: number;
  hotelsLeft: number;
} {
  let housesUsed = 0;
  let hotelsUsed = 0;
  for (const prop of Object.values(state.properties)) {
    if (!prop.ownerId || prop.level <= 0) continue;
    if (prop.level >= 5) hotelsUsed += 1;
    else housesUsed += prop.level;
  }
  return {
    housesUsed,
    housesLeft: Math.max(0, BANK_HOUSES - housesUsed),
    hotelsUsed,
    hotelsLeft: Math.max(0, BANK_HOTELS - hotelsUsed),
  };
}

export function ownsFullGroup(state: GameState, playerId: string, group: NonNullable<Tile['group']>): boolean {
  const meta = GROUP_META[group];
  return meta.tiles.every((tid) => state.properties[tid]?.ownerId === playerId);
}

export function groupHasMortgaged(state: GameState, group: NonNullable<Tile['group']>): boolean {
  return GROUP_META[group].tiles.some((tid) => state.properties[tid]?.mortgaged);
}

export function groupHasImprovements(state: GameState, group: NonNullable<Tile['group']>): boolean {
  return GROUP_META[group].tiles.some((tid) => (state.properties[tid]?.level ?? 0) > 0);
}

export const HARVEST_PER_LEVEL = 10;
export function harvestIncome(state: GameState, owner: string): number {
  if (state.config.map === 'mexico') return 0;
  return Object.values(state.properties).reduce((sum,p) =>
    sum + (p.ownerId === owner && !p.mortgaged ? p.level * HARVEST_PER_LEVEL : 0), 0);
}

function awardPlazaPass(state: GameState, player: Player, landedExactly = false): void {
  const doubleBonus = landedExactly && state.config.houseRules?.doubleOnStart ? PASS_START_REWARD : 0;
  const amount = PASS_START_REWARD + doubleBonus + (player.avatar === 'pico_picoso' ? 20 : 0);
  player.money += amount;
  player.stats.timesPassedStart += 1;
  collectHarvest(state, player);
  const startName = tilesFor(state.config.map)[0]?.name ?? 'Plaza del Gallo';
  const reason = doubleBonus
    ? 'Caída exacta en Salida (×2)'
    : player.avatar === 'pico_picoso'
      ? `Paso por ${startName} · Pico Picoso`
      : `Paso por ${startName}`;
  recordMoneyEvent(state, player.id, amount, reason, 'start', { tileId: 0 });
  addLog(state, `${player.emoji} ${player.name} ${doubleBonus ? 'cayó exacto en' : 'pasó por'} ${startName} y cobró $${amount}.`, 'good');
}

function collectHarvest(state: GameState, player: Player) {
  const amount = harvestIncome(state, player.id);
  if (!amount) return;
  player.money += amount;
  recordMoneyEvent(state, player.id, amount, 'Cosecha de tus mejoras', 'festival');
  addLog(state, player.name + ' vendió su cosecha por $' + amount + '.', 'good');
}

export function calculateRent(state: GameState, tileId: number, diceTotal: number, payerId?: string): number {
  const tile = getTile(state, tileId);
  const prop = state.properties[tileId];
  if (!prop || !prop.ownerId || prop.mortgaged) return 0;
  if (state.config.houseRules?.noRentInJail && getPlayer(state, prop.ownerId)?.inJail) return 0;

  let rent = 0;
  if (tile.type === 'property' && tile.rents && tile.group) {
    if (prop.level > 0) {
      rent = tile.rents[Math.min(prop.level, 5)];
    } else {
      const base = tile.rents[0];
      rent = ownsFullGroup(state, prop.ownerId, tile.group) ? base * 2 : base;
    }
  } else if (tile.type === 'station') {
    const owned = STATION_IDS.filter(
      (id) => state.properties[id]?.ownerId === prop.ownerId && !state.properties[id]?.mortgaged,
    ).length;
    const table = [0, 30, 60, 120, 220];
    rent = table[owned] ?? 0;
  } else if (tile.type === 'utility') {
    const owned = UTILITY_IDS.filter(
      (id) => state.properties[id]?.ownerId === prop.ownerId && !state.properties[id]?.mortgaged,
    ).length;
    const mult = owned >= 2 ? 12 : 5;
    rent = Math.max(1, diceTotal) * mult;
  }

  if (rent <= 0) return 0;

  let mult = state.marketMultiplier || 1;
  if(state.config.mode==='duel') mult*=2;
  if(state.config.mode==='boom') mult*=1+.1*(state.roundNumber-1);
  if(state.config.mode==='sprint' && state.roundNumber>=5) mult*=2;
  if (state.activeEvent) {
    mult *= state.activeEvent.rentMultiplier;
    if (state.activeEvent.bonusGroup && tile.group === state.activeEvent.bonusGroup) {
      mult *= 1.25;
    }
  }
  if (state.config.mode === 'quick') {
    mult *= 1.15;
  }

  const ninaNimbo = payerId && getPlayer(state, payerId)?.avatar === 'nina_nimbo';
  return Math.max(1, Math.round(rent * mult * (ninaNimbo ? 0.9 : 1)));
}

export function calculateNetWorth(state: GameState, playerId: string): number {
  const player = getPlayer(state, playerId);
  if (!player || player.bankrupt) return 0;
  let total = player.money;
  for (const [tidStr, prop] of Object.entries(state.properties)) {
    if (prop.ownerId !== playerId) continue;
    const tile = getTile(state, Number(tidStr));
    total += prop.mortgaged ? getMortgageValue(tile) : (tile.price ?? 0);
    if (prop.level > 0 && tile.upgradeCost) {
      total += prop.level * Math.floor(tile.upgradeCost / 2);
    }
  }
  return total;
}

export function updateConfig(
  inputState: GameState,
  requesterId: string,
  partialConfig: Partial<GameConfig>,
): EngineResult {
  const state = cloneState(inputState);
  if (state.phase !== 'lobby') {
    return { state: inputState, error: 'Solo puedes cambiar la configuración en la sala de espera.' };
  }
  const requester = getPlayer(state, requesterId);
  if (!requester?.isHost) {
    return { state: inputState, error: 'Solo el anfitrión puede cambiar la configuración.' };
  }

  state.config = {
    ...state.config,
    ...partialConfig,
    houseRules: partialConfig.houseRules
      ? normalizeHouseRules({ ...state.config.houseRules, ...partialConfig.houseRules })
      : normalizeHouseRules(state.config.houseRules),
  };
  if (partialConfig.coopTarget !== undefined) {
    state.coopTarget = Math.max(500, Math.floor(partialConfig.coopTarget));
  }
  state.updatedAt = nowMs();
  addLog(state, `⚙️ Configuración actualizada (${state.config.mode}).`, 'info');
  return { state };
}

export function addOrReconnectPlayer(
  inputState: GameState,
  opts: { name: string; avatar: AvatarId; playerId?: string; sessionToken?: string },
): EngineResult {
  const state = cloneState(inputState);

  if (opts.playerId && opts.sessionToken) {
    const existing = state.players.find(
      (p) => p.id === opts.playerId && p.sessionToken === opts.sessionToken,
    );
    if (existing) {
      existing.connected = true;
      state.updatedAt = nowMs();
      addLog(state, `${existing.emoji} ${existing.name} se reconectó.`, 'info');
      return { state, session: { playerId: existing.id, sessionToken: existing.sessionToken! } };
    }
    return { state: inputState, error: 'No se pudo validar tu sesión anterior.' };
  }

  if (state.phase !== 'lobby') {
    return { state: inputState, error: 'La partida ya comenzó. Solo puedes reconectarte con tu sesión.' };
  }

  if (state.players.length >= MAX_PLAYERS) {
    return { state: inputState, error: `La sala está llena (máximo ${MAX_PLAYERS} jugadores).` };
  }

  const available = roster(state.config.map);
  const free = (id: AvatarId) => !state.players.some(p => p.avatar === id);
  const avatarDef = AVATARS.find(a => a.id === opts.avatar && free(a.id))
    ?? available.find(a => free(a.id)) ?? AVATARS[0];
  const playerId = randomId('pl');
  const sessionToken = randomId('tok');
  const isHost = state.players.length === 0;
  const player: Player = {
    id: playerId,
    sessionToken,
    name: sanitizeName(opts.name),
    avatar: avatarDef.id,
    color: avatarDef.color,
    emoji: avatarDef.emoji,
    money: state.config.startingMoney || STARTING_MONEY,
    position: 0,
    inJail: false,
    jailTurns: 0,
    jailCards: 0,
    doublesStreak: 0,
    bankrupt: false,
    connected: true,
    isHost,
    isBot: false,
    joinedAt: nowMs(),
    stats: createEmptyStats(),
  };

  state.players.push(player);
  state.updatedAt = nowMs();
  addLog(state, `${player.emoji} ${player.name} entró a la sala${isHost ? ' (anfitrión)' : ''}.`, 'good');
  return { state, session: { playerId, sessionToken } };
}

export function addBotPlayer(
  inputState: GameState,
  requesterId: string,
  difficulty?: BotDifficulty,
): EngineResult {
  const state = cloneState(inputState);
  if (state.phase !== 'lobby') {
    return { state: inputState, error: 'Solo puedes añadir bots en la sala de espera.' };
  }
  const requester = getPlayer(state, requesterId);
  if (!requester?.isHost) {
    return { state: inputState, error: 'Solo el anfitrión puede añadir bots.' };
  }
  if (state.players.length >= MAX_PLAYERS) {
    return { state: inputState, error: `La sala está llena (máximo ${MAX_PLAYERS} jugadores).` };
  }

  const usedAvatars = new Set(state.players.map((p) => p.avatar));
  const available = roster(state.config.map).filter((a) => !a.unlockSeeds);
  const pool = available.length > 0 ? available : roster(state.config.map);
  const freeAvatar = pool.find((a) => !usedAvatars.has(a.id)) ?? pool[state.players.length % pool.length];
  const usedNames = new Set(state.players.map((p) => p.name));
  const botName = !usedNames.has(freeAvatar.name)
    ? freeAvatar.name
    : (BOT_NAMES.find((n) => !usedNames.has(n)) ?? `Vecino ${state.players.length + 1}`);
  const botDiff: BotDifficulty = difficulty ?? state.config.botDifficulty ?? 'medium';

  const bot: Player = {
    id: randomId('bot'),
    name: botName,
    avatar: freeAvatar.id,
    color: freeAvatar.color,
    emoji: freeAvatar.emoji,
    money: state.config.startingMoney || STARTING_MONEY,
    position: 0,
    inJail: false,
    jailTurns: 0,
    jailCards: 0,
    doublesStreak: 0,
    bankrupt: false,
    connected: true,
    isHost: false,
    isBot: true,
    botDifficulty: botDiff,
    joinedAt: nowMs(),
    stats: createEmptyStats(),
  };

  state.players.push(bot);
  state.updatedAt = nowMs();
  const diffLabel = botDiff === 'easy' ? 'fácil' : botDiff === 'hard' ? 'difícil' : 'media';
  addLog(state, `🤖 ${bot.emoji} ${bot.name} (IA ${diffLabel}) se unió a la sala.`, 'good');
  return { state };
}

export function removeBotPlayer(
  inputState: GameState,
  requesterId: string,
  botId: string,
): EngineResult {
  const state = cloneState(inputState);
  if (state.phase !== 'lobby') {
    return { state: inputState, error: 'Solo puedes quitar bots en la sala de espera.' };
  }
  const requester = getPlayer(state, requesterId);
  if (!requester?.isHost) {
    return { state: inputState, error: 'Solo el anfitrión puede quitar bots.' };
  }
  const idx = state.players.findIndex((p) => p.id === botId && p.isBot);
  if (idx === -1) {
    return { state: inputState, error: 'Bot no encontrado.' };
  }
  const [removed] = state.players.splice(idx, 1);
  state.updatedAt = nowMs();
  addLog(state, `🤖 ${removed.emoji} ${removed.name} salió de la sala.`, 'info');
  return { state };
}

export function reconnectPlayer(inputState: GameState, playerId: string, sessionToken: string): EngineResult {
  const state = cloneState(inputState);
  const player = state.players.find((p) => !p.isBot && !!sessionToken && p.id === playerId && p.sessionToken === sessionToken);
  if (!player) {
    return { state: inputState, error: 'Sesión no encontrada o inválida.' };
  }
  player.connected = true;
  state.updatedAt = nowMs();
  addLog(state, `${player.emoji} ${player.name} regresó a la partida.`, 'info');
  return { state, session: { playerId: player.id, sessionToken } };
}

export function markPlayerDisconnected(inputState: GameState, playerId: string): EngineResult {
  const state = cloneState(inputState);
  const player = getPlayer(state, playerId);
  if (!player) return { state: inputState };
  player.connected = false;
  state.updatedAt = nowMs();
  addLog(state, `${player.emoji} ${player.name} se desconectó temporalmente.`, 'warn');
  return { state };
}

function checkCoopVictory(state: GameState): boolean {
  if (state.config.mode !== 'coop') return false;
  const maxLevelCount = Object.values(state.properties).filter((p) => p.level >= 5).length;
  if (state.coopFund >= state.coopTarget || maxLevelCount >= 8) {
    state.coopWon = true;
    state.phase = 'finished';
    state.pendingDebt = null;
    state.auction = null;
    state.turnDeadlineAt = null;
    addLog(state, '🎉 ¡Victoria cooperativa! El pueblo de Monopolio Bravío alcanzó su meta.', 'good');
    return true;
  }
  return false;
}

export function startGame(inputState: GameState, requesterId: string, rng: RngFn = Math.random): EngineResult {
  const state = cloneState(inputState);
  if (state.phase !== 'lobby') {
    return { state: inputState, error: 'La partida ya está en curso.' };
  }
  const requester = getPlayer(state, requesterId);
  if (!requester?.isHost) {
    return { state: inputState, error: 'Solo el anfitrión puede iniciar la partida.' };
  }
  if (state.players.length < MIN_PLAYERS) {
    return { state: inputState, error: `Se necesitan al menos ${MIN_PLAYERS} jugadores para iniciar.` };
  }

  const actualRng =
    state.config.mode === 'daily'
      ? mulberry32(hashSeed(state.config.seed || getDailySeedString()))
      : rng;

  state.turnOrder = state.players.map((p) => p.id);
  state.currentTurnIndex = 0;
  state.properties = createInitialProperties();
  const startMoney = state.config.startingMoney || STARTING_MONEY;

  state.players.forEach((p, idx) => {
    p.money = startMoney;
    p.position = 0;
    p.inJail = false;
    p.jailTurns = 0;
    p.jailCards = 0;
    p.doublesStreak = 0;
    p.bankrupt = false;
    p.stats = createEmptyStats();
    p.team = state.config.mode === 'teams' ? (idx % 2 === 0 ? 'sol' : 'rio') : undefined;
  });

  state.lastDice = null;
  state.rolledDoubles = false;
  state.pendingTileId = null;
  state.auction = null;
  state.pendingDebt = null;
  state.pendingTrade = null;
  state.lastMove = null;
  state.lastCard = null;
  state.recentMoneyEvents = [];
  state.chanceDeck = shuffle(CHANCE_CARDS.map((c) => c.id), actualRng);
  state.communityDeck = shuffle(COMMUNITY_CARDS.map((c) => c.id), actualRng);
  state.winnerId = null;
  state.winnerTeam = null;
  state.coopFund = 0;
  state.coopTarget = state.config.coopTarget ?? 2500;
  state.coopWon = false;
  state.freeParkingPot = 0;
  state.turnNumber = 1;
  state.roundNumber = 1;
  state.season = 'primavera';
  state.weather = 'sol';
  state.marketMultiplier = 1;
  state.activeEvent = null;
  state.discoveries = {};
  state.phase = 'rolling';
  state.updatedAt = nowMs();

  if (state.config.mode === 'quick') {
    const buyableIds = shuffle(
      TILES.filter((t) => BUYABLE_TYPES.has(t.type)).map((t) => t.id),
      actualRng,
    );
    for (const p of state.players) {
      for (let k = 0; k < 2; k++) {
        const tid = buyableIds.pop();
        if (tid !== undefined && state.properties[tid]) {
          state.properties[tid].ownerId = p.id;
          p.stats.propertiesBought += 1;
        }
      }
    }
    state.config.maxRounds = state.config.maxRounds ?? 20;
  }

  if ((state.config.mode === 'fiesta' || state.config.houseRules?.valleyEvents) && state.config.weatherEvents) {
    const def = FESTIVAL_EVENTS[Math.floor(actualRng() * FESTIVAL_EVENTS.length)];
    state.activeEvent = createActiveEvent(def, 1);
    state.weather = def.weather;
    state.marketMultiplier = def.marketMultiplier;
  }

  setTurnDeadline(state);

  const first = getCurrentPlayer(state)!;
  addLog(state, `¡Comienza Monopolio Bravío! Turno de ${first.name}.`, 'good');
  return { state };
}

function sendPlayerToJail(state: GameState, player: Player, reason: string): void {
  const from = player.position;
  player.position = JAIL_TILE_ID;
  player.inJail = true;
  player.jailTurns = 0;
  player.doublesStreak = 0;
  player.stats.jailVisits = (player.stats.jailVisits ?? 0) + 1;
  state.rolledDoubles = false;
  state.pendingTileId = null;
  state.seq += 1;
  state.lastMove = {
    seq: state.seq,
    playerId: player.id,
    from,
    to: JAIL_TILE_ID,
    path: [JAIL_TILE_ID],
    passedStart: false,
    reason: 'jail',
  };
  addLog(state, `${player.name} fue enviado a la Cárcel (${reason}). Sin cobrar $200.`, 'warn');
  state.phase = 'turn_end';
  setTurnDeadline(state);
}

function chargeOrDebt(
  state: GameState,
  debtor: Player,
  creditorId: string | null,
  amount: number,
  reason: string,
  kind: MoneyEventKind,
  tileId?: number,
): boolean {
  if (amount <= 0) return true;
  if (debtor.money >= amount) {
    debtor.money -= amount;
    recordMoneyEvent(state, debtor.id, -amount, reason, kind, {
      otherPlayerId: creditorId ?? undefined,
      tileId,
    });
    if (creditorId) {
      const creditor = getPlayer(state, creditorId);
      if (creditor && !creditor.bankrupt) {
        if (kind === 'rent' && state.config.mode === 'coop') {
          const share = Math.floor(amount / 2);
          creditor.money += amount - share;
          state.coopFund += share;
          recordMoneyEvent(state, creditor.id, amount - share, reason, 'rent', { otherPlayerId: debtor.id, tileId });
          recordMoneyEvent(state, debtor.id, share, 'Aporte al fondo cooperativo', 'coop', { tileId });
          creditor.stats.rentCollected += amount - share;
          checkCoopVictory(state);
        } else {
          creditor.money += amount;
          recordMoneyEvent(state, creditor.id, amount, reason, kind, { otherPlayerId: debtor.id, tileId });
          if (kind === 'rent') creditor.stats.rentCollected += amount;
        }
      }
    } else if (kind === 'tax' && state.config.mode === 'coop') {
      state.coopFund += amount;
      recordMoneyEvent(state, debtor.id, amount, 'Fondo del pueblo', 'coop', { tileId });
      checkCoopVictory(state);
    } else if (state.config.houseRules?.freeParkingPot && (kind === 'tax' || kind === 'card')) {
      state.freeParkingPot = (state.freeParkingPot ?? 0) + amount;
    }
    if (kind === 'rent') debtor.stats.rentPaid += amount;
    return true;
  }
  state.pendingDebt = {
    kind, tileId,
    debtorId: debtor.id,
    creditorId,
    amount,
    reason,
  };
  state.phase = 'resolving_debt';
  setTurnDeadline(state);
  addLog(
    state,
    `${debtor.emoji} ${debtor.name} debe $${amount} (${reason}). Vende mejoras, hipoteca o declárate en bancarrota.`,
    'bad',
  );
  return false;
}

function drawCard(state: GameState, deck: CardDeckType): Card {
  const list = deck === 'chance' ? state.chanceDeck : state.communityDeck;
  if (list.length === 0) {
    const source = deck === 'chance' ? CHANCE_CARDS : COMMUNITY_CARDS;
    list.push(...source.map((c) => c.id));
  }
  const cardId = list.shift()!;
  list.push(cardId);
  return cardFor(cardId,state.config.map);
}

function handleCardEffect(state: GameState, player: Player, card: Card, diceTotal: number): void {
  state.seq += 1;
  state.lastCard = {
    seq: state.seq,
    card,
    playerId: player.id,
    playerName: player.name,
  };
  addLog(state, `${player.name} sacó "${card.title}": ${card.text}`, 'card');

  const ef = card.effect;
  switch (ef.kind) {
    case 'cash': {
      if (ef.amount >= 0) {
        const catrinaBonus = player.avatar === 'catrina' ? 15 : 0;
        const totalGain = ef.amount + catrinaBonus;
        player.money += totalGain;
        recordMoneyEvent(
          state,
          player.id,
          totalGain,
          catrinaBonus ? `${card.title} · Doña Caléndula` : card.title,
          'card',
        );
        state.phase = 'turn_end';
        setTurnDeadline(state);
      } else {
        const paid = chargeOrDebt(state, player, null, -ef.amount, card.title, 'card');
        if (paid) {
          state.phase = 'turn_end';
          setTurnDeadline(state);
        }
      }
      return;
    }
    case 'jail_card': {
      player.jailCards += 1;
      state.phase = 'turn_end';
      setTurnDeadline(state);
      return;
    }
    case 'go_to_jail': {
      sendPlayerToJail(state, player, card.title);
      return;
    }
    case 'move_to': {
      const from = player.position;
      const to = ef.tileId;
      const passedStart = Boolean(ef.collectStart && (to < from || (to === 0 && from !== 0)));
      const path = buildPath(from, to, true);
      player.position = to;
      if (passedStart) {
        awardPlazaPass(state, player, to === 0);
      }
      state.seq += 1;
      state.lastMove = {
        seq: state.seq,
        playerId: player.id,
        from,
        to,
        path,
        passedStart,
        reason: 'card',
      };
      resolveLanding(state, player, diceTotal, false);
      return;
    }
    case 'move_relative': {
      const from = player.position;
      const to = (from + ef.delta + BOARD_SIZE) % BOARD_SIZE;
      const path = buildPath(from, to, ef.delta >= 0);
      player.position = to;
      state.seq += 1;
      state.lastMove = {
        seq: state.seq,
        playerId: player.id,
        from,
        to,
        path,
        passedStart: false,
        reason: 'card',
      };
      resolveLanding(state, player, diceTotal, false);
      return;
    }
    case 'nearest_station': {
      const from = player.position;
      const next = STATION_IDS.find((id) => id > from) ?? STATION_IDS[0];
      const passedStart = next < from;
      const path = buildPath(from, next, true);
      player.position = next;
      if (passedStart) {
        awardPlazaPass(state, player);
      }
      state.seq += 1;
      state.lastMove = {
        seq: state.seq,
        playerId: player.id,
        from,
        to: next,
        path,
        passedStart,
        reason: 'card',
      };
      resolveLanding(state, player, diceTotal, false);
      return;
    }
    case 'from_each_player': {
      let collected = 0;
      for (const other of getActivePlayers(state)) {
        if (other.id === player.id) continue;
        const pay = Math.min(other.money, ef.amount);
        other.money -= pay;
        collected += pay;
        recordMoneyEvent(state, other.id, -pay, card.title, 'card', { otherPlayerId: player.id });
      }
      player.money += collected;
      recordMoneyEvent(state, player.id, collected, card.title, 'card');
      addLog(state, `${player.emoji} ${player.name} cobró $${collected} de sus vecinos.`, 'good');
      state.phase = 'turn_end';
      setTurnDeadline(state);
      return;
    }
    case 'to_each_player': {
      const others = getActivePlayers(state).filter((p) => p.id !== player.id);
      const total = others.length * ef.amount;
      if (player.money >= total) {
        player.money -= total;
        recordMoneyEvent(state, player.id, -total, card.title, 'card');
        for (const other of others) {
          other.money += ef.amount;
          recordMoneyEvent(state, other.id, ef.amount, card.title, 'card', { otherPlayerId: player.id });
        }
        state.phase = 'turn_end';
        setTurnDeadline(state);
      } else {
        chargeOrDebt(state, player, null, total, card.title, 'card');
        if (state.pendingDebt) state.pendingDebt.splitAmongNeighbors = true;
      }
      return;
    }
    case 'repairs': {
      let graneros = 0;
      let haciendas = 0;
      for (const prop of Object.values(state.properties)) {
        if (prop.ownerId !== player.id) continue;
        if (prop.level === 5) haciendas += 1;
        else graneros += prop.level;
      }
      const total = graneros * ef.perGranero + haciendas * ef.perHacienda;
      if (total === 0) {
        addLog(state, `${player.emoji} ${player.name} no tiene construcciones que reparar.`, 'info');
        state.phase = 'turn_end';
        setTurnDeadline(state);
      } else {
        const paid = chargeOrDebt(state, player, null, total, `${card.title} ($${total})`, 'card');
        if (paid) {
          addLog(state, `${player.emoji} ${player.name} pagó $${total} en reparaciones.`, 'warn');
          state.phase = 'turn_end';
          setTurnDeadline(state);
        }
      }
      return;
    }
  }
}

function resolveLanding(state: GameState, player: Player, diceTotal: number, allowCards = true): void {
  const tile = getTile(state, player.position);
  const knownDiscoveries = state.discoveries[player.id] ?? [];
  const discovery = RANCH_DISCOVERIES.find(
    (item) =>
      item.tileId === tile.id &&
      !knownDiscoveries.includes(item.id) &&
      (!item.weather || item.weather.includes(state.weather)),
  );
  if (discovery) {
    state.discoveries[player.id] = [...knownDiscoveries, discovery.id];
    player.money += 25;
    recordMoneyEvent(state, player.id, 25, `Descubrimiento: ${discovery.title}`, 'festival', { tileId: tile.id });
    addLog(state, `🔎 ${player.name} descubrió ${discovery.title}: ${discovery.description} (+$25).`, 'good');
  }

  if (tile.type === 'start') {
    state.phase = 'turn_end';
    setTurnDeadline(state);
    return;
  }

  if (tile.type === 'jail') {
    if (!player.inJail) {
      addLog(state, `${player.name} está solo de visita en la Cárcel (sin castigo).`, 'info');
    }
    state.phase = 'turn_end';
    setTurnDeadline(state);
    return;
  }

  if (tile.type === 'rest') {
    const pot = state.freeParkingPot ?? 0;
    if (pot > 0 && state.config.houseRules?.freeParkingPot) {
      player.money += pot;
      state.freeParkingPot = 0;
      player.stats.jackpotsWon = (player.stats.jackpotsWon ?? 0) + 1;
      recordMoneyEvent(state, player.id, pot, 'Bote de la Feria', 'festival', { tileId: tile.id });
      addLog(state, `¡${player.name} cobró el bote acumulado de $${pot} en ${tile.name}!`, 'good');
    }
    if (state.config.mode === 'fiesta' && tile.id === REST_TILE_ID) {
      player.money += 100;
      recordMoneyEvent(state, player.id, 100, 'Bono de Festival', 'festival', { tileId: tile.id });
      addLog(state, `${player.name} ganó $100 en ${tile.name}.`, 'good');
    }
    state.phase = 'turn_end';
    setTurnDeadline(state);
    return;
  }

  if (tile.type === 'go_to_jail') {
    sendPlayerToJail(state, player, '¡Ve a la Cárcel!');
    return;
  }

  if (tile.type === 'tax') {
    const amount = tile.taxAmount ?? 100;
    const paid = chargeOrDebt(state, player, null, amount, tile.name, 'tax', tile.id);
    if (paid) {
      const potNote = state.config.houseRules?.freeParkingPot && state.config.mode !== 'coop' ? ' (al bote)' : '';
      addLog(state, `${player.name} pagó $${amount} en ${tile.name}${potNote}.`, 'warn');
      if (state.phase !== 'finished') {
        state.phase = 'turn_end';
        setTurnDeadline(state);
      }
    }
    return;
  }

  if (tile.type === 'chance' || tile.type === 'community') {
    if (!allowCards) {
      state.phase = 'turn_end';
      setTurnDeadline(state);
      return;
    }
    const card = drawCard(state, tile.type);
    handleCardEffect(state, player, card, diceTotal);
    return;
  }

  if (BUYABLE_TYPES.has(tile.type)) {
    const prop = state.properties[tile.id];
    if (!prop.ownerId) {
      state.pendingTileId = tile.id;
      state.phase = 'awaiting_buy';
      setTurnDeadline(state);
      return;
    }
    if (prop.ownerId === player.id) {
      addLog(state, `${player.name} visitó su propia finca (${tile.name}).`, 'info');
      state.phase = 'turn_end';
      setTurnDeadline(state);
      return;
    }
    if (prop.mortgaged) {
      addLog(state, `${tile.name} está hipotecada. No se cobra renta.`, 'info');
      state.phase = 'turn_end';
      setTurnDeadline(state);
      return;
    }
    const owner = getPlayer(state, prop.ownerId);
    if (state.config.houseRules?.noRentInJail && owner?.inJail) {
      addLog(state, `${owner.name} está en la Cárcel. No cobra renta en ${tile.name}.`, 'info');
      state.phase = 'turn_end';
      setTurnDeadline(state);
      return;
    }
    if (state.config.mode === 'teams' && player.team && owner?.team && player.team === owner.team) {
      addLog(state, `${player.name} visitó a su aliado ${owner.name}. Renta $0.`, 'info');
      state.phase = 'turn_end';
      setTurnDeadline(state);
      return;
    }
    const rent = calculateRent(state, tile.id, diceTotal, player.id);
    const paid = chargeOrDebt(state, player, prop.ownerId, rent, `Renta en ${tile.name}`, 'rent', tile.id);
    if (paid) {
      addLog(
        state,
        `${player.name} pagó $${rent} de renta a ${owner?.name ?? 'dueño'} (${tile.name}).`,
        'warn',
      );
      if (state.phase !== 'finished') {
        state.phase = 'turn_end';
        setTurnDeadline(state);
      }
    }
    return;
  }

  state.phase = 'turn_end';
  setTurnDeadline(state);
}

export function rollDice(inputState: GameState, playerId: string, rng: RngFn = Math.random): EngineResult {
  const state = cloneState(inputState);
  if (state.phase !== 'rolling') {
    return { state: inputState, error: 'Ahora no es momento de tirar los dados.' };
  }
  const current = getCurrentPlayer(state);
  if (!current || current.id !== playerId) {
    return { state: inputState, error: 'No es tu turno.' };
  }

  const d1 = Math.floor(rng() * 6) + 1;
  const d2 = Math.floor(rng() * 6) + 1;
  const total = d1 + d2;
  const isDoubles = d1 === d2;

  state.lastDice = [d1, d2];
  state.rolledDoubles = isDoubles;
  current.stats.turnsTaken += 1;
  if (isDoubles) current.stats.doublesRolled += 1;
  state.updatedAt = nowMs();

  addLog(
    state,
    `${current.name} tiró ${d1} y ${d2} (${total})${isDoubles ? ' ¡DOBLES!' : '.'}`,
    'dice',
  );

  if (current.inJail) {
    if (isDoubles) {
      current.inJail = false;
      current.jailTurns = 0;
      current.stats.jailEscapes = (current.stats.jailEscapes ?? 0) + 1;
      current.stats.jailDoublesEscapes = (current.stats.jailDoublesEscapes ?? 0) + 1;
      state.rolledDoubles = false;
      addLog(state, `¡${current.name} sacó dobles (${d1}-${d2}) y escapó de la Cárcel!`, 'good');
    } else {
      current.jailTurns += 1;
      if (current.jailTurns >= 3) {
        const fine = getJailFine(state, current);
        current.inJail = false;
        current.jailTurns = 0;
        current.stats.jailEscapes = (current.stats.jailEscapes ?? 0) + 1;
        current.stats.jailBailPaid = (current.stats.jailBailPaid ?? 0) + 1;
        const paid = chargeOrDebt(state, current, null, fine, 'Fianza obligatoria de la Cárcel', 'tax');
        if (!paid || state.coopWon) return { state };
        addLog(
          state,
          `${current.name} pagó fianza de $${fine} y salió de la Cárcel en su 3er intento.`,
          'warn',
        );
      } else {
        addLog(state, `${current.name} sigue en la Cárcel (intento ${current.jailTurns}/3). Puede salir con dobles, fianza o Carta de Libertad.`, 'info');
        state.phase = 'turn_end';
        setTurnDeadline(state);
        return { state };
      }
    }
  } else if (isDoubles) {
    current.doublesStreak += 1;
    if (current.doublesStreak >= 3) {
      sendPlayerToJail(state, current, '3 dobles seguidos');
      return { state };
    }
  } else {
    current.doublesStreak = 0;
  }

  const from = current.position;
  const to = (from + total) % BOARD_SIZE;
  const passedStart = from + total >= BOARD_SIZE;
  const path = buildPath(from, to, true);
  current.position = to;

  if (passedStart) {
    awardPlazaPass(state, current, to === 0);
  }

  state.seq += 1;
  state.lastMove = {
    seq: state.seq,
    playerId: current.id,
    from,
    to,
    path,
    passedStart,
    reason: 'dice',
  };

  const diceMove = state.lastMove;
  resolveLanding(state, current, total, true);
  // A card or a forced rest can add a second leg to the same roll.
  const arrival = state.lastMove;
  if (arrival && arrival.seq !== diceMove.seq) {
    arrival.path = [...diceMove.path, ...arrival.path];
    arrival.from = diceMove.from;
    arrival.passedStart ||= diceMove.passedStart;
  }
  return { state };
}

export function acquisitionBonus(state: GameState, purchases: number): number {
  return state.config.map === 'mexico' && purchases > 0 && purchases % 3 === 0 ? 75 : 0;
}

function neighborhoodBonus(state:GameState, player:Player) {
  const bonus = acquisitionBonus(state, player.stats.propertiesBought);
  if (!bonus) return;
  player.money += bonus;
  recordMoneyEvent(state, player.id, bonus, 'Bono del barrio', 'festival');
  addLog(state, player.name + ' reúne tres adquisiciones y gana $75.', 'good');
}

export function buyProperty(inputState: GameState, playerId: string): EngineResult {
  const state = cloneState(inputState);
  if (state.phase !== 'awaiting_buy' || state.pendingTileId === null) {
    return { state: inputState, error: 'No hay ninguna propiedad para comprar.' };
  }
  const current = getCurrentPlayer(state);
  if (!current || current.id !== playerId) {
    return { state: inputState, error: 'No es tu turno.' };
  }
  const tile = getTile(state, state.pendingTileId);
  const prop = state.properties[tile.id];
  if (!prop || prop.ownerId) {
    return { state: inputState, error: 'Esta propiedad ya tiene dueño.' };
  }
  const price = tile.price ?? 0;
  if (current.money < price) {
    return { state: inputState, error: 'No tienes suficiente dinero para comprar esta propiedad.' };
  }

  current.money -= price;
  current.stats.propertiesBought += 1;
  prop.ownerId = current.id;
  prop.level = 0;
  prop.mortgaged = false;
  state.pendingTileId = null;
  state.phase = 'turn_end';
  setTurnDeadline(state);
  state.updatedAt = nowMs();

  recordMoneyEvent(state, current.id, -price, `Compra: ${tile.name}`, 'buy', { tileId: tile.id });
  neighborhoodBonus(state,current);
  addLog(state, `🏡 ${current.emoji} ${current.name} compró ${tile.name} por $${price}.`, 'good');
  return { state };
}

export function declineProperty(inputState: GameState, playerId: string, now = nowMs()): EngineResult {
  const state = cloneState(inputState);
  if (state.phase !== 'awaiting_buy' || state.pendingTileId === null) {
    return { state: inputState, error: 'No hay ninguna propiedad en oferta.' };
  }
  const current = getCurrentPlayer(state);
  if (!current || current.id !== playerId) {
    return { state: inputState, error: 'No es tu turno.' };
  }
  const tile = getTile(state, state.pendingTileId);
  const bidders = getActivePlayers(state).filter((p) => p.money >= 10);
  if (!state.config.auctionEnabled || bidders.length < 2) {
    state.pendingTileId = null;
    state.phase = 'turn_end';
    setTurnDeadline(state, now);
    state.updatedAt = now;
    addLog(state, `${current.emoji} ${current.name} dejó libre ${tile.name}.`, 'info');
    return { state };
  }

  state.auction = {
    tileId: tile.id,
    highestBid: 0,
    highestBidderId: null,
    passedIds: [],
    endsAt: now + AUCTION_DURATION_MS,
  };
  state.pendingTileId = null;
  state.phase = 'auction';
  state.turnDeadlineAt = null;
  state.updatedAt = now;
  addLog(state, `🔨 ¡Subasta iniciada por ${tile.name}! Puja mínima: $10.`, 'card');
  return { state };
}

export function placeBid(
  inputState: GameState,
  playerId: string,
  amount: number,
  now = nowMs(),
): EngineResult {
  const state = cloneState(inputState);
  if (state.phase !== 'auction' || !state.auction) {
    return { state: inputState, error: 'No hay una subasta activa.' };
  }
  const player = getPlayer(state, playerId);
  if (!player || player.bankrupt) {
    return { state: inputState, error: 'No puedes pujar en esta subasta.' };
  }
  if (state.auction.passedIds.includes(playerId)) {
    return { state: inputState, error: 'Ya pasaste en esta subasta.' };
  }
  if (now >= state.auction.endsAt) return { state: inputState, error: 'La subasta ya cerró.' };
  if (state.auction.highestBidderId === playerId) return { state: inputState, error: 'Ya llevas la mejor puja.' };
  const cleanAmount = amount;
  const minBid = Math.max(10, state.auction.highestBid + 10);
  if (!Number.isSafeInteger(cleanAmount) || cleanAmount < minBid) {
    return { state: inputState, error: `Tu puja debe ser de al menos $${minBid}.` };
  }
  if (player.money < cleanAmount) {
    return { state: inputState, error: 'No tienes suficiente dinero para esa puja.' };
  }

  state.auction.highestBid = cleanAmount;
  state.auction.highestBidderId = playerId;
  state.auction.endsAt = now + AUCTION_DURATION_MS;
  state.updatedAt = now;

  const tile = getTile(state, state.auction.tileId);
  addLog(state, `🔨 ${player.emoji} ${player.name} pujó $${cleanAmount} por ${tile.name}.`, 'info');
  return { state };
}

export function passAuction(inputState: GameState, playerId: string): EngineResult {
  const state = cloneState(inputState);
  if (state.phase !== 'auction' || !state.auction) {
    return { state: inputState, error: 'No hay una subasta activa.' };
  }
  const player = getPlayer(state, playerId);
  if (!player || player.bankrupt) {
    return { state: inputState, error: 'Jugador no válido.' };
  }
  if (state.auction.highestBidderId === playerId) return { state: inputState, error: 'Tu puja sigue en pie.' };
  if (!state.auction.passedIds.includes(playerId)) {
    state.auction.passedIds.push(playerId);
  }
  const activeIds = getActivePlayers(state).map((p) => p.id);
  const remaining = activeIds.filter((id) => !state.auction!.passedIds.includes(id));

  if (
    remaining.length === 0 ||
    (remaining.length === 1 && state.auction.highestBidderId === remaining[0])
  ) {
    return resolveAuction(state);
  }
  state.updatedAt = nowMs();
  return { state };
}

export function resolveAuction(inputState: GameState): EngineResult {
  const state = cloneState(inputState);
  if (state.phase !== 'auction' || !state.auction) {
    return { state: inputState };
  }
  const { tileId, highestBid, highestBidderId } = state.auction;
  const tile = getTile(state, tileId);
  const prop = state.properties[tileId];

  if (highestBidderId && highestBid > 0 && prop && !prop.ownerId) {
    const winner = getPlayer(state, highestBidderId);
    if (winner && !winner.bankrupt && winner.money >= highestBid) {
      winner.money -= highestBid;
      winner.stats.auctionsWon += 1;
      winner.stats.propertiesBought += 1;
      prop.ownerId = winner.id;
      prop.level = 0;
      prop.mortgaged = false;
      recordMoneyEvent(state, winner.id, -highestBid, `Subasta: ${tile.name}`, 'auction', { tileId });
      neighborhoodBonus(state,winner);
      addLog(state, `🎉 ${winner.emoji} ${winner.name} ganó ${tile.name} en subasta por $${highestBid}.`, 'good');
    } else {
      addLog(state, `La subasta de ${tile.name} quedó desierta.`, 'info');
    }
  } else {
    addLog(state, `Nadie pujó por ${tile.name}. Queda libre.`, 'info');
  }

  state.auction = null;
  state.phase = 'turn_end';
  setTurnDeadline(state);
  state.updatedAt = nowMs();
  return { state };
}

export function buildImprovement(inputState: GameState, playerId: string, tileId: number): EngineResult {
  const state = cloneState(inputState);
  if (state.phase === 'lobby' || state.phase === 'finished') {
    return { state: inputState, error: 'La partida no está activa.' };
  }
  const player = getPlayer(state, playerId);
  const tile = getTile(state, tileId);
  const prop = state.properties[tileId];
  if (!player || player.bankrupt || !tile || tile.type !== 'property' || !tile.group || !tile.upgradeCost || !prop) {
    return { state: inputState, error: 'No puedes construir en esta casilla.' };
  }
  if (prop.ownerId !== playerId) {
    return { state: inputState, error: 'Esta propiedad no te pertenece.' };
  }
  if (!ownsFullGroup(state, playerId, tile.group)) {
    return { state: inputState, error: 'Necesitas el grupo de color completo para construir.' };
  }
  if (groupHasMortgaged(state, tile.group)) {
    return { state: inputState, error: 'No puedes construir mientras haya una finca hipotecada en el grupo.' };
  }
  if (prop.level >= 5) {
    return { state: inputState, error: 'Esta finca ya tiene una Hacienda (nivel máximo).' };
  }
  const groupLevels = GROUP_META[tile.group].tiles.map((tid) => state.properties[tid].level);
  const minLevel = Math.min(...groupLevels);
  if (prop.level > minLevel) {
    return { state: inputState, error: 'Debes construir de forma pareja en las fincas del mismo color.' };
  }
  if (state.config.houseRules?.buildingScarcity !== false) {
    const supply = getBuildingSupply(state);
    if (prop.level < 4 && supply.housesLeft < 1) {
      return { state: inputState, error: `No quedan casas disponibles en el banco (${BANK_HOUSES}/${BANK_HOUSES} en uso).` };
    }
    if (prop.level === 4 && supply.hotelsLeft < 1) {
      return { state: inputState, error: `No quedan Haciendas disponibles en el banco (${BANK_HOTELS}/${BANK_HOTELS} en uso).` };
    }
  }
  if (player.money < tile.upgradeCost) {
    return { state: inputState, error: `Necesitas $${tile.upgradeCost} para mejorar esta finca.` };
  }

  player.money -= tile.upgradeCost;
  player.stats.buildsDone += 1;
  prop.level += 1;
  state.updatedAt = nowMs();
  recordMoneyEvent(state, player.id, -tile.upgradeCost, `Mejora en ${tile.name}`, 'build', { tileId });
  const label = prop.level === 5 ? 'una Finca Completa' : `mejora nivel ${prop.level}`;
  addLog(state, `${player.name} construyó ${label} en ${tile.name}.`, 'good');
  checkCoopVictory(state);
  return { state };
}

export function sellImprovement(inputState: GameState, playerId: string, tileId: number): EngineResult {
  const state = cloneState(inputState);
  const player = getPlayer(state, playerId);
  const tile = getTile(state, tileId);
  const prop = state.properties[tileId];
  if (!player || player.bankrupt || !tile || tile.type !== 'property' || !tile.group || !tile.upgradeCost || !prop) {
    return { state: inputState, error: 'Casilla no válida.' };
  }
  if (prop.ownerId !== playerId) {
    return { state: inputState, error: 'Esta propiedad no te pertenece.' };
  }
  if (prop.level <= 0) {
    return { state: inputState, error: 'Esta finca no tiene mejoras para vender.' };
  }
  const groupLevels = GROUP_META[tile.group].tiles.map((tid) => state.properties[tid].level);
  const maxLevel = Math.max(...groupLevels);
  if (prop.level < maxLevel) {
    return { state: inputState, error: 'Debes vender mejoras de forma pareja en el grupo.' };
  }

  const unitRefund = Math.floor(tile.upgradeCost / 2);
  let levelsSold = 1;
  if (prop.level === 5 && state.config.houseRules?.buildingScarcity !== false) {
    const supply = getBuildingSupply(state);
    if (supply.housesLeft < 4) {
      // Sell straight down to available houses so debt liquidation cannot deadlock.
      levelsSold = 5 - supply.housesLeft;
    }
  }
  const refund = unitRefund * levelsSold;
  prop.level -= levelsSold;
  player.money += refund;
  state.updatedAt = nowMs();
  recordMoneyEvent(state, player.id, refund, `Venta mejora: ${tile.name}`, 'sell', { tileId });
  addLog(
    state,
    levelsSold > 1
      ? `${player.name} liquidó ${levelsSold} niveles en ${tile.name} por $${refund} (escasez de casas en el banco).`
      : `${player.name} vendió una mejora de ${tile.name} por $${refund}.`,
    'info',
  );
  return { state };
}

export function mortgageProperty(inputState: GameState, playerId: string, tileId: number): EngineResult {
  const state = cloneState(inputState);
  const player = getPlayer(state, playerId);
  const tile = getTile(state, tileId);
  const prop = state.properties[tileId];
  if (!player || player.bankrupt || !BUYABLE_TYPES.has(tile.type) || !prop) {
    return { state: inputState, error: 'Propiedad no válida.' };
  }
  if (prop.ownerId !== playerId) {
    return { state: inputState, error: 'Esta propiedad no te pertenece.' };
  }
  if (prop.mortgaged) {
    return { state: inputState, error: 'Esta propiedad ya está hipotecada.' };
  }
  if (tile.group && groupHasImprovements(state, tile.group)) {
    return { state: inputState, error: 'Vende todas las mejoras del grupo antes de hipotecar.' };
  }

  const value = getMortgageValue(tile);
  prop.mortgaged = true;
  player.money += value;
  player.stats.mortgagesDone = (player.stats.mortgagesDone ?? 0) + 1;
  state.updatedAt = nowMs();
  recordMoneyEvent(state, player.id, value, `Hipoteca: ${tile.name}`, 'mortgage', { tileId });
  addLog(state, `${player.name} hipotecó ${tile.name} por $${value}.`, 'warn');
  return { state };
}

export function unmortgageProperty(inputState: GameState, playerId: string, tileId: number): EngineResult {
  const state = cloneState(inputState);
  const player = getPlayer(state, playerId);
  const tile = getTile(state, tileId);
  const prop = state.properties[tileId];
  if (!player || player.bankrupt || !BUYABLE_TYPES.has(tile.type) || !prop) {
    return { state: inputState, error: 'Propiedad no válida.' };
  }
  if (prop.ownerId !== playerId) {
    return { state: inputState, error: 'Esta propiedad no te pertenece.' };
  }
  if (!prop.mortgaged) {
    return { state: inputState, error: 'Esta propiedad no está hipotecada.' };
  }
  const cost = getUnmortgageCost(tile);
  if (player.money < cost) {
    return { state: inputState, error: `Necesitas $${cost} para deshipotecar ${tile.name}.` };
  }

  player.money -= cost;
  prop.mortgaged = false;
  player.stats.unmortgagesDone = (player.stats.unmortgagesDone ?? 0) + 1;
  state.updatedAt = nowMs();
  recordMoneyEvent(state, player.id, -cost, `Deshipoteca: ${tile.name}`, 'mortgage', { tileId });
  addLog(state, `${player.name} deshipotecó ${tile.name} por $${cost}.`, 'good');
  return { state };
}

type TradeTerms = Omit<TradeOffer, 'id' | 'fromId' | 'createdAt'>;

export function canTradeTile(state: GameState, ownerId: string, tileId: number): boolean {
  const property = state.properties[tileId];
  if (!Number.isInteger(tileId) || !property || property.ownerId !== ownerId || property.level) return false;
  const group = getTile(state, tileId).group;
  return !group || !groupHasImprovements(state, group);
}

function tradeError(state: GameState, fromId: string, terms: TradeTerms): string | undefined {
  if (!terms || !Array.isArray(terms.offerTiles) || !Array.isArray(terms.requestTiles))
    return 'Oferta incompleta.';
  const from = getPlayer(state, fromId);
  const to = getPlayer(state, terms.toId);
  if (!from || !to || from.bankrupt || to.bankrupt || from === to) return 'Participantes no válidos.';
  const amounts = [terms.offerMoney, terms.requestMoney, terms.offerJailCards, terms.requestJailCards];
  if (!amounts.every(n => Number.isSafeInteger(n) && n >= 0)) return 'Usa cantidades enteras y positivas.';
  if (from.money < terms.offerMoney || to.money < terms.requestMoney) return 'Fondos insuficientes.';
  if (from.jailCards < terms.offerJailCards || to.jailCards < terms.requestJailCards)
    return 'Pases de salida insuficientes.';
  const ids = [...terms.offerTiles, ...terms.requestTiles];
  if (!ids.length && terms.offerMoney === terms.requestMoney && terms.offerJailCards === terms.requestJailCards)
    return 'El trueque debe cambiar algo.';
  if (new Set(ids).size !== ids.length) return 'Cada escritura solo puede aparecer una vez.';
  if (!terms.offerTiles.every(id => canTradeTile(state, from.id, id)) ||
      !terms.requestTiles.every(id => canTradeTile(state, to.id, id)))
    return 'Revisa los dueños y vende primero las mejoras de toda la zona.';
}

export function proposeTrade(inputState: GameState, fromId: string, offer: TradeTerms, counter = false): EngineResult {
  if (!['rolling', 'turn_end'].includes(inputState.phase) ||
      (!counter && getCurrentPlayer(inputState)?.id !== fromId))
    return { state: inputState, error: 'Negocia en tu turno, antes de tirar o al terminar.' };
  if (inputState.pendingTrade) return { state: inputState, error: 'Ya hay un trueque pendiente.' };
  const error = tradeError(inputState, fromId, offer);
  if (error) return { state: inputState, error };
  const state = cloneState(inputState);
  const from = getPlayer(state, fromId)!;
  const to = getPlayer(state, offer.toId)!;
  const { offerMoney, requestMoney, offerJailCards, requestJailCards } = offer;
  state.pendingTrade = {
    id: randomId('tr'),
    fromId,
    toId: to.id,
    offerMoney,
    requestMoney,
    offerTiles: [...offer.offerTiles],
    requestTiles: [...offer.requestTiles],
    offerJailCards,
    requestJailCards,
    createdAt: nowMs(),
  };
  state.updatedAt = nowMs();
  addLog(state, `🤝 ${from.emoji} ${from.name} ${counter ? 'hizo una contraoferta a' : 'propuso un trueque a'} ${to.emoji} ${to.name}.`, 'info');
  return { state };
}

export function acceptTrade(inputState: GameState, playerId: string, tradeId: string): EngineResult {
  const state = cloneState(inputState);
  const trade = state.pendingTrade;
  if (!trade || trade.id !== tradeId) {
    return { state: inputState, error: 'El trueque ya no existe.' };
  }
  if (trade.toId !== playerId) {
    return { state: inputState, error: 'No puedes aceptar este trueque.' };
  }
  const error = tradeError(state, trade.fromId, trade);
  if (error) return { state: inputState, error };
  const from = getPlayer(state, trade.fromId)!;
  const to = getPlayer(state, trade.toId)!;
  from.money -= trade.offerMoney;
  to.money += trade.offerMoney;
  to.money -= trade.requestMoney;
  from.money += trade.requestMoney;

  const netFrom = trade.requestMoney - trade.offerMoney;
  if (netFrom !== 0) {
    recordMoneyEvent(state, from.id, netFrom, `Trueque con ${to.name}`, 'trade', { otherPlayerId: to.id });
    recordMoneyEvent(state, to.id, -netFrom, `Trueque con ${from.name}`, 'trade', { otherPlayerId: from.id });
  }

  from.jailCards = from.jailCards - trade.offerJailCards + trade.requestJailCards;
  to.jailCards = to.jailCards - trade.requestJailCards + trade.offerJailCards;

  for (const tid of trade.offerTiles) {
    if (state.properties[tid]?.ownerId === from.id) {
      state.properties[tid].ownerId = to.id;
    }
  }
  for (const tid of trade.requestTiles) {
    if (state.properties[tid]?.ownerId === to.id) {
      state.properties[tid].ownerId = from.id;
    }
  }

  from.stats.tradesCompleted += 1;
  to.stats.tradesCompleted += 1;
  state.pendingTrade = null;
  state.updatedAt = nowMs();
  addLog(state, `🤝 ¡Trueque completado entre ${from.name} y ${to.name}!`, 'good');
  return { state };
}

export function rejectTrade(inputState: GameState, playerId: string, tradeId: string): EngineResult {
  const state = cloneState(inputState);
  const trade = state.pendingTrade;
  if (!trade || trade.id !== tradeId) {
    return { state: inputState, error: 'El trueque ya no existe.' };
  }
  if (trade.toId !== playerId) {
    return { state: inputState, error: 'No puedes rechazar este trueque.' };
  }
  state.pendingTrade = null;
  state.updatedAt = nowMs();
  addLog(state, '❌ Trueque rechazado.', 'info');
  return { state };
}

export function cancelTrade(inputState: GameState, playerId: string, tradeId: string): EngineResult {
  const state = cloneState(inputState);
  const trade = state.pendingTrade;
  if (!trade || trade.id !== tradeId) {
    return { state: inputState, error: 'El trueque ya no existe.' };
  }
  if (trade.fromId !== playerId) {
    return { state: inputState, error: 'Solo quien propuso el trueque puede cancelarlo.' };
  }
  state.pendingTrade = null;
  state.updatedAt = nowMs();
  addLog(state, 'Trueque cancelado.', 'info');
  return { state };
}

export function payJailFine(inputState: GameState, playerId: string): EngineResult {
  const state = cloneState(inputState);
  if (state.phase !== 'rolling') {
    return { state: inputState, error: 'Solo puedes pagar fianza al inicio de tu turno.' };
  }
  const current = getCurrentPlayer(state);
  if (!current || current.id !== playerId || !current.inJail) {
    return { state: inputState, error: 'No estás en la Cárcel.' };
  }
  const fine = getJailFine(state, current);
  if (current.money < fine) {
    return { state: inputState, error: `Necesitas $${fine} para pagar la fianza.` };
  }
  current.money -= fine;
  current.inJail = false;
  current.jailTurns = 0;
  current.stats.jailEscapes = (current.stats.jailEscapes ?? 0) + 1;
  current.stats.jailBailPaid = (current.stats.jailBailPaid ?? 0) + 1;
  if (state.config.houseRules?.freeParkingPot && state.config.mode !== 'coop') {
    state.freeParkingPot = (state.freeParkingPot ?? 0) + fine;
  }
  state.updatedAt = nowMs();
  recordMoneyEvent(state, current.id, -fine, 'Fianza de la Cárcel', 'tax');
  addLog(state, `${current.name} pagó fianza de $${fine} y salió de la Cárcel.`, 'good');
  return { state };
}

export function useJailCard(inputState: GameState, playerId: string): EngineResult {
  const state = cloneState(inputState);
  if (state.phase !== 'rolling') {
    return { state: inputState, error: 'Solo puedes usar la Carta de Libertad al inicio de tu turno.' };
  }
  const current = getCurrentPlayer(state);
  if (!current || current.id !== playerId || !current.inJail) {
    return { state: inputState, error: 'No estás en la Cárcel.' };
  }
  if (current.jailCards <= 0) {
    return { state: inputState, error: 'No tienes ninguna Carta de Libertad.' };
  }
  current.jailCards -= 1;
  current.inJail = false;
  current.jailTurns = 0;
  current.stats.jailEscapes = (current.stats.jailEscapes ?? 0) + 1;
  current.stats.jailCardsUsed = (current.stats.jailCardsUsed ?? 0) + 1;
  state.updatedAt = nowMs();
  addLog(state, `${current.name} usó su Carta de Libertad y salió de la Cárcel.`, 'good');
  return { state };
}

export function resolveDebt(inputState: GameState, playerId: string): EngineResult {
  const state = cloneState(inputState);
  if (state.phase !== 'resolving_debt' || !state.pendingDebt) {
    return { state: inputState, error: 'No tienes ninguna deuda pendiente.' };
  }
  if (state.pendingDebt.debtorId !== playerId) {
    return { state: inputState, error: 'Esta deuda no es tuya.' };
  }
  const debtor = getPlayer(state, playerId);
  if (!debtor || debtor.money < state.pendingDebt.amount) {
    return { state: inputState, error: 'Aún no tienes suficiente dinero para cubrir la deuda.' };
  }

  const { amount, creditorId, reason, kind, tileId, splitAmongNeighbors } = state.pendingDebt;
  state.pendingDebt = null;
  state.phase = 'turn_end';
  chargeOrDebt(state, debtor, creditorId, amount, reason, kind ?? (creditorId ? 'rent' : 'tax'), tileId);
  if (splitAmongNeighbors) {
    const neighbors = getActivePlayers(state).filter((p) => p.id !== debtor.id);
    for (const neighbor of neighbors) {
      const share = Math.floor(amount / neighbors.length);
      neighbor.money += share;
      recordMoneyEvent(state, neighbor.id, share, reason, 'card', { otherPlayerId: debtor.id });
    }
  }
  debtor.stats.debtsSurvived = (debtor.stats.debtsSurvived ?? 0) + 1;

  addLog(state, `${debtor.name} liquidó su deuda de $${amount}.`, 'good');
  setTurnDeadline(state);
  state.updatedAt = nowMs();
  return { state };
}

function finalizeByNetWorth(state: GameState): void {
  const alive = getActivePlayers(state);
  if (state.config.mode === 'teams') {
    let sol = 0;
    let rio = 0;
    for (const p of alive) {
      const nw = calculateNetWorth(state, p.id);
      if (p.team === 'sol') sol += nw;
      else if (p.team === 'rio') rio += nw;
    }
    state.winnerTeam = sol >= rio ? 'sol' : 'rio';
    const top = alive
      .filter((p) => p.team === state.winnerTeam)
      .sort((a, b) => calculateNetWorth(state, b.id) - calculateNetWorth(state, a.id))[0];
    state.winnerId = top?.id ?? alive[0]?.id ?? null;
    state.phase = 'finished';
    state.pendingDebt = null;
    state.auction = null;
    state.turnDeadlineAt = null;
    addLog(state, `🏆 ¡El Equipo ${state.winnerTeam === 'sol' ? 'Sol' : 'Río'} ganó la partida!`, 'good');
    return;
  }

  if (state.config.mode === 'coop') {
    state.phase = 'finished';
    state.winnerId = null;
    state.turnDeadlineAt = null;
    addLog(state, 'Se acabó el plazo para restaurar el Centro Comunitario.', 'warn');
    return;
  }

  const ranked = [...alive].sort((a, b) => calculateNetWorth(state, b.id) - calculateNetWorth(state, a.id));
  const winner = ranked[0];
  if (winner) {
    state.winnerId = winner.id;
    state.phase = 'finished';
    state.pendingDebt = null;
    state.auction = null;
    state.turnDeadlineAt = null;
    addLog(
      state,
      `🏆 ¡${winner.emoji} ${winner.name} ganó con patrimonio de $${calculateNetWorth(state, winner.id)}!`,
      'good',
    );
  }
}

function checkWinner(state: GameState): boolean {
  const alive = getActivePlayers(state);
  if (state.config.mode === 'teams') {
    const teamsAlive = new Set<TeamId>();
    for (const p of alive) {
      if (p.team) teamsAlive.add(p.team);
    }
    if (teamsAlive.size === 1) {
      const winTeam = Array.from(teamsAlive)[0];
      state.winnerTeam = winTeam;
      state.winnerId = alive[0]?.id ?? null;
      state.phase = 'finished';
      state.pendingDebt = null;
      state.auction = null;
      state.turnDeadlineAt = null;
      addLog(state, `🏆 ¡El Equipo ${winTeam === 'sol' ? 'Sol' : 'Río'} ganó Monopolio Bravío!`, 'good');
      return true;
    }
  }
  if (alive.length === 1) {
    state.winnerId = alive[0].id;
    state.phase = 'finished';
    state.pendingDebt = null;
    state.auction = null;
    state.turnDeadlineAt = null;
    addLog(state, `🏆 ¡${alive[0].emoji} ${alive[0].name} ganó Monopolio Bravío!`, 'good');
    return true;
  }
  return false;
}

export function declareBankruptcy(inputState: GameState, playerId: string): EngineResult {
  const state = cloneState(inputState);
  if (state.phase !== 'resolving_debt' || !state.pendingDebt || state.pendingDebt.debtorId !== playerId) {
    return { state: inputState, error: 'No puedes declararte en bancarrota en este momento.' };
  }
  const debtor = getPlayer(state, playerId);
  if (!debtor) return { state: inputState, error: 'Jugador no encontrado.' };

  const creditorId = state.pendingDebt.creditorId;
  const splitAmongNeighbors = Boolean(state.pendingDebt.splitAmongNeighbors);
  const debtReason = state.pendingDebt.reason;
  const creditor = creditorId ? getPlayer(state, creditorId) : undefined;

  if (creditor && !creditor.bankrupt) {
    // Liquidate buildings back to the bank at 50% before transferring deeds.
    let buildingCash = 0;
    for (const [tidStr, prop] of Object.entries(state.properties)) {
      if (prop.ownerId === debtor.id) {
        if (prop.level > 0) {
          const tile = getTile(state, Number(tidStr));
          if (tile.upgradeCost) buildingCash += prop.level * Math.floor(tile.upgradeCost / 2);
          prop.level = 0;
        }
        prop.ownerId = creditor.id;
      }
    }
    const totalTransfer = debtor.money + buildingCash;
    creditor.money += totalTransfer;
    if (totalTransfer > 0) {
      recordMoneyEvent(state, creditor.id, totalTransfer, 'Liquidación', 'sell', { otherPlayerId: debtor.id });
    }
    creditor.jailCards += debtor.jailCards;
    addLog(
      state,
      `${debtor.name} quebró. Sus bienes${buildingCash ? ` (+$${buildingCash} por liquidar obras)` : ''} pasaron a ${creditor.name}.`,
      'bad',
    );
  } else {
    if (splitAmongNeighbors && debtor.money > 0) {
      const neighbors = getActivePlayers(state).filter((p) => p.id !== debtor.id);
      if (neighbors.length > 0) {
        const share = Math.floor(debtor.money / neighbors.length);
        for (const neighbor of neighbors) {
          if (share <= 0) continue;
          neighbor.money += share;
          recordMoneyEvent(state, neighbor.id, share, debtReason, 'card', { otherPlayerId: debtor.id });
        }
      }
    }
    for (const prop of Object.values(state.properties)) {
      if (prop.ownerId === debtor.id) {
        prop.ownerId = null;
        prop.level = 0;
        prop.mortgaged = false;
      }
    }
    addLog(state, `${debtor.name} quebró. Sus propiedades regresaron al banco.`, 'bad');
  }

  recordMoneyEvent(state, debtor.id, -debtor.money, 'Liquidación', 'sell', {otherPlayerId:creditorId ?? undefined});
  debtor.money = 0;
  debtor.jailCards = 0;
  debtor.bankrupt = true;
  debtor.inJail = false;
  debtor.doublesStreak = 0;
  state.pendingDebt = null;
  state.rolledDoubles = false;
  state.updatedAt = nowMs();

  const hasWinner = checkWinner(state);
  if (!hasWinner) {
    advanceTurn(state);
  }
  return { state };
}

function advanceTurn(state: GameState): void {
  const n = state.turnOrder.length;
  for (let i = 1; i <= n; i++) {
    const idx = (state.currentTurnIndex + i) % n;
    const wrapped = idx <= state.currentTurnIndex;
    const candidate = getPlayer(state, state.turnOrder[idx]);
    if (candidate && !candidate.bankrupt) {
      if (wrapped) {
        state.roundNumber += 1;
        if (state.config.maxRounds && state.roundNumber > state.config.maxRounds) {
          state.roundNumber=state.config.maxRounds;
          finalizeByNetWorth(state);
          return;
        }
        if ((state.config.mode === 'fiesta' || state.config.houseRules?.valleyEvents) && state.config.weatherEvents && state.roundNumber % 3 === 0) {
          const seasonIdx = Math.floor(state.roundNumber / 3) % SEASON_ORDER.length;
          state.season = SEASON_ORDER[seasonIdx];
          // Continue from the seeded opening event, including after a saved game.
          const previous = FESTIVAL_EVENTS.findIndex(event => event.id === state.activeEvent?.id);
          const evtIdx = (previous + 1) % FESTIVAL_EVENTS.length;
          const def = FESTIVAL_EVENTS[evtIdx];
          state.activeEvent = createActiveEvent(def, state.roundNumber);
          state.weather = def.weather;
          state.marketMultiplier = def.marketMultiplier;
          addLog(state, `Evento de temporada: ${def.title}.`, 'card');
        }
      }
      state.currentTurnIndex = idx;
      state.turnNumber += 1;
      state.rolledDoubles = false;
      state.pendingTileId = null;
      state.phase = 'rolling';
      setTurnDeadline(state);
      addLog(state, `➡️ Turno de ${candidate.emoji} ${candidate.name}.`, 'info');
      return;
    }
  }
  checkWinner(state);
}

export function endTurn(inputState: GameState, playerId: string): EngineResult {
  const state = cloneState(inputState);
  if (state.phase !== 'turn_end') {
    return { state: inputState, error: 'Aún no puedes terminar tu turno.' };
  }
  const current = getCurrentPlayer(state);
  if (!current || current.id !== playerId) {
    return { state: inputState, error: 'No es tu turno.' };
  }

  if (state.rolledDoubles && !current.inJail && !current.bankrupt) {
    state.rolledDoubles = false;
    state.phase = 'rolling';
    setTurnDeadline(state);
    state.updatedAt = nowMs();
    addLog(state, `🎲 ${current.emoji} ${current.name} tira de nuevo por dobles.`, 'dice');
    return { state };
  }

  current.doublesStreak = 0;
  advanceTurn(state);
  state.updatedAt = nowMs();
  return { state };
}

export function handleTurnTimeout(inputState: GameState, now = nowMs(), rng: RngFn = Math.random): EngineResult {
  if (!inputState.turnDeadlineAt || now < inputState.turnDeadlineAt) {
    return { state: inputState };
  }
  const current = getCurrentPlayer(inputState);
  if (!current) return { state: inputState };

  inputState = { ...inputState, pendingTrade: null };
  switch (inputState.phase) {
    case 'rolling':
      return rollDice(inputState, current.id, rng);
    case 'awaiting_buy':
      return declineProperty(inputState, current.id, now);
    case 'turn_end':
      return endTurn(inputState, current.id);
    case 'resolving_debt':
      if (inputState.pendingDebt) {
        return declareBankruptcy(inputState, inputState.pendingDebt.debtorId);
      }
      return { state: inputState };
    default:
      return { state: inputState };
  }
}

export function sendChat(inputState: GameState, playerId: string, text: string): EngineResult {
  const state = cloneState(inputState);
  const player = getPlayer(state, playerId);
  if (!player) return { state: inputState, error: 'No estás en la sala.' };
  const clean = text.replace(/\s+/g, ' ').trim().slice(0, 140);
  if (!clean) return { state: inputState };

  state.chat.push({
    id: randomId('ch'),
    ts: nowMs(),
    playerId: player.id,
    playerName: player.name,
    emoji: player.emoji,
    text: clean,
  });
  if (state.chat.length > 50) {
    state.chat = state.chat.slice(state.chat.length - 50);
  }
  state.updatedAt = nowMs();
  return { state };
}

export function resetToLobby(inputState: GameState, requesterId: string): EngineResult {
  const state = cloneState(inputState);
  const requester = getPlayer(state, requesterId);
  if (!requester?.isHost) {
    return { state: inputState, error: 'Solo el anfitrión puede reiniciar la sala.' };
  }
  state.phase = 'lobby';
  state.turnOrder = [];
  state.currentTurnIndex = 0;
  state.properties = createInitialProperties();
  state.lastDice = null;
  state.rolledDoubles = false;
  state.pendingTileId = null;
  state.auction = null;
  state.pendingDebt = null;
  state.pendingTrade = null;
  state.lastMove = null;
  state.lastCard = null;
  state.recentMoneyEvents = [];
  state.winnerId = null;
  state.winnerTeam = null;
  state.coopFund = 0;
  state.coopWon = false;
  state.freeParkingPot = 0;
  state.turnNumber = 0;
  state.roundNumber = 0;
  state.season = 'primavera';
  state.weather = 'sol';
  state.marketMultiplier = 1;
  state.activeEvent = null;
  state.turnDeadlineAt = null;
  for (const p of state.players) {
    p.money = state.config.startingMoney || STARTING_MONEY;
    p.position = 0;
    p.inJail = false;
    p.jailTurns = 0;
    p.jailCards = 0;
    p.doublesStreak = 0;
    p.bankrupt = false;
    p.team = undefined;
    p.stats = createEmptyStats();
  }
  state.updatedAt = nowMs();
  addLog(state, 'Sala reiniciada. Listos para una nueva partida.', 'info');
  return { state };
}

export function rematchGame(inputState: GameState, requesterId: string, rng: RngFn = Math.random): EngineResult {
  const requester = getPlayer(inputState, requesterId);
  if (!requester?.isHost) {
    return { state: inputState, error: 'Solo el anfitrión puede iniciar la revancha.' };
  }
  if (inputState.players.length < MIN_PLAYERS) {
    return { state: inputState, error: `Se necesitan al menos ${MIN_PLAYERS} jugadores para iniciar.` };
  }
  const reset = resetToLobby(inputState, requesterId);
  if (reset.error) return reset;
  return startGame(reset.state, requesterId, rng);
}

export function sanitizeStateForClient(state: GameState): GameState {
  const copy = cloneState(state);
  copy.chanceDeck = [];
  copy.communityDeck = [];
  delete copy.rngState;
  for (const p of copy.players) {
    delete p.sessionToken;
  }
  return copy;
}
