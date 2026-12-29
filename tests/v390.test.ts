import { describe, expect, it } from 'vitest';
import { GROUP_META } from '../src/shared/board';
import { MODE_DESCRIPTIONS } from '../src/shared/content';
import { addOrReconnectPlayer, createInitialState, startGame } from '../src/shared/engine';
import { getModeIconName } from '../src/client/ui/pixelArt';
import { renderActionDock, renderWinnerHtml } from '../src/client/ui/controls';
import { findMonopolyTradeSuggestions } from '../src/client/ui/modals';

function makeStartedState(mode: (typeof MODE_DESCRIPTIONS)[number]['id'] = 'classic') {
  let s = createInitialState('TEST', () => 0.42, { mode, maxRounds: mode === 'duel' ? 5 : 20 });
  const p1 = addOrReconnectPlayer(s, { name: 'Ana', avatar: 'fox' });
  s = p1.state;
  const p2 = addOrReconnectPlayer(s, { name: 'Beto', avatar: 'cow' });
  s = p2.state;
  s = startGame(s, p1.session!.playerId, () => 0.42).state;
  return { state: s, p1Id: p1.session!.playerId, p2Id: p2.session!.playerId };
}

describe('Monopolio Bravío v3.9.0', () => {
  it('enriquece todos los modos con metadatos claros y etiquetas clave', () => {
    expect(MODE_DESCRIPTIONS.length).toBeGreaterThanOrEqual(11);
    for (const m of MODE_DESCRIPTIONS) {
      expect(m.duration.length).toBeGreaterThan(0);
      expect(m.playersLabel.length).toBeGreaterThan(0);
      expect(m.winCondition.length).toBeGreaterThan(0);
      expect(m.twist.length).toBeGreaterThan(0);
      expect(m.paceLabel.length).toBeGreaterThan(0);
      expect(m.color).toMatch(/^#[0-9a-fA-F]{6}$/);
    }
    expect(MODE_DESCRIPTIONS.find((m) => m.id === 'solo_bots')?.badge).toBe('Recomendado');
    expect(MODE_DESCRIPTIONS.find((m) => m.id === 'online')?.badge).toBe('Para jugar con amigos');
  });

  it('asigna un icono distinto a cada modo de juego', () => {
    const icons = MODE_DESCRIPTIONS.map((m) => getModeIconName(m.id));
    expect(new Set(icons).size).toBe(MODE_DESCRIPTIONS.length);
  });

  it('sugiere tratos honestos cuando falta 1 propiedad de un grupo en manos de un rival', () => {
    const { state, p1Id, p2Id } = makeStartedState('classic');
    const [t1, t2] = GROUP_META.huertos.tiles;
    state.properties[t1] = { ownerId: p1Id, level: 0, mortgaged: false };
    state.properties[t2] = { ownerId: p2Id, level: 0, mortgaged: false };

    const suggestions = findMonopolyTradeSuggestions(state, p1Id);
    expect(suggestions.length).toBe(1);
    expect(suggestions[0].tileId).toBe(t2);
    expect(suggestions[0].partnerId).toBe(p2Id);
    expect(suggestions[0].fairPrice).toBeGreaterThan(0);

    // Si la propiedad faltante no tiene dueño, no sugiere trueque
    state.properties[t2] = { ownerId: null, level: 0, mortgaged: false };
    expect(findMonopolyTradeSuggestions(state, p1Id)).toEqual([]);
  });

  it('muestra aviso de efectivo bajo y progreso de grupo al comprar, y claridad en intento 3 de cárcel', () => {
    const { state, p1Id } = makeStartedState('classic');
    const [t1, t2] = GROUP_META.huertos.tiles;
    state.properties[t1] = { ownerId: p1Id, level: 0, mortgaged: false };
    state.phase = 'awaiting_buy';
    state.pendingTileId = t2;
    state.players[0].money = 120; // price 60 -> leaves $60 (< $150)

    const buyHtml = renderActionDock(state, p1Id);
    expect(buyHtml).toContain('¡Completa grupo!');
    expect(buyHtml).toContain('Te quedan $');

    // Cárcel intento 3
    state.phase = 'rolling';
    state.pendingTileId = null;
    state.players[0].inJail = true;
    state.players[0].jailTurns = 2;
    const jailHtml = renderActionDock(state, p1Id);
    expect(jailHtml).toContain('Último intento');
  });

  it('resume el modo y meta al final de la partida con revancha del mismo modo', () => {
    const { state, p1Id } = makeStartedState('duel');
    state.phase = 'finished';
    state.winnerId = p1Id;
    const html = renderWinnerHtml(state, { myPlayerId: p1Id, isLocal: true });
    expect(html).toContain('winner-mode-banner');
    expect(html).toContain('Relámpago');
    expect(html).toContain('Otra partida · Relámpago');
  });
});
