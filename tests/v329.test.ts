import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderRichMapSelectorHtml } from '../src/client/ui/lobby';
import { APP_VERSION } from '../src/shared/version';

describe('Selector visual unificado de 3 mapas y menú claro v3.29.0', () => {
  it('mantiene una versión semver válida', () => {
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('renderiza los 3 mapas con vista previa SVG y sinopsis usando renderRichMapSelectorHtml', () => {
    const html = renderRichMapSelectorHtml('costa', 'data-co-map');
    expect(html).toContain('Valle del Agave');
    expect(html).toContain('Barrio del Comal');
    expect(html).toContain('Puerto Brisa');
    expect(html).toContain('data-co-map="costa"');
    expect(html).toContain('hmb-synopsis');
    expect(html).toContain('<svg');
  });

  it('usa el selector unificado en Crear partida online y En este dispositivo', () => {
    const hub = readFileSync(new URL('../src/client/ui/hubModals.ts', import.meta.url), 'utf8');
    expect(hub).toContain("renderRichMapSelectorHtml(map, 'data-co-map')");
    expect(hub).toContain("mapId === 'costa' ? 'Puerto Brisa'");

    const lobby = readFileSync(new URL('../src/client/ui/lobby.ts', import.meta.url), 'utf8');
    expect(lobby).toContain("renderRichMapSelectorHtml(opts.map, 'data-fh-map')");
    const menuFlow = readFileSync(new URL('../src/client/ui/menuFlow.ts', import.meta.url), 'utf8');
    expect(menuFlow).toContain('Partida online');
    expect(menuFlow).toContain('En este dispositivo');
    expect(menuFlow).toContain('Jugar solo');
  });

  it('mantiene la sinopsis visible en móvil 390px', () => {
    const css = readFileSync(new URL('../src/client/style.css', import.meta.url), 'utf8');
    expect(css).toContain('.rich-map-selector');
    expect(css).toContain('display: block !important;');
  });
});
