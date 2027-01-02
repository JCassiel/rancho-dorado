import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APP_VERSION } from '../src/shared/version';
import { renderModeSceneSvg } from '../src/client/ui/menuFlow';

describe('v3.46.0 — dioramas propios, sombra/mejillas 3D, oscuro coherente y confeti', () => {
  it('mantiene APP_VERSION en 3.46.0', () => {
    expect(APP_VERSION).toBe('3.46.0');
  });

  it('monopoly_race y auction_blitz tienen dioramas SVG propios distintos', () => {
    const race = renderModeSceneSvg('monopoly_race');
    const blitz = renderModeSceneSvg('auction_blitz');
    expect(race).toContain('×2');
    expect(blitz).toContain('+$10');
    expect(blitz).toContain('+$50');
    expect(race).not.toBe(blitz);
  });

  it('CharacterRig incluye sombra dinámica de contacto y mejillas expresivas', () => {
    const src = readFileSync(new URL('../src/client/scene3d/characters.ts', import.meta.url), 'utf8');
    expect(src).toContain('shadowDisc');
    expect(src).toContain('cheeks');
  });

  it('CSS corrige Paseo en modo oscuro, añade confeti en podio y respeta reduced-motion', () => {
    const css = readFileSync(new URL('../src/client/style.css', import.meta.url), 'utf8');
    expect(css).toContain("[data-theme='dark'] #trail");
    expect(css).toContain('.cp-confetti');
    expect(css).toContain("[data-reduced-motion='true'] .cp-confetti");
  });
});
