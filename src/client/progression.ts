import { getWeekKey, PLAYER_TITLES } from '../shared/achievements';
import { AVATARS, BUYABLE_TYPES, tilesFor } from '../shared/board';
import { SEASON_PASS_TIERS } from '../shared/cosmetics';
import type { AvatarDef, AvatarId, GameMode, MapId } from '../shared/types';
import type { CameraMode } from './scene3d/camera';
export type GraphicsQuality = 'auto' | 'high' | 'medium' | 'low';
export type TextScale = 'normal' | 'large' | 'xlarge';
export type { CameraMode };

export interface ProfileStats {
  propertiesBought: number;
  rentCollected: number;
  timesPassedStart: number;
  tradesCompleted: number;
  buildsDone: number;
  auctionsWon: number;
  jailEscapes?: number;
  jackpotsWon?: number;
}

export interface DailyMissionsState {
  date: string;
  progress: Record<string, number>;
  claimed: string[];
}

export interface WeeklyMissionsState {
  week: string;
  progress: Record<string, number>;
  claimed: string[];
}

export interface DailyPlayStreak {
  lastDate: string;
  count: number;
  best: number;
}

export interface MatchRecord {
  date: string;
  mode: GameMode;
  map: MapId;
  won: boolean;
  netWorth: number;
  rounds: number;
  players: number;
  winnerName: string;
}

export type UiTheme = 'auto' | 'light' | 'dark';

export interface ProfileSettings {
  vibrate: boolean;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  quality: GraphicsQuality;
  shadows: boolean;
  reducedMotion: boolean;
  highContrast: boolean;
  colorblind: boolean;
  cameraMode: CameraMode;
  textScale?: TextScale;
  fastAnimations?: boolean;
  uiTheme?: UiTheme;
}

export interface PlayerProfile {
  playerName?: string;
  preferredAvatar?: AvatarId;
  lastMode?: GameMode;
  equippedTitle?: string;
  equippedEffect?: number;
  seeds: number;
  dice: number;
  frame: number;
  boardTheme: number;
  xp: number;
  gamesPlayed: number;
  wins: number;
  bestNetWorth: number;
  currentStreak: number;
  bestStreak: number;
  dailyBestScore: number;
  dailyBestDate: string;
  unlockedAchievements: string[];
  discoveredSecrets: string[];
  tutorialSeen: boolean;
  coachDone?: boolean;
  coachStep?: number;
  stats: ProfileStats;
  dailyMissions: DailyMissionsState;
  weeklyMissions?: WeeklyMissionsState;
  dailyPlayStreak?: DailyPlayStreak;
  matchHistory?: MatchRecord[];
  collectedProperties?: { valle: number[]; mexico: number[]; costa?: number[] };
  rivalMemory?: Record<string, { winsAgainst: number; lossesAgainst: number }>;
  rivalChallengeLevel?: number;
  equippedFlag?: string;
  equippedSkin?: string;
  ownedCosmetics?: string[];
  seasonXp?: number;
  seasonPassClaimed?: number[];
  blockedUsers?: string[];
  chatMuted?: boolean;
  publicName?: string;
  optInLeaderboard?: boolean;
  updatedAt?: number;
  settings: ProfileSettings;
}

export const PROFILE_STORAGE_KEY = 'rancho_dorado_profile_v2';

export function todayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

export function createDefaultProfile(): PlayerProfile {
  const today = todayDateString();
  const week = getWeekKey();
  return {
    playerName: '',
    preferredAvatar: 'fox',
    equippedTitle: 'auto',
    equippedEffect: 0,
    equippedFlag: 'classic',
    equippedSkin: 'classic',
    ownedCosmetics: [],
    seasonXp: 0,
    seasonPassClaimed: [],
    blockedUsers: [],
    chatMuted: false,
    publicName: '',
    optInLeaderboard: false,
    updatedAt: 0,
    seeds: 0,
    dice: 0,
    frame: 0,
    boardTheme: 0,
    xp: 0,
    gamesPlayed: 0,
    wins: 0,
    bestNetWorth: 0,
    currentStreak: 0,
    bestStreak: 0,
    dailyBestScore: 0,
    dailyBestDate: today,
    unlockedAchievements: [],
    discoveredSecrets: [],
    tutorialSeen: false,
    coachDone: false,
    coachStep: 0,
    stats: {
      propertiesBought: 0,
      rentCollected: 0,
      timesPassedStart: 0,
      tradesCompleted: 0,
      buildsDone: 0,
      auctionsWon: 0,
      jailEscapes: 0,
      jackpotsWon: 0,
    },
    dailyMissions: {
      date: today,
      progress: {},
      claimed: [],
    },
    weeklyMissions: {
      week,
      progress: {},
      claimed: [],
    },
    dailyPlayStreak: {
      lastDate: '',
      count: 0,
      best: 0,
    },
    matchHistory: [],
    collectedProperties: { valle: [], mexico: [] },
    rivalMemory: {},
    rivalChallengeLevel: 0,
    settings: {
      vibrate: true,
      masterVolume: 0.85,
      musicVolume: 0.45,
      sfxVolume: 0.7,
      muted: false,
      quality: 'auto',
      shadows: true,
      reducedMotion: false,
      highContrast: false,
      colorblind: false,
      cameraMode: 'follow',
      textScale: 'normal',
      fastAnimations: false,
      uiTheme: 'auto',
    },
  };
}

