import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bar, menu } from '../src/client/score';
import { APP_VERSION } from '../src/shared/version';

describe('Pulido total v3.19.0', () => {
  it('mantiene una versión semver válida', () => {
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('diferencia la música del turno propio respecto al turno rival', () => {
    const base = { ...menu('classic', false), mood: 'walk' as const, zone: 2 };
    const mine = bar({ ...base, myTurn: true }, 0);
    const rival = bar({ ...base, myTurn: false }, 0);
    expect(mine).not.toEqual(rival);
    // Own turn should have an extra harp shimmer note on even beats
    const mineHarps = mine.notes.filter((n) => n.voice === 'harp').length;
    const rivalHarps = rival.notes.filter((n) => n.voice === 'harp').length;
    expect(mineHarps).toBeGreaterThanOrEqual(rivalHarps);
    expect(mine.notes.length).toBeGreaterThan(rival.notes.length);
  });

  it('acelera el ritmo de los bots en modo normal y rápido', () => {
    const src = readFileSync(new URL('../src/client/localController.ts', import.meta.url), 'utf8');
    expect(src).toContain('this.fastMode ? (auction ? 220 : 260) : (auction ? 500 : 600)');
  });

  it('respeta reducir movimiento en CSS, dados y crecimiento de estructuras', () => {
    const css = readFileSync(new URL('../src/client/style.css', import.meta.url), 'utf8');
    expect(css).toContain('mb-fade-lift');
    expect(css).toContain('max-width: 420px');
    expect(css).toContain('[data-reduced-motion=\'true\'] .modal-card');
    expect(css).toContain('outline: 2.5px solid #f0a444');

    const dice = readFileSync(new URL('../src/client/scene3d/diceAndEffects.ts', import.meta.url), 'utf8');
    expect(dice).toContain('if (reduced && p < 1)');
    expect(dice).toContain('this.spawnDust(this.diceGroup.position.clone().setY(0.2))');

    const props = readFileSync(new URL('../src/client/scene3d/propertyMeshes.ts', import.meta.url), 'utf8');
    expect(props).toContain('const sxz = reduced ? 1 : Math.max(0.6, 1 + (1 - sy) * 0.18)');
  });
});
