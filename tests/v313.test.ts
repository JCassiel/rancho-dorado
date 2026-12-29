import { describe, expect, it } from 'vitest';
import { bar, menu, sceneFor } from '../src/client/score';
import {
  createDefaultProfile,
  getAlbumStats,
  getNextUnlock,
  recordCollectedProperty,
  recordRivalMatchResult,
} from '../src/client/progression';
import { getWeeklySeasonEvent, WEEKLY_SEASON_EVENTS } from '../src/shared/content';
import { getRivalMemoryLine } from '../src/shared/bots';
import {
  addOrReconnectPlayer,
  calculateRent,
  createInitialState,
  getPropertyBuyPrice,
  getUpgradeCost,
  startGame,
} from '../src/shared/engine';
import { tilesFor } from '../src/shared/board';

describe('v3.13.0 — replayability, seasonal events, and dynamic parlor music', () => {
  it('rotates weekly seasonal events deterministically by week key', () => {
    expect(WEEKLY_SEASON_EVENTS).toHaveLength(4);
    const e1 = getWeeklySeasonEvent('2026-W01');
    const e2 = getWeeklySeasonEvent('2026-W02');
    const e1Again = getWeeklySeasonEvent('2026-W01');
    expect(e1.id).toBe(e1Again.id);
    expect(e1.id).not.toBe(e2.id);
  });

  it('applies real engine effects for dia_plaza, lluvia, and feria weekly events', () => {
    const tiles = tilesFor('valle');
    const propTile = tiles.find((t) => t.type === 'property' && t.price && t.upgradeCost)!;

    const baseState = addOrReconnectPlayer(
      addOrReconnectPlayer(createInitialState('EVT', () => 0.2), { name: 'Ana', avatar: 'fox' }).state,
      { name: 'Beto', avatar: 'cat' },
    ).state;
    const p1 = baseState.players[0];

    // Día de Plaza: 10% cheaper buy price
    const plazaState = { ...baseState, config: { ...baseState.config, weeklyEventId: 'dia_plaza' as const } };
    expect(getPropertyBuyPrice(plazaState, propTile)).toBeLessThan(getPropertyBuyPrice(baseState, propTile));

    // Lluvia: 15% cheaper upgrade cost
    const lluviaState = { ...baseState, config: { ...baseState.config, weeklyEventId: 'lluvia' as const } };
    expect(getUpgradeCost(lluviaState, p1, propTile)).toBeLessThan(getUpgradeCost(baseState, p1, propTile));

    // Feria: +10% rent and +$100 initial pot when freeParkingPot enabled
    const feriaConfig = {
      ...baseState.config,
      weeklyEventId: 'feria' as const,
      houseRules: { ...baseState.config.houseRules, freeParkingPot: true },
    };
    const started = startGame({ ...baseState, config: feriaConfig }, p1.id, () => 0.2).state;
    expect(started.freeParkingPot).toBeGreaterThanOrEqual(100);

    const ownedBase = {
      ...baseState,
      properties: { ...baseState.properties, [propTile.id]: { ownerId: p1.id, level: 0, mortgaged: false } },
    };
    const ownedFeria = {
      ...ownedBase,
      config: { ...ownedBase.config, weeklyEventId: 'feria' as const },
    };
    expect(calculateRent(ownedFeria, propTile.id, 7)).toBeGreaterThan(calculateRent(ownedBase, propTile.id, 7));
  });

  it('tracks property album progress across both Valle and Barrio maps', () => {
    let p = createDefaultProfile();
    const initial = getAlbumStats(p);
    expect(initial.totalCount).toBe(0);
    expect(initial.totalPossible).toBeGreaterThan(40);

    const r1 = recordCollectedProperty(p, 'valle', 1);
    expect(r1.isNew).toBe(true);
    p = r1.profile;
    expect(recordCollectedProperty(p, 'valle', 1).isNew).toBe(false);

    const r2 = recordCollectedProperty(p, 'mexico', 3);
    expect(r2.isNew).toBe(true);
    p = r2.profile;

    const after = getAlbumStats(p);
    expect(after.valleCount).toBe(1);
    expect(after.mexicoCount).toBe(1);
    expect(after.totalCount).toBe(2);
  });

  it('remembers AI rival match history and returns distinct lines', () => {
    let p = createDefaultProfile();
    const freshLine = getRivalMemoryLine('Sol Dalia', 'inversionista');
    p = recordRivalMatchResult(p, 'cat', true);
    const wonLine = getRivalMemoryLine('Sol Dalia', 'inversionista', p.rivalMemory?.cat);
    p = recordRivalMatchResult(p, 'cat', false);
    const tiedLine = getRivalMemoryLine('Sol Dalia', 'inversionista', p.rivalMemory?.cat);

    expect(wonLine).not.toBe(freshLine);
    expect(tiedLine).not.toBe(wonLine);
    expect(p.rivalMemory?.cat).toEqual({ winsAgainst: 1, lossesAgainst: 1 });
  });

  it('computes next XP level and seed unlock summary', () => {
    const p = createDefaultProfile();
    p.xp = 210;
    const next = getNextUnlock(p);
    expect(next.xpToNextLevel).toBe(40);
    expect(next.nextLevel).toBe(2);
    expect(next.summary).toContain('40 XP');
    expect(next.rewardLabel).toBeTruthy();
  });

  it('differentiates music layer between waiting and active player turn', () => {
    const s = addOrReconnectPlayer(createInitialState('MUS'), { name: 'Luz', avatar: 'fox' }).state;
    const p = s.players[0];
    s.turnOrder = [p.id];
    s.phase = 'rolling';

    const mine = sceneFor(s, p.id);
    const other = sceneFor(s, 'other-player');
    expect(mine.myTurn).toBe(true);
    expect(other.myTurn).toBe(false);
    expect(bar(mine, 0)).not.toEqual(bar(other, 0));

    const mScene = menu('classic', false);
    expect(bar(mScene, 0).notes.some((n) => n.voice === 'brush')).toBe(false);
  });
});
