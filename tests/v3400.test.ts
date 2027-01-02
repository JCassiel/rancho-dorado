import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getActiveRoundModifier, pickRoundModifier, ROUND_MODIFIERS } from '../src/shared/engine';
import { APP_VERSION } from '../src/shared/version';

describe('v3.46.0 — modificadores de ronda, radar numérico y subasta', () => {
  it('versión 3.46.0', () => {
    expect(APP_VERSION).toBe('3.46.0');
  });
  it('pickRoundModifier no se activa en todas las rondas y dura exactamente 1 ronda', () => {
    expect(ROUND_MODIFIERS.length).toBeGreaterThanOrEqual(5);
    expect(pickRoundModifier(1)).toBeNull();
    expect(pickRoundModifier(2)).toBeNull();
    const m3 = pickRoundModifier(3);
    expect(m3).not.toBeNull();
    expect(m3?.round).toBe(3);
    expect(getActiveRoundModifier({ roundNumber: 3, roundModifier: m3 } as never)).toEqual(m3);
    expect(getActiveRoundModifier({ roundNumber: 4, roundModifier: m3 } as never)).toBeNull();
  });
  it('subasta ofrece pujas rápidas +$10 y +$50', () => {
    const src = readFileSync(new URL('../src/client/ui/controls.ts', import.meta.url), 'utf8');
    expect(src).toContain('+$10');
    expect(src).toContain('+$50');
  });
});
