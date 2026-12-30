import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APP_VERSION } from '../src/shared/version';

describe('Centro de mando derecho y contraste v3.22.0', () => {
  it('mantiene una versión semver válida', () => {
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('muestra miniaturas de propiedades por grupo y etiqueta de turno en tarjetas', () => {
    const main = readFileSync(new URL('../src/client/main.ts', import.meta.url), 'utf8');
    expect(main).toContain('dvr-turn-badge');
    expect(main).toContain('dvr-props');
    expect(main).toContain('dvr-prop-pip');
  });

  it('mejora contraste en modo oscuro para tarjetas, patrimonio y últimas jugadas', () => {
    const css = readFileSync(new URL('../src/client/style.css', import.meta.url), 'utf8');
    expect(css).toContain('[data-theme=\'dark\'] .dvr-card.is-turn');
    expect(css).toContain('[data-theme=\'dark\'] .dvr-card .dvr-stats');
    expect(css).toContain('[data-theme=\'dark\'] .dvr-card .wealth');
    expect(css).toContain('[data-theme=\'dark\'] .latest-plays');
    expect(css).toContain('.dvr-prop-pip.is-mortgaged');
  });
});
