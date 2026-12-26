import { DurableObject } from 'cloudflare:workers';
import {
  addOrReconnectPlayer,
  buildImprovement,
  buyProperty,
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
  resetToLobby,
  resolveAuction,
  resolveDebt,
  rollDice,
  sanitizeStateForClient,
  sellImprovement,
  sendChat,
  startGame,
  unmortgageProperty,
  useJailCard,
} from '../shared/engine';
import type { ClientMessage, GameState, ServerMessage } from '../shared/types';

export interface Env {
  GAME_ROOMS: DurableObjectNamespace<GameRoom>;
  ASSETS: Fetcher;
}

interface SocketMeta {
  playerId?: string;
}

export class GameRoom extends DurableObject<Env> {
  private stateData: GameState | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
  }

  private async ensureState(roomCode = 'RANCHO'): Promise<GameState> {
    if (this.stateData) return this.stateData;
    const saved = await this.ctx.storage.get<GameState>('state');
    if (saved) {
      this.stateData = saved;
      return saved;
    }
    this.stateData = createInitialState(roomCode);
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

  private async scheduleAuctionAlarm(state: GameState): Promise<void> {
    if (state.phase === 'auction' && state.auction) {
      await this.ctx.storage.setAlarm(state.auction.endsAt);
    } else {
      await this.ctx.storage.deleteAlarm();
    }
  }

  async alarm(): Promise<void> {
    const state = await this.ensureState();
    if (state.phase === 'auction' && state.auction) {
      const res = resolveAuction(state);
      await this.saveState(res.state);
      this.broadcastState(res.state);
    }
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const code = (url.searchParams.get('code') || 'RANCHO').toUpperCase();

    if (request.method === 'POST' && url.pathname === '/init') {
      const state = await this.ensureState(code);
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

    let res;
    switch (parsed.type) {
      case 'START_GAME':
        res = startGame(state, playerId);
        break;
      case 'ROLL_DICE':
        res = rollDice(state, playerId);
        break;
      case 'BUY_PROPERTY':
        res = buyProperty(state, playerId);
        break;
      case 'DECLINE_PROPERTY':
        res = declineProperty(state, playerId);
        break;
      case 'PLACE_BID':
        res = placeBid(state, playerId, parsed.amount);
        break;
      case 'PASS_AUCTION':
        res = passAuction(state, playerId);
        break;
      case 'BUILD':
        res = buildImprovement(state, playerId, parsed.tileId);
        break;
      case 'SELL_IMPROVEMENT':
        res = sellImprovement(state, playerId, parsed.tileId);
        break;
      case 'MORTGAGE':
        res = mortgageProperty(state, playerId, parsed.tileId);
        break;
      case 'UNMORTGAGE':
        res = unmortgageProperty(state, playerId, parsed.tileId);
        break;
      case 'PAY_JAIL_FINE':
        res = payJailFine(state, playerId);
        break;
      case 'USE_JAIL_CARD':
        res = useJailCard(state, playerId);
        break;
      case 'RESOLVE_DEBT':
        res = resolveDebt(state, playerId);
        break;
      case 'DECLARE_BANKRUPTCY':
        res = declareBankruptcy(state, playerId);
        break;
      case 'END_TURN':
        res = endTurn(state, playerId);
        break;
      case 'CHAT':
        res = sendChat(state, playerId, parsed.text);
        break;
      case 'RESET_LOBBY':
        res = resetToLobby(state, playerId);
        break;
      default:
        this.send(ws, { type: 'ERROR', message: 'Acción desconocida.' });
        return;
    }

    if (res.error) {
      this.send(ws, { type: 'ERROR', message: res.error });
      return;
    }

    await this.saveState(res.state);
    await this.scheduleAuctionAlarm(res.state);
    this.broadcastState(res.state);
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    const meta = (ws.deserializeAttachment() as SocketMeta | null) ?? {};
    if (!meta.playerId) return;

    // Check if player still has another live socket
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
