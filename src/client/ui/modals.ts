import { DICE } from '../progression';
import { GROUP_MARK, GROUP_META, tilesFor } from '../../shared/board';
import { ACHIEVEMENTS, getDailyMissions, getLevelFromXp } from '../../shared/achievements';
import { getDailySeedString } from '../../shared/rng';
import { RANCH_DISCOVERIES } from '../../shared/content';
import type { GameState } from '../../shared/types';
import type { AudioSettings } from '../audio';
import type { PlayerProfile } from '../progression';
import { getAchievementIconName, getTileIconName, pxIcon, pxPortrait } from './pixelArt';

function esc(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderTradeModalHtml(state: GameState, myPlayerId: string, selectedPartnerId?: string): string {
  const me = state.players.find((p) => p.id === myPlayerId);
  if (!me) return '<div class="parchment-notice">No disponible.</div>';

  if (state.pendingTrade && state.pendingTrade.toId === myPlayerId) {
    const t = state.pendingTrade;
    const from = state.players.find((p) => p.id === t.fromId);
    const offerNames = t.offerTiles.map((id) => tilesFor(state.config.map)[id]?.name || `#${id}`).join(', ');
    const reqNames = t.requestTiles.map((id) => tilesFor(state.config.map)[id]?.name || `#${id}`).join(', ');
    return `
      <div class="action-parchment accent-gold">
        <div class="trade-proposer">
          ${from ? pxPortrait(from.avatar, 42) : pxIcon('trade', 32)}
          <strong>${esc(from?.name ?? 'Vecino')} te propone un trueque</strong>
        </div>
        <div class="kv-row"><span>Te ofrece</span><strong>$${t.offerMoney}${offerNames ? ` + ${esc(offerNames)}` : ''}${t.offerJailCards ? ` + ${t.offerJailCards} pase` : ''}</strong></div>
        <div class="kv-row"><span>Te pide</span><strong>$${t.requestMoney}${reqNames ? ` + ${esc(reqNames)}` : ''}${t.requestJailCards ? ` + ${t.requestJailCards} pase` : ''}</strong></div>
        <div class="ap-buttons">
          <button type="button" class="btn btn-primary" id="btn-accept-trade-modal">${pxIcon('check', 16)} Aceptar</button>
          <button type="button" class="btn btn-danger" id="btn-reject-trade-modal">${pxIcon('cross', 16)} Rechazar</button>
        </div>
      </div>
    `;
  }

  if (state.pendingTrade && state.pendingTrade.fromId === myPlayerId) {
    const to = state.players.find((p) => p.id === state.pendingTrade!.toId);
    return `
      <div class="action-parchment">
        <div class="parchment-notice">
          ${to ? pxPortrait(to.avatar, 28) : pxIcon('clock', 18)}
          <span>Esperando respuesta de <strong>${esc(to?.name ?? 'vecino')}</strong>...</span>
        </div>
        <button type="button" class="btn btn-parchment" id="btn-cancel-trade-modal">Cancelar oferta</button>
      </div>
    `;
  }

  const others = state.players.filter((p) => p.id !== myPlayerId && !p.bankrupt);
  if (others.length === 0) {
    return `<div class="parchment-notice">${pxIcon('trade', 18)} <span>No hay otros vecinos disponibles para trueque.</span></div>`;
  }

  const partner = others.find((p) => p.id === selectedPartnerId) ?? others[0];
  const myTiles = Object.entries(state.properties)
    .filter(([, p]) => p.ownerId === myPlayerId && p.level === 0)
    .map(([id]) => Number(id));
  const partnerTiles = Object.entries(state.properties)
    .filter(([, p]) => p.ownerId === partner.id && p.level === 0)
    .map(([id]) => Number(id));

  return `
    <form id="trade-form" class="trade-form">
      <div class="field-group">
        <label class="field-label" for="trade-partner">Vecino</label>
        <select class="parchment-select" id="trade-partner">
          ${others.map((o) => `<option value="${o.id}" ${o.id === partner.id ? 'selected' : ''}>${esc(o.name)} ($${o.money})</option>`).join('')}
        </select>
      </div>

      <div class="two-col-fields">
        <div class="field-group">
          <label class="field-label" for="trade-offer-money">Ofreces ($)</label>
          <input class="parchment-input tabular" id="trade-offer-money" type="number" min="0" max="${me.money}" step="1" value="0" />
        </div>
        <div class="field-group">
          <label class="field-label" for="trade-req-money">Pides ($)</label>
          <input class="parchment-input tabular" id="trade-req-money" type="number" min="0" max="${partner.money}" step="1" value="0" />
        </div>
      </div>

      ${
        myTiles.length > 0
          ? `<div class="field-group">
              <div class="field-label">Entregas · sin mejoras</div>
              <div class="trade-chips">
                ${myTiles.map((tid) => `<label class="trade-chip" style="border-left:9px solid ${GROUP_META[tilesFor(state.config.map)[tid].group!]?.color ?? '#865138'}"><input type="checkbox" name="offerTiles" value="${tid}" /> ${GROUP_MARK[tilesFor(state.config.map)[tid].group!] ?? ''} ${pxIcon(getTileIconName(tid, tilesFor(state.config.map)[tid].type,state.config.map), 16)} <span>${esc(tilesFor(state.config.map)[tid].name)}${state.properties[tid].mortgaged ? ' · Hipoteca' : ''}</span></label>`).join('')}
              </div>
            </div>`
          : ''
      }

      ${
        partnerTiles.length > 0
          ? `<div class="field-group">
              <div class="field-label">Recibes de ${esc(partner.name)}</div>
              <div class="trade-chips">
                ${partnerTiles.map((tid) => `<label class="trade-chip" style="border-left:9px solid ${GROUP_META[tilesFor(state.config.map)[tid].group!]?.color ?? '#865138'}"><input type="checkbox" name="reqTiles" value="${tid}" /> ${GROUP_MARK[tilesFor(state.config.map)[tid].group!] ?? ''} ${pxIcon(getTileIconName(tid, tilesFor(state.config.map)[tid].type,state.config.map), 16)} <span>${esc(tilesFor(state.config.map)[tid].name)}${state.properties[tid].mortgaged ? ' · Hipoteca' : ''}</span></label>`).join('')}
              </div>
            </div>`
          : ''
      }

      <button class="btn btn-primary btn-hero" type="submit">
        ${pxIcon('trade', 20)} <span>Enviar oferta de trueque</span>
      </button>
    </form>
  `;
}

export function renderAchievementsModalHtml(profile: PlayerProfile): string {
  const lvl = getLevelFromXp(profile.xp);
  const dateStr = getDailySeedString();
  const missions = getDailyMissions(dateStr);

  return `
    <div class="ach-shell">
      <div class="kv-row">
        <div>
          <div class="ach-lvl-title">Nivel ${lvl.level} · ${esc(lvl.title)}</div>
          <div class="ach-lvl-sub">${profile.gamesPlayed} partidas · ${profile.wins} victorias · Racha ${profile.currentStreak}</div>
        </div>
        <strong class="tabular ach-xp">${profile.xp} XP</strong>
      </div>

      <div class="field-group">
        <div class="field-label">Vitrina · ${profile.unlockedAchievements.length} de ${ACHIEVEMENTS.length} trofeos</div>
        <p>Mejor racha ${profile.bestStreak} · Patrimonio récord $${profile.bestNetWorth} · Récord diario $${profile.dailyBestDate===dateStr?profile.dailyBestScore:0}</p>
        <p>${profile.stats.propertiesBought} fincas · ${profile.stats.buildsDone} obras · $${profile.stats.rentCollected} en rentas</p>
        <div class="field-label">${pxIcon('seed',18)} ${profile.seeds} semillas · Dados</div>
        <small>Gana 5 semillas por compra, 3 por mejora y 10 por victoria. Los colores se desbloquean automáticamente.</small>
        <div class="two-col-fields">${DICE.map((d,i)=>`<button class="btn ${profile.dice===i?'btn-primary':'btn-parchment'}" data-dice="${i}" ${profile.seeds<d.seeds?'disabled':''}><span style="color:${d.color};text-shadow:0 1px 3px #432">◆</span>${d.name} ${profile.dice===i?'✓':profile.seeds<d.seeds?d.seeds:''}</button>`).join('')}</div>
      </div>
      <div class="field-group">
        <div class="field-label">Misiones de hoy (${dateStr})</div>
        <div class="prop-list">
          ${missions
            .map((m) => {
              const prog = profile.dailyMissions.progress[m.id] ?? 0;
              const done = prog >= m.target;
              const claimed = profile.dailyMissions.claimed.includes(m.id);
              return `
                <div class="prop-card">
                  <div class="prop-card-head">
                    <span class="prop-card-name">
                      ${pxIcon(getAchievementIconName(m.id), 20)}
                      <strong>${esc(m.title)}</strong>
                    </span>
                    <span class="tabular prop-stage-badge">${Math.min(prog, m.target)}/${m.target} · +${m.rewardXp} XP</span>
                  </div>
                  ${
                    done && !claimed
                      ? `<button type="button" class="btn btn-gold" data-claim-mission="${m.id}" data-claim-xp="${m.rewardXp}">${pxIcon('gift', 16)} Reclamar +${m.rewardXp} XP</button>`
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
        <div class="field-label">Logros (${profile.unlockedAchievements.length}/${ACHIEVEMENTS.length})</div>
        <div class="ach-grid">
          ${ACHIEVEMENTS.map((a) => {
            const unlocked = profile.unlockedAchievements.includes(a.id);
            return `
              <div class="ach-card ${unlocked ? 'unlocked' : ''}">
                <span class="ach-ico">${pxIcon(getAchievementIconName(a.id), 24)}</span>
                <div>
                  <div class="ach-title">${esc(a.title)}</div>
                  <div class="ach-desc">${esc(a.description)}</div>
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
      <strong class="setting-section">Sonido · M para silenciar</strong>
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

      ${
        inGame
          ? `<div class="field-group">
              <div class="field-label">Cámara · Paseo sigue a tu ficha desde atrás</div>
              <div class="two-col-actions">
                <button type="button" class="btn ${s.cameraMode === 'trail' ? 'btn-primary' : 'btn-parchment'}" data-cam-pick="trail">${pxIcon('camera',16)} Paseo</button>
                <button type="button" class="btn ${s.cameraMode === 'overview' ? 'btn-primary' : 'btn-parchment'}" data-cam-pick="overview">${pxIcon('cameraOverview', 16)} Completa</button>
                <button type="button" class="btn ${s.cameraMode === 'follow' ? 'btn-primary' : 'btn-parchment'}" data-cam-pick="follow">${pxIcon('camera', 16)} Seguir</button>
                <button type="button" class="btn ${s.cameraMode === 'top' ? 'btn-primary' : 'btn-parchment'}" data-cam-pick="top">${pxIcon('cameraTop', 16)} Cenital</button>
              </div>
            </div>`
          : ''
      }

      <div class="field-group">
        <label class="setting-toggle"><input type="checkbox" id="chk-vibrate" ${s.vibrate ? 'checked' : ''} /> Vibración al tirar</label>
        <label class="field-label" for="sel-quality">Calidad 3D</label>
        <select id="sel-quality" class="parchment-select">
          <option value="auto" ${s.quality === 'auto' ? 'selected' : ''}>Automática (Recomendado)</option>
          <option value="high" ${s.quality === 'high' ? 'selected' : ''}>Alta</option>
          <option value="medium" ${s.quality === 'medium' ? 'selected' : ''}>Media</option>
          <option value="low" ${s.quality === 'low' ? 'selected' : ''}>Baja (Más FPS)</option>
        </select>
      </div>

      <label class="setting-toggle"><input type="checkbox" id="chk-shadows" ${s.shadows ? 'checked' : ''} /> <span>Sombras suaves 3D</span></label>
      <label class="setting-toggle"><input type="checkbox" id="chk-reduced" ${s.reducedMotion ? 'checked' : ''} /> <span>Reducir movimiento</span></label>
      <label class="setting-toggle"><input type="checkbox" id="chk-contrast" ${s.highContrast ? 'checked' : ''} /> <span>Alto contraste</span></label>
      <label class="setting-toggle"><input type="checkbox" id="chk-colorblind" ${s.colorblind ? 'checked' : ''} /> <span>Símbolos de daltonismo</span></label>

      <div class="two-col-actions">
        <button type="button" class="btn btn-parchment" id="btn-open-tut-from-set">${pxIcon('lamp', 18)} Guía</button>
        <button type="button" class="btn btn-parchment" id="btn-open-rules-from-set">${pxIcon('book', 18)} Reglas</button>
      </div>

      ${
        inGame
          ? `<div class="two-col-actions">
              <button type="button" class="btn btn-parchment" id="btn-open-ach-from-set">${pxIcon('trophy', 18)} Logros</button>
              <button type="button" class="btn btn-danger" id="btn-exit-from-set">${pxIcon('door', 18)} Salir</button>
            </div>`
          : ''
      }
    </div>
  `;
}
