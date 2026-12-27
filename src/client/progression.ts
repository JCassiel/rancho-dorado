import { getWeekKey, PLAYER_TITLES } from '../shared/achievements';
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
}

export interface PlayerProfile {
  playerName?: string;
  preferredAvatar?: AvatarId;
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
  stats: ProfileStats;
  dailyMissions: DailyMissionsState;
  weeklyMissions?: WeeklyMissionsState;
  dailyPlayStreak?: DailyPlayStreak;
  matchHistory?: MatchRecord[];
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
      cameraMode: 'overview',
      textScale: 'normal',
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
    settings: {
      ...fallback.settings,
      ...(parsed.settings ?? {}),
      textScale,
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
    [20, 'Leyenda de Rancho Bravío'],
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
];

export const FRAMES = [
  { id: 'classic', name: 'Madera Clásica', seeds: 0, accent: '#683b1e' },
  { id: 'gold', name: 'Espiga Dorada', seeds: 10, accent: '#e8a328' },
  { id: 'talavera', name: 'Talavera Azul', seeds: 20, accent: '#2c588c' },
  { id: 'marigold', name: 'Cempasúchil', seeds: 40, accent: '#e26a1f' },
  { id: 'royal', name: 'Hacienda Real', seeds: 75, accent: '#7d3a8c' },
  { id: 'emerald', name: 'Esmeralda', seeds: 100, accent: '#1F8A65' },
  { id: 'legend', name: 'Leyenda', seeds: 160, accent: '#D49B2A' },
];

export const BOARD_THEMES = [
  { id: 'dawn', name: 'Amanecer Dorado', seeds: 0, bg: '#EFE0C4', sun: '#FFF2D6', swatch: '#e8a328' },
  { id: 'sunset', name: 'Atardecer Agave', seeds: 15, bg: '#F0CFA8', sun: '#FFD59E', swatch: '#d9642b' },
  { id: 'twilight', name: 'Noche de Feria', seeds: 35, bg: '#C7D2E6', sun: '#DCE8FF', swatch: '#455499' },
  { id: 'sierra', name: 'Mañana de Sierra', seeds: 55, bg: '#D9E8D6', sun: '#F2FFE8', swatch: '#3f8b4f' },
  { id: 'fiesta_night', name: 'Noche Mexicana', seeds: 85, bg: '#C5CBE3', sun: '#FFE1B5', swatch: '#8E3B7B' },
  { id: 'golden_estate', name: 'Hacienda Dorada', seeds: 140, bg: '#F4DFB8', sun: '#FFF5D6', swatch: '#C85A2B' },
];

export const EFFECTS = [
  { id: 'classic', name: 'Clásico', seeds: 0, colors: ['#fff399', '#ffce92', '#FFD54F', '#66BB6A', '#42A5F5'] },
  { id: 'gold_sparks', name: 'Chispas de Oro', seeds: 10, colors: ['#FFE066', '#FFB703', '#FFF3B0', '#F4A261'] },
  { id: 'marigold', name: 'Cempasúchil', seeds: 30, colors: ['#FF7B00', '#FFB703', '#FB5607', '#FFDD77'] },
  { id: 'emerald_mist', name: 'Brisa Esmeralda', seeds: 65, colors: ['#2EC4B6', '#52B788', '#95D5B2', '#E9F5DB'] },
  { id: 'royal_fiesta', name: 'Feria Real', seeds: 110, colors: ['#FF4D6D', '#FFD166', '#06D6A0', '#118AB2', '#C77DFF'] },
];
