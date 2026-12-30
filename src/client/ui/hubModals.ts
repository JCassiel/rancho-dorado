import { getDailyMissions, getWeeklyMissions, getWeekKey } from '../../shared/achievements';
import { getDailySeedString } from '../../shared/rng';
import { getWeeklySeasonEvent, MODE_DESCRIPTIONS, PRO_FEATURE_TOGGLES } from '../../shared/content';
import {
  CHARACTER_SKINS,
  EMOTES,
  getSeasonLevel,
  isCosmeticOwned,
  OWNER_FLAGS,
  SEASON_INFO,
  SEASON_PASS_TIERS,
  UPCOMING_SUPPORTER_PACKS,
} from '../../shared/cosmetics';
import {
  getLeagueForLevel,
  LEAGUES,
  type AccountProvidersResponse,
  type AccountSummary,
  type LeaderboardMetric,
  type LeaderboardResponse,
  type LeaderboardScope,
  type LeagueId,
  type PlazaSnapshot,
} from '../../shared/hubTypes';
import { AVATARS } from '../../shared/board';
import type { AvatarId, GameMode, MapId } from '../../shared/types';
import {
  BOARD_THEMES,
  DICE,
  EFFECTS,
  FRAMES,
  getDisplayTitle,
  getLevelFromXp,
  getNextUnlock,
  type PlayerProfile,
} from '../progression';
import { pxIcon, pxPortrait, type PixelIconName } from './pixelArt';

export type ProfileTab = 'missions' | 'account' | 'leaderboard' | 'achievements';
export type PlazaTab = 'plaza' | 'private';

export function renderProfileTabBarHtml(active: ProfileTab): string {
  const tabs: Array<[ProfileTab, string]> = [
    ['missions', 'Misiones'],
    ['account', 'Cuenta'],
    ['leaderboard', 'Tabla'],
    ['achievements', 'Álbum y Logros'],
  ];
  return `
    <div class="v314-seg-row v314-profile-tabs" role="tablist" aria-label="Secciones del perfil">
      ${tabs.map(([id, label]) => `
        <button type="button" role="tab" aria-selected="${active === id}" class="btn btn-compact ${active === id ? 'btn-primary' : 'btn-parchment'}" data-profile-tab="${id}">${label}</button>
      `).join('')}
    </div>
  `;
}

export function renderProfileMissionsHtml(profile: PlayerProfile): string {
  const lvl = getLevelFromXp(profile.xp);
  const displayTitle = getDisplayTitle(profile);
  const playStreak = profile.dailyPlayStreak?.count ?? 0;
  const nextUnlock = getNextUnlock(profile);
  const weekKey = getWeekKey();
  const weeklyEvent = getWeeklySeasonEvent(weekKey);
  const dailyList = getDailyMissions(getDailySeedString());
  const weeklyList = getWeeklyMissions(weekKey);
  const streakLabel = playStreak > 0 ? `Racha ${playStreak} día${playStreak === 1 ? '' : 's'}` : 'Empieza tu racha hoy';

  const missionRow = (m: { id: string; title: string; target: number; rewardXp: number; rewardSeeds?: number }, isWeekly: boolean) => {
    const prog = isWeekly ? (profile.weeklyMissions?.progress[m.id] ?? 0) : (profile.dailyMissions.progress[m.id] ?? 0);
    const claimed = isWeekly ? (profile.weeklyMissions?.claimed ?? []).includes(m.id) : profile.dailyMissions.claimed.includes(m.id);
    const done = prog >= m.target;
    const seeds = m.rewardSeeds ?? 8;
    const pct = Math.min(100, Math.round((prog / m.target) * 100));
    return `<div class="v313-mission-row">
      <div class="v313-mission-info">
        <div class="v313-mission-top">
          <span><em class="v313-mission-tag ${isWeekly ? 'is-weekly' : ''}">${isWeekly ? 'Semanal' : 'Diaria'}</em>${esc(m.title)}</span>
          <span class="tabular">${Math.min(prog, m.target)}/${m.target}</span>
        </div>
        <div class="v313-prog-track"><div class="v313-prog-fill" style="width:${pct}%;"></div></div>
      </div>
      ${done && !claimed
        ? `<button type="button" class="btn btn-gold btn-compact" ${isWeekly ? `data-home-claim-weekly="${m.id}"` : `data-home-claim-daily="${m.id}"`} data-claim-xp="${m.rewardXp}" data-claim-seeds="${seeds}">+${seeds} sem.</button>`
        : claimed
          ? `<span class="claimed-note">${pxIcon('check', 14)}</span>`
          : `<small class="tabular v313-prog-xp">+${m.rewardXp} XP</small>`}
    </div>`;
  };

  return `
    <div class="v314-modal-stack">
      <div class="v313-prog-card" aria-label="Progresión del jugador">
        <div class="v313-prog-head">
          <span class="v313-prog-title">Niv. ${lvl.level} · ${esc(displayTitle)}</span>
          <span class="v313-prog-xp tabular">${lvl.currentXp}/${lvl.nextLevelXp} XP · ${pxIcon('seed', 13)} ${profile.seeds}</span>
        </div>
        <div class="v313-prog-track"><div class="v313-prog-fill" style="width:${Math.round(lvl.progress * 100)}%;"></div></div>
        <p class="v313-prog-sub">${esc(nextUnlock.summary)}</p>
      </div>
      <div class="v313-event-banner" role="note" aria-label="Evento de la semana">
        <span class="v313-event-ico">${pxIcon(weeklyEvent.icon as PixelIconName, 20)}</span>
        <div class="v313-event-copy">
          <strong>Evento de la semana · ${esc(weeklyEvent.title)}</strong>
          <small>${esc(weeklyEvent.ruleShort)}</small>
        </div>
      </div>
      <div class="v313-missions-card" aria-label="Misiones y racha">
        <div class="v313-missions-head">
          <span class="v313-prog-title">Misiones diarias y semanales</span>
          <span class="v313-streak-pill">${pxIcon('sun', 13)} ${esc(streakLabel)}</span>
        </div>
        <div class="v313-missions-list">
          ${dailyList.map((m) => missionRow(m, false)).join('')}
          ${weeklyList.map((m) => missionRow(m, true)).join('')}
        </div>
      </div>
    </div>
  `;
}

