import { parseMessage } from './protocol';
import { DurableObject } from 'cloudflare:workers';
import { MAX_PLAYERS } from '../shared/board';
import { decideBotAction } from '../shared/bots';
import { dispatchAction, findPendingBotId } from '../shared/actions';
import { filterChatText } from '../shared/chatFilter';
import { addOrReconnectPlayer, createInitialState, handleTurnTimeout, markPlayerDisconnected,
  normalizeState, reconnectPlayer, resolveAuction, sanitizeStateForClient } from '../shared/engine';
import type { AvatarId, GameConfig, GameState, ServerMessage } from '../shared/types';
import { HubService } from './hub';

export interface Env {
  GAME_ROOMS: DurableObjectNamespace<GameRoom>;
  ASSETS: Fetcher;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
}

interface RoomMeta {
  isPublic?: boolean;
  hostName?: string;
  hostAvatar?: AvatarId;
}

interface SocketMeta {
  playerId?: string;
  spectator?: boolean;
  spectatorName?: string;
}

const BOT_STEP_DELAY_MS = 950;

export class GameRoom extends DurableObject<Env> {
  private stateData: GameState | null = null;
  private roomMeta: RoomMeta | null = null;
  private hubService: HubService | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
  }

  private getHub(): HubService {
    if (!this.hubService) {
      this.hubService = new HubService(this.ctx.storage);
    }
    return this.hubService;
  }

  private async ensureRoomMeta(): Promise<RoomMeta> {
    if (this.roomMeta) return this.roomMeta;
    const saved = await this.ctx.storage.get<RoomMeta>('room_meta');
    this.roomMeta = saved ?? { isPublic: false };
    return this.roomMeta;
  }

  private async syncRoomListingToHub(state: GameState): Promise<void> {
    try {
      const meta = await this.ensureRoomMeta();
      if (!meta.isPublic) return;
      const hubStub = this.env.GAME_ROOMS.get(this.env.GAME_ROOMS.idFromName('__HUB__'));
      const host = state.players.find((p) => p.isHost) ?? state.players[0];
      await hubStub.fetch('https://hub.internal/hub/room-upsert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: state.roomCode,
          hostName: host?.name || meta.hostName || 'Anfitrión',
          hostAvatar: host?.avatar || meta.hostAvatar || 'fox',
          mode: state.config.mode,
          map: state.config.map,
          playersCount: state.players.length,
          maxPlayers: Math.max(2, Math.min(MAX_PLAYERS, state.config.maxPlayers ?? MAX_PLAYERS)),
          phase: state.phase,
          spectatorCount: this.getSpectatorCount(),
          updatedAt: Date.now(),
        }),
      });
    } catch {
      // Never break live room flow if hub update fails
    }
  }

  private async notifyRoomFinishedToHub(state: GameState): Promise<void> {
    try {
      const hubStub = this.env.GAME_ROOMS.get(this.env.GAME_ROOMS.idFromName('__HUB__'));
      await hubStub.fetch('https://hub.internal/hub/room-finished', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomCode: state.roomCode,
          rounds: state.roundNumber,
          mode: state.config.mode,
          map: state.config.map,
          winnerId: state.winnerId,
        }),
      });
    } catch {
      // ignore
    }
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

  private getSpectatorCount(): number {
    let count = 0;
    for (const ws of this.ctx.getWebSockets()) {
      if ((ws.deserializeAttachment() as SocketMeta | null)?.spectator) count += 1;
    }
    return count;
  }

  private broadcastState(state: GameState): void {
    const spectatorCount = this.getSpectatorCount();
    for (const ws of this.ctx.getWebSockets()) {
      const meta = ws.deserializeAttachment() as SocketMeta | null;
      if (!meta?.playerId && !meta?.spectator) continue;
      const clean = sanitizeStateForClient(state, meta.playerId);
      clean.spectatorCount = spectatorCount;
      try {
        ws.send(JSON.stringify({
          type: 'STATE',
          state: clean,
        } satisfies ServerMessage));
      } catch {
        // ignore closed sockets
      }
    }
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
    if (findPendingBotId(state)) {
      candidates.push(now + BOT_STEP_DELAY_MS);
    }

    if (candidates.length > 0) {
      await this.ctx.storage.setAlarm(Math.min(...candidates));
    } else {
      await this.ctx.storage.deleteAlarm();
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
      const botId = findPendingBotId(state);
      if (botId) {
        const action = decideBotAction(state, botId);
        if (action) {
          const res = dispatchAction(state, botId, action);
          if (res && !res.error) {
            state = res.state;
            changed = true;
          } else if (res?.error) {
            const fallback =
              state.phase === 'auction' ? { type: 'PASS_AUCTION' as const } :
              state.phase === 'awaiting_buy' ? { type: 'DECLINE_PROPERTY' as const } :
              state.phase === 'turn_end' ? { type: 'END_TURN' as const } :
              state.phase === 'resolving_debt' ? { type: 'DECLARE_BANKRUPTCY' as const } :
              null;
            if (fallback && fallback.type !== action.type) {
              const fbRes = dispatchAction(state, botId, fallback);
              if (fbRes && !fbRes.error) {
                state = fbRes.state;
                changed = true;
              }
            }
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
    if (url.pathname.startsWith('/hub/')) {
      return this.getHub().handleHttpRequest(request);
    }
    const code = (url.searchParams.get('code') || 'RANCHO').toUpperCase();

    if (request.method === 'POST' && url.pathname === '/init') {
      let config: Partial<GameConfig> | undefined;
      let isPublic = false;
      let hostName: string | undefined;
      let hostAvatar: AvatarId | undefined;
      try {
        const json = await request.json() as {
          config?: Partial<GameConfig>;
          isPublic?: boolean;
          hostName?: string;
          hostAvatar?: AvatarId;
        };
        if (json && typeof json === 'object') {
          if (json.config) config = json.config;
          if (json.isPublic) isPublic = true;
          if (typeof json.hostName === 'string') hostName = json.hostName.slice(0, 24);
          if (typeof json.hostAvatar === 'string') hostAvatar = json.hostAvatar as AvatarId;
        }
      } catch {
        // Optional body
      }
      const state = await this.ensureState(code, config);
      if (isPublic) {
        this.roomMeta = { isPublic: true, hostName, hostAvatar };
        await this.ctx.storage.put('room_meta', this.roomMeta);
        await this.syncRoomListingToHub(state);
      }
      return Response.json({
        ok: true,
        code: state.roomCode,
        phase: state.phase,
        players: state.players.length,
        isPublic,
      });
    }

    if (request.method === 'GET' && url.pathname === '/info') {
      const state = await this.ctx.storage.get<GameState>('state');
      if (!state) {
        return Response.json({ exists: false }, { status: 404 });
      }
      const meta = await this.ensureRoomMeta();
      return Response.json({
        exists: true,
        code: state.roomCode,
        phase: state.phase,
        players: state.players.length,
        maxPlayers: Math.max(2, Math.min(MAX_PLAYERS, state.config.maxPlayers ?? MAX_PLAYERS)),
        isPublic: Boolean(meta.isPublic),
        map: state.config.map,
        mode: state.config.mode,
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
    const parsed = parseMessage(message);
    if (!parsed) {
      this.send(ws, { type: 'ERROR', message: 'Mensaje inválido.' });
      return;
    }

    if (parsed.type === 'PING') {
      this.send(ws, { type: 'PONG' });
      return;
    }

    const state = await this.ensureState();
    const meta = (ws.deserializeAttachment() as SocketMeta | null) ?? {};

    if ((meta.playerId || meta.spectator) && (parsed.type === 'JOIN' || parsed.type === 'RECONNECT' || parsed.type === 'SPECTATE')) {
      this.send(ws, { type: 'ERROR', message: 'Ya estás conectado a la sala.' });
      return;
    }

    if (parsed.type === 'SPECTATE') {
      const spectatorName = (parsed.name || 'Espectador').replace(/\s+/g, ' ').trim().slice(0, 32) || 'Espectador';
      ws.serializeAttachment({ spectator: true, spectatorName } satisfies SocketMeta);
      const spectatorCount = this.getSpectatorCount();
      this.send(ws, {
        type: 'SPECTATOR',
        roomCode: state.roomCode,
        spectatorCount,
      });
      await this.syncRoomListingToHub(state);
      this.broadcastState(state);
      return;
    }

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
      await this.syncRoomListingToHub(res.state);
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

    if (meta.spectator) {
      if (parsed.type === 'CHAT' || parsed.type === 'REACTION') {
        const rawText = parsed.type === 'REACTION' ? parsed.emoji.slice(0, 8) : filterChatText(parsed.text).text;
        if (rawText) {
          const entry = {
            id: `sp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            ts: Date.now(),
            playerId: 'spectator',
            playerName: (meta.spectatorName?.trim() || 'Espectador').slice(0, 32),
            emoji: '👁️',
            text: rawText,
          };
          const chat = [...state.chat, entry].slice(-30);
          const next = { ...state, chat };
          await this.saveState(next);
          this.broadcastState(next);
        }
        return;
      }
      this.send(ws, { type: 'ERROR', message: 'Los espectadores solo pueden observar la partida.' });
      return;
    }

    const playerId = meta.playerId;
    if (!playerId) {
      this.send(ws, { type: 'ERROR', message: 'Primero únete a la sala.' });
      return;
    }

    const sanitizedParsed = parsed.type === 'CHAT'
      ? { ...parsed, text: filterChatText(parsed.text).text }
      : parsed;

    const res = dispatchAction(state, playerId, sanitizedParsed);
    if (!res) {
      this.send(ws, { type: 'ERROR', message: 'Acción desconocida.' });
      return;
    }

    if (res.error) {
      this.send(ws, { type: 'ERROR', message: res.error });
      return;
    }

    await this.saveState(res.state);
    if (parsed.type !== 'CHAT' && parsed.type !== 'REACTION') {
      await this.scheduleAlarm(res.state);
      if (res.state.phase === 'finished' && state.phase !== 'finished') {
        await this.notifyRoomFinishedToHub(res.state);
      } else if (
        res.state.phase !== state.phase ||
        res.state.players.length !== state.players.length ||
        parsed.type === 'UPDATE_CONFIG'
      ) {
        await this.syncRoomListingToHub(res.state);
      }
    }
    this.broadcastState(res.state);
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    const meta = (ws.deserializeAttachment() as SocketMeta | null) ?? {};
    if (meta.spectator) {
      const state = await this.ensureState();
      this.broadcastState(state);
      return;
    }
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
