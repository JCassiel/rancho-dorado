import { postcard } from './postcard';
import {
  AVATARS,
  GROUP_META, GROUP_MARK,
  JAIL_FINE,
  tilesFor,
  stagesFor,
  getMortgageValue,
  getUnmortgageCost,
} from '../../shared/board';
import {
  acquisitionBonus, calculateNetWorth, harvestIncome, HARVEST_PER_LEVEL, calculateRent,
  groupHasImprovements,
  groupHasMortgaged,
  ownsFullGroup,
} from '../../shared/engine';
import type { GameState, LastCardDrawn } from '../../shared/types';
import { getTileIconName, pxIcon, pxPortrait, type PixelIconName } from './pixelArt';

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

export function renderActionDock(state: GameState, myPlayerId: string): string {
  const me = state.players.find((p) => p.id === myPlayerId);
  const current = state.players.find((p) => p.id === state.turnOrder[state.currentTurnIndex]);
  const isMyTurn = current?.id === myPlayerId;

  if (!me || me.bankrupt) {
    return `<div class="dock-status-pill">${pxIcon('sunflower', 18)} <span>Estás observando la partida</span></div>`;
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

    return `
      <div class="action-parchment accent-gold">
        <div class="ap-header">
          <span class="ap-title">
            ${pxIcon('hammer', 20)}
            <span>Subasta: ${esc(tile.name)}</span>
          </span>
          <span class="ap-timer tabular">${pxIcon('clock', 16)} <span data-auction-clock>${secs}s</span></span>
        </div>
        <div class="ap-sub">
          Valor $${tile.price} · Mejor puja: <strong class="tabular">$${state.auction.highestBid}</strong>
          ${leader ? `por <strong>${esc(leader.name)}</strong>` : '(sin pujas aún)'}
        </div>
        ${
          leader?.id === myPlayerId
            ? `<div class="dock-status-pill">Vas ganando · Te quedarían $${me.money - state.auction.highestBid}</div>`
            : hasPassed
            ? `<div class="dock-status-pill">${pxIcon('clock', 16)} <span>Pasaste en esta subasta. Esperando cierre...</span></div>`
            : `<div class="ap-buttons">
                <button type="button" class="btn btn-gold" data-bid="${minBid}" ${me.money < minBid ? 'disabled' : ''}>+$10 ($${minBid})</button>
                <button type="button" class="btn btn-gold" data-bid="${minBid + 15}" ${me.money < minBid + 15 ? 'disabled' : ''}>+$25 ($${minBid + 15})</button>
                <button type="button" class="btn btn-parchment" id="btn-pass-auction">Pasar</button>
              </div>`
        }
      </div>
    `;
  }

  if (state.phase === 'resolving_debt' && state.pendingDebt) {
    if (state.pendingDebt.debtorId === myPlayerId) {
      const canPay = me.money >= state.pendingDebt.amount;
      return `
        <div class="action-parchment accent-danger">
          <div class="ap-header">
            <span class="ap-title">${pxIcon('warning', 20)} <span>Pago pendiente (${esc(state.pendingDebt.reason)})</span></span>
            <span class="ap-price danger tabular">$${state.pendingDebt.amount}</span>
          </div>
          <div class="ap-buttons">
            <button type="button" class="btn btn-primary" id="btn-resolve-debt" ${canPay ? '' : 'disabled'}>Pagar</button>
            <button type="button" class="btn btn-parchment" id="btn-open-props-debt">Mis propiedades</button>
            <button type="button" class="btn btn-danger" id="btn-bankrupt">Bancarrota</button>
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

  if (state.phase === 'rolling') {
    if (me.inJail) {
      return `
        <div class="action-parchment accent-wood">
          <div class="ap-header">
            <span class="ap-title">${pxIcon('bed', 20)} <span>Descansando en la Posada</span></span>
            <span class="ap-badge tabular">Intento ${me.jailTurns + 1}/3</span>
          </div>
          <div class="ap-buttons">
            <button type="button" class="btn btn-primary" id="btn-roll">${pxIcon('dice', 18)} Tirar dobles</button>
            <button type="button" class="btn btn-gold" id="btn-pay-jail" ${me.money < JAIL_FINE ? 'disabled' : ''}>Pagar $${JAIL_FINE}</button>
            ${me.jailCards > 0 ? `<button type="button" class="btn btn-parchment" id="btn-use-jail-card">${pxIcon('tea', 16)} Usar pase</button>` : ''}
          </div>
        </div>
      `;
    }
    return `
      <button type="button" class="btn btn-roll-hero" id="btn-roll">
        <span class="roll-icon-wrap">${pxIcon('dice', 26)}</span>
        <span class="roll-text">Tirar Dados</span>
      </button>
    `;
  }

  if (state.phase === 'awaiting_buy' && state.pendingTileId !== null) {
    const tile = tilesFor(state.config.map)[state.pendingTileId];
    const price = tile.price ?? 0;
    const canBuy = me.money >= price;
    const bonus = acquisitionBonus(state, me.stats.propertiesBought + 1);
    const after = { ...state, properties: { ...state.properties,
      [tile.id]: { ownerId: me.id, level: 0, mortgaged: false } } };
    const rent = (roll: number) => calculateRent(after, tile.id, roll);
    const rentLabel = tile.type === 'utility' ? `$${rent(2)}–$${rent(12)}` : '$' + rent(7);
    const completes = tile.group && ownsFullGroup(after, me.id, tile.group);
    const groupColor = tile.group ? GROUP_META[tile.group].color : '#8A5A32';
    return `
      <div class="action-parchment accent-meadow" style="border-top:8px solid ${groupColor}">
        <div class="ap-header">
          <span class="ap-title">
            ${groupSeal(tile)}
            ${pxIcon(getTileIconName(tile.id, tile.type,state.config.map), 22)}
            <span>${esc(tile.name)}</span>
          </span>
          <span class="ap-price tabular">$${price}</span>
        </div>
        <div class="ap-sub purchase-quote">
          <strong>${canBuy ? 'Saldo $' + (me.money - price + bonus) : 'Te faltan $' + (price - me.money)}</strong>
          ${canBuy && bonus ? `<span>Incluye +$${bonus}</span>` : ''}
          <span>Renta ${rentLabel}</span>
          ${completes ? '<strong>¡Completas la zona!</strong>' : ''}
        </div>
        <div class="ap-buttons">
          <button type="button" class="btn btn-primary" id="btn-buy" ${canBuy ? '' : 'disabled'}>
            ${pxIcon('coin', 18)} <span>Comprar ($${price})</span>
          </button>
          <button type="button" class="btn btn-gold" id="btn-decline">
            ${pxIcon(state.config.auctionEnabled ? 'hammer' : 'arrowRight', 18)}
            <span>${state.config.auctionEnabled ? 'Subastar' : 'Pasar'}</span>
          </button>
        </div>
      </div>
    `;
  }

  if (state.phase === 'turn_end') {
    const extraRoll = state.rolledDoubles && !me.inJail;
    return `
      <button type="button" class="btn ${extraRoll ? 'btn-gold' : 'btn-primary'} btn-hero" id="btn-end-turn">
        ${pxIcon(extraRoll ? 'dice' : 'check', 22)}
        <span>${extraRoll ? 'Tirar de nuevo (Dobles)' : 'Terminar Turno'}</span>
      </button>
    `;
  }

  return `<div class="dock-status-pill">${pxIcon('sunflower', 18)} <span>Listo para continuar...</span></div>`;
}

export function renderPlayersModalHtml(state: GameState, myPlayerId: string): string {
  const currentId = state.turnOrder[state.currentTurnIndex];
  return `
    <div class="villager-roster">
      ${state.players
        .map((p) => {
          const av = AVATARS.find((a) => a.id === p.avatar) ?? AVATARS[0];
          const propsCount = countPlayerProperties(state, p.id);
          const isTurn = p.id === currentId;
          const tile = tilesFor(state.config.map)[p.position];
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
                ${p.isBot ? `<span class="pill-tag pill-bot">${pxIcon('bot', 12)} IA</span>` : ''}
                ${p.inJail ? `<span class="pill-tag pill-warn">${pxIcon('bed', 12)} Posada</span>` : ''}
              </div>
              <div class="vc-sub">${esc(av.title)} · En ${esc(tile?.shortName ?? 'Plaza')}</div>
              <div class="vc-stats">
                <span class="vc-stat money tabular">${pxIcon('coin', 15)} $${p.money}</span>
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

export function renderCardDrawnModalHtml(lastCard: LastCardDrawn): string {
  const isChance = lastCard.card.deck === 'chance';
  const iconKey = (lastCard.card.icon || 'card') as PixelIconName;
  return `
    <div class="drawn-card-showcase ${isChance ? 'deck-chance' : 'deck-community'}">
      <div class="dc-ribbon">
        ${pxIcon(isChance ? 'board' : 'mailbox', 18)}
        <span>${isChance ? 'Pregón del Rancho' : 'Correo de la Feria'}</span>
      </div>
      <div class="dc-art-badge">
        ${pxIcon(iconKey, 46)}
      </div>
      <h3 class="dc-title">${esc(lastCard.card.title)}</h3>
      <p class="dc-body">${esc(lastCard.card.text)}</p>
      <div class="dc-who">Carta sacada por <strong>${esc(lastCard.playerName)}</strong></div>
      <button type="button" class="btn btn-primary btn-hero" id="btn-dismiss-card">
        ${pxIcon('check', 18)} <span>Entendido</span>
      </button>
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
  const stageName = prop ? stagesFor(state.config.map)[Math.min(5, Math.max(0, prop.level))] : '';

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
        buildHint = 'Deshipoteca el grupo antes de mejorar.';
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

    actions = `
      ${tile.rents && prop.level<5 ? `<p class="harvest">Renta actual $${calculateRent(state,tileId,7,myPlayerId)} → $${calculateRent({...state,properties:{...state.properties,[tileId]:{...prop,level:prop.level+1}}},tileId,7,myPlayerId)} al mejorar${state.config.map!=='mexico' ? ' · +$'+HARVEST_PER_LEVEL+' de cosecha por vuelta' : ''}</p>` : ''}
      ${buildHint ? `<div class="ti-hint">${pxIcon('lamp', 15)} <span>${esc(buildHint)}</span></div>` : ''}
      <div class="ap-buttons" style="margin-top:8px;">
        ${
          tile.type === 'property' && tile.upgradeCost
            ? `<button type="button" class="btn btn-primary" data-build="${tile.id}" ${canBuild ? '' : 'disabled'}>
                ${pxIcon('arrowUp', 16)}
                <span>${prop.level >= 5 ? 'Nivel Máximo' : `${stagesFor(state.config.map)[prop.level + 1]} ($${tile.upgradeCost})`}</span>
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
    actions = `
      <div class="ap-buttons" style="margin-top:8px;">
        <button type="button" class="btn btn-gold" data-trade-owner="${owner.id}">
          ${pxIcon('trade', 18)} <span>Proponer trueque</span>
        </button>
      </div>
    `;
  }

  return `
    <div class="tile-inspector">
      <div class="ti-hero" style="border-top:14px solid ${groupMeta?.color ?? '#865138'}">
        ${postcard(tile,state.config.map,prop?.level ?? 0)}
        <div class="ti-zone">Zona: ${esc(tile.zone)}</div>
        ${
          groupMeta
            ? `<div class="ti-group-pill" style="background:${groupMeta.color};">${groupSeal(tile)} Grupo ${esc(state.config.map==='mexico' ? tile.zone : groupMeta.name)}</div>`
            : ''
        }
      </div>
      ${tile.description ? `<p class="ti-desc">${esc(tile.description)}</p>` : ''}
      ${
        tile.price
          ? `<div class="kv-row"><span>Precio</span><strong class="tabular ti-price-big">$${tile.price}</strong></div>
            <div class="kv-row">
              <span>Dueño</span>
              ${
                owner
                  ? `<strong class="owner-inline">
                      <span class="owner-swatch" style="background:${owner.color};"></span>
                      ${pxPortrait(owner.avatar, 22)}
                      <span>${esc(owner.name)}${isMine ? ' (tú)' : ''}</span>
                    </strong>`
                  : `<span class="owner-available-pill">Sin dueño · Disponible</span>`
              }
            </div>
            ${owner && tile.type === 'property' ? `<div class="kv-row"><span>Etapa 3D</span><strong>${prop?.mortgaged ? 'Hipotecada' : `${stageName} (Niv. ${prop?.level ?? 0})`}</strong></div>` : ''}`
          : ''
      }
      ${
        tile.rents
          ? `<table class="rent-table">
              <tr><td>Base (×2 con grupo)</td><td class="tabular">$${tile.rents[0]}</td></tr>
              <tr><td>${pxIcon('seed', 15)} 1 · ${stagesFor(state.config.map)[1]}</td><td class="tabular">$${tile.rents[1]}</td></tr>
              <tr><td>${pxIcon('barn', 15)} 2 · ${stagesFor(state.config.map)[2]}</td><td class="tabular">$${tile.rents[2]}</td></tr>
              <tr><td>${pxIcon('silo', 15)} 3 · ${stagesFor(state.config.map)[3]}</td><td class="tabular">$${tile.rents[3]}</td></tr>
              <tr><td>${pxIcon('house', 15)} 4 · ${stagesFor(state.config.map)[4]}</td><td class="tabular">$${tile.rents[4]}</td></tr>
              <tr><td>${pxIcon('estate', 15)} 5 · ${stagesFor(state.config.map)[5]}</td><td class="tabular">$${tile.rents[5]}</td></tr>
            </table>`
          : ''
      }
      ${actions}
      <button type="button" class="btn btn-parchment btn-focus-tile" data-focus-tile="${tile.id}">
        ${pxIcon('camera', 18)} <span>Enfocar en tablero</span>
      </button>
    </div>
  `;
}

export function renderMyPropertiesHtml(state: GameState, myPlayerId: string, visiting=false): string {
  const ownedIds = Object.entries(state.properties)
    .filter(([, p]) => p.ownerId === myPlayerId)
    .map(([id]) => Number(id))
    .sort((a, b) => a - b);

  if (ownedIds.length === 0) {
    return `<div class="parchment-notice">${pxIcon('barn', 20)} <span>Aún no tienes propiedades. Compra cuando caigas en una casilla disponible.</span></div>`;
  }

  return `
    ${state.config.map!=='mexico' ? `<p class="harvest">🌻 Cosecha por vuelta <b>$${harvestIncome(state,myPlayerId)}</b> · Cada nivel suma $${HARVEST_PER_LEVEL} al pasar por la Plaza.</p>` : ''}
    <div class="prop-list">
      ${ownedIds
        .map((tid) => {
          const tile = tilesFor(state.config.map)[tid];
          const prop = state.properties[tid];
          const groupColor = tile.group ? GROUP_META[tile.group].color : '#8A5A32';
          const stageTxt = prop.mortgaged
            ? 'Hipotecada'
            : tile.type === 'property'
              ? `${stagesFor(state.config.map)[Math.min(5, prop.level)]} (Niv. ${prop.level})`
              : tile.type === 'station'
                ? 'Camino'
                : 'Servicio';

          return `
            <div class="prop-card" style="border-left:10px solid ${groupColor}">
              <div class="prop-card-head">
                <span class="prop-card-name">
                  ${groupSeal(tile)}
                  ${pxIcon(getTileIconName(tile.id, tile.type,state.config.map), 20)}
                  <strong>${esc(tile.name)}</strong>
                </span>
                <span class="prop-stage-badge ${prop.mortgaged ? 'is-mortgaged' : ''}">${stageTxt}</span>
              </div>
              <button type="button" class="btn btn-parchment" data-inspect="${tile.id}">
                ${pxIcon('hammer', 16)} <span>${visiting ? 'Ver detalles' : 'Administrar / Mejorar'}</span>
              </button>
            </div>
          `;
        })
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
      <div class="rule-item">${pxIcon('coin',20)}<p><strong>Hora pico.</strong> Ocho rondas sin subastas. Las rentas se duplican a partir de la quinta ronda.</p></div>
      <div class="rule-item">${pxIcon('dice', 20)}<p><strong>Turnos y dados:</strong> Tira 2 dados. Si sacas <em>dobles</em>, vuelves a tirar. Tres dobles seguidos te mandan a la <strong>Posada del Descanso</strong>.</p></div>
      <div class="rule-item">${pxIcon('sun', 20)}<p><strong>Plaza del Gallo (SALIDA):</strong> Cada vez que pases o caigas aquí cobras <strong>$200</strong>.</p></div>
      <div class="rule-item">${pxIcon('hammer', 20)}<p><strong>Comprar o subastar:</strong> Al caer en una propiedad libre puedes comprarla o abrir una <strong>subasta rápida</strong> (15 s). En cooperativo o al pasar el móvil puedes dejarla libre.</p></div>
      <div class="rule-item">${pxIcon('barn', 20)}<p><strong>Mejoras 3D:</strong> Al reunir todas las propiedades del mismo grupo mejoras de forma pareja: <em>${stagesFor(map).join(' → ')}</em>.</p></div>
      <div class="rule-item">${pxIcon('coin',20)}<p><strong>Rentas.</strong> Paga al dueño al visitar su propiedad. Un grupo completo duplica la renta base. Las propiedades hipotecadas no cobran. Si te falta dinero vende mejoras o hipoteca desde tu lista de propiedades antes de declararte en bancarrota.</p></div>
      <div class="rule-item">${pxIcon('bed',20)}<p><strong>Posada.</strong> Usa un pase, paga $${JAIL_FINE} o intenta sacar dobles. Al tercer intento fallido pagas y avanzas.</p></div>
      <div class="rule-item">${pxIcon('flag',20)}<p><strong>Equipos y cooperativo.</strong> Los aliados no se cobran renta y suman patrimonios. En cooperativo los impuestos y la mitad de las rentas financian la Casa del Pueblo. Reúne $2500 o completa ocho haciendas en 25 rondas.</p></div>
      <div class="rule-item">${pxIcon('users',20)}<p><strong>Pasar el móvil.</strong> Entrega el dispositivo al vecino indicado para su turno o trueque. El primer jugador conserva el progreso en este navegador.</p></div>
      <div class="rule-item">${pxIcon('trade', 20)}<p><strong>Trueques e hipotecas:</strong> Antes de tirar o al terminar tu jugada, ofrece dinero, pases o escrituras de zonas sin mejoras. Pulsa Negociar para ajustar la oferta recibida. Las hipotecas siguen con la escritura.</p></div>
    </div>
  `;
}

export function renderWinnerHtml(state: GameState): string {
  const ranked = [...state.players].sort(
    (a, b) => calculateNetWorth(state, b.id) - calculateNetWorth(state, a.id),
  );
  const winner = state.players.find((p) => p.id === state.winnerId) ?? ranked[0];
  const isCoop = state.config.mode === 'coop';
  const isTeams = state.config.mode === 'teams';

  const heading = isCoop
    ? state.coopWon
      ? 'La Casa del Pueblo está restaurada'
      : 'Fin de la partida cooperativa'
    : isTeams && state.winnerTeam
      ? `Gana el Equipo ${state.winnerTeam === 'sol' ? 'Sol' : 'Río'}`
      : `${esc(winner?.name ?? 'Ganador')} ganó la partida`;

  return `
    <div class="winner-showcase">
      <div class="winner-crest">
        ${winner && !isCoop && !isTeams ? pxPortrait(winner.avatar, 64) : pxIcon('trophy', 54)}
      </div>
      <h2 class="winner-heading">${heading}</h2>
      <p>Ronda ${state.roundNumber} · ${state.turnNumber} turnos</p>
      ${isCoop ? `<div class="winner-coop tabular">Fondo vecinal: $${state.coopFund} / $${state.coopTarget}</div>` : ''}
      <div class="villager-roster">
        ${ranked
          .map(
            (p, i) => `
          <div class="villager-card ${i === 0 ? 'is-turn' : ''}" style="--p-color:${p.color};">
            <div class="rank-num tabular">#${i + 1}</div>
            <div class="vc-portrait-frame">${pxPortrait(p.avatar, 38)}</div>
            <div class="vc-body">
              <div class="vc-name-row">
                <strong>${esc(p.name)}</strong>
                ${p.team ? `<span class="pill-tag">${p.team === 'sol' ? 'Sol' : 'Río'}</span>` : ''}
              </div>
              <div class="vc-sub">${countPlayerProperties(state, p.id)} propiedades · ${p.stats.buildsDone} obras · $${p.stats.rentCollected} en rentas</div>
            </div>
            <strong class="winner-worth tabular">$${calculateNetWorth(state, p.id)}</strong>
          </div>`,
          )
          .join('')}
      </div>
      <button type="button" class="btn btn-primary btn-hero" id="btn-reset-lobby">
        ${pxIcon('refresh', 20)} <span>Volver a la sala</span>
      </button>
    </div>
  `;
}
