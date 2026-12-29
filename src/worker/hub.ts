import { getWeekKey } from '../shared/achievements';
import { filterChatText, sanitizePublicName } from '../shared/chatFilter';
import {
  getLeagueForLevel,
  type AccountSummary,
  type LeaderboardEntry,
  type LeaderboardMetric,
  type LeaderboardResponse,
  type LeaderboardScope,
  type LeagueId,
  type MatchReportPayload,
  type PlazaChatMessage,
  type PlazaPresence,
  type PlazaSnapshot,
  type PublicRoomListing,
  type WeeklyRewardInfo,
} from '../shared/hubTypes';
import type { AvatarId, GameMode, MapId } from '../shared/types';
import {
  getAlbumStats,
  getLevelFromXp,
  mergeCloudProfiles,
  type PlayerProfile,
} from '../client/progression';

export interface HubStorage {
  get<T = unknown>(key: string): Promise<T | undefined>;
  put<T = unknown>(key: string, value: T): Promise<void>;
  delete(key: string): Promise<boolean>;
  list<T = unknown>(options?: { prefix?: string }): Promise<Map<string, T>>;
}

interface StoredAccount {
  accountId: string;
  publicName: string;
  friendCode: string;
  avatar: AvatarId;
  frame: string;
  optInLeaderboard: boolean;
  recoveryHash: string;
  salt: string;
  createdAt: number;
  lastSyncAt: number;
  profile: PlayerProfile;
  lastMatchAt: number;
  matchesLastHour: number[];
  claimedWeeklyRewards: string[];
  lastRoomCode?: string;
}

