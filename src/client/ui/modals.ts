import { TILES } from '../../shared/board';
import { ACHIEVEMENTS, getDailyMissions, getLevelFromXp } from '../../shared/achievements';
import { getDailySeedString } from '../../shared/rng';
import type { GameState } from '../../shared/types';
import type { AudioSettings } from '../audio';
import type { PlayerProfile } from '../progression';

function esc(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderTradeModalHtml(state: GameState, myPlayerId: string, selectedPartnerId?: string): string {
  const me = state.players.find((p) => p.id === myPlayerId);
  if (!me) return '<div class="wait-msg">No disponible.</div>';

  if (state.pendingTrade && state.pendingTrade.toId === myPlayerId) {
    const t = state.pendingTrade;
    const from = state.players.find((p) => p.id === t.fromId);
    const offerNames = t.offerTiles.map((id) => TILES[id]?.shortName || `#${id}`).join(', ');
    const reqNames = t.requestTiles.map((id) => TILES[id]?.shortName || `#${id}`).join(', ');
    return `
      <div class="action-card" style="text-align:center;">
        <div style="font-weight:900;font-size:1.05rem;">${from?.emoji ?? ''} ${esc(from?.name ?? 'Vecino')} te propone un trueque:</div>
        <div class="action-summary"><span>Te ofrece:</span><strong>$${t.offerMoney}${offerNames ? ` + ${esc(offerNames)}` : ''}${t.offerJailCards ? ` + ${t.offerJailCards} pase` : ''}</strong></div>
        <div class="action-summary"><span>Te pide:</span><strong>$${t.requestMoney}${reqNames ? ` + ${esc(reqNames)}` : ''}${t.requestJailCards ? ` + ${t.requestJailCards} pase` : ''}</strong></div>
        <div class="action-row">
          <button class="btn btn-primary btn-sm" id="btn-accept-trade-modal">✅ Aceptar</button>
          <button class="btn btn-danger btn-sm" id="btn-reject-trade-modal">✕ Rechazar</button>
        </div>
      </div>
    `;
  }

  if (state.pendingTrade && state.pendingTrade.fromId === myPlayerId) {
    const to = state.players.find((p) => p.id === state.pendingTrade!.toId);
    return `
      <div class="action-card" style="text-align:center;">
        <div class="wait-msg">Esperando respuesta de ${to?.emoji ?? ''} ${esc(to?.name ?? 'vecino')}...</div>
        <button class="btn btn-soft btn-sm" id="btn-cancel-trade-modal">Cancelar oferta</button>
      </div>
    `;
  }

  const others = state.players.filter((p) => p.id !== myPlayerId && !p.bankrupt);
  if (others.length === 0) {
    return '<div class="wait-msg">No hay otros jugadores disponibles para trueque.</div>';
  }

  const partner = others.find((p) => p.id === selectedPartnerId) ?? others[0];
  const myTiles = Object.entries(state.properties)
    .filter(([, p]) => p.ownerId === myPlayerId && p.level === 0)
    .map(([id]) => Number(id));
  const partnerTiles = Object.entries(state.properties)
    .filter(([, p]) => p.ownerId === partner.id && p.level === 0)
    .map(([id]) => Number(id));

  return `
    <form id="trade-form" style="display:flex;flex-direction:column;gap:10px;">
      <div>
        <label class="field-label" for="trade-partner">Vecino</label>
        <select class="text-input" id="trade-partner" style="min-height:46px;">
          ${others.map((o) => `<option value="${o.id}" ${o.id === partner.id ? 'selected' : ''}>${o.emoji} ${esc(o.name)} ($${o.money})</option>`).join('')}
        </select>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <div>
          <label class="field-label" for="trade-offer-money">Ofreces ($)</label>
          <input class="text-input tabular" id="trade-offer-money" type="number" min="0" max="${me.money}" step="10" value="0" style="min-height:44px;" />
        </div>
        <div>
          <label class="field-label" for="trade-req-money">Pides ($)</label>
          <input class="text-input tabular" id="trade-req-money" type="number" min="0" max="${partner.money}" step="10" value="0" style="min-height:44px;" />
        </div>
      </div>

      ${
        myTiles.length > 0
          ? `<div>
              <div class="field-label">Tus propiedades (sin mejoras)</div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;">
                ${myTiles.map((tid) => `<label class="trade-chip"><input type="checkbox" name="offerTiles" value="${tid}" /> ${TILES[tid].icon} ${esc(TILES[tid].shortName)}</label>`).join('')}
              </div>
            </div>`
          : ''
      }

      ${
        partnerTiles.length > 0
          ? `<div>
              <div class="field-label">Propiedades de ${esc(partner.name)}</div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;">
                ${partnerTiles.map((tid) => `<label class="trade-chip"><input type="checkbox" name="reqTiles" value="${tid}" /> ${TILES[tid].icon} ${esc(TILES[tid].shortName)}</label>`).join('')}
              </div>
            </div>`
          : ''
      }

      <button class="btn btn-primary" type="submit">🤝 Enviar Oferta de Trueque</button>
    </form>
  `;
}

export function renderAchievementsModalHtml(profile: PlayerProfile): string {
  const lvl = getLevelFromXp(profile.xp);
  const dateStr = getDailySeedString();
  const missions = getDailyMissions(dateStr);

  return `
    <div style="display:flex;flex-direction:column;gap:12px;">
      <div class="action-summary">
        <div>
          <div style="font-weight:900;font-size:1.05rem;color:var(--wood);">Nivel ${lvl.level} · ${esc(lvl.title)}</div>
          <div style="font-size:0.84rem;color:var(--ink-muted);font-weight:800;">
            ${profile.gamesPlayed} partidas · ${profile.wins} victorias · Racha ${profile.currentStreak}
          </div>
        </div>
        <strong class="tabular" style="color:var(--meadow-dark);">${profile.xp} XP</strong>
      </div>

      <div>
        <div class="field-label">Misiones de hoy (${dateStr})</div>
        <div style="display:flex;flex-direction:column;gap:6px;">
          ${missions
            .map((m) => {
              const prog = profile.dailyMissions.progress[m.id] ?? 0;
              const done = prog >= m.target;
              const claimed = profile.dailyMissions.claimed.includes(m.id);
              return `
                <div class="prop-list-item">
                  <div class="prop-list-head">
                    <span>${m.icon} ${esc(m.title)}</span>
                    <span class="tabular" style="font-size:0.84rem;">${Math.min(prog, m.target)}/${m.target} · +${m.rewardXp} XP</span>
                  </div>
                  ${
                    done && !claimed
                      ? `<button class="btn btn-gold btn-sm" data-claim-mission="${m.id}" data-claim-xp="${m.rewardXp}">Reclamar +${m.rewardXp} XP</button>`
                      : claimed
                        ? `<div style="font-size:0.82rem;font-weight:800;color:var(--meadow-dark);">✅ Reclamada</div>`
                        : ''
                  }
                </div>
              `;
            })
            .join('')}
        </div>
      </div>

      <div>
        <div class="field-label">Logros (${profile.unlockedAchievements.length}/${ACHIEVEMENTS.length})</div>
        <div class="ach-grid">
          ${ACHIEVEMENTS.map((a) => {
            const unlocked = profile.unlockedAchievements.includes(a.id);
            return `
              <div class="ach-card ${unlocked ? 'unlocked' : ''}">
                <span class="ach-ico">${a.icon}</span>
                <div>
                  <div style="font-weight:900;font-size:0.9rem;">${esc(a.title)}</div>
                  <div style="font-size:0.78rem;color:var(--ink-muted);font-weight:700;">${esc(a.description)}</div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    </div>
  `;
}

export function renderSettingsModalHtml(profile: PlayerProfile, audioSettings: AudioSettings): string {
  const s = profile.settings;
  return `
    <div style="display:flex;flex-direction:column;gap:12px;">
      <div class="action-summary">
        <span>🔊 Música cozy</span>
        <input type="range" id="rng-music" min="0" max="1" step="0.05" value="${audioSettings.musicVolume}" />
      </div>
      <div class="action-summary">
        <span>🔔 Efectos (SFX)</span>
        <input type="range" id="rng-sfx" min="0" max="1" step="0.05" value="${audioSettings.sfxVolume}" />
      </div>
      <button class="btn ${audioSettings.muted ? 'btn-gold' : 'btn-soft'} btn-sm" id="btn-set-mute">
        ${audioSettings.muted ? '🔇 Activar sonido' : '🔊 Silenciar todo'}
      </button>

      <div>
        <label class="field-label" for="sel-quality">Calidad 3D</label>
        <select id="sel-quality" class="text-input" style="min-height:46px;">
          <option value="auto" ${s.quality === 'auto' ? 'selected' : ''}>Automática (Recomendado)</option>
          <option value="high" ${s.quality === 'high' ? 'selected' : ''}>Alta</option>
          <option value="medium" ${s.quality === 'medium' ? 'selected' : ''}>Media</option>
          <option value="low" ${s.quality === 'low' ? 'selected' : ''}>Baja (Más FPS)</option>
        </select>
      </div>

      <label class="setting-row"><input type="checkbox" id="chk-shadows" ${s.shadows ? 'checked' : ''} /> Sombras suaves 3D</label>
      <label class="setting-row"><input type="checkbox" id="chk-reduced" ${s.reducedMotion ? 'checked' : ''} /> Reducir movimiento</label>
      <label class="setting-row"><input type="checkbox" id="chk-contrast" ${s.highContrast ? 'checked' : ''} /> Alto contraste</label>
      <label class="setting-row"><input type="checkbox" id="chk-colorblind" ${s.colorblind ? 'checked' : ''} /> Símbolos de daltonismo</label>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <button class="btn btn-soft btn-sm" id="btn-open-tut-from-set">💡 Tutorial</button>
        <button class="btn btn-soft btn-sm" id="btn-open-rules-from-set">❓ Reglas</button>
      </div>
    </div>
  `;
}
