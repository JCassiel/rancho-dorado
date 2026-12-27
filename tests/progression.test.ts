import { afterEach, describe, expect, it, vi } from 'vitest';
import { BOARD_THEMES, DICE, FRAMES, loadProfile, PROFILE_STORAGE_KEY, saveProfile } from '../src/client/progression';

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
    expect(DICE).toHaveLength(6);
    expect(FRAMES).toHaveLength(5);
    expect(BOARD_THEMES).toHaveLength(4);

    profile.discoveredSecrets.push('arroyo_cantor');
    profile.frame = 2;
    profile.boardTheme = 1;
    saveProfile(profile);
    const saved = JSON.parse(values.get(PROFILE_STORAGE_KEY)!);
    expect(saved.discoveredSecrets).toEqual(['arroyo_cantor']);
    expect(saved.frame).toBe(2);
    expect(saved.boardTheme).toBe(1);
  });
});
