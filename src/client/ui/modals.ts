import { calculateNetWorth, canTradeTile } from '../../shared/engine';
import { BOARD_THEMES, DICE, EFFECTS, FRAMES, getAlbumStats, getDisplayTitle, isTitleUnlocked } from '../progression';
import { BUYABLE_TYPES, GROUP_MARK, GROUP_META, tilesFor } from '../../shared/board';
import { ACHIEVEMENTS, getAchievementProgress, getDailyMissions, getLevelFromXp, getWeekKey, getWeeklyMissions, PLAYER_TITLES } from '../../shared/achievements';
import { getDailySeedString } from '../../shared/rng';
import { RANCH_DISCOVERIES } from '../../shared/content';
import type { AvatarId, GameState } from '../../shared/types';
import type { AudioSettings } from '../audio';
import type { PlayerProfile } from '../progression';
import { evaluateTradeFairness, type SmartCounterOffer } from '../../shared/tradeValuation';
import { getAchievementIconName, getTileIconName, pxIcon, pxPortrait } from './pixelArt';

function esc(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface MonopolyTradeSuggestion {
  partnerId: string;
  partnerName: string;
  tileId: number;
  tileName: string;
  groupName: string;
  groupColor: string;
  fairPrice: number;
  suggestedCash: number;
}

export function findMonopolyTradeSuggestions(state: GameState, playerId: string): MonopolyTradeSuggestion[] {
  const me = state.players.find((p) => p.id === playerId);
  if (!me || me.bankrupt) return [];
  const allTiles = tilesFor(state.config.map);
  const out: MonopolyTradeSuggestion[] = [];
  for (const meta of Object.values(GROUP_META)) {
    const ownedByMe = meta.tiles.filter((id) => state.properties[id]?.ownerId === playerId);
    if (ownedByMe.length !== meta.tiles.length - 1) continue;
    const missingId = meta.tiles.find((id) => state.properties[id]?.ownerId !== playerId);
    if (missingId == null) continue;
    const ownerId = state.properties[missingId]?.ownerId;
    if (!ownerId || ownerId === playerId) continue;
    const partner = state.players.find((p) => p.id === ownerId && !p.bankrupt);
    if (!partner) continue;
    if (!canTradeTile(state, partner.id, missingId)) continue;
    const tile = allTiles[missingId];
    if (!tile?.price) continue;
    const fairPrice = Math.round(tile.price * 1.25);
    out.push({
      partnerId: partner.id,
      partnerName: partner.name,
      tileId: missingId,
      tileName: tile.name,
      groupName: state.config.map === 'mexico' ? tile.zone : meta.name,
      groupColor: meta.color,
      fairPrice,
      suggestedCash: Math.min(me.money, fairPrice),
    });
  }
  return out;
}


export interface TradeImpactSummary {
  fromBefore: number;
  fromAfter: number;
  toBefore: number;
  toAfter: number;
  fromCompletes: string[];
  toCompletes: string[];
  breaksRival: string[];
}

export function simulateTradeImpact(
  state: GameState,
  fromId: string,
  toId: string,
  offerMoney: number,
  requestMoney: number,
  offerTiles: number[],
  requestTiles: number[],
): TradeImpactSummary {
  const tiles = tilesFor(state.config.map);
  const fromBefore = calculateNetWorth(state, fromId);
  const toBefore = calculateNetWorth(state, toId);
  const nextProps: GameState['properties'] = { ...state.properties };
  for (const tid of offerTiles) {
    if (nextProps[tid]) nextProps[tid] = { ...nextProps[tid], ownerId: toId };
  }
  for (const tid of requestTiles) {
    if (nextProps[tid]) nextProps[tid] = { ...nextProps[tid], ownerId: fromId };
  }
  const nextPlayers = state.players.map((p) => {
    if (p.id === fromId) return { ...p, money: p.money - offerMoney + requestMoney };
    if (p.id === toId) return { ...p, money: p.money + offerMoney - requestMoney };
    return p;
  });
  const afterState: GameState = { ...state, properties: nextProps, players: nextPlayers };
  const fromAfter = calculateNetWorth(afterState, fromId);
  const toAfter = calculateNetWorth(afterState, toId);

  const fromCompletes: string[] = [];
  const toCompletes: string[] = [];
  const breaksRival: string[] = [];
  const groups = new Set(tiles.map((t) => t.group).filter(Boolean) as NonNullable<(typeof tiles)[number]['group']>[]);
  for (const g of groups) {
    const gTiles = tiles.filter((t) => t.group === g);
    const fHad = gTiles.every((t) => state.properties[t.id]?.ownerId === fromId);
    const fHas = gTiles.every((t) => nextProps[t.id]?.ownerId === fromId);
    const tHad = gTiles.every((t) => state.properties[t.id]?.ownerId === toId);
    const tHas = gTiles.every((t) => nextProps[t.id]?.ownerId === toId);
    const zoneName = gTiles[0]?.zone ?? g;
    if (!fHad && fHas) fromCompletes.push(zoneName);
    if (!tHad && tHas) toCompletes.push(zoneName);
    if (tHad && !tHas) breaksRival.push(zoneName);
  }
  return { fromBefore, fromAfter, toBefore, toAfter, fromCompletes, toCompletes, breaksRival };
}

export function renderTradeModalHtml(
  state: GameState,
  myPlayerId: string,
  selectedPartnerId?: string,
  counterId?: string,
  smartDraft?: SmartCounterOffer | null,
): string {
  const me = state.players.find((p) => p.id === myPlayerId);
  if (!me) return '<div class="parchment-notice">No disponible.</div>';

  const counter = state.pendingTrade?.toId === myPlayerId && state.pendingTrade.id === counterId
    ? state.pendingTrade : null;
  if (!counter && state.pendingTrade && state.pendingTrade.toId === myPlayerId) {
    const t = state.pendingTrade;
    const from = state.players.find((p) => p.id === t.fromId);
    const offerNames = t.offerTiles.map((id) => tilesFor(state.config.map)[id].name + (state.properties[id].mortgaged ? ' (hipotecada)' : '')).join(', ');
    const reqNames = t.requestTiles.map((id) => tilesFor(state.config.map)[id].name + (state.properties[id].mortgaged ? ' (hipotecada)' : '')).join(', ');
    const val = evaluateTradeFairness(state, myPlayerId, t.fromId, t.toId, t.offerMoney, t.requestMoney, t.offerTiles, t.requestTiles, t.offerJailCards, t.requestJailCards);
    return `
      <div class="action-parchment accent-gold">
        <div class="trade-proposer">
          ${from ? pxPortrait(from.avatar, 42) : pxIcon('trade', 32)}
          <strong>${esc(from?.name ?? 'Vecino')} te propone un trueque</strong>
        </div>
        <div class="trade-verdict-box tv-${val.verdict}" role="status" aria-live="polite">
          <div class="tv-head">
            <span class="tv-badge">${val.symbol} ${val.label}</span>
            <small class="tabular">Dif. estimada: ${val.delta >= 0 ? '+' : '−'}$${Math.abs(val.delta)}</small>
          </div>
          <p class="tv-note">${esc(val.explanation)}</p>
          <div class="tv-breakdown tabular">
            <span>Prop.: $${val.receive.propertyValue} vs $${val.give.propertyValue}</span>
            <span>Renta pot.: $${val.receive.potentialRent} vs $${val.give.potentialRent}</span>
            <span>Efec.: $${val.receive.cashValue} vs $${val.give.cashValue}</span>
            ${(val.receive.monopolyBonus || val.give.monopolyBonus) ? `<span>Monop.: +$${val.receive.monopolyBonus} / −$${val.give.monopolyBonus}</span>` : ''}
          </div>
        </div>
        <div class="kv-row"><span>Te ofrece</span><strong>$${t.offerMoney}${offerNames ? ` + ${esc(offerNames)}` : ''}${t.offerJailCards ? ` + ${t.offerJailCards} pase` : ''}</strong></div>
        <div class="kv-row"><span>Te pide</span><strong>$${t.requestMoney}${reqNames ? ` + ${esc(reqNames)}` : ''}${t.requestJailCards ? ` + ${t.requestJailCards} pase` : ''}</strong></div>
        <div class="kv-row"><span>Tu saldo al aceptar</span><strong>$${me.money + t.offerMoney - t.requestMoney}</strong></div>
        ${(() => {
          const imp = simulateTradeImpact(state, t.fromId, t.toId, t.offerMoney, t.requestMoney, t.offerTiles, t.requestTiles);
          const tags = [
            ...imp.toCompletes.map((z) => `<span class="pill-tag pill-mono">✓ Completas ${esc(z)}</span>`),
            ...imp.fromCompletes.map((z) => `<span class="pill-tag pill-warn">⚠ Rival completa ${esc(z)}</span>`),
          ].join(' ');
          return `<div class="trade-impact-box tabular">
            <div><small>Tu patrimonio</small> <strong>$${imp.toBefore} → $${imp.toAfter}</strong></div>
            <div><small>Rival</small> <strong>$${imp.fromBefore} → $${imp.fromAfter}</strong></div>
            ${tags ? `<div class="tib-tags">${tags}</div>` : ''}
          </div>`;
        })()}
        <div class="ap-buttons">
          <button type="button" class="btn btn-primary" id="btn-accept-trade-modal">${pxIcon('check', 16)} Aceptar</button>
          <button type="button" class="btn btn-gold" id="btn-smart-counter">Contraoferta 1 toque</button>
          <button type="button" class="btn btn-parchment" id="btn-counter">Contraoferta</button>
          <button type="button" class="btn btn-danger" id="btn-reject-trade-modal">${pxIcon('cross', 16)} Rechazar</button>
        </div>
      </div>
    `;
  }

  if (state.pendingTrade && state.pendingTrade.fromId === myPlayerId) {
    const to = state.players.find((p) => p.id === state.pendingTrade!.toId);
    const t = state.pendingTrade;
    const val = evaluateTradeFairness(state, myPlayerId, t.fromId, t.toId, t.offerMoney, t.requestMoney, t.offerTiles, t.requestTiles, t.offerJailCards, t.requestJailCards);
    return `
      <div class="action-parchment">
        <div class="parchment-notice">
          ${to ? pxPortrait(to.avatar, 28) : pxIcon('clock', 18)}
          <span>Esperando respuesta de <strong>${esc(to?.name ?? 'vecino')}</strong>...</span>
        </div>
        <div class="trade-verdict-box tv-${val.verdict}">
          <div class="tv-head"><span class="tv-badge">${val.symbol} ${val.label}</span></div>
          <p class="tv-note">${esc(val.explanation)}</p>
        </div>
        <button type="button" class="btn btn-parchment" id="btn-cancel-trade-modal">Cancelar oferta</button>
      </div>
    `;
  }

  if (!counter && state.pendingTrade) return '<p>Hay un trueque en curso. Espera a que termine.</p>';
  if (!counter && (state.turnOrder[state.currentTurnIndex] !== myPlayerId ||
      !['rolling', 'turn_end'].includes(state.phase)))
    return '<p>Negocia en tu turno, antes de tirar los dados o al terminar tu jugada.</p>';
  const others = state.players.filter(p => p.id !== myPlayerId && !p.bankrupt && (!counter || p.id === counter.fromId));
  if (others.length === 0) {
    return `<div class="parchment-notice">${pxIcon('trade', 18)} <span>No hay otros vecinos disponibles para trueque.</span></div>`;
  }

  const partner = others.find((p) => p.id === selectedPartnerId) ?? others[0];
  const myTiles = Object.entries(state.properties)
    .filter(([id]) => canTradeTile(state, myPlayerId, Number(id)))
    .map(([id]) => Number(id));
  const partnerTiles = Object.entries(state.properties)
    .filter(([id]) => canTradeTile(state, partner.id, Number(id)))
    .map(([id]) => Number(id));
  const suggestions = !counter ? findMonopolyTradeSuggestions(state, myPlayerId) : [];
  const initialOffer = smartDraft?.offerMoney ?? counter?.requestMoney ?? 0;
  const initialReq = smartDraft?.requestMoney ?? counter?.offerMoney ?? 0;
  const initialOfferTiles = smartDraft?.offerTiles ?? counter?.requestTiles ?? [];
  const initialReqTiles = smartDraft?.requestTiles ?? counter?.offerTiles ?? [];
  const initialOfferPasses = smartDraft?.offerJailCards ?? counter?.requestJailCards ?? 0;
  const initialReqPasses = smartDraft?.requestJailCards ?? counter?.offerJailCards ?? 0;
  const initialBalance = me.money - initialOffer + initialReq;

  return `
    ${smartDraft ? `<div class="parchment-notice trade-smart-note">${pxIcon('sparkle', 16)} <span>${esc(smartDraft.adjustmentNote)} Revisa y edita antes de enviar.</span></div>` : ''}
    ${suggestions.length > 0 ? `<div class="trade-suggestions">
      ${suggestions.slice(0, 2).map((s) => `
        <div class="trade-suggestion-card" style="border-left:5px solid ${s.groupColor}">
          <div class="tsc-copy">
            <strong>Te falta 1 para completar ${esc(s.groupName)}</strong>
            <small>Pide <b>${esc(s.tileName)}</b> a ${esc(s.partnerName)}. Precio sugerido: $${s.fairPrice}${s.suggestedCash < s.fairPrice ? ` (tu saldo: $${me.money})` : ''}.</small>
          </div>
          <button type="button" class="btn btn-gold btn-compact" data-apply-suggestion="${s.partnerId}:${s.tileId}:${s.suggestedCash}">Rellenar oferta</button>
        </div>`).join('')}
    </div>` : ''}
    <form id="trade-form" class="trade-form" data-partner="${partner.id}" data-counter="${counter?.id ?? ''}" data-my-money="${me.money}">
      <p class="deal-note">${counter ? 'Ajusta el trato y envía tu contraoferta.' : 'La oferta vence al continuar la jugada.'} Las hipotecas pasan al nuevo dueño.</p>
      <div class="field-group">
        <label class="field-label" for="trade-partner">Vecino</label>
        <select class="parchment-select" id="trade-partner">
          ${others.map((o) => `<option value="${o.id}" ${o.id === partner.id ? 'selected' : ''}>${esc(o.name)} ($${o.money})</option>`).join('')}
        </select>
      </div>

      <div class="two-col-fields">
        <div class="field-group">
          <label class="field-label" for="trade-offer-money">Ofreces ($)</label>
          <input class="parchment-input tabular" id="trade-offer-money" type="number" min="0" max="${me.money}" step="1" value="${initialOffer}" />
        </div>
        <div class="field-group">
          <label class="field-label" for="trade-req-money">Pides ($)</label>
          <input class="parchment-input tabular" id="trade-req-money" type="number" min="0" max="${partner.money}" step="1" value="${initialReq}" />
        </div>
      </div>

      <div class="trade-balance-preview tabular ${initialBalance < 150 ? 'is-low' : ''}" id="trade-balance-preview">
        Tu saldo tras el trato: <strong>$${initialBalance}</strong>${initialBalance < 150 ? ' · ⚠ Efectivo bajo' : ''}
      </div>

      ${me.jailCards || partner.jailCards ? `<div class="two-col-fields">
        <label class="field-label">Ofreces pases<input id="offer-passes" class="parchment-input" type="number" min="0" max="${me.jailCards}" value="${initialOfferPasses}"></label>
        <label class="field-label">Pides pases<input id="request-passes" class="parchment-input" type="number" min="0" max="${partner.jailCards}" value="${initialReqPasses}"></label>
      </div>` : ''}
      ${
        myTiles.length > 0
          ? `<div class="field-group">
              <div class="field-label">Entregas · sin mejoras</div>
              <div class="trade-chips">
                ${myTiles.map((tid) => `<label class="trade-chip" style="border-left:9px solid ${GROUP_META[tilesFor(state.config.map)[tid].group!]?.color ?? '#865138'}"><input type="checkbox" name="offerTiles" value="${tid}" ${initialOfferTiles.includes(tid) ? 'checked' : ''} /> ${GROUP_MARK[tilesFor(state.config.map)[tid].group!] ?? ''} ${pxIcon(getTileIconName(tid, tilesFor(state.config.map)[tid].type,state.config.map), 16)} <span>${esc(tilesFor(state.config.map)[tid].name)}${state.properties[tid].mortgaged ? ' · Hipoteca' : ''}</span></label>`).join('')}
              </div>
            </div>`
          : ''
      }

      ${
        partnerTiles.length > 0
          ? `<div class="field-group">
              <div class="field-label">Recibes de ${esc(partner.name)}</div>
              <div class="trade-chips">
                ${partnerTiles.map((tid) => `<label class="trade-chip" style="border-left:9px solid ${GROUP_META[tilesFor(state.config.map)[tid].group!]?.color ?? '#865138'}"><input type="checkbox" name="reqTiles" value="${tid}" ${initialReqTiles.includes(tid) ? 'checked' : ''} /> ${GROUP_MARK[tilesFor(state.config.map)[tid].group!] ?? ''} ${pxIcon(getTileIconName(tid, tilesFor(state.config.map)[tid].type,state.config.map), 16)} <span>${esc(tilesFor(state.config.map)[tid].name)}${state.properties[tid].mortgaged ? ' · Hipoteca' : ''}</span></label>`).join('')}
              </div>
            </div>`
          : ''
      }

      <div id="trade-valuation-live" class="trade-verdict-box tv-fair" aria-live="polite"></div>
      <div class="two-col-actions">
        <button type="button" class="btn btn-gold btn-compact" id="btn-balance-trade">Equilibrar en 1 toque</button>
        <button class="btn btn-primary btn-hero" type="submit">
          ${pxIcon('trade', 20)} <span>${counter ? 'Enviar contraoferta' : 'Enviar oferta de trueque'}</span>
        </button>
      </div>
      <div id="trade-impact-live" class="trade-impact-box tabular" aria-live="polite"></div>
    </form>
  `;
}

export function renderAchievementsModalHtml(
  profile: PlayerProfile,
  activeFilter: 'all' | 'unlocked' | 'locked' = 'all',
  selectedAvatar: AvatarId = 'fox',
): string {
  const lvl = getLevelFromXp(profile.xp);
  const dateStr = getDailySeedString();
  const weekKey = getWeekKey();
  const missions = getDailyMissions(dateStr);
  const weekly = getWeeklyMissions(weekKey);
  const unlockedCount = profile.unlockedAchievements.length;
  const totalCount = ACHIEVEMENTS.length;
  const achPct = Math.round((unlockedCount / totalCount) * 100);
  const playStreak = profile.dailyPlayStreak?.count ?? 0;
  const bestPlayStreak = profile.dailyPlayStreak?.best ?? 0;
  const equippedEffect = profile.equippedEffect ?? 0;
  const history = profile.matchHistory ?? [];
  const filtered = ACHIEVEMENTS.filter((a) => {
    const isUnlocked = profile.unlockedAchievements.includes(a.id);
    if (activeFilter === 'unlocked') return isUnlocked;
    if (activeFilter === 'locked') return !isUnlocked;
    return true;
  });

  return `
    <div class="ach-shell">
      <div class="profile-summary-card">
        <div class="cos-preview-frame" data-frame-preview="${FRAMES[profile.frame]?.id ?? 'classic'}">
          ${pxPortrait(selectedAvatar, 48)}
        </div>
        <div class="psc-body">
          <div class="ach-lvl-title">${esc(profile.playerName || 'Granjero invitado')} · Niv. ${lvl.level}</div>
          <div class="ach-lvl-sub">${esc(getDisplayTitle(profile))}</div>
          <div class="ach-lvl-sub">${profile.gamesPlayed} partidas · ${profile.wins} victorias · Racha diaria ${playStreak}d (máx. ${bestPlayStreak}d)</div>
        </div>
        <strong class="tabular ach-xp">${profile.xp} XP</strong>
      </div>

      <div class="ach-overall-bar" aria-label="Progreso total de logros: ${achPct}%">
        <div class="ach-overall-fill" style="width:${achPct}%;"></div>
      </div>

      <details class="profile-backup-box">
        <summary>${pxIcon('shield', 16)} <span>Respaldo / Transferir perfil (sin cuenta)</span></summary>
        <p class="backup-note">Tu progreso de invitado se guarda automáticamente aquí. Usa un código <code>RB1-…</code> para respaldarlo o pasarlo a otro dispositivo.</p>
        <div class="backup-actions">
          <button type="button" class="btn btn-parchment btn-compact" id="btn-copy-profile-code">${pxIcon('copy', 15)} Copiar código de perfil</button>
        </div>
        <form id="form-import-profile" class="backup-import-form">
          <input class="parchment-input" id="input-profile-code" type="text" placeholder="Pega tu código RB1-..." autocomplete="off" />
          <button type="submit" class="btn btn-gold btn-compact">Restaurar</button>
        </form>
      </details>

      ${(() => {
        const album = getAlbumStats(profile);
        const collected = profile.collectedProperties ?? { valle: [], mexico: [], costa: [] };
        const renderMapAlbum = (mapId: 'valle' | 'mexico' | 'costa', label: string, count: number, total: number) => {
          const pct = total > 0 ? Math.round((count / total) * 100) : 0;
          const tiles = tilesFor(mapId).filter((t) => BUYABLE_TYPES.has(t.type));
          const ownedSet = new Set(
            mapId === 'mexico' ? collected.mexico : mapId === 'costa' ? (collected.costa ?? []) : collected.valle,
          );
          return `<div class="field-group" style="margin-top:8px;">
            <div class="v313-prog-head">
              <strong>${esc(label)}</strong>
              <span class="tabular v313-prog-xp">${count}/${total} (${pct}%)</span>
            </div>
            <div class="v313-prog-track"><div class="v313-prog-fill" style="width:${pct}%;"></div></div>
            <div class="v313-album-grid">
              ${tiles.map((t) => {
                const got = ownedSet.has(t.id);
                const gColor = t.group ? GROUP_META[t.group].color : '#865138';
                return `<div class="v313-album-tile ${got ? '' : 'is-missing'}" style="--tile-group:${gColor}" title="${esc(t.name)}">
                  ${pxIcon(getTileIconName(t.id, t.type, mapId), 16)}
                  <span class="v313-album-tile-copy">
                    <strong>${esc(t.shortName ?? t.name)}</strong>
                    <small class="tabular">${got ? `✓ $${t.price ?? 0}` : 'Por comprar'}</small>
                  </span>
                </div>`;
              }).join('')}
            </div>
          </div>`;
        };
        return `<div class="field-group" id="album-section">
          <div class="field-label">${pxIcon('book', 16)} Álbum de propiedades · ${album.totalCount}/${album.totalPossible} (${album.pct}%)</div>
          <small>Cada propiedad que compras alguna vez queda registrada aquí. ¡Completa los 3 mapas!</small>
          <div class="album-map-tabs" role="tablist" aria-label="Mapas del álbum">
            <span class="album-map-tab" data-album-map="valle">Valle (${album.valleCount}/${album.valleTotal})</span>
            <span class="album-map-tab" data-album-map="mexico">Barrio (${album.mexicoCount}/${album.mexicoTotal})</span>
            <span class="album-map-tab is-new" data-album-map="costa">Puerto Brisa (${album.costaCount}/${album.costaTotal})</span>
          </div>
          ${renderMapAlbum('valle', 'Valle del Agave', album.valleCount, album.valleTotal)}
          ${renderMapAlbum('mexico', 'Barrio del Comal', album.mexicoCount, album.mexicoTotal)}
          ${renderMapAlbum('costa', 'Puerto Brisa', album.costaCount, album.costaTotal)}
        </div>`;
      })()}

      <div class="field-group">
        <div class="field-label">Vitrina · ${unlockedCount} de ${totalCount} trofeos (${achPct}%)</div>
        <p>Racha victorias ${profile.currentStreak} (máx. ${profile.bestStreak}) · Patrimonio récord $${profile.bestNetWorth} · Diario $${profile.dailyBestDate===dateStr?profile.dailyBestScore:0}</p>
        <p>${profile.stats.propertiesBought} fincas · ${profile.stats.buildsDone} obras · $${profile.stats.rentCollected} en rentas · ${profile.stats.jailEscapes ?? 0} fugas</p>
        <div class="field-label">${pxIcon('seed',18)} ${profile.seeds} semillas · Dados (${DICE.length})</div>
        <small>Gana 5 semillas por compra, 3 por mejora, 5 por logro, 10 por victoria y bonos por racha y misiones.</small>
        <div class="cosmetic-grid">
          ${DICE.map((d,i)=>{
            const locked = profile.seeds < d.seeds;
            const eq = profile.dice === i;
            return `<button type="button" class="cosmetic-card ${eq?'selected':''}" data-dice="${i}" ${locked?'disabled':''} aria-pressed="${eq}">
              <span class="die-swatch" style="background:${d.color};" aria-hidden="true"><i></i><i></i><i></i></span>
              <span class="cos-name">${esc(d.name)}</span>
              <span class="cos-state">${eq?'✓ Equipado':locked?`${d.seeds} sem.`:'Usar'}</span>
            </button>`;
          }).join('')}
        </div>
      </div>

      <div class="field-group">
        <div class="field-label">Marcos de retrato (${FRAMES.length})</div>
        <div class="cosmetic-grid">
          ${FRAMES.map((f,i)=>{
            const locked = profile.seeds < f.seeds;
            const eq = profile.frame === i;
            return `<button type="button" class="cosmetic-card ${eq?'selected':''}" data-frame="${i}" ${locked?'disabled':''} aria-pressed="${eq}">
              <span class="frame-swatch" style="--f-accent:${f.accent};" aria-hidden="true"></span>
              <span class="cos-name">${esc(f.name)}</span>
              <span class="cos-state">${eq?'✓ Equipado':locked?`${f.seeds} sem.`:'Usar'}</span>
            </button>`;
          }).join('')}
        </div>
      </div>

      <div class="field-group">
        <div class="field-label">Ambientación del tablero 3D (${BOARD_THEMES.length})</div>
        <div class="cosmetic-grid">
          ${BOARD_THEMES.map((t,i)=>{
            const locked = profile.seeds < t.seeds;
            const eq = profile.boardTheme === i;
            return `<button type="button" class="cosmetic-card ${eq?'selected':''}" data-theme="${i}" ${locked?'disabled':''} aria-pressed="${eq}">
              <span class="theme-swatch" style="background:linear-gradient(135deg,${t.bg} 0%,${t.sun} 55%,${t.swatch} 100%);" aria-hidden="true"></span>
              <span class="cos-name">${esc(t.name)}</span>
              <span class="cos-state">${eq?'✓ Equipado':locked?`${t.seeds} sem.`:'Usar'}</span>
            </button>`;
          }).join('')}
        </div>
      </div>

      <div class="field-group">
        <div class="field-label">Efectos de partículas 3D (${EFFECTS.length})</div>
        <div class="cosmetic-grid">
          ${EFFECTS.map((ef,i)=>{
            const locked = profile.seeds < ef.seeds;
            const eq = equippedEffect === i;
            return `<button type="button" class="cosmetic-card ${eq?'selected':''}" data-effect="${i}" ${locked?'disabled':''} aria-pressed="${eq}">
              <span class="effect-swatch" style="background:linear-gradient(90deg,${ef.colors.slice(0,4).join(',')});" aria-hidden="true"></span>
              <span class="cos-name">${esc(ef.name)}</span>
              <span class="cos-state">${eq?'✓ Equipado':locked?`${ef.seeds} sem.`:'Usar'}</span>
            </button>`;
          }).join('')}
        </div>
      </div>

      <div class="field-group">
        <div class="field-label">Títulos de jugador</div>
        <div class="title-picker-grid">
          ${PLAYER_TITLES.map((t)=>{
            const unlocked = isTitleUnlocked(t.id, profile);
            const eq = (profile.equippedTitle ?? 'auto') === t.id;
            return `<button type="button" class="btn btn-compact ${eq ? 'btn-primary' : 'btn-parchment'}" data-title="${t.id}" ${unlocked ? '' : 'disabled'} title="${esc(t.requirement)}" aria-pressed="${eq}">${eq ? '✓ ' : ''}${esc(t.label)}</button>`;
          }).join('')}
        </div>
      </div>

      <div class="field-group">
        <div class="field-label">Misiones diarias (${dateStr})</div>
        <div class="prop-list">
          ${missions
            .map((m) => {
              const prog = profile.dailyMissions.progress[m.id] ?? 0;
              const done = prog >= m.target;
              const claimed = profile.dailyMissions.claimed.includes(m.id);
              const pct = Math.min(100, Math.round((prog / m.target) * 100));
              const seeds = m.rewardSeeds ?? 8;
              return `
                <div class="prop-card">
                  <div class="prop-card-head">
                    <span class="prop-card-name">
                      ${pxIcon(getAchievementIconName(m.id), 20)}
                      <strong>${esc(m.title)}</strong>
                    </span>
                    <span class="tabular prop-stage-badge">${Math.min(prog, m.target)}/${m.target} · +${m.rewardXp} XP · +${seeds} sem.</span>
                  </div>
                  <div class="ach-prog-track"><div class="ach-prog-fill" style="width:${pct}%;"></div></div>
                  ${
                    done && !claimed
                      ? `<button type="button" class="btn btn-gold btn-compact" data-claim-mission="${m.id}" data-claim-xp="${m.rewardXp}" data-claim-seeds="${seeds}">${pxIcon('gift', 16)} Reclamar +${m.rewardXp} XP · +${seeds} sem.</button>`
                      : claimed
                        ? `<div class="claimed-note">${pxIcon('check', 15)} Reclamada</div>`
                        : ''
                  }
                </div>
              `;
            })
            .join('')}
        </div>
      </div>

      <div class="field-group">
        <div class="field-label">Misiones semanales (${weekKey})</div>
        <div class="prop-list">
          ${weekly
            .map((m) => {
              const wm = profile.weeklyMissions;
              const prog = wm?.progress[m.id] ?? 0;
              const done = prog >= m.target;
              const claimed = wm?.claimed.includes(m.id) ?? false;
              const pct = Math.min(100, Math.round((prog / m.target) * 100));
              return `
                <div class="prop-card">
                  <div class="prop-card-head">
                    <span class="prop-card-name">
                      ${pxIcon(getAchievementIconName(m.id), 20)}
                      <strong>${esc(m.title)}</strong>
                    </span>
                    <span class="tabular prop-stage-badge">${Math.min(prog, m.target)}/${m.target} · +${m.rewardXp} XP · +${m.rewardSeeds} sem.</span>
                  </div>
                  <div class="ach-prog-track"><div class="ach-prog-fill" style="width:${pct}%;"></div></div>
                  ${
                    done && !claimed
                      ? `<button type="button" class="btn btn-gold btn-compact" data-claim-weekly="${m.id}" data-claim-xp="${m.rewardXp}" data-claim-seeds="${m.rewardSeeds}">${pxIcon('gift', 16)} Reclamar +${m.rewardXp} XP · +${m.rewardSeeds} sem.</button>`
                      : claimed
                        ? `<div class="claimed-note">${pxIcon('check', 15)} Reclamada</div>`
                        : ''
                  }
                </div>
              `;
            })
            .join('')}
        </div>
      </div>

      ${history.length > 0 ? `<div class="field-group">
        <div class="field-label">Historial reciente (${history.length})</div>
        <div class="match-history-list">
          ${history.slice(0, 8).map((h) => `
            <div class="mh-row ${h.won ? 'is-win' : ''}">
              <span><b>${h.won ? 'Victoria' : 'Partida'}</b> · ${esc(h.map === 'mexico' ? 'Barrio' : h.map === 'costa' ? 'Puerto' : 'Valle')} · ${esc(h.mode)} (${h.rounds}r)</span>
              <strong class="tabular">$${h.netWorth}</strong>
            </div>`).join('')}
        </div>
      </div>` : ''}

      <div class="field-group">
        <div class="field-label">Secretos del Rancho · ${profile.discoveredSecrets.length} de ${RANCH_DISCOVERIES.length}</div>
        <div class="prop-list">
          ${RANCH_DISCOVERIES.map((secret) => {
            const found = profile.discoveredSecrets.includes(secret.id);
            return `<div class="prop-card ${found ? '' : 'muted'}">
              <div class="prop-card-head">
                <span class="prop-card-name">${pxIcon(found ? 'telescope' : 'help', 20)} <strong>${found ? esc(secret.title) : 'Secreto por descubrir'}</strong></span>
                ${found ? '<span class="pill-tag pill-me">Hallado</span>' : ''}
              </div>
              <small>${found ? esc(secret.description) : 'Explora el tablero y presta atención al clima.'}</small>
            </div>`;
          }).join('')}
        </div>
      </div>
      <div class="field-group">
        <div class="field-label">Logros (${unlockedCount}/${totalCount})</div>
        <div class="ach-filters" role="group" aria-label="Filtrar logros">
          <button type="button" class="btn btn-compact ${activeFilter==='all'?'btn-primary':'btn-parchment'}" data-ach-filter="all" aria-pressed="${activeFilter==='all'}">Todos (${totalCount})</button>
          <button type="button" class="btn btn-compact ${activeFilter==='unlocked'?'btn-primary':'btn-parchment'}" data-ach-filter="unlocked" aria-pressed="${activeFilter==='unlocked'}">Logrados (${unlockedCount})</button>
          <button type="button" class="btn btn-compact ${activeFilter==='locked'?'btn-primary':'btn-parchment'}" data-ach-filter="locked" aria-pressed="${activeFilter==='locked'}">Pendientes (${totalCount - unlockedCount})</button>
        </div>
        <div class="ach-grid">
          ${filtered.length === 0
            ? `<div class="parchment-notice">${pxIcon('trophy', 18)} <span>No hay logros en esta vista todavía.</span></div>`
            : filtered.map((a) => {
                const unlocked = profile.unlockedAchievements.includes(a.id);
                const prog = !unlocked ? getAchievementProgress(a.id, profile) : null;
                const pct = prog ? Math.min(100, Math.round((prog.current / prog.target) * 100)) : 0;
                return `
                  <div class="ach-card ${unlocked ? 'unlocked' : ''}">
                    <span class="ach-ico">${pxIcon(getAchievementIconName(a.id), 24)}</span>
                    <div class="ach-body">
                      <div class="ach-title">${esc(a.title)} <span class="ach-xp-pill">+${a.xp} XP</span></div>
                      <div class="ach-desc">${esc(a.description)}</div>
                      ${prog ? `<div class="ach-prog-row"><div class="ach-prog-track"><div class="ach-prog-fill" style="width:${pct}%;"></div></div><small class="tabular">${prog.current}/${prog.target}</small></div>` : ''}
                    </div>
                  </div>
                `;
              }).join('')}
        </div>
      </div>
    </div>
  `;
}

export function renderSettingsModalHtml(
  profile: PlayerProfile,
  audioSettings: AudioSettings,
  inGame: boolean,
): string {
  const s = profile.settings;
  return `
    <div class="settings-shell">
      <section class="settings-card">
        <strong class="setting-section">Audio · tecla M para silenciar</strong>
        <label class="kv-row">
          <span class="setting-lbl">Volumen general</span>
          <input class="wood-range" type="range" id="rng-master" min="0" max="1" step="0.05" value="${audioSettings.masterVolume}" />
        </label>
        <div class="kv-row">
          <span class="setting-lbl">${pxIcon('soundOn', 18)} Música del pueblo</span>
          <input class="wood-range" type="range" aria-label="Volumen de música" id="rng-music" min="0" max="1" step="0.05" value="${audioSettings.musicVolume}" />
        </div>
        <div class="kv-row">
          <span class="setting-lbl">${pxIcon('bell', 18)} Efectos (SFX)</span>
          <input class="wood-range" type="range" aria-label="Volumen de efectos" id="rng-sfx" min="0" max="1" step="0.05" value="${audioSettings.sfxVolume}" />
        </div>
        <button type="button" class="btn ${audioSettings.muted ? 'btn-gold' : 'btn-parchment'}" id="btn-set-mute" aria-pressed="${audioSettings.muted}">
          ${pxIcon(audioSettings.muted ? 'soundOff' : 'soundOn', 18)}
          <span>${audioSettings.muted ? 'Activar sonido' : 'Silenciar todo'}</span>
        </button>
      </section>

      <section class="settings-card">
        <strong class="setting-section">Ritmo, vibración y cámara</strong>
        <label class="setting-toggle"><input type="checkbox" id="chk-fast-anim" ${s.fastAnimations ? 'checked' : ''} /> <span>Animaciones rápidas (×2) · partidas más ágiles</span></label>
        <label class="setting-toggle"><input type="checkbox" id="chk-vibrate" ${s.vibrate ? 'checked' : ''} /> <span>Vibración al tirar</span></label>
        ${
          inGame
            ? `<div class="field-group">
                <div class="field-label">Modo de cámara</div>
                <div class="two-col-actions">
                  <button type="button" class="btn ${s.cameraMode === 'overview' ? 'btn-primary' : 'btn-parchment'}" data-cam-pick="overview">${pxIcon('cameraOverview', 16)} Centrar</button>
                  <button type="button" class="btn ${s.cameraMode === 'follow' ? 'btn-primary' : 'btn-parchment'}" data-cam-pick="follow">${pxIcon('camera', 16)} Seguir</button>
                  <button type="button" class="btn ${s.cameraMode === 'trail' ? 'btn-primary' : 'btn-parchment'}" data-cam-pick="trail">${pxIcon('camera',16)} Paseo</button>
                  <button type="button" class="btn ${s.cameraMode === 'top' ? 'btn-primary' : 'btn-parchment'}" data-cam-pick="top">${pxIcon('cameraTop', 16)} Cenital</button>
                </div>
              </div>`
            : ''
        }
      </section>

      <section class="settings-card">
        <strong class="setting-section">Gráficos y tema visual 3D</strong>
        <label class="field-label" for="sel-quality">Calidad 3D</label>
        <select id="sel-quality" class="parchment-select">
          <option value="auto" ${s.quality === 'auto' ? 'selected' : ''}>Automática (Recomendado · 60 FPS)</option>
          <option value="high" ${s.quality === 'high' ? 'selected' : ''}>Alta</option>
          <option value="medium" ${s.quality === 'medium' ? 'selected' : ''}>Media</option>
          <option value="low" ${s.quality === 'low' ? 'selected' : ''}>Baja (Más FPS en móvil)</option>
        </select>
        <label class="setting-toggle"><input type="checkbox" id="chk-shadows" ${s.shadows ? 'checked' : ''} /> <span>Sombras suaves 3D</span></label>
        <label class="field-label" for="sel-board-theme">Ambiente del tablero 3D</label>
        <select id="sel-board-theme" class="parchment-select">
          ${BOARD_THEMES.map((t, i) => {
            const locked = profile.seeds < t.seeds;
            return `<option value="${i}" ${profile.boardTheme === i ? 'selected' : ''} ${locked ? 'disabled' : ''}>${esc(t.name)}${locked ? ` (${t.seeds} sem.)` : ''}</option>`;
          }).join('')}
        </select>
      </section>

      <section class="settings-card">
        <strong class="setting-section">Accesibilidad</strong>
        <label class="setting-toggle"><input type="checkbox" id="chk-reduced" ${s.reducedMotion ? 'checked' : ''} /> <span>Reducir movimiento</span></label>
        <label class="setting-toggle"><input type="checkbox" id="chk-contrast" ${s.highContrast ? 'checked' : ''} /> <span>Alto contraste</span></label>
        <label class="setting-toggle"><input type="checkbox" id="chk-colorblind" ${s.colorblind ? 'checked' : ''} /> <span>Modo daltónico (patrones y símbolos)</span></label>
        <label class="field-label" for="sel-text-scale">Tamaño de texto</label>
        <select id="sel-text-scale" class="parchment-select">
          <option value="normal" ${(s.textScale ?? 'normal') === 'normal' ? 'selected' : ''}>Normal</option>
          <option value="large" ${s.textScale === 'large' ? 'selected' : ''}>Grande (+12%)</option>
          <option value="xlarge" ${s.textScale === 'xlarge' ? 'selected' : ''}>Extra grande (+22%)</option>
        </select>
        <div class="field-group">
          <div class="field-label">Tema de interfaz</div>
          <div class="three-col-actions" role="group" aria-label="Tema de interfaz">
            <button type="button" class="btn ${(s.uiTheme ?? 'auto') === 'light' ? 'btn-primary' : 'btn-parchment'} btn-compact" data-ui-theme="light" aria-pressed="${(s.uiTheme ?? 'auto') === 'light'}">Claro</button>
            <button type="button" class="btn ${(s.uiTheme ?? 'auto') === 'dark' ? 'btn-primary' : 'btn-parchment'} btn-compact" data-ui-theme="dark" aria-pressed="${(s.uiTheme ?? 'auto') === 'dark'}">Oscuro</button>
            <button type="button" class="btn ${(s.uiTheme ?? 'auto') === 'auto' ? 'btn-primary' : 'btn-parchment'} btn-compact" data-ui-theme="auto" aria-pressed="${(s.uiTheme ?? 'auto') === 'auto'}">Automático</button>
          </div>
        </div>
      </section>

      <div class="two-col-actions">
        <button type="button" class="btn btn-parchment" id="btn-open-tut-from-set">${pxIcon('lamp', 18)} Guía</button>
        <button type="button" class="btn btn-parchment" id="btn-open-rules-from-set">${pxIcon('book', 18)} Reglas</button>
      </div>
      ${inGame ? `<button type="button" class="btn btn-gold btn-compact" id="btn-replay-coach" style="width:100%;justify-content:center;">${pxIcon('sparkle', 16)} Repetir tutorial interactivo</button>` : ''}

      ${
        inGame
          ? `<div class="two-col-actions">
              <button type="button" class="btn btn-parchment" id="btn-open-ach-from-set">${pxIcon('trophy', 18)} Vitrina</button>
              <button type="button" class="btn btn-danger" id="btn-exit-from-set">${pxIcon('door', 18)} Salir</button>
            </div>`
          : ''
      }
    </div>
  `;
}
