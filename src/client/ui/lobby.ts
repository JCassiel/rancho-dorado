import { AVATARS, roster, MAX_PLAYER_NAME_LENGTH, MAX_PLAYERS, MIN_PLAYERS } from '../../shared/board';
import { getWeeklySeasonEvent, MODE_DESCRIPTIONS, MODE_GROUPS, PRO_FEATURE_TOGGLES } from '../../shared/content';
import type { AvatarId, MapId, BotDifficulty, GameConfig, GameMode, GameState, HouseRules } from '../../shared/types';
import { getDailyMissions, getLevelFromXp, getWeeklyMissions, getWeekKey } from '../../shared/achievements';
import { getDailySeedString } from '../../shared/rng';
import { getAlbumStats, getDisplayTitle, getNextUnlock, isAvatarUnlocked, type PlayerProfile } from '../progression';
import { getModeIconName, pxIcon, pxPortrait, type PixelIconName } from './pixelArt';
import { renderVillageBackdropHtml } from './villageBackdrop';

function esc(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderProFeaturesStrip(rules: HouseRules | undefined, editable: boolean, open = false): string {
  const hr: Record<string, boolean> = {
    luckyDie: Boolean(rules?.luckyDie),
    dealCards: Boolean(rules?.dealCards),
    secretMissions: Boolean(rules?.secretMissions),
    characterPerks: rules?.characterPerks !== false,
    groupUpgrades: Boolean(rules?.groupUpgrades),
    modernBank: Boolean(rules?.modernBank),
    valleyEvents: Boolean(rules?.valleyEvents),
  };
  const activeCount = PRO_FEATURE_TOGGLES.filter((t) => hr[t.key]).length;
  const dis = editable ? '' : 'disabled';
  return `
    <details class="pro-features-box" ${open ? 'open' : ''}>
      <summary>
        <span class="pfb-sum-title">${pxIcon('sparkle', 15)} <strong>Paquete Pro</strong></span>
        <small class="tabular">${activeCount}/${PRO_FEATURE_TOGGLES.length} activas</small>
      </summary>
      <div class="pfb-body">
        ${editable ? `<div class="pfb-presets">
          <button type="button" class="btn btn-gold btn-compact" data-pro-preset="all">Activar todo</button>
          <button type="button" class="btn btn-parchment btn-compact" data-pro-preset="classic">Clásico puro</button>
        </div>` : ''}
        <div class="pfb-grid">
          ${PRO_FEATURE_TOGGLES.map((t) => `
            <label class="pro-toggle-row">
              <input type="checkbox" data-pro-rule="${t.key}" ${hr[t.key] ? 'checked' : ''} ${dis} />
              <span class="ptr-copy">
                <strong>${esc(t.label)}</strong>
                <small>${esc(t.short)}</small>
              </span>
            </label>
          `).join('')}
        </div>
      </div>
    </details>
  `;
}

function renderHouseRulesBox(rules: HouseRules | undefined, editable: boolean, turnTimerSec: number | null = null): string {
  const hr = {
    freeParkingPot: Boolean(rules?.freeParkingPot),
    doubleOnStart: Boolean(rules?.doubleOnStart),
    noRentInJail: Boolean(rules?.noRentInJail),
    buildingScarcity: rules?.buildingScarcity !== false,
    valleyEvents: Boolean(rules?.valleyEvents),
    jailFine: rules?.jailFine ?? 50,
  };
  const dis = editable ? '' : 'disabled';
  const summary = [
    hr.freeParkingPot ? 'Bote Feria' : null,
    hr.doubleOnStart ? 'Salida ×2' : null,
    hr.valleyEvents ? 'Eventos' : null,
    hr.noRentInJail ? 'Sin renta en Cárcel' : null,
    turnTimerSec ? `Reloj ${turnTimerSec}s` : null,
    `Fianza $${hr.jailFine}`,
  ].filter(Boolean).join(' · ');

  return `
    <details class="house-rules-box">
      <summary>${pxIcon('gear', 16)} <span>Reglas de casa</span><small>${esc(summary)}</small></summary>
      <div class="hr-grid">
        <label class="setting-toggle"><input type="checkbox" id="hr-pot" ${hr.freeParkingPot ? 'checked' : ''} ${dis} /> <span>Bote en Feria/Kiosco (impuestos y fianzas)</span></label>
        <label class="setting-toggle"><input type="checkbox" id="hr-double-start" ${hr.doubleOnStart ? 'checked' : ''} ${dis} /> <span>Doble al caer exacto en Salida ($400)</span></label>
        <label class="setting-toggle"><input type="checkbox" id="hr-no-rent-jail" ${hr.noRentInJail ? 'checked' : ''} ${dis} /> <span>Sin cobrar renta estando en la Cárcel</span></label>
        <label class="setting-toggle"><input type="checkbox" id="hr-scarcity" ${hr.buildingScarcity ? 'checked' : ''} ${dis} /> <span>Escasez clásica (32 casas / 12 haciendas)</span></label>
        <label class="setting-toggle"><input type="checkbox" id="hr-valley-events" ${hr.valleyEvents ? 'checked' : ''} ${dis} /> <span>Eventos del Valle (feria, lluvia, cosecha)</span></label>
        <label class="kv-row hr-fine-row">
          <span>Fianza de Cárcel</span>
          <select class="parchment-select" id="hr-jail-fine" ${dis}>
            <option value="50" ${hr.jailFine === 50 ? 'selected' : ''}>$50 (Clásica)</option>
            <option value="100" ${hr.jailFine === 100 ? 'selected' : ''}>$100 (Alta)</option>
          </select>
        </label>
        <label class="kv-row hr-fine-row">
          <span>Temporizador por turno</span>
          <select class="parchment-select" id="sel-turn-timer" ${dis}>
            <option value="0" ${!turnTimerSec ? 'selected' : ''}>Sin límite</option>
            <option value="30" ${turnTimerSec === 30 ? 'selected' : ''}>30 s</option>
            <option value="45" ${turnTimerSec === 45 ? 'selected' : ''}>45 s</option>
            <option value="60" ${turnTimerSec === 60 ? 'selected' : ''}>60 s</option>
            <option value="90" ${turnTimerSec === 90 ? 'selected' : ''}>90 s</option>
          </select>
        </label>
      </div>
    </details>
  `;
}

export interface LobbyCallbacks {
  onMapChange: (map:MapId)=>void;
  onNameChange: (name: string) => void;
  onAvatarChange: (avatar: AvatarId) => void;
  onTabChange: (tab: 'local' | 'online') => void;
  onModeChange: (mode: GameMode) => void;
  onBotCountChange: (count: number) => void;
  onBotDifficultyChange: (diff: BotDifficulty) => void;
  onHouseRulesChange: (patch: Partial<HouseRules>) => void;
  onTurnTimerChange?: (sec: number | null) => void;
  onStartLocal: () => void;
  onJoinCodeChange: (code: string) => void;
  onCreateRoom: () => void;
  onJoinRoom: () => void;
  onSpectateRoom: () => void;
  onStartGame: () => void;
  onRoundsChange: (rounds: number | null) => void;
  onAddBotOnline: () => void;
  onRemoveBotOnline: (botId: string) => void;
  onLeaveRoom: () => void;
  onCopyCode?: () => void;
  onCopyInvite: () => void;
  onShareInvite: () => void;
  onOpenRules: () => void;
  onOpenAchievements: () => void;
  onOpenTutorial: () => void;
  onOpenSettings?: () => void;
  onOpenModes?: () => void;
  onOpenCharacters?: () => void;
  onOpenNavHome?: () => void;
  onOpenAlbum?: () => void;
  onOpenAccount?: () => void;
  onOpenLeaderboard?: () => void;
  onOpenPlaza?: () => void;
  onOpenShop?: () => void;
  onClaimDailyMission?: (id: string, xp: number, seeds: number) => void;
  onClaimWeeklyMission?: (id: string, xp: number, seeds: number) => void;
  onSharedPlayerName?: (index: number, name: string) => void;
  onSharedPlayerAvatar?: (index: number, avatar: AvatarId) => void;
  onToggleMute: () => void;
}

export function renderLobby(
  root: HTMLElement,
  opts: {
    map:MapId;
    name: string;
    avatar: AvatarId;
    tab: 'local' | 'online';
    selectedMode: GameMode;
    shared: boolean;
    sharedPlayers?: Array<{ name: string; avatar: AvatarId }>;
    savedRound?: number;
    savedMap?: MapId;
    botCount: number;
    botDifficulty: BotDifficulty;
    houseRules?: HouseRules;
    turnTimerSec?: number | null;
    joinCode: string;
    busy: boolean;
    state: GameState | null;
    myPlayerId: string | null;
    isSpectator?: boolean;
    connected: boolean;
    profile: PlayerProfile;
    accountName?: string | null;
    muted: boolean;
    config?: Partial<GameConfig>;
  },
  cb: LobbyCallbacks,
): void {
  const { state, myPlayerId } = opts;
  const lvl = getLevelFromXp(opts.profile.xp);
  const displayTitle = getDisplayTitle(opts.profile);
  const playStreak = opts.profile.dailyPlayStreak?.count ?? 0;
  const selectedAvatarDef = AVATARS.find((a) => a.id === opts.avatar) ?? AVATARS[0];

  const bindHouseRules = (editable: boolean) => {
    if (!editable) return;
    root.querySelector<HTMLInputElement>('#hr-pot')?.addEventListener('change', (e) =>
      cb.onHouseRulesChange({ freeParkingPot: (e.target as HTMLInputElement).checked }));
    root.querySelector<HTMLInputElement>('#hr-double-start')?.addEventListener('change', (e) =>
      cb.onHouseRulesChange({ doubleOnStart: (e.target as HTMLInputElement).checked }));
    root.querySelector<HTMLInputElement>('#hr-no-rent-jail')?.addEventListener('change', (e) =>
      cb.onHouseRulesChange({ noRentInJail: (e.target as HTMLInputElement).checked }));
    root.querySelector<HTMLInputElement>('#hr-scarcity')?.addEventListener('change', (e) =>
      cb.onHouseRulesChange({ buildingScarcity: (e.target as HTMLInputElement).checked }));
    root.querySelector<HTMLInputElement>('#hr-valley-events')?.addEventListener('change', (e) =>
      cb.onHouseRulesChange({ valleyEvents: (e.target as HTMLInputElement).checked }));
    root.querySelector('#hr-jail-fine')?.addEventListener('change', (e) =>
      cb.onHouseRulesChange({ jailFine: Number((e.target as HTMLSelectElement).value) || 50 }));
    root.querySelector('#sel-turn-timer')?.addEventListener('change', (e) => {
      const val = Number((e.target as HTMLSelectElement).value);
      cb.onTurnTimerChange?.(val > 0 ? val : null);
    });
    root.querySelectorAll<HTMLInputElement>('[data-pro-rule]').forEach((input) => {
      input.addEventListener('change', () => {
        const key = input.dataset.proRule as keyof HouseRules;
        if (key) cb.onHouseRulesChange({ [key]: input.checked });
      });
    });
    root.querySelectorAll<HTMLButtonElement>('[data-pro-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const isAll = btn.dataset.proPreset === 'all';
        cb.onHouseRulesChange({
          luckyDie: isAll,
          dealCards: isAll,
          secretMissions: isAll,
          characterPerks: isAll,
          groupUpgrades: isAll,
          modernBank: isAll,
          valleyEvents: isAll,
        });
      });
    });
  };

  if (state && state.phase === 'lobby' && (myPlayerId || opts.isSpectator)) {
    const me = myPlayerId ? state.players.find((p) => p.id === myPlayerId) : undefined;
    const isSpec = Boolean(opts.isSpectator && !myPlayerId);
    const canStart = Boolean(me?.isHost && state.players.length >= MIN_PLAYERS);

    root.innerHTML = `
      <div class="lobby-viewport">
        ${renderVillageBackdropHtml()}
        <main class="lobby-shell">
          <div class="wood-topbar">
            <div class="topbar-brand">
              ${pxIcon(isSpec ? 'eye' : 'sunflower', 24)}
              <span>${isSpec ? 'Observando Sala' : 'Sala Privada'}</span>
            </div>
            <div class="topbar-actions">
              <button type="button" class="wood-icon-btn" id="btn-toggle-mute" aria-label="Silenciar sonido" aria-pressed="${opts.muted}" title="${opts.muted ? 'Activar sonido' : 'Silenciar'}">
                ${pxIcon(opts.muted ? 'soundOff' : 'soundOn', 20)}
              </button>
              <button type="button" class="wood-icon-btn" id="btn-lobby-settings" aria-label="Ajustes" title="Ajustes">
                ${pxIcon('gear', 20)}
              </button>
              <button type="button" class="wood-icon-btn" id="btn-lobby-rules" aria-label="Reglas" title="Reglas">
                ${pxIcon('book', 20)}
              </button>
            </div>
          </div>

          ${!isSpec && opts.savedRound ? `<button class="btn btn-primary btn-hero" id="continue-local">${pxIcon('sunflower',22)} Continuar · Ronda ${opts.savedRound}</button>` : ''}
        <header class="brand-sign">
            <div class="sign-nails" aria-hidden="true"><span></span><span></span></div>
            <div class="brand-emblem">${pxIcon('barn', 34)}</div>
            <div class="brand-copy">
              <h1>Monopolio Bravío</h1>
              <p>${state.config.map==='mexico'?'Barrio del Comal':'Valle del Agave'} · ${state.players.length}/${MAX_PLAYERS} vecinos${state.spectatorCount ? ` · ${state.spectatorCount} viendo` : ''}</p>
            </div>
          </header>

          <section class="parchment-panel">
            <div class="invite-plaque">
              <div class="invite-label">${isSpec ? 'OBSERVANDO LA SALA' : 'CÓDIGO DE LA SALA'}</div>
              <button type="button" class="invite-code tabular" id="invite-code-display" title="Toca para copiar el código">${esc(state.roomCode)}</button>
              <div class="invite-actions">
                <button type="button" class="btn btn-parchment" id="btn-copy-code">
                  ${pxIcon('copy', 16)} <span>Copiar código</span>
                </button>
                <button type="button" class="btn btn-parchment" id="btn-copy-link">
                  ${pxIcon('copy', 16)} <span>Enlace</span>
                </button>
                <button type="button" class="btn btn-gold" id="btn-share-link">
                  ${pxIcon('share', 16)} <span>Compartir</span>
                </button>
              </div>
            </div>

            ${state.config.mode === 'online' ? `<div class="field-group">
              ${me?.isHost ? `<label class="field-label" for="room-rounds">Duración de la partida</label>
                <select class="parchment-select" id="room-rounds">
                  ${Array.from(new Set([12, 20, 30, state.config.maxRounds, null])).map(n =>
                    `<option value="${n ?? 0}" ${n === state.config.maxRounds ? 'selected' : ''}>${n ? n + ' rondas' : 'Sin límite de rondas'}</option>`).join('')}
                </select>` : ''}
              <span class="deal-note">${state.config.maxRounds
                ? 'Al cerrar la ronda ' + state.config.maxRounds + ' gana el mayor patrimonio.'
                : 'Gana el último vecino en pie.'}</span>
            </div>` : ''}
            ${renderHouseRulesBox(state.config.houseRules, Boolean(me?.isHost), state.config.turnTimerSec ?? null)}
            <div class="section-heading">
              ${pxIcon('users', 18)} <span>Vecinos en la plaza</span>
            </div>

            <div class="villager-roster">
              ${state.players
                .map((p) => {
                  const av = AVATARS.find((a) => a.id === p.avatar) ?? AVATARS[0];
                  return `
                  <div class="villager-card ${p.id === myPlayerId ? 'is-me' : ''}" style="--p-color:${p.color};">
                    <div class="vc-portrait-frame">
                      ${pxPortrait(p.avatar, 44)}
                    </div>
                    <div class="vc-body">
                      <div class="vc-name-row">
                        <strong>${esc(p.name)}</strong>
                        ${p.id === myPlayerId ? '<span class="pill-tag pill-me">Tú</span>' : ''}
                        ${p.isHost ? `<span class="pill-tag pill-host">${pxIcon('crown', 13)} Anfitrión</span>` : ''}
                        ${p.isBot ? `<span class="pill-tag pill-bot">${pxIcon('bot', 13)} IA</span>` : ''}
                      </div>
                      <div class="vc-sub">${esc(av.name)} · ${esc(av.title)}</div>
                    </div>
                    <div class="vc-end">
                      ${
                        p.isBot && me?.isHost
                          ? `<button type="button" class="btn btn-danger btn-compact" data-remove-bot="${p.id}">Quitar</button>`
                          : `<span class="conn-badge ${p.connected ? 'on' : 'off'}">${p.connected ? 'Listo' : 'Reconectando'}</span>`
                      }
                    </div>
                  </div>`;
                })
                .join('')}
            </div>

            ${
              me?.isHost && state.players.length < MAX_PLAYERS
                ? `<div class="online-bot-row">
                    <select id="sel-diff-online" class="parchment-select" aria-label="Dificultad de vecinos IA">
                      <option value="easy" ${opts.botDifficulty === 'easy' ? 'selected' : ''}>IA Tranquila</option>
                      <option value="medium" ${opts.botDifficulty === 'medium' ? 'selected' : ''}>IA Equilibrada</option>
                      <option value="hard" ${opts.botDifficulty === 'hard' ? 'selected' : ''}>IA Experta</option>
                    </select>
                    <button type="button" class="btn btn-parchment" id="btn-add-bot-online">
                      ${pxIcon('bot', 18)} <span>Añadir vecino IA</span>
                    </button>
                  </div>`
                : ''
            }

            ${
              isSpec
                ? `<div class="parchment-notice">${pxIcon('eye', 18)} <span>Observando la sala de espera. La partida aparecerá en cuanto el anfitrión inicie.</span></div>`
                : me?.isHost
                  ? `<button type="button" class="btn btn-primary btn-hero" id="btn-start-game" ${canStart ? '' : 'disabled'}>
                      ${pxIcon('wheat', 22)}
                      <span>${canStart ? (state.config.map === 'mexico' ? 'Iniciar en el Barrio' : 'Iniciar en el Valle') : `Esperando al menos ${MIN_PLAYERS} vecinos...`}</span>
                    </button>`
                  : `<div class="parchment-notice">${pxIcon('clock', 18)} <span>Esperando a que el anfitrión inicie la partida...</span></div>`
            }

            <button type="button" class="btn btn-danger" id="btn-leave-room">
              ${pxIcon('door', 18)} <span>${isSpec ? 'Dejar de observar' : 'Salir de la sala'}</span>
            </button>
          </section>
        </main>
      </div>
    `;

    root.querySelector('#invite-code-display')?.addEventListener('click', () => (cb.onCopyCode ?? cb.onCopyInvite)());
    root.querySelector('#btn-copy-code')?.addEventListener('click', () => (cb.onCopyCode ?? cb.onCopyInvite)());
    root.querySelector('#btn-copy-link')?.addEventListener('click', cb.onCopyInvite);
    root.querySelector('#btn-share-link')?.addEventListener('click', cb.onShareInvite);
    root.querySelector('#room-rounds')?.addEventListener('change', e =>
      cb.onRoundsChange(Number((e.target as HTMLSelectElement).value) || null));
    bindHouseRules(Boolean(me?.isHost));
    root.querySelector('#btn-start-game')?.addEventListener('click', cb.onStartGame);
    root.querySelector('#sel-diff-online')?.addEventListener('change', (e) => {
      cb.onBotDifficultyChange((e.target as HTMLSelectElement).value as BotDifficulty);
    });
    root.querySelector('#btn-add-bot-online')?.addEventListener('click', cb.onAddBotOnline);
    root.querySelectorAll<HTMLButtonElement>('[data-remove-bot]').forEach((btn) => {
      btn.addEventListener('click', () => cb.onRemoveBotOnline(btn.dataset.removeBot || ''));
    });
    root.querySelector('#btn-lobby-rules')?.addEventListener('click', cb.onOpenRules);
    root.querySelector('#btn-lobby-settings')?.addEventListener('click', () => cb.onOpenSettings?.());
    root.querySelector('#btn-leave-room')?.addEventListener('click', cb.onLeaveRoom);
    root.querySelector('#btn-toggle-mute')?.addEventListener('click', cb.onToggleMute);
    return;
  }

  const localModes = MODE_DESCRIPTIONS.filter((m) => !m.isOnlineOnly);
  const allModes = opts.shared
    ? localModes.filter((m) => m.id !== 'solo_bots')
    : MODE_DESCRIPTIONS;
  const onlineMode = MODE_DESCRIPTIONS.find((m) => m.id === 'online') ?? MODE_DESCRIPTIONS[0];
  const activePreview = opts.tab === 'online'
    ? onlineMode
    : (localModes.find((m) => m.id === opts.selectedMode) ?? localModes[0]);
  const dailyClaimable = getDailyMissions(getDailySeedString()).filter(
    (m) => (opts.profile.dailyMissions.progress[m.id] ?? 0) >= m.target && !opts.profile.dailyMissions.claimed.includes(m.id),
  ).length;
  const weeklyClaimable = getWeeklyMissions(getWeekKey()).filter(
    (m) => ((opts.profile.weeklyMissions?.progress[m.id] ?? 0) >= m.target) && !(opts.profile.weeklyMissions?.claimed ?? []).includes(m.id),
  ).length;
  const claimableCount = dailyClaimable + weeklyClaimable;

  root.innerHTML = `
    <div class="lobby-viewport">
      ${renderVillageBackdropHtml()}
      <main class="lobby-shell">
        <div class="wood-topbar">
          <div class="profile-badge">
            <span class="lvl-pill tabular">Niv. ${lvl.level}</span>
            <div class="lvl-meta">
              <span class="lvl-title">${esc(displayTitle)}${playStreak > 0 ? ` · Racha ${playStreak}d` : ''}</span>
              <div class="xp-track"><div class="xp-fill" style="width:${lvl.progressPct}%;"></div></div>
            </div>
          </div>
          <div class="topbar-actions">
            <button type="button" class="wood-icon-btn" id="btn-open-achievements" aria-label="Logros y Misiones" title="Logros y Misiones">
              ${pxIcon('trophy', 20)}
            </button>
            <button type="button" class="wood-icon-btn" id="btn-open-tutorial" aria-label="Guía del Valle" title="Guía del Valle">
              ${pxIcon('lamp', 20)}
            </button>
            <button type="button" class="wood-icon-btn" id="btn-toggle-mute" aria-label="Silenciar sonido" aria-pressed="${opts.muted}" title="${opts.muted ? 'Activar sonido' : 'Silenciar'}">
              ${pxIcon(opts.muted ? 'soundOff' : 'soundOn', 20)}
            </button>
          </div>
        </div>

        ${opts.savedRound ? `<button class="btn btn-primary btn-hero" id="continue-local">${pxIcon('sunflower',22)} Continuar partida · Ronda ${opts.savedRound} · ${opts.savedMap === 'mexico' ? 'Barrio del Comal' : 'Valle del Agave'}</button>` : ''}
        <header class="brand-sign">
          <div class="sign-nails" aria-hidden="true"><span></span><span></span></div>
          <div class="brand-emblem">${pxIcon('sunflower', 36)}</div>
          <div class="brand-copy">
            <h1>Monopolio Bravío</h1>
            <p>Compra negocios. Haz tratos. Domina el valle.</p>
          </div>
        </header>
        ${(() => {
          const nextUnlock = getNextUnlock(opts.profile);
          const album = getAlbumStats(opts.profile);
          const weekKey = getWeekKey();
          const weeklyEvent = getWeeklySeasonEvent(weekKey);
          const dailyList = getDailyMissions(getDailySeedString()).slice(0, 2);
          const weeklyOne = getWeeklyMissions(weekKey).slice(0, 1);
          const streakLabel = playStreak > 0 ? `Racha ${playStreak} día${playStreak === 1 ? '' : 's'}` : 'Empieza tu racha hoy';
          const missionRow = (m: { id: string; title: string; target: number; rewardXp: number; rewardSeeds?: number }, isWeekly: boolean) => {
            const prog = isWeekly ? (opts.profile.weeklyMissions?.progress[m.id] ?? 0) : (opts.profile.dailyMissions.progress[m.id] ?? 0);
            const claimed = isWeekly ? (opts.profile.weeklyMissions?.claimed ?? []).includes(m.id) : opts.profile.dailyMissions.claimed.includes(m.id);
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
          return `<div class="v313-home-stack">
            <div class="v313-prog-card" aria-label="Progresión del jugador">
              <div class="v313-prog-head">
                <span class="v313-prog-title">Niv. ${lvl.level} · ${esc(displayTitle)}</span>
                <span class="v313-prog-xp tabular">${lvl.currentXp}/${lvl.nextLevelXp} XP · ${pxIcon('seed', 13)} ${opts.profile.seeds}</span>
              </div>
              <div class="v313-prog-track"><div class="v313-prog-fill" style="width:${lvl.progressPct}%;"></div></div>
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
                <span class="v313-prog-title">Misiones</span>
                <span class="v313-streak-pill">${pxIcon('sun', 13)} ${esc(streakLabel)}</span>
                <button type="button" class="btn btn-parchment btn-compact" id="btn-home-all-missions">Ver todas</button>
              </div>
              <div class="v313-missions-list">
                ${dailyList.map((m) => missionRow(m, false)).join('')}
                ${weeklyOne.map((m) => missionRow(m, true)).join('')}
              </div>
            </div>
            <button type="button" class="v313-album-card" id="btn-open-album">
              <span class="v313-event-ico">${pxIcon('book', 20)}</span>
              <span class="v313-album-copy">
                <strong>Álbum: ${album.totalCount}/${album.totalPossible} cartas (${album.pct}%)</strong>
                <small>Colecciona propiedades de Valle y Barrio al comprarlas.</small>
              </span>
              <span class="msb-action">Abrir</span>
            </button>
          </div>`;
        })()}
        <div class="v314-hub-strip" aria-label="Cuenta, comunidad y tienda">
          <button type="button" class="btn btn-parchment v314-hub-btn" id="btn-open-account">
            ${pxIcon('shield', 18)} <span>${opts.accountName ? esc(opts.accountName) : 'Cuenta'}</span>
          </button>
          <button type="button" class="btn btn-parchment v314-hub-btn" id="btn-open-plaza">
            ${pxIcon('globe', 18)} <span>Plaza</span>
          </button>
          <button type="button" class="btn btn-parchment v314-hub-btn" id="btn-open-leaderboard">
            ${pxIcon('trophy', 18)} <span>Tabla</span>
          </button>
          <button type="button" class="btn btn-gold v314-hub-btn" id="btn-open-shop">
            ${pxIcon('gift', 18)} <span>Tienda y Pase</span>
          </button>
        </div>
        <div class="two-col-fields">
          <button class="btn btn-parchment btn-has-badge" id="collection">${pxIcon('trophy',20)} Vitrina y dados${claimableCount > 0 ? `<em class="nav-badge tabular" aria-label="${claimableCount} misiones listas para reclamar">${claimableCount}</em>` : ''}</button>
          <button class="btn btn-parchment" id="preferences">${pxIcon('gear',20)} Ajustes</button>
        </div>
        <section class="parchment-panel">
          <div class="wood-tabs" role="tablist">
            <button type="button" role="tab" aria-selected="${opts.tab === 'local'}" class="wood-tab ${opts.tab === 'local' ? 'active' : ''}" id="tab-local">
              ${pxIcon('gamepad', 18)} <span>Jugar Ahora</span>
            </button>
            <button type="button" role="tab" aria-selected="${opts.tab === 'online'}" class="wood-tab ${opts.tab === 'online' ? 'active' : ''}" id="tab-online">
              ${pxIcon('globe', 18)} <span>Sala Online</span>
            </button>
          </div>

          <div class="field-group modes-quick-trigger">
            <button
              type="button"
              class="mode-selector-btn"
              id="btn-open-modes"
              style="--mode-color:${activePreview.color}"
              aria-haspopup="dialog"
              aria-label="Modo: ${esc(activePreview.name)}. Cambiar modo de juego"
            >
              <span class="msb-ico" style="background:color-mix(in srgb, ${activePreview.color} 18%, #fff5dd);">
                ${pxIcon(getModeIconName(activePreview.id), 26)}
              </span>
              <span class="msb-copy">
                <span class="msb-title">Modo: <strong>${esc(activePreview.name)}</strong></span>
                <span class="msb-meta tabular">
                  <span class="pace-chip pace-${activePreview.pace}">${esc(activePreview.paceLabel)}</span>
                  <span>${esc(activePreview.duration)} · ${esc(activePreview.playersLabel)}</span>
                </span>
              </span>
              <span class="msb-action">Cambiar</span>
            </button>
          </div>

          <div class="mode-preview-card" style="--mode-color:${activePreview.color}" aria-live="polite">
            <div class="mp-accent" aria-hidden="true"></div>
            <div class="mp-head">
              <span class="mp-ico">${pxIcon(getModeIconName(activePreview.id), 30)}</span>
              <div class="mp-title-block">
                <div class="mp-title-row">
                  <strong>${esc(activePreview.name)}</strong>
                  <span class="pace-chip pace-${activePreview.pace}">${esc(activePreview.paceLabel)}</span>
                </div>
                <span class="mp-sub">${esc(activePreview.playersLabel)} · ${opts.map === 'mexico' ? 'Barrio del Comal' : 'Valle del Agave'}</span>
              </div>
            </div>
            <div class="mp-facts">
              <div><small>Qué cambia</small><strong>${esc(activePreview.twist)}</strong></div>
              <div><small>Cuánto dura</small><strong class="tabular">${esc(activePreview.duration)} · ${activePreview.preset.maxRounds ? `${activePreview.preset.maxRounds} rondas` : 'Sin límite'}</strong></div>
              <div><small>Cómo se gana</small><strong>${esc(activePreview.winCondition)}</strong></div>
            </div>
            ${opts.tab === 'local' ? renderProFeaturesStrip(opts.houseRules, true, false) : ''}
            ${
              opts.tab === 'local'
                ? `<button type="button" class="btn btn-primary btn-hero" id="btn-start-local">
                    ${pxIcon('wheat', 22)} <span>Jugar así · ${esc(activePreview.name)}</span>
                  </button>`
                : `<div class="mp-online-actions">
                    <button type="button" class="btn btn-primary btn-hero" id="btn-online-open-plaza" ${opts.busy ? 'disabled' : ''}>
                      ${pxIcon('sparkle', 20)} <span>Plaza y Partida rápida</span>
                    </button>
                    <button type="button" class="btn btn-gold" id="btn-create-room" ${opts.busy ? 'disabled' : ''}>
                      ${pxIcon('plus', 20)} <span>${opts.busy ? 'Preparando sala...' : 'Crear Sala Privada'}</span>
                    </button>
                    <div class="wood-divider"><span>O únete con código</span></div>
                    <div class="join-code-row">
                      <input
                        id="input-join-code"
                        class="parchment-input code-input tabular"
                        type="text"
                        maxlength="6"
                        placeholder="ABCDE"
                        value="${esc(opts.joinCode)}"
                        autocomplete="off"
                      />
                      <button type="button" class="btn btn-gold" id="btn-join-room" ${opts.busy ? 'disabled' : ''}>
                        ${pxIcon('door', 18)} <span>Entrar</span>
                      </button>
                    </div>
                    <button type="button" class="btn btn-parchment" id="btn-spectate-room" ${opts.busy ? 'disabled' : ''}>
                      ${pxIcon('eye', 18)} <span>Observar sala con código</span>
                    </button>
                  </div>`
            }
          </div>

          <div class="wood-divider"><span>Personaliza tu partida</span></div>

          <div class="field-group">
            <span class="field-label">Elige el mapa</span>
            <div class="map-picker">
              <button data-map="valle" aria-pressed="${opts.map==='valle'}">${pxIcon('barn',26)} Valle del Agave</button>
              <button data-map="mexico" aria-pressed="${opts.map==='mexico'}">${pxIcon('coin',26)} Barrio del Comal</button>
            </div>
            ${opts.map==='mexico'?'<p class="barrio-tip">Sorpresas en el buzón y el pregón. Cada 3 adquisiciones ganas $75. Cuentan las subastas y el reparto rápido.</p>':'<p class="barrio-tip">Reúne un grupo de color y mejora tus fincas. Cada nivel te da $10 extra por vuelta.</p>'}
            <label class="field-label" for="input-name">Tu nombre en el pueblo</label>
            <input
              id="input-name"
              class="parchment-input"
              type="text"
              maxlength="${MAX_PLAYER_NAME_LENGTH}"
              placeholder="Ej. Mateo, Elena, Cassiel..."
              value="${esc(opts.name)}"
              autocomplete="nickname"
            />
          </div>

          <div class="field-group">
            <div class="field-label-row">
              <span class="field-label">${opts.map==='mexico'?'Tu personaje':'Elige tu aldeano'}</span>
              <span class="field-hint">${esc(selectedAvatarDef.name)} · ${esc(selectedAvatarDef.title)}</span>
            </div>

            <div class="selected-villager-banner" style="--p-color:${selectedAvatarDef.color};">
              <div class="svb-stage-wrap">
                <div class="svb-stage-3d" data-preview-avatar="${selectedAvatarDef.id}">${pxPortrait(selectedAvatarDef.id, 64)}</div>
                <span class="svb-drag-hint">Arrastra 3D</span>
              </div>
              <div class="svb-text">
                <div class="svb-title">
                  <strong>${esc(selectedAvatarDef.name)}</strong>
                  <span class="svb-role">${esc(selectedAvatarDef.title)}</span>
                </div>
                <div class="svb-quote"><b>${esc(selectedAvatarDef.personality)}</b> · “${esc(selectedAvatarDef.quote)}”</div>
                ${selectedAvatarDef.perk ? `<div class="svb-perk">${pxIcon('star', 14)} <b>Ventaja:</b> ${esc(selectedAvatarDef.perk)}</div>` : ''}
              </div>
            </div>

            <div class="avatar-picker-grid">
              ${roster(opts.map).map((a) => {
                const unlocked = isAvatarUnlocked(a, opts.profile);
                return `
                <button
                  type="button"
                  class="avatar-tile ${a.id === opts.avatar ? 'selected' : ''} ${unlocked ? '' : 'is-locked'}"
                  data-avatar="${a.id}"
                  style="--p-color:${a.color};"
                  aria-label="${esc(a.name)} — ${unlocked ? esc(a.title) : esc(a.unlockHint || 'Bloqueado')}"
                  aria-pressed="${a.id === opts.avatar}"
                  ${unlocked ? '' : `title="${esc(a.unlockHint || 'Desbloqueable jugando')}" disabled`}
                >
                  <span class="at-portrait">${pxPortrait(a.id, 42)}${unlocked ? '' : '<em class="lock-chip" aria-hidden="true">★</em>'}</span>
                  <span class="at-name">${esc(a.name)}</span>
                  <span class="at-role">${unlocked ? esc(a.title.split(' ')[0]) : `${a.unlockSeeds} sem.`}</span>
                </button>`;
              }).join('')}
            </div>
          </div>

          ${
            opts.tab === 'local'
              ? `
            <div class="field-group">
              <label class="setting-toggle"><input type="checkbox" id="shared" ${opts.shared?'checked':''}> Pasar el móvil · sin IA ni subastas</label>
            </div>
            <div class="two-col-fields">
              <div class="field-group">
                <label class="field-label" for="sel-bots">${opts.shared?"Acompañantes":"Vecinos IA"}</label>
                <select id="sel-bots" class="parchment-select">
                  ${(opts.selectedMode==='teams'?[3,5]:[1, 2, 3, 4, 5])
                    .map((n) => `<option value="${n}" ${n === opts.botCount ? 'selected' : ''}>${n} vecino${n > 1 ? 's' : ''}</option>`)
                    .join('')}
                </select>
              </div>
              <div class="field-group" ${opts.shared?'style="display:none"':''}>
                <label class="field-label" for="sel-diff">Dificultad IA</label>
                <select id="sel-diff" class="parchment-select">
                  <option value="easy" ${opts.botDifficulty === 'easy' ? 'selected' : ''}>Tranquilo</option>
                  <option value="medium" ${opts.botDifficulty === 'medium' ? 'selected' : ''}>Equilibrado</option>
                  <option value="hard" ${opts.botDifficulty === 'hard' ? 'selected' : ''}>Experto</option>
                </select>
              </div>
            </div>
            ${opts.shared ? (() => {
              const total = 1 + Math.max(opts.selectedMode === 'teams' ? 3 : 1, Math.min(5, opts.botCount));
              const available = roster(opts.map).filter((a) => isAvatarUnlocked(a, opts.profile));
              const list = opts.sharedPlayers ?? [];
              return `<div class="field-group shared-players-box">
                <span class="field-label">Jugadores en este dispositivo (${total})</span>
                <div class="shared-players-list">
                  ${Array.from({ length: total }, (_, idx) => {
                    const fallback = available[idx % available.length] ?? roster(opts.map)[0];
                    const cur = list[idx] ?? { name: idx === 0 ? opts.name : `Jugador ${idx + 1}`, avatar: idx === 0 ? opts.avatar : fallback.id };
                    const avDef = AVATARS.find((a) => a.id === cur.avatar) ?? fallback;
                    return `<div class="shared-player-row" style="--sp-color:${avDef.color}">
                      <span class="sp-avatar-dot">${pxPortrait(avDef.id, 30)}</span>
                      <input type="text" class="parchment-input sp-name-input" data-shared-name="${idx}" maxlength="${MAX_PLAYER_NAME_LENGTH}" placeholder="Jugador ${idx + 1}" value="${esc(cur.name)}" aria-label="Nombre del jugador ${idx + 1}" />
                      <select class="parchment-select sp-avatar-select" data-shared-avatar="${idx}" aria-label="Personaje del jugador ${idx + 1}">
                        ${available.map((a) => `<option value="${a.id}" ${a.id === avDef.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}
                      </select>
                    </div>`;
                  }).join('')}
                </div>
              </div>`;
            })() : ''}
            ${renderHouseRulesBox(opts.houseRules, true, opts.turnTimerSec ?? null)}
          `
              : ''
          }

          <button type="button" class="btn btn-parchment" id="btn-lobby-rules">
            ${pxIcon('book', 18)} <span>Cómo se juega</span>
          </button>
        </section>
      </main>
      ${renderLobbyNavHtml('home', claimableCount)}
    </div>
  `;

  root.querySelector('#tab-local')?.addEventListener('click', () => cb.onTabChange('local'));
  root.querySelector('#tab-online')?.addEventListener('click', () => cb.onTabChange('online'));
  root.querySelector('#btn-open-modes')?.addEventListener('click', () => cb.onOpenModes?.());
  root.querySelectorAll<HTMLButtonElement>('[data-map]').forEach(btn=>btn.onclick=()=>cb.onMapChange(btn.dataset.map as MapId));
  root.querySelector<HTMLInputElement>('#input-name')?.addEventListener('input', (e) => {
    cb.onNameChange((e.target as HTMLInputElement).value);
  });
  root.querySelector<HTMLInputElement>('#input-join-code')?.addEventListener('input', (e) => {
    const val = (e.target as HTMLInputElement).value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    (e.target as HTMLInputElement).value = val;
    cb.onJoinCodeChange(val);
  });
  root.querySelectorAll<HTMLButtonElement>('[data-avatar]').forEach((btn) => {
    btn.addEventListener('click', () => cb.onAvatarChange(btn.dataset.avatar as AvatarId));
  });
  root.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((btn) => {
    btn.addEventListener('click', () => cb.onModeChange(btn.dataset.mode as GameMode));
  });
  root.querySelector('#sel-bots')?.addEventListener('change', (e) => {
    cb.onBotCountChange(Number((e.target as HTMLSelectElement).value));
  });
  root.querySelector('#sel-diff')?.addEventListener('change', (e) => {
    cb.onBotDifficultyChange((e.target as HTMLSelectElement).value as BotDifficulty);
  });
  root.querySelectorAll<HTMLInputElement>('[data-shared-name]').forEach((input) => {
    input.addEventListener('input', () => {
      const idx = Number(input.dataset.sharedName);
      if (Number.isFinite(idx)) cb.onSharedPlayerName?.(idx, input.value);
    });
  });
  root.querySelectorAll('[data-shared-avatar]').forEach((el) => {
    el.addEventListener('change', (e) => {
      const sel = e.currentTarget as HTMLSelectElement;
      const idx = Number(sel.dataset.sharedAvatar);
      if (Number.isFinite(idx)) cb.onSharedPlayerAvatar?.(idx, sel.value as AvatarId);
    });
  });
  bindHouseRules(true);
  root.querySelector('#btn-start-local')?.addEventListener('click', cb.onStartLocal);
  root.querySelector('#btn-create-room')?.addEventListener('click', cb.onCreateRoom);
  root.querySelector('#btn-join-room')?.addEventListener('click', cb.onJoinRoom);
  root.querySelector('#btn-spectate-room')?.addEventListener('click', cb.onSpectateRoom);
  root.querySelector('#btn-lobby-rules')?.addEventListener('click', cb.onOpenRules);
  root.querySelector('#btn-open-achievements')?.addEventListener('click', cb.onOpenAchievements);
  root.querySelector('#btn-home-all-missions')?.addEventListener('click', cb.onOpenAchievements);
  root.querySelector('#btn-open-album')?.addEventListener('click', () => (cb.onOpenAlbum ?? cb.onOpenAchievements)());
  root.querySelector('#btn-open-account')?.addEventListener('click', () => cb.onOpenAccount?.());
  root.querySelector('#btn-open-plaza')?.addEventListener('click', () => cb.onOpenPlaza?.());
  root.querySelector('#btn-online-open-plaza')?.addEventListener('click', () => cb.onOpenPlaza?.());
  root.querySelector('#btn-open-leaderboard')?.addEventListener('click', () => cb.onOpenLeaderboard?.());
  root.querySelector('#btn-open-shop')?.addEventListener('click', () => cb.onOpenShop?.());
  root.querySelectorAll<HTMLButtonElement>('[data-home-claim-daily]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.homeClaimDaily || '';
      if (id) cb.onClaimDailyMission?.(id, Number(btn.dataset.claimXp) || 0, Number(btn.dataset.claimSeeds) || 0);
    });
  });
  root.querySelectorAll<HTMLButtonElement>('[data-home-claim-weekly]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.homeClaimWeekly || '';
      if (id) cb.onClaimWeeklyMission?.(id, Number(btn.dataset.claimXp) || 0, Number(btn.dataset.claimSeeds) || 0);
    });
  });
  root.querySelector('#btn-open-tutorial')?.addEventListener('click', cb.onOpenTutorial);
  root.querySelector('#btn-toggle-mute')?.addEventListener('click', cb.onToggleMute);
  root.querySelector('#nav-home')?.addEventListener('click', () => cb.onOpenNavHome?.());
  root.querySelector('#nav-modes')?.addEventListener('click', () => cb.onOpenModes?.());
  root.querySelector('#nav-characters')?.addEventListener('click', () => cb.onOpenCharacters?.());
  root.querySelector('#nav-achievements')?.addEventListener('click', cb.onOpenAchievements);
  root.querySelector('#nav-settings')?.addEventListener('click', () => cb.onOpenSettings?.());
}

export type LobbyNavTab = 'home' | 'modes' | 'characters' | 'achievements' | 'settings';

export function renderLobbyNavHtml(active: LobbyNavTab, claimableCount = 0): string {
  return `
    <nav class="lobby-bottom-nav" aria-label="Navegación principal">
      <button type="button" class="lbn-item ${active === 'home' ? 'active' : ''}" id="nav-home" aria-current="${active === 'home' ? 'page' : 'false'}">
        ${pxIcon('gamepad', 20)}
        <span>Jugar</span>
      </button>
      <button type="button" class="lbn-item ${active === 'modes' ? 'active' : ''}" id="nav-modes" aria-current="${active === 'modes' ? 'page' : 'false'}">
        ${pxIcon('sparkle', 20)}
        <span>Modos</span>
      </button>
      <button type="button" class="lbn-item ${active === 'characters' ? 'active' : ''}" id="nav-characters" aria-current="${active === 'characters' ? 'page' : 'false'}">
        ${pxIcon('users', 20)}
        <span>Personajes</span>
      </button>
      <button type="button" class="lbn-item ${active === 'achievements' ? 'active' : ''}" id="nav-achievements" aria-current="${active === 'achievements' ? 'page' : 'false'}">
        <span class="lbn-ico-wrap">
          ${pxIcon('trophy', 20)}
          ${claimableCount > 0 ? `<em class="nav-badge tabular" aria-label="${claimableCount} misiones listas para reclamar">${claimableCount}</em>` : ''}
        </span>
        <span>Logros</span>
      </button>
      <button type="button" class="lbn-item ${active === 'settings' ? 'active' : ''}" id="nav-settings" aria-current="${active === 'settings' ? 'page' : 'false'}">
        ${pxIcon('gear', 20)}
        <span>Ajustes</span>
      </button>
    </nav>
  `;
}

export function renderModePickerModalHtml(opts: {
  selectedMode: GameMode;
  shared: boolean;
  map: MapId;
  houseRules?: HouseRules;
}): string {
  const availableModes = opts.shared
    ? MODE_DESCRIPTIONS.filter((m) => m.id !== 'solo_bots')
    : MODE_DESCRIPTIONS;
  const active = availableModes.find((m) => m.id === opts.selectedMode) ?? availableModes[0];
  const mapLabel = opts.map === 'mexico' ? 'Barrio del Comal' : 'Valle del Agave';

  return `
    <div class="mp-picker-root">
      <div class="mp-groups-scroll">
        ${MODE_GROUPS.map((group) => {
          const modes = availableModes.filter((m) => m.group === group.id);
          if (!modes.length) return '';
          return `
            <section class="mp-group" aria-labelledby="mode-group-${group.id}">
              <h3 class="mp-group-title" id="mode-group-${group.id}">${esc(group.label)}</h3>
              <div class="mp-quick-grid">
                ${modes.map((m) => {
                  const isSelected = m.id === active.id;
                  return `
                    <button
                      type="button"
                      class="mp-quick-btn ${isSelected ? 'selected' : ''}"
                      data-pick-mode="${m.id}"
                      style="--mode-color:${m.color}"
                      aria-pressed="${isSelected}"
                    >
                      <span class="mqb-ico" style="background:color-mix(in srgb, ${m.color} 16%, #fff5dd);">
                        ${pxIcon(getModeIconName(m.id), 22)}
                      </span>
                      <span class="mqb-text">
                        <span class="mqb-name">${esc(m.name)}</span>
                        <span class="mqb-meta tabular">${esc(m.paceLabel)} · ${esc(m.duration)}</span>
                      </span>
                    </button>
                  `;
                }).join('')}
              </div>
            </section>
          `;
        }).join('')}
      </div>

      <div class="mp-selected-detail" id="mp-selected-detail" style="--mode-color:${active.color}" aria-live="polite">
        <div class="msd-head">
          <span class="msd-ico" style="background:color-mix(in srgb, ${active.color} 18%, #fff5dd);">
            ${pxIcon(getModeIconName(active.id), 26)}
          </span>
          <div class="msd-title-wrap">
            <div class="msd-title-row">
              <strong>${esc(active.name)}</strong>
              <span class="pace-chip pace-${active.pace}">${esc(active.paceLabel)}</span>
            </div>
            <span class="msd-sub">${esc(active.playersLabel)} · ${mapLabel}</span>
          </div>
        </div>
        <div class="msd-facts">
          <div><small>Qué cambia</small><strong>${esc(active.twist)}</strong></div>
          <div><small>Cuánto dura</small><strong class="tabular">${esc(active.duration)}${active.preset.maxRounds ? ` · ${active.preset.maxRounds} rondas` : ''}</strong></div>
          <div><small>Cómo se gana</small><strong>${esc(active.winCondition)}</strong></div>
        </div>
        ${renderProFeaturesStrip(opts.houseRules, true, false)}
        <button type="button" class="btn btn-primary btn-hero msd-play-btn" id="btn-play-picked-mode" data-play-mode="${active.id}">
          ${pxIcon(active.isOnlineOnly ? 'globe' : 'wheat', 20)}
          <span>${active.isOnlineOnly ? `Abrir ${esc(active.name)}` : `Jugar así · ${esc(active.name)}`}</span>
        </button>
      </div>
    </div>
  `;
}

export function renderCharactersModalHtml(opts: {
  map: MapId;
  name: string;
  avatar: AvatarId;
  profile: PlayerProfile;
}): string {
  const selectedAvatarDef = AVATARS.find((a) => a.id === opts.avatar) ?? AVATARS[0];
  return `
    <div class="chars-modal-body">
      <div class="field-group">
        <span class="field-label">Elige el mapa</span>
        <div class="map-picker">
          <button type="button" data-map="valle" aria-pressed="${opts.map === 'valle'}">${pxIcon('barn', 24)} Valle del Agave</button>
          <button type="button" data-map="mexico" aria-pressed="${opts.map === 'mexico'}">${pxIcon('coin', 24)} Barrio del Comal</button>
        </div>
        ${opts.map === 'mexico'
          ? '<p class="barrio-tip">Sorpresas en el buzón y el pregón. Cada 3 adquisiciones ganas $75.</p>'
          : '<p class="barrio-tip">Reúne un grupo de color y mejora tus fincas. Cada nivel te da $10 extra por vuelta.</p>'}
      </div>

      <div class="field-group">
        <label class="field-label" for="modal-input-name">Tu nombre en el pueblo</label>
        <input
          id="modal-input-name"
          class="parchment-input"
          type="text"
          maxlength="${MAX_PLAYER_NAME_LENGTH}"
          placeholder="Ej. Mateo, Elena, Cassiel..."
          value="${esc(opts.name)}"
          autocomplete="nickname"
        />
      </div>

      <div class="selected-villager-banner" style="--p-color:${selectedAvatarDef.color};">
        <div class="svb-stage-wrap">
          <div class="svb-stage-3d" data-preview-avatar="${selectedAvatarDef.id}">${pxPortrait(selectedAvatarDef.id, 64)}</div>
          <span class="svb-drag-hint">Arrastra 3D</span>
        </div>
        <div class="svb-text">
          <div class="svb-title">
            <strong>${esc(selectedAvatarDef.name)}</strong>
            <span class="svb-role">${esc(selectedAvatarDef.title)}</span>
          </div>
          <div class="svb-quote"><b>${esc(selectedAvatarDef.personality)}</b> · “${esc(selectedAvatarDef.quote)}”</div>
          ${selectedAvatarDef.perk ? `<div class="svb-perk">${pxIcon('star', 14)} <b>Ventaja:</b> ${esc(selectedAvatarDef.perk)}</div>` : ''}
        </div>
      </div>

      <div class="avatar-picker-grid">
        ${roster(opts.map).map((a) => {
          const unlocked = isAvatarUnlocked(a, opts.profile);
          return `
          <button
            type="button"
            class="avatar-tile ${a.id === opts.avatar ? 'selected' : ''} ${unlocked ? '' : 'is-locked'}"
            data-avatar="${a.id}"
            style="--p-color:${a.color};"
            aria-label="${esc(a.name)} — ${unlocked ? esc(a.title) : esc(a.unlockHint || 'Bloqueado')}"
            aria-pressed="${a.id === opts.avatar}"
            ${unlocked ? '' : `title="${esc(a.unlockHint || 'Desbloqueable jugando')}" disabled`}
          >
            <span class="at-portrait">${pxPortrait(a.id, 42)}${unlocked ? '' : '<em class="lock-chip" aria-hidden="true">★</em>'}</span>
            <span class="at-name">${esc(a.name)}</span>
            <span class="at-role">${unlocked ? esc(a.title.split(' ')[0]) : `${a.unlockSeeds} sem.`}</span>
          </button>`;
        }).join('')}
      </div>
    </div>
  `;
}
