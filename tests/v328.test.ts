import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MAP_CATALOG, TILES, tilesFor } from '../src/shared/board';
import { addOrReconnectPlayer, createInitialState } from '../src/shared/engine';
import { sceneFor } from '../src/client/score';
import { renderMapPreviewSvg } from '../src/client/ui/lobby';
import { APP_VERSION } from '../src/shared/version';

describe('Nuevo mapa Puerto Brisa (costa) y selector visual v3.28.0', () => {
  it('mantiene una versión semver válida', () => {
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('expone 3 mapas completos en MAP_CATALOG con sinopsis y metadatos', () => {
    expect(MAP_CATALOG.map((m) => m.id)).toEqual(['valle', 'mexico', 'costa', 'sierra', 'desierto']);
    for (const m of MAP_CATALOG) {
      expect(m.name.length).toBeGreaterThan(3);
      expect(m.synopsis.length).toBeGreaterThan(10);
      expect(m.vibe.length).toBeGreaterThan(3);
      expect(m.pace.length).toBeGreaterThan(3);
    }
  });

  it('mantiene balance idéntico y nombres propios en Puerto Brisa (40 casillas, 28 comprables)', () => {
    const costa = tilesFor('costa');
    expect(costa).toHaveLength(40);
    expect(costa.filter((t) => t.price).length).toBe(28);
    expect(costa.map((t) => t.price)).toEqual(TILES.map((t) => t.price));
    expect(costa[0].name).toBe('Malecón Salida');
    expect(costa[39].name).toBe('Gran Puerto El Faro Real');
  });

  it('activa el mapa costa en engine y su tema musical brisa_del_puerto', () => {
    const base = createInitialState('COSTA', Math.random, { map: 'costa' });
    expect(base.config.map).toBe('costa');
    const joined = addOrReconnectPlayer(base, { name: 'Ana', avatar: 'fox' }).state;
    joined.turnOrder = [joined.players[0].id];
    joined.phase = 'rolling';
    expect(sceneFor(joined, joined.players[0].id).themeId).toBe('brisa_del_puerto');
  });

  it('genera vistas previas SVG distintas para los 3 mapas y tema costa en CSS', () => {
    const valleSvg = renderMapPreviewSvg('valle');
    const mexicoSvg = renderMapPreviewSvg('mexico');
    const costaSvg = renderMapPreviewSvg('costa');
    expect(costaSvg).toContain('<svg');
    expect(costaSvg).not.toBe(valleSvg);
    expect(costaSvg).not.toBe(mexicoSvg);
    const css = readFileSync(new URL('../src/client/style.css', import.meta.url), 'utf8');
    expect(css).toContain("html[data-map='costa']");
  });
});
