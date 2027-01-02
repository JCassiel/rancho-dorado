import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APP_VERSION } from '../src/shared/version';
import { simulateTradeImpact } from '../src/client/ui/modals';
import { addOrReconnectPlayer, createInitialState } from '../src/shared/engine';

describe('v3.42.0 — pulido visual, radar perimetral, cosméticos y trueque en vivo', () => {
  it('versión 3.42.0', () => {
    expect(APP_VERSION).toBe('3.42.0');
  });
  it('toasts reposicionados bajo menú y filtros 2x2 en móvil', () => {
    const css = readFileSync(new URL('../src/client/style.css', import.meta.url), 'utf8');
    expect(css).toContain('body:has(.mf-viewport) #toast-layer');
    expect(css).toContain('.props-filter-bar');
  });
  it('applySkin se aplica en syncState y bandera se dibuja dentro del marco interno', () => {
    const world = readFileSync(new URL('../src/client/scene3d/world.ts', import.meta.url), 'utf8');
    const tex = readFileSync(new URL('../src/client/scene3d/textures.ts', import.meta.url), 'utf8');
    expect(world).toContain('if (p.id === this.myPlayerId) rig.applySkin(this.localCosmetics.skinId)');
    expect(tex).toContain('ctx.strokeRect(20, 20, 216, 120)');
  });
  it('trueque inteligente tiene vista previa en vivo y detecta grupo completado', () => {
    const modals = readFileSync(new URL('../src/client/ui/modals.ts', import.meta.url), 'utf8');
    expect(modals).toContain('id="trade-impact-live"');
    let s = createInitialState('TEST');
    s = addOrReconnectPlayer(s, { name: 'Ana', avatar: 'fox' }).state;
    s = addOrReconnectPlayer(s, { name: 'Beto', avatar: 'cow' }).state;
    const [p1, p2] = s.players;
    s.properties[1] = { ownerId: p1.id, level: 0, mortgaged: false };
    s.properties[3] = { ownerId: p2.id, level: 0, mortgaged: false };
    const imp = simulateTradeImpact(s, p1.id, p2.id, 100, 0, [], [3]);
    expect(imp.fromCompletes.length).toBeGreaterThan(0);
    expect(imp.fromBefore).toBeGreaterThan(0);
    expect(imp.fromAfter).not.toBe(imp.fromBefore);
  });
});