function esc(str: string): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function modeLabel(modeId: string): string {
  return MODE_DESCRIPTIONS.find((m) => m.id === modeId)?.name ?? modeId;
}

function mapLabel(mapId: string): string {
  return mapId === 'mexico' ? 'Barrio del Comal' : 'Valle del Agave';
}

export function renderAccountModalHtml(opts: {
  profile: PlayerProfile;
  account: AccountSummary | null;
  providers: AccountProvidersResponse | null;
  newRecoveryCode?: string | null;
  confirmDelete?: boolean;
  busy?: boolean;
  avatar: AvatarId;
  error?: string | null;
}): string {
  const { profile, account, providers, newRecoveryCode, confirmDelete, busy, avatar, error } = opts;
  const lvl = getLevelFromXp(profile.xp);
  const league = getLeagueForLevel(lvl.level);
  const googleEnabled = Boolean(providers?.googleOAuthEnabled);

  return `
    <div class="v314-modal-stack">
      ${error ? `<div class="v314-alert v314-alert-err" role="alert">${pxIcon('warning', 16)} <span>${esc(error)}</span></div>` : ''}

      <div class="v314-card v314-account-hero">
        <div class="cos-preview-frame" data-frame-preview="${FRAMES[profile.frame]?.id ?? 'classic'}">
          ${pxPortrait(avatar, 48)}
        </div>
        <div class="v314-account-meta">
          <strong>${account ? esc(account.publicName || 'Cuenta Bravío') : 'Jugando como Invitado'}</strong>
          <small>Niv. ${lvl.level} · ${esc(league.badge)} ${esc(league.name)} · ${profile.seeds} sem.</small>
          ${account ? `<small class="v314-code-line">Código de amigo: <code class="tabular">${esc(account.friendCode)}</code></small>` : '<small>Tu progreso ya se guarda en este dispositivo.</small>'}
        </div>
      </div>

      ${newRecoveryCode ? `
        <div class="v314-card v314-recovery-box" role="status">
          <strong>Guarda tu código de recuperación</strong>
          <small>Úsalo en otro teléfono o navegador para recuperar tu progreso. No se vuelve a mostrar.</small>
          <div class="v314-code-display">
            <code class="tabular" id="v314-recovery-code-text">${esc(newRecoveryCode)}</code>
            <button type="button" class="btn btn-gold btn-compact" id="btn-copy-recovery-code">${pxIcon('copy', 15)} Copiar</button>
          </div>
        </div>
      ` : ''}

      ${account ? `
        <div class="v314-card">
          <div class="v314-card-title">Privacidad y tabla de posiciones</div>
          <p class="v314-oneline">Solo se muestra tu nombre público si activas aparecer. Nunca exponemos tu correo.</p>
          <label class="field-label" for="input-account-public-name">Nombre público</label>
          <input id="input-account-public-name" class="parchment-input" type="text" maxlength="24" value="${esc(account.publicName)}" placeholder="Ej. Cassiel, Mateo..." />
          <label class="setting-toggle v314-toggle">
            <input type="checkbox" id="chk-account-optin" ${account.optInLeaderboard ? 'checked' : ''} />
            <span>Aparecer en el leaderboard global y semanal</span>
          </label>
          <div class="v314-btn-row">
            <button type="button" class="btn btn-primary" id="btn-save-account-settings" ${busy ? 'disabled' : ''}>Guardar cambios</button>
            <button type="button" class="btn btn-parchment" id="btn-sync-account-now" ${busy ? 'disabled' : ''}>${pxIcon('check', 16)} Sincronizar ahora</button>
          </div>
        </div>

        <div class="v314-card">
          <div class="v314-card-title">Sesión y datos</div>
          <div class="v314-btn-row">
            <button type="button" class="btn btn-parchment" id="btn-copy-friend-code-acc">${pxIcon('copy', 16)} Copiar código de amigo</button>
            <button type="button" class="btn btn-parchment" id="btn-logout-account" ${busy ? 'disabled' : ''}>Salir de la cuenta</button>
          </div>
          ${!confirmDelete
            ? `<button type="button" class="btn v314-btn-danger-ghost" id="btn-delete-account-step1">Borrar cuenta y datos en la nube</button>`
            : `<div class="v314-alert v314-alert-err">
                <span>¿Seguro? Se borrarán tu cuenta y tu posición en la tabla. Esta acción no se deshace.</span>
                <div class="v314-btn-row">
                  <button type="button" class="btn v314-btn-danger" id="btn-delete-account-confirm" ${busy ? 'disabled' : ''}>Sí, borrar todo</button>
                  <button type="button" class="btn btn-parchment" id="btn-delete-account-cancel">Cancelar</button>
                </div>
              </div>`}
        </div>
      ` : `
        <div class="v314-card">
          <div class="v314-card-title">Crear Cuenta Bravío (1 toque)</div>
          <p class="v314-oneline">Guarda tu progreso en la nube con un código de recuperación, sin correo ni contraseña.</p>
          <label class="field-label" for="input-reg-public-name">Nombre público (opcional)</label>
          <input id="input-reg-public-name" class="parchment-input" type="text" maxlength="24" value="${esc(profile.publicName || profile.playerName || '')}" placeholder="Ej. Cassiel, Elena..." />
          <label class="setting-toggle v314-toggle">
            <input type="checkbox" id="chk-reg-optin" checked />
            <span>Aparecer en el leaderboard con mi nombre público</span>
          </label>
          <button type="button" class="btn btn-primary btn-hero" id="btn-register-account" ${busy ? 'disabled' : ''}>
            ${pxIcon('shield', 20)} <span>${busy ? 'Creando cuenta...' : 'Crear cuenta y sincronizar'}</span>
          </button>
        </div>

        <div class="v314-card">
          <div class="v314-card-title">Ya tengo un código de recuperación</div>
          <p class="v314-oneline">Fusiona tu progreso local y el de la nube sin perder nunca el mayor.</p>
          <div class="v314-inline-form">
            <input id="input-login-recovery-code" class="parchment-input tabular" type="text" maxlength="18" placeholder="MB-XXXX-XXXX-XXXX" autocomplete="off" />
            <button type="button" class="btn btn-gold" id="btn-login-account" ${busy ? 'disabled' : ''}>Entrar</button>
          </div>
        </div>

        <div class="v314-card v314-card-muted">
          <div class="v314-card-title">Inicio con Google</div>
          <p class="v314-oneline">${googleEnabled
            ? 'Google OAuth está activo en este dominio.'
            : esc(providers?.googleOAuthReason || 'Google OAuth aún no está configurado en el servidor; usa Cuenta Bravío con código o invitado.')}</p>
        </div>
      `}
    </div>
  `;
}

