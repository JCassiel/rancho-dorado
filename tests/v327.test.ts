import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APP_VERSION } from '../src/shared/version';

describe('Cámara siguiendo turno y caminata mejorada v3.27.0', () => {
  it('mantiene una versión semver válida', () => {
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('re-activa seguimiento suave en cambios de turno y al tirar/mover', () => {
    const world = readFileSync(new URL('../src/client/scene3d/world.ts', import.meta.url), 'utf8');
    expect(world).toContain('private lastTurnPlayerId: string | null = null;');
    expect(world).toContain('const turnChanged = Boolean(activeId && activeId !== this.lastTurnPlayerId);');
    expect(world).toContain("if (turnChanged && this.cameraCtrl.getMode() !== 'overview')");
    expect(world).toContain('this.cameraCtrl.enableFollow(false);');
  });

  it('agrega respiración en idle y squash-and-stretch en el ciclo de caminata', () => {
    const chars = readFileSync(new URL('../src/client/scene3d/characters.ts', import.meta.url), 'utf8');
    expect(chars).toContain('const breath = Math.sin(t * 2.4) * 0.025;');
    expect(chars).toContain('const squash = 1 + (bounce - 0.5) * 0.14;');
    expect(chars).toContain('this.bodyPivot.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));');
  });

  it('expande movimientos forzados (cárcel, retroceder, avanzar) siempre por el perímetro', () => {
    const world = readFileSync(new URL('../src/client/scene3d/world.ts', import.meta.url), 'utf8');
    expect(world).toContain('export function expandPerimeterPath(');
    expect(world).toContain('const perimeterPath = expandPerimeterPath(startTileId, path);');
    expect(world).toContain('const step = bwd <= 5 ? -1 : 1;');
  });
});
