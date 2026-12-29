import { afterEach, describe, expect, it, vi } from 'vitest';
import { AVATARS } from '../src/shared/board';
import {
  applyAccessibilitySettings,
  BOARD_THEMES,
  claimWeeklyMissionReward,
  createDefaultProfile,
  DICE,
  EFFECTS,
  exportProfileCode,
  FRAMES,
  importProfileCode,
  isAvatarUnlocked,
  loadProfile,
  PROFILE_STORAGE_KEY,
  recordWeeklyMissionProgress,
  resetWeeklyMissionsIfNeeded,
  saveProfile,
  touchDailyPlayStreak,
} from '../src/client/progression';

describe('Progreso persistente', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('conserva el perfil heredado y prepara el registro de descubrimientos', () => {
    const values = new Map<string, string>([
      [PROFILE_STORAGE_KEY, JSON.stringify({
        xp: 420,
        unlockedAchievements: ['first_buy'],
        stats: { propertiesBought: 4 },
        settings: { muted: true },
      })],
    ]);
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    });

    const profile = loadProfile();
    expect(PROFILE_STORAGE_KEY).toBe('rancho_dorado_profile_v2');
    expect(profile.xp).toBe(420);
    expect(profile.unlockedAchievements).toEqual(['first_buy']);
    expect(profile.stats.propertiesBought).toBe(4);
    expect(profile.settings.muted).toBe(true);
    expect(profile.discoveredSecrets).toEqual([]);
    expect(profile.frame).toBe(0);
    expect(profile.boardTheme).toBe(0);
    expect(DICE).toHaveLength(11);
    expect(FRAMES).toHaveLength(8);
    expect(BOARD_THEMES).toHaveLength(8);
    expect(BOARD_THEMES.some((t) => t.id === 'rainy_season')).toBe(true);
    expect(BOARD_THEMES.some((t) => t.id === 'cempasuchil')).toBe(true);
    expect(profile.settings.fastAnimations).toBe(false);
    expect(EFFECTS).toHaveLength(5);

    profile.discoveredSecrets.push('arroyo_cantor');
    profile.frame = 2;
    profile.boardTheme = 1;
    saveProfile(profile);
    const saved = JSON.parse(values.get(PROFILE_STORAGE_KEY)!);
    expect(saved.discoveredSecrets).toEqual(['arroyo_cantor']);
    expect(saved.frame).toBe(2);
    expect(saved.boardTheme).toBe(1);
  });

  it('exporta e importa códigos RB1 válidos y rechaza códigos corruptos', () => {
    const p = createDefaultProfile();
    p.playerName = 'Cassiel';
    p.seeds = 42;
    p.xp = 600;
    p.equippedEffect = 2;
    p.equippedTitle = 'fugitivo';
    const code = exportProfileCode(p);
    expect(code.startsWith('RB1-')).toBe(true);

    const restored = importProfileCode(code);
    expect(restored).not.toBeNull();
    expect(restored!.playerName).toBe('Cassiel');
    expect(restored!.seeds).toBe(42);
    expect(restored!.xp).toBe(600);
    expect(restored!.equippedEffect).toBe(2);
    expect(restored!.equippedTitle).toBe('fugitivo');
    expect(importProfileCode('INVALIDO')).toBeNull();
    expect(importProfileCode('RB1-@@@')).toBeNull();
  });

  it('calcula racha diaria de juego de forma idempotente y consecutiva', () => {
    const base = createDefaultProfile();
    const d1 = touchDailyPlayStreak(base, '2026-12-20');
    expect(d1.rewarded).toBe(true);
    expect(d1.profile.dailyPlayStreak?.count).toBe(1);
    expect(d1.bonusSeeds).toBeGreaterThan(0);

    const sameDay = touchDailyPlayStreak(d1.profile, '2026-12-20');
    expect(sameDay.rewarded).toBe(false);
    expect(sameDay.bonusSeeds).toBe(0);
    expect(sameDay.profile.seeds).toBe(d1.profile.seeds);

    const d2 = touchDailyPlayStreak(d1.profile, '2026-12-21');
    expect(d2.rewarded).toBe(true);
    expect(d2.profile.dailyPlayStreak?.count).toBe(2);
    expect(d2.profile.dailyPlayStreak?.best).toBe(2);

    const broken = touchDailyPlayStreak(d2.profile, '2026-12-25');
    expect(broken.profile.dailyPlayStreak?.count).toBe(1);
    expect(broken.profile.dailyPlayStreak?.best).toBe(2);
  });

  it('gestiona misiones semanales y desbloqueo de avatares', () => {
    let p = resetWeeklyMissionsIfNeeded(createDefaultProfile(), '2026-W52');
    p = recordWeeklyMissionProgress(p, 'w_buy_10', 4);
    expect(p.weeklyMissions?.progress.w_buy_10).toBe(4);
    const beforeXp = p.xp;
    const beforeSeeds = p.seeds;
    p = claimWeeklyMissionReward(p, 'w_buy_10', 220, 20);
    expect(p.xp).toBe(beforeXp + 220);
    expect(p.seeds).toBe(beforeSeeds + 20);
    // Double claim is ignored
    p = claimWeeklyMissionReward(p, 'w_buy_10', 220, 20);
    expect(p.xp).toBe(beforeXp + 220);

    const fox = AVATARS.find((a) => a.id === 'fox')!;
    const comisario = AVATARS.find((a) => a.id === 'comisario')!;
    expect(isAvatarUnlocked(fox, p)).toBe(true);
    expect(isAvatarUnlocked(comisario, createDefaultProfile())).toBe(false);
    expect(isAvatarUnlocked(comisario, p)).toBe(true);
  });

  it('aplica data-text-scale en accesibilidad', () => {
    const attrs = new Map<string, string>();
    vi.stubGlobal('document', {
      documentElement: {
        setAttribute: (k: string, v: string) => attrs.set(k, v),
      },
    });
    const p = createDefaultProfile();
    p.settings.textScale = 'xlarge';
    applyAccessibilitySettings(p.settings);
    expect(attrs.get('data-text-scale')).toBe('xlarge');
  });
});
