import { describe, expect, it } from 'vitest';
import { AudioEngine, volume } from '../src/client/audio';
import { bar, menu, sceneFor, type Scene } from '../src/client/score';
import { addOrReconnectPlayer, createInitialState } from '../src/shared/engine';
import { GROUP_META } from '../src/shared/board';

describe('partitura del rancho', () => {
  it('mantiene el pulso, el registro y los límites de cada compás', () => {
    const scenes: Scene['mood'][] = ['menu', 'walk', 'event', 'offer', 'auction', 'debt', 'jail', 'finale', 'win', 'loss'];
    for (const mood of scenes) {
      for (let i = 0; i < 96; i++) {
        const scene = { ...menu('fiesta', i % 2 === 0), mood, zone: i % 8 };
        const { seconds, notes } = bar(scene, i);
        expect(seconds).toBeGreaterThan(1);
        expect(
          notes.every(
            (n, j) =>
              n.at >= 0 &&
              n.at < seconds &&
              n.length > 0 &&
              (!j || notes[j - 1].at <= n.at) &&
              (n.voice === 'brush' || (n.midi >= 29 && n.midi <= 79)),
          ),
        ).toBe(true);
      }
    }
  });

  it('varía los versos de forma reproducible y resuelve en do o la', () => {
    const scene = menu('classic', false);
    expect(bar(scene, 0)).toEqual(bar(scene, 0));
    expect(bar(scene, 0)).not.toEqual(bar(scene, 8));
    expect(bar(scene, 7).notes[0].midi).toBe(36);
    expect(bar({ ...scene, mood: 'loss' }, 7).notes[0].midi).toBe(33);
    expect(bar({ ...scene, city: true }, 0)).not.toEqual(bar(scene, 0));
  });

  it('sigue la ficha activa en las ocho zonas y prioriza deuda y desenlace', () => {
    const state = addOrReconnectPlayer(createInitialState('TEST'), {
      name: 'Luz',
      avatar: 'fox',
    }).state;
    const p = state.players[0];
    state.turnOrder = [p.id];
    state.phase = 'rolling';
    Object.values(GROUP_META).forEach(({ tiles }, zone) => {
      for (const tile of tiles) {
        p.position = tile;
        expect(sceneFor(state, p.id).zone).toBe(zone);
      }
    });
    expect(sceneFor(state, p.id).themeId).toBe('son_del_valle');
    state.config.map = 'mexico';
    expect(sceneFor(state, p.id).themeId).toBe('cumbia_del_barrio');
    state.config.map = 'valle';
    state.activeEvent = { id: 'feria', title: 'Feria', description: 'D', icon: 'festival', rentMultiplier: 1.1, marketMultiplier: 1.1, bonusGroup: 'huertos', expiresRound: 4 };
    expect(sceneFor(state, p.id).mood).toBe('event');
    expect(sceneFor(state, p.id).themeId).toBe('feria_del_valle');
    state.activeEvent = null;
    state.phase = 'rolling';
    state.config.maxRounds = 12;
    state.roundNumber = 11;
    expect(sceneFor(state, p.id).mood).toBe('finale');
    expect(sceneFor(state, p.id).themeId).toBe('recta_final');
    state.roundNumber = 1;
    state.phase = 'auction';
    expect(sceneFor(state, p.id).mood).toBe('auction');
    expect(sceneFor(state, p.id).themeId).toBe('pulso_subasta');
    state.phase = 'resolving_debt';
    expect(sceneFor(state, p.id).mood).toBe('debt');
    expect(sceneFor(state, p.id).themeId).toBe('tension_deuda');
    state.phase = 'finished';
    state.winnerId = p.id;
    expect(sceneFor(state, p.id).mood).toBe('win');
    expect(sceneFor(state, 'otro').mood).toBe('loss');
    state.config.mode = 'coop';
    expect(sceneFor(state, p.id).mood).toBe('loss');
    state.coopWon = true;
    expect(sceneFor(state, p.id).mood).toBe('win');
  });

  it('limita los niveles y conserva la mezcla al silenciar sin Web Audio', () => {
    expect([-1, NaN, 0.3, 2].map(volume)).toEqual([0, 0, 0.3, 1]);
    const engine = new AudioEngine();
    engine.unlock();
    engine.setMasterVolume(0.5);
    engine.toggleMute();
    engine.playStep();
    expect(engine.getSettings()).toMatchObject({ masterVolume: 0.5, muted: true });
    engine.dispose();
  });
});
