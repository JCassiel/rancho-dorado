import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APP_VERSION } from '../src/shared/version';

describe('Rediseño panel derecho horizontal v3.23.0', () => {
  it('mantiene una versión semver válida', () => {
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('estructura últimas jugadas con encabezado, contador e iconos por tipo', () => {
    const main = readFileSync(new URL('../src/client/main.ts', import.meta.url), 'utf8');
    expect(main).toContain('lp-head');
    expect(main).toContain('lp-count');
    expect(main).toContain('lp-list');
    expect(main).toContain('lp-item');
    expect(main).toContain('lp-empty');
  });

  it('usa lista uniforme en una columna, brillo de turno y respeto a reducir movimiento', () => {
    const css = readFileSync(new URL('../src/client/style.css', import.meta.url), 'utf8');
    expect(css).toContain('flex-direction: column !important;');
    expect(css).toContain('mb-turn-glow');
    expect(css).toContain('mb-lp-in');
    expect(css).toContain("[data-reduced-motion='true'] .dvr-card.is-turn");
    expect(css).toContain("[data-theme='dark'] .hud-worth");
    expect(css).toContain('body:has(.lobby-bottom-nav) main');
    expect(css).toContain('.dock-nav-bar');
    expect(css).toContain('width: 100% !important;');
  });
});
