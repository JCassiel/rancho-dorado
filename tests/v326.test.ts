import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APP_VERSION } from '../src/shared/version';

describe('Calidad general v3.26.0', () => {
  it('mantiene la versión 3.26.0', () => {
    expect(APP_VERSION).toBe('3.26.0');
  });

  it('agiliza el ritmo de bots sin esperas muertas', () => {
    const src = readFileSync(new URL('../src/client/localController.ts', import.meta.url), 'utf8');
    expect(src).toContain('this.fastMode ? (auction ? 160 : 200) : (auction ? 420 : 520)');
  });

  it('evita textos truncados en nombres/Saldo y ajusta el menú 1280x800', () => {
    const css = readFileSync(new URL('../src/client/style.css', import.meta.url), 'utf8');
    expect(css).toContain('text-overflow: clip !important;');
    expect(css).toContain('.buy-meta');
    expect(css).toContain('@media (min-width: 900px) and (max-height: 860px)');
    expect(css).toContain('var(--ease-out-expo');
  });
});
