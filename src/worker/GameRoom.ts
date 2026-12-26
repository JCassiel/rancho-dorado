import { DurableObject } from 'cloudflare:workers';
import { decideBotAction } from '../shared/bots';
import {
  acceptTrade,
  addBotPlayer,
  addOrReconnectPlayer,
  buildImprovement,
  buyProperty,
  cancelTrade,
  createInitialState,
  declareBankruptcy,
  declineProperty,
  endTurn,
  handleTurnTimeout,
  markPlayerDisconnected,
  mortgageProperty,
  normalizeState,
  passAuction,
  payJailFine,
  placeBid,
  proposeTrade,
  reconnectPlayer,
  rejectTrade,
  removeBotPlayer,
  resetToLobby,
  resolveAuction,
  resolveDebt,
  rollDice,
  sanitizeStateForClient,
  sellImprovement,
  sendChat,
  startGame,
  unmortgageProperty,
  updateConfig,
  useJailCard,
  type EngineResult,
} from '../shared/engine';
import type { ClientMessage, GameConfig, GameState, ServerMessage } from '../shared/types';

export interface Env {
  GAME_ROOMS: DurableObjectNamespace<GameRoom>;
  ASSETS: Fetcher;
}

interface SocketMeta {
  playerId?: string;
}

const BOT_STEP_DELAY_MS = 950;

