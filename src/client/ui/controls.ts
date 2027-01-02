import { computeDangerRadar } from '../../shared/emotes';
import { postcard } from './postcard';
import { extractMatchHighlights, renderHighlightReelHtml } from './shareCard';
import { getQuickOfferPrice } from '../../shared/mapEvents';
import {
  AVATARS,
  BANK_HOTELS,
  BANK_HOUSES,
  GROUP_META, GROUP_MARK,
  JAIL_FINE,
  tilesFor,
  stagesFor,
  getMortgageValue,
  getUnmortgageCost,
} from '../../shared/board';
import {
  acquisitionBonus, calculateNetWorth, harvestIncome, HARVEST_PER_LEVEL, calculateRent,
  BANK_LOAN_INSTALLMENT, BANK_LOAN_PRINCIPAL, BANK_LOAN_TOTAL,
  RENT_INSURANCE_COST, RENT_INSURANCE_THRESHOLD,
  getBuildingSupply,
  getJailFine,
  getPropertyBuyPrice,
  getUpgradeCost,
  groupHasImprovements,
  groupHasMortgaged,
  ownsFullGroup,
} from '../../shared/engine';
import { DEAL_CARDS_META, GROUP_SPECIALTY_COST, GROUP_SPECIALTY_META, MODE_DESCRIPTIONS } from '../../shared/content';
import { BOT_PERSONALITY_META, getBotPersonality, getRivalMemoryLine } from '../../shared/bots';
import { getLevelFromXp } from '../../shared/achievements';
import { getNextUnlock, type PlayerProfile } from '../progression';
import type { ActiveEvent, BotDifficulty, CardEffect, DealCardId, GameState, LastCardDrawn, MapId } from '../../shared/types';
import { getModeIconName, getTileIconName, pxIcon, pxPortrait, type PixelIconName } from './pixelArt';

function groupSeal(tile: ReturnType<typeof tilesFor>[number]) {
  if (!tile.group) return '';
  return `<span class="group-seal" style="--band:${GROUP_META[tile.group].color}" title="${esc(tile.zone)}">${GROUP_MARK[tile.group]}</span>`;
}

