import {
  AUCTION_DURATION_MS,
  AVATARS,
  BOARD_SIZE,
  BUYABLE_TYPES,
  CARD_BY_ID,
  CHANCE_CARDS,
  COMMUNITY_CARDS,
  GROUP_META,
  JAIL_FINE,
  JAIL_TILE_ID,
  MAX_PLAYERS,
  MIN_PLAYERS,
  PASS_START_REWARD,
  STARTING_MONEY,
  STATION_IDS,
  TILES,
  UTILITY_IDS,
  getMortgageValue,
  getUnmortgageCost,
} from './board';
import type {
  AvatarId,
  Card,
  CardDeckType,
  GameState,
  LogEntry,
  Player,
  PropertyState,
  Tile,
} from './types';

export type RngFn = () => number;

export interface EngineResult {
  state: GameState;
  error?: string;
  session?: { playerId: string; sessionToken: string };
}

function nowMs(): number {
  return Date.now();
}

function randomId(prefix = 'id'): string {
  const bytes = new Uint8Array(6);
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

function addLog(state: GameState, text: string, tone: LogEntry['tone'] = 'info'): void {
  state.log.unshift({
    id: randomId('lg'),
    ts: nowMs(),
    text,
    tone,
  });
  if (state.log.length > 80) state.log.length = 80;
}

function getTile(tileId: number): Tile {
  return TILES[((tileId % BOARD_SIZE) + BOARD_SIZE) % BOARD_SIZE];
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
  const cleaned = name.replace(/\s+/g, ' ').trim().slice(0, 18);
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

export function createInitialState(roomCode: string, rng: RngFn = Math.random): GameState {
  return {
    roomCode: roomCode.toUpperCase(),
    phase: 'lobby',
    players: [],
    turnOrder: [],
    currentTurnIndex: 0,
    properties: createInitialProperties(),
    lastDice: null,
    rolledDoubles: false,
    pendingTileId: null,
    auction: null,
    pendingDebt: null,
    lastMove: null,
    lastCard: null,
    chanceDeck: shuffle(
      CHANCE_CARDS.map((c) => c.id),
      rng,
    ),
    communityDeck: shuffle(
      COMMUNITY_CARDS.map((c) => c.id),
      rng,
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
    turnNumber: 0,
    seq: 1,
    updatedAt: nowMs(),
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

export function calculateRent(state: GameState, tileId: number, diceTotal: number): number {
  const tile = getTile(tileId);
  const prop = state.properties[tileId];
  if (!prop || !prop.ownerId || prop.mortgaged) return 0;

  if (tile.type === 'property' && tile.rents && tile.group) {
    if (prop.level > 0) {
      return tile.rents[Math.min(prop.level, 5)];
    }
    const base = tile.rents[0];
    return ownsFullGroup(state, prop.ownerId, tile.group) ? base * 2 : base;
  }

  if (tile.type === 'station') {
    const owned = STATION_IDS.filter(
      (id) => state.properties[id]?.ownerId === prop.ownerId && !state.properties[id]?.mortgaged,
    ).length;
    const table = [0, 30, 60, 120, 220];
    return table[owned] ?? 0;
  }

  if (tile.type === 'utility') {
    const owned = UTILITY_IDS.filter(
      (id) => state.properties[id]?.ownerId === prop.ownerId && !state.properties[id]?.mortgaged,
    ).length;
    const mult = owned >= 2 ? 12 : 5;
    return Math.max(1, diceTotal) * mult;
  }

  return 0;
}

export function calculateNetWorth(state: GameState, playerId: string): number {
  const player = getPlayer(state, playerId);
  if (!player || player.bankrupt) return 0;
  let total = player.money;
  for (const [tidStr, prop] of Object.entries(state.properties)) {
    if (prop.ownerId !== playerId) continue;
    const tile = getTile(Number(tidStr));
    total += prop.mortgaged ? getMortgageValue(tile) : (tile.price ?? 0);
    if (prop.level > 0 && tile.upgradeCost) {
      total += prop.level * Math.floor(tile.upgradeCost / 2);
    }
  }
  return total;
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

  const avatarDef = AVATARS.find((a) => a.id === opts.avatar) ?? AVATARS[0];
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
    money: STARTING_MONEY,
    position: 0,
    inJail: false,
    jailTurns: 0,
    jailCards: 0,
    doublesStreak: 0,
    bankrupt: false,
    connected: true,
    isHost,
    joinedAt: nowMs(),
  };

  state.players.push(player);
  state.updatedAt = nowMs();
  addLog(state, `${player.emoji} ${player.name} entró a la sala${isHost ? ' (anfitrión)' : ''}.`, 'good');
  return { state, session: { playerId, sessionToken } };
}

export function reconnectPlayer(inputState: GameState, playerId: string, sessionToken: string): EngineResult {
  const state = cloneState(inputState);
  const player = state.players.find((p) => p.id === playerId && p.sessionToken === sessionToken);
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

  state.turnOrder = state.players.map((p) => p.id);
  state.currentTurnIndex = 0;
  state.properties = createInitialProperties();
  for (const p of state.players) {
    p.money = STARTING_MONEY;
    p.position = 0;
    p.inJail = false;
    p.jailTurns = 0;
    p.jailCards = 0;
    p.doublesStreak = 0;
    p.bankrupt = false;
  }
  state.lastDice = null;
  state.rolledDoubles = false;
  state.pendingTileId = null;
  state.auction = null;
  state.pendingDebt = null;
  state.lastMove = null;
  state.lastCard = null;
  state.chanceDeck = shuffle(CHANCE_CARDS.map((c) => c.id), rng);
  state.communityDeck = shuffle(COMMUNITY_CARDS.map((c) => c.id), rng);
  state.winnerId = null;
  state.turnNumber = 1;
  state.phase = 'rolling';
  state.updatedAt = nowMs();

  const first = getCurrentPlayer(state)!;
  addLog(state, `🌾 ¡Comienza Rancho Dorado! Turno de ${first.emoji} ${first.name}.`, 'good');
  return { state };
}

function sendPlayerToJail(state: GameState, player: Player, reason: string): void {
  const from = player.position;
  player.position = JAIL_TILE_ID;
  player.inJail = true;
  player.jailTurns = 0;
  player.doublesStreak = 0;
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
  addLog(state, `${player.emoji} ${player.name} fue a El Corral (${reason}).`, 'warn');
  state.phase = 'turn_end';
}

function chargeOrDebt(
  state: GameState,
  debtor: Player,
  creditorId: string | null,
  amount: number,
  reason: string,
): boolean {
  if (amount <= 0) return true;
  if (debtor.money >= amount) {
    debtor.money -= amount;
    if (creditorId) {
      const creditor = getPlayer(state, creditorId);
      if (creditor && !creditor.bankrupt) creditor.money += amount;
    }
    return true;
  }
  state.pendingDebt = {
    debtorId: debtor.id,
    creditorId,
    amount,
    reason,
  };
  state.phase = 'resolving_debt';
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
  return CARD_BY_ID[cardId];
}

function handleCardEffect(state: GameState, player: Player, card: Card, diceTotal: number): void {
  state.seq += 1;
  state.lastCard = {
    seq: state.seq,
    card,
    playerId: player.id,
    playerName: player.name,
  };
  addLog(state, `${card.icon} ${player.name} sacó "${card.title}": ${card.text}`, 'card');

  const ef = card.effect;
  switch (ef.kind) {
    case 'cash': {
      if (ef.amount >= 0) {
        player.money += ef.amount;
        state.phase = 'turn_end';
      } else {
        const paid = chargeOrDebt(state, player, null, -ef.amount, card.title);
        if (paid) state.phase = 'turn_end';
      }
      return;
    }
    case 'jail_card': {
      player.jailCards += 1;
      state.phase = 'turn_end';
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
        player.money += PASS_START_REWARD;
        addLog(state, `${player.emoji} ${player.name} cobró $${PASS_START_REWARD} al pasar Plaza del Sol.`, 'good');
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
        player.money += PASS_START_REWARD;
        addLog(state, `${player.emoji} ${player.name} cobró $${PASS_START_REWARD} al pasar Plaza del Sol.`, 'good');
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
      }
      player.money += collected;
      addLog(state, `${player.emoji} ${player.name} cobró $${collected} de sus vecinos.`, 'good');
      state.phase = 'turn_end';
      return;
    }
    case 'to_each_player': {
      const others = getActivePlayers(state).filter((p) => p.id !== player.id);
      const total = others.length * ef.amount;
      if (player.money >= total) {
        player.money -= total;
        for (const other of others) other.money += ef.amount;
        state.phase = 'turn_end';
      } else {
        chargeOrDebt(state, player, null, total, card.title);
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
      } else {
        const paid = chargeOrDebt(state, player, null, total, `${card.title} ($${total})`);
        if (paid) {
          addLog(state, `${player.emoji} ${player.name} pagó $${total} en reparaciones.`, 'warn');
          state.phase = 'turn_end';
        }
      }
      return;
    }
  }
}

function resolveLanding(state: GameState, player: Player, diceTotal: number, allowCards = true): void {
  const tile = getTile(player.position);

  if (tile.type === 'start' || tile.type === 'rest' || tile.type === 'jail') {
    state.phase = 'turn_end';
    return;
  }

  if (tile.type === 'go_to_jail') {
    sendPlayerToJail(state, player, '¡Al Corral!');
    return;
  }

  if (tile.type === 'tax') {
    const amount = tile.taxAmount ?? 100;
    const paid = chargeOrDebt(state, player, null, amount, tile.name);
    if (paid) {
      addLog(state, `${player.emoji} ${player.name} pagó $${amount} en ${tile.name}.`, 'warn');
      state.phase = 'turn_end';
    }
    return;
  }

  if (tile.type === 'chance' || tile.type === 'community') {
    if (!allowCards) {
      state.phase = 'turn_end';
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
      return;
    }
    if (prop.ownerId === player.id) {
      addLog(state, `${player.emoji} ${player.name} visitó su propia finca (${tile.name}).`, 'info');
      state.phase = 'turn_end';
      return;
    }
    if (prop.mortgaged) {
      addLog(state, `${tile.name} está hipotecada. No se cobra renta.`, 'info');
      state.phase = 'turn_end';
      return;
    }
    const owner = getPlayer(state, prop.ownerId);
    const rent = calculateRent(state, tile.id, diceTotal);
    const paid = chargeOrDebt(state, player, prop.ownerId, rent, `Renta en ${tile.name}`);
    if (paid) {
      addLog(
        state,
        `${player.emoji} ${player.name} pagó $${rent} de renta a ${owner?.emoji ?? ''} ${owner?.name ?? 'dueño'} (${tile.name}).`,
        'warn',
      );
      state.phase = 'turn_end';
    }
    return;
  }

  state.phase = 'turn_end';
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
  state.updatedAt = nowMs();

  addLog(
    state,
    `🎲 ${current.emoji} ${current.name} tiró ${d1} y ${d2} (${total})${isDoubles ? ' ¡DOBLES!' : ''}.`,
    'dice',
  );

  if (current.inJail) {
    if (isDoubles) {
      current.inJail = false;
      current.jailTurns = 0;
      state.rolledDoubles = false; // No extra roll after escaping jail
      addLog(state, `${current.emoji} ${current.name} sacó dobles y salió de El Corral.`, 'good');
    } else {
      current.jailTurns += 1;
      if (current.jailTurns >= 3) {
        current.inJail = false;
        current.jailTurns = 0;
        const paid = chargeOrDebt(state, current, null, JAIL_FINE, 'Fianza obligatoria de El Corral');
        if (!paid) return { state };
        addLog(state, `${current.emoji} ${current.name} pagó $${JAIL_FINE} y salió de El Corral en su 3er intento.`, 'warn');
      } else {
        addLog(state, `${current.emoji} ${current.name} sigue en El Corral (intento ${current.jailTurns}/3).`, 'info');
        state.phase = 'turn_end';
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
    current.money += PASS_START_REWARD;
    addLog(state, `${current.emoji} ${current.name} pasó por Plaza del Sol y cobró $${PASS_START_REWARD}.`, 'good');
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

  resolveLanding(state, current, total, true);
  return { state };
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
  const tile = getTile(state.pendingTileId);
  const prop = state.properties[tile.id];
  if (!prop || prop.ownerId) {
    return { state: inputState, error: 'Esta propiedad ya tiene dueño.' };
  }
  const price = tile.price ?? 0;
  if (current.money < price) {
    return { state: inputState, error: 'No tienes suficiente dinero para comprar esta propiedad.' };
  }

  current.money -= price;
  prop.ownerId = current.id;
  prop.level = 0;
  prop.mortgaged = false;
  state.pendingTileId = null;
  state.phase = 'turn_end';
  state.updatedAt = nowMs();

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
  const tile = getTile(state.pendingTileId);
  const bidders = getActivePlayers(state).filter((p) => p.money >= 10);
  if (bidders.length < 2) {
    state.pendingTileId = null;
    state.phase = 'turn_end';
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
  const cleanAmount = Math.floor(Number(amount));
  const minBid = Math.max(10, state.auction.highestBid + 10);
  if (!Number.isFinite(cleanAmount) || cleanAmount < minBid) {
    return { state: inputState, error: `Tu puja debe ser de al menos $${minBid}.` };
  }
  if (player.money < cleanAmount) {
    return { state: inputState, error: 'No tienes suficiente dinero para esa puja.' };
  }

  state.auction.highestBid = cleanAmount;
  state.auction.highestBidderId = playerId;
  state.auction.endsAt = now + AUCTION_DURATION_MS;
  state.updatedAt = now;

  const tile = getTile(state.auction.tileId);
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
  const tile = getTile(tileId);
  const prop = state.properties[tileId];

  if (highestBidderId && highestBid > 0 && prop && !prop.ownerId) {
    const winner = getPlayer(state, highestBidderId);
    if (winner && !winner.bankrupt && winner.money >= highestBid) {
      winner.money -= highestBid;
      prop.ownerId = winner.id;
      prop.level = 0;
      prop.mortgaged = false;
      addLog(state, `🎉 ${winner.emoji} ${winner.name} ganó ${tile.name} en subasta por $${highestBid}.`, 'good');
    } else {
      addLog(state, `La subasta de ${tile.name} quedó desierta.`, 'info');
    }
  } else {
    addLog(state, `Nadie pujó por ${tile.name}. Queda libre.`, 'info');
  }

  state.auction = null;
  state.phase = 'turn_end';
  state.updatedAt = nowMs();
  return { state };
}

export function buildImprovement(inputState: GameState, playerId: string, tileId: number): EngineResult {
  const state = cloneState(inputState);
  if (state.phase === 'lobby' || state.phase === 'finished') {
    return { state: inputState, error: 'La partida no está activa.' };
  }
  const player = getPlayer(state, playerId);
  const tile = getTile(tileId);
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
  if (player.money < tile.upgradeCost) {
    return { state: inputState, error: `Necesitas $${tile.upgradeCost} para mejorar esta finca.` };
  }

  player.money -= tile.upgradeCost;
  prop.level += 1;
  state.updatedAt = nowMs();
  const label = prop.level === 5 ? 'una Hacienda 🏡' : `el granero #${prop.level} 🛖`;
  addLog(state, `${player.emoji} ${player.name} construyó ${label} en ${tile.name}.`, 'good');
  return { state };
}

export function sellImprovement(inputState: GameState, playerId: string, tileId: number): EngineResult {
  const state = cloneState(inputState);
  const player = getPlayer(state, playerId);
  const tile = getTile(tileId);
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

  const refund = Math.floor(tile.upgradeCost / 2);
  prop.level -= 1;
  player.money += refund;
  state.updatedAt = nowMs();
  addLog(state, `${player.emoji} ${player.name} vendió una mejora de ${tile.name} por $${refund}.`, 'info');
  return { state };
}

export function mortgageProperty(inputState: GameState, playerId: string, tileId: number): EngineResult {
  const state = cloneState(inputState);
  const player = getPlayer(state, playerId);
  const tile = getTile(tileId);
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
  state.updatedAt = nowMs();
  addLog(state, `${player.emoji} ${player.name} hipotecó ${tile.name} por $${value}.`, 'warn');
  return { state };
}

export function unmortgageProperty(inputState: GameState, playerId: string, tileId: number): EngineResult {
  const state = cloneState(inputState);
  const player = getPlayer(state, playerId);
  const tile = getTile(tileId);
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
  state.updatedAt = nowMs();
  addLog(state, `${player.emoji} ${player.name} deshipotecó ${tile.name} por $${cost}.`, 'good');
  return { state };
}

export function payJailFine(inputState: GameState, playerId: string): EngineResult {
  const state = cloneState(inputState);
  if (state.phase !== 'rolling') {
    return { state: inputState, error: 'Solo puedes pagar fianza al inicio de tu turno.' };
  }
  const current = getCurrentPlayer(state);
  if (!current || current.id !== playerId || !current.inJail) {
    return { state: inputState, error: 'No estás en El Corral.' };
  }
  if (current.money < JAIL_FINE) {
    return { state: inputState, error: `Necesitas $${JAIL_FINE} para pagar la fianza.` };
  }
  current.money -= JAIL_FINE;
  current.inJail = false;
  current.jailTurns = 0;
  state.updatedAt = nowMs();
  addLog(state, `${current.emoji} ${current.name} pagó $${JAIL_FINE} y salió de El Corral.`, 'good');
  return { state };
}

export function useJailCard(inputState: GameState, playerId: string): EngineResult {
  const state = cloneState(inputState);
  if (state.phase !== 'rolling') {
    return { state: inputState, error: 'Solo puedes usar el pase al inicio de tu turno.' };
  }
  const current = getCurrentPlayer(state);
  if (!current || current.id !== playerId || !current.inJail) {
    return { state: inputState, error: 'No estás en El Corral.' };
  }
  if (current.jailCards <= 0) {
    return { state: inputState, error: 'No tienes ningún Pase de Salida Libre.' };
  }
  current.jailCards -= 1;
  current.inJail = false;
  current.jailTurns = 0;
  state.updatedAt = nowMs();
  addLog(state, `🎟️ ${current.emoji} ${current.name} usó un Pase de Salida Libre.`, 'good');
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

  debtor.money -= state.pendingDebt.amount;
  if (state.pendingDebt.creditorId) {
    const creditor = getPlayer(state, state.pendingDebt.creditorId);
    if (creditor && !creditor.bankrupt) creditor.money += state.pendingDebt.amount;
  }

  addLog(state, `${debtor.emoji} ${debtor.name} liquidó su deuda de $${state.pendingDebt.amount}.`, 'good');
  state.pendingDebt = null;
  state.phase = 'turn_end';
  state.updatedAt = nowMs();
  return { state };
}

function checkWinner(state: GameState): boolean {
  const alive = getActivePlayers(state);
  if (alive.length === 1) {
    state.winnerId = alive[0].id;
    state.phase = 'finished';
    state.pendingDebt = null;
    state.auction = null;
    addLog(state, `🏆 ¡${alive[0].emoji} ${alive[0].name} ganó Rancho Dorado!`, 'good');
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
  const creditor = creditorId ? getPlayer(state, creditorId) : undefined;

  if (creditor && !creditor.bankrupt) {
    creditor.money += debtor.money;
    creditor.jailCards += debtor.jailCards;
    for (const prop of Object.values(state.properties)) {
      if (prop.ownerId === debtor.id) {
        prop.ownerId = creditor.id;
      }
    }
    addLog(
      state,
      `💔 ${debtor.emoji} ${debtor.name} quebró. Sus bienes pasaron a ${creditor.emoji} ${creditor.name}.`,
      'bad',
    );
  } else {
    for (const prop of Object.values(state.properties)) {
      if (prop.ownerId === debtor.id) {
        prop.ownerId = null;
        prop.level = 0;
        prop.mortgaged = false;
      }
    }
    addLog(state, `💔 ${debtor.emoji} ${debtor.name} quebró. Sus propiedades regresaron al banco.`, 'bad');
  }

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
    const candidate = getPlayer(state, state.turnOrder[idx]);
    if (candidate && !candidate.bankrupt) {
      state.currentTurnIndex = idx;
      state.turnNumber += 1;
      state.rolledDoubles = false;
      state.pendingTileId = null;
      state.phase = 'rolling';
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
    state.updatedAt = nowMs();
    addLog(state, `🎲 ${current.emoji} ${current.name} tira de nuevo por dobles.`, 'dice');
    return { state };
  }

  current.doublesStreak = 0;
  advanceTurn(state);
  state.updatedAt = nowMs();
  return { state };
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
  state.lastMove = null;
  state.lastCard = null;
  state.winnerId = null;
  state.turnNumber = 0;
  for (const p of state.players) {
    p.money = STARTING_MONEY;
    p.position = 0;
    p.inJail = false;
    p.jailTurns = 0;
    p.jailCards = 0;
    p.doublesStreak = 0;
    p.bankrupt = false;
  }
  state.updatedAt = nowMs();
  addLog(state, '🔄 Sala reiniciada. Listos para una nueva partida.', 'info');
  return { state };
}

export function sanitizeStateForClient(state: GameState): GameState {
  const copy = cloneState(state);
  for (const p of copy.players) {
    delete p.sessionToken;
  }
  return copy;
}
