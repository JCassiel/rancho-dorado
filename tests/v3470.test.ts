import { describe, expect, it } from 'vitest';
import { addBotPlayer, addOrReconnectPlayer, createInitialState, startGame } from '../src/shared/engine';
import { mulberry32 } from '../src/shared/rng';
import { buildSmartCounterOffer, evaluateTradeFairness } from '../src/shared/tradeValuation';
import { canSendEmote, EMOTE_COOLDOWN_MS, pickBotEmoteReaction } from '../src/shared/emotes';
import { advanceCoachStep, COACH_STEPS, shouldAutoStartCoach } from '../src/client/ui/coachTutorial';
import { extractMatchHighlights, renderHighlightReelHtml } from '../src/client/ui/shareCard';
import { createDefaultProfile } from '../src/client/progression';
import { APP_VERSION } from '../src/shared/version';

function makeTestState() {
  const rng = mulberry32(42);
  let s = createInitialState('TEST', rng, { mode: 'classic' });
  const h = addOrReconnectPlayer(s, { name: 'Ana', avatar: 'fox' });
  s = h.state;
  const p1 = h.session!.playerId;
  s = addBotPlayer(s, p1, 'medium').state;
  s = startGame(s, p1, rng).state;
  const p2 = s.players.find((p) => p.id !== p1)!.id;
  return { state: s, p1, p2 };
}

describe('v3.47.0 · Ideas de Manolo (5 features completas)', () => {
  it('expone APP_VERSION 3.47.0', () => {
    expect(APP_VERSION).toBe('3.47.0');
  });

  describe('Valoración inteligente de trueques y contraoferta 1 toque', () => {
    it('clasifica un intercambio de efectivo igual como Justo', () => {
      const { state, p1, p2 } = makeTestState();
      const v = evaluateTradeFairness(state, p1, p1, p2, 100, 100, [], []);
      expect(v.verdict).toBe('fair');
      expect(v.symbol).toBe('✓');
      expect(v.delta).toBe(0);
    });

    it('clasifica un trato muy desigual como Riesgoso', () => {
      const { state, p1, p2 } = makeTestState();
      const v = evaluateTradeFairness(state, p1, p1, p2, 400, 50, [], []);
      expect(v.verdict).toBe('risky');
      expect(v.symbol).toBe('⚠');
      expect(v.delta).toBe(-350);
      expect(v.explanation.length).toBeGreaterThan(10);
    });

    it('penaliza regalar un monopolio y ofrece contraoferta equilibrada sin auto-aceptar', () => {
      const { state, p1, p2 } = makeTestState();
      // Give p1 tile 1 (huertos) and p2 tile 3 (completes huertos for p2!)
      state.properties[1] = { ...state.properties[1], ownerId: p1 };
      state.properties[3] = { ...state.properties[3], ownerId: p2 };

      // p2 asks p1 for tile 1 for only $10
      const incoming = {
        id: 'tr1',
        fromId: p2,
        toId: p1,
        offerMoney: 10,
        requestMoney: 0,
        offerTiles: [],
        requestTiles: [1],
        offerJailCards: 0,
        requestJailCards: 0,
        createdAt: Date.now(),
      };
      const evalIncoming = evaluateTradeFairness(
        state, p1, incoming.fromId, incoming.toId,
        incoming.offerMoney, incoming.requestMoney,
        incoming.offerTiles, incoming.requestTiles,
      );
      expect(evalIncoming.verdict).toBe('risky');
      expect(evalIncoming.give.completedGroups.length).toBeGreaterThan(0);

      const counter = buildSmartCounterOffer(state, incoming);
      expect(counter.requestMoney).toBeGreaterThan(incoming.offerMoney);
      expect(counter.offerTiles).toEqual([1]);

      const evalCounter = evaluateTradeFairness(
        state, p1, p1, p2,
        counter.offerMoney, counter.requestMoney,
        counter.offerTiles, counter.requestTiles,
      );
      expect(evalCounter.delta).toBeGreaterThan(evalIncoming.delta);
    });
  });

  describe('Tutorial interactivo (coach marks)', () => {
    it('tiene 5 pasos y solo auto-inicia la primera vez en partida local', () => {
      expect(COACH_STEPS.length).toBe(5);
      expect(shouldAutoStartCoach({ coachDone: false }, true)).toBe(true);
      expect(shouldAutoStartCoach({ coachDone: true }, true)).toBe(false);
      expect(shouldAutoStartCoach({ coachDone: false }, false)).toBe(false);
    });

    it('avanza correctamente y marca done al finalizar el paso 5', () => {
      expect(advanceCoachStep(0)).toEqual({ next: 1, done: false });
      expect(advanceCoachStep(3)).toEqual({ next: 4, done: false });
      expect(advanceCoachStep(4)).toEqual({ next: 4, done: true });
    });
  });

  describe('Emotes anti-spam y bots reactivos', () => {
    it('bloquea envíos repetidos dentro de la ventana de cooldown', () => {
      const t0 = 10_000;
      expect(canSendEmote(t0, t0 + 500)).toBe(false);
      expect(canSendEmote(t0, t0 + EMOTE_COOLDOWN_MS)).toBe(true);
    });

    it('genera reacción contextual del bot según personalidad', () => {
      const rNeg = pickBotEmoteReaction('🤝', 'negociador', () => 0);
      expect(rNeg?.emoji).toBe('🤝');
      const rSav = pickBotEmoteReaction('🤝', 'ahorrador', () => 0);
      expect(rSav?.phrase).toMatch(/conviene/i);
      expect(pickBotEmoteReaction('', 'negociador')).toBeNull();
    });
  });

  describe('Highlights animados y accesibilidad persistente', () => {
    it('extrae highlights y renderiza el reel HTML', () => {
      const { state, p1, p2 } = makeTestState();
      state.moments = {
        biggestPurchase: { playerName: 'Ana', tileName: 'Corral Kikirikí', amount: 120, kind: 'buy' },
        biggestRent: { payerName: 'Bot', ownerName: 'Ana', tileName: 'Corral Kikirikí', amount: 90 },
      };
      const hl = extractMatchHighlights(state);
      expect(hl.length).toBeGreaterThanOrEqual(3);
      const html = renderHighlightReelHtml(hl, 1);
      expect(html).toContain('hl-reel');
      expect(html).toContain('Compra clave');
      expect(p1).not.toBe(p2);
    });

    it('inicializa campos de coach y accesibilidad con defaults seguros', () => {
      const p = createDefaultProfile();
      expect(p.coachDone).toBe(false);
      expect(p.coachStep).toBe(0);
      expect(p.settings.textScale).toBe('normal');
      expect(p.settings.colorblind).toBe(false);
    });
  });
});