function mergeProfile(parsed: Partial<PlayerProfile>): PlayerProfile {
  const fallback = createDefaultProfile();
  const rawScale = parsed.settings?.textScale;
  const textScale: TextScale = rawScale === 'large' || rawScale === 'xlarge' ? rawScale : 'normal';
  const merged: PlayerProfile = {
    ...fallback,
    ...parsed,
    playerName: typeof parsed.playerName === 'string' ? parsed.playerName.slice(0, 32) : '',
    preferredAvatar: typeof parsed.preferredAvatar === 'string' ? parsed.preferredAvatar as AvatarId : 'fox',
    equippedTitle: typeof parsed.equippedTitle === 'string' ? parsed.equippedTitle : 'auto',
    equippedEffect:
      typeof parsed.equippedEffect === 'number' && Number.isFinite(parsed.equippedEffect) && parsed.equippedEffect >= 0
        ? Math.min(EFFECTS.length - 1, Math.floor(parsed.equippedEffect))
        : 0,
    dice: typeof parsed.dice === 'number' && Number.isFinite(parsed.dice) && parsed.dice >= 0 ? Math.min(DICE.length - 1, Math.floor(parsed.dice)) : 0,
    frame: typeof parsed.frame === 'number' && Number.isFinite(parsed.frame) && parsed.frame >= 0 ? Math.min(FRAMES.length - 1, Math.floor(parsed.frame)) : 0,
    boardTheme: typeof parsed.boardTheme === 'number' && Number.isFinite(parsed.boardTheme) && parsed.boardTheme >= 0 ? Math.min(BOARD_THEMES.length - 1, Math.floor(parsed.boardTheme)) : 0,
    unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
      ? parsed.unlockedAchievements.filter((x): x is string => typeof x === 'string')
      : [],
    discoveredSecrets: Array.isArray(parsed.discoveredSecrets)
      ? parsed.discoveredSecrets.filter((x): x is string => typeof x === 'string')
      : [],
    stats: {
      ...fallback.stats,
      ...(parsed.stats ?? {}),
    },
    dailyMissions: {
      date: parsed.dailyMissions?.date ?? fallback.dailyMissions.date,
      progress: { ...(parsed.dailyMissions?.progress ?? {}) },
      claimed: Array.isArray(parsed.dailyMissions?.claimed)
        ? [...parsed.dailyMissions.claimed]
        : [],
    },
    weeklyMissions: {
      week: parsed.weeklyMissions?.week ?? fallback.weeklyMissions!.week,
      progress: { ...(parsed.weeklyMissions?.progress ?? {}) },
      claimed: Array.isArray(parsed.weeklyMissions?.claimed)
        ? [...parsed.weeklyMissions.claimed]
        : [],
    },
    dailyPlayStreak: {
      lastDate: parsed.dailyPlayStreak?.lastDate ?? '',
      count: Number.isFinite(parsed.dailyPlayStreak?.count) ? Math.max(0, Math.floor(parsed.dailyPlayStreak!.count)) : 0,
      best: Number.isFinite(parsed.dailyPlayStreak?.best) ? Math.max(0, Math.floor(parsed.dailyPlayStreak!.best)) : 0,
    },
    matchHistory: Array.isArray(parsed.matchHistory) ? parsed.matchHistory.slice(0, 20) : [],
    collectedProperties: {
      valle: Array.isArray(parsed.collectedProperties?.valle)
        ? Array.from(new Set(parsed.collectedProperties!.valle.filter((n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < 40)))
        : [],
      mexico: Array.isArray(parsed.collectedProperties?.mexico)
        ? Array.from(new Set(parsed.collectedProperties!.mexico.filter((n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < 40)))
        : [],
    },
    rivalMemory: (() => {
      const out: Record<string, { winsAgainst: number; lossesAgainst: number }> = {};
      if (parsed.rivalMemory && typeof parsed.rivalMemory === 'object' && !Array.isArray(parsed.rivalMemory)) {
        for (const [k, v] of Object.entries(parsed.rivalMemory)) {
          if (v && typeof v === 'object') {
            out[k] = {
              winsAgainst: Math.max(0, Math.floor(Number(v.winsAgainst) || 0)),
              lossesAgainst: Math.max(0, Math.floor(Number(v.lossesAgainst) || 0)),
            };
          }
        }
      }
      return out;
    })(),
    rivalChallengeLevel: typeof parsed.rivalChallengeLevel === 'number' && Number.isFinite(parsed.rivalChallengeLevel)
      ? Math.max(0, Math.floor(parsed.rivalChallengeLevel))
      : 0,
    equippedFlag: typeof parsed.equippedFlag === 'string' && parsed.equippedFlag ? parsed.equippedFlag : 'classic',
    equippedSkin: typeof parsed.equippedSkin === 'string' && parsed.equippedSkin ? parsed.equippedSkin : 'classic',
    ownedCosmetics: Array.isArray(parsed.ownedCosmetics)
      ? Array.from(new Set(parsed.ownedCosmetics.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 64)))
      : [],
    seasonXp: typeof parsed.seasonXp === 'number' && Number.isFinite(parsed.seasonXp)
      ? Math.max(0, Math.floor(parsed.seasonXp))
      : 0,
    seasonPassClaimed: Array.isArray(parsed.seasonPassClaimed)
      ? Array.from(new Set(parsed.seasonPassClaimed.filter((n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 20))).sort((a, b) => a - b)
      : [],
    blockedUsers: Array.isArray(parsed.blockedUsers)
      ? Array.from(new Set(parsed.blockedUsers.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 48))).slice(0, 100)
      : [],
    chatMuted: Boolean(parsed.chatMuted),
    publicName: typeof parsed.publicName === 'string' ? parsed.publicName.slice(0, 24) : '',
    optInLeaderboard: Boolean(parsed.optInLeaderboard),
    tutorialSeen: Boolean(parsed.tutorialSeen),
    coachDone: Boolean(parsed.coachDone),
    coachStep: typeof parsed.coachStep === 'number' && Number.isFinite(parsed.coachStep)
      ? Math.max(0, Math.min(4, Math.floor(parsed.coachStep)))
      : 0,
    updatedAt: typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt) ? Math.max(0, Math.floor(parsed.updatedAt)) : 0,
    settings: {
      ...fallback.settings,
      ...(parsed.settings ?? {}),
      textScale,
      fastAnimations: Boolean(parsed.settings?.fastAnimations),
      reducedMotion:
        typeof parsed.settings?.reducedMotion === 'boolean'
          ? parsed.settings.reducedMotion
          : typeof window !== 'undefined' && typeof window.matchMedia === 'function'
            ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
            : fallback.settings.reducedMotion,
    },
  };
  return resetWeeklyMissionsIfNeeded(resetDailyMissionsIfNeeded(merged, todayDateString()), getWeekKey());
}