export function renderLeaderboardModalHtml(opts: {
  data: LeaderboardResponse | null;
  scope: LeaderboardScope;
  metric: LeaderboardMetric;
  league: LeagueId | 'all';
  account: AccountSummary | null;
  profile: PlayerProfile;
  loading?: boolean;
  error?: string | null;
}): string {
  const { data, scope, metric, league, account, profile, loading, error } = opts;
  const myLevel = getLevelFromXp(profile.xp).level;
  const myLeague = getLeagueForLevel(myLevel);
  const metricUnit = metric === 'wins' ? 'vict.' : metric === 'album' ? 'cartas' : 'XP';

  const leagueBadge = (id: LeagueId) => LEAGUES.find((l) => l.id === id) ?? LEAGUES[0];

  return `
    <div class="v314-modal-stack">
      <p class="v314-oneline">Solo aparecen quienes eligen participar. Compites en tu liga por nivel.</p>

      <div class="v314-seg-row" role="tablist" aria-label="Periodo de la tabla">
        <button type="button" class="btn btn-compact ${scope === 'global' ? 'btn-primary' : 'btn-parchment'}" data-lb-scope="global">Global</button>
        <button type="button" class="btn btn-compact ${scope === 'weekly' ? 'btn-primary' : 'btn-parchment'}" data-lb-scope="weekly">Semanal</button>
      </div>

      <div class="v314-seg-row" role="group" aria-label="Métrica">
        <button type="button" class="btn btn-compact ${metric === 'xp' ? 'btn-gold' : 'btn-parchment'}" data-lb-metric="xp">XP</button>
        <button type="button" class="btn btn-compact ${metric === 'wins' ? 'btn-gold' : 'btn-parchment'}" data-lb-metric="wins">Victorias</button>
        <button type="button" class="btn btn-compact ${metric === 'album' ? 'btn-gold' : 'btn-parchment'}" data-lb-metric="album">Álbum</button>
      </div>

      <div class="v314-seg-row" role="group" aria-label="Liga">
        <button type="button" class="btn btn-compact ${league === myLeague.id ? 'btn-primary' : 'btn-parchment'}" data-lb-league="${myLeague.id}">${myLeague.badge} Mi liga</button>
        <button type="button" class="btn btn-compact ${league === 'all' ? 'btn-primary' : 'btn-parchment'}" data-lb-league="all">Todas</button>
      </div>

      ${data?.pendingWeeklyReward ? `
        <div class="v314-card v314-reward-banner">
          <div>
            <strong>${pxIcon('gift', 16)} Premio semanal listo</strong>
            <small>${esc(data.pendingWeeklyReward.label)}</small>
          </div>
          <button type="button" class="btn btn-gold btn-compact" id="btn-claim-weekly-lb">Reclamar</button>
        </div>
      ` : ''}

      <div class="v314-card v314-my-rank-card">
        ${account && data?.me ? `
          <div class="v314-lb-row is-me">
            <span class="v314-rank-pill tabular">${data.me.rank > 0 ? `#${data.me.rank}` : '—'}</span>
            <span class="v314-lb-avatar">${pxPortrait(data.me.avatar, 32)}</span>
            <span class="v314-lb-copy">
              <strong>Tú · ${esc(data.me.publicName)}</strong>
              <small>${esc(leagueBadge(data.me.league).badge)} ${esc(leagueBadge(data.me.league).name)} · Niv. ${data.me.level}</small>
            </span>
            <strong class="tabular v314-lb-val">${data.me.value} ${metricUnit}</strong>
          </div>
          ${!account.optInLeaderboard ? `
            <button type="button" class="btn btn-gold btn-compact" id="btn-lb-enable-optin">Mostrarme en la tabla</button>
          ` : ''}
        ` : `
          <div class="v314-lb-guest">
            <span>Entra con una Cuenta Bravío para guardar tu posición y competir en tu liga.</span>
            <button type="button" class="btn btn-primary btn-compact" id="btn-lb-open-account">Crear o entrar</button>
          </div>
        `}
      </div>

      ${loading ? `<div class="v314-card"><small>Cargando tabla...</small></div>` : ''}
      ${error ? `<div class="v314-alert v314-alert-err">${esc(error)}</div>` : ''}

      ${!loading && data ? `
        <div class="v314-card">
          <div class="v314-card-head">
            <strong>${scope === 'weekly' ? `Top Semanal (${esc(data.weekKey)})` : 'Top Global'}</strong>
            <small class="tabular">${data.totalPlayers} participante${data.totalPlayers === 1 ? '' : 's'}</small>
          </div>
          ${data.top.length === 0
            ? `<p class="v314-oneline">Aún no hay jugadores inscritos en esta vista. ¡Sé el primero en aparecer!</p>`
            : `<div class="v314-lb-list">
                ${data.top.map((row) => {
                  const lg = leagueBadge(row.league);
                  return `<div class="v314-lb-row ${row.isMe ? 'is-me' : ''}">
                    <span class="v314-rank-pill tabular">${row.rank <= 3 ? ['🥇', '🥈', '🥉'][row.rank - 1] : `#${row.rank}`}</span>
                    <span class="v314-lb-avatar">${pxPortrait(row.avatar, 30)}</span>
                    <span class="v314-lb-copy">
                      <strong>${esc(row.publicName)}</strong>
                      <small>${esc(lg.badge)} ${esc(lg.name)} · Niv. ${row.level}</small>
                    </span>
                    <strong class="tabular v314-lb-val">${row.value} ${metricUnit}</strong>
                  </div>`;
                }).join('')}
              </div>`}
        </div>
      ` : ''}
    </div>
  `;
}

