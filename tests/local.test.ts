import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LocalController, readLocalSave } from '../src/client/localController';
import { decideBotAction } from '../src/shared/bots';
import { MODE_DESCRIPTIONS } from '../src/shared/content';
import type { GameMode, GameState } from '../src/shared/types';

const start = (mode: GameMode = 'quick', shared = true, resume = readLocalSave()) =>
  new LocalController({
    name: 'Luna',
    avatar: 'fox',
    botCount: 1,
    botDifficulty: 'hard',
    shared,
    resume,
    config: MODE_DESCRIPTIONS.find((m) => m.id === mode)!.preset,
    onState() {},
    onError(message) {
      throw new Error(message);
    },
  });

describe('Partida en el dispositivo', () => {
  beforeEach(() => {
    const slots = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => slots.get(k),
      setItem: (k: string, v: string) => slots.set(k, v),
      removeItem: (k: string) => slots.delete(k),
    });
    vi.stubGlobal('window', globalThis);
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  it('restaura el mismo lanzamiento diario sin volver a sortear ni cambiar de jugador', () => {
    const game = start('daily');
    const save = readLocalSave();
    game.send({ type: 'ROLL_DICE' });
    const second = start('daily', true, save);
    second.send({ type: 'ROLL_DICE' });
    expect(second.getState().lastDice).toEqual(game.getState().lastDice);
    expect(second.getPlayerId()).toBe(game.getPlayerId());
  });
  it('recupera partidas guardadas antes de que existiera el registro de descubrimientos', () => {
    const game = start();
    const save = readLocalSave()!;
    const oldState: Partial<GameState> = { ...save.state };
    delete oldState.discoveries;
    const resumed = start('quick', true, { ...save, state: oldState as GameState });
    expect(resumed.getState().discoveries).toEqual({});
    resumed.dispose();
    game.dispose();
  });
  it('entrega el móvil al destinatario del trueque y después al jugador activo', () => {
    const g = start();
    const [a, b] = g.getState().players;
    g.send({
      type: 'PROPOSE_TRADE',
      offer: {
        toId: b.id,
        offerMoney: 5,
        requestMoney: 0,
        offerTiles: [],
        requestTiles: [],
        offerJailCards: 0,
        requestJailCards: 0,
      },
    });
    expect(g.getPlayerId()).toBe(b.id);
    g.send({ type: 'ACCEPT_TRADE', tradeId: g.getState().pendingTrade!.id });
    expect(g.getPlayerId()).toBe(a.id);
    expect(g.getState().players[1].money).toBe(1205);
  });
  it('programa un plazo futuro y descuenta las pausas', () => {
    const game = start();
    const save = readLocalSave()!;
    game.dispose();
    save.state.turnDeadlineAt = Date.now() + 3000;
    const resumed = start('quick', true, save);
    vi.advanceTimersByTime(1000);
    resumed.pause(true);
    vi.advanceTimersByTime(5000);
    resumed.pause(false);
    vi.advanceTimersByTime(1999);
    expect(resumed.getState().lastDice).toBeNull();
    vi.advanceTimersByTime(1);
    expect(resumed.getState().lastDice).toHaveLength(2);
    resumed.dispose();
  });
  it('pausa y recupera el turno de la IA', () => {
    const g = start('classic', false);
    const save = readLocalSave()!;
    save.state.currentTurnIndex = 1;
    const restored = start('classic', false, save);
    restored.pause(true);
    vi.advanceTimersByTime(5000);
    expect(restored.getState().lastDice).toBeNull();
    restored.pause(false);
    vi.advanceTimersByTime(900);
    expect(restored.getState().lastDice).toHaveLength(2);
    restored.dispose();
    g.dispose();
  });
  it.each(['duel','boom','sprint','quick', 'daily', 'coop', 'teams', 'fiesta'] as const)(
    'termina %s sin bloquear turnos y retira el guardado',
    (mode) => {
      const g = start(mode);
      expect(g.getState().players.every((p) => !p.isBot)).toBe(true);
      for (let i = 0; i < 800 && g.getState().phase !== 'finished'; i++) {
        const s = structuredClone(g.getState());
        const player = s.players.find((p) => p.id === g.getPlayerId())!;
        player.isBot = true;
        const action = decideBotAction(s, player.id, () => 0.4);
        expect(action).toBeTruthy();
        g.send(action!);
      }
      expect(g.getState().phase).toBe('finished');
      expect(readLocalSave()).toBeUndefined();
    },
  );
  it('preserva nombres y avatares únicos para 3 jugadores reales en el mismo dispositivo', () => {
    const g = new LocalController({
      shared: true,
      sharedPlayers: [
        { name: 'Cassiel', avatar: 'fox' },
        { name: 'Elena', avatar: 'cat' },
        { name: 'Mateo', avatar: 'cow' },
      ],
      name: 'Cassiel',
      avatar: 'fox',
      config: { mode: 'classic', map: 'valle' },
      botCount: 0,
      botDifficulty: 'medium',
      onState: () => {},
      onError: () => {},
    });
    const players = g.getState().players;
    expect(players).toHaveLength(3);
    expect(players.every((p) => !p.isBot)).toBe(true);
    expect(players.map((p) => p.name)).toEqual(['Cassiel', 'Elena', 'Mateo']);
    expect(new Set(players.map((p) => p.avatar)).size).toBe(3);
    g.dispose();
  });
  it('permite sumar vecinos IA a una partida con jugadores reales en el mismo dispositivo', () => {
    const g = new LocalController({
      shared: true,
      sharedPlayers: [
        { name: 'Ana', avatar: 'fox' },
        { name: 'Luis', avatar: 'cat' },
      ],
      sharedBotCount: 1,
      name: 'Ana',
      avatar: 'fox',
      config: { mode: 'classic', map: 'valle' },
      botCount: 0,
      botDifficulty: 'medium',
      onState: () => {},
      onError: () => {},
    });
    const players = g.getState().players;
    expect(players).toHaveLength(3);
    expect(players.filter((p) => !p.isBot).map((p) => p.name)).toEqual(['Ana', 'Luis']);
    expect(players.filter((p) => p.isBot)).toHaveLength(1);
    g.dispose();
  });
});

