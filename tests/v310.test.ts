import { describe, expect, it } from 'vitest';
import { GROUP_META, STATION_IDS, getAvatarPerkId } from '../src/shared/board';
import {
  BANK_LOAN_INSTALLMENT,
  BANK_LOAN_PRINCIPAL,
  BANK_LOAN_TOTAL,
  RENT_INSURANCE_COST,
  addOrReconnectPlayer,
  buildGroupSpecialty,
  buyRentInsurance,
  calculateNetWorth,
  calculateRent,
  createInitialState,
  getJailFine,
  getUpgradeCost,
  playDealCard,
  repayBankLoan,
  rollDice,
  sanitizeStateForClient,
  startGame,
  takeBankLoan,
  updateSecretMissions,
} from '../src/shared/engine';
import { parseMessage, validConfig } from '../src/worker/protocol';
import { renderActionDock, renderBankModalHtml, renderTileInspectorHtml, renderWinnerHtml } from '../src/client/ui/controls';
import { renderModePickerModalHtml, renderProFeaturesStrip } from '../src/client/ui/lobby';
import { TILES } from '../src/shared/board';

function makeProState(seedVal = 0.42) {
  let s = createInitialState('PRO', () => seedVal, {
    mode: 'classic',
    maxRounds: 20,
    houseRules: {
      luckyDie: true,
      dealCards: true,
      secretMissions: true,
      characterPerks: true,
      groupUpgrades: true,
      modernBank: true,
      valleyEvents: true,
    },
  });
  const p1 = addOrReconnectPlayer(s, { name: 'Ana', avatar: 'fox' });
  s = p1.state;
  const p2 = addOrReconnectPlayer(s, { name: 'Beto', avatar: 'cow' });
  s = p2.state;
  s = startGame(s, p1.session!.playerId, () => seedVal).state;
  return { state: s, p1Id: p1.session!.playerId, p2Id: p2.session!.playerId };
}

