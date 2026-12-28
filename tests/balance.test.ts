import { describe, expect, it } from 'vitest';
import { dispatchAction, findPendingBotId } from '../src/shared/actions';
import { decideBotAction, getBotPersonality, type BotPersonality } from '../src/shared/bots';
import {
  addBotPlayer,
  addOrReconnectPlayer,
  calculateNetWorth,
  createInitialState,
  resolveAuction,
  startGame,
} from '../src/shared/engine';
import { mulberry32 } from '../src/shared/rng';
import type { BotDifficulty, GameMode, MapId } from '../src/shared/types';

function simulateMatch(opts: {
  seed: number;
  map: MapId;
  mode: GameMode;
  maxRounds: number;
  valleyEvents?: boolean;
  difficulties: BotDifficulty[];
}) {
  const rng = mulberry32(opts.seed);
  let state = createInitialState('BAL', rng, {
    map: opts.map,
    mode: opts.mode,
    maxRounds: opts.maxRounds,
    auctionEnabled: true,
    weatherEvents: true,
    houseRules: { valleyEvents: Boolean(opts.valleyEvents) },
  });
  const host = addOrReconnectPlayer(state, { name: 'BotHost', avatar: 'fox' });
  state = host.state;
  const hostId = host.session!.playerId;
  state.players[0].isBot = true;
  state.players[0].botDifficulty = opts.difficulties[0];

  for (let i = 1; i < opts.difficulties.length; i++) {
    const added = addBotPlayer(state, hostId, opts.difficulties[i]);
    if (!added.error) state = added.state;
  }

  state = startGame(state, hostId, rng).state;
  let steps = 0;
  let builds = 0;
  let unmortgages = 0;
  while (state.phase !== 'finished' && steps < 2400) {
    steps++;
    const botId = findPendingBotId(state);
    if (!botId) {
      if (state.phase === 'auction' && state.auction) {
        state = resolveAuction(state).state;
        continue;
      }
      break;
    }
    const action = decideBotAction(state, botId, rng);
    if (!action) {
      if (state.phase === 'auction' && state.auction) {
        state = resolveAuction(state).state;
        continue;
      }
      break;
    }
    if (action.type === 'BUILD') builds++;
    if (action.type === 'UNMORTGAGE') unmortgages++;
    const res = dispatchAction(state, botId, action, rng);
    if (!res || res.error) break;
    state = res.state;
  }

  const totalRent = state.players.reduce((s, p) => s + p.stats.rentCollected, 0);
  const netWorths = state.players.map((p) => calculateNetWorth(state, p.id));
  return { state, steps, builds, unmortgages, totalRent, netWorths };
}

