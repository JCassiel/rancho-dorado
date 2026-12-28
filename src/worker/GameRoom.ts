import { parseMessage } from './protocol';
import { DurableObject } from 'cloudflare:workers';
import { decideBotAction } from '../shared/bots';
import { dispatchAction, findPendingBotId } from '../shared/actions';
import { addOrReconnectPlayer, createInitialState, handleTurnTimeout, markPlayerDisconnected,
  normalizeState, reconnectPlayer, resolveAuction, sanitizeStateForClient } from '../shared/engine';
import type { GameConfig, GameState, ServerMessage } from '../shared/types';

export interface Env {
  GAME_ROOMS: DurableObjectNamespace<GameRoom>;
  ASSETS: Fetcher;
}

interface SocketMeta {
  playerId?: string;
  spectator?: boolean;
  spectatorName?: string;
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
        const rawText = parsed.type === 'REACTION' ? parsed.emoji.slice(0, 8) : parsed.text.trim().slice(0, 80);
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

    const res = dispatchAction(state, playerId, parsed);
    if (!res) {
      this.send(ws, { type: 'ERROR', message: 'Acción desconocida.' });
      return;
    }

    if (res.error) {
      this.send(ws, { type: 'ERROR', message: res.error });
      return;
    }

    await this.saveState(res.state);
    if (parsed.type !== 'CHAT' && parsed.type !== 'REACTION') await this.scheduleAlarm(res.state);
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