export function renderPlazaContentHtml(opts: {
  plaza: PlazaSnapshot | null;
  profile: PlayerProfile;
  account: AccountSummary | null;
  busy?: boolean;
  loading?: boolean;
  inline?: boolean;
  tab?: PlazaTab;
  joinCode?: string;
  map?: MapId;
  avatar?: AvatarId;
  onlineError?: string | null;
}): string {
  const { plaza, profile, account, busy, loading } = opts;
  const tab: PlazaTab = opts.tab ?? 'plaza';
  const joinCode = opts.joinCode ?? '';
  const selectedMap: MapId = opts.map ?? 'valle';
  const onlineError = opts.onlineError ?? null;
  const activeAvatarDef = AVATARS.find((a) => a.id === (opts.avatar ?? profile.preferredAvatar)) ?? AVATARS[0];
  const blocked = new Set(profile.blockedUsers ?? []);
  const chatMuted = Boolean(profile.chatMuted);
  const rooms = plaza?.publicRooms ?? [];
  const onlinePlayers = plaza?.onlinePlayers ?? [];
  const chat = (plaza?.chat ?? []).filter((m) => !blocked.has(m.senderId) && !blocked.has(m.senderName));
  const weeklyEvent = getWeeklySeasonEvent(getWeekKey());
  const unlockedEmotes = EMOTES.filter((e) =>
    isCosmeticOwned(`emote:${e.id}`, profile.ownedCosmetics ?? [], e.shopSeeds, profile.seeds),
  );

  return `
    <div class="v314-plaza-wrap">
      <div class="v314-online-setup" aria-label="Mapa y personaje para salas nuevas">
        <div class="inline-map-row" role="group" aria-label="Mapa de la sala">
          <button type="button" class="inline-map-chip ${selectedMap === 'valle' ? 'active' : ''}" data-plaza-map="valle" aria-pressed="${selectedMap === 'valle'}">
            ${pxIcon('barn', 16)} <span>Valle del Agave</span>
          </button>
          <button type="button" class="inline-map-chip inline-map-mexico ${selectedMap === 'mexico' ? 'active' : ''}" data-plaza-map="mexico" aria-pressed="${selectedMap === 'mexico'}">
            ${pxIcon('coin', 16)} <span>Barrio del Comal</span>
          </button>
        </div>
        <div class="v314-online-char" title="Tu personaje en la sala">
          ${pxPortrait(activeAvatarDef.id, 28)}
          <span>${esc(activeAvatarDef.name)}</span>
        </div>
      </div>

      ${onlineError ? `<div class="co-error-banner" role="alert">${pxIcon('warning', 18)} <span>${esc(onlineError)}</span></div>` : ''}

      <div class="v314-seg-row" role="tablist" aria-label="Plaza y Sala Privada">
        <button type="button" role="tab" aria-selected="${tab === 'plaza'}" class="btn btn-compact ${tab === 'plaza' ? 'btn-primary' : 'btn-parchment'}" data-plaza-tab="plaza">Plaza</button>
        <button type="button" role="tab" aria-selected="${tab === 'private'}" class="btn btn-compact ${tab === 'private' ? 'btn-primary' : 'btn-parchment'}" data-plaza-tab="private">Sala Privada</button>
      </div>

      ${tab === 'private' ? `
        <div class="v314-card">
          <div class="v314-card-title">Crear o unirse con código</div>
          <p class="v314-oneline">Juega con amigos en una mesa privada o únete con un código de 5 o 6 letras.</p>
          <div class="v314-btn-row">
            <button type="button" class="btn btn-primary btn-hero" id="btn-plaza-create-private" ${busy ? 'disabled' : ''}>
              ${pxIcon('plus', 20)} <span>${busy ? 'Preparando sala...' : 'Crear Sala Privada'}</span>
            </button>
          </div>
          <div class="wood-divider"><span>O únete con código</span></div>
          <div class="join-code-row">
            <input
              id="input-join-code"
              class="parchment-input code-input tabular"
              type="text"
              maxlength="6"
              placeholder="ABCDE"
              value="${esc(joinCode)}"
              autocomplete="off"
              aria-label="Código de sala"
            />
            <button type="button" class="btn btn-gold" id="btn-plaza-join-private" ${busy ? 'disabled' : ''}>
              ${pxIcon('door', 18)} <span>Entrar</span>
            </button>
          </div>
          <button type="button" class="btn btn-parchment" id="btn-plaza-spectate-private" ${busy ? 'disabled' : ''}>
            ${pxIcon('eye', 18)} <span>Observar sala con código</span>
          </button>
        </div>
      ` : `
      <div class="v314-btn-row">
        <button type="button" class="btn btn-primary btn-hero" id="btn-plaza-create-public" ${busy ? 'disabled' : ''}>
          ${pxIcon('plus', 20)} <span>${busy ? 'Preparando...' : 'Crear partida'}</span>
        </button>
      </div>
      <div class="v314-btn-row">
        <button type="button" class="btn btn-gold" id="btn-plaza-quick-match" ${busy ? 'disabled' : ''}>
          ${pxIcon('sparkle', 18)} <span>${busy ? 'Buscando sala...' : 'Partida rápida'}</span>
        </button>
        <button type="button" class="btn btn-parchment" id="btn-plaza-refresh" ${loading ? 'disabled' : ''}>
          Actualizar
        </button>
      </div>

      <div class="v314-card">
        <div class="v314-card-head">
          <strong>Código de amigo</strong>
          ${account ? `<button type="button" class="btn btn-parchment btn-compact" id="btn-copy-my-friend-code">${pxIcon('copy', 14)} ${esc(account.friendCode)}</button>` : '<small>Sin cuenta</small>'}
        </div>
        <div class="v314-inline-form">
          <input id="input-friend-code" class="parchment-input tabular" type="text" maxlength="10" placeholder="MB-XXXX" autocomplete="off" />
          <button type="button" class="btn btn-gold btn-compact" id="btn-join-friend-code">Buscar</button>
        </div>
      </div>

      <div class="v314-card">
        <div class="v314-card-head">
          <strong>Salas públicas abiertas</strong>
          <small class="tabular">${rooms.length} activa${rooms.length === 1 ? '' : 's'}</small>
        </div>
        ${rooms.length === 0
          ? `<div class="v314-empty-plaza">
              <p class="v314-oneline">La plaza está tranquila ahora. Mientras llegan vecinos:</p>
              <div class="v314-ai-tables">
                <div class="v314-ai-row">
                  <span>${pxIcon(weeklyEvent.icon as PixelIconName, 18)} <strong>Evento: ${esc(weeklyEvent.title)}</strong></span>
                  <small>${esc(weeklyEvent.ruleShort)}</small>
                </div>
                <div class="v314-ai-row">
                  <span>${pxIcon('bot', 18)} <strong>Mesa Relámpago (IA · Rival automático)</strong></span>
                  <button type="button" class="btn btn-primary btn-compact" data-plaza-ai-mode="duel">Jugar vs IA</button>
                </div>
                <div class="v314-ai-row">
                  <span>${pxIcon('bot', 18)} <strong>Mesa Clásica (IA · Rival automático)</strong></span>
                  <button type="button" class="btn btn-parchment btn-compact" data-plaza-ai-mode="classic">Jugar vs IA</button>
                </div>
              </div>
            </div>`
          : `<div class="v314-room-list">
              ${rooms.map((r) => {
                const freeSlots = Math.max(0, r.maxPlayers - r.playersCount);
                return `
                <div class="v314-room-row">
                  <span class="v314-lb-avatar">${pxPortrait(r.hostAvatar, 30)}</span>
                  <div class="v314-room-copy">
                    <strong>${esc(r.hostName)} · ${esc(modeLabel(r.mode))}</strong>
                    <small class="tabular">${esc(mapLabel(r.map))} · ${r.playersCount}/${r.maxPlayers}${r.phase === 'lobby' ? ` · ${freeSlots} libre${freeSlots === 1 ? '' : 's'}` : ' · En juego'}</small>
                  </div>
                  <div class="v314-room-actions">
                    ${r.phase === 'lobby' && freeSlots > 0
                      ? `<button type="button" class="btn btn-primary btn-compact" data-plaza-join="${esc(r.code)}">Unirse</button>`
                      : ''}
                    <button type="button" class="btn btn-parchment btn-compact" data-plaza-spectate="${esc(r.code)}" title="Observar sin estorbar">${pxIcon('eye', 14)}</button>
                  </div>
                </div>
              `;
              }).join('')}
            </div>`}
      </div>

      <div class="v314-card">
        <div class="v314-card-head">
          <strong>Jugadores en la plaza</strong>
          <small class="tabular">${onlinePlayers.length} conectado${onlinePlayers.length === 1 ? '' : 's'}</small>
        </div>
        ${onlinePlayers.length === 0
          ? `<small>Solo tú por ahora — comparte tu código o abre una sala pública.</small>`
          : `<div class="v314-presence-strip">
              ${onlinePlayers.slice(0, 12).map((p) => `
                <span class="v314-presence-chip">
                  ${pxPortrait(p.avatar, 20)} <span>${esc(p.name)}</span>
                </span>
              `).join('')}
            </div>`}
      </div>

      <div class="v314-card">
        <div class="v314-card-head">
          <strong>Chat de la plaza y emotes</strong>
          <button type="button" class="btn btn-parchment btn-compact" id="btn-plaza-mute-chat">
            ${chatMuted ? 'Activar chat' : 'Silenciar'}
          </button>
        </div>
        <div class="v314-emote-bar" role="group" aria-label="Emotes rápidos">
          ${unlockedEmotes.map((em) => `
            <button type="button" class="v314-emote-btn" data-plaza-emote="${em.id}" data-plaza-emote-text="${esc(em.emoji + ' ' + em.label)}" title="${esc(em.label)}">${em.emoji}</button>
          `).join('')}
        </div>
        ${chatMuted
          ? `<small>Chat silenciado. Actívalo cuando quieras leer mensajes.</small>`
          : `
            <div class="v314-chat-list" role="log" aria-live="polite">
              ${chat.length === 0
                ? `<small>Saluda a la plaza con un emote o un mensaje corto.</small>`
                : chat.slice(-12).map((m) => `
                  <div class="v314-chat-row">
                    <span><strong>${esc(m.senderName)}:</strong> ${esc(m.text)}</span>
                    <button type="button" class="v314-block-btn" data-plaza-block="${esc(m.senderId)}" title="Silenciar a ${esc(m.senderName)}" aria-label="Bloquear a ${esc(m.senderName)}">✕</button>
                  </div>
                `).join('')}
            </div>
            <form id="form-plaza-chat" class="v314-inline-form">
              <input id="input-plaza-chat" class="parchment-input" type="text" maxlength="80" placeholder="Mensaje corto (con filtro)..." autocomplete="off" />
              <button type="submit" class="btn btn-gold btn-compact">Enviar</button>
            </form>
          `}
        ${blocked.size > 0 ? `<button type="button" class="btn btn-parchment btn-compact" id="btn-plaza-unblock-all">Desbloquear (${blocked.size})</button>` : ''}
      </div>
      `}
    </div>
  `;
}

