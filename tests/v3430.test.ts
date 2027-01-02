import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APP_VERSION } from '../src/shared/version';
import { MAP_CATALOG, tilesFor, stagesFor } from '../src/shared/board';
import { MODE_DESCRIPTIONS } from '../src/shared/content';
import {
  addOrReconnectPlayer,
  buyProperty,
  countCompleteGroups,
  createInitialState,
  resolveAuction,
  rollDice,
  startGame,
} from '../src/shared/engine';

describe('v3.46.1 — nuevos modos, nuevos mapas, toasts únicos y podio', () => {
  it('mantiene APP_VERSION en 3.46.1', () => {
    expect(APP_VERSION).toBe('3.46.1');
  });

  it('expone Carrera de Regiones y Subasta Bravía en MODE_DESCRIPTIONS', () => {
    const ids = MODE_DESCRIPTIONS.map((m) => m.id);
    expect(ids).toContain('monopoly_race');
    expect(ids).toContain('auction_blitz');
  });

  it('monopoly_race gana al instante al completar 2 regiones completas', () => {
    let s = createInitialState('RACE');
    s.config.mode = 'monopoly_race';
    s = addOrReconnectPlayer(s, { name: 'Ana', avatar: 'fox' }).state;
    s = addOrReconnectPlayer(s, { name: 'Beto', avatar: 'cow' }).state;
    s = startGame(s, s.players[0].id).state;
    const p1 = s.players[0];
    p1.money = 2000;
    s.phase = 'awaiting_buy';
    s.pendingTileId = 3;
    s.properties[1] = { ownerId: p1.id, level: 0, mortgaged: false }; // completes corral (1,3)
    s.properties[6] = { ownerId: p1.id, level: 0, mortgaged: false };
    s.properties[8] = { ownerId: p1.id, level: 0, mortgaged: false };
    s.properties[9] = { ownerId: p1.id, level: 0, mortgaged: false }; // already owns huertos (6,8,9)
    expect(countCompleteGroups(s, p1.id)).toBe(1);
    const res = buyProperty(s, p1.id);
    expect(res.error).toBeUndefined();
    expect(countCompleteGroups(res.state, p1.id)).toBe(2);
    expect(res.state.phase).toBe('finished');
    expect(res.state.winnerId).toBe(p1.id);
  });

  it('auction_blitz manda toda propiedad libre directo a subasta y la adjudica', () => {
    let s = createInitialState('BLITZ');
    s.config.mode = 'auction_blitz';
    s = addOrReconnectPlayer(s, { name: 'Ana', avatar: 'fox' }).state;
    s = addOrReconnectPlayer(s, { name: 'Beto', avatar: 'cow' }).state;
    const start = startGame(s, s.players[0].id);
    s = start.state;
    // Force roll of 1+2 = 3 (tile 3 is buyable property)
    const seq = [0.0, 0.25]; // d1=1, d2=2
    let i = 0;
    const rolled = rollDice(s, s.players[0].id, () => seq[i++ % seq.length]);
    expect(rolled.error).toBeUndefined();
    expect(rolled.state.phase).toBe('auction');
    expect(rolled.state.auction?.tileId).toBe(3);
    const auctionState = {
      ...rolled.state,
      auction: { ...rolled.state.auction!, highestBid: 45, highestBidderId: rolled.state.players[1].id },
    };
    const resolved = resolveAuction(auctionState);
    expect(resolved.state.properties[3].ownerId).toBe(rolled.state.players[1].id);
  });

  it('createInitialState conserva map=sierra y map=desierto sin caer a valle', () => {
    expect(createInitialState('SR', Math.random, { map: 'sierra' }).config.map).toBe('sierra');
    expect(createInitialState('DS', Math.random, { map: 'desierto' }).config.map).toBe('desierto');
  });

  it('sierra y desierto tienen 40 casillas, etapas propias y están en MAP_CATALOG y protocol.ts', () => {
    expect(MAP_CATALOG.map((m) => m.id)).toEqual(expect.arrayContaining(['valle', 'mexico', 'costa', 'sierra', 'desierto']));
    expect(tilesFor('sierra')).toHaveLength(40);
    expect(tilesFor('desierto')).toHaveLength(40);
    expect(stagesFor('sierra')).toHaveLength(6);
    expect(stagesFor('desierto')).toHaveLength(6);
    const proto = readFileSync(new URL('../src/worker/protocol.ts', import.meta.url), 'utf8');
    expect(proto).toContain("'sierra'");
    expect(proto).toContain("'desierto'");
  });

  it('mantiene máximo 1 toast y evita salto de línea en .cp-name del podio', () => {
    const main = readFileSync(new URL('../src/client/main.ts', import.meta.url), 'utf8');
    const css = readFileSync(new URL('../src/client/style.css', import.meta.url), 'utf8');
    expect(main).toContain('while (container.children.length >= 1) container.firstElementChild?.remove();');
    expect(css).toContain('white-space: nowrap;');
  });
});