export function loadProfile(): PlayerProfile {
  const fallback = createDefaultProfile();
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return fallback;
    return mergeProfile(JSON.parse(raw) as Partial<PlayerProfile>);
  } catch {
    return fallback;
  }
}

export function saveProfile(p: PlayerProfile): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(p));
  } catch {
    // Ignorar errores de cuota o modo privado.
  }
}

export function exportProfileCode(p: PlayerProfile): string {
  const json = JSON.stringify(p);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  const b64 = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `RB1-${b64}`;
}

export function importProfileCode(raw: string): PlayerProfile | null {
  try {
    const trimmed = raw.trim();
    if (!trimmed.startsWith('RB1-') || trimmed.length > 32768) return null;
    const b64 = trimmed.slice(4).replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
    const binary = atob(b64 + pad);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Partial<PlayerProfile>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return mergeProfile(parsed);
  } catch {
    return null;
  }
}

export function resolveUiTheme(uiTheme: UiTheme = 'auto'): 'light' | 'dark' {
  if (uiTheme === 'light' || uiTheme === 'dark') return uiTheme;
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

export function applyAccessibilitySettings(settings: ProfileSettings): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-contrast', settings.highContrast ? 'high' : 'normal');
  root.setAttribute(
    'data-reduced-motion',
    settings.reducedMotion ? 'true' : 'false',
  );
  root.setAttribute('data-colorblind', settings.colorblind ? 'true' : 'false');
  root.setAttribute('data-text-scale', settings.textScale ?? 'normal');
  const resolvedTheme = resolveUiTheme(settings.uiTheme ?? 'auto');
  root.setAttribute('data-theme', resolvedTheme);
  if (root.style) root.style.colorScheme = resolvedTheme;
}

export function applyCosmeticSettings(profile: PlayerProfile): void {
  if (typeof document === 'undefined') return;
  const frameDef = FRAMES[profile.frame] ?? FRAMES[0];
  document.documentElement.setAttribute('data-frame', frameDef.id);
}

export function resetDailyMissionsIfNeeded(
  p: PlayerProfile,
  dateStr: string,
): PlayerProfile {
  if (p.dailyMissions.date === dateStr) return p;
  return {
    ...p,
    dailyMissions: {
      date: dateStr,
      progress: {},
      claimed: [],
    },
  };
}

export function resetWeeklyMissionsIfNeeded(
  p: PlayerProfile,
  weekKey: string,
): PlayerProfile {
  const current = p.weeklyMissions;
  if (current && current.week === weekKey) return p;
  return {
    ...p,
    weeklyMissions: {
      week: weekKey,
      progress: {},
      claimed: [],
    },
  };
}

export function touchDailyPlayStreak(
  p: PlayerProfile,
  today = todayDateString(),
): { profile: PlayerProfile; rewarded: boolean; bonusSeeds: number } {
  const cur = p.dailyPlayStreak ?? { lastDate: '', count: 0, best: 0 };
  if (cur.lastDate === today) return { profile: p, rewarded: false, bonusSeeds: 0 };
  const prevDay = cur.lastDate ? new Date(`${cur.lastDate}T00:00:00Z`) : null;
  const currDay = new Date(`${today}T00:00:00Z`);
  const diffDays = prevDay ? Math.round((currDay.getTime() - prevDay.getTime()) / 86400000) : 999;
  const count = diffDays === 1 ? cur.count + 1 : 1;
  const best = Math.max(cur.best, count);
  const bonusSeeds = Math.min(20, 5 + Math.min(count, 5) * 2);
  return {
    profile: {
      ...p,
      seeds: p.seeds + bonusSeeds,
      dailyPlayStreak: { lastDate: today, count, best },
    },
    rewarded: true,
    bonusSeeds,
  };
}

export function recordGameStart(p: PlayerProfile): PlayerProfile {
  return {
    ...p,
    gamesPlayed: p.gamesPlayed + 1,
  };
}

export function recordMatchHistory(p: PlayerProfile, entry: MatchRecord): PlayerProfile {
  const next = [entry, ...(p.matchHistory ?? [])].slice(0, 20);
  return { ...p, matchHistory: next };
}

export function recordMissionProgress(
  p: PlayerProfile,
  missionId: string,
  delta: number,
): PlayerProfile {
  if (delta <= 0) return p;
  const synced = resetDailyMissionsIfNeeded(p, todayDateString());
  const current = synced.dailyMissions.progress[missionId] ?? 0;
  return {
    ...synced,
    dailyMissions: {
      ...synced.dailyMissions,
      progress: {
        ...synced.dailyMissions.progress,
        [missionId]: current + delta,
      },
    },
  };
}