function esc(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function countPlayerProperties(state: GameState, playerId: string): number {
  let count = 0;
  for (const prop of Object.values(state.properties)) {
    if (prop.ownerId === playerId) count += 1;
  }
  return count;
}

export function renderActionDock(state: GameState, myPlayerId: string, isSpectator = false): string {
  const me = state.players.find((p) => p.id === myPlayerId);
  const current = state.players.find((p) => p.id === state.turnOrder[state.currentTurnIndex]);
  const isMyTurn = current?.id === myPlayerId;

  if (isSpectator || !me || me.bankrupt) {
    const specNote = (state.spectatorCount ?? 0) > 0 ? ` · ${state.spectatorCount} viendo` : '';
    return `<div class="dock-status-pill spectator-pill">${pxIcon('eye', 18)} <span>${isSpectator ? 'Modo espectador' : 'Estás observando la partida'}${specNote}</span></div>`;
  }

  // Incoming trade alert
  if (state.pendingTrade && state.pendingTrade.toId === myPlayerId) {
    const from = state.players.find((p) => p.id === state.pendingTrade!.fromId);
    const t = state.pendingTrade;
    const goods = (money:number, ids:number[], passes:number) =>
      [money && '$'+money, ...ids.map(id=>esc(tilesFor(state.config.map)[id].name) + (state.properties[id].mortgaged ? ' (hipotecada)' : '')), passes && passes+' pases']
        .filter(Boolean).join(', ') || 'Nada';
    return `
      <div class="action-parchment accent-gold">
        <div class="ap-header">
          <span class="ap-title">
            ${from ? pxPortrait(from.avatar, 24) : pxIcon('trade', 20)}
            <span>Trueque de ${esc(from?.name ?? 'Vecino')}</span>
          </span>
        </div>
        <div class="trade-summary">Recibes <b>${goods(t.offerMoney,t.offerTiles,t.offerJailCards)}</b><br>
          Entregas <b>${goods(t.requestMoney,t.requestTiles,t.requestJailCards)}</b></div>
        <div class="ap-buttons">
          <button type="button" class="btn btn-primary" id="btn-accept-trade">${pxIcon('check', 16)} Aceptar</button>
          <button type="button" class="btn btn-danger" id="btn-reject-trade">${pxIcon('cross', 16)} Rechazar</button>
          <button type="button" class="btn btn-parchment" id="btn-open-trade-detail">Negociar</button>
        </div>
      </div>
    `;
  }

  if (state.pendingTrade?.fromId === myPlayerId) {
    const target = state.players.find(p => p.id === state.pendingTrade!.toId);
    return `<button class="btn btn-gold btn-hero" id="btn-open-trade-detail">Oferta a ${esc(target?.name ?? 'vecino')} · Ver o cancelar</button>`;
  }

  if (state.phase === 'auction' && state.auction) {
    const tile = tilesFor(state.config.map)[state.auction.tileId];
    const leader = state.players.find((p) => p.id === state.auction!.highestBidderId);
    const hasPassed = state.auction.passedIds.includes(myPlayerId);
    const minBid = Math.max(10, state.auction.highestBid + 10);
    const secs = Math.max(0, Math.ceil((state.auction.endsAt - Date.now()) / 1000));

    const baseRent = tile.rents ? tile.rents[0] : (tile.type === 'station' ? 25 : 0);
    const lowCashBid = me.money - minBid < 100 && me.money >= minBid;

    return `
      <div class="action-parchment accent-gold auction-compact">
        <div class="ap-header">
          <span class="ap-title">
            ${pxIcon('hammer', 18)}
            <span>Subasta · ${esc(tile.name)}</span>
          </span>
          <span class="ap-timer tabular">${pxIcon('clock', 15)} <span data-auction-clock>${secs}s</span></span>
        </div>
        <div class="ap-sub purchase-quote">
          Mejor puja <strong class="tabular">$${state.auction.highestBid}</strong> (${leader ? esc(leader.name) : 'sin pujas'}) · Saldo <strong class="tabular">$${me.money}</strong>${lowCashBid ? ' · ⚠ Efectivo bajo' : ''}
        </div>
        ${
          leader?.id === myPlayerId
            ? `<div class="dock-status-pill">Vas ganando · Te quedarían $${me.money - state.auction.highestBid}</div>`
            : hasPassed
            ? `<div class="dock-status-pill">${pxIcon('clock', 16)} <span>Pasaste · esperando cierre...</span></div>`
            : `<div class="ap-buttons">
                <button type="button" class="btn btn-primary" data-bid="${minBid}" ${me.money < minBid ? 'disabled' : ''}>+$10 ($${minBid})</button>
                <button type="button" class="btn btn-gold" data-bid="${minBid + 40}" ${me.money < minBid + 40 ? 'disabled' : ''}>+$50 ($${minBid + 40})</button>
                <button type="button" class="btn btn-parchment" id="btn-pass-auction">Pasar</button>
              </div>`
        }
      </div>
    `;
  }

  if (state.phase === 'resolving_debt' && state.pendingDebt) {
    const creditor = state.pendingDebt.creditorId
      ? state.players.find((p) => p.id === state.pendingDebt!.creditorId)
      : undefined;
    if (state.pendingDebt.debtorId === myPlayerId) {
      const canPay = me.money >= state.pendingDebt.amount;
      const shortfall = Math.max(0, state.pendingDebt.amount - me.money);
      const allTiles = tilesFor(state.config.map);
      let rescueBtn = '';
      if (!canPay) {
        if (state.config.houseRules?.modernBank && !(me.bankLoan && me.bankLoan > 0)) {
          rescueBtn = `<button type="button" class="btn btn-gold" id="btn-rescue-loan">Préstamo +$${BANK_LOAN_PRINCIPAL}</button>`;
        } else {
          const sellEntry = Object.entries(state.properties).find(([tidStr, pr]) => {
            if (pr.ownerId !== myPlayerId || pr.level <= 0) return false;
            const t = allTiles[Number(tidStr)];
            if (!t?.group) return false;
            const maxL = Math.max(...GROUP_META[t.group].tiles.map((id) => state.properties[id]?.level ?? 0));
            return pr.level === maxL;
          });
          if (sellEntry) {
            const tid = Number(sellEntry[0]);
            const t = allTiles[tid];
            rescueBtn = `<button type="button" class="btn btn-gold" data-rescue-sell="${tid}">Vender obra (+$${Math.floor((t.upgradeCost ?? 0) / 2)})</button>`;
          } else {
            const mortEntry = Object.entries(state.properties).find(([tidStr, pr]) => {
              if (pr.ownerId !== myPlayerId || pr.mortgaged) return false;
              const t = allTiles[Number(tidStr)];
              return Boolean(t && (!t.group || !groupHasImprovements(state, t.group)));
            });
            if (mortEntry) {
              const tid = Number(mortEntry[0]);
              const t = allTiles[tid];
              rescueBtn = `<button type="button" class="btn btn-gold" data-rescue-mortgage="${tid}">Hipotecar (+$${getMortgageValue(t)})</button>`;
            }
          }
        }
      }
      return `
        <div class="action-parchment accent-danger debt-compact">
          <div class="ap-header">
            <span class="ap-title"><span>${esc(state.pendingDebt.reason)}${creditor ? ` · ${esc(creditor.name)}` : ' · Banco'}</span></span>
            <span class="ap-price danger tabular">$${state.pendingDebt.amount}</span>
          </div>
          <div class="ap-sub purchase-quote">${canPay ? `Saldo $${me.money}` : `<strong>Faltan $${shortfall}</strong> · Saldo $${me.money}`}</div>
          <div class="ap-buttons">
            <button type="button" class="btn btn-primary" id="btn-resolve-debt" ${canPay ? '' : 'disabled'}>Pagar $${state.pendingDebt.amount}</button>
            ${rescueBtn}
            <button type="button" class="btn btn-parchment" id="btn-open-props-debt">Fincas</button>
            <button type="button" class="btn btn-danger" id="btn-bankrupt">Quiebra</button>
          </div>
        </div>
      `;
    }
    const debtor = state.players.find((p) => p.id === state.pendingDebt!.debtorId);
    return `
      <div class="dock-status-pill">
        ${debtor ? pxPortrait(debtor.avatar, 24) : pxIcon('clock', 18)}
        <span>${esc(debtor?.name ?? 'Vecino')} resuelve un pago de $${state.pendingDebt.amount}...</span>
      </div>
    `;
  }

  if (!isMyTurn) {
    return `
      <div class="dock-status-pill">
        ${current ? pxPortrait(current.avatar, 26) : pxIcon('clock', 18)}
        <span>Turno de <strong>${esc(current?.name ?? '...')}</strong>${current?.isBot ? ' (Vecino IA)' : ''}</span>
      </div>
    `;
  }

  const renderDealHandBar = () => {
    if (!state.config.houseRules?.dealCards || !me.dealCards?.length) return '';
    const playable = me.dealCards.filter((id) => id !== 'descuento_25') as DealCardId[];
    if (!playable.length) return '';
    return `<div class="deal-hand-bar" role="group" aria-label="Cartas de trato">
      ${playable.map((cid) => {
        const meta = DEAL_CARDS_META[cid];
        const disabled = cid === 'escudo_renta' && me.rentShield;
        return `<button type="button" class="deal-chip-btn" data-play-deal="${cid}" title="${esc(meta.short)}" ${disabled ? 'disabled' : ''}>
          ${pxIcon('card', 14)} <span>${esc(meta.title)}</span>
        </button>`;
      }).join('')}
    </div>`;
  };

  if (state.phase === 'rolling') {
    if (me.inJail) {
      const fine = getJailFine(state, me);
      const jailNote = me.jailTurns >= 2
        ? `Último intento · sin dobles pagas $${fine}`
        : `Dobles gratis · Fianza $${fine} · Carta libera`;
      return `
        <div class="action-parchment accent-jail jail-compact">
          <div class="ap-header">
            <span class="ap-title">${pxIcon('jail', 18)} <span>En la Cárcel</span></span>
            <span class="ap-badge tabular">Intento ${me.jailTurns + 1}/3</span>
          </div>
          <div class="ap-sub purchase-quote">${esc(jailNote)}</div>
          <div class="ap-buttons">
            <button type="button" class="btn btn-primary" id="btn-roll">Tirar dobles</button>
            <button type="button" class="btn btn-gold" id="btn-pay-jail" ${me.money < fine ? 'disabled' : ''}>Pagar $${fine}</button>
            <button type="button" class="btn btn-parchment" id="btn-use-jail-card" ${me.jailCards > 0 ? '' : 'disabled'}>Carta (${me.jailCards})</button>
          </div>
        </div>
      `;
    }
    const visitNote = me.position === 10
      ? `<div class="visit-chip">Casilla 10 · Solo de visita</div>`
      : '';
    return `
      ${visitNote}
      ${renderDealHandBar()}
      ${(() => {
      const tiles = tilesFor(state.config.map);
      const dCount = !me.inJail
        ? computeDangerRadar(me.position, tiles.length, (tid) => {
            const pr = state.properties[tid];
            if (!pr?.ownerId || pr.ownerId === me.id || pr.mortgaged) return 0;
            return calculateRent(state, tid, 7, me.id);
          }, me.money).filter((r) => r.danger).length
        : 0;
      return `<div class="dock-turn-cue">Tu turno · Tira los dados${dCount > 0 ? ` · ⚠ ${dCount} cara${dCount > 1 ? 's' : ''}` : ''}</div>`;
    })()}
      <button type="button" class="btn btn-roll-hero" id="btn-roll">
        <span class="roll-icon-wrap">${pxIcon('dice', 26)}</span>
        <span class="roll-text">Tirar Dados</span>
      </button>
    `;
  }

  if (state.phase === 'awaiting_buy' && state.pendingTileId !== null) {
    const tile = tilesFor(state.config.map)[state.pendingTileId];
    const basePrice = tile.price ?? 0;
    const price = getPropertyBuyPrice(state, tile);
    const hasPlazaDiscount = price < basePrice;
    const canBuy = me.money >= price;
    const hasCoupon = Boolean(state.config.houseRules?.dealCards && me.dealCards?.includes('descuento_25'));
    const couponPrice = Math.max(10, Math.round(price * 0.75));
    const canCoupon = hasCoupon && me.money >= couponPrice;
    const bonus = acquisitionBonus(state, me.stats.propertiesBought + 1);
    const balanceAfter = me.money - price + bonus;
    const after = { ...state, properties: { ...state.properties,
      [tile.id]: { ownerId: me.id, level: 0, mortgaged: false } } };
    const rent = (roll: number) => calculateRent(after, tile.id, roll);
    const rentLabel = tile.type === 'utility' ? `$${rent(2)}–$${rent(12)}` : '$' + rent(7);
    const completes = Boolean(tile.group && ownsFullGroup(after, me.id, tile.group));
    const groupColor = tile.group ? GROUP_META[tile.group].color : '#8A5A32';
    const groupTiles = tile.group ? GROUP_META[tile.group].tiles : null;
    const ownedAfter = groupTiles ? groupTiles.filter((id) => id === tile.id || state.properties[id]?.ownerId === me.id).length : 0;
    const lowCash = canBuy && balanceAfter < 150;
    const metaParts = [
      `Renta ${rentLabel}`,
      canBuy ? `Saldo $${balanceAfter}${bonus ? ` (+$${bonus})` : ''}` : `Faltan $${price - me.money}`,
    ];
    if (hasPlazaDiscount) metaParts.unshift(`Día de Plaza −10% (antes $${basePrice})`);
    if (completes) metaParts.push('¡Completa grupo!');
    else if (groupTiles) metaParts.push(`Grupo ${ownedAfter}/${groupTiles.length}`);
    if (lowCash) metaParts.push(`⚠ Te quedan $${balanceAfter}`);
    return `
      <div class="action-parchment accent-meadow buy-compact" style="--buy-group:${groupColor}">
        <div class="ap-header">
          <button type="button" class="ap-title buy-name-btn" data-inspect="${tile.id}" title="Ver ficha completa">
            ${groupSeal(tile)}
            <span class="buy-name-text">${esc(tile.name)}</span>
          </button>
          <span class="ap-price tabular">$${price}</span>
        </div>
        <div class="ap-sub purchase-quote">${metaParts.join(' · ')}</div>
        <div class="ap-buttons">
          <button type="button" class="btn btn-primary" id="btn-buy" ${canBuy ? '' : 'disabled'}>
            <span>Comprar $${price}</span>
          </button>
          ${hasCoupon ? `<button type="button" class="btn btn-gold" data-play-deal="descuento_25" ${canCoupon ? '' : 'disabled'}>
            <span>−25% ($${couponPrice})</span>
          </button>` : ''}
          <button type="button" class="btn btn-parchment" id="btn-decline">
            <span>${state.config.auctionEnabled ? 'Subastar' : 'Pasar'}</span>
          </button>
        </div>
      </div>
    `;
  }

  if (state.phase === 'turn_end') {
    const extraRoll = state.rolledDoubles && !me.inJail;
    return `
      ${renderDealHandBar()}
      <div class="dock-turn-cue">${extraRoll ? '¡Sacaste dobles! Vuelve a tirar' : 'Tu turno · Mejora, negocia o termina'}</div>
      <button type="button" class="btn ${extraRoll ? 'btn-gold' : 'btn-primary'} btn-hero" id="btn-end-turn">
        ${pxIcon(extraRoll ? 'dice' : 'check', 22)}
        <span>${extraRoll ? 'Tirar de nuevo (Dobles)' : 'Terminar Turno'}</span>
      </button>
    `;
  }

  return `<div class="dock-status-pill">${pxIcon('sunflower', 18)} <span>Listo para continuar...</span></div>`;
}

export function renderPlayersModalHtml(
  state: GameState,
  myPlayerId: string,
  rivalMemory?: Record<string, { winsAgainst: number; lossesAgainst: number }>,
): string {
  const currentId = state.turnOrder[state.currentTurnIndex];
  return `
    <div class="villager-roster">
      ${state.players
        .map((p) => {
          const av = AVATARS.find((a) => a.id === p.avatar) ?? AVATARS[0];
          const propsCount = countPlayerProperties(state, p.id);
          const netWorth = calculateNetWorth(state, p.id);
          const isTurn = p.id === currentId;
          const tile = tilesFor(state.config.map)[p.position];
          const monopolies = Object.values(GROUP_META).filter((g) => g.tiles.every((tid) => state.properties[tid]?.ownerId === p.id)).length;
          const botPersonality = p.isBot ? getBotPersonality(p) : null;
          const botMeta = botPersonality ? BOT_PERSONALITY_META[botPersonality] : null;
          const mem = p.isBot ? rivalMemory?.[p.avatar] : undefined;
          const memLine = botPersonality ? getRivalMemoryLine(p.name, botPersonality, mem) : '';
          return `
          <div class="villager-card ${isTurn ? 'is-turn' : ''} ${p.id === myPlayerId ? 'is-me' : ''} ${p.bankrupt ? 'is-bankrupt' : ''}" style="--p-color:${p.color};" data-focus-player="${p.id}">
            <div class="vc-portrait-frame">
              ${pxPortrait(p.avatar, 48)}
            </div>
            <div class="vc-body">
              <div class="vc-name-row">
                <strong>${esc(p.name)}</strong>
                ${isTurn ? '<span class="pill-tag pill-turn">Turno actual</span>' : ''}
                ${p.id === myPlayerId ? '<span class="pill-tag pill-me">Tú</span>' : ''}
                ${botMeta ? `<span class="pill-tag pill-bot" title="${esc(botMeta.trait)}">${pxIcon('bot', 12)} IA · ${esc(botMeta.label)}</span>` : ''}
                ${mem && (mem.winsAgainst > 0 || mem.lossesAgainst > 0) ? `<span class="pill-tag v313-wl-pill tabular">${mem.winsAgainst}V-${mem.lossesAgainst}D</span>` : ''}
                ${p.inJail ? `<span class="pill-tag pill-warn">${pxIcon('jail', 12)} Cárcel</span>` : ''}
                ${monopolies > 0 ? `<span class="pill-tag pill-mono">★ ${monopolies}</span>` : ''}
              </div>
              <div class="vc-sub">${esc(av.title)} · En ${esc(tile?.name ?? 'Plaza')}</div>
              ${botMeta ? `<div class="v313-rival-line">${esc(memLine)}</div>` : ''}
              <div class="vc-stats">
                <span class="vc-stat money tabular">${pxIcon('coin', 15)} $${p.money}</span>
                <span class="vc-stat wealth-stat tabular">Pat. $${netWorth}</span>
                <span class="vc-stat tabular">${pxIcon('barn', 15)} ${propsCount} prop.</span>
                ${p.team ? `<span class="vc-stat">${pxIcon(p.team === 'sol' ? 'sun' : 'water', 14)} Equipo ${p.team === 'sol' ? 'Sol' : 'Río'}</span>` : ''}
              </div>
            </div>
          </div>
          <details class="portfolio" data-owner="${p.id}"><summary>Ver propiedades (${propsCount})</summary>
            ${propsCount ? renderMyPropertiesHtml(state,p.id,p.id!==myPlayerId) : '<small>Sin propiedades todavía</small>'}
            ${p.id!==myPlayerId && !p.bankrupt ? `<button class="btn btn-primary" data-trade-owner="${p.id}">Negociar con ${esc(p.name)}</button>` : ''}
          </details>`;
        })
        .join('')}
    </div>
    <p class="modal-hint">Toca cualquier vecino para enfocar su casilla en el tablero 3D.</p>
  `;
}

function cardEffectBadge(effect: CardEffect, map?: MapId): { label: string; tone: 'good' | 'bad' | 'info' } {
  switch (effect.kind) {
    case 'cash':
      return effect.amount >= 0
        ? { label: `+$${effect.amount}`, tone: 'good' }
        : { label: `−$${Math.abs(effect.amount)}`, tone: 'bad' };
    case 'jail_card':
      return { label: 'Carta de Libertad (+1)', tone: 'good' };
    case 'go_to_jail':
      return { label: 'Directo a la Cárcel', tone: 'bad' };
    case 'move_to':
      return { label: `Ir a ${tilesFor(map)[effect.tileId]?.name ?? 'casilla'}`, tone: 'info' };
    case 'move_relative':
      return { label: `${effect.delta >= 0 ? 'Avanza' : 'Retrocede'} ${Math.abs(effect.delta)} casillas`, tone: 'info' };
    case 'nearest_station':
      return { label: 'Próximo transporte', tone: 'info' };
    case 'from_each_player':
      return { label: `+$${effect.amount} de cada vecino`, tone: 'good' };
    case 'to_each_player':
      return { label: `−$${effect.amount} a cada vecino`, tone: 'bad' };
    case 'repairs':
      return { label: `Reparaciones ($${effect.perGranero}/obra · $${effect.perHacienda}/fin)`, tone: 'bad' };
  }
}

export function renderCardDrawnModalHtml(lastCard: LastCardDrawn, map?: MapId, playerMoney?: number, flipped = false): string {
  const isChance = lastCard.card.deck === 'chance';
  const iconKey = (lastCard.card.icon || 'card') as PixelIconName;
  const badge = cardEffectBadge(lastCard.card.effect, map);
  const deckLabel = isChance ? 'Pregón de la Suerte' : 'Buzón del Ministerio';
  return `
    <div class="card-flip-stage ${isChance ? 'deck-chance' : 'deck-community'}">
      <div class="card-flip-inner ${flipped ? 'is-flipped' : ''}">
        <div class="card-face card-back" aria-hidden="${flipped ? 'true' : 'false'}">
          <div class="cb-seal">${pxIcon(isChance ? 'board' : 'mailbox', 38)}</div>
          <div class="cb-label">${deckLabel}</div>
          <div class="cb-hint">Abriendo carta...</div>
        </div>
        <div class="card-face card-front drawn-card-showcase is-hero-card ${isChance ? 'deck-chance' : 'deck-community'}">
          <div class="dc-ribbon">
            ${pxIcon(isChance ? 'board' : 'mailbox', 16)}
            <span>${deckLabel}</span>
          </div>
          <div class="dc-hero-effect tone-${badge.tone}">
            <span class="dc-art-badge">${pxIcon(iconKey, 42)}</span>
            <span class="card-effect-pill tone-${badge.tone}">${esc(badge.label)}</span>
          </div>
          <h3 class="dc-title">${esc(lastCard.card.title)}</h3>
          <p class="dc-body">${esc(lastCard.card.text)}</p>
          <div class="dc-who">Carta para <strong>${esc(lastCard.playerName)}</strong>${playerMoney != null ? ` · Saldo actual: <strong class="tabular">$${playerMoney}</strong>` : ''}</div>
          <button type="button" class="btn btn-primary btn-hero" id="btn-dismiss-card">
            ${pxIcon('check', 18)} <span>Leído</span>
          </button>
        </div>
      </div>
    </div>
  `;
}

export function renderEventCardHtml(event: ActiveEvent, flipped = false): string {
  const iconKey = (event.icon || 'festival') as PixelIconName;
  const pct = Math.round((event.rentMultiplier - 1) * 100);
  const effectLabel = pct === 0 ? 'Rentas normales' : pct > 0 ? `Rentas +${pct}%` : `Rentas ${pct}%`;
  const tone = pct > 0 ? 'bad' : pct < 0 ? 'good' : 'info';
  const bonusGroupName = event.bonusGroup ? GROUP_META[event.bonusGroup]?.name : null;
  return `
    <div class="card-flip-stage deck-event">
      <div class="card-flip-inner ${flipped ? 'is-flipped' : ''}">
        <div class="card-face card-back" aria-hidden="${flipped ? 'true' : 'false'}">
          <div class="cb-seal">${pxIcon('festival', 38)}</div>
          <div class="cb-label">Evento del Valle</div>
          <div class="cb-hint">Abriendo aviso...</div>
        </div>
        <div class="card-face card-front drawn-card-showcase is-hero-card deck-event">
          <div class="dc-ribbon">
            ${pxIcon('festival', 16)}
            <span>Evento del Valle · hasta R${event.expiresRound}</span>
          </div>
          <div class="dc-hero-effect tone-${tone}">
            <span class="dc-art-badge">${pxIcon(iconKey, 42)}</span>
            <span class="card-effect-pill tone-${tone}">${esc(effectLabel)}</span>
          </div>
          <h3 class="dc-title">${esc(event.title)}</h3>
          <p class="dc-body">${esc(event.description)}</p>
          <div class="event-effect-pills">
            <span class="pill-tag">General: ${pct === 0 ? 'sin cambio' : `${pct > 0 ? '+' : ''}${pct}%`}</span>
            ${bonusGroupName ? `<span class="pill-tag pill-mono">${esc(bonusGroupName)}: +25%</span>` : ''}
            <span class="pill-tag">Hasta R${event.expiresRound}</span>
          </div>
          <div class="dc-who">Afecta a todos los vecinos hasta el próximo evento</div>
          <button type="button" class="btn btn-primary btn-hero" id="btn-dismiss-card">
            ${pxIcon('check', 18)} <span>Leído</span>
          </button>
        </div>
      </div>
    </div>
  `;
}

export function renderTileInspectorHtml(state: GameState, tileId: number, myPlayerId: string): string {
  const tile = tilesFor(state.config.map)[tileId];
  const prop = state.properties[tileId];
  const owner = prop?.ownerId ? state.players.find((p) => p.id === prop.ownerId) : undefined;
  const me = state.players.find((p) => p.id === myPlayerId);
  const currentId = state.turnOrder[state.currentTurnIndex];
  const isMyTurn = currentId === myPlayerId;
  const isMine = prop?.ownerId === myPlayerId;
  const isPendingBuyHere = isMyTurn && state.phase === 'awaiting_buy' && state.pendingTileId === tileId;
  const groupMeta = tile.group ? GROUP_META[tile.group] : undefined;

  let actions = '';
  let buildHint = '';

  if (isPendingBuyHere && tile.price != null) {
    const canBuy = (me?.money ?? 0) >= tile.price;
    actions = `
      <div class="ap-buttons" style="margin-top:8px;">
        <button type="button" class="btn btn-primary" id="btn-inspector-buy" ${canBuy ? '' : 'disabled'}>
          ${pxIcon('coin', 18)} <span>Comprar ($${tile.price})</span>
        </button>
        <button type="button" class="btn btn-gold" id="btn-inspector-decline">
          ${pxIcon(state.config.auctionEnabled ? 'hammer' : 'arrowRight', 18)}
          <span>${state.config.auctionEnabled ? 'Subastar' : 'Pasar'}</span>
        </button>
      </div>
    `;
  } else if (isMine && prop) {
    const hasFullGroup = Boolean(tile.group && ownsFullGroup(state, myPlayerId, tile.group));
    const hasMortgagedInGroup = Boolean(tile.group && groupHasMortgaged(state, tile.group));
    const minGroupLevel = tile.group
      ? Math.min(...GROUP_META[tile.group].tiles.map((id) => state.properties[id].level))
      : 0;
    const isEvenBuild = !tile.group || prop.level === minGroupLevel;
    const canBuild =
      tile.type === 'property' &&
      Boolean(tile.group) &&
      Boolean(tile.upgradeCost) &&
      hasFullGroup &&
      !hasMortgagedInGroup &&
      prop.level < 5 &&
      isEvenBuild;

    if (tile.type === 'property' && tile.upgradeCost && prop.level < 5 && !canBuild) {
      if (!hasFullGroup) {
        buildHint = 'Reúne todas las propiedades del grupo para construir.';
      } else if (hasMortgagedInGroup) {
        buildHint = 'Deshipoteca el grupo antes de construir.';
      } else if (!isEvenBuild) {
        buildHint = 'Sube tus propiedades del grupo de forma pareja.';
      }
    }

    const canSell =
      tile.type === 'property' &&
      Boolean(tile.group) &&
      prop.level > 0 &&
      prop.level === Math.max(...GROUP_META[tile.group!].tiles.map((id) => state.properties[id].level));

    const canMortgage =
      !prop.mortgaged && (!tile.group || !groupHasImprovements(state, tile.group));

    const buildCost = getUpgradeCost(state, me, tile);
    const canSpecialty = Boolean(
      state.config.houseRules?.groupUpgrades &&
      tile.type === 'property' &&
      tile.group &&
      hasFullGroup &&
      !hasMortgagedInGroup &&
      prop.level >= 1 &&
      !prop.specialty &&
      (me?.money ?? 0) >= GROUP_SPECIALTY_COST,
    );
    const specMeta = tile.group ? GROUP_SPECIALTY_META[tile.group] : null;

    actions = `
      ${tile.rents && prop.level<5 ? `<p class="harvest">Renta actual $${calculateRent(state,tileId,7,myPlayerId)} → $${calculateRent({...state,properties:{...state.properties,[tileId]:{...prop,level:prop.level+1}}},tileId,7,myPlayerId)} al construir${state.config.map!=='mexico' ? ' · +$'+HARVEST_PER_LEVEL+' de cosecha por vuelta' : ''}</p>` : ''}
      ${prop.specialty && specMeta ? `<div class="ti-hint">★ <span>${esc(specMeta.name)} activa (+20% renta)</span></div>` : ''}
      ${buildHint ? `<div class="ti-hint">${pxIcon('lamp', 15)} <span>${esc(buildHint)}</span></div>` : ''}
      <div class="ap-buttons" style="margin-top:8px;">
        ${
          tile.type === 'property' && tile.upgradeCost
            ? `<button type="button" class="btn btn-primary" data-build="${tile.id}" ${canBuild ? '' : 'disabled'}>
                ${pxIcon('arrowUp', 16)}
                <span>${prop.level >= 5 ? 'Nivel Máximo' : `${buildActionLabel(prop.level)} ($${buildCost})`}</span>
              </button>`
            : ''
        }
        ${
          state.config.houseRules?.groupUpgrades && tile.type === 'property' && specMeta && !prop.specialty
            ? `<button type="button" class="btn btn-gold" data-build-specialty="${tile.id}" ${canSpecialty ? '' : 'disabled'}>
                ${pxIcon('sparkle', 16)}
                <span>${esc(specMeta.name)} ($${GROUP_SPECIALTY_COST})</span>
              </button>`
            : ''
        }
        ${
          tile.type === 'property' && prop.level > 0
            ? `<button type="button" class="btn btn-parchment" data-sell="${tile.id}" ${canSell ? '' : 'disabled'}>
                Vender (+$${Math.floor((tile.upgradeCost ?? 0) / 2)})
              </button>`
            : ''
        }
        ${
          prop.mortgaged
            ? `<button type="button" class="btn btn-gold" data-unmortgage="${tile.id}">
                Deshipotecar (-$${getUnmortgageCost(tile)})
              </button>`
            : `<button type="button" class="btn btn-danger" data-mortgage="${tile.id}" ${canMortgage ? '' : 'disabled'}>
                Hipotecar (+$${getMortgageValue(tile)})
              </button>`
        }
      </div>
    `;
  } else if (owner && !owner.bankrupt && prop && prop.level === 0 && tile.price != null) {
    const suggested = getQuickOfferPrice(tile.price, prop.mortgaged);
    const canAffordOffer = (me?.money ?? 0) >= suggested && !state.pendingTrade;
    actions = `
      <div class="ap-buttons" style="margin-top:8px;">
        <button type="button" class="btn btn-primary" data-quick-offer-tile="${tile.id}" data-quick-offer-owner="${owner.id}" data-quick-offer-price="${suggested}" ${canAffordOffer ? '' : 'disabled'} title="Enviar oferta rápida por $${suggested}">
          ${pxIcon('coin', 16)} <span>Ofrecer $${suggested}</span>
        </button>
        <button type="button" class="btn btn-gold" data-trade-owner="${owner.id}">
          ${pxIcon('trade', 18)} <span>Proponer trueque</span>
        </button>
      </div>
    `;
  }

  const statusBadge = prop?.mortgaged
    ? `<span class="deed-status-badge is-mortgaged">Hipotecada</span>`
    : isMine
      ? `<span class="deed-status-badge is-mine">Tuya</span>`
      : owner
        ? `<span class="deed-status-badge is-rival">De ${esc(owner.name)}</span>`
        : tile.price
          ? `<span class="deed-status-badge is-free">Disponible</span>`
          : '';
  const st = stagesFor(state.config.map);
  const canTradeMine = isMine && prop && prop.level === 0 && !prop.mortgaged && tile.price != null;
  const ownedStations = owner
    ? tilesFor(state.config.map).filter((t) => t.type === 'station' && state.properties[t.id]?.ownerId === owner.id && !state.properties[t.id]?.mortgaged).length
    : 0;
  const ownedUtilities = owner
    ? tilesFor(state.config.map).filter((t) => t.type === 'utility' && state.properties[t.id]?.ownerId === owner.id && !state.properties[t.id]?.mortgaged).length
    : 0;
  const rentGridHtml = tile.rents
    ? `<div class="rent-grid tabular">
        <div class="rent-cell ${owner && !prop?.mortgaged && (prop?.level ?? 0) === 0 ? 'is-active-lvl' : ''}"><span>Base</span><strong>$${tile.rents[0]}</strong></div>
        <div class="rent-cell"><span>Región ×2</span><strong>$${tile.rents[0] * 2}</strong></div>
        <div class="rent-cell ${owner && !prop?.mortgaged && prop?.level === 1 ? 'is-active-lvl' : ''}"><span>1 · ${esc(st[1])}</span><strong>$${tile.rents[1]}</strong></div>
        <div class="rent-cell ${owner && !prop?.mortgaged && prop?.level === 2 ? 'is-active-lvl' : ''}"><span>2 · ${esc(st[2])}</span><strong>$${tile.rents[2]}</strong></div>
        <div class="rent-cell ${owner && !prop?.mortgaged && prop?.level === 3 ? 'is-active-lvl' : ''}"><span>3 · ${esc(st[3])}</span><strong>$${tile.rents[3]}</strong></div>
        <div class="rent-cell ${owner && !prop?.mortgaged && prop?.level === 4 ? 'is-active-lvl' : ''}"><span>4 · ${esc(st[4])}</span><strong>$${tile.rents[4]}</strong></div>
        <div class="rent-cell ${owner && !prop?.mortgaged && prop?.level === 5 ? 'is-active-lvl' : ''}"><span>5 · ${esc(st[5])}</span><strong>$${tile.rents[5]}</strong></div>
        <div class="rent-cell is-mort-cell"><span>Hipoteca</span><strong>$${getMortgageValue(tile)}</strong></div>
      </div>
      <p class="ti-mortgage-note tabular">Levantar hipoteca: <strong>$${getUnmortgageCost(tile)}</strong> (+10%) · $0 renta hipotecada.</p>`
    : tile.type === 'station'
      ? `<div class="rent-grid tabular">
          <div class="rent-cell ${ownedStations === 1 ? 'is-active-lvl' : ''}"><span>1 ruta</span><strong>$30</strong></div>
          <div class="rent-cell ${ownedStations === 2 ? 'is-active-lvl' : ''}"><span>2 rutas</span><strong>$60</strong></div>
          <div class="rent-cell ${ownedStations === 3 ? 'is-active-lvl' : ''}"><span>3 rutas</span><strong>$120</strong></div>
          <div class="rent-cell ${ownedStations === 4 ? 'is-active-lvl' : ''}"><span>4 rutas</span><strong>$220</strong></div>
          <div class="rent-cell is-mort-cell" style="grid-column:span 2"><span>Red ${owner ? `${ownedStations}/4` : 'de transporte'} · Hipoteca</span><strong>$${getMortgageValue(tile)} · Levantar $${getUnmortgageCost(tile)}</strong></div>
        </div>`
      : tile.type === 'utility'
        ? `<div class="rent-grid tabular">
            <div class="rent-cell ${ownedUtilities === 1 ? 'is-active-lvl' : ''}"><span>1 servicio</span><strong>Dados ×5</strong></div>
            <div class="rent-cell ${ownedUtilities === 2 ? 'is-active-lvl' : ''}"><span>2 servicios</span><strong>Dados ×12</strong></div>
            <div class="rent-cell is-mort-cell" style="grid-column:span 2"><span>Hipoteca</span><strong>$${getMortgageValue(tile)} · Levantar $${getUnmortgageCost(tile)}</strong></div>
          </div>`
        : '';

  return `
    <div class="tile-inspector deed-card ${prop?.mortgaged ? 'is-mortgaged' : ''}" style="--deed-color:${groupMeta?.color ?? '#865138'}">
      <div class="ti-hero">
        ${postcard(tile, state.config.map, prop?.level ?? 0)}
        <div class="ti-hero-meta">
          ${
            groupMeta
              ? `<span class="ti-group-pill" style="background:${groupMeta.color};">${groupSeal(tile)} ${esc(state.config.map === 'mexico' ? tile.zone : groupMeta.name)}</span>`
              : `<span class="ti-group-pill" style="background:#865138;">${esc(tile.zone)}</span>`
          }
          ${statusBadge}
        </div>
      </div>
      ${
        tile.price
          ? `<div class="ti-summary-bar tabular">
              <span><strong>$${tile.price}</strong><small>Precio</small></span>
              <span><strong>${owner ? `${esc(owner.name)}` : 'Libre'}</strong><small>Dueño</small></span>
              <span><strong>${prop?.mortgaged ? 'Hip.' : tile.type === 'property' ? `N${prop?.level ?? 0}` : '—'}</strong><small>Nivel</small></span>
            </div>`
          : tile.description ? `<p class="ti-desc">${esc(tile.description)}</p>` : ''
      }
      ${
        tile.group && groupMeta
          ? (() => {
              const allTiles = tilesFor(state.config.map);
              const myOwned = groupMeta.tiles.filter((id) => state.properties[id]?.ownerId === myPlayerId).length;
              const missing = groupMeta.tiles.length - myOwned;
              return `<div class="group-progress-box" style="--g-color:${groupMeta.color}">
                <div class="gpb-head">
                  <strong>Progreso del grupo (${myOwned}/${groupMeta.tiles.length})</strong>
                  <small>${missing === 0 ? '★ Grupo completo: renta ×2 y obras' : `Te falta${missing === 1 ? '' : 'n'} ${missing} para renta ×2 y obras`}</small>
                </div>
                <div class="gpb-tiles">
                  ${groupMeta.tiles.map((gid) => {
                    const gt = allTiles[gid];
                    const gp = state.properties[gid];
                    const gOwner = gp?.ownerId ? state.players.find((pl) => pl.id === gp.ownerId) : null;
                    const cls = gp?.ownerId === myPlayerId ? 'is-mine' : gOwner ? 'is-rival' : 'is-free';
                    const lbl = gp?.ownerId === myPlayerId ? 'Tuya' : gOwner ? gOwner.name.split(' ')[0] : 'Libre';
                    return `<span class="gpb-chip ${cls}">${esc(gt.name)} · <b>${esc(lbl)}</b></span>`;
                  }).join('')}
                </div>
              </div>`;
            })()
          : ''
      }
      ${rentGridHtml}
      ${actions}
      <div class="deed-footer-row">
        ${canTradeMine ? `<button type="button" class="btn btn-parchment btn-compact" data-trade-tile="${tile.id}">${pxIcon('trade', 15)} Negociar</button>` : ''}
        <button type="button" class="btn btn-parchment btn-compact btn-focus-tile" data-focus-tile="${tile.id}">
          ${pxIcon('camera', 15)} <span>Ver en tablero</span>
        </button>
      </div>
    </div>
  `;
}

export const TURISTA_DENOMS = [500, 200, 100, 50, 20, 10, 5, 1] as const;

export function breakIntoBills(amount: number): Array<{ denom: number; count: number }> {
  let rem = Math.max(0, Math.floor(amount));
  const out: Array<{ denom: number; count: number }> = [];
  for (const d of TURISTA_DENOMS) {
    const count = Math.floor(rem / d);
    if (count > 0) {
      out.push({ denom: d, count });
      rem -= count * d;
    }
  }
  return out;
}

export function renderTuristaBillsHtml(amount: number, compact = false): string {
  const bills = breakIntoBills(amount);
  if (!bills.length) {
    return `<span class="bill-empty">$0 en efectivo</span>`;
  }
  return `<div class="turista-bills ${compact ? 'is-compact' : ''}">
    ${bills
      .slice(0, compact ? 5 : 8)
      .map(
        ({ denom, count }) =>
          `<span class="bill-chip bill-${denom} tabular" title="${count} billete${count === 1 ? '' : 's'} de $${denom}">
            <small>×${count}</small>
            <strong>$${denom}</strong>
          </span>`,
      )
      .join('')}
  </div>`;
}

export function renderBankModalHtml(state: GameState, myPlayerId: string | null): string {
  const supply = getBuildingSupply(state);
  const me = myPlayerId ? state.players.find((p) => p.id === myPlayerId) : undefined;
  const allTiles = tilesFor(state.config.map);

  let propValue = 0;
  let buildValue = 0;
  let mortDebt = 0;
  if (me) {
    for (const [idStr, prop] of Object.entries(state.properties)) {
      if (prop.ownerId !== me.id) continue;
      const t = allTiles[Number(idStr)];
      if (!t?.price) continue;
      propValue += t.price;
      buildValue += prop.level * Math.floor((t.upgradeCost ?? 0) / 2);
      if (prop.mortgaged) mortDebt += getMortgageValue(t);
    }
  }
  const netWorth = me ? calculateNetWorth(state, me.id) : 0;

  return `
    <div class="bank-shell">
      ${
        me
          ? `<section class="bank-card">
              <div class="bank-card-head">
                <strong>Tu cartera (${esc(me.name)})</strong>
                <span class="bank-total tabular">$${me.money}</span>
              </div>
              ${renderTuristaBillsHtml(me.money)}
              <div class="bank-breakdown tabular">
                <div><span>Efectivo</span><b>$${me.money}</b></div>
                <div><span>Valor de fincas</span><b>$${propValue}</b></div>
                <div><span>Valor de obras (50%)</span><b>$${buildValue}</b></div>
                ${mortDebt > 0 ? `<div class="is-neg"><span>Hipotecas</span><b>−$${mortDebt}</b></div>` : ''}
                <div class="is-total"><span>Patrimonio total</span><b>$${netWorth}</b></div>
              </div>
            </section>`
          : ''
      }
      <section class="bank-card is-vault">
        <div class="bank-card-head">
          <strong>${pxIcon('townhall', 18)} La Banca del Pueblo</strong>
          <span class="pill-tag">Soles ($)</span>
        </div>
        <div class="bank-supply-grid tabular">
          <div class="bsg-item">${pxIcon('house', 20)}<strong>${supply.housesLeft}/${BANK_HOUSES}</strong><span>Casas</span></div>
          <div class="bsg-item">${pxIcon('estate', 20)}<strong>${supply.hotelsLeft}/${BANK_HOTELS}</strong><span>Haciendas</span></div>
          <div class="bsg-item">${pxIcon('gift', 20)}<strong>$${state.freeParkingPot ?? 0}</strong><span>Bote Feria</span></div>
        </div>
        <p class="bank-hint">Paso por Salida: <strong>$200</strong>${state.config.houseRules?.doubleOnStart ? ' ($400 exacta)' : ''} · Fianza Cárcel: <strong>$${getJailFine(state, me)}</strong> · Hipoteca: <strong>50% (+10% al levantar)</strong>.</p>
        ${
          state.activeEvent
            ? `<div class="bank-event-box">${pxIcon('festival', 18)} <div><strong>${esc(state.activeEvent.title)}</strong><small>${esc(state.activeEvent.description)}</small></div></div>`
            : ''
        }
      </section>
      ${
        me?.secretMission && state.config.houseRules?.secretMissions
          ? `<section class="bank-card is-mission">
              <div class="bank-card-head">
                <strong>${pxIcon('star', 16)} Misión secreta: ${esc(me.secretMission.title)}</strong>
                <span class="pill-tag tabular">${me.secretMission.completed ? '✓ Cumplida' : `${me.secretMission.progress}/${me.secretMission.target}`}</span>
              </div>
              <p class="bank-hint">${esc(me.secretMission.description)} Premio: <strong>+$${me.secretMission.reward}</strong>.</p>
            </section>`
          : ''
      }
      ${(() => {
        if (!me || !state.config.houseRules?.modernBank) return '';
        const isMyTurn = state.turnOrder[state.currentTurnIndex] === me.id;
        const insuranceBlockedReason: string | null = me.rentInsurance
          ? null
          : !isMyTurn
            ? 'Disponible solo en tu turno'
            : state.phase === 'resolving_debt'
              ? 'Resuelve tu deuda antes de comprar seguro'
              : state.phase !== 'rolling' && state.phase !== 'awaiting_buy' && state.phase !== 'turn_end'
                ? 'Espera a que termine la acción actual'
                : me.money < RENT_INSURANCE_COST
                  ? `Necesitas $${RENT_INSURANCE_COST} para comprar el seguro`
                  : null;
        return `<section class="bank-card is-modern-bank">
              <div class="bank-card-head">
                <strong>${pxIcon('coin', 16)} Banca Moderna</strong>
                ${me.bankLoan ? `<span class="pill-tag pill-warn tabular">Debe $${me.bankLoan}</span>` : '<span class="pill-tag">Sin deuda</span>'}
              </div>
              <p class="bank-hint">Préstamo claro: recibes $${BANK_LOAN_PRINCIPAL} y devuelves $${BANK_LOAN_TOTAL} en cuotas de $${BANK_LOAN_INSTALLMENT} al pasar Salida. Seguro: $${RENT_INSURANCE_COST} cubre 50% de 1 renta ≥ $${RENT_INSURANCE_THRESHOLD}.</p>
              <div class="ap-buttons">
                ${
                  me.bankLoan && me.bankLoan > 0
                    ? `<button type="button" class="btn btn-primary btn-compact" id="btn-repay-loan" ${me.money < Math.min(me.bankLoan, BANK_LOAN_INSTALLMENT) ? 'disabled' : ''}>Pagar préstamo ($${me.money >= me.bankLoan ? me.bankLoan : BANK_LOAN_INSTALLMENT})</button>`
                    : `<button type="button" class="btn btn-gold btn-compact" id="btn-take-loan">Pedir préstamo (+$${BANK_LOAN_PRINCIPAL})</button>`
                }
                ${
                  me.rentInsurance
                    ? `<span class="pill-tag pill-mono">✓ Seguro activo</span>`
                    : `<button type="button" class="btn btn-parchment btn-compact" id="btn-buy-insurance" ${insuranceBlockedReason ? 'disabled' : ''}>Comprar seguro ($${RENT_INSURANCE_COST})</button>`
                }
              </div>
              ${insuranceBlockedReason ? `<p class="bank-hint bank-reason">${esc(insuranceBlockedReason)}</p>` : ''}
            </section>`;
      })()}
      <section class="bank-card">
        <div class="bank-card-head"><strong>Denominaciones oficiales</strong></div>
        <div class="turista-bills">
          ${TURISTA_DENOMS.map((d) => `<span class="bill-chip bill-${d} tabular"><strong>$${d}</strong></span>`).join('')}
        </div>
      </section>
    </div>
  `;
}

export type PropsListFilter = 'mine' | 'free' | 'rivals' | 'all';

/** v3.37: verbo de construcción según el nivel siguiente. */
export function buildActionLabel(level: number): string {
  return level >= 4 ? 'Construir hotel' : 'Construir casa';
}

export function renderMyPropertiesHtml(
  state: GameState,
  myPlayerId: string,
  visiting = false,
  filter: PropsListFilter = 'mine',
): string {
  const me = state.players.find((p) => p.id === myPlayerId);
  const allTiles = tilesFor(state.config.map);
  const buyableIds = allTiles.filter((t) => t.price != null).map((t) => t.id);
  const mineIds = buyableIds.filter((id) => state.properties[id]?.ownerId === myPlayerId);
  const freeIds = buyableIds.filter((id) => !state.properties[id]?.ownerId);
  const rivalIds = buyableIds.filter((id) => {
    const o = state.properties[id]?.ownerId;
    return Boolean(o && o !== myPlayerId);
  });

  const activeFilter: PropsListFilter = visiting ? 'mine' : filter;
  const visibleIds = activeFilter === 'mine'
    ? mineIds
    : activeFilter === 'free'
      ? freeIds
      : activeFilter === 'rivals'
        ? rivalIds
        : buyableIds;

  const filterBar = !visiting
    ? `<div class="props-filter-bar" role="tablist" aria-label="Filtrar propiedades">
        <button type="button" class="btn btn-compact ${activeFilter === 'mine' ? 'btn-primary' : 'btn-parchment'}" data-prop-filter="mine" aria-pressed="${activeFilter === 'mine'}">Mías (${mineIds.length})</button>
        <button type="button" class="btn btn-compact ${activeFilter === 'free' ? 'btn-primary' : 'btn-parchment'}" data-prop-filter="free" aria-pressed="${activeFilter === 'free'}">Libres (${freeIds.length})</button>
        <button type="button" class="btn btn-compact ${activeFilter === 'rivals' ? 'btn-primary' : 'btn-parchment'}" data-prop-filter="rivals" aria-pressed="${activeFilter === 'rivals'}">De rivales (${rivalIds.length})</button>
        <button type="button" class="btn btn-compact ${activeFilter === 'all' ? 'btn-primary' : 'btn-parchment'}" data-prop-filter="all" aria-pressed="${activeFilter === 'all'}">Todas (${buyableIds.length})</button>
      </div>`
    : '';

  const debtBanner = !visiting && state.phase === 'resolving_debt' && state.pendingDebt?.debtorId === myPlayerId && me
    ? `<div class="debt-inline-banner">
        <div>
          <strong>Deuda pendiente: $${state.pendingDebt.amount}</strong>
          <span>${me.money >= state.pendingDebt.amount ? '¡Ya te alcanza para liquidar!' : `Te faltan $${state.pendingDebt.amount - me.money}`}</span>
        </div>
        <button type="button" class="btn btn-primary btn-compact" id="btn-resolve-debt-modal" ${me.money >= state.pendingDebt.amount ? '' : 'disabled'}>Pagar</button>
      </div>`
    : '';

  const supply = getBuildingSupply(state);
  const supplyBar = state.config.houseRules?.buildingScarcity !== false
    ? `<div class="supply-bar tabular">
        <span>${pxIcon('house', 14)} Casas: <b>${supply.housesLeft}/${BANK_HOUSES}</b></span>
        <span>${pxIcon('estate', 14)} Haciendas: <b>${supply.hotelsLeft}/${BANK_HOTELS}</b></span>
      </div>`
    : '';

  if (visibleIds.length === 0) {
    const emptyMsg = activeFilter === 'mine'
      ? 'Aún no tienes propiedades. Compra cuando caigas en una casilla disponible.'
      : activeFilter === 'free'
        ? 'No quedan propiedades libres en el tablero.'
        : 'Tus rivales aún no tienen propiedades.';
    return `${debtBanner}${filterBar}${supplyBar}<div class="parchment-notice">${pxIcon('barn', 20)} <span>${emptyMsg}</span></div>`;
  }

  // Group tiles by region/color group, keeping stations & utilities together
  const buckets = new Map<string, { label: string; color: string; full: boolean; owned: number; total: number; iconHtml: string; ids: number[] }>();
  for (const tid of visibleIds) {
    const t = allTiles[tid];
    const key = t.group ? `g:${t.group}` : t.type === 'station' ? 'stations' : 'utilities';
    if (!buckets.has(key)) {
      if (t.group) {
        const meta = GROUP_META[t.group];
        const total = meta.tiles.length;
        const owned = meta.tiles.filter((id) => state.properties[id]?.ownerId === myPlayerId).length;
        buckets.set(key, {
          label: t.zone,
          color: meta.color,
          full: owned === total,
          owned,
          total,
          iconHtml: groupSeal(t),
          ids: [],
        });
      } else if (t.type === 'station') {
        const owned = allTiles.filter((x) => x.type === 'station' && state.properties[x.id]?.ownerId === myPlayerId).length;
        buckets.set(key, { label: 'Caminos y Rutas', color: '#7A5234', full: owned === 4, owned, total: 4, iconHtml: '', ids: [] });
      } else {
        const owned = allTiles.filter((x) => x.type === 'utility' && state.properties[x.id]?.ownerId === myPlayerId).length;
        buckets.set(key, { label: 'Servicios', color: '#2E7C99', full: owned === 2, owned, total: 2, iconHtml: '', ids: [] });
      }
    }
    buckets.get(key)!.ids.push(tid);
  }

  const renderCard = (tid: number) => {
    const tile = allTiles[tid];
    const prop = state.properties[tid];
    const isMine = prop?.ownerId === myPlayerId;
    const isFree = !prop?.ownerId;
    const groupColor = tile.group ? GROUP_META[tile.group].color : tile.type === 'station' ? '#7A5234' : '#2E7C99';
    const stageTxt = prop?.mortgaged
      ? 'HIPOTECADA'
      : isFree
        ? `LIBRE · $${tile.price}`
        : tile.type === 'property'
          ? `${stagesFor(state.config.map)[Math.min(5, prop.level)]} (N${prop.level})`
          : tile.type === 'station'
            ? 'Camino'
            : 'Servicio';
    const liveRent = prop?.mortgaged ? 0 : isFree ? (tile.rents?.[0] ?? 0) : calculateRent(state, tid, 7);
    const hasMonopoly = Boolean(isMine && tile.group && ownsFullGroup(state, myPlayerId, tile.group));
    const groupMort = Boolean(tile.group && groupHasMortgaged(state, tile.group));
    const groupImpr = Boolean(tile.group && groupHasImprovements(state, tile.group));

    const canBuild = Boolean(
      !visiting &&
      isMine &&
      tile.type === 'property' &&
      tile.group &&
      tile.upgradeCost &&
      hasMonopoly &&
      !groupMort &&
      prop.level < 5 &&
      prop.level === Math.min(...GROUP_META[tile.group].tiles.map((id) => state.properties[id].level)) &&
      (state.config.houseRules?.buildingScarcity === false || (prop.level < 4 ? supply.housesLeft > 0 : supply.hotelsLeft > 0)) &&
      (me?.money ?? 0) >= tile.upgradeCost,
    );
    const canSell = Boolean(
      !visiting &&
      isMine &&
      tile.type === 'property' &&
      tile.group &&
      prop.level > 0 &&
      prop.level === Math.max(...GROUP_META[tile.group].tiles.map((id) => state.properties[id].level)),
    );
    const canMortgage = !visiting && isMine && !prop.mortgaged && (!tile.group || !groupImpr);
    const canUnmortgage = !visiting && isMine && prop.mortgaged && (me?.money ?? 0) >= getUnmortgageCost(tile);
    const canTrade = !visiting && isMine && !groupImpr;

    let buildHint = '';
    if (!visiting && isMine && tile.type === 'property' && !canBuild && prop.level < 5 && !prop.mortgaged) {
      if (!hasMonopoly) buildHint = 'Completa la región para construir';
      else if (groupMort) buildHint = 'Levanta la hipoteca del grupo';
      else if (tile.upgradeCost && (me?.money ?? 0) < tile.upgradeCost) buildHint = `Faltan $${tile.upgradeCost - (me?.money ?? 0)} para construir`;
      else buildHint = 'Construye parejo en la región';
    }

    const ladderHtml = tile.type === 'property' && tile.rents && isMine
      ? `<div class="prop-ladder" aria-label="Niveles de renta">
          ${tile.rents.map((r, lv) => `<span class="pl-step ${prop.level === lv && !prop.mortgaged ? 'is-now' : ''}">N${lv} $${r}</span>`).join('')}
        </div>`
      : '';

    const owner = prop?.ownerId ? state.players.find((p) => p.id === prop.ownerId) : null;
    const ownerBadge = owner
      ? `<span class="prop-owner-pill" style="--owner-c:${owner.color}" title="Dueño: ${esc(owner.name)}"><i aria-hidden="true">${esc(owner.name.slice(0, 1).toUpperCase())}</i>${esc(owner.name)}</span>`
      : `<span class="prop-owner-pill is-free-pill">Disponible</span>`;

    return `
      <div class="prop-card ${prop?.mortgaged ? 'is-mortgaged-card' : ''} ${isFree ? 'is-free-card' : ''}" style="border-left:10px solid ${groupColor}" data-focus-tile="${tile.id}">
        <div class="prop-card-head">
          <span class="prop-card-name">
            ${groupSeal(tile)}
            ${pxIcon(getTileIconName(tile.id, tile.type, state.config.map), 20)}
            <strong>${esc(tile.name)}</strong>
          </span>
          <span class="prop-stage-badge ${prop?.mortgaged ? 'is-mortgaged' : ''} ${isFree ? 'is-free' : ''}">${stageTxt}</span>
        </div>
        <div class="prop-owner-row">${ownerBadge}</div>
        <div class="prop-meta-line tabular">
          <span>${prop?.mortgaged ? `Sin cobro ($0) · Deship. $${getUnmortgageCost(tile)}` : isFree ? `Precio: <strong>$${tile.price}</strong> · Renta base $${liveRent}` : `Renta actual: <strong>$${liveRent}</strong>${tile.type === 'utility' ? ' (×7)' : ''}`}</span>
          ${tile.upgradeCost && !prop?.mortgaged ? `<span>Obra: $${tile.upgradeCost}</span>` : ''}
        </div>
        ${ladderHtml}
        ${buildHint ? `<small class="prop-hint">${buildHint}</small>` : ''}
        <div class="prop-quick-actions">
          <button type="button" class="btn btn-parchment btn-compact" data-focus-tile="${tile.id}">
            ${pxIcon('camera', 14)} <span>Ver en tablero</span>
          </button>
          <button type="button" class="btn btn-parchment btn-compact" data-inspect="${tile.id}">
            ${pxIcon('hammer', 14)} <span>${visiting || !isMine ? 'Ficha' : 'Detalles'}</span>
          </button>
          ${canBuild ? `<button type="button" class="btn btn-primary btn-compact" data-build="${tile.id}">+$${tile.upgradeCost} ${buildActionLabel(prop.level)}</button>` : ''}
          ${canSell ? `<button type="button" class="btn btn-parchment btn-compact" data-sell="${tile.id}">Vender (+$${Math.floor((tile.upgradeCost ?? 0) / 2)})</button>` : ''}
          ${!visiting && isMine && prop.mortgaged ? `<button type="button" class="btn btn-gold btn-compact" data-unmortgage="${tile.id}" ${canUnmortgage ? '' : 'disabled'}>Deship. (-$${getUnmortgageCost(tile)})</button>` : ''}
          ${canMortgage ? `<button type="button" class="btn btn-danger btn-compact" data-mortgage="${tile.id}">Hipotecar (+$${getMortgageValue(tile)})</button>` : ''}
          ${canTrade ? `<button type="button" class="btn btn-parchment btn-compact" data-trade-tile="${tile.id}">${pxIcon('trade', 13)} Negociar</button>` : ''}
          ${!visiting && owner && owner.id !== myPlayerId && !owner.bankrupt ? `<button type="button" class="btn btn-gold btn-compact" data-trade-owner="${owner.id}">${pxIcon('trade', 13)} Negociar</button>` : ''}
        </div>
      </div>
    `;
  };

  const buildable = !visiting && activeFilter === 'mine'
    ? mineIds.filter((tid) => {
        const t = allTiles[tid];
        const pr = state.properties[tid];
        if (t.type !== 'property' || !t.group || !t.upgradeCost || !pr || pr.mortgaged || pr.level >= 5) return false;
        if (!ownsFullGroup(state, myPlayerId, t.group) || groupHasMortgaged(state, t.group)) return false;
        if (pr.level !== Math.min(...GROUP_META[t.group].tiles.map((id) => state.properties[id].level))) return false;
        if (state.config.houseRules?.buildingScarcity !== false && (pr.level < 4 ? supply.housesLeft < 1 : supply.hotelsLeft < 1)) return false;
        return true;
      })
    : [];
  const buildableHtml = buildable.length
    ? `<section class="build-now" aria-label="Puedes construir">
        <h3>${pxIcon('hammer', 16)} Puedes construir</h3>
        ${buildable.map((tid) => {
          const t = allTiles[tid];
          const pr = state.properties[tid];
          const cost = getUpgradeCost(state, me, t);
          const next = calculateRent({ ...state, properties: { ...state.properties, [tid]: { ...pr, level: pr.level + 1 } } }, tid, 7, myPlayerId);
          const afford = (me?.money ?? 0) >= cost;
          return `<div class="build-now-row" style="border-left:8px solid ${GROUP_META[t.group!].color}" data-focus-tile="${tid}">
            <span class="bn-info"><strong>${esc(t.name)}</strong><small class="tabular">Nivel ${pr.level} · Costo $${cost} · Renta siguiente $${next}</small></span>
            <button type="button" class="btn btn-primary btn-compact" data-build="${tid}" ${afford ? '' : 'disabled'}>${buildActionLabel(pr.level)}</button>
          </div>`;
        }).join('')}
      </section>`
    : '';

  return `
    ${debtBanner}
    ${filterBar}
    ${supplyBar}
    ${buildableHtml}
    ${activeFilter === 'mine' && state.config.map !== 'mexico' ? `<p class="harvest">Cosecha por vuelta <b>$${harvestIncome(state,myPlayerId)}</b> · Cada nivel suma $${HARVEST_PER_LEVEL} al pasar por la Plaza.</p>` : ''}
    <div class="prop-list">
      ${Array.from(buckets.entries())
        .map(
          ([key, b]) => {
            const missing = b.total - b.owned;
            const statusText = b.full
              ? '★ Región completa'
              : `Te falta${missing === 1 ? '' : 'n'} ${missing} de ${b.total}`;
            const missingChips = activeFilter === 'mine' && !b.full && key.startsWith('g:')
              ? (() => {
                  const gKey = key.slice(2) as keyof typeof GROUP_META;
                  const missingIds = GROUP_META[gKey].tiles.filter((id) => state.properties[id]?.ownerId !== myPlayerId);
                  if (!missingIds.length) return '';
                  return `<div class="prop-missing-chips">${missingIds.map((gid) => {
                    const gt = allTiles[gid];
                    const gp = state.properties[gid];
                    const gOwner = gp?.ownerId ? state.players.find((pl) => pl.id === gp.ownerId) : null;
                    const tag = gOwner ? `De ${gOwner.name.split(' ')[0]}` : `Libre $${gt.price}`;
                    return `<button type="button" class="prop-missing-chip" data-focus-tile="${gid}">${esc(gt.name)} · <b>${esc(tag)}</b></button>`;
                  }).join('')}</div>`;
                })()
              : '';
            return `
          <div class="prop-group-block">
            <div class="prop-group-header" style="--g-color:${b.color}">
              <span>${b.iconHtml}<strong>${esc(b.label)}</strong> · ${b.owned}/${b.total}</span>
              <span class="pill-tag ${b.full ? 'pill-mono' : 'pill-missing'}">${statusText}</span>
            </div>
            ${missingChips}
            ${b.ids.map(renderCard).join('')}
          </div>`;
          },
        )
        .join('')}
    </div>
  `;
}

export function renderRulesHtml(map?:string): string {
  return `
    <div class="rules-list">
      <div class="rule-item">${pxIcon('sunflower', 20)}<p><strong>Objetivo:</strong> Haz crecer tu patrimonio. Sé el último jugador en pie o lidera el patrimonio al final de las rondas.</p></div>
      ${map==='mexico' ? '<div class="rule-item"><p><strong>Barrio del Comal.</strong> Compra tres locales y recibe $75. El contador vuelve a cero y también incluye subastas y reparto inicial. El pregón y el buzón traen sorpresas.</p></div>':''}
      ${map!=='mexico' ? `<div class="rule-item"><p><strong>Cosecha.</strong> Cada nivel de mejora en tus fincas produce $${HARVEST_PER_LEVEL} extra al pasar por la Plaza. Los girasoles indican los niveles construidos.</p></div>` : ''}
      <div class="rule-item">${pxIcon('dice', 20)}<p><strong>Turnos y dados:</strong> Tira 2 dados. Si sacas <em>dobles</em>, vuelves a tirar. Tres dobles seguidos te mandan a la <strong>Cárcel</strong>.</p></div>
      <div class="rule-item">${pxIcon('jail',20)}<p><strong>Cárcel (visita vs preso):</strong> Al caer de paso en la casilla 10 estás <em>solo de visita</em> sin castigo. Si te envían por «Ve a la Cárcel», carta o 3 dobles, puedes salir de 3 formas: <strong>sacar dobles</strong>, <strong>pagar fianza</strong> ($${JAIL_FINE} o la regla de sala) o usar una <strong>Carta de Libertad</strong>. Al 3er intento fallido pagas fianza y avanzas.</p></div>
      <div class="rule-item">${pxIcon('sun', 20)}<p><strong>${map === 'mexico' ? 'Salida' : 'Plaza del Gallo'}:</strong> Cada vez que pases o caigas aquí cobras <strong>$200</strong> (o $400 si activas «Doble en Salida»).</p></div>
      <div class="rule-item">${pxIcon('hammer', 20)}<p><strong>Comprar o subastar:</strong> Al caer en una propiedad libre puedes comprarla o abrir una <strong>subasta rápida</strong> (15 s).</p></div>
      <div class="rule-item">${pxIcon('barn', 20)}<p><strong>Mejoras 3D y escasez:</strong> Al reunir todas las propiedades del mismo grupo mejoras de forma pareja: <em>${stagesFor(map).join(' → ')}</em>. Con escasez clásica hay ${BANK_HOUSES} casas y ${BANK_HOTELS} haciendas en el banco.</p></div>
      <div class="rule-item">${pxIcon('coin',20)}<p><strong>Rentas, hipotecas y bote:</strong> Paga al dueño al visitar su propiedad (un grupo completo duplica la renta base). Hipotecar da 50% en efectivo ($0 renta) y levantarla cuesta +10%. Si activas el <em>Bote de Feria</em>, impuestos y fianzas se acumulan en la casilla 20.</p></div>
      <div class="rule-item">${pxIcon('eye',20)}<p><strong>Espectadores y reglas de casa:</strong> Al crear sala puedes personalizar las reglas de casa y otros amigos pueden entrar con el código en modo <em>Observar</em>.</p></div>
      <div class="rule-item">${pxIcon('trade', 20)}<p><strong>Trueques:</strong> Antes de tirar o al terminar tu jugada, ofrece dinero, Cartas de Libertad o escrituras de zonas sin mejoras. Pulsa Negociar para contraofertar.</p></div>
      <div style="margin-top:8px;"><button type="button" class="btn btn-gold btn-compact" id="btn-replay-coach-rules" style="width:100%;justify-content:center;">${pxIcon('sparkle', 16)} Repetir tutorial interactivo</button></div>
    </div>
  `;
}

export interface RematchChallenge {
  rivalName: string;
  rivalAvatar: string;
  mode: 'duel';
  difficulty: BotDifficulty;
  label: string;
}

export interface WinnerOptions {
  myPlayerId?: string | null;
  isSpectator?: boolean;
  isLocal?: boolean;
  profile?: PlayerProfile;
  xpEarned?: number;
  challenge?: RematchChallenge | null;
}

export function renderWinnerHtml(state: GameState, opts: WinnerOptions = {}): string {
  const ranked = [...state.players].sort(
    (a, b) => calculateNetWorth(state, b.id) - calculateNetWorth(state, a.id),
  );
  const winner = state.players.find((p) => p.id === state.winnerId) ?? ranked[0];
  const me = opts.myPlayerId ? state.players.find((p) => p.id === opts.myPlayerId) : undefined;
  const didIWin = Boolean(
    me &&
      (state.coopWon ||
        (state.config.mode !== 'coop' &&
          (state.winnerId === me.id || (me.team && state.winnerTeam === me.team)))),
  );
  const isCoop = state.config.mode === 'coop';
  const isTeams = state.config.mode === 'teams';
  const isHost = Boolean(
    opts.myPlayerId && state.players.find((p) => p.id === opts.myPlayerId)?.isHost,
  );
  const canRematch = !opts.isSpectator && (opts.isLocal !== false || isHost);

  const heading = isCoop
    ? state.coopWon
      ? 'La Casa del Cabildo está restaurada'
      : 'Fin de la partida cooperativa'
    : isTeams && state.winnerTeam
      ? `Gana el Equipo ${state.winnerTeam === 'sol' ? 'Sol' : 'Río'}`
      : `${esc(winner?.name ?? 'Ganador')} ganó la partida`;

  const topRent = [...state.players].sort((a, b) => b.stats.rentCollected - a.stats.rentCollected)[0];
  const topProps = [...state.players].sort((a, b) => countPlayerProperties(state, b.id) - countPlayerProperties(state, a.id))[0];
  const topBuild = [...state.players].sort((a, b) => b.stats.buildsDone - a.stats.buildsDone)[0];
  const topBuildCount = topBuild?.stats.buildsDone ?? 0;

  const modeMeta = MODE_DESCRIPTIONS.find((m) => m.id === state.config.mode) ?? MODE_DESCRIPTIONS[0];
  const modeGoalStatus = isCoop
    ? (state.coopWon ? `✓ Meta cumplida ($${state.coopFund}/$${state.coopTarget})` : `✗ Meta no alcanzada ($${state.coopFund}/$${state.coopTarget})`)
    : isTeams && state.winnerTeam
      ? `✓ Equipo ${state.winnerTeam === 'sol' ? 'Sol' : 'Río'} domina la tabla`
      : state.config.mode === 'daily'
        ? `✓ Desafío Diario cerrado en R${state.roundNumber}`
        : state.config.maxRounds
          ? `✓ Líder en patrimonio al cierre de R${state.config.maxRounds}`
          : '✓ Último vecino en pie';

  // Build concise 1-line replayability insights
  const myWorth = me ? calculateNetWorth(state, me.id) : 0;
  const winnerWorth = winner ? calculateNetWorth(state, winner.id) : 0;
  const myProps = me ? countPlayerProperties(state, me.id) : 0;
  const bestPlayText = me
    ? state.moments?.biggestPurchase?.playerName === me.name
      ? `Compra clave: ${state.moments.biggestPurchase.tileName} ($${state.moments.biggestPurchase.amount}).`
      : state.moments?.biggestRent?.ownerName === me.name
        ? `Renta cobrada de $${state.moments.biggestRent.amount} en ${state.moments.biggestRent.tileName}.`
        : me.stats.buildsDone > 0
          ? `Levantaste ${me.stats.buildsDone} obra${me.stats.buildsDone === 1 ? '' : 's'} en el mapa.`
          : me.stats.propertiesBought > 0
            ? `Sumaste ${me.stats.propertiesBought} propiedad${me.stats.propertiesBought === 1 ? '' : 'es'} a tu álbum.`
            : `Completaste ${me.stats.turnsTaken} turnos en ${modeMeta.name}.`
    : '¡Gran partida entre vecinos!';

  const runnerUp = ranked[1];
  const runnerUpWorth = runnerUp ? calculateNetWorth(state, runnerUp.id) : 0;
  const missingText = !me
    ? 'Juega otra ronda para subir de nivel.'
    : didIWin
      ? `Ventaja final: +$${Math.max(0, myWorth - runnerUpWorth)} sobre el segundo lugar.`
      : myWorth < winnerWorth
        ? `Te faltaron $${winnerWorth - myWorth} de patrimonio para alcanzar a ${winner?.name ?? 'la cima'}.`
        : myProps < 3
          ? 'Comprar un grupo completo temprano te dará más rentas.'
          : '¡Estuviste muy cerca! Intenta construir antes en tus grupos.';

  const diffLabels: Record<BotDifficulty, string> = {
    easy: 'Tranquilo',
    medium: 'Equilibrado',
    hard: 'Experto',
  };

  return `
    <div class="winner-showcase">
      <div class="winner-crest">
        ${winner && !isCoop && !isTeams ? pxPortrait(winner.avatar, 64) : pxIcon('trophy', 54)}
      </div>
      <h2 class="winner-heading">${heading}</h2>
      <div class="winner-mode-banner" style="--mode-color:${modeMeta.color}">
        ${pxIcon(getModeIconName(state.config.mode), 16)}
        <strong>${esc(modeMeta.name)}</strong>
        <span>· ${esc(modeGoalStatus)}</span>
      </div>
      <p>Ronda ${state.roundNumber} · ${state.turnNumber} turnos</p>
      ${isCoop ? `<div class="winner-coop tabular">Fondo vecinal: $${state.coopFund} / $${state.coopTarget}</div>` : ''}

      <div class="cp-confetti" aria-hidden="true"><i style="--ci:0;"></i><i style="--ci:1;"></i><i style="--ci:2;"></i><i style="--ci:3;"></i><i style="--ci:4;"></i><i style="--ci:5;"></i><i style="--ci:6;"></i><i style="--ci:7;"></i><i style="--ci:8;"></i><i style="--ci:9;"></i></div>
      <div class="ceremony-podium" aria-label="Podio final">
        ${[1, 0, 2].filter((idx) => ranked[idx]).map((idx) => {
          const p = ranked[idx];
          const place = idx + 1;
          const worth = calculateNetWorth(state, p.id);
          return `<div class="cp-col cp-place-${place}">
            <span class="cp-medal">${place === 1 ? '🥇' : place === 2 ? '🥈' : '🥉'}</span>
            ${pxPortrait(p.avatar, place === 1 ? 44 : 34)}
            <strong class="cp-name">${esc(p.name.split(' ')[0])}</strong>
            <small class="cp-worth tabular">$${worth}</small>
            <div class="cp-step">#${place}</div>
          </div>`;
        }).join('')}
      </div>
      ${(() => {
        const rentKing = [...ranked].sort((a, b) => b.stats.rentCollected - a.stats.rentCollected)[0];
        const builder = [...ranked].sort((a, b) => b.stats.buildsDone - a.stats.buildsDone)[0];
        const suffered = [...ranked].sort((a, b) => b.stats.rentPaid - a.stats.rentPaid)[0];
        return `<div class="ceremony-trophies">
          <div class="ct-card"><span>👑 Rey de rentas</span><strong>${esc(rentKing?.name.split(' ')[0] ?? '—')}</strong><small>+$${rentKing?.stats.rentCollected ?? 0}</small></div>
          <div class="ct-card"><span>🏗️ Constructor</span><strong>${esc(builder?.name.split(' ')[0] ?? '—')}</strong><small>${builder?.stats.buildsDone ?? 0} obras</small></div>
          <div class="ct-card"><span>😭 Más sufrió</span><strong>${esc(suffered?.name.split(' ')[0] ?? '—')}</strong><small>−$${suffered?.stats.rentPaid ?? 0}</small></div>
        </div>`;
      })()}

        <div class="v313-winner-insights">
        <div class="v313-insight-card">
          <small>Tu mejor jugada</small>
          <strong>${esc(bestPlayText)}</strong>
        </div>
        <div class="v313-insight-card">
          <small>${didIWin ? 'Tu margen de victoria' : 'Qué te faltó para ganar'}</small>
          <strong>${esc(missingText)}</strong>
        </div>
      </div>

      ${opts.profile ? (() => {
        const lvl = getLevelFromXp(opts.profile.xp);
        const nextUnlock = getNextUnlock(opts.profile);
        return `<div class="v313-prog-card" style="text-align:left;margin:8px 0;">
          <div class="v313-prog-head">
            <span class="v313-prog-title">Niv. ${lvl.level}${opts.xpEarned ? ` · +${opts.xpEarned} XP` : ''}</span>
            <span class="v313-prog-xp tabular">${lvl.currentXp}/${lvl.nextLevelXp} XP · ${pxIcon('seed', 13)} ${opts.profile.seeds}</span>
          </div>
          <div class="v313-prog-track"><div class="v313-prog-fill" style="width:${lvl.progressPct}%;"></div></div>
          <p class="v313-prog-sub">${esc(nextUnlock.summary)}</p>
        </div>`;
      })() : ''}

      <div class="winner-highlights">
        <div>${pxIcon('coin', 16)} <span>Rentas</span><strong>${topRent && topRent.stats.rentCollected > 0 ? `${esc(topRent.name)} · $${topRent.stats.rentCollected}` : 'Sin cobros'}</strong></div>
        <div>${pxIcon('house', 16)} <span>Propiedades</span><strong>${topProps ? `${esc(topProps.name)} · ${countPlayerProperties(state, topProps.id)}` : '—'}</strong></div>
        <div>${pxIcon('barn', 16)} <span>Obras</span><strong>${topBuild && topBuildCount > 0 ? `${esc(topBuild.name)} · ${topBuildCount}` : 'Sin obras'}</strong></div>
      </div>
      ${renderHighlightReelHtml(extractMatchHighlights(state), 0)}
      ${(() => {
        const m = state.moments;
        if (!m?.biggestPurchase && !m?.biggestRent && !m?.biggestComeback) return '';
        return `<section class="moments-card" aria-label="Momentos de la partida">
          <div class="moments-head">
            <strong>${pxIcon('sparkle', 16)} Momentos de la partida</strong>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-gold btn-compact" id="btn-share-card">${pxIcon('star', 13)} Compartir postal</button>
              <button type="button" class="btn btn-parchment btn-compact" id="btn-copy-moments">${pxIcon('copy', 13)} Copiar tarjeta</button>
            </div>
          </div>
          <div class="moments-grid">
            <div class="moment-item">
              <small>Compra más cara</small>
              <strong>${m.biggestPurchase ? `${esc(m.biggestPurchase.tileName)} · $${m.biggestPurchase.amount}` : 'Sin compras'}</strong>
              <span>${m.biggestPurchase ? esc(m.biggestPurchase.playerName) : '—'}</span>
            </div>
            <div class="moment-item">
              <small>Renta más grande</small>
              <strong>${m.biggestRent ? `$${m.biggestRent.amount} · ${esc(m.biggestRent.tileName)}` : 'Sin rentas'}</strong>
              <span>${m.biggestRent ? `${esc(m.biggestRent.payerName)} → ${esc(m.biggestRent.ownerName)}` : '—'}</span>
            </div>
            <div class="moment-item">
              <small>Mayor remontada</small>
              <strong>${m.biggestComeback ? `+$${Math.max(0, m.biggestComeback.recovery)}` : '—'}</strong>
              <span>${m.biggestComeback ? `${esc(m.biggestComeback.playerName)} (mín. $${m.biggestComeback.lowMoney})` : '—'}</span>
            </div>
          </div>
        </section>`;
      })()}
      <div class="winner-table-wrap">
      <table class="winner-stats-table tabular">
          <thead>
            <tr>
              <th>#</th>
              <th>Jugador</th>
              <th><span class="wst-full">Patrimonio</span><span class="wst-short">Pat.</span></th>
              <th><span class="wst-full">Vueltas</span><span class="wst-short">Vta.</span></th>
              <th>Rentas</th>
              <th><span class="wst-full">Fincas / Obras</span><span class="wst-short">F/O</span></th>
              <th>Cárcel</th>
            </tr>
          </thead>
          <tbody>
            ${ranked
              .map(
                (p, i) => `
              <tr class="${i === 0 ? 'is-winner-row' : ''} ${p.bankrupt ? 'is-bankrupt' : ''}">
                <td><strong>#${i + 1}</strong></td>
                <td class="wst-name">
                  ${pxPortrait(p.avatar, 26)}
                  <span>
                    <strong>${esc(p.name)}</strong>
                    ${p.team ? `<small class="pill-tag">${p.team === 'sol' ? 'Sol' : 'Río'}</small>` : ''}
                    ${p.bankrupt ? `<small class="pill-tag pill-warn">Quiebra</small>` : ''}
                  </span>
                </td>
                <td><strong>$${calculateNetWorth(state, p.id)}</strong><small>Efec. $${p.money}</small></td>
                <td>${p.stats.timesPassedStart}</td>
                <td><span class="wst-in">+$${p.stats.rentCollected}</span><small class="wst-out">−$${p.stats.rentPaid}</small></td>
                <td>${countPlayerProperties(state, p.id)} · ${p.stats.buildsDone}</td>
                <td>${p.stats.jailVisits ?? 0}</td>
              </tr>`,
              )
              .join('')}
          </tbody>
        </table>
      </div>

      ${canRematch && opts.challenge ? `
        <div class="v313-challenge-card">
          <strong>${pxIcon('trophy', 15)} Reto de revancha: ${esc(opts.challenge.label)}</strong>
          <small>Dificultad IA: ${esc(diffLabels[opts.challenge.difficulty])} · Si ganas, sube el reto y ganas +25 XP extra.</small>
          <button type="button" class="btn btn-gold btn-hero" id="btn-challenge-rematch">
            ${pxIcon('sparkle', 18)} <span>Aceptar reto y revancha</span>
          </button>
        </div>
      ` : ''}

      <div class="two-col-actions">
        ${
          canRematch
            ? `<button type="button" class="btn btn-primary btn-hero" id="btn-rematch">
                ${pxIcon('refresh', 18)} <span>Otra partida · ${esc(modeMeta.name)}</span>
              </button>`
            : `<button type="button" class="btn btn-parchment btn-hero" id="btn-rematch-wait" disabled>
                ${pxIcon('clock', 18)} <span>${opts.isSpectator ? 'Observando cierre' : 'Esperando al anfitrión'}</span>
              </button>`
        }
        <button type="button" class="btn btn-parchment btn-hero" id="btn-reset-lobby">
          ${pxIcon('door', 18)} <span>${opts.isLocal === false ? 'Volver a la sala' : 'Menú principal'}</span>
        </button>
      </div>
    </div>
  `;
}
