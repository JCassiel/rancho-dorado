import { AVATARS, MAX_PLAYERS, MIN_PLAYERS } from '../../shared/board';
import { MODE_DESCRIPTIONS } from '../../shared/content';
import type { AvatarId, BotDifficulty, GameConfig, GameMode, GameState } from '../../shared/types';
import { getLevelFromXp } from '../../shared/achievements';
import type { PlayerProfile } from '../progression';

function esc(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface LobbyCallbacks {
  onNameChange: (name: string) => void;
  onAvatarChange: (avatar: AvatarId) => void;
  onTabChange: (tab: 'local' | 'online') => void;
  onModeChange: (mode: GameMode) => void;
  onBotCountChange: (count: number) => void;
  onBotDifficultyChange: (diff: BotDifficulty) => void;
  onStartLocal: () => void;
  onJoinCodeChange: (code: string) => void;
  onCreateRoom: () => void;
  onJoinRoom: () => void;
  onStartGame: () => void;
  onAddBotOnline: () => void;
  onRemoveBotOnline: (botId: string) => void;
  onLeaveRoom: () => void;
  onCopyInvite: () => void;
  onShareInvite: () => void;
  onOpenRules: () => void;
  onOpenAchievements: () => void;
  onOpenTutorial: () => void;
  onToggleMute: () => void;
}

export function renderLobby(
  root: HTMLElement,
  opts: {
    name: string;
    avatar: AvatarId;
    tab: 'local' | 'online';
    selectedMode: GameMode;
    botCount: number;
    botDifficulty: BotDifficulty;
    joinCode: string;
    busy: boolean;
    state: GameState | null;
    myPlayerId: string | null;
    connected: boolean;
    profile: PlayerProfile;
    muted: boolean;
    config?: Partial<GameConfig>;
  },
  cb: LobbyCallbacks,
): void {
  const { state, myPlayerId } = opts;
  const lvl = getLevelFromXp(opts.profile.xp);
  const selectedAvatarDef = AVATARS.find((a) => a.id === opts.avatar) ?? AVATARS[0];

  if (state && state.phase === 'lobby' && myPlayerId) {
    const me = state.players.find((p) => p.id === myPlayerId);
    const canStart = Boolean(me?.isHost && state.players.length >= MIN_PLAYERS);

    root.innerHTML = `
      <main class="lobby-shell">
        <header class="brand-hero">
          <div class="brand-badge">🌻</div>
          <h1>Rancho Dorado</h1>
          <p>Sala de espera · ${state.players.length}/${MAX_PLAYERS} granjeros</p>
        </header>

        <section class="card-panel">
          <div class="invite-box">
            <div style="font-size:0.84rem;font-weight:900;color:var(--ink-muted);">CÓDIGO DE INVITACIÓN</div>
            <div class="invite-code" id="invite-code-display">${esc(state.roomCode)}</div>
            <div class="invite-actions">
              <button class="btn btn-soft btn-sm" id="btn-copy-link">📋 Copiar enlace</button>
              <button class="btn btn-gold btn-sm" id="btn-share-link">📤 Compartir</button>
            </div>
          </div>

          <div class="waiting-list">
            ${state.players
              .map(
                (p) => `
              <div class="waiting-item">
                <div class="left">
                  <span class="emo">${p.emoji}</span>
                  <span>${esc(p.name)} ${p.id === myPlayerId ? '(tú)' : ''} ${p.isHost ? '👑' : ''} ${p.isBot ? '🤖' : ''}</span>
                </div>
                ${
                  p.isBot && me?.isHost
                    ? `<button class="btn btn-soft btn-sm" style="min-height:36px;padding:4px 10px;" data-remove-bot="${p.id}">Quitar</button>`
                    : `<span class="status-dot ${p.connected ? '' : 'off'}" title="${p.connected ? 'Conectado' : 'Desconectado'}"></span>`
                }
              </div>`,
              )
              .join('')}
          </div>

          ${
            me?.isHost && state.players.length < MAX_PLAYERS
              ? `<button class="btn btn-soft btn-sm" id="btn-add-bot-online">🤖 + Añadir Bot Aldeano</button>`
              : ''
          }

          ${
            me?.isHost
              ? `<button class="btn btn-primary" id="btn-start-game" ${canStart ? '' : 'disabled'}>
                  ${canStart ? '🌾 Iniciar Partida 3D' : `Esperando al menos ${MIN_PLAYERS} jugadores...`}
                </button>`
              : `<div class="wait-msg">⏳ Esperando a que el anfitrión inicie la partida...</div>`
          }

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <button class="btn btn-soft btn-sm" id="btn-lobby-rules">❓ Reglas</button>
            <button class="btn btn-soft btn-sm" id="btn-leave-room">🚪 Salir</button>
          </div>
        </section>
      </main>
    `;

    root.querySelector('#btn-copy-link')?.addEventListener('click', cb.onCopyInvite);
    root.querySelector('#btn-share-link')?.addEventListener('click', cb.onShareInvite);
    root.querySelector('#btn-start-game')?.addEventListener('click', cb.onStartGame);
    root.querySelector('#btn-add-bot-online')?.addEventListener('click', cb.onAddBotOnline);
    root.querySelectorAll<HTMLButtonElement>('[data-remove-bot]').forEach((btn) => {
      btn.addEventListener('click', () => cb.onRemoveBotOnline(btn.dataset.removeBot || ''));
    });
    root.querySelector('#btn-lobby-rules')?.addEventListener('click', cb.onOpenRules);
    root.querySelector('#btn-leave-room')?.addEventListener('click', cb.onLeaveRoom);
    return;
  }

  const localModes = MODE_DESCRIPTIONS.filter((m) => !m.isOnlineOnly);

  root.innerHTML = `
    <main class="lobby-shell">
      <div class="profile-bar">
        <div class="profile-info">
          <span class="profile-lvl">Niv. ${lvl.level}</span>
          <div>
            <div style="font-weight:900;font-size:0.95rem;color:var(--wood);">${esc(lvl.title)}</div>
            <div class="xp-bar"><div class="xp-fill" style="width:${lvl.progressPct}%;"></div></div>
          </div>
        </div>
        <div style="display:flex;gap:6px;">
          <button class="icon-btn" id="btn-open-achievements" title="Logros y Misiones">🏆</button>
          <button class="icon-btn" id="btn-open-tutorial" title="Tutorial">💡</button>
          <button class="icon-btn" id="btn-toggle-mute" title="Audio">${opts.muted ? '🔇' : '🔊'}</button>
        </div>
      </div>

      <header class="brand-hero">
        <div class="brand-badge">🌻</div>
        <h1>Rancho Dorado</h1>
        <p>Pueblo 3D cozy de granja, amigos y propiedades</p>
      </header>

      <section class="card-panel">
        <div class="tab-switch">
          <button type="button" class="tab-pill ${opts.tab === 'local' ? 'active' : ''}" id="tab-local">🎮 Jugar Ahora</button>
          <button type="button" class="tab-pill ${opts.tab === 'online' ? 'active' : ''}" id="tab-online">🌐 Online (Sala)</button>
        </div>

        <div>
          <label class="field-label" for="input-name">Tu nombre</label>
          <input
            id="input-name"
            class="text-input"
            type="text"
            maxlength="18"
            placeholder="Ej. Mateo, Elena, Cassiel..."
            value="${esc(opts.name)}"
            autocomplete="nickname"
          />
        </div>

        <div>
          <div class="field-label">Elige tu personaje (12 aldeanos)</div>
          <div class="avatar-grid">
            ${AVATARS.map(
              (a) => `
              <button
                type="button"
                class="avatar-btn ${a.id === opts.avatar ? 'selected' : ''}"
                data-avatar="${a.id}"
                aria-label="${a.name} — ${a.title}"
              >
                <span class="emo">${a.emoji}</span>
                <span class="lbl">${a.name}</span>
              </button>`,
            ).join('')}
          </div>
          <div class="avatar-quote">
            <strong style="color:${selectedAvatarDef.color};">${selectedAvatarDef.symbol} ${selectedAvatarDef.name} (${selectedAvatarDef.title})</strong>
            — “${esc(selectedAvatarDef.quote)}”
          </div>
        </div>

        ${
          opts.tab === 'local'
            ? `
          <div>
            <div class="field-label">Modo de juego</div>
            <div class="mode-grid">
              ${localModes
                .map(
                  (m) => `
                <button type="button" class="mode-btn ${m.id === opts.selectedMode ? 'selected' : ''}" data-mode="${m.id}">
                  <span class="m-icon">${m.icon}</span>
                  <span class="m-name">${m.name}</span>
                  <span class="m-desc">${m.short}</span>
                </button>`,
                )
                .join('')}
            </div>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <div>
              <label class="field-label" for="sel-bots">Rivales IA</label>
              <select id="sel-bots" class="text-input" style="min-height:46px;font-size:0.95rem;">
                ${[1, 2, 3, 4, 5]
                  .map((n) => `<option value="${n}" ${n === opts.botCount ? 'selected' : ''}>${n} bot${n > 1 ? 's' : ''}</option>`)
                  .join('')}
              </select>
            </div>
            <div>
              <label class="field-label" for="sel-diff">Dificultad</label>
              <select id="sel-diff" class="text-input" style="min-height:46px;font-size:0.95rem;">
                <option value="easy" ${opts.botDifficulty === 'easy' ? 'selected' : ''}>Tranquilo</option>
                <option value="medium" ${opts.botDifficulty === 'medium' ? 'selected' : ''}>Equilibrado</option>
                <option value="hard" ${opts.botDifficulty === 'hard' ? 'selected' : ''}>Experto</option>
              </select>
            </div>
          </div>

          <button class="btn btn-primary" id="btn-start-local" style="font-size:1.15rem;">
            🌾 ¡Entrar al Valle 3D!
          </button>
        `
            : `
          <button class="btn btn-primary" id="btn-create-room" ${opts.busy ? 'disabled' : ''}>
            ${opts.busy ? 'Creando sala...' : '➕ Crear Sala Multijugador'}
          </button>

          <div class="divider-row">O ÚNETE CON CÓDIGO</div>

          <div class="join-row">
            <input
              id="input-join-code"
              class="text-input code-input"
              type="text"
              maxlength="6"
              placeholder="ABCDE"
              value="${esc(opts.joinCode)}"
              autocomplete="off"
            />
            <button class="btn btn-gold" id="btn-join-room" ${opts.busy ? 'disabled' : ''}>Entrar</button>
          </div>
        `
        }

        <button class="btn btn-soft btn-sm" id="btn-lobby-rules">❓ ¿Cómo se juega?</button>
      </section>
    </main>
  `;

  root.querySelector('#tab-local')?.addEventListener('click', () => cb.onTabChange('local'));
  root.querySelector('#tab-online')?.addEventListener('click', () => cb.onTabChange('online'));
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
  root.querySelector('#btn-start-local')?.addEventListener('click', cb.onStartLocal);
  root.querySelector('#btn-create-room')?.addEventListener('click', cb.onCreateRoom);
  root.querySelector('#btn-join-room')?.addEventListener('click', cb.onJoinRoom);
  root.querySelector('#btn-lobby-rules')?.addEventListener('click', cb.onOpenRules);
  root.querySelector('#btn-open-achievements')?.addEventListener('click', cb.onOpenAchievements);
  root.querySelector('#btn-open-tutorial')?.addEventListener('click', cb.onOpenTutorial);
  root.querySelector('#btn-toggle-mute')?.addEventListener('click', cb.onToggleMute);
}