export function recordWeeklyMissionProgress(
  p: PlayerProfile,
  missionId: string,
  delta: number,
): PlayerProfile {
  if (delta <= 0) return p;
  const synced = resetWeeklyMissionsIfNeeded(p, getWeekKey());
  const current = synced.weeklyMissions!.progress[missionId] ?? 0;
  return {
    ...synced,
    weeklyMissions: {
      ...synced.weeklyMissions!,
      progress: {
        ...synced.weeklyMissions!.progress,
        [missionId]: current + delta,
      },
    },
  };
}

export function claimMissionReward(
  p: PlayerProfile,
  missionId: string,
  xpReward: number,
  seedsReward = 0,
): PlayerProfile {
  const synced = resetDailyMissionsIfNeeded(p, todayDateString());
  if (synced.dailyMissions.claimed.includes(missionId)) return synced;
  return {
    ...synced,
    xp: synced.xp + Math.max(0, xpReward),
    seeds: synced.seeds + Math.max(0, seedsReward),
    dailyMissions: {
      ...synced.dailyMissions,
      claimed: [...synced.dailyMissions.claimed, missionId],
    },
  };
}

export function claimWeeklyMissionReward(
  p: PlayerProfile,
  missionId: string,
  xpReward: number,
  seedsReward = 0,
): PlayerProfile {
  const synced = resetWeeklyMissionsIfNeeded(p, getWeekKey());
  if (synced.weeklyMissions!.claimed.includes(missionId)) return synced;
  return {
    ...synced,
    xp: synced.xp + Math.max(0, xpReward),
    seeds: synced.seeds + Math.max(0, seedsReward),
    weeklyMissions: {
      ...synced.weeklyMissions!,
      claimed: [...synced.weeklyMissions!.claimed, missionId],
    },
  };
}

export function getLevelFromXp(xp: number): {
  level: number;
  currentXp: number;
  nextLevelXp: number;
  progress: number;
} {
  const safeXp = Math.max(0, Math.floor(xp));
  const perLevel = 250;
  const level = Math.floor(safeXp / perLevel) + 1;
  const currentXp = safeXp % perLevel;
  return {
    level,
    currentXp,
    nextLevelXp: perLevel,
    progress: Math.min(1, currentXp / perLevel),
  };
}

export function isAvatarUnlocked(avatarDef: AvatarDef, profile: PlayerProfile): boolean {
  if (!avatarDef.unlockSeeds) return true;
  if (profile.seeds >= avatarDef.unlockSeeds) return true;
  if (avatarDef.id === 'comisario') {
    return profile.unlockedAchievements.some((id) => ['jail_doubles', 'jail_bail', 'jail_card_use'].includes(id));
  }
  if (avatarDef.id === 'catrina') {
    return profile.wins >= 3;
  }
  return false;
}

export function isTitleUnlocked(titleId: string, profile: PlayerProfile): boolean {
  const def = PLAYER_TITLES.find((t) => t.id === titleId);
  if (!def) return false;
  if (def.id === 'auto' || def.id === 'novato') return true;
  if (def.id === 'fugitivo') {
    return profile.unlockedAchievements.some((id) => ['jail_doubles', 'jail_bail', 'jail_card_use'].includes(id));
  }
  if (def.achievementId && profile.unlockedAchievements.includes(def.achievementId)) return true;
  if (def.minWins !== undefined && profile.wins >= def.minWins) return true;
  if (def.minSeeds !== undefined && profile.seeds >= def.minSeeds) return true;
  if (def.minLevel !== undefined && getLevelFromXp(profile.xp).level >= def.minLevel) return true;
  return false;
}

export function getDisplayTitle(profile: PlayerProfile): string {
  const id = profile.equippedTitle ?? 'auto';
  if (id !== 'auto' && isTitleUnlocked(id, profile)) {
    const def = PLAYER_TITLES.find((t) => t.id === id);
    if (def) return def.label;
  }
  const level = getLevelFromXp(profile.xp).level;
  const fallback = [
    [1, 'Semillero Novato'],
    [3, 'Hortelano Alegre'],
    [5, 'Granjero del Valle'],
    [8, 'Maestro de Graneros'],
    [12, 'Guardián de la Cosecha'],
    [16, 'Hacendado Dorado'],
    [20, 'Leyenda de Monopolio Bravío'],
  ] as const;
  let label = 'Semillero Novato';
  for (const [min, title] of fallback) {
    if (level >= min) label = title;
  }
  return label;
}

export const DICE = [
  { name: 'Marfil', color: '#ffffff', seeds: 0 },
  { name: 'Menta', color: '#76ffc1', seeds: 5 },
  { name: 'Miel', color: '#ffba41', seeds: 25 },
  { name: 'Lavanda', color: '#c09aff', seeds: 60 },
  { name: 'Coral', color: '#ff7665', seeds: 15 },
  { name: 'Obsidiana', color: '#3b2b4a', seeds: 90 },
  { name: 'Jade', color: '#2EB872', seeds: 45 },
  { name: 'Talavera', color: '#2B6CB0', seeds: 80 },
  { name: 'Rubí', color: '#D6335C', seeds: 120 },
  { name: 'Oro Real', color: '#F5C443', seeds: 180 },
  { name: 'Barro Negro', color: '#4A3F3A', seeds: 30 },
];

