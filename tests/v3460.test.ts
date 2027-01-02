import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APP_VERSION } from '../src/shared/version';

describe('v3.46.0 — carrusel táctil, rig 3D de personajes y detalle compacto', () => {
  it('mantiene APP_VERSION en 3.46.0', () => {
    expect(APP_VERSION).toBe('3.46.0');
  });

  it('corrige regresión de torsoGear y pivote de hombros en CharacterRig', () => {
    const chars = readFileSync(new URL('../src/client/scene3d/characters.ts', import.meta.url), 'utf8');
    expect(chars).toContain('const torsoGear = gear.bake();');
    expect(chars).not.toContain('this.bodyPivot.children.at(-1)');
    expect(chars).toContain('armGeo.translate(0, -0.09, 0);');
    expect(chars).toContain('this.leftArm.rotation.set(0, 0, -0.22);');
    expect(chars).toContain('this.rightArm.rotation.set(0, 0, 0.22);');
    expect(chars).toContain('this.bodyPivot.scale.set(1, 1, 1);');
  });

  it('carrusel de modos incluye flechas, puntos indicadores y overflow-x auto con especificidad ganadora', () => {
    const menu = readFileSync(new URL('../src/client/ui/menuFlow.ts', import.meta.url), 'utf8');
    const css = readFileSync(new URL('../src/client/style.css', import.meta.url), 'utf8');
    expect(menu).toContain('id="btn-mf-mode-prev"');
    expect(menu).toContain('id="btn-mf-mode-next"');
    expect(menu).toContain('data-mf-mode-dot');
    expect(css).toContain('overflow-x: auto !important;');
    expect(css).toContain('scroll-snap-type: x mandatory;');
    expect(css).toContain('touch-action: pan-x pan-y;');
  });
});
