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

export async function createRoom(config?: Partial<GameConfig>): Promise<{ code: string }> {
  const res = await fetch('/api/rooms', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(config ? { config } : {}),
  });
  const data = (await res.json()) as { code?: string; error?: string };
  if (!res.ok || !data.code) {
    throw new Error(data.error || 'No se pudo crear la sala.');
  }
  return { code: data.code };
}

export class GameSocket {
  private ws: WebSocket | null = null;
  private roomCode: string;
  private closedByUser = false;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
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
    this.connect();
  }

  private connect(): void {
    if (this.closedByUser) return;
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${location.host}/ws/${this.roomCode}`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.addEventListener('open', () => {
      this.onStatus(true);
      this.startPing();
      this.onOpenCallback();
    });

    ws.addEventListener('message', (ev) => {
      try {
        const msg = JSON.parse(String(ev.data)) as ServerMessage;
        this.onMessage(msg);
      } catch {
        // ignore invalid json
      }
    });

    ws.addEventListener('close', () => {
      this.stopPing();
      if (!this.closedByUser) {
        this.onStatus(false);
        this.reconnectTimer = window.setTimeout(() => this.connect(), 1800);
      }
    });

    ws.addEventListener('error', () => {
      ws.close();
    });
  }

  private startPing(): void {
    this.stopPing();
    this.pingTimer = window.setInterval(() => {
      this.send({ type: 'PING' });
    }, 20000);
  }

  private stopPing(): void {
    if (this.pingTimer !== null) {
      clearInterval(this.pingTimer);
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
    this.stopPing();
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.ws?.close();
    this.ws = null;
  }
}