export const FRAMES = [
  { id: 'classic', name: 'Madera Clásica', seeds: 0, accent: '#683b1e' },
  { id: 'gold', name: 'Espiga Dorada', seeds: 10, accent: '#e8a328' },
  { id: 'talavera', name: 'Talavera Azul', seeds: 20, accent: '#2c588c' },
  { id: 'marigold', name: 'Cempasúchil', seeds: 40, accent: '#e26a1f' },
  { id: 'royal', name: 'Hacienda Real', seeds: 75, accent: '#7d3a8c' },
  { id: 'emerald', name: 'Esmeralda', seeds: 100, accent: '#1F8A65' },
  { id: 'legend', name: 'Leyenda', seeds: 160, accent: '#D49B2A' },
  { id: 'sol_dorado', name: 'Sol Dorado', seeds: 120, accent: '#F6C445' },
];

export interface BoardThemeDef {
  id: string;
  name: string;
  seeds: number;
  bg: string;
  sun: string;
  swatch: string;
  desc: string;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  fogColor: string;
  fogDensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  sunIntensity: number;
  nightGlow: boolean;
  ambientMode: 'clear' | 'rain' | 'fireflies';
}

export const BOARD_THEMES: BoardThemeDef[] = [
  {
    id: 'dawn',
    name: 'Amanecer Dorado',
    seeds: 0,
    bg: '#EFE0C4',
    sun: '#FFF2D6',
    swatch: '#e8a328',
    desc: 'Luz tibia de mañana sobre el valle.',
    skyTop: '#6BA7D6',
    skyMid: '#B8DCF2',
    skyHorizon: '#F9E7BE',
    fogColor: '#EBDDBB',
    fogDensity: 0.0038,
    hemiSky: '#FFFBF0',
    hemiGround: '#7FA860',
    hemiIntensity: 1.55,
    sunIntensity: 1.55,
    nightGlow: false,
    ambientMode: 'clear',
  },
  {
    id: 'sunset',
    name: 'Atardecer Agave',
    seeds: 15,
    bg: '#F0CFA8',
    sun: '#FFD59E',
    swatch: '#d9642b',
    desc: 'Cielo ámbar y horizonte cobrizo.',
    skyTop: '#6A5B9A',
    skyMid: '#DC8C6C',
    skyHorizon: '#FAD09C',
    fogColor: '#E8BC96',
    fogDensity: 0.0046,
    hemiSky: '#FFE5C7',
    hemiGround: '#8B6D4E',
    hemiIntensity: 1.38,
    sunIntensity: 1.48,
    nightGlow: false,
    ambientMode: 'clear',
  },
  {
    id: 'twilight',
    name: 'Noche de Feria',
    seeds: 35,
    bg: '#2A3966',
    sun: '#B9D0FF',
    swatch: '#455499',
    desc: 'Luna azulada, faroles cálidos y luciérnagas.',
    skyTop: '#162042',
    skyMid: '#2D4173',
    skyHorizon: '#5D6C99',
    fogColor: '#36446F',
    fogDensity: 0.0052,
    hemiSky: '#98B2E6',
    hemiGround: '#3E4B5A',
    hemiIntensity: 1.12,
    sunIntensity: 1.05,
    nightGlow: true,
    ambientMode: 'fireflies',
  },
  {
    id: 'sierra',
    name: 'Mañana de Sierra',
    seeds: 55,
    bg: '#D9E8D6',
    sun: '#F2FFE8',
    swatch: '#3f8b4f',
    desc: 'Aire fresco de pinos y bruma clara.',
    skyTop: '#5E9AC2',
    skyMid: '#B9DFD8',
    skyHorizon: '#E7F2E3',
    fogColor: '#D6E7D7',
    fogDensity: 0.0048,
    hemiSky: '#F0FFF4',
    hemiGround: '#5F9465',
    hemiIntensity: 1.52,
    sunIntensity: 1.45,
    nightGlow: false,
    ambientMode: 'clear',
  },
  {
    id: 'fiesta_night',
    name: 'Noche Mexicana',
    seeds: 85,
    bg: '#3B2552',
    sun: '#FFDDA8',
    swatch: '#8E3B7B',
    desc: 'Velada morada de fiesta con luces doradas.',
    skyTop: '#1E1438',
    skyMid: '#4A2B66',
    skyHorizon: '#8E4E76',
    fogColor: '#4B3263',
    fogDensity: 0.0052,
    hemiSky: '#C7A9DF',
    hemiGround: '#4A3852',
    hemiIntensity: 1.14,
    sunIntensity: 1.08,
    nightGlow: true,
    ambientMode: 'fireflies',
  },
  {
    id: 'golden_estate',
    name: 'Hacienda Dorada',
    seeds: 140,
    bg: '#F4DFB8',
    sun: '#FFF5D6',
    swatch: '#C85A2B',
    desc: 'Resplandor miel de vendimia real.',
    skyTop: '#7FA5C9',
    skyMid: '#E3CFA0',
    skyHorizon: '#FFF0C2',
    fogColor: '#F0DCAD',
    fogDensity: 0.0036,
    hemiSky: '#FFF6D6',
    hemiGround: '#9B7D44',
    hemiIntensity: 1.6,
    sunIntensity: 1.62,
    nightGlow: false,
    ambientMode: 'clear',
  },
  { id: 'rainy_season',
    name: 'Temporada de Lluvias',
    seeds: 25,
    bg: '#617C8C',
    sun: '#D4E9F7',
    swatch: '#3E738F',
    desc: 'Llovizna serena, cielo pizarra y tierra húmeda.',
    skyTop: '#4A6375',
    skyMid: '#7793A6',
    skyHorizon: '#B2C6D2',
    fogColor: '#7C94A3',
    fogDensity: 0.0064,
    hemiSky: '#DCEAF2',
    hemiGround: '#546E64',
    hemiIntensity: 1.24,
    sunIntensity: 1.08,
    nightGlow: false,
    ambientMode: 'rain',
  },
  {
    id: 'cempasuchil',
    name: 'Flor de Cempasúchil',
    seeds: 45,
    bg: '#4A2B26',
    sun: '#FFCF86',
    swatch: '#E57A1A',
    desc: 'Crepúsculo cálido de cempasúchil, papel picado y luciérnagas.',
    skyTop: '#2D1B3D',
    skyMid: '#7A3D3E',
    skyHorizon: '#E8924F',
    fogColor: '#69363A',
    fogDensity: 0.005,
    hemiSky: '#FFD2A1',
    hemiGround: '#5B3A29',
    hemiIntensity: 1.2,
    sunIntensity: 1.25,
    nightGlow: true,
    ambientMode: 'fireflies',
  },
];

