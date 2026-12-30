import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APP_VERSION } from '../src/shared/version';

describe('Ronda 2 de pulido v3.20.0', () => {
  it('mantiene una versión semver válida', () => {
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('define tokens de movimiento, identidad por mapa y celebración de logros en CSS', () => {
    const css = readFileSync(new URL('../src/client/style.css', import.meta.url), 'utf8');
    expect(css).toContain('--ease-spring:');
    expect(css).toContain("html[data-map='mexico']");
    expect(css).toContain("html[data-map='valle']");
    expect(css).toContain('mb-ach-pop');
    expect(css).toContain('mb-shimmer');
    expect(css).toContain('padding-right: 48px;');
    expect(css).toContain('padding-bottom: 96px;');
  });

  it('sincroniza data-map, celebra logros con sonido y mejora el feedback al copiar código', () => {
    const main = readFileSync(new URL('../src/client/main.ts', import.meta.url), 'utf8');
    expect(main).toContain('document.documentElement.dataset.map = map;');
    expect(main).toContain("else if (tone === 'achievement') audio.playCoinGain();");
    expect(main).toContain('¡Código copiado! Compártelo con tus amigos');
  });
});
