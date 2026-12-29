import { describe, expect, it } from 'vitest';
import { MODE_DESCRIPTIONS, MODE_GROUPS } from '../src/shared/content';
import { renderLobbyNavHtml, renderModePickerModalHtml } from '../src/client/ui/lobby';

describe('Monopolio Bravío v3.9.1', () => {
  it('agrupa los 11 modos en las 4 categorías esperadas', () => {
    expect(MODE_GROUPS.map((g) => g.label)).toEqual([
      'Para empezar',
      'Partidas rápidas',
      'Con amigos',
      'Especiales',
    ]);
    const validIds = new Set(MODE_GROUPS.map((g) => g.id));
    for (const m of MODE_DESCRIPTIONS) {
      expect(validIds.has(m.group)).toBe(true);
    }
    expect(MODE_DESCRIPTIONS.length).toBe(11);
  });

  it('renderiza el menú rápido de modos sin carrusel y con explicación y CTA', () => {
    const html = renderModePickerModalHtml({
      selectedMode: 'duel',
      shared: false,
      map: 'valle',
    });
    expect(html).toContain('Para empezar');
    expect(html).toContain('Partidas rápidas');
    expect(html).toContain('Con amigos');
    expect(html).toContain('Especiales');
    expect(html).toContain('data-pick-mode="duel"');
    expect(html).toContain('Qué cambia');
    expect(html).toContain('Cuánto dura');
    expect(html).toContain('Cómo se gana');
    expect(html).toContain('Jugar así · Relámpago');
    expect(html).not.toContain('mode-swipe-hint');
  });

  it('renderiza la barra de navegación con los 5 destinos y badges discretos', () => {
    const html = renderLobbyNavHtml('home', 3, 2);
    expect(html).toContain('Jugar');
    expect(html).toContain('Modos');
    expect(html).toContain('Plaza');
    expect(html).toContain('Perfil');
    expect(html).toContain('Tienda');
    expect(html).toContain('3 misiones listas para reclamar');
    expect(html).toContain('2 recompensas del pase listas');
  });
});