export const EFFECTS = [
  { id: 'classic', name: 'Clásico', seeds: 0, colors: ['#fff399', '#ffce92', '#FFD54F', '#66BB6A', '#42A5F5'] },
  { id: 'gold_sparks', name: 'Chispas de Oro', seeds: 10, colors: ['#FFE066', '#FFB703', '#FFF3B0', '#F4A261'] },
  { id: 'marigold', name: 'Cempasúchil', seeds: 30, colors: ['#FF7B00', '#FFB703', '#FB5607', '#FFDD77'] },
  { id: 'emerald_mist', name: 'Brisa Esmeralda', seeds: 65, colors: ['#2EC4B6', '#52B788', '#95D5B2', '#E9F5DB'] },
  { id: 'royal_fiesta', name: 'Feria Real', seeds: 110, colors: ['#FF4D6D', '#FFD166', '#06D6A0', '#118AB2', '#C77DFF'] },
];

export function recordCollectedProperty(
  profile: PlayerProfile,
  map: MapId,
  tileId: number,
): { profile: PlayerProfile; isNew: boolean } {
  const current = profile.collectedProperties ?? { valle: [], mexico: [], costa: [] };
  const list = map === 'mexico' ? current.mexico : map === 'costa' ? (current.costa ?? []) : current.valle;
  if (list.includes(tileId)) return { profile, isNew: false };
  const updatedList = [...list, tileId].sort((a, b) => a - b);
  return {
    profile: {
      ...profile,
      collectedProperties: {
        valle: map === 'valle' ? updatedList : current.valle,
        mexico: map === 'mexico' ? updatedList : current.mexico,
        costa: map === 'costa' ? updatedList : (current.costa ?? []),
      },
    },
    isNew: true,
  };
}

export function getAlbumStats(profile: PlayerProfile): {
  valleCount: number;
  valleTotal: number;
  mexicoCount: number;
  mexicoTotal: number;
  costaCount: number;
  costaTotal: number;
  totalCount: number;
  totalPossible: number;
  pct: number;
} {
  const valleIds = new Set(tilesFor('valle').filter((t) => BUYABLE_TYPES.has(t.type)).map((t) => t.id));
  const mexicoIds = new Set(tilesFor('mexico').filter((t) => BUYABLE_TYPES.has(t.type)).map((t) => t.id));
  const costaIds = new Set(tilesFor('costa').filter((t) => BUYABLE_TYPES.has(t.type)).map((t) => t.id));
  const collected = profile.collectedProperties ?? { valle: [], mexico: [], costa: [] };
  const valleCount = collected.valle.filter((id) => valleIds.has(id)).length;
  const mexicoCount = collected.mexico.filter((id) => mexicoIds.has(id)).length;
  const costaCount = (collected.costa ?? []).filter((id) => costaIds.has(id)).length;
  const valleTotal = valleIds.size;
  const mexicoTotal = mexicoIds.size;
  const costaTotal = costaIds.size;
  const totalCount = valleCount + mexicoCount + costaCount;
  const totalPossible = valleTotal + mexicoTotal + costaTotal;
  const pct = totalPossible > 0 ? Math.round((totalCount / totalPossible) * 100) : 0;
  return { valleCount, valleTotal, mexicoCount, mexicoTotal, costaCount, costaTotal, totalCount, totalPossible, pct };
}

export function recordRivalMatchResult(
  profile: PlayerProfile,
  avatarId: string,
  playerWon: boolean,
): PlayerProfile {
  const mem = { ...(profile.rivalMemory ?? {}) };
  const prev = mem[avatarId] ?? { winsAgainst: 0, lossesAgainst: 0 };
  mem[avatarId] = {
    winsAgainst: prev.winsAgainst + (playerWon ? 1 : 0),
    lossesAgainst: prev.lossesAgainst + (playerWon ? 0 : 1),
  };
  return { ...profile, rivalMemory: mem };
}

