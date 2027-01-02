import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { AVATARS, MAP_CATALOG, tilesFor } from '../src/shared/board';
import { MODE_DESCRIPTIONS } from '../src/shared/content';
import { FERRY_PASS_BONUS, createInitialState, portFerryIncome, harvestIncome } from '../src/shared/engine';
import { APP_VERSION } from '../src/shared/version';

const read = (p: string) => readFileSync(resolve(process.cwd(), p), 'utf8');

describe('v3.36.0 — Escenario animado, 10 reglas visuales, mapas distintos y gimmicks reales', () => {
  it('mantiene APP_VERSION en formato semver', () => {
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('define funName y gimmick real en los 3 mapas sin romper IDs', () => {
    expect(MAP_CATALOG.map((m) => m.id)).toEqual(['valle', 'mexico', 'costa', 'sierra', 'desierto']);
    for (const m of MAP_CATALOG) {
      expect(m.funName.length).toBeGreaterThan(4);
      expect(m.gimmick.length).toBeGreaterThan(15);
    }
    expect(MAP_CATALOG.find((m) => m.id === 'valle')?.funName).toBe('Rancho Relajo');
    expect(MAP_CATALOG.find((m) => m.id === 'mexico')?.funName).toBe('Avenida del Antojo');
    expect(MAP_CATALOG.find((m) => m.id === 'costa')?.funName).toBe('Bahía Chiringuito');
  });

  it('calcula bono real Brisa de Ferry en costa y lo excluye de cosecha agrícola', () => {
    const baseCfg = {
      mode: 'classic' as const,
      maxPlayers: 2,
      maxRounds: 0,
      map: 'costa' as const,
    };
    const costaState = createInitialState('TESTCOSTA', () => 0.5, baseCfg);
    costaState.players.push({
      id: 'p1',
      name: 'Ana',
      avatar: AVATARS[0].id,
      color: '#d97706',
      position: 0,
      money: 1500,
      inJail: false,
      jailTurns: 0,
      jailCards: 0,
      bankrupt: false,
      connected: true,
      isBot: false,
      doublesStreak: 0,
      emoji: '🤠',
      isHost: true,
      joinedAt: 0,
      stats: {
        turnsTaken: 0,
        propertiesBought: 0,
        rentCollected: 0,
        rentPaid: 0,
        timesPassedStart: 0,
        doublesRolled: 0,
        tradesCompleted: 0,
        auctionsWon: 0,
        buildsDone: 0,
      },
    });
    const ferryTiles = tilesFor('costa').filter((t) => t.type === 'station');
    expect(ferryTiles.length).toBeGreaterThanOrEqual(2);
    costaState.properties[ferryTiles[0].id] = { ownerId: 'p1', level: 0, mortgaged: false };
    costaState.properties[ferryTiles[1].id] = { ownerId: 'p1', level: 0, mortgaged: false };
    expect(portFerryIncome(costaState, 'p1')).toBe(FERRY_PASS_BONUS * 2);
    expect(harvestIncome(costaState, 'p1')).toBe(0);

    const valleState = createInitialState('TESTVALLE', () => 0.5, { ...baseCfg, map: 'valle' as const });
    expect(portFerryIncome(valleState, 'p1')).toBe(0);
  });

  it('expone los 11 modos reales (10 de reglas + Multijugador online)', () => {
    expect(MODE_DESCRIPTIONS).toHaveLength(13);
    const ruleModes = MODE_DESCRIPTIONS.filter((m) => !m.isOnlineOnly);
    const onlineModes = MODE_DESCRIPTIONS.filter((m) => m.isOnlineOnly);
    expect(ruleModes).toHaveLength(12);
    expect(onlineModes).toHaveLength(1);
    expect(onlineModes[0].id).toBe('online');
  });

  it('incluye escenario animado de personajes en local count y rejilla de 10 reglas', () => {
    const menuSrc = read('src/client/ui/menuFlow.ts');
    expect(menuSrc).toContain('mf-party-stage');
    expect(menuSrc).toContain('mf-party-actor');
    expect(menuSrc).toContain('mf-rule-cards-grid');
    expect(menuSrc).toContain('mf-rule-card');
    expect(menuSrc).toContain('mf-map-gimmick-pill');
    expect(menuSrc).toContain('mf-map-fun');
    expect(menuSrc).toContain('Solo 1 jug.');
  });

  it('diferencia entorno urbano (vehículos/semáforos/edificios) y granja (animales/cultivos)', () => {
    const envSrc = read('src/client/scene3d/environment.ts');
    const vilSrc = read('src/client/scene3d/villagers.ts');
    expect(envSrc).toContain('buildUrbanExterior');
    expect(envSrc).toContain('urbanVehicles');
    expect(vilSrc).toContain('createFarmAnimal');
    expect(vilSrc).toContain('isCity');
  });
});
