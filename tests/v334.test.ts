import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createDefaultProfile } from '../src/client/progression';
import { bar, menu } from '../src/client/score';
import { createInitialMenuFlow, renderMenuFlowHtml, type MenuFlowOptions } from '../src/client/ui/menuFlow';
import { MODE_DESCRIPTIONS } from '../src/shared/content';
import { roster } from '../src/shared/board';
import { APP_VERSION } from '../src/shared/version';
import { validConfig } from '../src/worker/protocol';

function baseOpts(overrides: Partial<MenuFlowOptions> = {}): MenuFlowOptions {
  const map = overrides.map ?? 'valle';
  return {
    map,
    name: 'Cassiel',
    avatar: 'fox',
    selectedMode: 'solo_bots',
    sharedHumanCount: 2,
    sharedBotCount: 0,
    sharedPlayers: [
      { name: 'Ana', avatar: 'fox' },
      { name: 'Luis', avatar: 'cow' },
    ],
    botCount: 2,
    botDifficulty: 'medium',
    joinCode: '',
    onlineRoomIsPublic: false,
    onlineMaxPlayers: 6,
    onlineInitialBots: 0,
    busy: false,
    profile: createDefaultProfile(),
    muted: false,
    claimableCount: 1,
    passClaimableCount: 2,
    flow: createInitialMenuFlow(map),
    ...overrides,
  };
}

describe('v3.34.0 — Flujo de menús encadenados y música por capas', () => {
  it('mantiene APP_VERSION semver válida y acepta Puerto Brisa en validConfig', () => {
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
    expect(validConfig({ map: 'costa' })).toBe(true);
    expect(validConfig({ map: 'valle' })).toBe(true);
    expect(validConfig({ map: 'mexico' })).toBe(true);
  });

  it('renderiza la pantalla de título viva con Continuar opcional y dock lateral discreto', () => {
    const html = renderMenuFlowHtml(baseOpts({ savedRound: 4 }));
    expect(html).toContain('data-mf-step="title"');
    expect(html).toContain('¡Jugar!');
    expect(html).toContain('Continuar · Ronda 4');
    expect(html).toContain('mf-parade-orbit');
    expect(html).toContain('id="dock-profile"');
    expect(html).toContain('id="dock-shop"');
    expect(html).toContain('id="dock-missions"');
    expect(html).toContain('id="dock-album"');
    expect(html).toContain('id="dock-leaderboard"');
  });

  it('renderiza los pasos Modo, Personaje (19 + filtros + local), Mapa (3), Reglas (11) y Resumen', () => {
    const modeHtml = renderMenuFlowHtml(baseOpts({ flow: { ...createInitialMenuFlow('valle'), step: 'mode' } }));
    expect(modeHtml).toContain('Jugar solo');
    expect(modeHtml).toContain('En este dispositivo');
    expect(modeHtml).toContain('Partida online');
    expect(modeHtml).toContain('Unirse con código');

    const charHtml = renderMenuFlowHtml(baseOpts({ flow: { ...createInitialMenuFlow('valle'), step: 'character' } }));
    const totalChars = roster('valle').length;
    expect(totalChars).toBe(19);
    expect(charHtml).toContain(`Todos (${totalChars})`);
    expect(charHtml).toContain('Mujer (');
    expect(charHtml).toContain('Hombre (');
    expect(charHtml).toContain('data-mf-compare=');

    const localCountHtml = renderMenuFlowHtml(baseOpts({
      flow: { ...createInitialMenuFlow('valle'), step: 'character', playBranch: 'local', localSubstep: 'count' },
    }));
    expect(localCountHtml).toContain('¿Cuántos juegan aquí?');
    expect(localCountHtml).toContain('data-mf-local-count="6"');

    const mapHtml = renderMenuFlowHtml(baseOpts({
      map: 'costa',
      flow: { ...createInitialMenuFlow('costa'), step: 'map', focusedMap: 'costa' },
    }));
    expect(mapHtml).toContain('Valle del Agave');
    expect(mapHtml).toContain('Barrio del Comal');
    expect(mapHtml).toContain('Puerto Brisa');
    expect(mapHtml).toContain('data-focus-map="costa"');

    const rulesHtml = renderMenuFlowHtml(baseOpts({ flow: { ...createInitialMenuFlow('valle'), step: 'rules' } }));
    for (const m of MODE_DESCRIPTIONS.filter((x) => !x.isOnlineOnly)) {
      expect(rulesHtml).toContain(`data-mf-rule-mode="${m.id}"`);
    }
    expect(rulesHtml).toContain('Paquete Pro');

    const summaryHtml = renderMenuFlowHtml(baseOpts({ flow: { ...createInitialMenuFlow('valle'), step: 'summary' } }));
    expect(summaryHtml).toContain('data-mf-jump="mode"');
    expect(summaryHtml).toContain('data-mf-jump="character"');
    expect(summaryHtml).toContain('data-mf-jump="map"');
    expect(summaryHtml).toContain('data-mf-jump="rules"');
    expect(summaryHtml).toContain('id="btn-mf-launch"');
  });

  it('genera música de menú original por capas y con variación temática por mapa', () => {
    const titleBar = bar(menu('classic', false, false, 'title'), 0);
    const modeBar = bar(menu('classic', false, false, 'mode'), 0);
    const charBar = bar(menu('classic', false, false, 'character'), 0);
    const valleBar = bar(menu('classic', false, false, 'map'), 0);
    const barrioBar = bar(menu('classic', true, false, 'map'), 0);
    const costaBar = bar(menu('classic', false, true, 'map'), 0);

    expect(titleBar.seconds).toBeGreaterThan(1);
    expect(modeBar.notes.length).toBeGreaterThan(titleBar.notes.length);
    expect(charBar.notes.length).toBeGreaterThanOrEqual(modeBar.notes.length);
    expect(valleBar).not.toEqual(barrioBar);
    expect(valleBar).not.toEqual(costaBar);
    expect(barrioBar).not.toEqual(costaBar);
    expect(bar(menu('classic', false, false, 'title'), 7).notes[0].midi).toBe(36);
  });

  it('incluye reglas CSS de viewport sin scroll, transiciones, tema oscuro y reducir movimiento', () => {
    const css = readFileSync(new URL('../src/client/style.css', import.meta.url), 'utf8');
    expect(css).toContain('.mf-viewport');
    expect(css).toContain('@keyframes mf-enter-forward');
    expect(css).toContain("[data-theme='dark'] .mf-viewport");
    expect(css).toContain("[data-reduced-motion='true'] .mf-viewport");
  });
});