export function getNextUnlock(profile: PlayerProfile): {
  xpToNextLevel: number;
  nextLevel: number;
  rewardLabel: string | null;
  seedsNeeded: number;
  summary: string;
} {
  const lvl = getLevelFromXp(profile.xp);
  const xpToNextLevel = Math.max(0, lvl.nextLevelXp - lvl.currentXp);
  const nextLevel = lvl.level + 1;

  const candidates: Array<{ label: string; seeds: number }> = [
    ...DICE.map((d) => ({ label: `Dado ${d.name}`, seeds: d.seeds })),
    ...FRAMES.map((f) => ({ label: `Marco ${f.name}`, seeds: f.seeds })),
    ...BOARD_THEMES.map((t) => ({ label: `Tema ${t.name}`, seeds: t.seeds })),
    ...EFFECTS.map((e) => ({ label: `Efecto ${e.name}`, seeds: e.seeds })),
    ...AVATARS.filter((a) => Boolean(a.unlockSeeds)).map((a) => ({ label: `Vecino ${a.name}`, seeds: a.unlockSeeds! })),
  ]
    .filter((c) => c.seeds > profile.seeds)
    .sort((a, b) => a.seeds - b.seeds);

  const next = candidates[0] ?? null;
  const seedsNeeded = next ? next.seeds - profile.seeds : 0;
  const summary = next
    ? `Te faltan ${xpToNextLevel} XP para Niv. ${nextLevel} · Próximo: ${next.label} (${seedsNeeded} sem.)`
    : `Te faltan ${xpToNextLevel} XP para Niv. ${nextLevel} · ¡Todo desbloqueado!`;

  return {
    xpToNextLevel,
    nextLevel,
    rewardLabel: next?.label ?? null,
    seedsNeeded,
    summary,
  };
}

export function addSeasonXp(profile: PlayerProfile, amount: number): PlayerProfile {
  const delta = Math.max(0, Math.floor(Number(amount) || 0));
  if (delta <= 0) return profile;
  return {
    ...profile,
    seasonXp: (profile.seasonXp ?? 0) + delta,
    updatedAt: Date.now(),
  };
}

export function buyCosmeticWithSeeds(
  profile: PlayerProfile,
  cosmeticId: string,
  priceSeeds: number,
): { ok: boolean; profile: PlayerProfile; reason?: string } {
  const owned = new Set(profile.ownedCosmetics ?? []);
  if (owned.has(cosmeticId)) {
    return { ok: true, profile };
  }
  const price = Math.max(0, Math.floor(Number(priceSeeds) || 0));
  if (price === 0) {
    owned.add(cosmeticId);
    return {
      ok: true,
      profile: { ...profile, ownedCosmetics: Array.from(owned), updatedAt: Date.now() },
    };
  }
  if (profile.seeds < price) {
    return { ok: false, profile, reason: `Te faltan ${price - profile.seeds} semillas.` };
  }
  owned.add(cosmeticId);
  return {
    ok: true,
    profile: {
      ...profile,
      seeds: profile.seeds - price,
      ownedCosmetics: Array.from(owned),
      updatedAt: Date.now(),
    },
  };
}

export function claimSeasonPassTier(
  profile: PlayerProfile,
  tierLevel: number,
): { ok: boolean; profile: PlayerProfile; rewardLabel?: string; reason?: string } {
  const tier = SEASON_PASS_TIERS.find((t) => t.level === tierLevel);
  if (!tier) return { ok: false, profile, reason: 'Nivel de pase inválido.' };
  const seasonXp = profile.seasonXp ?? 0;
  if (seasonXp < tier.xpRequired) {
    return { ok: false, profile, reason: `Requiere ${tier.xpRequired} XP de temporada.` };
  }
  const claimed = new Set(profile.seasonPassClaimed ?? []);
  if (claimed.has(tierLevel)) {
    return { ok: false, profile, reason: 'Ya reclamaste esta recompensa.' };
  }
  claimed.add(tierLevel);
  const owned = new Set(profile.ownedCosmetics ?? []);
  let bonusSeeds = tier.freeSeeds ?? 0;
  if (tier.freeCosmeticId) {
    if (owned.has(tier.freeCosmeticId)) {
      bonusSeeds += 20;
    } else {
      owned.add(tier.freeCosmeticId);
    }
  }
  return {
    ok: true,
    rewardLabel: tier.freeLabel,
    profile: {
      ...profile,
      seeds: profile.seeds + bonusSeeds,
      ownedCosmetics: Array.from(owned),
      seasonPassClaimed: Array.from(claimed).sort((a, b) => a - b),
      updatedAt: Date.now(),
    },
  };
}

