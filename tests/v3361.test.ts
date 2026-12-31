import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { APP_VERSION } from '../src/shared/version';

const read = (p: string) => readFileSync(resolve(process.cwd(), p), 'utf8');

describe('v3.36.1 — Despeje visual de edificios urbanos, granja y costa', () => {
  it('mantiene APP_VERSION en formato semver', () => {
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('aleja y baja los edificios urbanos, avenida, semáforos y farolas fuera del tablero', () => {
    const env = read('src/client/scene3d/environment.ts');
    expect(env).toContain('const roadR = 35.5;');
    expect(env).toContain('const buildRing = 51.5;');
    expect(env).toContain('const tx = sx * 39.6;');
    expect(env).toContain('const px = sx * 41.2;');
    expect(env).toContain('k * 39.2');
    // Footprint compactado (6.4 x 5.2) y altura contenida (3.4-5.4)
    expect(env).toContain('6.4, 3.6 +');
    expect(env).toContain('5.2, 3.8 +');
  });

  it('mantiene árboles de granja y palmeras de costa despejados del perímetro jugable', () => {
    const env = read('src/client/scene3d/environment.ts');
    expect(env).toContain('const halfClear = BOARD_LAYOUT.span / 2 + 12.5;');
    expect(env).toContain('[-41, -38], [-14, -41], [14, -41], [41, -38]');
    expect(env).toContain('[-44, -12], [-44, 12], [44, -12], [44, 12]');
  });

  it('baja ligeramente farolas, papel picado y sombrillas internas en Barrio del Comal', () => {
    const vil = read('src/client/scene3d/villagers.ts');
    expect(vil).toContain("border.box('#303455',a,.55,b,.08,1.1,.08);");
    expect(vil).toContain("border.box('#5C341B', x - 1.8 * k, 0.72, z - 1.2 * j, 0.08, 1.45, 0.08);");
  });
});
