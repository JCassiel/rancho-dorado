import { describe, expect, it } from 'vitest';
import { addOrReconnectPlayer, createInitialState, updateConfig } from '../src/shared/engine';
import { MODE_DESCRIPTIONS } from '../src/shared/content';
import { validConfig } from '../src/worker/protocol';

describe('v3.18.0: salas online privadas y públicas', () => {
  it('validConfig acepta weeklyEventId, maxPlayers, todos los modos, ambos mapas y houseRules', () => {
    for (const mode of MODE_DESCRIPTIONS) {
      expect(validConfig({
        mode: mode.id,
        map: 'valle',
        maxPlayers: 4,
        maxRounds: 20,
        weeklyEventId: 'feria',
        houseRules: {
          luckyDie: true,
          dealCards: true,
          secretMissions: false,
          characterPerks: true,
          groupUpgrades: true,
          modernBank: true,
          valleyEvents: true,
          freeParkingPot: true,
          doubleOnStart: true,
          noRentInJail: false,
          jailFine: 50,
        },
      })).toBe(true);
    }

    expect(validConfig({ map: 'mexico', weeklyEventId: 'cosecha', maxPlayers: 2 })).toBe(true);
    expect(validConfig({ map: 'mexico', weeklyEventId: 'lluvia', maxPlayers: 6 })).toBe(true);
    expect(validConfig({ map: 'valle', weeklyEventId: 'dia_plaza', maxRounds: null })).toBe(true);
    expect(validConfig({ maxPlayers: 1 })).toBe(false);
    expect(validConfig({ maxPlayers: 7 })).toBe(false);
    expect(validConfig({ weeklyEventId: 'invalid' as unknown as 'feria' })).toBe(false);
  });

  it('addOrReconnectPlayer respeta el límite maxPlayers configurado', () => {
    let state = createInitialState('TEST1', Math.random, { maxPlayers: 2, map: 'valle', mode: 'classic' });
    const p1 = addOrReconnectPlayer(state, { name: 'Ana', avatar: 'fox' });
    expect(p1.error).toBeUndefined();
    state = p1.state;

    const p2 = addOrReconnectPlayer(state, { name: 'Beto', avatar: 'dog' });
    expect(p2.error).toBeUndefined();
    state = p2.state;

    const p3 = addOrReconnectPlayer(state, { name: 'Caro', avatar: 'cat' });
    expect(p3.error).toContain('máximo 2');
  });

  it('updateConfig permite al anfitrión cambiar mapa, modo, rondas y reglas en lobby', () => {
    let state = createInitialState('TEST2', Math.random, { map: 'valle', mode: 'classic', maxRounds: 20 });
    const host = addOrReconnectPlayer(state, { name: 'Host', avatar: 'fox' });
    state = host.state;
    const hostId = host.session!.playerId;

    const updated = updateConfig(state, hostId, {
      map: 'mexico',
      mode: 'duel',
      maxRounds: 12,
      houseRules: { luckyDie: true, freeParkingPot: true },
    });
    expect(updated.error).toBeUndefined();
    expect(updated.state.config.map).toBe('mexico');
    expect(updated.state.config.mode).toBe('duel');
    expect(updated.state.config.maxRounds).toBe(12);
    expect(updated.state.config.houseRules?.luckyDie).toBe(true);
    expect(updated.state.config.houseRules?.freeParkingPot).toBe(true);
  });
});