export class GameRoom extends DurableObject<Env> {
  private stateData: GameState | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
  }

  private async ensureState(roomCode = 'RANCHO', initialConfig?: Partial<GameConfig>): Promise<GameState> {
    if (this.stateData) return this.stateData;
    const saved = await this.ctx.storage.get<Partial<GameState>>('state');
    if (saved) {
      const normalized = normalizeState(saved);
      this.stateData = normalized;
      return normalized;
    }
    this.stateData = createInitialState(roomCode, Math.random, initialConfig);
    await this.ctx.storage.put('state', this.stateData);
    return this.stateData;
  }

  private async saveState(state: GameState): Promise<void> {
    this.stateData = state;
    await this.ctx.storage.put('state', state);
  }

  private send(ws: WebSocket, msg: ServerMessage): void {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // socket may already be closed
    }
  }

  private broadcastState(state: GameState): void {
    const payload = JSON.stringify({
      type: 'STATE',
      state: sanitizeStateForClient(state),
    } satisfies ServerMessage);

    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(payload);
      } catch {
        // ignore closed sockets
      }
    }
  }

  private findPendingBotId(state: GameState): string | null {
    if (state.phase === 'lobby' || state.phase === 'finished') return null;

    if (state.pendingTrade) {
      const target = state.players.find((p) => p.id === state.pendingTrade!.toId);
      if (target?.isBot && !target.bankrupt) return target.id;
    }

    if (state.phase === 'auction' && state.auction) {
      for (const p of state.players) {
        if (!p.isBot || p.bankrupt) continue;
        if (state.auction.passedIds.includes(p.id)) continue;
        if (state.auction.highestBidderId === p.id) continue;
        return p.id;
      }
      return null;
    }

    if (state.phase === 'resolving_debt' && state.pendingDebt) {
      const debtor = state.players.find((p) => p.id === state.pendingDebt!.debtorId);
      if (debtor?.isBot && !debtor.bankrupt) return debtor.id;
      return null;
    }

    const currentId = state.turnOrder[state.currentTurnIndex];
    const current = state.players.find((p) => p.id === currentId);
    if (current?.isBot && !current.bankrupt) return current.id;
    return null;
  }

  private async scheduleAlarm(state: GameState): Promise<void> {
    const candidates: number[] = [];
    const now = Date.now();

    if (state.phase === 'auction' && state.auction) {
      candidates.push(state.auction.endsAt);
    }
    if (state.turnDeadlineAt) {
      candidates.push(state.turnDeadlineAt);
    }
    if (this.findPendingBotId(state)) {
      candidates.push(now + BOT_STEP_DELAY_MS);
    }

    if (candidates.length > 0) {
      await this.ctx.storage.setAlarm(Math.min(...candidates));
    } else {
      await this.ctx.storage.deleteAlarm();
    }
  }

  private dispatchAction(state: GameState, playerId: string, parsed: ClientMessage): EngineResult | null {
    switch (parsed.type) {
      case 'UPDATE_CONFIG':
        return updateConfig(state, playerId, parsed.config);
      case 'ADD_BOT':
        return addBotPlayer(state, playerId, parsed.difficulty);
      case 'REMOVE_BOT':
        return removeBotPlayer(state, playerId, parsed.botId);
      case 'START_GAME':
        return startGame(state, playerId);
      case 'ROLL_DICE':
        return rollDice(state, playerId);
      case 'BUY_PROPERTY':
        return buyProperty(state, playerId);
      case 'DECLINE_PROPERTY':
        return declineProperty(state, playerId);
      case 'PLACE_BID':
        return placeBid(state, playerId, parsed.amount);
      case 'PASS_AUCTION':
        return passAuction(state, playerId);
      case 'BUILD':
        return buildImprovement(state, playerId, parsed.tileId);
      case 'SELL_IMPROVEMENT':
        return sellImprovement(state, playerId, parsed.tileId);
      case 'MORTGAGE':
        return mortgageProperty(state, playerId, parsed.tileId);
      case 'UNMORTGAGE':
        return unmortgageProperty(state, playerId, parsed.tileId);
      case 'PAY_JAIL_FINE':
        return payJailFine(state, playerId);
      case 'USE_JAIL_CARD':
        return useJailCard(state, playerId);
      case 'PROPOSE_TRADE':
        return proposeTrade(state, playerId, parsed.offer);
      case 'ACCEPT_TRADE':
        return acceptTrade(state, playerId, parsed.tradeId);
      case 'REJECT_TRADE':
        return rejectTrade(state, playerId, parsed.tradeId);
      case 'CANCEL_TRADE':
        return cancelTrade(state, playerId, parsed.tradeId);
      case 'RESOLVE_DEBT':
        return resolveDebt(state, playerId);
      case 'DECLARE_BANKRUPTCY':
        return declareBankruptcy(state, playerId);
      case 'END_TURN':
        return endTurn(state, playerId);
      case 'CHAT':
        return sendChat(state, playerId, parsed.text);
      case 'REACTION':
        return sendChat(state, playerId, parsed.emoji.slice(0, 8));
      case 'RESET_LOBBY':
        return resetToLobby(state, playerId);
      default:
        return null;
    }
  }

  async alarm(): Promise<void> {
    let state = await this.ensureState();
    const now = Date.now();
    let changed = false;

    if (state.phase === 'auction' && state.auction && now >= state.auction.endsAt) {
      const res = resolveAuction(state);
      state = res.state;
      changed = true;
    } else if (state.turnDeadlineAt && now >= state.turnDeadlineAt) {
      const res = handleTurnTimeout(state, now);
      if (!res.error) {
        state = res.state;
        changed = true;
      }
    } else {
      const botId = this.findPendingBotId(state);
      if (botId) {
        const action = decideBotAction(state, botId);
        if (action) {
          const res = this.dispatchAction(state, botId, action);
          if (res && !res.error) {
            state = res.state;
            changed = true;
          }
        }
      }
    }

    if (changed) {
      await this.saveState(state);
      this.broadcastState(state);
    }
    await this.scheduleAlarm(state);
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const code = (url.searchParams.get('code') || 'RANCHO').toUpperCase();

    if (request.method === 'POST' && url.pathname === '/init') {
      let config: Partial<GameConfig> | undefined;
      try {
        const json = await request.json() as { config?: Partial<GameConfig> };
        if (json && typeof json === 'object' && json.config) {
          config = json.config;
        }
      } catch {
        // Optional body
      }
      const state = await this.ensureState(code, config);
      return Response.json({
        ok: true,
        code: state.roomCode,
        phase: state.phase,
        players: state.players.length,
      });
    }

    if (request.method === 'GET' && url.pathname === '/info') {
      const state = await this.ctx.storage.get<GameState>('state');
      if (!state) {
        return Response.json({ exists: false }, { status: 404 });
      }
      return Response.json({
        exists: true,
        code: state.roomCode,
        phase: state.phase,
        players: state.players.length,
      });
    }

    if (request.headers.get('Upgrade')?.toLowerCase() === 'websocket') {
      await this.ensureState(code);
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({} satisfies SocketMeta);
      return new Response(null, { status: 101, webSocket: client });
    }

    return new Response('Not Found', { status: 404 });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (typeof message !== 'string') return;
    let parsed: ClientMessage;
    try {
      parsed = JSON.parse(message) as ClientMessage;
    } catch {
      this.send(ws, { type: 'ERROR', message: 'Mensaje inválido.' });
      return;
    }

    if (parsed.type === 'PING') {
      this.send(ws, { type: 'PONG' });
      return;
    }

    const state = await this.ensureState();
    const meta = (ws.deserializeAttachment() as SocketMeta | null) ?? {};

    if (parsed.type === 'JOIN') {
      const res = addOrReconnectPlayer(state, {
        name: parsed.name,
        avatar: parsed.avatar,
        playerId: parsed.playerId,
        sessionToken: parsed.sessionToken,
      });
      if (res.error || !res.session) {
        this.send(ws, { type: 'ERROR', message: res.error ?? 'No se pudo unir.' });
        return;
      }
      ws.serializeAttachment({ playerId: res.session.playerId } satisfies SocketMeta);
      await this.saveState(res.state);
      this.send(ws, {
        type: 'SESSION',
        playerId: res.session.playerId,
        sessionToken: res.session.sessionToken,
        roomCode: res.state.roomCode,
      });
      this.broadcastState(res.state);
      return;
    }

    if (parsed.type === 'RECONNECT') {
      const res = reconnectPlayer(state, parsed.playerId, parsed.sessionToken);
      if (res.error || !res.session) {
        this.send(ws, { type: 'ERROR', message: res.error ?? 'No se pudo reconectar.' });
        return;
      }
      ws.serializeAttachment({ playerId: res.session.playerId } satisfies SocketMeta);
      await this.saveState(res.state);
      this.send(ws, {
        type: 'SESSION',
        playerId: res.session.playerId,
        sessionToken: res.session.sessionToken,
        roomCode: res.state.roomCode,
      });
      this.broadcastState(res.state);
      return;
    }

    const playerId = meta.playerId;
    if (!playerId) {
      this.send(ws, { type: 'ERROR', message: 'Primero únete a la sala.' });
      return;
    }

    const res = this.dispatchAction(state, playerId, parsed);
    if (!res) {
      this.send(ws, { type: 'ERROR', message: 'Acción desconocida.' });
      return;
    }

    if (res.error) {
      this.send(ws, { type: 'ERROR', message: res.error });
      return;
    }

    await this.saveState(res.state);
    await this.scheduleAlarm(res.state);
    this.broadcastState(res.state);
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    const meta = (ws.deserializeAttachment() as SocketMeta | null) ?? {};
    if (!meta.playerId) return;

    const stillConnected = this.ctx.getWebSockets().some((other) => {
      if (other === ws) return false;
      const otherMeta = (other.deserializeAttachment() as SocketMeta | null) ?? {};
      return otherMeta.playerId === meta.playerId;
    });
    if (stillConnected) return;

    const state = await this.ensureState();
    const res = markPlayerDisconnected(state, meta.playerId);
    await this.saveState(res.state);
    this.broadcastState(res.state);
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.webSocketClose(ws);
  }
}
