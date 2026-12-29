import type {
  AccountProvidersResponse,
  AccountSummary,
  LeaderboardMetric,
  LeaderboardResponse,
  LeaderboardScope,
  LeagueId,
  MatchReportPayload,
  PlazaSnapshot,
} from '../shared/hubTypes';
import type { AvatarId, GameMode, MapId } from '../shared/types';
import type { PlayerProfile } from './progression';

const ACCOUNT_STORAGE_KEY = 'rancho_dorado_account_v1';
const PLAZA_SESSION_KEY = 'rancho_dorado_plaza_sid_v1';

export interface StoredAccountSession {
  sessionToken: string;
  account: AccountSummary;
}

export function loadAccountSession(): StoredAccountSession | null {
  try {
    const raw = localStorage.getItem(ACCOUNT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredAccountSession;
    if (!parsed?.sessionToken || !parsed?.account?.accountId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveAccountSession(session: StoredAccountSession): void {
  try {
    localStorage.setItem(ACCOUNT_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // ignore quota errors
  }
}

export function clearAccountSession(): void {
  try {
    localStorage.removeItem(ACCOUNT_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function getPlazaSessionId(): string {
  try {
    let id = localStorage.getItem(PLAZA_SESSION_KEY);
    if (!id) {
      id = `pl_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
      localStorage.setItem(PLAZA_SESSION_KEY, id);
    }
    return id;
  } catch {
    return `pl_temp_${Date.now().toString(36)}`;
  }
}

function authHeaders(extra?: Record<string, string>): Record<string, string> {
  const sess = loadAccountSession();
  const headers: Record<string, string> = { ...(extra ?? {}) };
  if (sess?.sessionToken) headers.Authorization = `Bearer ${sess.sessionToken}`;
  return headers;
}

export async function fetchAccountProviders(): Promise<AccountProvidersResponse> {
  try {
    const res = await fetch('/api/account/providers');
    if (!res.ok) throw new Error('providers');
    return (await res.json()) as AccountProvidersResponse;
  } catch {
    return {
      googleOAuthEnabled: false,
      googleOAuthReason: 'Google OAuth no disponible ahora; usa Cuenta Bravío con código o invitado.',
      recoveryCodeEnabled: true,
      guestEnabled: true,
    };
  }
}

export async function registerAccount(input: {
  publicName: string;
  avatar: AvatarId;
  optInLeaderboard: boolean;
  profile: PlayerProfile;
}): Promise<{ account: AccountSummary; recoveryCode: string; sessionToken: string; profile: PlayerProfile }> {
  const res = await fetch('/api/account/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = (await res.json()) as {
    account?: AccountSummary;
    recoveryCode?: string;
    sessionToken?: string;
    profile?: PlayerProfile;
    error?: string;
  };
  if (!res.ok || !data.account || !data.sessionToken || !data.recoveryCode || !data.profile) {
    throw new Error(data.error || 'No se pudo crear la cuenta.');
  }
  saveAccountSession({ sessionToken: data.sessionToken, account: data.account });
  return {
    account: data.account,
    recoveryCode: data.recoveryCode,
    sessionToken: data.sessionToken,
    profile: data.profile,
  };
}

export async function loginWithCode(
  recoveryCode: string,
  localProfile: PlayerProfile,
): Promise<{ account: AccountSummary; sessionToken: string; profile: PlayerProfile }> {
  const res = await fetch('/api/account/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ recoveryCode, localProfile }),
  });
  const data = (await res.json()) as {
    account?: AccountSummary;
    sessionToken?: string;
    profile?: PlayerProfile;
    error?: string;
  };
  if (!res.ok || !data.account || !data.sessionToken || !data.profile) {
    throw new Error(data.error || 'Código inválido o no encontrado.');
  }
  saveAccountSession({ sessionToken: data.sessionToken, account: data.account });
  return { account: data.account, sessionToken: data.sessionToken, profile: data.profile };
}

export async function fetchCurrentAccount(): Promise<{ account: AccountSummary; profile: PlayerProfile } | null> {
  if (!loadAccountSession()) return null;
  try {
    const res = await fetch('/api/account/me', { headers: authHeaders() });
    if (res.status === 401) {
      clearAccountSession();
      return null;
    }
    if (!res.ok) return null;
    const data = (await res.json()) as { account: AccountSummary; profile: PlayerProfile };
    const sess = loadAccountSession();
    if (sess) saveAccountSession({ sessionToken: sess.sessionToken, account: data.account });
    return data;
  } catch {
    return null;
  }
}

export async function syncProfileToCloud(
  profile: PlayerProfile,
): Promise<{ account: AccountSummary; profile: PlayerProfile } | null> {
  const sess = loadAccountSession();
  if (!sess) return null;
  try {
    const res = await fetch('/api/account/sync', {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ profile }),
    });
    if (res.status === 401) {
      clearAccountSession();
      return null;
    }
    if (!res.ok) return null;
    const data = (await res.json()) as { account: AccountSummary; profile: PlayerProfile };
    saveAccountSession({ sessionToken: sess.sessionToken, account: data.account });
    return data;
  } catch {
    return null;
  }
}

export async function updateAccountSettings(patch: {
  publicName?: string;
  optInLeaderboard?: boolean;
  avatar?: AvatarId;
}): Promise<{ account: AccountSummary; profile: PlayerProfile }> {
  const sess = loadAccountSession();
  if (!sess) throw new Error('Inicia sesión primero.');
  const res = await fetch('/api/account/settings', {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(patch),
  });
  const data = (await res.json()) as { account?: AccountSummary; profile?: PlayerProfile; error?: string };
  if (!res.ok || !data.account || !data.profile) {
    throw new Error(data.error || 'No se pudo actualizar tu cuenta.');
  }
  saveAccountSession({ sessionToken: sess.sessionToken, account: data.account });
  return { account: data.account, profile: data.profile };
}

export async function logoutAccount(): Promise<void> {
  const sess = loadAccountSession();
  if (sess) {
    try {
      await fetch('/api/account/logout', { method: 'POST', headers: authHeaders() });
    } catch {
      // ignore offline
    }
  }
  clearAccountSession();
}

export async function deleteAccountConfirmed(): Promise<void> {
  const sess = loadAccountSession();
  if (!sess) return;
  const res = await fetch('/api/account', {
    method: 'DELETE',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ confirm: true }),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || 'No se pudo borrar la cuenta.');
  }
  clearAccountSession();
}

export async function fetchLeaderboard(opts: {
  scope: LeaderboardScope;
  metric: LeaderboardMetric;
  league: LeagueId | 'all';
}): Promise<LeaderboardResponse> {
  const params = new URLSearchParams({
    scope: opts.scope,
    metric: opts.metric,
    league: opts.league,
  });
  const res = await fetch(`/api/leaderboard?${params.toString()}`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('No se pudo cargar la tabla.');
  return (await res.json()) as LeaderboardResponse;
}

export async function claimWeeklyReward(): Promise<{
  label: string;
  seeds: number;
  xp: number;
  profile: PlayerProfile;
}> {
  const res = await fetch('/api/leaderboard/claim-weekly', {
    method: 'POST',
    headers: authHeaders(),
  });
  const data = (await res.json()) as {
    reward?: { label: string; seeds: number; xp: number };
    profile?: PlayerProfile;
    error?: string;
  };
  if (!res.ok || !data.reward || !data.profile) {
    throw new Error(data.error || 'Sin premio pendiente.');
  }
  return { ...data.reward, profile: data.profile };
}

export async function reportMatchComplete(payload: MatchReportPayload): Promise<void> {
  if (!loadAccountSession()) return;
  try {
    await fetch('/api/matches/complete', {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
  } catch {
    // ignore offline errors
  }
}

export async function fetchPlaza(): Promise<PlazaSnapshot> {
  const res = await fetch('/api/plaza');
  if (!res.ok) throw new Error('No se pudo cargar la plaza.');
  return (await res.json()) as PlazaSnapshot;
}

export async function sendPlazaHeartbeat(input: {
  name: string;
  avatar: AvatarId;
  frame: string;
  friendCode?: string;
  roomCode?: string;
}): Promise<void> {
  try {
    await fetch('/api/plaza/heartbeat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: getPlazaSessionId(),
        ...input,
      }),
    });
  } catch {
    // ignore
  }
}

export async function sendPlazaChat(input: {
  senderName: string;
  avatar: AvatarId;
  text: string;
  emoteId?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const res = await fetch('/api/plaza/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      senderId: getPlazaSessionId(),
      ...input,
    }),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  if (!res.ok || !data.ok) {
    return { ok: false, error: data.error || 'No se pudo enviar el mensaje.' };
  }
  return { ok: true };
}

export async function requestQuickMatch(input: {
  mode: GameMode;
  map: MapId;
  hostName: string;
  hostAvatar: AvatarId;
}): Promise<{ action: 'join' | 'create'; code: string }> {
  const res = await fetch('/api/plaza/quick-match', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = (await res.json()) as { action?: 'join' | 'create'; code?: string; error?: string };
  if (!res.ok || !data.code || !data.action) {
    throw new Error(data.error || 'No se pudo iniciar partida rápida.');
  }
  return { action: data.action, code: data.code };
}

export async function findFriendByCode(code: string): Promise<{
  found: boolean;
  friendCode: string;
  publicName?: string;
  avatar?: AvatarId;
  roomCode?: string;
  online?: boolean;
}> {
  const res = await fetch(`/api/friends/${encodeURIComponent(code.trim())}`);
  return (await res.json()) as {
    found: boolean;
    friendCode: string;
    publicName?: string;
    avatar?: AvatarId;
    roomCode?: string;
    online?: boolean;
  };
}
