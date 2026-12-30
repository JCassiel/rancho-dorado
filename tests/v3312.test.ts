import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APP_VERSION } from '../src/shared/version';

describe('Corrección z-fighting de bordes v3.31.2', () => {
  it('mantiene una versión semver válida', () => {
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('separa océano, arena costera y zócalo sin caras coplanares y activa polygonOffset', () => {
    const env = readFileSync(new URL('../src/client/scene3d/environment.ts', import.meta.url), 'utf8');
    expect(env).toContain('this.waterMesh.position.set(0, -0.82, 0);');
    expect(env).toContain('this.waterMat.polygonOffset = true;');
    expect(env).toContain("art.box('#eed6a3', 0, -0.54, k * 34, 84, 0.44, 18);");
    expect(env).toContain("art.box('#eed6a3', k * 34, -0.56, 0, 18, 0.4, 50);");
  });

  it('separa franjas interiores y piedras en VillageCenter para evitar parpadeo en los 3 mapas', () => {
    const villagers = readFileSync(new URL('../src/client/scene3d/villagers.ts', import.meta.url), 'utf8');
    expect(villagers).toContain("0,.045,k*9.65,21.68,.04,2.31");
    expect(villagers).toContain("k*9.65,.055,0,2.31,.04,17");
    expect(villagers).toContain("t,.09,k*9.65,.75,.02,.43");
  });
});
