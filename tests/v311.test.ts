import { describe, expect, it } from 'vitest';
import { addOrReconnectPlayer, createInitialState, rollDice, startGame } from '../src/shared/engine';
import { LocalController } from '../src/client/localController';
import { renderCardDrawnModalHtml, renderEventCardHtml, renderMyPropertiesHtml } from '../src/client/ui/controls';
import { receipts } from '../src/client/ui/feedback';
import { bar, menu } from '../src/client/score';
import { BOARD_LAYOUT } from '../src/client/scene3d/layout';
import { TILES } from '../src/shared/board';

describe('Monopolio Bravío v3.11.0', () => {
  it('mantiene casillas cuadradas más grandes (step = 5.2)', () => {
    expect(BOARD_LAYOUT.step).toBe(5.2);
    expect(BOARD_LAYOUT.cardWidth).toBe(BOARD_LAYOUT.cardDepth);
  });

  it('adjunta secondLeg al caer en Ve a la Cárcel', () => {
    let s = createInitialState('JAIL', () => 0.5, { mode: 'classic' });
    const p1 = addOrReconnectPlayer(s, { name: 'Ana', avatar: 'fox' });
    s = p1.state;
    const p2 = addOrReconnectPlayer(s, { name: 'Beto', avatar: 'cow' });
    s = p2.state;
    s = startGame(s, p1.session!.playerId, () => 0.5).state;
    s.players[0].position = 24;
    // dice: floor(0.4*6)+1 = 3, 3 -> total 6 -> lands on 30 (go_to_jail)
    const res = rollDice(s, p1.session!.playerId, () => 0.4);
    expect(res.state.players[0].inJail).toBe(true);
    expect(res.state.players[0].position).toBe(10);
    expect(res.state.lastMove?.secondLeg?.reason).toBe('jail');
    expect(res.state.lastMove?.secondLeg?.splitIndex).toBe(6);
  });

  it('renderiza cartas y eventos con volteo y botón Leído', () => {
    const html = renderCardDrawnModalHtml({
      seq: 1,
      playerId: 'p1',
      playerName: 'Ana',
      card: { id: 'c1', deck: 'community', title: 'Premio', text: 'Ganas $50', icon: 'coin', effect: { kind: 'cash', amount: 50 } },
    }, 'valle', 1500, false);
    expect(html).toContain('card-flip-stage');
    expect(html).toContain('card-back');
    expect(html).toContain('card-front');
    expect(html).toContain('Leído');

    const evHtml = renderEventCardHtml({
      id: 'ev1', title: 'Feria', description: 'Fiesta en la plaza', icon: 'festival',
      rentMultiplier: 1.1, marketMultiplier: 1.1, expiresRound: 4,
    }, true);
    expect(evHtml).toContain('is-flipped');
    expect(evHtml).toContain('Leído');
  });

  it('crea partida en mismo dispositivo con nombres y personajes elegidos', () => {
    const ctrl = new LocalController({
      shared: true,
      sharedPlayers: [
        { name: 'Cassiel', avatar: 'fox' },
        { name: 'Luna', avatar: 'cow' },
      ],
      name: 'Cassiel',
      avatar: 'fox',
      config: { mode: 'classic' },
      botCount: 1,
      botDifficulty: 'medium',
      onState: () => {},
      onError: () => {},
    });
    const st = ctrl.getState();
    expect(st.players.map((p) => p.name)).toEqual(['Cassiel', 'Luna']);
    expect(st.players.map((p) => p.avatar)).toEqual(['fox', 'cow']);
    ctrl.dispose();
  });

  it('incluye who en los recibos de pago', () => {
    let s = createInitialState('REC', () => 0.5, { mode: 'classic' });
    const p1 = addOrReconnectPlayer(s, { name: 'Cassiel', avatar: 'fox' });
    s = p1.state;
    s.recentMoneyEvents.push({
      seq: 1, ts: Date.now(), playerId: p1.session!.playerId, delta: -60,
      reason: 'Compra', kind: 'buy', tileId: 1,
    });
    const list = receipts(s);
    expect(list[0].who).toBe('Cassiel');
    expect(list[0].amount).toBe(60);
  });

  it('muestra filtros Mías/Libres/De rivales y progreso en la lista de propiedades', () => {
    let s = createInitialState('PROP', () => 0.5, { mode: 'classic' });
    const p1 = addOrReconnectPlayer(s, { name: 'Cassiel', avatar: 'fox' });
    s = p1.state;
    const p2 = addOrReconnectPlayer(s, { name: 'Luna', avatar: 'cow' });
    s = p2.state;
    s.properties[1].ownerId = p1.session!.playerId;
    s.properties[6].ownerId = p2.session!.playerId;

    const mineHtml = renderMyPropertiesHtml(s, p1.session!.playerId, false, 'mine');
    expect(mineHtml).toContain('Mías (1)');
    expect(mineHtml).toContain('Libres (');
    expect(mineHtml).toContain('De rivales (1)');
    expect(mineHtml).toContain('Te falta 1 de 2');
    expect(mineHtml).toContain('data-focus-tile=');

    const freeHtml = renderMyPropertiesHtml(s, p1.session!.playerId, false, 'free');
    expect(freeHtml).toContain(TILES[3].name);

    const rivalHtml = renderMyPropertiesHtml(s, p1.session!.playerId, false, 'rivals');
    expect(rivalHtml).toContain(TILES[6].name);
  });

  it('usa los nuevos instrumentos originales (tololoche, jarana, marimba, flauta, trompeta)', () => {
    const voices = new Set<string>();
    const moods = ['menu', 'walk', 'auction', 'jail', 'win'] as const;
    for (const mood of moods) {
      const sc = { ...menu('classic', true), mood };
      for (let i = 0; i < 24; i++) {
        bar(sc, i).notes.forEach((n) => voices.add(n.voice));
      }
    }
    expect(voices.has('tololoche')).toBe(true);
    expect(voices.has('jarana')).toBe(true);
    expect(voices.has('marimba')).toBe(true);
    expect(voices.has('flauta')).toBe(true);
    expect(voices.has('trompeta')).toBe(true);
  });
});
