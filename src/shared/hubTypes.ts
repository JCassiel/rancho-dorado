import type { AvatarId, GameMode, MapId } from './types';

export type LeagueId = 'semillero' | 'valle' | 'hacienda' | 'leyenda';

export interface LeagueDef {
  id: LeagueId;
  name: string;
  minLevel: number;
  maxLevel: number | null;
  color: string;
  badge: string;
}

export const LEAGUES: LeagueDef[] = [
  { id: 'semillero', name: 'Liga Semillero', minLevel: 1, maxLevel: 4, color: '#3F8B4F', badge: '🌱' },
  { id: 'valle', name: 'Liga del Valle', minLevel: 5, maxLevel: 9, color: '#2B6CB0', badge: '🌾' },
  { id: 'hacienda', name: 'Liga Hacienda', minLevel: 10, maxLevel: 15, color: '#C85A2B', badge: '🏡' },
  { id: 'leyenda', name: 'Liga Leyenda', minLevel: 16, maxLevel: null, color: '#B7791F', badge: '👑' },
];

export function getLeagueForLevel(level: number): LeagueDef {
  const safe = Math.max(1, Math.floor(Number(level) || 1));
  for (const league of LEAGUES) {
    if (league.maxLevel === null || safe <= league.maxLevel) return league;
  }
  return LEAGUES[0];
}

export interface AccountProvidersResponse {
  googleOAuthEnabled: boolean;
  googleOAuthReason: string;
  recoveryCodeEnabled: boolean;
  guestEnabled: boolean;
}

export interface AccountSummary {
  accountId: string;
  publicName: string;
  friendCode: string;
  avatar: AvatarId;
  frame: string;
  optInLeaderboard: boolean;
  createdAt: number;
  lastSyncAt: number;
}

export type LeaderboardScope = 'global' | 'weekly';
export type LeaderboardMetric = 'xp' | 'wins' | 'album';

export interface LeaderboardEntry {
  rank: number;
  accountId: string;
  publicName: string;
  avatar: AvatarId;
  frame: string;
  level: number;
  league: LeagueId;
  xp: number;
  wins: number;
  albumCount: number;
  value: number;
  isMe?: boolean;
}

export interface WeeklyRewardInfo {
  weekKey: string;
  rank: number;
  seeds: number;
  xp: number;
  label: string;
}

export interface LeaderboardResponse {
  scope: LeaderboardScope;
  metric: LeaderboardMetric;
  league: LeagueId | 'all';
  weekKey: string;
  totalPlayers: number;
  top: LeaderboardEntry[];
  me: LeaderboardEntry | null;
  pendingWeeklyReward: WeeklyRewardInfo | null;
}

export interface PublicRoomListing {
  code: string;
  hostName: string;
  hostAvatar: AvatarId;
  mode: GameMode;
  map: MapId;
  playersCount: number;
  maxPlayers: number;
  phase: string;
  spectatorCount: number;
  updatedAt: number;
}

export interface PlazaPresence {
  sessionId: string;
  name: string;
  avatar: AvatarId;
  frame: string;
  friendCode?: string;
  roomCode?: string;
  lastSeen: number;
}

export interface PlazaChatMessage {
  id: string;
  ts: number;
  senderId: string;
  senderName: string;
  avatar: AvatarId;
  text: string;
  emoteId?: string;
}

export interface PlazaSnapshot {
  onlineCount: number;
  onlinePlayers: PlazaPresence[];
  publicRooms: PublicRoomListing[];
  chat: PlazaChatMessage[];
  updatedAt: number;
}

export interface MatchReportPayload {
  matchId: string;
  mode: GameMode;
  map: MapId;
  won: boolean;
  rounds: number;
  durationSec: number;
  xpEarned: number;
  albumCount: number;
  roomCode?: string;
}
