import { validConfig } from './protocol';
import { APP_VERSION } from '../shared/version';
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

    if (url.hostname === 'juego.cassielrom.com') {
      const target = new URL(url.pathname + url.search, 'https://rancho.cassielrom.com');
      return Response.redirect(target.toString(), 301);
    }

    if (url.pathname === '/api/health') {
      return Response.json({ ok: true, service: 'rancho-dorado', version: APP_VERSION });
    }

    if (url.pathname === '/api/rooms' && request.method === 'POST') {
      let bodyText = '';
      try {
        const json = await request.json() as { config?: unknown };
        if (json && typeof json === 'object' && json.config) {
          if (!validConfig(json.config)) return Response.json({ error: 'Configuración inválida.' }, { status: 400 });
          bodyText = JSON.stringify({ config: json.config });
        }
      } catch {
        // Optional JSON body
      }

      for (let attempt = 0; attempt < 5; attempt++) {
        const code = generateRoomCode();
        const stub = env.GAME_ROOMS.get(env.GAME_ROOMS.idFromName(code));
        const infoRes = await stub.fetch(`https://room.internal/info?code=${code}`);
        if (infoRes.status === 404) {
          await stub.fetch(`https://room.internal/init?code=${code}`, {
            method: 'POST',
            headers: bodyText ? { 'Content-Type': 'application/json' } : undefined,
            body: bodyText || undefined,
          });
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

    const assetRes = await env.ASSETS.fetch(request);
    const contentType = assetRes.headers.get('content-type') || '';
    if (contentType.includes('text/html')) {
      const cloned = new Response(assetRes.body, assetRes);
      cloned.headers.set('Cache-Control', 'no-cache, no-store, must-revalidate');
      return cloned;
    }
    return assetRes;
  },
} satisfies ExportedHandler<Env>;