export type ShopTab = 'pass' | 'shop' | 'packs';
export type ShopCategory = 'flags' | 'skins' | 'emotes' | 'dice' | 'themes' | 'effects' | 'frames';

export function renderShopAndPassModalHtml(opts: {
  profile: PlayerProfile;
  tab: ShopTab;
  category: ShopCategory;
}): string {
  const { profile, tab, category } = opts;
  const owned = profile.ownedCosmetics ?? [];
  const seasonXp = profile.seasonXp ?? 0;
  const seasonProg = getSeasonLevel(seasonXp);
  const claimedSet = new Set(profile.seasonPassClaimed ?? []);

  const renderCatalogItems = () => {
    if (category === 'flags') {
      return OWNER_FLAGS.map((item) => {
        const key = `flag:${item.id}`;
        const has = item.shopSeeds === 0 || owned.includes(key);
        const eq = (profile.equippedFlag ?? 'classic') === item.id;
        return `<div class="v314-shop-item ${eq ? 'is-equipped' : ''}">
          <span class="v314-swatch" style="background:linear-gradient(135deg,${item.accent},${item.secondary});"></span>
          <div class="v314-shop-copy">
            <strong>${esc(item.name)}</strong>
            <small>${esc(item.howToEarn)}</small>
          </div>
          ${eq
            ? `<span class="v314-badge-ok">✓ Equipada</span>`
            : has
              ? `<button type="button" class="btn btn-primary btn-compact" data-equip-flag="${item.id}">Usar</button>`
              : `<button type="button" class="btn btn-gold btn-compact" data-buy-cosmetic="${key}" data-buy-price="${item.shopSeeds}" data-buy-kind="flag" data-buy-raw="${item.id}">${item.shopSeeds} sem.</button>`}
        </div>`;
      }).join('');
    }
    if (category === 'skins') {
      return CHARACTER_SKINS.map((item) => {
        const key = `skin:${item.id}`;
        const has = item.passTier ? owned.includes(key) : item.shopSeeds === 0 || owned.includes(key);
        const eq = (profile.equippedSkin ?? 'classic') === item.id;
        return `<div class="v314-shop-item ${eq ? 'is-equipped' : ''}">
          <span class="v314-swatch v314-swatch-emoji" style="background:${item.accent};">${item.badge}</span>
          <div class="v314-shop-copy">
            <strong>${esc(item.name)}</strong>
            <small>${esc(item.howToEarn)}</small>
          </div>
          ${eq
            ? `<span class="v314-badge-ok">✓ Equipada</span>`
            : has
              ? `<button type="button" class="btn btn-primary btn-compact" data-equip-skin="${item.id}">Usar</button>`
              : item.shopSeeds > 0
                ? `<button type="button" class="btn btn-gold btn-compact" data-buy-cosmetic="${key}" data-buy-price="${item.shopSeeds}" data-buy-kind="skin" data-buy-raw="${item.id}">${item.shopSeeds} sem.</button>`
                : `<span class="v314-badge-lock">Pase Niv. ${item.passTier}</span>`}
        </div>`;
      }).join('');
    }
    if (category === 'emotes') {
      return EMOTES.map((item) => {
        const key = `emote:${item.id}`;
        const has = item.shopSeeds === 0 && !item.passTier ? true : owned.includes(key);
        return `<div class="v314-shop-item">
          <span class="v314-swatch v314-swatch-emoji">${item.emoji}</span>
          <div class="v314-shop-copy">
            <strong>${esc(item.label)}</strong>
            <small>${esc(item.howToEarn)}</small>
          </div>
          ${has
            ? `<span class="v314-badge-ok">✓ Desbloqueado</span>`
            : item.shopSeeds > 0
              ? `<button type="button" class="btn btn-gold btn-compact" data-buy-cosmetic="${key}" data-buy-price="${item.shopSeeds}" data-buy-kind="emote" data-buy-raw="${item.id}">${item.shopSeeds} sem.</button>`
              : `<span class="v314-badge-lock">Pase Niv. ${item.passTier}</span>`}
        </div>`;
      }).join('');
    }
    if (category === 'dice') {
      return DICE.map((d, i) => {
        const has = profile.seeds >= d.seeds || owned.includes(`dice:${i}`);
        const eq = profile.dice === i;
        return `<div class="v314-shop-item ${eq ? 'is-equipped' : ''}">
          <span class="die-swatch" style="background:${d.color};"><i></i><i></i><i></i></span>
          <div class="v314-shop-copy">
            <strong>Dado ${esc(d.name)}</strong>
            <small>${d.seeds === 0 ? 'Gratis desde el inicio.' : `Alcanza o compra con ${d.seeds} semillas.`}</small>
          </div>
          ${eq
            ? `<span class="v314-badge-ok">✓ Equipado</span>`
            : has
              ? `<button type="button" class="btn btn-primary btn-compact" data-dice="${i}">Usar</button>`
              : `<span class="v314-badge-lock">${d.seeds} sem.</span>`}
        </div>`;
      }).join('');
    }
    if (category === 'themes') {
      return BOARD_THEMES.map((t, i) => {
        const has = profile.seeds >= t.seeds;
        const eq = profile.boardTheme === i;
        return `<div class="v314-shop-item ${eq ? 'is-equipped' : ''}">
          <span class="v314-swatch" style="background:linear-gradient(135deg,${t.bg},${t.sun},${t.swatch});"></span>
          <div class="v314-shop-copy">
            <strong>${esc(t.name)}</strong>
            <small>${esc(t.desc)} ${t.seeds === 0 ? 'Gratis.' : `(${t.seeds} sem.)`}</small>
          </div>
          ${eq
            ? `<span class="v314-badge-ok">✓ Activo</span>`
            : has
              ? `<button type="button" class="btn btn-primary btn-compact" data-theme="${i}">Usar</button>`
              : `<span class="v314-badge-lock">${t.seeds} sem.</span>`}
        </div>`;
      }).join('');
    }
    if (category === 'effects') {
      return EFFECTS.map((ef, i) => {
        const has = profile.seeds >= ef.seeds;
        const eq = (profile.equippedEffect ?? 0) === i;
        return `<div class="v314-shop-item ${eq ? 'is-equipped' : ''}">
          <span class="v314-swatch" style="background:linear-gradient(90deg,${ef.colors.slice(0, 4).join(',')});"></span>
          <div class="v314-shop-copy">
            <strong>${esc(ef.name)}</strong>
            <small>${ef.seeds === 0 ? 'Gratis desde el inicio.' : `Alcanza ${ef.seeds} semillas.`}</small>
          </div>
          ${eq
            ? `<span class="v314-badge-ok">✓ Equipado</span>`
            : has
              ? `<button type="button" class="btn btn-primary btn-compact" data-effect="${i}">Usar</button>`
              : `<span class="v314-badge-lock">${ef.seeds} sem.</span>`}
        </div>`;
      }).join('');
    }
    return FRAMES.map((f, i) => {
      const has = profile.seeds >= f.seeds || owned.includes(`frame:${f.id}`);
      const eq = profile.frame === i;
      return `<div class="v314-shop-item ${eq ? 'is-equipped' : ''}">
        <span class="v314-swatch" style="border:3px solid ${f.accent}; background:#fff8ea;"></span>
        <div class="v314-shop-copy">
          <strong>${esc(f.name)}</strong>
          <small>${f.seeds === 0 ? 'Gratis desde el inicio.' : f.id === 'sol_dorado' ? 'Pase Gratis Niv. 9 o 120 semillas.' : `Alcanza ${f.seeds} semillas.`}</small>
        </div>
        ${eq
          ? `<span class="v314-badge-ok">✓ Equipado</span>`
          : has
            ? `<button type="button" class="btn btn-primary btn-compact" data-frame="${i}">Usar</button>`
            : `<span class="v314-badge-lock">${f.seeds} sem.</span>`}
      </div>`;
    }).join('');
  };

  return `
    <div class="v314-modal-stack">
      <div class="v314-shop-header">
        <span>${pxIcon('seed', 18)} <strong class="tabular">${profile.seeds} semillas</strong></span>
        <small>Solo cosméticos · Cero ventajas</small>
      </div>

      <div class="v314-seg-row" role="tablist">
        <button type="button" class="btn btn-compact ${tab === 'pass' ? 'btn-primary' : 'btn-parchment'}" data-shop-tab="pass">Pase Gratis</button>
        <button type="button" class="btn btn-compact ${tab === 'shop' ? 'btn-primary' : 'btn-parchment'}" data-shop-tab="shop">Tienda</button>
        <button type="button" class="btn btn-compact ${tab === 'packs' ? 'btn-primary' : 'btn-parchment'}" data-shop-tab="packs">Próximamente</button>
      </div>

      ${tab === 'pass' ? `
        <div class="v314-card">
          <div class="v314-card-head">
            <strong>${esc(SEASON_INFO.title)}</strong>
            <span class="tabular v314-rank-pill">Niv. ${seasonProg.level}/${seasonProg.maxLevel}</span>
          </div>
          <p class="v314-oneline">${esc(SEASON_INFO.subtitle)}</p>
          <div class="v313-prog-track"><div class="v313-prog-fill" style="width:${seasonProg.progressPct}%;"></div></div>
          <small class="tabular">${seasonXp} XP de temporada · ${seasonProg.currentXp}/${seasonProg.nextXp} al siguiente nivel</small>
        </div>
        <div class="v314-pass-list">
          ${SEASON_PASS_TIERS.map((tier) => {
            const unlocked = seasonXp >= tier.xpRequired;
            const claimed = claimedSet.has(tier.level);
            return `<div class="v314-pass-row ${claimed ? 'is-claimed' : unlocked ? 'is-ready' : ''}">
              <span class="v314-rank-pill tabular">${tier.level}</span>
              <div class="v314-pass-copy">
                <strong>Gratis: ${esc(tier.freeLabel)}</strong>
                <small class="tabular">${tier.xpRequired} XP · Premium: ${esc(tier.premiumPreview)}</small>
              </div>
              ${claimed
                ? `<span class="v314-badge-ok">✓</span>`
                : unlocked
                  ? `<button type="button" class="btn btn-gold btn-compact" data-claim-pass-tier="${tier.level}">Reclamar</button>`
                  : `<span class="v314-badge-lock tabular">${tier.xpRequired}</span>`}
            </div>`;
          }).join('')}
        </div>
      ` : ''}

      ${tab === 'shop' ? `
        <div class="v314-cat-strip" role="group" aria-label="Categorías cosméticas">
          ${([
            ['flags', 'Banderas'],
            ['skins', 'Skins'],
            ['emotes', 'Emotes'],
            ['dice', 'Dados'],
            ['themes', 'Tableros'],
            ['effects', 'Efectos'],
            ['frames', 'Marcos'],
          ] as Array<[ShopCategory, string]>).map(([id, label]) => `
            <button type="button" class="btn btn-compact ${category === id ? 'btn-gold' : 'btn-parchment'}" data-shop-cat="${id}">${label}</button>
          `).join('')}
        </div>
        <div class="v314-shop-list">
          ${renderCatalogItems()}
        </div>
      ` : ''}

      ${tab === 'packs' ? `
        <div class="v314-card">
          <div class="v314-card-title">Monetización honesta (no activada)</div>
          <p class="v314-oneline">Hoy no hay cobros reales. Nunca habrá pay-to-win, anuncios intrusivos ni cajas de azar pagadas.</p>
        </div>
        <div class="v314-packs-grid">
          ${UPCOMING_SUPPORTER_PACKS.map((pack) => `
            <div class="v314-card v314-pack-card">
              <div class="v314-card-head">
                <strong>${esc(pack.title)}</strong>
                <span class="v314-badge-soon">${esc(pack.badge)}</span>
              </div>
              <p class="v314-oneline">${esc(pack.subtitle)}</p>
              <ul class="v314-pack-list">
                ${pack.items.map((it) => `<li>${esc(it)}</li>`).join('')}
              </ul>
              <small>${esc(pack.priceNote)}</small>
            </div>
          `).join('')}
        </div>
      ` : ''}
    </div>
  `;
}