interface LeaderboardRecord {
  accountId: string;
  publicName: string;
  avatar: AvatarId;
  frame: string;
  level: number;
  league: LeagueId;
  xp: number;
  wins: number;
  albumCount: number;
  optIn: boolean;
  updatedAt: number;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PRESENCE_TTL_MS = 90_000;
const ROOM_TTL_MS = 10 * 60_000;
const MAX_CHAT_HISTORY = 40;
const MATCH_MIN_INTERVAL_MS = 15_000;
const MATCH_MAX_PER_HOUR = 15;
const MATCH_MAX_XP_DELTA = 350;

function randomChars(len: number): string {
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

function generateRecoveryCode(): string {
  return `MB-${randomChars(4)}-${randomChars(4)}-${randomChars(4)}`;
}

function normalizeRecoveryCode(raw: string): string {
  const clean = String(raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (clean.length < 12) return clean;
  const body = clean.startsWith('MB') && clean.length >= 14 ? clean.slice(2, 14) : clean.slice(0, 12);
  return `MB-${body.slice(0, 4)}-${body.slice(4, 8)}-${body.slice(8, 12)}`;
}

function normalizeFriendCode(raw: string): string {
  const clean = String(raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const body = clean.startsWith('MB') && clean.length >= 6 ? clean.slice(2, 6) : clean.slice(0, 4);
  return body.length === 4 ? `MB-${body}` : '';
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
}

function getPreviousWeekKey(nowMs = Date.now()): string {
  return getWeekKey(new Date(nowMs - 7 * 86_400_000));
}

function toSummary(acc: StoredAccount): AccountSummary {
  return {
    accountId: acc.accountId,
    publicName: acc.publicName,
    friendCode: acc.friendCode,
    avatar: acc.avatar,
    frame: acc.frame,
    optInLeaderboard: acc.optInLeaderboard,
    createdAt: acc.createdAt,
    lastSyncAt: acc.lastSyncAt,
  };
}

function getMetricValue(rec: LeaderboardRecord, metric: LeaderboardMetric): number {
  if (metric === 'wins') return rec.wins;
  if (metric === 'album') return rec.albumCount;
  return rec.xp;
}

function extractFrameId(profile: PlayerProfile): string {
  const frames = ['classic', 'gold', 'talavera', 'marigold', 'royal', 'emerald', 'legend', 'sol_dorado'];
  return frames[Math.max(0, Math.min(frames.length - 1, profile.frame ?? 0))] ?? 'classic';
}

export class HubService {
  private lastChatBySender = new Map<string, number>();

  constructor(private storage: HubStorage) {}

  private async upsertLeaderboardSnapshot(acc: StoredAccount, now = Date.now()): Promise<void> {
    const level = getLevelFromXp(acc.profile.xp).level;
    const league = getLeagueForLevel(level).id;
    const albumCount = getAlbumStats(acc.profile).totalCount;
    const rec: LeaderboardRecord = {
      accountId: acc.accountId,
      publicName: acc.publicName,
      avatar: acc.avatar,
      frame: acc.frame,
      level,
      league,
      xp: acc.profile.xp,
      wins: acc.profile.wins,
      albumCount,
      optIn: Boolean(acc.optInLeaderboard && acc.publicName.trim()),
      updatedAt: now,
    };
    await this.storage.put(`lb:${acc.accountId}`, rec);
  }

  private async addWeeklyDelta(
    acc: StoredAccount,
    xpDelta: number,
    winDelta: number,
    now = Date.now(),
  ): Promise<void> {
    const weekKey = getWeekKey(new Date(now));
    const key = `wk:${weekKey}:${acc.accountId}`;
    const existing = await this.storage.get<LeaderboardRecord>(key);
    const level = getLevelFromXp(acc.profile.xp).level;
    const league = getLeagueForLevel(level).id;
    const albumCount = getAlbumStats(acc.profile).totalCount;
    const next: LeaderboardRecord = {
      accountId: acc.accountId,
      publicName: acc.publicName,
      avatar: acc.avatar,
      frame: acc.frame,
      level,
      league,
      xp: (existing?.xp ?? 0) + Math.max(0, xpDelta),
      wins: (existing?.wins ?? 0) + Math.max(0, winDelta),
      albumCount: Math.max(existing?.albumCount ?? 0, albumCount),
      optIn: Boolean(acc.optInLeaderboard && acc.publicName.trim()),
      updatedAt: now,
    };
    await this.storage.put(key, next);
  }

  private async resolveAccountByToken(token: string | undefined | null): Promise<StoredAccount | null> {
    if (!token || token.length < 16) return null;
    const tokHash = await sha256Hex(token);
    const accountId = await this.storage.get<string>(`sess:${tokHash}`);
    if (!accountId) return null;
    return (await this.storage.get<StoredAccount>(`acct:${accountId}`)) ?? null;
  }

  async registerAccount(input: {
    publicName?: string;
    avatar?: AvatarId;
    optInLeaderboard?: boolean;
    profile: PlayerProfile;
  }): Promise<{ account: AccountSummary; recoveryCode: string; sessionToken: string; profile: PlayerProfile }> {
    const now = Date.now();
    const accountId = `acc_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const cleanName = sanitizePublicName(input.publicName || input.profile.publicName || input.profile.playerName || '');
    const optIn = Boolean(input.optInLeaderboard && cleanName.length > 0);
    const avatar: AvatarId = (input.avatar || input.profile.preferredAvatar || 'fox') as AvatarId;

    let friendCode = `MB-${randomChars(4)}`;
    for (let i = 0; i < 6; i++) {
      if (!(await this.storage.get<string>(`fc:${friendCode}`))) break;
      friendCode = `MB-${randomChars(4)}`;
    }

    const recoveryCode = generateRecoveryCode();
    const salt = randomChars(12);
    const recoveryHash = await sha256Hex(`${salt}:${recoveryCode}`);
    const lookupHash = await sha256Hex(`lookup:${recoveryCode}`);
    const sessionToken = `tok_${randomChars(24)}`;
    const sessHash = await sha256Hex(sessionToken);

    const safeProfile: PlayerProfile = {
      ...input.profile,
      publicName: cleanName,
      optInLeaderboard: optIn,
      updatedAt: now,
    };

    const acc: StoredAccount = {
      accountId,
      publicName: cleanName,
      friendCode,
      avatar,
      frame: extractFrameId(safeProfile),
      optInLeaderboard: optIn,
      recoveryHash,
      salt,
      createdAt: now,
      lastSyncAt: now,
      profile: safeProfile,
      lastMatchAt: 0,
      matchesLastHour: [],
      claimedWeeklyRewards: [],
    };

    await this.storage.put(`acct:${accountId}`, acc);
    await this.storage.put(`rec:${lookupHash}`, accountId);
    await this.storage.put(`fc:${friendCode}`, accountId);
    await this.storage.put(`sess:${sessHash}`, accountId);
    await this.upsertLeaderboardSnapshot(acc, now);

    return {
      account: toSummary(acc),
      recoveryCode,
      sessionToken,
      profile: safeProfile,
    };
  }

  async loginWithRecoveryCode(input: {
    recoveryCode: string;
    localProfile?: PlayerProfile;
  }): Promise<{ account: AccountSummary; sessionToken: string; profile: PlayerProfile } | null> {
    const normalized = normalizeRecoveryCode(input.recoveryCode);
    if (!normalized.startsWith('MB-') || normalized.length !== 17) return null;
    const lookupHash = await sha256Hex(`lookup:${normalized}`);
    const accountId = await this.storage.get<string>(`rec:${lookupHash}`);
    if (!accountId) return null;
    const acc = await this.storage.get<StoredAccount>(`acct:${accountId}`);
    if (!acc) return null;

    const verifyHash = await sha256Hex(`${acc.salt}:${normalized}`);
    if (verifyHash !== acc.recoveryHash) return null;

    const now = Date.now();
    const merged = input.localProfile ? mergeCloudProfiles(input.localProfile, acc.profile) : acc.profile;
    acc.profile = {
      ...merged,
      publicName: acc.publicName || merged.publicName || '',
      optInLeaderboard: acc.optInLeaderboard,
      updatedAt: now,
    };
    acc.frame = extractFrameId(acc.profile);
    acc.lastSyncAt = now;

    const sessionToken = `tok_${randomChars(24)}`;
    const sessHash = await sha256Hex(sessionToken);

    await this.storage.put(`acct:${accountId}`, acc);
    await this.storage.put(`sess:${sessHash}`, accountId);
    await this.upsertLeaderboardSnapshot(acc, now);

    return {
      account: toSummary(acc),
      sessionToken,
      profile: acc.profile,
    };
  }

  async getSession(token: string | undefined | null): Promise<{ account: AccountSummary; profile: PlayerProfile } | null> {
    const acc = await this.resolveAccountByToken(token);
    if (!acc) return null;
    return { account: toSummary(acc), profile: acc.profile };
  }

  async syncProfile(
    token: string | undefined | null,
    localProfile: PlayerProfile,
  ): Promise<{ account: AccountSummary; profile: PlayerProfile } | null> {
    const acc = await this.resolveAccountByToken(token);
    if (!acc) return null;
    const now = Date.now();
    const prevXp = acc.profile.xp;
    const prevWins = acc.profile.wins;
    const merged = mergeCloudProfiles(localProfile, acc.profile);
    if (merged.xp - prevXp > 600) merged.xp = prevXp + 600;
    if (merged.wins - prevWins > 3) merged.wins = prevWins + 3;
    if (merged.publicName && !acc.publicName) {
      acc.publicName = sanitizePublicName(merged.publicName);
    }
    acc.avatar = (merged.preferredAvatar || acc.avatar) as AvatarId;
    acc.frame = extractFrameId(merged);
    acc.lastSyncAt = now;
    acc.profile = {
      ...merged,
      publicName: acc.publicName,
      optInLeaderboard: acc.optInLeaderboard,
      updatedAt: now,
    };
    await this.storage.put(`acct:${acc.accountId}`, acc);
    await this.upsertLeaderboardSnapshot(acc, now);
    return { account: toSummary(acc), profile: acc.profile };
  }

  async updateSettings(
    token: string | undefined | null,
    patch: { publicName?: string; optInLeaderboard?: boolean; avatar?: AvatarId },
  ): Promise<{ account: AccountSummary; profile: PlayerProfile } | null> {
    const acc = await this.resolveAccountByToken(token);
    if (!acc) return null;
    const now = Date.now();
    if (patch.publicName !== undefined) {
      acc.publicName = sanitizePublicName(patch.publicName);
    }
    if (patch.optInLeaderboard !== undefined) {
      acc.optInLeaderboard = Boolean(patch.optInLeaderboard && acc.publicName.trim().length > 0);
    }
    if (patch.avatar) {
      acc.avatar = patch.avatar;
      acc.profile = { ...acc.profile, preferredAvatar: patch.avatar };
    }
    acc.profile = {
      ...acc.profile,
      publicName: acc.publicName,
      optInLeaderboard: acc.optInLeaderboard,
      updatedAt: now,
    };
    acc.lastSyncAt = now;
    await this.storage.put(`acct:${acc.accountId}`, acc);
    await this.upsertLeaderboardSnapshot(acc, now);
    // Keep weekly entry optIn & name in sync
    const weekKey = getWeekKey(new Date(now));
    const wkKey = `wk:${weekKey}:${acc.accountId}`;
    const wk = await this.storage.get<LeaderboardRecord>(wkKey);
    if (wk) {
      await this.storage.put(wkKey, {
        ...wk,
        publicName: acc.publicName,
        avatar: acc.avatar,
        frame: acc.frame,
        optIn: Boolean(acc.optInLeaderboard && acc.publicName.trim()),
        updatedAt: now,
      });
    }
    return { account: toSummary(acc), profile: acc.profile };
  }

  async logout(token: string | undefined | null): Promise<boolean> {
    if (!token) return false;
    const tokHash = await sha256Hex(token);
    return this.storage.delete(`sess:${tokHash}`);
  }

  async deleteAccount(token: string | undefined | null, confirm: boolean): Promise<{ ok: boolean; error?: string }> {
    if (!confirm) return { ok: false, error: 'Se requiere confirmación explícita.' };
    const acc = await this.resolveAccountByToken(token);
    if (!acc) return { ok: false, error: 'Sesión no válida.' };

    await this.storage.delete(`acct:${acc.accountId}`);
    await this.storage.delete(`fc:${acc.friendCode}`);
    await this.storage.delete(`lb:${acc.accountId}`);
    const wkItems = await this.storage.list<LeaderboardRecord>({ prefix: 'wk:' });
    for (const key of wkItems.keys()) {
      if (key.endsWith(`:${acc.accountId}`)) await this.storage.delete(key);
    }
    const recItems = await this.storage.list<string>({ prefix: 'rec:' });
    for (const [key, val] of recItems.entries()) {
      if (val === acc.accountId) await this.storage.delete(key);
    }
    const sessItems = await this.storage.list<string>({ prefix: 'sess:' });
    for (const [key, val] of sessItems.entries()) {
      if (val === acc.accountId) await this.storage.delete(key);
    }
    return { ok: true };
  }

  async recordServerRoomFinish(input: {
    roomCode: string;
    rounds: number;
    mode: GameMode;
    map: MapId;
    winnerId?: string;
    ts?: number;
  }): Promise<void> {
    const key = `fin:${input.roomCode.toUpperCase()}`;
    await this.storage.put(key, {
      ...input,
      ts: input.ts ?? Date.now(),
    });
  }

  async recordMatchComplete(
    token: string | undefined | null,
    report: MatchReportPayload,
    now = Date.now(),
  ): Promise<{ ok: boolean; error?: string; xpCounted?: number }> {
    const acc = await this.resolveAccountByToken(token);
    if (!acc) return { ok: false, error: 'Inicia sesión para registrar puntajes.' };

    const matchId = String(report.matchId ?? '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
    if (!matchId) return { ok: false, error: 'matchId inválido.' };

    const dedupKey = `match:${acc.accountId}:${matchId}`;
    if (await this.storage.get(dedupKey)) {
      return { ok: false, error: 'Esta partida ya fue registrada.' };
    }

    if (report.rounds < 1 || report.durationSec < 5) {
      return { ok: false, error: 'Partida demasiado corta para la tabla.' };
    }

    const hourAgo = now - 3_600_000;
    const recent = (acc.matchesLastHour ?? []).filter((t) => t > hourAgo);
    if (acc.lastMatchAt && now - acc.lastMatchAt < MATCH_MIN_INTERVAL_MS) {
      return { ok: false, error: 'Espera unos segundos antes de registrar otra partida.' };
    }
    if (recent.length >= MATCH_MAX_PER_HOUR) {
      return { ok: false, error: 'Límite horario de partidas alcanzado.' };
    }

    const xpCounted = Math.max(0, Math.min(MATCH_MAX_XP_DELTA, Math.floor(Number(report.xpEarned) || 0)));
    const winDelta = report.won ? 1 : 0;

    acc.lastMatchAt = now;
    acc.matchesLastHour = [...recent, now];
    await this.storage.put(dedupKey, { ts: now, xpCounted, winDelta });
    await this.storage.put(`acct:${acc.accountId}`, acc);
    await this.upsertLeaderboardSnapshot(acc, now);
    await this.addWeeklyDelta(acc, xpCounted, winDelta, now);

    return { ok: true, xpCounted };
  }

  private async getPendingWeeklyReward(acc: StoredAccount | null, now = Date.now()): Promise<WeeklyRewardInfo | null> {
    if (!acc) return null;
    const prevWeek = getPreviousWeekKey(now);
    if (acc.claimedWeeklyRewards?.includes(prevWeek)) return null;
    const prefix = `wk:${prevWeek}:`;
    const map = await this.storage.list<LeaderboardRecord>({ prefix });
    const rows = Array.from(map.values())
      .filter((r) => r.optIn && r.xp > 0)
      .sort((a, b) => b.xp - a.xp);
    const idx = rows.findIndex((r) => r.accountId === acc.accountId);
    if (idx === -1) return null;
    const rank = idx + 1;
    const seeds = rank === 1 ? 80 : rank <= 3 ? 55 : rank <= 10 ? 35 : 25;
    const xp = rank === 1 ? 150 : rank <= 3 ? 100 : 60;
    return {
      weekKey: prevWeek,
      rank,
      seeds,
      xp,
      label: `Semana ${prevWeek} · Puesto #${rank}: +${seeds} semillas y +${xp} XP`,
    };
  }

  async claimWeeklyLeaderboardReward(
    token: string | undefined | null,
    now = Date.now(),
  ): Promise<{ ok: boolean; reward?: WeeklyRewardInfo; profile?: PlayerProfile; error?: string }> {
    const acc = await this.resolveAccountByToken(token);
    if (!acc) return { ok: false, error: 'Inicia sesión para reclamar.' };
    const reward = await this.getPendingWeeklyReward(acc, now);
    if (!reward) return { ok: false, error: 'No tienes premio semanal pendiente.' };

    acc.claimedWeeklyRewards = [...(acc.claimedWeeklyRewards ?? []), reward.weekKey];
    acc.profile = {
      ...acc.profile,
      seeds: acc.profile.seeds + reward.seeds,
      xp: acc.profile.xp + reward.xp,
      seasonXp: (acc.profile.seasonXp ?? 0) + 120,
      updatedAt: now,
    };
    await this.storage.put(`acct:${acc.accountId}`, acc);
    await this.upsertLeaderboardSnapshot(acc, now);
    return { ok: true, reward, profile: acc.profile };
  }

  async getLeaderboard(input: {
    scope: LeaderboardScope;
    metric: LeaderboardMetric;
    league: LeagueId | 'all';
    token?: string | null;
    now?: number;
  }): Promise<LeaderboardResponse> {
    const now = input.now ?? Date.now();
    const weekKey = getWeekKey(new Date(now));
    const acc = await this.resolveAccountByToken(input.token);
    const prefix = input.scope === 'weekly' ? `wk:${weekKey}:` : 'lb:';
    const rawMap = await this.storage.list<LeaderboardRecord>({ prefix });

    const eligible = Array.from(rawMap.values()).filter((rec) => {
      if (!rec.optIn || !rec.publicName.trim()) return false;
      if (input.league !== 'all' && rec.league !== input.league) return false;
      return true;
    });

    eligible.sort((a, b) => {
      const diff = getMetricValue(b, input.metric) - getMetricValue(a, input.metric);
      if (diff !== 0) return diff;
      return b.updatedAt - a.updatedAt;
    });

    const toEntry = (rec: LeaderboardRecord, rank: number): LeaderboardEntry => ({
      rank,
      accountId: rec.accountId,
      publicName: rec.publicName,
      avatar: rec.avatar,
      frame: rec.frame,
      level: rec.level,
      league: rec.league,
      xp: rec.xp,
      wins: rec.wins,
      albumCount: rec.albumCount,
      value: getMetricValue(rec, input.metric),
      isMe: Boolean(acc && rec.accountId === acc.accountId),
    });

    const top = eligible.slice(0, 20).map((rec, i) => toEntry(rec, i + 1));
    let me: LeaderboardEntry | null = null;
    if (acc) {
      const myIdx = eligible.findIndex((r) => r.accountId === acc.accountId);
      if (myIdx !== -1) {
        me = toEntry(eligible[myIdx], myIdx + 1);
      } else {
        const level = getLevelFromXp(acc.profile.xp).level;
        const albumCount = getAlbumStats(acc.profile).totalCount;
        me = {
          rank: 0,
          accountId: acc.accountId,
          publicName: acc.publicName || 'Sin nombre público',
          avatar: acc.avatar,
          frame: acc.frame,
          level,
          league: getLeagueForLevel(level).id,
          xp: input.scope === 'weekly' ? 0 : acc.profile.xp,
          wins: input.scope === 'weekly' ? 0 : acc.profile.wins,
          albumCount,
          value:
            input.metric === 'wins'
              ? (input.scope === 'weekly' ? 0 : acc.profile.wins)
              : input.metric === 'album'
                ? albumCount
                : (input.scope === 'weekly' ? 0 : acc.profile.xp),
          isMe: true,
        };
      }
    }

    const pendingWeeklyReward = await this.getPendingWeeklyReward(acc, now);

    return {
      scope: input.scope,
      metric: input.metric,
      league: input.league,
      weekKey,
      totalPlayers: eligible.length,
      top,
      me,
      pendingWeeklyReward,
    };
  }

  // ---- Plaza MMO & Public Rooms ----

  async upsertPublicRoom(listing: PublicRoomListing): Promise<void> {
    const code = listing.code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (!code) return;
    if (listing.phase === 'finished') {
      await this.storage.delete(`room:${code}`);
      return;
    }
    await this.storage.put(`room:${code}`, {
      ...listing,
      code,
      hostName: sanitizePublicName(listing.hostName || 'Anfitrión') || 'Anfitrión',
      updatedAt: listing.updatedAt || Date.now(),
    });
  }

  async removePublicRoom(code: string): Promise<void> {
    const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (clean) await this.storage.delete(`room:${clean}`);
  }

  async listPublicRooms(now = Date.now()): Promise<PublicRoomListing[]> {
    const map = await this.storage.list<PublicRoomListing>({ prefix: 'room:' });
    const out: PublicRoomListing[] = [];
    for (const [key, room] of map.entries()) {
      if (now - room.updatedAt > ROOM_TTL_MS || room.phase === 'finished') {
        await this.storage.delete(key);
        continue;
      }
      out.push(room);
    }
    return out.sort((a, b) => {
      if (a.phase === 'lobby' && b.phase !== 'lobby') return -1;
      if (a.phase !== 'lobby' && b.phase === 'lobby') return 1;
      return b.updatedAt - a.updatedAt;
    });
  }

  async findQuickMatch(input: { mode?: GameMode; map?: MapId }, now = Date.now()): Promise<PublicRoomListing | null> {
    const rooms = await this.listPublicRooms(now);
    const open = rooms.filter((r) => r.phase === 'lobby' && r.playersCount < r.maxPlayers);
    if (open.length === 0) return null;
    const exact = open.find((r) => (!input.mode || r.mode === input.mode) && (!input.map || r.map === input.map));
    if (exact) return exact;
    const sameMode = open.find((r) => !input.mode || r.mode === input.mode);
    return sameMode ?? open[0];
  }

  async heartbeatPresence(
    input: {
      sessionId: string;
      name: string;
      avatar: AvatarId;
      frame?: string;
      friendCode?: string;
      roomCode?: string;
    },
    now = Date.now(),
  ): Promise<void> {
    const sessionId = String(input.sessionId ?? '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
    if (!sessionId) return;
    const presence: PlazaPresence = {
      sessionId,
      name: sanitizePublicName(input.name || 'Invitado') || 'Invitado',
      avatar: (input.avatar || 'fox') as AvatarId,
      frame: String(input.frame || 'classic').slice(0, 24),
      friendCode: input.friendCode ? normalizeFriendCode(input.friendCode) : undefined,
      roomCode: input.roomCode ? input.roomCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) : undefined,
      lastSeen: now,
    };
    await this.storage.put(`pres:${sessionId}`, presence);
    if (presence.friendCode) {
      const accountId = await this.storage.get<string>(`fc:${presence.friendCode}`);
      if (accountId) {
        const acc = await this.storage.get<StoredAccount>(`acct:${accountId}`);
        if (acc && acc.lastRoomCode !== presence.roomCode) {
          acc.lastRoomCode = presence.roomCode;
          await this.storage.put(`acct:${accountId}`, acc);
        }
      }
    }
  }

  async postPlazaChat(
    input: {
      senderId: string;
      senderName: string;
      avatar: AvatarId;
      text: string;
      emoteId?: string;
    },
    now = Date.now(),
  ): Promise<{ ok: boolean; message?: PlazaChatMessage; error?: string }> {
    const senderId = String(input.senderId ?? '').slice(0, 48);
    if (!senderId) return { ok: false, error: 'Remitente inválido.' };
    const lastTs = this.lastChatBySender.get(senderId) ?? 0;
    if (now - lastTs < 2000) {
      return { ok: false, error: 'Espera un momento antes de enviar otro mensaje.' };
    }
    const { text } = filterChatText(input.text);
    if (!text) return { ok: false, error: 'Escribe un mensaje corto o elige un emote.' };
    this.lastChatBySender.set(senderId, now);

    const msg: PlazaChatMessage = {
      id: `pc_${now}_${randomChars(4)}`,
      ts: now,
      senderId,
      senderName: sanitizePublicName(input.senderName || 'Vecino') || 'Vecino',
      avatar: (input.avatar || 'fox') as AvatarId,
      text,
      emoteId: input.emoteId ? String(input.emoteId).slice(0, 24) : undefined,
    };
    const history = (await this.storage.get<PlazaChatMessage[]>('plaza_chat')) ?? [];
    const next = [...history, msg].slice(-MAX_CHAT_HISTORY);
    await this.storage.put('plaza_chat', next);
    return { ok: true, message: msg };
  }

  async resolveFriendCode(rawCode: string, now = Date.now()): Promise<{
    found: boolean;
    friendCode: string;
    publicName?: string;
    avatar?: AvatarId;
    roomCode?: string;
    online?: boolean;
  }> {
    const friendCode = normalizeFriendCode(rawCode);
    if (!friendCode) return { found: false, friendCode: rawCode };
    const accountId = await this.storage.get<string>(`fc:${friendCode}`);
    const acc = accountId ? await this.storage.get<StoredAccount>(`acct:${accountId}`) : undefined;

    const presMap = await this.storage.list<PlazaPresence>({ prefix: 'pres:' });
    let activePres: PlazaPresence | undefined;
    for (const p of presMap.values()) {
      if (p.friendCode === friendCode && now - p.lastSeen <= PRESENCE_TTL_MS) {
        activePres = p;
        break;
      }
    }

    if (!acc && !activePres) {
      return { found: false, friendCode };
    }

    const roomCode = activePres?.roomCode || acc?.lastRoomCode;
    return {
      found: true,
      friendCode,
      publicName: acc?.publicName || activePres?.name || 'Amigo',
      avatar: acc?.avatar || activePres?.avatar || 'fox',
      roomCode: roomCode || undefined,
      online: Boolean(activePres),
    };
  }

  async getPlazaSnapshot(now = Date.now()): Promise<PlazaSnapshot> {
    const presMap = await this.storage.list<PlazaPresence>({ prefix: 'pres:' });
    const onlinePlayers: PlazaPresence[] = [];
    for (const [key, p] of presMap.entries()) {
      if (now - p.lastSeen > PRESENCE_TTL_MS) {
        await this.storage.delete(key);
        continue;
      }
      onlinePlayers.push(p);
    }
    onlinePlayers.sort((a, b) => b.lastSeen - a.lastSeen);
    const publicRooms = await this.listPublicRooms(now);
    const chat = (await this.storage.get<PlazaChatMessage[]>('plaza_chat')) ?? [];
    return {
      onlineCount: onlinePlayers.length,
      onlinePlayers: onlinePlayers.slice(0, 30),
      publicRooms,
      chat: chat.slice(-MAX_CHAT_HISTORY),
      updatedAt: now,
    };
  }

  async handleHttpRequest(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;
    const authHeader = request.headers.get('Authorization') || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

    if (path === '/hub/register' && request.method === 'POST') {
      const body = await request.json() as {
        publicName?: string;
        avatar?: AvatarId;
        optInLeaderboard?: boolean;
        profile: PlayerProfile;
      };
      if (!body?.profile || typeof body.profile !== 'object') {
        return Response.json({ error: 'Perfil inválido.' }, { status: 400 });
      }
      const res = await this.registerAccount(body);
      return Response.json(res);
    }

    if (path === '/hub/login' && request.method === 'POST') {
      const body = await request.json() as { recoveryCode?: string; localProfile?: PlayerProfile };
      const res = await this.loginWithRecoveryCode({
        recoveryCode: body?.recoveryCode ?? '',
        localProfile: body?.localProfile,
      });
      if (!res) {
        return Response.json({ error: 'Código de recuperación inválido o no encontrado.' }, { status: 401 });
      }
      return Response.json(res);
    }

    if (path === '/hub/me' && request.method === 'GET') {
      const res = await this.getSession(token);
      if (!res) return Response.json({ error: 'Sesión expirada.' }, { status: 401 });
      return Response.json(res);
    }

    if (path === '/hub/sync' && request.method === 'POST') {
      const body = await request.json() as { profile: PlayerProfile };
      if (!body?.profile || typeof body.profile !== 'object') {
        return Response.json({ error: 'Perfil inválido.' }, { status: 400 });
      }
      const res = await this.syncProfile(token, body.profile);
      if (!res) return Response.json({ error: 'Sesión expirada.' }, { status: 401 });
      return Response.json(res);
    }

    if (path === '/hub/settings' && request.method === 'PATCH') {
      const body = await request.json() as { publicName?: string; optInLeaderboard?: boolean; avatar?: AvatarId };
      const res = await this.updateSettings(token, body);
      if (!res) return Response.json({ error: 'Sesión expirada.' }, { status: 401 });
      return Response.json(res);
    }

    if (path === '/hub/logout' && request.method === 'POST') {
      await this.logout(token);
      return Response.json({ ok: true });
    }

    if (path === '/hub/delete' && request.method === 'DELETE') {
      let confirm = false;
      try {
        const body = await request.json() as { confirm?: boolean };
        confirm = Boolean(body?.confirm);
      } catch {
        confirm = url.searchParams.get('confirm') === 'true';
      }
      const res = await this.deleteAccount(token, confirm);
      return Response.json(res, { status: res.ok ? 200 : 400 });
    }

    if (path === '/hub/leaderboard' && request.method === 'GET') {
      const scope = (url.searchParams.get('scope') === 'weekly' ? 'weekly' : 'global') as LeaderboardScope;
      const rawMetric = url.searchParams.get('metric');
      const metric: LeaderboardMetric = rawMetric === 'wins' || rawMetric === 'album' ? rawMetric : 'xp';
      const rawLeague = url.searchParams.get('league');
      const league: LeagueId | 'all' =
        rawLeague === 'semillero' || rawLeague === 'valle' || rawLeague === 'hacienda' || rawLeague === 'leyenda'
          ? rawLeague
          : 'all';
      const res = await this.getLeaderboard({ scope, metric, league, token });
      return Response.json(res);
    }

    if (path === '/hub/leaderboard/claim-weekly' && request.method === 'POST') {
      const res = await this.claimWeeklyLeaderboardReward(token);
      return Response.json(res, { status: res.ok ? 200 : 400 });
    }

    if (path === '/hub/match-complete' && request.method === 'POST') {
      const body = await request.json() as MatchReportPayload;
      const res = await this.recordMatchComplete(token, body);
      return Response.json(res, { status: res.ok ? 200 : 400 });
    }

    if (path === '/hub/room-finished' && request.method === 'POST') {
      const body = await request.json() as {
        roomCode: string;
        rounds: number;
        mode: GameMode;
        map: MapId;
        winnerId?: string;
      };
      await this.recordServerRoomFinish(body);
      await this.removePublicRoom(body.roomCode);
      return Response.json({ ok: true });
    }

    if (path === '/hub/room-upsert' && request.method === 'POST') {
      const body = await request.json() as PublicRoomListing;
      await this.upsertPublicRoom(body);
      return Response.json({ ok: true });
    }

    if (path === '/hub/quick-match' && request.method === 'POST') {
      let body: { mode?: GameMode; map?: MapId } = {};
      try {
        body = await request.json() as { mode?: GameMode; map?: MapId };
      } catch {
        // optional body
      }
      const found = await this.findQuickMatch(body);
      return Response.json({ found });
    }

    if (path === '/hub/plaza' && request.method === 'GET') {
      const snap = await this.getPlazaSnapshot();
      return Response.json(snap);
    }

    if (path === '/hub/plaza/heartbeat' && request.method === 'POST') {
      const body = await request.json() as {
        sessionId: string;
        name: string;
        avatar: AvatarId;
        frame?: string;
        friendCode?: string;
        roomCode?: string;
      };
      await this.heartbeatPresence(body);
      return Response.json({ ok: true });
    }

    if (path === '/hub/plaza/chat' && request.method === 'POST') {
      const body = await request.json() as {
        senderId: string;
        senderName: string;
        avatar: AvatarId;
        text: string;
        emoteId?: string;
      };
      const res = await this.postPlazaChat(body);
      return Response.json(res, { status: res.ok ? 200 : 400 });
    }

    if (path.startsWith('/hub/friends/') && request.method === 'GET') {
      const code = decodeURIComponent(path.slice('/hub/friends/'.length));
      const res = await this.resolveFriendCode(code);
      return Response.json(res, { status: res.found ? 200 : 404 });
    }

    return Response.json({ error: 'Not Found' }, { status: 404 });
  }
}