export function mergeCloudProfiles(localRaw: PlayerProfile, remoteRaw: PlayerProfile): PlayerProfile {
  const local = mergeProfile(localRaw);
  const remote = mergeProfile(remoteRaw);
  const newer = (remote.updatedAt ?? 0) > (local.updatedAt ?? 0) ? remote : local;
  const older = newer === remote ? local : remote;

  const unionStr = (a: string[] = [], b: string[] = []) => Array.from(new Set([...a, ...b]));
  const unionNum = (a: number[] = [], b: number[] = []) =>
    Array.from(new Set([...a, ...b])).sort((x, y) => x - y);

  // Merge rival memory keeping the highest count per rival
  const rivalMemory: Record<string, { winsAgainst: number; lossesAgainst: number }> = {};
  const rivalKeys = unionStr(Object.keys(local.rivalMemory ?? {}), Object.keys(remote.rivalMemory ?? {}));
  for (const key of rivalKeys) {
    const lv = local.rivalMemory?.[key] ?? { winsAgainst: 0, lossesAgainst: 0 };
    const rv = remote.rivalMemory?.[key] ?? { winsAgainst: 0, lossesAgainst: 0 };
    rivalMemory[key] = {
      winsAgainst: Math.max(lv.winsAgainst, rv.winsAgainst),
      lossesAgainst: Math.max(lv.lossesAgainst, rv.lossesAgainst),
    };
  }

  // Merge daily missions (keep newest date; if same date, take max progress and union claimed)
  let dailyMissions = local.dailyMissions;
  if (remote.dailyMissions.date > local.dailyMissions.date) {
    dailyMissions = remote.dailyMissions;
  } else if (remote.dailyMissions.date === local.dailyMissions.date) {
    const progress: Record<string, number> = {};
    for (const k of unionStr(Object.keys(local.dailyMissions.progress), Object.keys(remote.dailyMissions.progress))) {
      progress[k] = Math.max(local.dailyMissions.progress[k] ?? 0, remote.dailyMissions.progress[k] ?? 0);
    }
    dailyMissions = {
      date: local.dailyMissions.date,
      progress,
      claimed: unionStr(local.dailyMissions.claimed, remote.dailyMissions.claimed),
    };
  }

  // Merge weekly missions (same logic)
  const lw = local.weeklyMissions ?? { week: getWeekKey(), progress: {}, claimed: [] };
  const rw = remote.weeklyMissions ?? { week: getWeekKey(), progress: {}, claimed: [] };
  let weeklyMissions = lw;
  if (rw.week > lw.week) {
    weeklyMissions = rw;
  } else if (rw.week === lw.week) {
    const progress: Record<string, number> = {};
    for (const k of unionStr(Object.keys(lw.progress), Object.keys(rw.progress))) {
      progress[k] = Math.max(lw.progress[k] ?? 0, rw.progress[k] ?? 0);
    }
    weeklyMissions = {
      week: lw.week,
      progress,
      claimed: unionStr(lw.claimed, rw.claimed),
    };
  }

  // Merge daily play streak
  const ls = local.dailyPlayStreak ?? { lastDate: '', count: 0, best: 0 };
  const rs = remote.dailyPlayStreak ?? { lastDate: '', count: 0, best: 0 };
  const streakLatest = rs.lastDate > ls.lastDate ? rs : ls;
  const dailyPlayStreak: DailyPlayStreak = {
    lastDate: streakLatest.lastDate,
    count: rs.lastDate === ls.lastDate ? Math.max(ls.count, rs.count) : streakLatest.count,
    best: Math.max(ls.best, rs.best, ls.count, rs.count),
  };

  // Deduplicate and merge match history (newest first, max 20)
  const historyMap = new Map<string, MatchRecord>();
  for (const h of [...(newer.matchHistory ?? []), ...(older.matchHistory ?? [])]) {
    const key = `${h.date}|${h.mode}|${h.map}|${h.netWorth}|${h.rounds}|${h.won ? 1 : 0}`;
    if (!historyMap.has(key)) historyMap.set(key, h);
  }
  const matchHistory = Array.from(historyMap.values())
    .sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0))
    .slice(0, 20);

  return {
    ...newer,
    playerName: newer.playerName || older.playerName || '',
    publicName: newer.publicName || older.publicName || '',
    optInLeaderboard: Boolean(local.optInLeaderboard || remote.optInLeaderboard),
    seeds: Math.max(local.seeds, remote.seeds),
    xp: Math.max(local.xp, remote.xp),
    seasonXp: Math.max(local.seasonXp ?? 0, remote.seasonXp ?? 0),
    gamesPlayed: Math.max(local.gamesPlayed, remote.gamesPlayed),
    wins: Math.max(local.wins, remote.wins),
    bestNetWorth: Math.max(local.bestNetWorth, remote.bestNetWorth),
    currentStreak: Math.max(local.currentStreak, remote.currentStreak),
    bestStreak: Math.max(local.bestStreak, remote.bestStreak),
    dailyBestScore:
      remote.dailyBestDate > local.dailyBestDate
        ? remote.dailyBestScore
        : remote.dailyBestDate < local.dailyBestDate
          ? local.dailyBestScore
          : Math.max(local.dailyBestScore, remote.dailyBestScore),
    dailyBestDate: remote.dailyBestDate > local.dailyBestDate ? remote.dailyBestDate : local.dailyBestDate,
    tutorialSeen: Boolean(local.tutorialSeen || remote.tutorialSeen),
    unlockedAchievements: unionStr(local.unlockedAchievements, remote.unlockedAchievements),
    discoveredSecrets: unionStr(local.discoveredSecrets, remote.discoveredSecrets),
    ownedCosmetics: unionStr(local.ownedCosmetics, remote.ownedCosmetics),
    seasonPassClaimed: unionNum(local.seasonPassClaimed, remote.seasonPassClaimed),
    blockedUsers: unionStr(local.blockedUsers, remote.blockedUsers).slice(0, 100),
    collectedProperties: {
      valle: unionNum(local.collectedProperties?.valle, remote.collectedProperties?.valle),
      mexico: unionNum(local.collectedProperties?.mexico, remote.collectedProperties?.mexico),
    },
    stats: {
      propertiesBought: Math.max(local.stats.propertiesBought, remote.stats.propertiesBought),
      rentCollected: Math.max(local.stats.rentCollected, remote.stats.rentCollected),
      timesPassedStart: Math.max(local.stats.timesPassedStart, remote.stats.timesPassedStart),
      tradesCompleted: Math.max(local.stats.tradesCompleted, remote.stats.tradesCompleted),
      buildsDone: Math.max(local.stats.buildsDone, remote.stats.buildsDone),
      auctionsWon: Math.max(local.stats.auctionsWon, remote.stats.auctionsWon),
      jailEscapes: Math.max(local.stats.jailEscapes ?? 0, remote.stats.jailEscapes ?? 0),
      jackpotsWon: Math.max(local.stats.jackpotsWon ?? 0, remote.stats.jackpotsWon ?? 0),
    },
    dailyMissions,
    weeklyMissions,
    dailyPlayStreak,
    matchHistory,
    rivalMemory,
    rivalChallengeLevel: Math.max(local.rivalChallengeLevel ?? 0, remote.rivalChallengeLevel ?? 0),
    updatedAt: Math.max(local.updatedAt ?? 0, remote.updatedAt ?? 0, Date.now()),
  };
}


