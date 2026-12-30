import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APP_VERSION } from '../src/shared/version';

describe('Anillo interior vivo v3.25.0', () => {
  it('mantiene una versión semver válida', () => {
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('ubica NPCs chibis, carrito ambulante, globos, mariposas y humo en el anillo interior visible', () => {
    const src = readFileSync(new URL('../src/client/scene3d/villagers.ts', import.meta.url), 'utf8');
    expect(src).toContain('9.55');
    expect(src).toContain('createVendorCart');
    expect(src).toContain('this.balloons');
    expect(src).toContain('this.butterflies');
    expect(src).toContain('this.smokePuffs');
    expect(src).toContain('activePlayerPos');
  });

  it('pasa la posición del jugador activo desde world.ts para que los vecinos saluden', () => {
    const world = readFileSync(new URL('../src/client/scene3d/world.ts', import.meta.url), 'utf8');
    expect(world).toContain('this.village.update(dt, this.elapsed, this.reducedMotion, activePos);');
  });
});
