import { describe, expect, it } from 'vitest';
import { APP_VERSION } from '../src/shared/version';
import { MODE_DESCRIPTIONS } from '../src/shared/content';
import { createDefaultConfig } from '../src/shared/engine';
import { createInitialMenuFlow, renderMenuFlowHtml } from '../src/client/ui/menuFlow';

describe('v3.45.0 — menú maestro-detalle de los 13 modos', () => {
  it('mantiene APP_VERSION en 3.45.0', () => {
    expect(APP_VERSION).toBe('3.45.0');
  });

  it('los 13 modos tienen ficha completa y coinciden con createDefaultConfig', () => {
    expect(MODE_DESCRIPTIONS).toHaveLength(13);
    for (const m of MODE_DESCRIPTIONS) {
      expect(m.objective.length).toBeGreaterThan(8);
      expect(m.startingMoneyLabel.length).toBeGreaterThan(2);
      expect(m.roundsLabel.length).toBeGreaterThan(3);
      expect(m.specialRules.length).toBeGreaterThanOrEqual(2);
      expect(m.recommendedPlayers.length).toBeGreaterThan(3);
      expect(m.difficultyLabel.length).toBeGreaterThan(3);

      if (!m.isOnlineOnly) {
        const cfg = createDefaultConfig({ mode: m.id });
        if (m.preset.startingMoney !== undefined) {
          expect(cfg.startingMoney).toBe(m.preset.startingMoney);
        }
        if (m.preset.maxRounds !== undefined) {
          expect(cfg.maxRounds).toBe(m.preset.maxRounds);
        }
      }
    }
  });

  it('renderiza listbox accesible, panel de detalle completo y CTA Seleccionar', () => {
    const flow = { ...createInitialMenuFlow('valle'), step: 'rules' as const, playBranch: 'solo' as const };
    const html = renderMenuFlowHtml({
      flow,
      map: 'valle',
      name: 'Cassiel',
      avatar: 'fox',
      profile: {
        xp: 0, seeds: 10, unlockedAchievements: [], dailyMissions: { date: '2027-01-01', missions: [] },
        stats: { propertiesBought: 0, rentCollected: 0, timesPassedStart: 0, tradesCompleted: 0, buildsDone: 0, auctionsWon: 0 },
        collectedTiles: [], discoveredSecrets: [], history: [],
        settings: {
          vibrate: true, masterVolume: 1, musicVolume: 0.5, sfxVolume: 0.7, muted: false,
          quality: 'auto', shadows: true, reducedMotion: false, highContrast: false, colorblind: false, fastAnimations: false, cameraMode: 'follow',
        },
        selectedDice: 0, selectedFrame: 0, boardTheme: 0, unlockedCosmetics: [], rivalMemory: {},
        streak: { count: 1, best: 1, lastDate: '2027-01-01' },
      } as never,
      selectedMode: 'auction_blitz',
      botCount: 2,
      botDifficulty: 'medium',
      localPlayers: [],
      localCount: 2,
      onlineRoomIsPublic: false,
      onlineMaxPlayers: 4,
      houseRules: {},
      genderFilter: 'all',
      compareIds: [],
    } as never);
    expect(html).toContain('role="listbox"');
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('mf-mode-specs');
    expect(html).toContain('mf-mode-rules-list');
    expect(html).toContain('Seleccionar «Subasta Bravía» →');
  });
});
