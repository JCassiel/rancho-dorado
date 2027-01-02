import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildActionLabel } from '../src/client/ui/controls';

describe('v3.47.0 — construir sin mensajes apilados', () => {
  it('usa lenguaje de construir', () => {
    expect(buildActionLabel(0)).toBe('Construir casa');
    expect(buildActionLabel(3)).toBe('Construir casa');
    expect(buildActionLabel(4)).toBe('Construir hotel');
    const src = readFileSync(new URL('../src/client/ui/controls.ts', import.meta.url), 'utf8');
    expect(src).not.toMatch(/\d\} Mejorar</);
    expect(src).toContain('Puedes construir');
  });
  it('sin gaceta ni tarjeta de evento flotantes', () => {
    const main = readFileSync(new URL('../src/client/main.ts', import.meta.url), 'utf8');
    expect(main).not.toContain('round-gazette');
    expect(main).not.toContain('map-event-card');
    expect(main).not.toContain('street-chip');
  });
});
