import { validConfig } from './protocol';
import { APP_VERSION } from '../shared/version';
import type { AvatarId, GameMode, MapId } from '../shared/types';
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

function getHubStub(env: Env): DurableObjectStub<GameRoom> {
  return env.GAME_ROOMS.get(env.GAME_ROOMS.idFromName('__HUB__'));
}

async function forwardToHub(request: Request, env: Env, hubPath: string): Promise<Response> {
  const incoming = new URL(request.url);
  const targetUrl = `https://hub.internal${hubPath}${incoming.search}`;
  const headers = new Headers(request.headers);
  headers.delete('host');
  return getHubStub(env).fetch(targetUrl, {
    method: request.method,
    headers,
    body: request.method === 'GET' || request.method === 'HEAD' ? undefined : request.body,
  });
}

async function createRoomInternal(
  env: Env,
  opts: { config?: unknown; isPublic?: boolean; hostName?: string; hostAvatar?: AvatarId },
): Promise<{ code?: string; error?: string; status: number }> {
  let bodyText = '';
  const payload: Record<string, unknown> = {};
  if (opts.config !== undefined) {
    if (!validConfig(opts.config)) return { error: 'Configuración inválida.', status: 400 };
    payload.config = opts.config;
  }
  if (opts.isPublic) payload.isPublic = true;
  if (typeof opts.hostName === 'string' && opts.hostName.trim()) payload.hostName = opts.hostName.trim().slice(0, 24);
  if (typeof opts.hostAvatar === 'string' && opts.hostAvatar) payload.hostAvatar = opts.hostAvatar;
  if (Object.keys(payload).length > 0) bodyText = JSON.stringify(payload);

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
      return { code, status: 200 };
    }
  }
  return { error: 'No se pudo generar un código libre.', status: 500 };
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

    // ---- Account & Cloud Progress ----
    if (url.pathname === '/api/account/providers' && request.method === 'GET') {
      const googleOAuthEnabled = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
      return Response.json({
        googleOAuthEnabled,
        googleOAuthReason: googleOAuthEnabled
          ? 'Inicio con Google disponible.'
          : 'Google OAuth aún no está configurado en el servidor; usa Cuenta Bravío con código de recuperación o juega como invitado.',
        recoveryCodeEnabled: true,
        guestEnabled: true,
      });
    }
    if (url.pathname === '/api/account/register' && request.method === 'POST') {
      return forwardToHub(request, env, '/hub/register');
    }
    if (url.pathname === '/api/account/login' && request.method === 'POST') {
      return forwardToHub(request, env, '/hub/login');
    }
    if (url.pathname === '/api/account/me' && request.method === 'GET') {
      return forwardToHub(request, env, '/hub/me');
    }
    if (url.pathname === '/api/account/sync' && request.method === 'POST') {
      return forwardToHub(request, env, '/hub/sync');
    }
    if (url.pathname === '/api/account/settings' && request.method === 'PATCH') {
      return forwardToHub(request, env, '/hub/settings');
    }
    if (url.pathname === '/api/account/logout' && request.method === 'POST') {
      return forwardToHub(request, env, '/hub/logout');
    }
    if (url.pathname === '/api/account' && request.method === 'DELETE') {
      return forwardToHub(request, env, '/hub/delete');
    }

    // ---- Leaderboard & Match Reports ----
    if (url.pathname === '/api/leaderboard' && request.method === 'GET') {
      return forwardToHub(request, env, '/hub/leaderboard');
    }
    if (url.pathname === '/api/leaderboard/claim-weekly' && request.method === 'POST') {
      return forwardToHub(request, env, '/hub/leaderboard/claim-weekly');
    }
    if (url.pathname === '/api/matches/complete' && request.method === 'POST') {
      return forwardToHub(request, env, '/hub/match-complete');
    }

    // ---- Plaza MMO, Quick Match & Friends ----
    if (url.pathname === '/api/plaza' && request.method === 'GET') {
      return forwardToHub(request, env, '/hub/plaza');
    }
    if (url.pathname === '/api/plaza/heartbeat' && request.method === 'POST') {
      return forwardToHub(request, env, '/hub/plaza/heartbeat');
    }
    if (url.pathname === '/api/plaza/chat' && request.method === 'POST') {
      return forwardToHub(request, env, '/hub/plaza/chat');
    }
    if (url.pathname === '/api/plaza/quick-match' && request.method === 'POST') {
      let body: { mode?: GameMode; map?: MapId; hostName?: string; hostAvatar?: AvatarId } = {};
      try {
        body = await request.json() as typeof body;
      } catch {
        // optional
      }
      const qRes = await getHubStub(env).fetch('https://hub.internal/hub/quick-match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: body.mode, map: body.map }),
      });
      const qData = await qRes.json() as { found?: { code: string } | null };
      if (qData.found?.code) {
        return Response.json({ action: 'join', code: qData.found.code });
      }
      const created = await createRoomInternal(env, {
        config: { mode: body.mode ?? 'classic', map: body.map ?? 'valle' },
        isPublic: true,
        hostName: body.hostName,
        hostAvatar: body.hostAvatar,
      });
      if (!created.code) {
        return Response.json({ error: created.error ?? 'No se pudo crear sala.' }, { status: created.status });
      }
      return Response.json({ action: 'create', code: created.code });
    }
    const friendMatch = url.pathname.match(/^\/api\/friends\/([A-Za-z0-9-]{4,10})$/);
    if (friendMatch && request.method === 'GET') {
      return forwardToHub(request, env, `/hub/friends/${encodeURIComponent(friendMatch[1])}`);
    }

    if (url.pathname === '/api/rooms' && request.method === 'POST') {
      let opts: { config?: unknown; isPublic?: boolean; hostName?: string; hostAvatar?: AvatarId } = {};
      try {
        const json = await request.json() as typeof opts;
        if (json && typeof json === 'object') opts = json;
      } catch {
        // Optional JSON body
      }
      const created = await createRoomInternal(env, opts);
      if (!created.code) {
        return Response.json({ error: created.error ?? 'Error al crear sala.' }, { status: created.status });
      }
      return Response.json({ code: created.code });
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