describe('Monopolio Bravío v3.10.0', () => {
  it('tira Dado de la Suerte cuando está activo', () => {
    const { state, p1Id } = makeProState(0.75); // bonus face
    const beforeMoney = state.players[0].money;
    const res = rollDice(state, p1Id, () => 0.75);
    expect(res.error).toBeUndefined();
    expect(res.state.lastLuckyDie).toBeTruthy();
    expect(res.state.lastLuckyDie?.playerId).toBe(p1Id);
    expect(res.state.players[0].money).toBeGreaterThanOrEqual(beforeMoney);
  });

  it('juega cartas de trato (Cupón 25%, Escudo, Bono, Trato Relámpago)', () => {
    const { state, p1Id } = makeProState();
    state.players[0].dealCards = ['bono_plaza', 'escudo_renta', 'descuento_25'];

    const bonus = playDealCard(state, p1Id, 'bono_plaza');
    expect(bonus.error).toBeUndefined();
    expect(bonus.state.players[0].money).toBe(state.players[0].money + 60);

    const shield = playDealCard(bonus.state, p1Id, 'escudo_renta');
    expect(shield.error).toBeUndefined();
    expect(shield.state.players[0].rentShield).toBe(true);

    shield.state.phase = 'awaiting_buy';
    shield.state.pendingTileId = 1; // $60 -> $45
    const beforeBuy = shield.state.players[0].money;
    const buyRes = playDealCard(shield.state, p1Id, 'descuento_25');
    expect(buyRes.error).toBeUndefined();
    expect(buyRes.state.properties[1].ownerId).toBe(p1Id);
    expect(buyRes.state.players[0].money).toBe(beforeBuy - 45);
    expect(buyRes.state.moments?.biggestPurchase?.amount).toBe(45);
  });

  it('asigna, oculta al rival y premia misiones secretas', () => {
    const { state, p1Id, p2Id } = makeProState();
    expect(state.players[0].secretMission).toBeTruthy();
    expect(state.players[1].secretMission).toBeTruthy();

    const sanitizedForP1 = sanitizeStateForClient(state, p1Id);
    expect(sanitizedForP1.players[0].secretMission?.hidden).toBeFalsy();
    expect(sanitizedForP1.players[1].secretMission?.hidden).toBe(true);

    // Complete mission for p1
    const m = state.players[0].secretMission!;
    m.id = 'own_4_props';
    m.target = 4;
    m.reward = 150;
    state.properties[1].ownerId = p1Id;
    state.properties[3].ownerId = p1Id;
    state.properties[6].ownerId = p1Id;
    state.properties[8].ownerId = p1Id;
    const before = state.players[0].money;
    updateSecretMissions(state);
    expect(state.players[0].secretMission?.completed).toBe(true);
    expect(state.players[0].money).toBe(before + 150);
    expect(p2Id).not.toBe(p1Id);
  });

  it('aplica habilidades de personaje equilibradas y permite desactivarlas', () => {
    expect(getAvatarPerkId('fox')).toBe('start_bonus');
    expect(getAvatarPerkId('cow')).toBe('rent_discount');
    expect(getAvatarPerkId('pig')).toBe('build_discount');
    expect(getAvatarPerkId('comisario')).toBe('jail_discount');

    const { state } = makeProState();
    const builder = { ...state.players[0], avatar: 'pig' as const };
    const tile = TILES[1];
    expect(getUpgradeCost(state, builder, tile)).toBe(45);

    const disabledState = { ...state, config: { ...state.config, houseRules: { ...state.config.houseRules, characterPerks: false } } };
    expect(getUpgradeCost(disabledState, builder, tile)).toBe(50);
    expect(getJailFine(disabledState, { ...state.players[0], avatar: 'owl' })).toBe(50);
    expect(getJailFine(disabledState, { ...state.players[0], avatar: 'comisario' })).toBe(25);
  });

  it('mejora especial 3D (+20% renta) y tabla de Red de Transporte ($30/$60/$120/$220)', () => {
    const { state, p1Id } = makeProState();
    const [t1, t2] = GROUP_META.huertos.tiles;
    state.properties[t1] = { ownerId: p1Id, level: 1, mortgaged: false, specialty: false };
    state.properties[t2] = { ownerId: p1Id, level: 1, mortgaged: false, specialty: false };
    const rentBefore = calculateRent(state, t1, 7);
    const res = buildGroupSpecialty(state, p1Id, t1);
    expect(res.error).toBeUndefined();
    expect(res.state.properties[t1].specialty).toBe(true);
    expect(calculateRent(res.state, t1, 7)).toBeGreaterThan(rentBefore);

    // Transport network table in inspector matches engine
    res.state.properties[STATION_IDS[0]].ownerId = p1Id;
    res.state.properties[STATION_IDS[1]].ownerId = p1Id;
    const html = renderTileInspectorHtml(res.state, STATION_IDS[0], p1Id);
    expect(html).toContain('$30');
    expect(html).toContain('$60');
    expect(html).toContain('$120');
    expect(html).toContain('$220');
    expect(html).toContain('Red 2/4');
  });

  it('Banca Moderna: préstamo transparente, abono y seguro de renta', () => {
    const { state, p1Id } = makeProState();
    const before = state.players[0].money;
    const loan = takeBankLoan(state, p1Id);
    expect(loan.error).toBeUndefined();
    expect(loan.state.players[0].money).toBe(before + BANK_LOAN_PRINCIPAL);
    expect(loan.state.players[0].bankLoan).toBe(BANK_LOAN_TOTAL);
    // Net worth reflects the loan honestly
    expect(calculateNetWorth(loan.state, p1Id)).toBe(before - 20);

    const ins = buyRentInsurance(loan.state, p1Id);
    expect(ins.error).toBeUndefined();
    expect(ins.state.players[0].rentInsurance).toBe(true);
    expect(ins.state.players[0].money).toBe(before + BANK_LOAN_PRINCIPAL - RENT_INSURANCE_COST);

    const repay = repayBankLoan(ins.state, p1Id);
    expect(repay.error).toBeUndefined();
    expect(repay.state.players[0].bankLoan).toBe(0);
    expect(BANK_LOAN_INSTALLMENT).toBe(55);

    const bankHtml = renderBankModalHtml(ins.state, p1Id);
    expect(bankHtml).toContain('Banca Moderna');
    expect(bankHtml).toContain('Misión secreta');
    expect(bankHtml).toContain('Seguro activo');

    const buyingState = { ...loan.state, phase: 'awaiting_buy' as const };
    const insBuying = buyRentInsurance(buyingState, p1Id);
    expect(insBuying.error).toBeUndefined();
    expect(insBuying.state.players[0].rentInsurance).toBe(true);

    const debtState = { ...loan.state, phase: 'resolving_debt' as const };
    const insDebt = buyRentInsurance(debtState, p1Id);
    expect(insDebt.error).toBe('Resuelve tu deuda antes de comprar el seguro.');
    const debtBankHtml = renderBankModalHtml(debtState, p1Id);
    expect(debtBankHtml).toContain('disabled');
    expect(debtBankHtml).toContain('Resuelve tu deuda antes de comprar seguro');
  });

  it('renderiza Paquete Pro en vista previa, tarjeta de momentos y valida protocolo online', () => {
    const strip = renderProFeaturesStrip({ luckyDie: true, dealCards: true }, true, true);
    expect(strip).toContain('Paquete Pro');
    expect(strip).toContain('Dado de la suerte');
    expect(strip).toContain('Activar todo');

    const picker = renderModePickerModalHtml({
      selectedMode: 'duel',
      shared: false,
      map: 'valle',
      houseRules: { luckyDie: true },
    });
    expect(picker).toContain('pro-features-box');

    const { state, p1Id } = makeProState();
    state.phase = 'finished';
    state.winnerId = p1Id;
    state.moments = {
      biggestPurchase: { playerName: 'Ana', tileName: 'Centro Comunitario', amount: 400, kind: 'buy' },
      biggestRent: { payerName: 'Beto', ownerName: 'Ana', tileName: 'Centro Comunitario', amount: 180 },
      biggestComeback: { playerName: 'Ana', lowMoney: 120, finalWorth: 1800, recovery: 1680 },
    };
    const winHtml = renderWinnerHtml(state, { myPlayerId: p1Id, isLocal: true });
    expect(winHtml).toContain('Momentos de la partida');
    expect(winHtml).toContain('Copiar tarjeta');

    state.phase = 'resolving_debt';
    state.pendingDebt = { debtorId: p1Id, creditorId: null, amount: 9999, reason: 'Renta' };
    state.players[0].money = 50;
    const dockHtml = renderActionDock(state, p1Id);
    expect(dockHtml).toContain('Préstamo +$200');

    expect(validConfig({ houseRules: { luckyDie: true, dealCards: true, secretMissions: true, characterPerks: true, groupUpgrades: true, modernBank: true } })).toBe(true);
    expect(parseMessage(JSON.stringify({ type: 'PLAY_DEAL_CARD', cardId: 'bono_plaza' }))).toBeTruthy();
    expect(parseMessage(JSON.stringify({ type: 'PLAY_DEAL_CARD', cardId: 'invalida' }))).toBeNull();
    expect(parseMessage(JSON.stringify({ type: 'TAKE_LOAN' }))).toBeTruthy();
    expect(parseMessage(JSON.stringify({ type: 'BUY_INSURANCE' }))).toBeTruthy();
    expect(parseMessage(JSON.stringify({ type: 'BUILD_SPECIALTY', tileId: 1 }))).toBeTruthy();
  });
});
