import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APP_VERSION } from '../src/shared/version';

describe('Optimización desktop horizontal v3.21.0', () => {
  it('mantiene una versión semver válida', () => {
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('agrega atajos de teclado y barra discreta de ayuda en escritorio', () => {
    const main = readFileSync(new URL('../src/client/main.ts', import.meta.url), 'utf8');
    expect(main).toContain('desktop-kbd-hints');
    expect(main).toContain("e.key === 'Escape' && activeModal");
    expect(main).toContain("e.code === 'Space' || e.key === ' '");
    expect(main).toContain("key === 'c' || key === 'b'");
    expect(main).toContain("key === 'p'");
    expect(main).toContain("key === 'm'");
  });

  it('aisla el scroll de paneles y adapta layout para 1280x800 y 1920x1080', () => {
    const css = readFileSync(new URL('../src/client/style.css', import.meta.url), 'utf8');
    expect(css).toContain('.desktop-kbd-hints');
    expect(css).toContain('overscroll-behavior: contain;');
    expect(css).toContain('@media (min-width: 1440px)');
    expect(css).toContain("[data-theme='dark'] .desktop-kbd-hints");
  });
});
