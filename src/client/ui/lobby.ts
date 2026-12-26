import { AVATARS, MAX_PLAYERS, MIN_PLAYERS } from '../../shared/board';
import type { AvatarId, GameState } from '../../shared/types';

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
  onJoinCodeChange: (code: string) => void;
  onCreateRoom: () => void;
  onJoinRoom: () => void;
  onStartGame: () => void;
  onLeaveRoom: () => void;
  onCopyInvite: () => void;
  onShareInvite: () => void;
  onOpenRules: () => void;
}

export function renderLobby(
  root: HTMLElement,
  opts: {
    name: string;
    avatar: AvatarId;
    joinCode: string;
    busy: boolean;
    state: GameState | null;
    myPlayerId: string | null;
    connected: boolean;
  },
  cb: LobbyCallbacks,
): void {
  const { state, myPlayerId } = opts;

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
            <div style="font-size:0.8rem;font-weight:900;color:var(--ink-muted);">CÓDIGO DE INVITACIÓN</div>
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
                  <span>${esc(p.name)} ${p.id === myPlayerId ? '(tú)' : ''} ${p.isHost ? '👑' : ''}</span>
                </div>
                <span class="status-dot ${p.connected ? '' : 'off'}" title="${p.connected ? 'Conectado' : 'Desconectado'}"></span>
              </div>`,
              )
              .join('')}
          </div>

          ${
            me?.isHost
              ? `<button class="btn btn-primary" id="btn-start-game" ${canStart ? '' : 'disabled'}>
                  ${canStart ? '🌾 Iniciar Partida' : `Esperando al menos ${MIN_PLAYERS} jugadores...`}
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
    root.querySelector('#btn-lobby-rules')?.addEventListener('click', cb.onOpenRules);
    root.querySelector('#btn-leave-room')?.addEventListener('click', cb.onLeaveRoom);
    return;
  }

  root.innerHTML = `
    <main class="lobby-shell">
      <header class="brand-hero">
        <div class="brand-badge">🌻</div>
        <h1>Rancho Dorado</h1>
        <p>Tablero multijugador de granja para jugar desde tu cel</p>
      </header>

      <section class="card-panel">
        <div>
          <label class="field-label" for="input-name">Tu nombre</label>
          <input
            id="input-name"
            class="text-input"
            type="text"
            maxlength="18"
            placeholder="Ej. Lupita, Mateo..."
            value="${esc(opts.name)}"
            autocomplete="nickname"
          />
        </div>

        <div>
          <div class="field-label">Elige tu personaje</div>
          <div class="avatar-grid">
            ${AVATARS.map(
              (a) => `
              <button
                type="button"
                class="avatar-btn ${a.id === opts.avatar ? 'selected' : ''}"
                data-avatar="${a.id}"
                aria-label="${a.name}"
              >
                <span class="emo">${a.emoji}</span>
                <span class="lbl">${a.name}</span>
              </button>`,
            ).join('')}
          </div>
        </div>

        <button class="btn btn-primary" id="btn-create-room" ${opts.busy ? 'disabled' : ''}>
          ${opts.busy ? 'Creando sala...' : '➕ Crear Partida Nueva'}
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

        <button class="btn btn-soft btn-sm" id="btn-lobby-rules">❓ ¿Cómo se juega?</button>
      </section>
    </main>
  `;

  root.querySelector<HTMLInputElement>('#input-name')?.addEventListener('input', (e) => {
    cb.onNameChange((e.target as HTMLInputElement).value);
  });
  root.querySelector<HTMLInputElement>('#input-join-code')?.addEventListener('input', (e) => {
    const val = (e.target as HTMLInputElement).value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    (e.target as HTMLInputElement).value = val;
    cb.onJoinCodeChange(val);
  });
  root.querySelectorAll<HTMLButtonElement>('[data-avatar]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.avatar as AvatarId;
      cb.onAvatarChange(id);
    });
  });
  root.querySelector('#btn-create-room')?.addEventListener('click', cb.onCreateRoom);
  root.querySelector('#btn-join-room')?.addEventListener('click', cb.onJoinRoom);
  root.querySelector('#btn-lobby-rules')?.addEventListener('click', cb.onOpenRules);
}