describe('Balance económico y personalidades de IA', () => {
  it('distribuye personalidades de forma determinista', () => {
    const seen = new Set<BotPersonality>();
    const samples = [
      { id: 'b1', avatar: 'fox' as const, name: 'Lola' },
      { id: 'b2', avatar: 'cow' as const, name: 'Beto' },
      { id: 'b3', avatar: 'owl' as const, name: 'Sofi' },
      { id: 'b4', avatar: 'cat' as const, name: 'Pepe' },
      { id: 'b5', avatar: 'dog' as const, name: 'Tito' },
      { id: 'b6', avatar: 'bee' as const, name: 'Meli' },
      { id: 'b7', avatar: 'frog' as const, name: 'Rana' },
      { id: 'b8', avatar: 'duck' as const, name: 'Pato' },
    ];
    for (const s of samples) {
      const p1 = getBotPersonality(s);
      const p2 = getBotPersonality(s);
      expect(p1).toBe(p2);
      seen.add(p1);
    }
    expect(seen.size).toBeGreaterThanOrEqual(3);
  });

  it('termina partidas simuladas sin bloqueos ni valores inválidos en ambos mapas', () => {
    const scenarios: Array<{ seed: number; map: MapId; mode: GameMode; maxRounds: number; valleyEvents?: boolean }> = [
      { seed: 101, map: 'valle', mode: 'classic', maxRounds: 16, valleyEvents: true },
      { seed: 202, map: 'mexico', mode: 'classic', maxRounds: 16, valleyEvents: true },
      { seed: 303, map: 'valle', mode: 'quick', maxRounds: 14 },
      { seed: 404, map: 'mexico', mode: 'quick', maxRounds: 14 },
      { seed: 505, map: 'valle', mode: 'fiesta', maxRounds: 15, valleyEvents: true },
      { seed: 606, map: 'mexico', mode: 'fiesta', maxRounds: 15, valleyEvents: true },
    ];

    let totalRentAll = 0;
    for (const sc of scenarios) {
      const res = simulateMatch({
        ...sc,
        difficulties: ['easy', 'medium', 'hard', 'medium'],
      });
      expect(res.state.phase).toBe('finished');
      expect(res.steps).toBeGreaterThan(20);
      expect(res.steps).toBeLessThan(2400);
      for (const p of res.state.players) {
        expect(Number.isFinite(p.money)).toBe(true);
        expect(Number.isNaN(p.money)).toBe(false);
      }
      for (const nw of res.netWorths) {
        expect(Number.isFinite(nw)).toBe(true);
        expect(nw).toBeGreaterThanOrEqual(0);
      }
      totalRentAll += res.totalRent;
    }
    expect(totalRentAll).toBeGreaterThan(0);
  });

  it('mantiene balance razonable en 24 partidas IA vs IA con el Paquete Pro activo', () => {
    const perkWins: Record<string, number> = {};
    const perkPlayed: Record<string, number> = {};
    let luckyRolls = 0;
    let missionsDone = 0;
    let specialties = 0;
    let loans = 0;

    for (let i = 0; i < 24; i++) {
      const map: MapId = i % 2 === 0 ? 'valle' : 'mexico';
      const rng = mulberry32(1000 + i * 37);
      let state = createInitialState('PRO', rng, {
        map,
        mode: 'classic',
        maxRounds: 15,
        auctionEnabled: true,
        weatherEvents: true,
        houseRules: {
          valleyEvents: true,
          luckyDie: true,
          dealCards: true,
          secretMissions: true,
          characterPerks: true,
          groupUpgrades: true,
          modernBank: true,
        },
      });
      const host = addOrReconnectPlayer(state, { name: 'BotHost', avatar: map === 'mexico' ? 'pregon' : 'fox' });
      state = host.state;
      const hostId = host.session!.playerId;
      state.players[0].isBot = true;
      state.players[0].botDifficulty = 'medium';
      for (let b = 1; b < 4; b++) {
        const added = addBotPlayer(state, hostId, 'medium');
        if (!added.error) state = added.state;
      }
      state = startGame(state, hostId, rng).state;

      let steps = 0;
      while (state.phase !== 'finished' && steps < 2200) {
        steps++;
        const botId = findPendingBotId(state);
        if (!botId) {
          if (state.phase === 'auction' && state.auction) {
            state = resolveAuction(state).state;
            continue;
          }
          break;
        }
        const action = decideBotAction(state, botId, rng);
        if (!action) {
          if (state.phase === 'auction' && state.auction) {
            state = resolveAuction(state).state;
            continue;
          }
          break;
        }
        if (action.type === 'BUILD_SPECIALTY') specialties++;
        if (action.type === 'TAKE_LOAN') loans++;
        const res = dispatchAction(state, botId, action, rng);
        if (!res || res.error) break;
        state = res.state;
        if (action.type === 'ROLL_DICE' && state.lastLuckyDie) luckyRolls++;
      }

      expect(state.phase).toBe('finished');
      for (const p of state.players) {
        expect(Number.isFinite(p.money)).toBe(true);
        perkPlayed[p.avatar] = (perkPlayed[p.avatar] ?? 0) + 1;
        if (p.secretMission?.completed) missionsDone++;
      }
      if (state.winnerId) {
        const w = state.players.find((p) => p.id === state.winnerId);
        if (w) perkWins[w.avatar] = (perkWins[w.avatar] ?? 0) + 1;
      }
    }

    const summary = `24 partidas Pro IA vs IA · dado suerte ${luckyRolls} · misiones cumplidas ${missionsDone} · mejoras 3D ${specialties} · préstamos ${loans}`;
    console.log(summary);
    expect(luckyRolls).toBeGreaterThan(0);
    expect(missionsDone).toBeGreaterThan(0);
    for (const [av, wins] of Object.entries(perkWins)) {
      const played = perkPlayed[av] ?? 1;
      if (played >= 6) {
        expect(wins / played).toBeLessThanOrEqual(0.6);
      }
    }
  });
});
