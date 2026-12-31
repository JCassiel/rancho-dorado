import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createDefaultProfile } from '../src/client/progression';
import { createInitialMenuFlow, getModeAudience, renderMenuFlowHtml, renderModeSceneSvg } from '../src/client/ui/menuFlow';
import { MODE_DESCRIPTIONS } from '../src/shared/content';
import { APP_VERSION } from '../src/shared/version';

describe('v3.35.0 — Vista previa 3D real de mapas, diorama visual de reglas y escritorio ancho', () => {
  it('mantiene APP_VERSION en formato semver', () => {
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('genera mini escena SVG y frase "Ideal" para los 11 modos', () => {
    for (const m of MODE_DESCRIPTIONS) {
      const svg = renderModeSceneSvg(m.id);
      const aud = getModeAudience(m.id);
      expect(svg).toContain('<svg');
      expect(svg).toContain('mf-diorama-svg');
      expect(aud.length).toBeGreaterThan(5);
    }
  });

  it('renderiza escenario 3D en vivo para los 3 mapas y diorama visual en reglas', () => {
    const mapHtml = renderMenuFlowHtml({
      map: 'costa',
      name: 'Cassiel',
      avatar: 'fox',
      selectedMode: 'classic',
      sharedHumanCount: 2,
      sharedBotCount: 0,
      sharedPlayers: [],
      botCount: 2,
      botDifficulty: 'medium',
      joinCode: '',
      onlineRoomIsPublic: false,
      onlineMaxPlayers: 6,
      onlineInitialBots: 0,
      busy: false,
      profile: createDefaultProfile(),
      muted: false,
      claimableCount: 0,
      passClaimableCount: 0,
      flow: { ...createInitialMenuFlow('costa'), step: 'map', focusedMap: 'costa' },
    });
    expect(mapHtml).toContain('mf-map-stage-3d');
    expect(mapHtml).toContain('mf-map-fade-veil');
    expect(mapHtml).toContain('data-map-preview="costa"');
    expect(mapHtml).toContain('Valle del Agave');
    expect(mapHtml).toContain('Barrio del Comal');
    expect(mapHtml).toContain('Puerto Brisa');

    const rulesHtml = renderMenuFlowHtml({
      map: 'valle',
      name: 'Cassiel',
      avatar: 'fox',
      selectedMode: 'duel',
      sharedHumanCount: 2,
      sharedBotCount: 0,
      sharedPlayers: [],
      botCount: 2,
      botDifficulty: 'medium',
      joinCode: '',
      onlineRoomIsPublic: false,
      onlineMaxPlayers: 6,
      onlineInitialBots: 0,
      busy: false,
      profile: createDefaultProfile(),
      muted: false,
      claimableCount: 0,
      passClaimableCount: 0,
      flow: { ...createInitialMenuFlow('valle'), step: 'rules' },
    });
    expect(rulesHtml).toContain('mf-rule-diorama');
    expect(rulesHtml).toContain('Ideal:');
    expect(rulesHtml).toContain('mf-diorama-svg');
  });

  it('incluye reglas CSS para 3D map stage, diorama, focus-visible y burst confetti', () => {
    const css = readFileSync(new URL('../src/client/style.css', import.meta.url), 'utf8');
    expect(css).toContain('.mf-map-stage-3d');
    expect(css).toContain('.mf-rule-diorama');
    expect(css).toContain(':focus-visible');
    expect(css).toContain('.mf-burst-confetti');
  });
});
