import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APP_VERSION } from '../src/shared/version';

describe('Panel 2x2 legible y centro vivo con NPCs chibis v3.24.0', () => {
  it('mantiene una versión semver válida', () => {
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('agrega NPCs chibis animados y ondas de fuente respetando reducir movimiento', () => {
    const src = readFileSync(new URL('../src/client/scene3d/villagers.ts', import.meta.url), 'utf8');
    expect(src).toContain('createChibiNpc');
    expect(src).toContain('this.chibis');
    expect(src).toContain('this.fountainCrests');
    expect(src).toContain('if (!reducedMotion)');
  });

  it('usa cuadrícula 2x2 y paleta cálida/carbón legible en escritorio', () => {
    const css = readFileSync(new URL('../src/client/style.css', import.meta.url), 'utf8');
    expect(css).toContain('grid-template-columns: repeat(2, minmax(0, 1fr)) !important;');
    expect(css).toContain('#f6efe2');
    expect(css).toContain('#fffdf8');
    expect(css).toContain('#1c1917');
    expect(css).toContain('#hud-layer');
    expect(css).toContain('#ece2cf');
    expect(css).toContain('#141210');
    expect(css).toContain('.dock-nav-bar .dock-nav-btn');
  });
});
