export type GraphicsQuality = 'auto' | 'high' | 'medium' | 'low';
import type { CameraMode } from './scene3d/camera';
export type { CameraMode };

export interface ProfileStats {
  propertiesBought: number;
  rentCollected: number;
  timesPassedStart: number;
  tradesCompleted: number;
  buildsDone: number;
  auctionsWon: number;
}

export interface DailyMissionsState {
  date: string;
  progress: Record<string, number>;
  claimed: string[];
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
}

export interface PlayerProfile {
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
  settings: ProfileSettings;
}

export const PROFILE_STORAGE_KEY = 'rancho_dorado_profile_v2';

export function todayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

export function createDefaultProfile(): PlayerProfile {
  const today = todayDateString();
  return {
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
    },
    dailyMissions: {
      date: today,
      progress: {},
      claimed: [],
    },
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
    },
  };
}

export function loadProfile(): PlayerProfile {
  const fallback = createDefaultProfile();
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const merged: PlayerProfile = {
      ...fallback,
      ...parsed,
      dice: typeof parsed.dice === 'number' && Number.isFinite(parsed.dice) && parsed.dice >= 0 ? Math.min(DICE.length - 1, Math.floor(parsed.dice)) : 0,
      frame: typeof parsed.frame === 'number' && Number.isFinite(parsed.frame) && parsed.frame >= 0 ? Math.min(FRAMES.length - 1, Math.floor(parsed.frame)) : 0,
      boardTheme: typeof parsed.boardTheme === 'number' && Number.isFinite(parsed.boardTheme) && parsed.boardTheme >= 0 ? Math.min(BOARD_THEMES.length - 1, Math.floor(parsed.boardTheme)) : 0,
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
        ? parsed.unlockedAchievements
        : [],
      discoveredSecrets: Array.isArray(parsed.discoveredSecrets)
        ? parsed.discoveredSecrets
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
      settings: {
        ...fallback.settings,
        ...(parsed.settings ?? {}),
      },
    };
    return resetDailyMissionsIfNeeded(merged, todayDateString());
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

export function applyAccessibilitySettings(settings: ProfileSettings): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-contrast', settings.highContrast ? 'high' : 'normal');
  root.setAttribute(
    'data-reduced-motion',
    settings.reducedMotion ? 'true' : 'false',
  );
  root.setAttribute('data-colorblind', settings.colorblind ? 'true' : 'false');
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

export function recordGameStart(p: PlayerProfile): PlayerProfile {
  return {
    ...p,
    gamesPlayed: p.gamesPlayed + 1,
  };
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

export function claimMissionReward(
  p: PlayerProfile,
  missionId: string,
  xpReward: number,
): PlayerProfile {
  const synced = resetDailyMissionsIfNeeded(p, todayDateString());
  if (synced.dailyMissions.claimed.includes(missionId)) return synced;
  return {
    ...synced,
    xp: synced.xp + Math.max(0, xpReward),
    dailyMissions: {
      ...synced.dailyMissions,
      claimed: [...synced.dailyMissions.claimed, missionId],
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


export const DICE = [
  { name: 'Marfil', color: '#ffffff', seeds: 0 },
  { name: 'Menta', color: '#76ffc1', seeds: 5 },
  { name: 'Miel', color: '#ffba41', seeds: 25 },
  { name: 'Lavanda', color: '#c09aff', seeds: 60 },
  { name: 'Coral', color: '#ff7665', seeds: 15 },
  { name: 'Obsidiana', color: '#3b2b4a', seeds: 90 },
];

export const FRAMES = [
  { id: 'classic', name: 'Madera Clásica', seeds: 0, accent: '#683b1e' },
  { id: 'gold', name: 'Espiga Dorada', seeds: 10, accent: '#e8a328' },
  { id: 'talavera', name: 'Talavera Azul', seeds: 20, accent: '#2c588c' },
  { id: 'marigold', name: 'Cempasúchil', seeds: 40, accent: '#e26a1f' },
  { id: 'royal', name: 'Hacienda Real', seeds: 75, accent: '#7d3a8c' },
];

export const BOARD_THEMES = [
  { id: 'dawn', name: 'Amanecer Dorado', seeds: 0, bg: '#EFE0C4', sun: '#FFF2D6', swatch: '#e8a328' },
  { id: 'sunset', name: 'Atardecer Agave', seeds: 15, bg: '#F0CFA8', sun: '#FFD59E', swatch: '#d9642b' },
  { id: 'twilight', name: 'Noche de Feria', seeds: 35, bg: '#C7D2E6', sun: '#DCE8FF', swatch: '#455499' },
  { id: 'sierra', name: 'Mañana de Sierra', seeds: 55, bg: '#D9E8D6', sun: '#F2FFE8', swatch: '#3f8b4f' },
];
