import { GameRoom, type Env } from './GameRoom';

export { GameRoom };

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(): string {
  const bytes = new Uint8Array(5);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => CODE_CHARS[b % CODE_CHARS.length]).join('');
}

function normalizeCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/health') {
      return Response.json({ ok: true, service: 'rancho-dorado' });
    }

    if (url.pathname === '/api/rooms' && request.method === 'POST') {
      for (let attempt = 0; attempt < 5; attempt++) {
        const code = generateRoomCode();
        const stub = env.GAME_ROOMS.get(env.GAME_ROOMS.idFromName(code));
        const infoRes = await stub.fetch(`https://room.internal/info?code=${code}`);
        if (infoRes.status === 404) {
          await stub.fetch(`https://room.internal/init?code=${code}`, { method: 'POST' });
          return Response.json({ code });
        }
      }
      return Response.json({ error: 'No se pudo generar un código libre.' }, { status: 500 });
    }

    const roomMatch = url.pathname.match(/^\/api\/rooms\/([A-Za-z0-9]{4,6})$/);
    if (roomMatch && request.method === 'GET') {
      const code = normalizeCode(roomMatch[1]);
      const stub = env.GAME_ROOMS.get(env.GAME_ROOMS.idFromName(code));
      return stub.fetch(`https://room.internal/info?code=${code}`);
    }

    const wsMatch = url.pathname.match(/^\/ws\/([A-Za-z0-9]{4,6})$/);
    if (wsMatch) {
      const code = normalizeCode(wsMatch[1]);
      const stub = env.GAME_ROOMS.get(env.GAME_ROOMS.idFromName(code));
      const headers = new Headers(request.headers);
      return stub.fetch(`https://room.internal/ws?code=${code}`, {
        method: request.method,
        headers,
      });
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
