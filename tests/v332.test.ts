import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { GAME_EMOTES, QUICK_EMOTES, QUICK_PHRASES, resolveReaction } from '../src/shared/emotes';
import { APP_VERSION } from '../src/shared/version';

describe('v3.32.0 compact emotes and quick phrases', () => {
  it('uses a valid semver APP_VERSION', () => {
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('provides at least 12 distinct emotes with mood mappings', () => {
    expect(GAME_EMOTES.length).toBeGreaterThanOrEqual(12);
    expect(new Set(GAME_EMOTES.map((e) => e.id)).size).toBe(GAME_EMOTES.length);
    expect(new Set(QUICK_EMOTES).size).toBe(GAME_EMOTES.length);
    for (const em of GAME_EMOTES) {
      expect(em.emoji.length).toBeGreaterThan(0);
      expect(em.label.length).toBeGreaterThan(0);
      expect(['celebrate', 'sad', 'wave', 'nervous']).toContain(em.mood);
    }
  });

  it('provides short predefined game phrases with mood mappings', () => {
    expect(QUICK_PHRASES.length).toBeGreaterThanOrEqual(6);
    const texts = QUICK_PHRASES.map((p) => p.text);
    expect(texts).toContain('¡Buena jugada!');
    expect(texts).toContain('¡Ay, no!');
    expect(texts).toContain('A pagar');
    expect(texts).toContain('¡Suerte!');
    expect(texts).toContain('Negociemos');
    expect(texts).toContain('¡Ganando!');
  });

  it('resolves both emotes and quick phrases into bubbles with moods', () => {
    expect(resolveReaction('🎉')).toEqual({ display: '🎉', mood: 'celebrate', isPhrase: false });
    expect(resolveReaction('😭')).toEqual({ display: '😭', mood: 'sad', isPhrase: false });
    expect(resolveReaction('  ¡Buena jugada!  ')).toEqual({
      display: '👏 ¡Buena jugada!',
      mood: 'celebrate',
      isPhrase: true,
    });
    expect(resolveReaction('negociemos')).toEqual({
      display: '🤝 Negociemos',
      mood: 'wave',
      isPhrase: true,
    });
    expect(resolveReaction('mensaje cualquiera')).toBeNull();
  });

  it('styles the compact popover for mobile, dark mode, and reduced motion', () => {
    const css = readFileSync(resolve('src/client/style.css'), 'utf8');
    expect(css).toContain('.qep-grid');
    expect(css).toContain('.qep-phrases');
    expect(css).toContain('.qep-phrase-btn');
    expect(css).toContain('.emote-float.is-phrase');
    expect(css).toContain("[data-theme='dark'] .quick-emote-popover");
    expect(css).toContain("[data-reduced-motion='true'] .emote-float");
  });
});
