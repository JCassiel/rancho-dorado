import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { APP_VERSION } from '../src/shared/version';

const read = (p: string) => readFileSync(resolve(process.cwd(), p), 'utf8');

describe('v3.37.0 — Scroll suave y sin solapes en Reglas y pasos móviles', () => {
  it('mantiene APP_VERSION en 3.37.0', () => {
    expect(APP_VERSION).toBe('3.37.0');
  });

  it('convierte .mf-rules-layout en columna con scroll vertical sin solapar en móvil', () => {
    const css = read('src/client/style.css');
    expect(css).toContain('@media (max-width: 899px)');
    expect(css).toContain('.mf-step-rules .mf-rules-layout');
    expect(css).toContain('overflow-y: auto;');
    expect(css).toContain('overscroll-behavior: contain;');
    expect(css).toContain('flex: 0 0 auto;');
    expect(css).toContain('min-height: auto;');
  });

  it('protege también el scroll en otros pasos móviles (party, mapa, modo, resumen)', () => {
    const css = read('src/client/style.css');
    expect(css).toContain('.mf-step-character .mf-party-layout');
    expect(css).toContain('.mf-step-map .mf-map-layout');
    expect(css).toContain('.mf-step-mode,');
    expect(css).toContain('.mf-step-summary {');
  });
});
