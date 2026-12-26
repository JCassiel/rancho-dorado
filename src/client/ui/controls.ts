import {
  GROUP_META,
  JAIL_FINE,
  TILES,
  UPGRADE_STAGE_NAMES,
  getMortgageValue,
  getUnmortgageCost,
} from '../../shared/board';
import {
  calculateNetWorth,
  groupHasImprovements,
  groupHasMortgaged,
  ownsFullGroup,
} from '../../shared/engine';
import type { GameState } from '../../shared/types';

function esc(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderActionDock(state: GameState, myPlayerId: string): string {
  const me = state.players.find((p) => p.id === myPlayerId);
  const current = state.players.find((p) => p.id === state.turnOrder[state.currentTurnIndex]);
  const isMyTurn = current?.id === myPlayerId;

  if (!me || me.bankrupt) {
    return `<div class="wait-msg">Estás observando la partida.</div>`;
  }

  // Pending incoming trade alert (always actionable)
  if (state.pendingTrade && state.pendingTrade.toId === myPlayerId) {
    const from = state.players.find((p) => p.id === state.pendingTrade!.fromId);
    const t = state.pendingTrade;
    return `
      <div class="action-card">
        <div class="action-summary" style="border-color:var(--gold);">
          <span>🤝 Trueque de ${from?.emoji ?? ''} ${esc(from?.name ?? 'Vecino')}</span>
          <span class="tabular" style="font-size:0.9rem;">
            ${t.offerMoney > 0 ? `+$${t.offerMoney}` : ''}${t.offerTiles.length > 0 ? ` · ${t.offerTiles.length} finca(s)` : ''}
          </span>
        </div>
        <div class="action-row">
          <button class="btn btn-primary btn-sm" id="btn-accept-trade">Aceptar</button>
          <button class="btn btn-danger btn-sm" id="btn-reject-trade">Rechazar</button>
          <button class="btn btn-soft btn-sm" id="btn-open-trade-detail">Ver detalle</button>
        </div>
      </div>
    `;
  }

  if (state.phase === 'auction' && state.auction) {
    const tile = TILES[state.auction.tileId];
    const leader = state.players.find((p) => p.id === state.auction!.highestBidderId);
    const hasPassed = state.auction.passedIds.includes(myPlayerId);
    const minBid = Math.max(10, state.auction.highestBid + 10);
    const secs = Math.max(0, Math.ceil((state.auction.endsAt - Date.now()) / 1000));

    return `
      <div class="action-card">
        <div class="action-summary">
          <span>🔨 Subasta: ${tile.icon} ${esc(tile.name)}</span>
          <span class="tabular" style="color:var(--barn-dark);">⏱ ${secs}s</span>
        </div>
        <div style="font-size:0.92rem;font-weight:800;text-align:center;">
          Mejor puja: <strong class="tabular">$${state.auction.highestBid}</strong>
          ${leader ? `(${leader.emoji} ${esc(leader.name)})` : '(nadie aún)'}
        </div>
        ${
          hasPassed
            ? `<div class="wait-msg">Pasaste en esta subasta. Esperando cierre...</div>`
            : `<div class="action-row">
                <button class="btn btn-gold btn-sm" data-bid="${minBid}" ${me.money < minBid ? 'disabled' : ''}>+$10 ($${minBid})</button>
                <button class="btn btn-gold btn-sm" data-bid="${minBid + 15}" ${me.money < minBid + 15 ? 'disabled' : ''}>+$25 ($${minBid + 15})</button>
                <button class="btn btn-soft btn-sm" id="btn-pass-auction">Pasar</button>
              </div>`
        }
      </div>
    `;
  }

  if (state.phase === 'resolving_debt' && state.pendingDebt) {
    if (state.pendingDebt.debtorId === myPlayerId) {
      const canPay = me.money >= state.pendingDebt.amount;
      return `
        <div class="action-card">
          <div class="action-summary" style="border-color:var(--barn);">
            <span>⚠️ Debes pagar (${esc(state.pendingDebt.reason)})</span>
            <span class="tabular" style="color:var(--barn-dark);font-size:1.15rem;">$${state.pendingDebt.amount}</span>
          </div>
          <div class="action-row">
            <button class="btn btn-primary btn-sm" id="btn-resolve-debt" ${canPay ? '' : 'disabled'}>Pagar deuda</button>
            <button class="btn btn-soft btn-sm" id="btn-open-props-debt">Mis fincas</button>
            <button class="btn btn-danger btn-sm" id="btn-bankrupt">Bancarrota</button>
          </div>
        </div>
      `;
    }
    const debtor = state.players.find((p) => p.id === state.pendingDebt!.debtorId);
    return `<div class="wait-msg">⏳ ${debtor?.emoji ?? ''} ${esc(debtor?.name ?? 'Jugador')} está resolviendo una deuda de $${state.pendingDebt.amount}...</div>`;
  }

  if (!isMyTurn) {
    return `<div class="wait-msg">⏳ Turno de ${current?.emoji ?? ''} ${esc(current?.name ?? '...')}${current?.isBot ? ' (Bot)' : ''}</div>`;
  }

  if (state.phase === 'rolling') {
    if (me.inJail) {
      return `
        <div class="action-card">
          <div class="action-summary">
            <span>🛏️ Reposo en Clínica</span>
            <span>Intento ${me.jailTurns + 1}/3</span>
          </div>
          <div class="action-row">
            <button class="btn btn-primary btn-sm" id="btn-roll">🎲 Tirar dobles</button>
            <button class="btn btn-gold btn-sm" id="btn-pay-jail" ${me.money < JAIL_FINE ? 'disabled' : ''}>Pagar $${JAIL_FINE}</button>
            ${me.jailCards > 0 ? `<button class="btn btn-soft btn-sm" id="btn-use-jail-card">🍵 Usar pase</button>` : ''}
          </div>
        </div>
      `;
    }
    return `
      <button class="btn btn-primary" id="btn-roll" style="width:100%;font-size:1.22rem;">
        🎲 ¡Tirar Dados!
      </button>
    `;
  }

  if (state.phase === 'awaiting_buy' && state.pendingTileId !== null) {
    const tile = TILES[state.pendingTileId];
    const price = tile.price ?? 0;
    const canBuy = me.money >= price;
    return `
      <div class="action-card">
        <div class="action-summary">
          <span>${tile.icon} ${esc(tile.name)}</span>
          <span class="tabular" style="color:var(--meadow-dark);font-size:1.15rem;">$${price}</span>
        </div>
        <div class="action-row">
          <button class="btn btn-primary" id="btn-buy" ${canBuy ? '' : 'disabled'}>Comprar ($${price})</button>
          <button class="btn btn-gold" id="btn-decline">${state.config.auctionEnabled ? 'Subastar' : 'Pasar'}</button>
        </div>
      </div>
    `;
  }

  if (state.phase === 'turn_end') {
    return `
      <button class="btn ${state.rolledDoubles && !me.inJail ? 'btn-gold' : 'btn-primary'}" id="btn-end-turn" style="width:100%;font-size:1.12rem;">
        ${state.rolledDoubles && !me.inJail ? '🎲 Tirar de nuevo (¡Dobles!)' : '✅ Terminar Turno'}
      </button>
    `;
  }

  return `<div class="wait-msg">Listo para continuar...</div>`;
}

export function renderTileInspectorHtml(state: GameState, tileId: number, myPlayerId: string): string {
  const tile = TILES[tileId];
  const prop = state.properties[tileId];
  const owner = prop?.ownerId ? state.players.find((p) => p.id === prop.ownerId) : undefined;
  const isMine = prop?.ownerId === myPlayerId;
  const groupMeta = tile.group ? GROUP_META[tile.group] : undefined;
  const stageName = prop ? UPGRADE_STAGE_NAMES[Math.min(5, Math.max(0, prop.level))] : '';

  let actions = '';
  if (isMine && prop) {
    const canBuild =
      tile.type === 'property' &&
      tile.group &&
      tile.upgradeCost &&
      ownsFullGroup(state, myPlayerId, tile.group) &&
      !groupHasMortgaged(state, tile.group) &&
      prop.level < 5 &&
      prop.level === Math.min(...GROUP_META[tile.group].tiles.map((id) => state.properties[id].level));

    const canSell =
      tile.type === 'property' &&
      tile.group &&
      prop.level > 0 &&
      prop.level === Math.max(...GROUP_META[tile.group].tiles.map((id) => state.properties[id].level));

    const canMortgage =
      !prop.mortgaged && (!tile.group || !groupHasImprovements(state, tile.group));

    actions = `
      <div class="action-row" style="margin-top:8px;">
        ${
          tile.type === 'property' && tile.upgradeCost
            ? `<button class="btn btn-primary btn-sm" data-build="${tile.id}" ${canBuild ? '' : 'disabled'}>
                ${prop.level >= 5 ? 'Nivel Máximo' : `⬆️ ${UPGRADE_STAGE_NAMES[prop.level + 1]} ($${tile.upgradeCost})`}
              </button>`
            : ''
        }
        ${
          tile.type === 'property' && prop.level > 0
            ? `<button class="btn btn-soft btn-sm" data-sell="${tile.id}" ${canSell ? '' : 'disabled'}>
                Vender (+$${Math.floor((tile.upgradeCost ?? 0) / 2)})
              </button>`
            : ''
        }
        ${
          prop.mortgaged
            ? `<button class="btn btn-gold btn-sm" data-unmortgage="${tile.id}">
                Deshipotecar (-$${getUnmortgageCost(tile)})
              </button>`
            : `<button class="btn btn-danger btn-sm" data-mortgage="${tile.id}" ${canMortgage ? '' : 'disabled'}>
                Hipotecar (+$${getMortgageValue(tile)})
              </button>`
        }
      </div>
    `;
  }

  return `
    <div style="text-align:center;font-size:2.6rem;line-height:1.1;">${tile.icon}</div>
    <div style="text-align:center;font-size:0.88rem;font-weight:900;color:var(--ink-muted);">Zona: ${esc(tile.zone)}</div>
    ${
      groupMeta
        ? `<div style="text-align:center;font-weight:900;color:${groupMeta.color};font-size:1rem;">Grupo ${groupMeta.name}</div>`
        : ''
    }
    ${tile.description ? `<p style="margin:0;font-weight:700;text-align:center;font-size:0.98rem;">${esc(tile.description)}</p>` : ''}
    ${
      tile.price
        ? `<div class="action-summary">
            <span>Precio</span><strong class="tabular">$${tile.price}</strong>
          </div>
          <div class="action-summary">
            <span>Dueño</span><strong>${owner ? `<span style="color:${owner.color};">●</span> ${owner.emoji} ${esc(owner.name)}` : 'Disponible'}</strong>
          </div>
          ${owner && tile.type === 'property' ? `<div class="action-summary"><span>Etapa 3D</span><strong>${prop?.mortgaged ? 'Hipotecada' : `${stageName} (Niv. ${prop?.level ?? 0})`}</strong></div>` : ''}`
        : ''
    }
    ${
      tile.rents
        ? `<table class="rent-table">
            <tr><td>Base (×2 con grupo)</td><td class="tabular">$${tile.rents[0]}</td></tr>
            <tr><td>1 · Cultivo 🌱</td><td class="tabular">$${tile.rents[1]}</td></tr>
            <tr><td>2 · Granero 🛖</td><td class="tabular">$${tile.rents[2]}</td></tr>
            <tr><td>3 · Granero + Silo 🌾</td><td class="tabular">$${tile.rents[3]}</td></tr>
            <tr><td>4 · Casa Rural 🏠</td><td class="tabular">$${tile.rents[4]}</td></tr>
            <tr><td>5 · Finca Completa 🏡</td><td class="tabular">$${tile.rents[5]}</td></tr>
          </table>`
        : ''
    }
    ${actions}
  `;
}

export function renderMyPropertiesHtml(state: GameState, myPlayerId: string): string {
  const ownedIds = Object.entries(state.properties)
    .filter(([, p]) => p.ownerId === myPlayerId)
    .map(([id]) => Number(id))
    .sort((a, b) => a - b);

  if (ownedIds.length === 0) {
    return `<div class="wait-msg">Aún no tienes propiedades. ¡Compra cuando caigas en una casilla libre!</div>`;
  }

  return ownedIds
    .map((tid) => {
      const tile = TILES[tid];
      const prop = state.properties[tid];
      const groupColor = tile.group ? GROUP_META[tile.group].color : '#888';
      const stageTxt = prop.mortgaged
        ? 'HIPOTECADA'
        : tile.type === 'property'
          ? `${UPGRADE_STAGE_NAMES[Math.min(5, prop.level)]} (Niv. ${prop.level})`
          : tile.type === 'station'
            ? 'Transporte'
            : 'Servicio';

      return `
        <div class="prop-list-item">
          <div class="prop-list-head">
            <span>
              <span class="color-swatch" style="background:${groupColor};"></span>
              ${tile.icon} ${esc(tile.name)}
            </span>
            <span style="font-size:0.84rem;color:var(--ink-muted);font-weight:800;">${stageTxt}</span>
          </div>
          <div class="action-row">
            <button class="btn btn-soft btn-sm" data-inspect="${tile.id}">Administrar / Mejorar</button>
          </div>
        </div>
      `;
    })
    .join('');
}

export function renderRulesHtml(): string {
  return `
    <div style="font-size:0.96rem;font-weight:700;line-height:1.5;display:flex;flex-direction:column;gap:8px;">
      <p style="margin:0;"><strong>Objetivo:</strong> Haz prosperar tus propiedades en el valle. Sé el último granjero en pie o lidera el ranking al final de las rondas.</p>
      <p style="margin:0;"><strong>Turnos y dados:</strong> Tira 2 dados. Si sacas <em>dobles</em>, vuelves a tirar. Tres dobles seguidos te mandan a <strong>Reposo en Clínica (2:00 AM)</strong>.</p>
      <p style="margin:0;"><strong>Plaza del Valle (SALIDA):</strong> Cada vez que pases o caigas aquí cobras <strong>$200</strong> con celebración.</p>
      <p style="margin:0;"><strong>Comprar o subastar:</strong> Al caer en una casilla libre puedes comprarla o mandarla a <strong>subasta rápida</strong> (15s).</p>
      <p style="margin:0;"><strong>Evolución 3D:</strong> Al reunir todas las casillas del mismo color mejoras de forma pareja: <em>Semillas → Cultivo → Granero → Granero+Silo → Casa Rural → Finca Completa</em>.</p>
      <p style="margin:0;"><strong>Trueques:</strong> Cambia dinero, propiedades sin mejoras o pases de salida con otros jugadores en cualquier momento.</p>
      <p style="margin:0;"><strong>Hipotecas:</strong> Hipoteca casillas sin mejoras para obtener efectivo al instante (50%). Las hipotecadas no cobran renta.</p>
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
      ? '🤝 ¡El Centro Comunitario está salvado!'
      : '🤝 Fin del modo Cooperativo'
    : isTeams && state.winnerTeam
      ? `🚩 ¡Gana el Equipo ${state.winnerTeam === 'sol' ? 'Sol ☀️' : 'Río 💧'}!`
      : `🏆 ¡${winner?.emoji ?? ''} ${esc(winner?.name ?? 'Ganador')} ganó la partida!`;

  return `
    <div style="text-align:center;display:flex;flex-direction:column;gap:12px;">
      <div style="font-size:3.2rem;line-height:1;">${isCoop ? (state.coopWon ? '🎉' : '🌱') : '🏆'}</div>
      <div style="font-family:var(--font-display);font-size:1.45rem;color:var(--wood);">${heading}</div>
      ${isCoop ? `<div style="font-weight:800;color:var(--meadow-dark);">Fondo comunitario: $${state.coopFund} / $${state.coopTarget}</div>` : ''}
      <div class="waiting-list">
        ${ranked
          .map(
            (p, i) => `
          <div class="waiting-item">
            <div class="left"><span>#${i + 1}</span><span class="emo">${p.emoji}</span><span>${esc(p.name)}${p.team ? ` (${p.team === 'sol' ? '☀️' : '💧'})` : ''}</span></div>
            <strong class="tabular" style="color:var(--meadow-dark);">$${calculateNetWorth(state, p.id)}</strong>
          </div>`,
          )
          .join('')}
      </div>
      <button class="btn btn-primary" id="btn-reset-lobby">🔄 Volver a la sala</button>
    </div>
  `;
}