export function renderCreateOnlineContentHtml(opts: {
  isPublic: boolean;
  map: MapId;
  mode: GameMode;
  maxPlayers: number;
  initialBots: number;
  botDifficulty: 'easy' | 'medium' | 'hard';
  maxRounds: number | null;
  houseRules: Record<string, boolean | number | undefined>;
  busy?: boolean;
  error?: string | null;
}): string {
  const { isPublic, map, mode, maxPlayers, initialBots, botDifficulty, maxRounds, houseRules, busy, error } = opts;
  const clampedMax = Math.max(2, Math.min(6, maxPlayers));
  const clampedBots = Math.max(0, Math.min(clampedMax - 1, initialBots));
  const activeMode = MODE_DESCRIPTIONS.find((m) => m.id === mode) ?? MODE_DESCRIPTIONS[0];
  const roundOptions: Array<{ value: number | null; label: string }> = [
    { value: 12, label: '12' },
    { value: 20, label: '20' },
    { value: 30, label: '30' },
    { value: null, label: 'Sin límite' },
  ];

  const hrBool = (key: string, fallback = false) =>
    typeof houseRules[key] === 'boolean' ? Boolean(houseRules[key]) : fallback;

  return `
    <div class="co-modal">
      ${error ? `<div class="co-error-banner" role="alert">${pxIcon('warning', 18)} <span>${esc(error)}</span></div>` : ''}

      <div class="co-scroll">
        <section class="co-section">
          <div class="co-label">1. Tipo de sala</div>
          <div class="co-pair">
            <button type="button" class="co-choice ${!isPublic ? 'active' : ''}" data-co-type="private" aria-pressed="${!isPublic}">
              ${pxIcon('users', 20)}
              <span><strong>Privada</strong><small>Con código para amigos</small></span>
            </button>
            <button type="button" class="co-choice ${isPublic ? 'active' : ''}" data-co-type="public" aria-pressed="${isPublic}">
              ${pxIcon('globe', 20)}
              <span><strong>Pública</strong><small>Visible en la Plaza</small></span>
            </button>
          </div>
        </section>

        <section class="co-section">
          <div class="co-label">2. Mapa</div>
          <div class="co-pair">
            <button type="button" class="co-choice ${map === 'valle' ? 'active' : ''}" data-co-map="valle" aria-pressed="${map === 'valle'}">
              ${pxIcon('barn', 20)}
              <span><strong>Valle del Agave</strong><small>Campos y ranchos</small></span>
            </button>
            <button type="button" class="co-choice ${map === 'mexico' ? 'active' : ''}" data-co-map="mexico" aria-pressed="${map === 'mexico'}">
              ${pxIcon('coin', 20)}
              <span><strong>Barrio del Comal</strong><small>Antojos y plazas</small></span>
            </button>
          </div>
        </section>

        <section class="co-section">
          <div class="co-label">3. Modo de juego <small class="co-selected-hint">${esc(activeMode.name)}</small></div>
          <div class="co-modes-grid">
            ${MODE_DESCRIPTIONS.map((m) => `
              <button type="button" class="co-mode-btn ${m.id === activeMode.id ? 'active' : ''}" data-co-mode="${m.id}" aria-pressed="${m.id === activeMode.id}">
                <strong>${esc(m.name)}</strong>
                <small>${esc(m.short)}</small>
              </button>
            `).join('')}
          </div>
        </section>

        <section class="co-section">
          <div class="co-label">4. Jugadores e IA</div>
          <div class="co-pills" role="group" aria-label="Máximo de jugadores">
            ${[2, 3, 4, 5, 6].map((n) => `
              <button type="button" class="co-pill ${clampedMax === n ? 'active' : ''}" data-co-max="${n}" aria-pressed="${clampedMax === n}">${n}</button>
            `).join('')}
          </div>
          <div class="co-inline-row">
            <label for="co-bots-select">Vecinos IA al iniciar</label>
            <select id="co-bots-select" class="parchment-select">
              ${Array.from({ length: clampedMax }, (_, i) => `
                <option value="${i}" ${clampedBots === i ? 'selected' : ''}>${i === 0 ? 'Sin IA (solo humanos)' : `${i} IA`}</option>
              `).join('')}
            </select>
          </div>
          ${clampedBots > 0 ? `
            <div class="co-inline-row">
              <label for="co-diff-select">Dificultad de la IA</label>
              <select id="co-diff-select" class="parchment-select">
                <option value="easy" ${botDifficulty === 'easy' ? 'selected' : ''}>Tranquila</option>
                <option value="medium" ${botDifficulty === 'medium' ? 'selected' : ''}>Equilibrada</option>
                <option value="hard" ${botDifficulty === 'hard' ? 'selected' : ''}>Experta</option>
              </select>
            </div>
          ` : ''}
        </section>

        <section class="co-section">
          <div class="co-label">5. Rondas</div>
          <div class="co-pills" role="group" aria-label="Límite de rondas">
            ${roundOptions.map((r) => `
              <button type="button" class="co-pill ${maxRounds === r.value ? 'active' : ''}" data-co-rounds="${r.value ?? 0}" aria-pressed="${maxRounds === r.value}">${esc(r.label)}</button>
            `).join('')}
          </div>
        </section>

        <section class="co-section">
          <div class="co-label-row">
            <div class="co-label">6. Modificadores y Paquete Pro</div>
            <div class="co-presets">
              <button type="button" class="btn btn-gold btn-compact" data-co-preset="all">Todo</button>
              <button type="button" class="btn btn-parchment btn-compact" data-co-preset="classic">Clásico</button>
            </div>
          </div>
          <div class="co-toggles">
            ${PRO_FEATURE_TOGGLES.map((t) => `
              <label class="co-toggle">
                <input type="checkbox" data-co-rule="${t.key}" ${hrBool(t.key, t.key === 'characterPerks') ? 'checked' : ''} />
                <span><strong>${esc(t.label)}</strong><small>${esc(t.short)}</small></span>
              </label>
            `).join('')}
            <label class="co-toggle">
              <input type="checkbox" data-co-rule="freeParkingPot" ${hrBool('freeParkingPot') ? 'checked' : ''} />
              <span><strong>Bote en Feria/Kiosco</strong><small>Impuestos y fianzas se acumulan en el centro.</small></span>
            </label>
            <label class="co-toggle">
              <input type="checkbox" data-co-rule="doubleOnStart" ${hrBool('doubleOnStart') ? 'checked' : ''} />
              <span><strong>Salida doble ($400)</strong><small>Cobras el doble al caer exacto en Salida.</small></span>
            </label>
            <label class="co-toggle">
              <input type="checkbox" data-co-rule="noRentInJail" ${hrBool('noRentInJail') ? 'checked' : ''} />
              <span><strong>Sin renta en Cárcel</strong><small>No cobras alquiler mientras estás encerrado.</small></span>
            </label>
          </div>
        </section>
      </div>

      <div class="co-footer">
        <button type="button" class="btn btn-primary btn-hero" id="btn-co-submit" ${busy ? 'disabled' : ''}>
          ${pxIcon(isPublic ? 'globe' : 'users', 20)}
          <span>${busy ? 'Creando sala...' : `Crear así (${isPublic ? 'Pública' : 'Privada'})`}</span>
        </button>
      </div>
    </div>
  `;
}

