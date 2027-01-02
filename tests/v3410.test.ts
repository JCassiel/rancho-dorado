import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APP_VERSION } from '../src/shared/version';
import { getBotBigPlayLine } from '../src/shared/bots';

describe('v3.46.1 — cierre de pendientes', () => {
  it('versión 3.46.1', () => {
    expect(APP_VERSION).toBe('3.46.1');
  });
  it('skin y bandera equipadas cableadas en 3D', () => {
    const world = readFileSync(new URL('../src/client/scene3d/world.ts', import.meta.url), 'utf8');
    const chars = readFileSync(new URL('../src/client/scene3d/characters.ts', import.meta.url), 'utf8');
    const tex = readFileSync(new URL('../src/client/scene3d/textures.ts', import.meta.url), 'utf8');
    expect(world).toContain('setLocalCosmetics');
    expect(chars).toContain('applySkin');
    expect(tex).toContain('getFlagDef');
  });
  it('start_double y doubles_bonus aplicados en el motor', () => {
    const engine = readFileSync(new URL('../src/shared/engine.ts', import.meta.url), 'utf8');
    expect(engine).toContain("id === 'start_double'");
    expect(engine).toContain("id === 'doubles_bonus'");
  });
  it('trueque inteligente, podio 3D y frases de bots', () => {
    const modals = readFileSync(new URL('../src/client/ui/modals.ts', import.meta.url), 'utf8');
    const controls = readFileSync(new URL('../src/client/ui/controls.ts', import.meta.url), 'utf8');
    expect(modals).toContain('simulateTradeImpact');
    expect(modals).toContain('Contraoferta');
    expect(controls).toContain('ceremony-podium');
    expect(controls).toContain('ceremony-trophies');
    expect(getBotBigPlayLine('constructor', 'auction')).toBeTruthy();
    expect(getBotBigPlayLine('inversionista', 'build')).toBeTruthy();
  });
});
