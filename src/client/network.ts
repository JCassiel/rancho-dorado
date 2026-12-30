import type { ClientMessage, GameConfig, ServerMessage } from '../shared/types';

export interface StoredSession {
  roomCode: string;
  playerId: string;
  sessionToken: string;
  name: string;
  avatar: string;
}

const SESSION_KEY = 'rancho_dorado_session_v1';

export function loadSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredSession;
  } catch {
    return null;
  }
}

export function saveSession(session: StoredSession): void {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // ignore storage errors
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

export async function createRoom(
  config?: Partial<GameConfig>,
  meta?: { isPublic?: boolean; hostName?: string; hostAvatar?: string },
): Promise<{ code: string }> {
  const payload: Record<string, unknown> = {};
  if (config) payload.config = config;
  if (meta?.isPublic) payload.isPublic = true;
  if (meta?.hostName) payload.hostName = meta.hostName;
  if (meta?.hostAvatar) payload.hostAvatar = meta.hostAvatar;
  const res = await fetch('/api/rooms', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as { code?: string; error?: string };
  if (!res.ok || !data.code) {
    throw new Error(data.error || 'No se pudo crear la sala. Intenta de nuevo.');
  }
  return { code: data.code };
}

export class GameSocket {
  private ws: WebSocket | null = null;
  private roomCode: string;
  private closedByUser = false;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private watchdog: number | null = null;
  private failures = 0;
  private idlePings = 0;
  private activeGame = false;
  private onMessage: (msg: ServerMessage) => void;
  private onStatus: (connected: boolean) => void;
  private onOpenCallback: () => void;

  constructor(
    roomCode: string,
    handlers: {
      onMessage: (msg: ServerMessage) => void;
      onStatus: (connected: boolean) => void;
      onOpen: () => void;
    },
  ) {
    this.roomCode = roomCode.toUpperCase();
    this.onMessage = handlers.onMessage;
    this.onStatus = handlers.onStatus;
    this.onOpenCallback = handlers.onOpen;
    document.addEventListener('visibilitychange', this.syncConnection);
    window.addEventListener('online', this.syncConnection);
    window.addEventListener('offline', this.syncConnection);
    this.syncConnection();
  }

  private available(): boolean {
    return !this.closedByUser && !document.hidden && navigator.onLine;
  }

  private syncConnection = (): void => {
    this.stopPing();
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (!this.available()) return;
    if (!this.ws) this.connect();
    else if (this.ws.readyState === WebSocket.OPEN) {
      this.startPing();
      this.probe();
    } else this.watch(this.ws);
  };

  private connect(): void {
    if (this.closedByUser) return;
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${location.host}/ws/${this.roomCode}`;
    const ws = new WebSocket(url);
    this.ws = ws;
    this.watch(ws);

    ws.addEventListener('open', () => {
      if (this.closedByUser || ws !== this.ws) return;
      this.onStatus(true);
      this.startPing();
      this.watch(ws);
      this.onOpenCallback();
    });

    ws.addEventListener('message', (ev) => {
      try {
        const msg = JSON.parse(String(ev.data)) as ServerMessage;
        if (this.closedByUser || ws !== this.ws) return;
        if (msg.type === 'PONG' || msg.type === 'STATE' || msg.type === 'ERROR') this.clearWatch();
        if (msg.type === 'STATE') {
          this.failures = 0;
          this.activeGame = msg.state.phase !== 'lobby' && msg.state.phase !== 'finished';
          this.startPing();
        }
        this.onMessage(msg);
      } catch {
        // ignore invalid json
      }
    });

    ws.addEventListener('close', () => this.disconnected(ws));
    ws.addEventListener('error', () => this.disconnected(ws));
  }

  private disconnected(ws: WebSocket): void {
    if (ws !== this.ws) return;
    this.stopPing();
    this.ws = null;
    ws.close();
    if (this.closedByUser) return;
    this.onStatus(false);
    if (!this.available()) return;
    const delay = Math.min(30000, 1800 * 2 ** this.failures++);
    this.reconnectTimer = window.setTimeout(this.syncConnection, delay * (1 + Math.random() * 0.25));
  }

  private clearWatch(): void {
    if (this.watchdog !== null) clearTimeout(this.watchdog);
    this.watchdog = null;
  }

  private watch(ws: WebSocket): void {
    this.clearWatch();
    if (this.available()) this.watchdog = window.setTimeout(() => this.disconnected(ws), 12000);
  }

  private probe(): void {
    if (!this.ws) return;
    this.watch(this.ws);
    this.send({ type: 'PING' });
  }

  private startPing(): void {
    this.stopPing();
    this.idlePings = 0;
    this.schedulePing();
  }

  private schedulePing(): void {
    // STATE already proves liveness. PONG alone does not indicate game activity.
    if (!this.available() || (!this.activeGame && this.idlePings >= 2)) return;
    const delay = this.activeGame ? 20000 : 45000 * 2 ** this.idlePings * (1 + Math.random() * 0.2);
    this.pingTimer = window.setTimeout(() => {
      this.pingTimer = null;
      if (!this.available()) return;
      this.probe();
      this.idlePings++;
      this.schedulePing();
    }, delay);
  }

  private stopPing(): void {
    this.clearWatch();
    if (this.pingTimer !== null) {
      clearTimeout(this.pingTimer);
      this.pingTimer = null;
    }
  }

  send(msg: ClientMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  close(): void {
    this.closedByUser = true;
    document.removeEventListener('visibilitychange', this.syncConnection);
    window.removeEventListener('online', this.syncConnection);
    window.removeEventListener('offline', this.syncConnection);
    this.syncConnection();
    this.ws?.close();
    this.ws = null;
  }
}
