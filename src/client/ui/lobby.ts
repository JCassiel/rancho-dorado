import { AVATARS, MAP_CATALOG, getAvatarGender, roster, MAX_PLAYER_NAME_LENGTH, MAX_PLAYERS, MIN_PLAYERS } from '../../shared/board';
import { MODE_DESCRIPTIONS, MODE_GROUPS, PRO_FEATURE_TOGGLES } from '../../shared/content';
import type { AvatarId, MapId, BotDifficulty, GameConfig, GameMode, GameState, HouseRules } from '../../shared/types';
import { getDailyMissions, getLevelFromXp, getWeeklyMissions, getWeekKey } from '../../shared/achievements';
import { SEASON_PASS_TIERS } from '../../shared/cosmetics';
import { getDailySeedString } from '../../shared/rng';
import { isAvatarUnlocked, type PlayerProfile } from '../progression';
import { getModeIconName, pxIcon, pxPortrait } from './pixelArt';
import { renderVillageBackdropHtml } from './villageBackdrop';
import {
  createInitialMenuFlow,
  renderMenuFlowHtml,
  type MenuFlowState,
  type MenuStep,
  type PlayBranch,
} from './menuFlow';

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

export function renderHouseRulesBox(rules: HouseRules | undefined, editable: boolean, turnTimerSec: number | null = null): string {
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
  onOpenFriendsHere?: () => void;
  onOpenCharacters?: () => void;
  onOpenNavHome?: () => void;
  onOpenAlbum?: () => void;
  onOpenAccount?: () => void;
  onOpenProfile?: () => void;
  onOpenLeaderboard?: () => void;
  onOpenPlaza?: () => void;
  onCreateOnline?: () => void;
  onJoinOnlineCode?: () => void;
  onOpenShop?: () => void;
  onClaimDailyMission?: (id: string, xp: number, seeds: number) => void;
  onClaimWeeklyMission?: (id: string, xp: number, seeds: number) => void;
  onSharedPlayerName?: (index: number, name: string) => void;
  onSharedPlayerAvatar?: (index: number, avatar: AvatarId) => void;
  onToggleMute: () => void;
  // Chained menu flow callbacks
  onMfGoStep?: (step: MenuStep) => void;
  onMfBack?: () => void;
  onMfSelectBranch?: (branch: PlayBranch) => void;
  onMfSelectOnlineJoin?: () => void;
  onMfGenderFilter?: (filter: AvatarGenderFilter) => void;
  onMfToggleCompare?: (avatarId: AvatarId) => void;
  onMfSetCompareOpen?: (open: boolean) => void;
  onMfPickChar?: (avatarId: AvatarId) => void;
  onMfCharNext?: () => void;
  onMfLocalCount?: (count: number) => void;
  onMfLocalBots?: (bots: number) => void;
  onMfLocalCountNext?: () => void;
  onMfLocalTab?: (index: number) => void;
  onMfFocusMap?: (map: MapId) => void;
  onMfMapNext?: () => void;
  onMfRuleMode?: (mode: GameMode) => void;
  onMfRounds?: (rounds: number | null | 'auto') => void;
  onMfOnlineVis?: (isPublic: boolean) => void;
  onMfOnlineMax?: (maxPlayers: number) => void;
  onMfProDrawer?: (open: boolean) => void;
  onMfRulesNext?: () => void;
  onMfLaunch?: () => void;
  onOpenMissions?: () => void;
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
    sharedHumanCount?: number;
    sharedBotCount?: number;
    sharedPlayers?: Array<{ name: string; avatar: AvatarId }>;
    savedRound?: number;
    savedMap?: MapId;
    botCount: number;
    botDifficulty: BotDifficulty;
    houseRules?: HouseRules;
    turnTimerSec?: number | null;
    joinCode: string;
    onlineRoomIsPublic?: boolean;
    onlineMaxPlayers?: number;
    onlineInitialBots?: number;
    busy: boolean;
    state: GameState | null;
    myPlayerId: string | null;
    isSpectator?: boolean;
    connected: boolean;
    profile: PlayerProfile;
    accountName?: string | null;
    muted: boolean;
    config?: Partial<GameConfig>;
    menuFlow?: MenuFlowState;
  },
  cb: LobbyCallbacks,
): void {
  const { state, myPlayerId } = opts;
  void getLevelFromXp;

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
              <p>${state.config.map==='mexico'?'Barrio del Comal':state.config.map==='costa'?'Puerto Brisa':'Valle del Agave'} · ${state.players.length}/${MAX_PLAYERS} vecinos${state.spectatorCount ? ` · ${state.spectatorCount} viendo` : ''}</p>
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

            ${me?.isHost ? `
              <div class="room-live-cfg">
                <div class="field-group">
                  <label class="field-label" for="room-map">Mapa</label>
                  <select class="parchment-select" id="room-map">
                    <option value="valle" ${state.config.map === 'valle' ? 'selected' : ''}>Valle del Agave</option>
                    <option value="mexico" ${state.config.map === 'mexico' ? 'selected' : ''}>Barrio del Comal</option>
                    <option value="costa" ${state.config.map === 'costa' ? 'selected' : ''}>Puerto Brisa</option>
                  </select>
                </div>
                <div class="field-group">
                  <label class="field-label" for="room-mode">Modo</label>
                  <select class="parchment-select" id="room-mode">
                    ${MODE_DESCRIPTIONS.map((m) =>
                      `<option value="${m.id}" ${m.id === state.config.mode ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}
                  </select>
                </div>
                <div class="field-group">
                  <label class="field-label" for="room-rounds">Rondas</label>
                  <select class="parchment-select" id="room-rounds">
                    ${Array.from(new Set([12, 20, 30, state.config.maxRounds, null])).map(n =>
                      `<option value="${n ?? 0}" ${n === state.config.maxRounds ? 'selected' : ''}>${n ? n + ' rondas' : 'Sin límite'}</option>`).join('')}
                  </select>
                </div>
              </div>
            ` : `
              <div class="field-group">
                <span class="deal-note">
                  ${state.config.map === 'mexico' ? 'Barrio del Comal' : state.config.map === 'costa' ? 'Puerto Brisa' : 'Valle del Agave'} ·
                  ${esc(MODE_DESCRIPTIONS.find((m) => m.id === state.config.mode)?.name ?? state.config.mode)} ·
                  ${state.config.maxRounds ? state.config.maxRounds + ' rondas' : 'Sin límite'}
                </span>
              </div>
            `}
            ${renderProFeaturesStrip(state.config.houseRules, Boolean(me?.isHost), false)}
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
                      <span>${canStart ? (state.config.map === 'mexico' ? 'Iniciar en el Barrio' : state.config.map === 'costa' ? 'Iniciar en el Puerto' : 'Iniciar en el Valle') : `Esperando al menos ${MIN_PLAYERS} vecinos...`}</span>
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
    root.querySelector('#room-map')?.addEventListener('change', (e) => {
      const val = (e.target as HTMLSelectElement).value as MapId;
      cb.onMapChange(val === 'mexico' || val === 'costa' ? val : 'valle');
    });
    root.querySelector('#room-mode')?.addEventListener('change', (e) =>
      cb.onModeChange((e.target as HTMLSelectElement).value as GameMode));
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

  const dailyClaimable = getDailyMissions(getDailySeedString()).filter(
    (m) => (opts.profile.dailyMissions.progress[m.id] ?? 0) >= m.target && !opts.profile.dailyMissions.claimed.includes(m.id),
  ).length;
  const weeklyClaimable = getWeeklyMissions(getWeekKey()).filter(
    (m) => ((opts.profile.weeklyMissions?.progress[m.id] ?? 0) >= m.target) && !(opts.profile.weeklyMissions?.claimed ?? []).includes(m.id),
  ).length;
  const claimableCount = dailyClaimable + weeklyClaimable;
  const seasonXp = opts.profile.seasonXp ?? 0;
  const passClaimed = new Set(opts.profile.seasonPassClaimed ?? []);
  const passClaimableCount = SEASON_PASS_TIERS.filter(
    (tier) => seasonXp >= tier.xpRequired && !passClaimed.has(tier.level),
  ).length;
  const flow = opts.menuFlow ?? createInitialMenuFlow(opts.map);

  root.innerHTML = renderMenuFlowHtml({
    map: opts.map,
    name: opts.name,
    avatar: opts.avatar,
    selectedMode: opts.selectedMode,
    sharedHumanCount: opts.sharedHumanCount ?? 2,
    sharedBotCount: opts.sharedBotCount ?? 0,
    sharedPlayers: opts.sharedPlayers ?? [],
    savedRound: opts.savedRound,
    botCount: opts.botCount,
    botDifficulty: opts.botDifficulty,
    houseRules: opts.houseRules,
    turnTimerSec: opts.turnTimerSec,
    joinCode: opts.joinCode,
    onlineRoomIsPublic: opts.onlineRoomIsPublic ?? false,
    onlineMaxPlayers: opts.onlineMaxPlayers ?? 6,
    onlineInitialBots: opts.onlineInitialBots ?? 0,
    busy: opts.busy,
    profile: opts.profile,
    muted: opts.muted,
    claimableCount,
    passClaimableCount,
    flow,
  });

  // Top bar & side dock
  root.querySelector('#btn-toggle-mute')?.addEventListener('click', cb.onToggleMute);
  root.querySelector('#btn-lobby-rules')?.addEventListener('click', cb.onOpenRules);
  root.querySelector('#btn-home-settings')?.addEventListener('click', () => cb.onOpenSettings?.());
  root.querySelector('#btn-mf-back')?.addEventListener('click', () => cb.onMfBack?.());
  root.querySelectorAll<HTMLButtonElement>('[data-mf-jump]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.mfJump as MenuStep | undefined;
      if (target) cb.onMfGoStep?.(target);
    });
  });

  root.querySelector('#dock-profile')?.addEventListener('click', () => (cb.onOpenProfile ?? cb.onOpenAchievements)());
  root.querySelector('#dock-shop')?.addEventListener('click', () => cb.onOpenShop?.());
  root.querySelector('#dock-missions')?.addEventListener('click', () => (cb.onOpenMissions ?? cb.onOpenProfile ?? cb.onOpenAchievements)());
  root.querySelector('#dock-album')?.addEventListener('click', () => cb.onOpenAlbum?.());
  root.querySelector('#dock-leaderboard')?.addEventListener('click', () => cb.onOpenLeaderboard?.());

  // Step 1: Title
  root.querySelector('#btn-mf-play')?.addEventListener('click', () => cb.onMfGoStep?.('mode'));

  // Step 2: Mode branches
  root.querySelectorAll<HTMLButtonElement>('[data-mf-branch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const b = btn.dataset.mfBranch as PlayBranch | undefined;
      if (b) cb.onMfSelectBranch?.(b);
    });
  });
  root.querySelector('#btn-mf-online-join')?.addEventListener('click', (e) => {
    e.stopPropagation();
    cb.onMfSelectOnlineJoin?.();
  });
  root.querySelector('#btn-open-plaza')?.addEventListener('click', (e) => {
    e.stopPropagation();
    cb.onOpenPlaza?.();
  });

  // Step 3: Character (local count & pick + solo/online)
  root.querySelectorAll<HTMLButtonElement>('[data-mf-local-count]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const n = Number(btn.dataset.mfLocalCount);
      if (n >= 2 && n <= 6) cb.onMfLocalCount?.(n);
    });
  });
  root.querySelectorAll<HTMLButtonElement>('[data-mf-local-bots]').forEach((btn) => {
    btn.addEventListener('click', () => cb.onMfLocalBots?.(Number(btn.dataset.mfLocalBots) || 0));
  });
  root.querySelector('#btn-mf-local-count-next')?.addEventListener('click', () => cb.onMfLocalCountNext?.());
  root.querySelectorAll<HTMLButtonElement>('[data-mf-local-tab]').forEach((btn) => {
    btn.addEventListener('click', () => cb.onMfLocalTab?.(Number(btn.dataset.mfLocalTab) || 0));
  });
  root.querySelectorAll<HTMLButtonElement>('[data-mf-gender]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const f = btn.dataset.mfGender as AvatarGenderFilter | undefined;
      if (f) cb.onMfGenderFilter?.(f);
    });
  });
  root.querySelectorAll<HTMLButtonElement>('[data-mf-char]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.mfChar as AvatarId | undefined;
      if (id) cb.onMfPickChar?.(id);
    });
  });
  root.querySelectorAll<HTMLButtonElement>('[data-mf-compare]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.dataset.mfCompare as AvatarId | undefined;
      if (id) cb.onMfToggleCompare?.(id);
    });
  });
  root.querySelector('#btn-mf-compare-open')?.addEventListener('click', () => cb.onMfSetCompareOpen?.(true));
  root.querySelector('#btn-mf-compare-close')?.addEventListener('click', () => cb.onMfSetCompareOpen?.(false));
  root.querySelector<HTMLInputElement>('#mf-player-name')?.addEventListener('input', (e) => {
    const val = (e.target as HTMLInputElement).value;
    if (flow.playBranch === 'local') {
      cb.onSharedPlayerName?.(flow.localPickerIndex, val);
    } else {
      cb.onNameChange(val);
    }
  });
  root.querySelector<HTMLInputElement>('#mf-join-code')?.addEventListener('input', (e) => {
    const cleaned = (e.target as HTMLInputElement).value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    (e.target as HTMLInputElement).value = cleaned;
    cb.onJoinCodeChange(cleaned);
  });
  root.querySelector('#btn-mf-char-next')?.addEventListener('click', () => cb.onMfCharNext?.());

  // Step 4: Map
  root.querySelectorAll<HTMLButtonElement>('[data-mf-map]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = btn.dataset.mfMap as MapId | undefined;
      if (m === 'valle' || m === 'mexico' || m === 'costa') cb.onMfFocusMap?.(m);
    });
  });
  root.querySelector('#btn-mf-map-next')?.addEventListener('click', () => cb.onMfMapNext?.());

  // Step 5: Rules
  const modeButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-mf-rule-mode]:not(:disabled)'));
  const stepMode = (delta: number) => {
    if (!modeButtons.length) return;
    const cur = Math.max(0, modeButtons.findIndex((b) => b.classList.contains('is-selected')));
    const nextBtn = modeButtons[(cur + delta + modeButtons.length) % modeButtons.length];
    const nextId = nextBtn?.dataset.mfRuleMode as GameMode | undefined;
    if (nextId) cb.onMfRuleMode?.(nextId);
  };
  root.querySelectorAll<HTMLButtonElement>('[data-mf-rule-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = btn.dataset.mfRuleMode as GameMode | undefined;
      if (m) cb.onMfRuleMode?.(m);
    });
  });
  root.querySelector('#btn-mf-mode-prev')?.addEventListener('click', () => stepMode(-1));
  root.querySelector('#btn-mf-mode-next')?.addEventListener('click', () => stepMode(1));
  root.querySelectorAll<HTMLButtonElement>('[data-mf-mode-dot]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = btn.dataset.mfModeDot as GameMode | undefined;
      if (m) cb.onMfRuleMode?.(m);
    });
  });
  root.querySelectorAll<HTMLButtonElement>('[data-mf-rounds]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const raw = btn.dataset.mfRounds;
      if (raw === 'auto') cb.onMfRounds?.('auto');
      else cb.onMfRounds?.(Number(raw) || null);
    });
  });
  root.querySelectorAll<HTMLButtonElement>('[data-mf-bots]').forEach((btn) => {
    btn.addEventListener('click', () => {
      cb.onBotCountChange(Number(btn.dataset.mfBots) || 1);
      cb.onMfGoStep?.('rules');
    });
  });
  root.querySelectorAll<HTMLButtonElement>('[data-mf-diff]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const d = btn.dataset.mfDiff as BotDifficulty | undefined;
      if (d) {
        cb.onBotDifficultyChange(d);
        cb.onMfGoStep?.('rules');
      }
    });
  });
  root.querySelectorAll<HTMLButtonElement>('[data-mf-online-vis]').forEach((btn) => {
    btn.addEventListener('click', () => cb.onMfOnlineVis?.(btn.dataset.mfOnlineVis === 'public'));
  });
  root.querySelectorAll<HTMLButtonElement>('[data-mf-online-max]').forEach((btn) => {
    btn.addEventListener('click', () => cb.onMfOnlineMax?.(Number(btn.dataset.mfOnlineMax) || 6));
  });
  root.querySelectorAll<HTMLInputElement>('[data-pro-rule]').forEach((input) => {
    input.addEventListener('change', () => {
      const key = input.dataset.proRule as keyof HouseRules;
      if (key) cb.onHouseRulesChange({ [key]: input.checked });
    });
  });
  root.querySelector('#btn-mf-pro-drawer')?.addEventListener('click', () => cb.onMfProDrawer?.(true));
  root.querySelector('#btn-mf-pro-close')?.addEventListener('click', () => cb.onMfProDrawer?.(false));
  root.querySelector('#btn-mf-rules-next')?.addEventListener('click', () => cb.onMfRulesNext?.());

  // Step 6: Summary Launch
  root.querySelector('#btn-mf-launch')?.addEventListener('click', () => cb.onMfLaunch?.());
}

export type LobbyNavTab = 'home' | 'modes' | 'plaza' | 'profile' | 'shop';

export function renderLobbyNavHtml(active: LobbyNavTab, claimableCount = 0, passClaimableCount = 0): string {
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
      <button type="button" class="lbn-item ${active === 'plaza' ? 'active' : ''}" id="nav-plaza" aria-current="${active === 'plaza' ? 'page' : 'false'}">
        ${pxIcon('globe', 20)}
        <span>Plaza</span>
      </button>
      <button type="button" class="lbn-item ${active === 'profile' ? 'active' : ''}" id="nav-profile" aria-current="${active === 'profile' ? 'page' : 'false'}">
        <span class="lbn-ico-wrap">
          ${pxIcon('trophy', 20)}
          ${claimableCount > 0 ? `<em class="nav-badge tabular" aria-label="${claimableCount} misiones listas para reclamar">${claimableCount}</em>` : ''}
        </span>
        <span>Perfil</span>
      </button>
      <button type="button" class="lbn-item ${active === 'shop' ? 'active' : ''}" id="nav-shop" aria-current="${active === 'shop' ? 'page' : 'false'}">
        <span class="lbn-ico-wrap">
          ${pxIcon('gift', 20)}
          ${passClaimableCount > 0 ? `<em class="nav-badge tabular" aria-label="${passClaimableCount} recompensas del pase listas">${passClaimableCount}</em>` : ''}
        </span>
        <span>Tienda</span>
      </button>
    </nav>
  `;
}

export function renderModePickerModalHtml(opts: {
  selectedMode: GameMode;
  shared: boolean;
  map: MapId;
  houseRules?: HouseRules;
  botCount?: number;
  botDifficulty?: BotDifficulty;
  turnTimerSec?: number | null;
  playerName?: string;
  customOpen?: boolean;
}): string {
  const availableModes = opts.shared
    ? MODE_DESCRIPTIONS.filter((m) => m.id !== 'solo_bots')
    : MODE_DESCRIPTIONS;
  const active = availableModes.find((m) => m.id === opts.selectedMode) ?? availableModes[0];
  const mapLabel = opts.map === 'mexico' ? 'Barrio del Comal' : 'Valle del Agave';
  const botCount = opts.botCount ?? 3;
  const botDifficulty = opts.botDifficulty ?? 'medium';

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
        ${!active.isOnlineOnly ? `
          <details class="mode-custom-box" ${opts.customOpen ? 'open' : ''}>
            <summary>
              <span class="pfb-sum-title">${pxIcon('gear', 15)} <strong>Personalizar partida</strong></span>
              <small>${esc(mapLabel)} · ${opts.shared ? 'Pasar el móvil' : `${botCount} IA`}</small>
            </summary>
            <div class="pfb-body">
              <div class="map-picker">
                <button type="button" data-mode-map="valle" aria-pressed="${opts.map === 'valle'}">${pxIcon('barn', 20)} Valle del Agave</button>
                <button type="button" data-mode-map="mexico" aria-pressed="${opts.map === 'mexico'}">${pxIcon('coin', 20)} Barrio del Comal</button>
              </div>
              <button type="button" class="btn btn-parchment btn-compact" id="btn-mode-open-chars">
                ${pxIcon('users', 16)} <span>Personaje y nombre${opts.playerName ? ` · ${esc(opts.playerName)}` : ''}</span>
              </button>
              <label class="setting-toggle"><input type="checkbox" id="mode-shared" ${opts.shared ? 'checked' : ''} /> Con amigos aquí (pasando el cel)</label>
              <div class="two-col-fields">
                <div class="field-group">
                  <label class="field-label" for="mode-sel-bots">${opts.shared ? 'Acompañantes' : 'Vecinos IA'}</label>
                  <select id="mode-sel-bots" class="parchment-select">
                    ${(active.id === 'teams' ? [3, 5] : [1, 2, 3, 4, 5])
                      .map((n) => `<option value="${n}" ${n === botCount ? 'selected' : ''}>${n} vecino${n > 1 ? 's' : ''}</option>`)
                      .join('')}
                  </select>
                </div>
                <div class="field-group" ${opts.shared ? 'style="display:none"' : ''}>
                  <label class="field-label" for="mode-sel-diff">Dificultad IA</label>
                  <select id="mode-sel-diff" class="parchment-select">
                    <option value="easy" ${botDifficulty === 'easy' ? 'selected' : ''}>Tranquilo</option>
                    <option value="medium" ${botDifficulty === 'medium' ? 'selected' : ''}>Equilibrado</option>
                    <option value="hard" ${botDifficulty === 'hard' ? 'selected' : ''}>Experto</option>
                  </select>
                </div>
              </div>
              ${renderHouseRulesBox(opts.houseRules, true, opts.turnTimerSec ?? null)}
            </div>
          </details>
        ` : ''}
        <button type="button" class="btn btn-primary btn-hero msd-play-btn" id="btn-play-picked-mode" data-play-mode="${active.id}">
          ${pxIcon(active.isOnlineOnly ? 'globe' : 'wheat', 20)}
          <span>${active.isOnlineOnly ? `Abrir ${esc(active.name)}` : `Jugar así · ${esc(active.name)}`}</span>
        </button>
      </div>
    </div>
  `;
}

export type AvatarGenderFilter = 'all' | 'mujer' | 'hombre';

function genderCount(list: typeof AVATARS) {
  let mujer = 0;
  let hombre = 0;
  for (const a of list) {
    if (getAvatarGender(a) === 'mujer') mujer++;
    else hombre++;
  }
  return { all: list.length, mujer, hombre };
}

function renderGenderTabs(active: AvatarGenderFilter, counts: { all: number; mujer: number; hombre: number }, attr: string): string {
  return `
    <div class="char-gender-tabs" role="tablist" aria-label="Filtrar personajes por género">
      <button type="button" role="tab" class="char-gender-tab ${active === 'all' ? 'active' : ''}" ${attr}="all" aria-selected="${active === 'all'}">Todos (${counts.all})</button>
      <button type="button" role="tab" class="char-gender-tab ${active === 'mujer' ? 'active' : ''}" ${attr}="mujer" aria-selected="${active === 'mujer'}">Mujer (${counts.mujer})</button>
      <button type="button" role="tab" class="char-gender-tab ${active === 'hombre' ? 'active' : ''}" ${attr}="hombre" aria-selected="${active === 'hombre'}">Hombre (${counts.hombre})</button>
    </div>
  `;
}

export function renderCharactersModalHtml(opts: {
  map: MapId;
  name: string;
  avatar: AvatarId;
  profile: PlayerProfile;
  genderFilter?: AvatarGenderFilter;
  compareIds?: AvatarId[];
}): string {
  const selectedAvatarDef = AVATARS.find((a) => a.id === opts.avatar) ?? AVATARS[0];
  const fullRoster = roster(opts.map);
  const counts = genderCount(fullRoster);
  const filter: AvatarGenderFilter = opts.genderFilter ?? 'all';
  const compareIds = (opts.compareIds ?? []).filter((id) => fullRoster.some((a) => a.id === id));
  const compareDefs = compareIds
    .map((id) => fullRoster.find((a) => a.id === id))
    .filter((a): a is (typeof fullRoster)[number] => Boolean(a));
  const filteredRoster = filter === 'all'
    ? fullRoster
    : fullRoster.filter((a) => getAvatarGender(a) === filter);

  const renderCard = (a: (typeof fullRoster)[number]) => {
    const unlocked = isAvatarUnlocked(a, opts.profile);
    const isSelected = a.id === opts.avatar;
    const isCompared = compareIds.includes(a.id);
    const gLabel = getAvatarGender(a) === 'mujer' ? 'Mujer' : 'Hombre';
    return `
      <div class="avatar-card ${isSelected ? 'selected' : ''} ${isCompared ? 'is-compared' : ''} ${unlocked ? '' : 'is-locked'}" style="--p-color:${a.color};">
        <button
          type="button"
          class="avatar-tile ${isSelected ? 'selected' : ''} ${unlocked ? '' : 'is-locked'}"
          data-avatar="${a.id}"
          aria-label="${esc(a.name)} — ${gLabel} — ${unlocked ? esc(a.title) : esc(a.unlockHint || 'Bloqueado')}"
          aria-pressed="${isSelected}"
          ${unlocked ? '' : `title="${esc(a.unlockHint || 'Desbloqueable jugando')}" disabled`}
        >
          <span class="at-portrait">${pxPortrait(a.id, 56)}${unlocked ? '' : '<em class="lock-chip" aria-hidden="true">★</em>'}</span>
          <span class="at-name">${esc(a.name)}</span>
          <span class="at-trait">${esc(a.personality)}</span>
          <span class="at-role">${unlocked ? esc(a.perk ? a.perk.replace(/\.$/, '') : a.title) : `Desbloquea con ${a.unlockSeeds} sem.`}</span>
        </button>
        <button
          type="button"
          class="avatar-compare-toggle ${isCompared ? 'active' : ''}"
          data-compare-avatar="${a.id}"
          aria-pressed="${isCompared}"
          title="Comparar ${esc(a.name)}"
        >${isCompared ? '✓ Comparando' : '+ Comparar'}</button>
      </div>
    `;
  };

  const comparePanelHtml = compareDefs.length >= 1 ? `
    <section class="char-compare-panel" aria-label="Comparación de personajes">
      <div class="char-compare-head">
        <strong>Comparación (${compareDefs.length})</strong>
        <span class="char-compare-hint">${compareDefs.length < 2 ? 'Elige otro personaje con “+ Comparar” para verlos lado a lado.' : 'Lado a lado antes de elegir.'}</span>
        <button type="button" class="char-compare-clear" data-compare-clear="1">Limpiar</button>
      </div>
      <div class="char-compare-grid" style="--cmp-count:${Math.min(4, Math.max(2, compareDefs.length))};">
        ${compareDefs.map((c) => {
          const unlocked = isAvatarUnlocked(c, opts.profile);
          const isSel = c.id === opts.avatar;
          return `
            <article class="char-compare-card ${isSel ? 'selected' : ''}" style="--p-color:${c.color};">
              <div class="cmp-portrait">${pxPortrait(c.id, 60)}</div>
              <div class="cmp-name">${esc(c.name)}</div>
              <div class="cmp-meta">${getAvatarGender(c) === 'mujer' ? 'Mujer' : 'Hombre'} · ${esc(c.title)}</div>
              <div class="cmp-line"><b>Estilo:</b> ${esc(c.personality)}</div>
              <div class="cmp-line"><b>Ventaja:</b> ${esc(c.perk ?? 'Equilibrado')}</div>
              <div class="cmp-actions">
                <button type="button" class="cmp-pick-btn" data-avatar="${c.id}" ${unlocked ? '' : 'disabled'}>${isSel ? 'Elegido' : unlocked ? 'Elegir' : `${c.unlockSeeds} sem.`}</button>
                <button type="button" class="cmp-remove-btn" data-compare-avatar="${c.id}" aria-label="Quitar ${esc(c.name)} de la comparación">×</button>
              </div>
            </article>
          `;
        }).join('')}
      </div>
    </section>
  ` : '';

  const gridHtml = filter === 'all'
    ? (() => {
        const women = filteredRoster.filter((a) => getAvatarGender(a) === 'mujer');
        const men = filteredRoster.filter((a) => getAvatarGender(a) === 'hombre');
        return `
          <div class="char-gender-section">
            <h3 class="char-gender-heading">Mujer <span>(${women.length})</span></h3>
            <div class="avatar-picker-grid">${women.map(renderCard).join('')}</div>
          </div>
          <div class="char-gender-section">
            <h3 class="char-gender-heading">Hombre <span>(${men.length})</span></h3>
            <div class="avatar-picker-grid">${men.map(renderCard).join('')}</div>
          </div>
        `;
      })()
    : `<div class="avatar-picker-grid">${filteredRoster.map(renderCard).join('')}</div>`;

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
            <span class="svb-role">${getAvatarGender(selectedAvatarDef) === 'mujer' ? 'Mujer' : 'Hombre'} · ${esc(selectedAvatarDef.title)}</span>
          </div>
          <div class="svb-quote"><b>${esc(selectedAvatarDef.personality)}</b> · “${esc(selectedAvatarDef.quote)}”</div>
          ${selectedAvatarDef.perk ? `<div class="svb-perk">${pxIcon('star', 14)} <b>Ventaja:</b> ${esc(selectedAvatarDef.perk)}</div>` : ''}
        </div>
      </div>

      ${comparePanelHtml}

      ${renderGenderTabs(filter, counts, 'data-gender-tab')}

      ${gridHtml}
    </div>
  `;
}

export function renderFriendsHereModalHtml(opts: {
  map: MapId;
  humanCount: number;
  botCount: number;
  players: Array<{ name: string; avatar: AvatarId }>;
  profile: PlayerProfile;
  selectedMode: GameMode;
  genderFilter?: AvatarGenderFilter;
}): string {
  const mapRoster = roster(opts.map);
  const unlockedRoster = mapRoster.filter((a) => isAvatarUnlocked(a, opts.profile));
  const pool = unlockedRoster.length >= 2 ? unlockedRoster : mapRoster;
  const counts = genderCount(pool);
  const filter: AvatarGenderFilter = opts.genderFilter ?? 'all';
  const visiblePool = filter === 'all' ? pool : pool.filter((a) => getAvatarGender(a) === filter);
  const maxBots = Math.max(0, MAX_PLAYERS - opts.humanCount);
  const safeBotCount = Math.min(Math.max(0, opts.botCount), maxBots);
  const activeMode = MODE_DESCRIPTIONS.find((m) => m.id === opts.selectedMode && !m.isOnlineOnly && m.id !== 'solo_bots')
    ?? MODE_DESCRIPTIONS.find((m) => m.id === 'classic')
    ?? MODE_DESCRIPTIONS[0];

  const rows = Array.from({ length: opts.humanCount }, (_, i) => {
    const entry = opts.players[i];
    const fallbackDef = pool[i % pool.length] ?? mapRoster[i % mapRoster.length];
    const avDef = mapRoster.find((a) => a.id === entry?.avatar) ?? fallbackDef;
    const playerName = entry?.name ?? '';
    return `
      <div class="fh-player-card" style="--p-color:${avDef.color};">
        <div class="fh-player-head">
          <span class="fh-player-badge" style="background:${avDef.color};">${i + 1}</span>
          <input
            type="text"
            class="parchment-input fh-name-input"
            data-fh-name="${i}"
            maxlength="${MAX_PLAYER_NAME_LENGTH}"
            placeholder="Jugador ${i + 1}"
            value="${esc(playerName)}"
            aria-label="Nombre del jugador ${i + 1}"
            autocomplete="off"
          />
          <span class="fh-picked-name" title="${esc(avDef.perk ?? avDef.personality)}">${esc(avDef.name)}</span>
        </div>
        <div class="fh-avatar-row" role="group" aria-label="Personaje del jugador ${i + 1}">
          ${visiblePool.map((a) => {
            const isSel = a.id === avDef.id;
            const takenByOther = opts.players.slice(0, opts.humanCount).some((p, pi) => pi !== i && p.avatar === a.id);
            return `
              <button
                type="button"
                class="fh-avatar-btn ${isSel ? 'selected' : ''} ${takenByOther ? 'taken' : ''}"
                data-fh-avatar="${i}:${a.id}"
                style="--p-color:${a.color};"
                aria-label="${esc(a.name)} — ${getAvatarGender(a) === 'mujer' ? 'Mujer' : 'Hombre'}${takenByOther ? ' (en uso, toca para cambiar)' : ''}"
                aria-pressed="${isSel}"
                title="${esc(a.name)} · ${esc(a.personality)}"
              >
                ${pxPortrait(a.id, 38)}
                <span class="fh-av-mini">${esc(a.name.split(' ')[0])}</span>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }).join('');

  const fhMapLabel = opts.map === 'mexico' ? 'Barrio del Comal' : 'Valle del Agave';

  return `
    <div class="fh-modal">
      <section class="fh-step">
        <h3 class="fh-step-title">Mapa</h3>
        ${renderRichMapSelectorHtml(opts.map, 'data-fh-map')}
      </section>

      <section class="fh-step">
        <h3 class="fh-step-title">1. ¿Cuántos juegan aquí?</h3>
        <div class="fh-count-row" role="group" aria-label="Número de jugadores">
          ${[2, 3, 4, 5, 6].map((n) => `
            <button
              type="button"
              class="fh-count-btn ${opts.humanCount === n ? 'selected' : ''}"
              data-fh-count="${n}"
              aria-pressed="${opts.humanCount === n}"
            >${n}</button>
          `).join('')}
        </div>
      </section>

      <section class="fh-step">
        <h3 class="fh-step-title">2. Nombres y personajes</h3>
        ${renderGenderTabs(filter, counts, 'data-fh-gender-tab')}
        <div class="fh-players-list">
          ${rows}
        </div>
      </section>

      ${maxBots > 0 ? `
        <section class="fh-step">
          <h3 class="fh-step-title">3. ¿Sumar vecinos IA?</h3>
          <div class="fh-bots-row" role="group" aria-label="Vecinos IA extra">
            ${Array.from({ length: maxBots + 1 }, (_, b) => `
              <button
                type="button"
                class="fh-bot-chip ${safeBotCount === b ? 'selected' : ''}"
                data-fh-bots="${b}"
                aria-pressed="${safeBotCount === b}"
              >${b === 0 ? 'Sin IA' : `+${b} IA`}</button>
            `).join('')}
          </div>
        </section>
      ` : ''}

      <div class="fh-footer">
        <small class="fh-mode-note">${esc(fhMapLabel)} · Modo: <strong>${esc(activeMode.name)}</strong> · Al cambiar de turno verás «Pasa el cel a…»</small>
        <button type="button" class="btn btn-primary btn-hero fh-start-btn" id="btn-start-friends-here">
          ${pxIcon('users', 22)}
          <span>¡A jugar!</span>
        </button>
      </div>
    </div>
  `;
}

/**
 * Lightweight inline SVG miniature board preview for the visual map selector.
 */
export function renderMapPreviewSvg(mapId: MapId): string {
  if (mapId === 'mexico') {
    return `<svg viewBox="0 0 88 56" width="88" height="56" class="map-preview-svg" aria-hidden="true">
      <rect width="88" height="56" rx="8" fill="#f7e3c4"/>
      <rect x="6" y="6" width="76" height="44" rx="5" fill="#d95d39" opacity="0.9"/>
      <rect x="13" y="13" width="62" height="30" rx="3" fill="#f6e7c6"/>
      <circle cx="44" cy="28" r="8" fill="#d95d39"/>
      <circle cx="44" cy="28" r="4" fill="#f4b942"/>
      <rect x="18" y="8" width="10" height="3" rx="1" fill="#f4b942"/>
      <rect x="39" y="8" width="10" height="3" rx="1" fill="#46b37d"/>
      <rect x="60" y="8" width="10" height="3" rx="1" fill="#e86f88"/>
      <rect x="18" y="45" width="10" height="3" rx="1" fill="#3a86ff"/>
      <rect x="39" y="45" width="10" height="3" rx="1" fill="#f4b942"/>
      <rect x="60" y="45" width="10" height="3" rx="1" fill="#9b5ede"/>
    </svg>`;
  }
  if (mapId === 'costa') {
    return `<svg viewBox="0 0 88 56" width="88" height="56" class="map-preview-svg" aria-hidden="true">
      <rect width="88" height="56" rx="8" fill="#d8f3f7"/>
      <rect x="6" y="6" width="76" height="44" rx="5" fill="#0e8aa3"/>
      <rect x="13" y="13" width="62" height="30" rx="3" fill="#4ec5c1"/>
      <path d="M18 32 Q31 24 44 32 T70 32" fill="none" stroke="#fffdf7" stroke-width="2.5" stroke-linecap="round"/>
      <circle cx="44" cy="24" r="6" fill="#ffbe0b"/>
      <rect x="18" y="8" width="10" height="3" rx="1" fill="#ffe66d"/>
      <rect x="39" y="8" width="10" height="3" rx="1" fill="#ff6b6b"/>
      <rect x="60" y="8" width="10" height="3" rx="1" fill="#fffdf7"/>
      <rect x="18" y="45" width="10" height="3" rx="1" fill="#fffdf7"/>
      <rect x="39" y="45" width="10" height="3" rx="1" fill="#ffe66d"/>
      <rect x="60" y="45" width="10" height="3" rx="1" fill="#ff9f1c"/>
    </svg>`;
  }
  return `<svg viewBox="0 0 88 56" width="88" height="56" class="map-preview-svg" aria-hidden="true">
    <rect width="88" height="56" rx="8" fill="#e5f2d9"/>
    <rect x="6" y="6" width="76" height="44" rx="5" fill="#3a7d44"/>
    <rect x="13" y="13" width="62" height="30" rx="3" fill="#a8d57a"/>
    <path d="M26 36 L44 17 L62 36 Z" fill="#2e8b57"/>
    <circle cx="62" cy="20" r="4.5" fill="#ffcf56"/>
    <rect x="18" y="8" width="10" height="3" rx="1" fill="#d9c074"/>
    <rect x="39" y="8" width="10" height="3" rx="1" fill="#f4b942"/>
    <rect x="60" y="8" width="10" height="3" rx="1" fill="#e05a47"/>
    <rect x="18" y="45" width="10" height="3" rx="1" fill="#3a86ff"/>
    <rect x="39" y="45" width="10" height="3" rx="1" fill="#f4b942"/>
    <rect x="60" y="45" width="10" height="3" rx="1" fill="#7c5cbf"/>
  </svg>`;
}

/**
 * Shared visual 3-map selector used across Main Menu, Friends-Here, and Create Online.
 */
export function renderRichMapSelectorHtml(selectedMap: MapId, dataAttr: string): string {
  return `<div class="rich-map-selector" role="group" aria-label="Mapa">
    ${MAP_CATALOG.map((m) => `
      <button
        type="button"
        class="home-map-btn home-map-${m.id} ${selectedMap === m.id ? 'active' : ''}"
        ${dataAttr}="${m.id}"
        aria-pressed="${selectedMap === m.id}"
        style="--map-card-accent:${m.accent}"
      >
        <span class="hmb-preview" aria-hidden="true">${renderMapPreviewSvg(m.id)}</span>
        <span class="hmb-copy">
          <span class="hmb-eyebrow">${esc(m.badge)} · ${esc(m.pace)}</span>
          <strong>${esc(m.name)}</strong>
          <span class="hmb-synopsis">${esc(m.synopsis)}</span>
          <span class="hmb-meta">${esc(m.vibe)} · ${esc(m.players)}</span>
        </span>
      </button>
    `).join('')}
  </div>`;
}
