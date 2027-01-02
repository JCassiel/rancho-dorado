import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { computeDangerRadar } from '../src/shared/emotes';
import { APP_VERSION } from '../src/shared/version';

describe('v3.47.0 — menú online, radar de peligro y animaciones', () => {
  it('versión 3.47.0', () => {
    expect(APP_VERSION).toBe('3.47.0');
  });
  it('tarjeta Partida online solo tiene Crear sala y Unirse con código', () => {
    const src = readFileSync(new URL('../src/client/ui/menuFlow.ts', import.meta.url), 'utf8');
    expect(src).toContain('Crear sala');
    expect(src).toContain('Unirse con código');
    expect(src).not.toContain('id="btn-open-plaza"');
  });
  it('computeDangerRadar devuelve 11 casillas (2-12) y marca caras en peligro', () => {
    const radar = computeDangerRadar(0, 40, (id) => (id === 7 ? 200 : id === 5 ? 30 : 0), 1000);
    expect(radar).toHaveLength(11);
    expect(radar[0].tileId).toBe(2);
    expect(radar[10].tileId).toBe(12);
    expect(radar.find((r) => r.tileId === 7)?.danger).toBe(true);
    expect(radar.find((r) => r.tileId === 5)?.danger).toBe(false);
  });
});
