import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bar, menu } from '../src/client/score';
import { createDefaultProfile, getAlbumStats, recordCollectedProperty } from '../src/client/progression';
import { APP_VERSION } from '../src/shared/version';

describe('Identidad 3D completa por mapa y álbum costa v3.30.0', () => {
  it('mantiene una versión semver válida', () => {
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('pasa el MapId completo a RanchEnvironment y VillageCenter', () => {
    const world = readFileSync(new URL('../src/client/scene3d/world.ts', import.meta.url), 'utf8');
    expect(world).toContain('new RanchEnvironment(this.scene, this.opts.map);');
    expect(world).toContain('new VillageCenter(this.maxAnisotropy, this.opts.map);');
  });

  it('construye escenario costero dedicado (faro, veleros, palmeras y marineros) en Puerto Brisa', () => {
    const villagers = readFileSync(new URL('../src/client/scene3d/villagers.ts', import.meta.url), 'utf8');
    expect(villagers).toContain('this.isCosta');
    expect(villagers).toContain('Striped Lighthouse (faro)');
    expect(villagers).toContain('Tiny sailboats in the cove');
    expect(villagers).toContain('Corner palm trees');

    const env = readFileSync(new URL('../src/client/scene3d/environment.ts', import.meta.url), 'utf8');
    expect(env).toContain('this.costa');
    expect(env).toContain('#2998cf');
  });

  it('registra propiedades de Puerto Brisa (costa) en el álbum sin mezclar mapas', () => {
    const base = createDefaultProfile();
    const res = recordCollectedProperty(base, 'costa', 1);
    expect(res.isNew).toBe(true);
    const stats = getAlbumStats(res.profile);
    expect(stats.costaCount).toBe(1);
    expect(stats.valleCount).toBe(0);
    expect(stats.mexicoCount).toBe(0);
    expect(stats.costaTotal).toBe(28);
  });

  it('diferencia la música costera (costa) respecto a valle y barrio', () => {
    const valle = bar({ ...menu('classic', false), mood: 'walk', costa: false }, 0);
    const costa = bar({ ...menu('classic', false), mood: 'walk', costa: true }, 0);
    expect(costa).not.toEqual(valle);
  });
});
