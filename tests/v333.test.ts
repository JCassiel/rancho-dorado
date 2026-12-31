import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getMapSurpriseEvent, getQuickOfferPrice, MAP_SURPRISE_EVENTS } from '../src/shared/mapEvents';
import { APP_VERSION } from '../src/shared/version';

describe('v3.33.0 lively turns, quick offer, gazette, goal bar, map events', () => {
  it('uses a valid semver APP_VERSION', () => {
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('defines distinct surprise events for all 3 maps starting on round 2', () => {
    expect(getMapSurpriseEvent('costa', 1)).toBeNull();
    expect(getMapSurpriseEvent('costa', 2)?.title).toContain('Puerto Brisa');
    expect(getMapSurpriseEvent('mexico', 2)?.title).toContain('Barrio del Comal');
    expect(getMapSurpriseEvent('valle', 2)?.title).toContain('Valle del Agave');
    expect(new Set(Object.values(MAP_SURPRISE_EVENTS).map((e) => e.id)).size).toBe(3);
  });

  it('calculates sensible rounded quick-offer prices', () => {
    expect(getQuickOfferPrice(100, false)).toBe(120);
    expect(getQuickOfferPrice(100, true)).toBe(90);
    expect(getQuickOfferPrice(200, false)).toBe(230);
    expect(getQuickOfferPrice(10, true)).toBeGreaterThanOrEqual(20);
  });

  it('includes HUD goal bar, mini-gazette, map event card, and reduced-motion rules in CSS', () => {
    const css = readFileSync(resolve('src/client/style.css'), 'utf8');
    expect(css).toContain('.hud-goal-bar');
    expect(css).toContain('.round-gazette');
    expect(css).toContain('.map-event-card');
    expect(css).toContain("[data-reduced-motion='true'] .round-gazette");
  });
});
