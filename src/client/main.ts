import './style.css';
import { TILES } from '../shared/board';
import type { AvatarId, GameState } from '../shared/types';
import { GameSocket, clearSession, loadSession, saveSession } from './network';
import { renderBoardHtml } from './ui/board';
import {
  renderActionDock,
  renderMyPropertiesHtml,
  renderRulesHtml,
  renderTileInspectorHtml,
  renderWinnerHtml,
} from './ui/controls';
import { renderLobby } from './ui/lobby';

type ModalType = null | 'rules' | 'props' | 'log' | 'chat' | 'tile';

const root = document.getElementById('app')!;
const urlCode = new URLSearchParams(location.search).get('codigo')?.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) ?? '';

const saved = loadSession();

let name = saved?.name ?? '';
let avatar: AvatarId = (saved?.avatar as AvatarId) || 'fox';
let joinCode = urlCode || saved?.roomCode || '';
let busy = false;
let connected = false;
let roomCode: string | null = saved?.roomCode ?? null;
let myPlayerId: string | null = saved?.playerId ?? null;
let sessionToken: string | null = saved?.sessionToken ?? null;
let socket: GameSocket | null = null;
let state: GameState | null = null;

// UI state
let activeModal: ModalType = null;
let inspectedTileId: number | null = null;
let mode3d = true;
let zoom = 1;
let panX = 0;
let panY = 0;
let diceRolling = false;
let lastAnimatedSeq = 0;
let pawnPositions: Record<string, number> = {};
let hoppingPlayerId: string | null = null;
let toastTimer: number | null = null;
let auctionTickTimer: number | null = null;

function esc(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(msg: string): void {
  document.querySelectorAll('.toast').forEach((el) => el.remove());
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  document.body.appendChild(el);
  if (toastTimer !== null) clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.remove(), 2800);
}

function getInviteUrl(): string {
  const code = state?.roomCode ?? roomCode ?? '';
  return `${location.origin}/?codigo=${code}`;
}

function connectToRoom(code: string, mode: 'join' | 'reconnect'): void {
  socket?.close();
  roomCode = code.toUpperCase();

  socket = new GameSocket(roomCode, {
    onStatus: (isConn) => {
      connected = isConn;
      render();
    },
    onOpen: () => {
      if (mode === 'reconnect' && myPlayerId && sessionToken) {
        socket?.send({ type: 'RECONNECT', playerId: myPlayerId, sessionToken });
      } else {
        socket?.send({ type: 'JOIN', name: name.trim() || 'Granjero', avatar });
      }
    },
    onMessage: (msg) => {
      if (msg.type === 'SESSION') {
        myPlayerId = msg.playerId;
        sessionToken = msg.sessionToken;
        roomCode = msg.roomCode;
        saveSession({
          roomCode: msg.roomCode,
          playerId: msg.playerId,
          sessionToken: msg.sessionToken,
          name: name.trim() || 'Granjero',
          avatar,
        });
        const newUrl = `${location.pathname}?codigo=${msg.roomCode}`;
        history.replaceState(null, '', newUrl);
        busy = false;
        render();
        return;
      }

      if (msg.type === 'ERROR') {
        busy = false;
        showToast(msg.message);
        if (msg.message.includes('Sesión no encontrada')) {
          clearSession();
          myPlayerId = null;
          sessionToken = null;
          roomCode = null;
          state = null;
          socket?.close();
          socket = null;
        }
        render();
        return;
      }

      if (msg.type === 'STATE') {
        const prev = state;
        state = msg.state;
        syncAuctionTimer();

        if (state.lastMove && state.lastMove.seq > lastAnimatedSeq && prev) {
          lastAnimatedSeq = state.lastMove.seq;
          animateMove(state.lastMove.playerId, state.lastMove.path, state.lastMove.reason === 'dice');
        } else {
          for (const p of state.players) {
            pawnPositions[p.id] = p.position;
          }
          render();
        }
      }
    },
  });
}

function syncAuctionTimer(): void {
  if (state?.phase === 'auction') {
    if (auctionTickTimer === null) {
      auctionTickTimer = window.setInterval(() => {
        if (state?.phase !== 'auction') {
          if (auctionTickTimer !== null) {
            clearInterval(auctionTickTimer);
            auctionTickTimer = null;
          }
          return;
        }
        render();
      }, 1000);
    }
  } else if (auctionTickTimer !== null) {
    clearInterval(auctionTickTimer);
    auctionTickTimer = null;
  }
}

function animateMove(playerId: string, path: number[], withDice: boolean): void {
  if (withDice) {
    diceRolling = true;
    render();
    window.setTimeout(() => {
      diceRolling = false;
      stepAlongPath(playerId, path, 0);
    }, 450);
  } else {
    stepAlongPath(playerId, path, 0);
  }
}

function stepAlongPath(playerId: string, path: number[], index: number): void {
  if (index >= path.length) {
    hoppingPlayerId = null;
    if (state) {
      for (const p of state.players) pawnPositions[p.id] = p.position;
    }
    render();
    return;
  }
  pawnPositions[playerId] = path[index];
  hoppingPlayerId = playerId;
  render();
  window.setTimeout(() => stepAlongPath(playerId, path, index + 1), 170);
}

async function handleCreateRoom(): Promise<void> {
  if (!name.trim()) {
    showToast('Escribe tu nombre primero.');
    return;
  }
  busy = true;
  render();
  try {
    const res = await fetch('/api/rooms', { method: 'POST' });
    const data = (await res.json()) as { code?: string; error?: string };
    if (!res.ok || !data.code) {
      throw new Error(data.error || 'No se pudo crear la sala.');
    }
    joinCode = data.code;
    connectToRoom(data.code, 'join');
  } catch (err) {
    busy = false;
    showToast(err instanceof Error ? err.message : 'Error de red.');
    render();
  }
}

async function handleJoinRoom(): Promise<void> {
  if (!name.trim()) {
    showToast('Escribe tu nombre primero.');
    return;
  }
  const code = joinCode.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length < 4) {
    showToast('Ingresa un código válido.');
    return;
  }
  busy = true;
  render();
  try {
    const res = await fetch(`/api/rooms/${code}`);
    if (res.status === 404) {
      busy = false;
      showToast('No encontramos una sala con ese código.');
      render();
      return;
    }
    connectToRoom(code, 'join');
  } catch {
    busy = false;
    showToast('No se pudo conectar con el servidor.');
    render();
  }
}

function handleLeaveRoom(): void {
  socket?.close();
  socket = null;
  clearSession();
  roomCode = null;
  myPlayerId = null;
  sessionToken = null;
  state = null;
  activeModal = null;
  history.replaceState(null, '', location.pathname);
  render();
}

function bindBoardPanZoom(): void {
  const viewport = root.querySelector<HTMLElement>('#board-viewport');
  const stage = root.querySelector<HTMLElement>('#board-stage');
  if (!viewport || !stage) return;

  const applyTransform = () => {
    stage.style.transform = `translate(${panX}px, ${panY}px) scale(${zoom})`;
  };
  applyTransform();

  let dragging = false;
  let startX = 0;
  let startY = 0;
  let origX = 0;
  let origY = 0;

  viewport.addEventListener('pointerdown', (e) => {
    if ((e.target as HTMLElement).closest('button')) return;
    if ((e.target as HTMLElement).closest('.tile') && zoom === 1) return;
    dragging = true;
    startX = e.clientX;
    startY = e.clientY;
    origX = panX;
    origY = panY;
    stage.classList.add('dragging');
  });

  window.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    panX = origX + (e.clientX - startX);
    panY = origY + (e.clientY - startY);
    applyTransform();
  });

  window.addEventListener('pointerup', () => {
    if (!dragging) return;
    dragging = false;
    stage.classList.remove('dragging');
  });
}

function renderModal(): string {
  if (state?.phase === 'finished') {
    return `
      <div class="modal-backdrop">
        <div class="modal-sheet">
          <div class="modal-header"><span>🎉 ¡Fin de la Partida!</span></div>
          <div class="modal-body">${renderWinnerHtml(state)}</div>
        </div>
      </div>
    `;
  }

  if (!activeModal) return '';

  let title = '';
  let body = '';

  if (activeModal === 'rules') {
    title = '❓ Reglas de Rancho Dorado';
    body = renderRulesHtml();
  } else if (activeModal === 'props' && state && myPlayerId) {
    title = '🏡 Mis Fincas';
    body = renderMyPropertiesHtml(state, myPlayerId);
  } else if (activeModal === 'tile' && state && myPlayerId && inspectedTileId !== null) {
    title = TILES[inspectedTileId].name;
    body = renderTileInspectorHtml(state, inspectedTileId, myPlayerId);
  } else if (activeModal === 'log' && state) {
    title = '📜 Registro de Eventos';
    body = state.log
      .slice(0, 40)
      .map((l) => `<div class="log-item ${l.tone}">${esc(l.text)}</div>`)
      .join('');
  } else if (activeModal === 'chat' && state) {
    title = '💬 Chat Rápido';
    body = `
      <div class="quick-chat">
        ${['¡Buena suerte! 🍀', '¡Jaja! 😄', '¡Casi! 😅', '¡Págale! 💰', '¡Apúrate! ⏳', '¡GG! 🏆']
          .map((t) => `<button type="button" data-quick-chat="${esc(t)}">${esc(t)}</button>`)
          .join('')}
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;max-height:200px;overflow-y:auto;">
        ${
          state.chat.length === 0
            ? `<div class="wait-msg">Di ¡hola! a tus vecinos.</div>`
            : state.chat
                .map(
                  (c) => `<div class="chat-msg"><strong>${c.emoji} ${esc(c.playerName)}:</strong> ${esc(c.text)}</div>`,
                )
                .join('')
        }
      </div>
      <form id="chat-form" style="display:grid;grid-template-columns:1fr auto;gap:8px;">
        <input class="text-input" id="chat-input" type="text" maxlength="140" placeholder="Escribe un mensaje..." />
        <button class="btn btn-primary btn-sm" type="submit">Enviar</button>
      </form>
    `;
  }

  return `
    <div class="modal-backdrop" id="modal-backdrop">
      <div class="modal-sheet">
        <div class="modal-header">
          <span>${esc(title)}</span>
          <button class="icon-btn" id="btn-close-modal" aria-label="Cerrar">✕</button>
        </div>
        <div class="modal-body">${body}</div>
      </div>
    </div>
  `;
}

function render(): void {
  if (!state || state.phase === 'lobby' || !myPlayerId) {
    renderLobby(
      root,
      { name, avatar, joinCode, busy, state, myPlayerId, connected },
      {
        onNameChange: (v) => (name = v),
        onAvatarChange: (a) => {
          avatar = a;
          render();
        },
        onJoinCodeChange: (c) => (joinCode = c),
        onCreateRoom: handleCreateRoom,
        onJoinRoom: handleJoinRoom,
        onStartGame: () => socket?.send({ type: 'START_GAME' }),
        onLeaveRoom: handleLeaveRoom,
        onCopyInvite: () => {
          navigator.clipboard?.writeText(getInviteUrl()).then(
            () => showToast('¡Enlace copiado! Compártelo por WhatsApp.'),
            () => showToast(`Código: ${state?.roomCode ?? roomCode}`),
          );
        },
        onShareInvite: () => {
          const url = getInviteUrl();
          if (navigator.share) {
            navigator.share({
              title: 'Rancho Dorado',
              text: `¡Únete a mi partida de Rancho Dorado! Código: ${state?.roomCode}`,
              url,
            }).catch(() => {});
          } else {
            navigator.clipboard?.writeText(url).catch(() => {});
            showToast('Enlace copiado al portapapeles.');
          }
        },
        onOpenRules: () => {
          activeModal = 'rules';
          render();
        },
      },
    );

    if (activeModal) {
      root.insertAdjacentHTML('beforeend', renderModal());
      root.querySelector('#btn-close-modal')?.addEventListener('click', () => {
        activeModal = null;
        render();
      });
      root.querySelector('#modal-backdrop')?.addEventListener('click', (e) => {
        if (e.target === e.currentTarget) {
          activeModal = null;
          render();
        }
      });
    }
    return;
  }

  const currentId = state.turnOrder[state.currentTurnIndex];

  root.innerHTML = `
    <div class="game-shell">
      <header class="hud-top">
        <div class="hud-bar">
          <div class="hud-title">
            <span>🌻 Rancho Dorado</span>
            <span class="code-pill">${esc(state.roomCode)}</span>
          </div>
          <div class="hud-right">
            <span class="conn-pill ${connected ? '' : 'offline'}">${connected ? '● En línea' : '○ Reconectando'}</span>
            <button class="icon-btn" id="btn-hud-rules" aria-label="Reglas">?</button>
          </div>
        </div>
        <div class="player-strip">
          ${state.players
            .map(
              (p) => `
            <div class="p-chip ${p.id === currentId ? 'active' : ''} ${p.id === myPlayerId ? 'me' : ''} ${p.bankrupt ? 'bankrupt' : ''}">
              <span class="emo">${p.emoji}</span>
              <div class="info">
                <span class="nm">${esc(p.name)} ${p.inJail ? '🚧' : ''}</span>
                <span class="money tabular">$${p.money}</span>
              </div>
            </div>`,
            )
            .join('')}
        </div>
      </header>

      <main class="board-viewport" id="board-viewport">
        <div class="board-tools">
          <button class="icon-btn" id="btn-zoom-in" title="Acercar">＋</button>
          <button class="icon-btn" id="btn-zoom-out" title="Alejar">－</button>
          <button class="icon-btn" id="btn-center" title="Centrar">⌖</button>
          <button class="icon-btn" id="btn-toggle-3d" title="Vista 3D/2D">${mode3d ? '3D' : '2D'}</button>
        </div>
        <div class="board-stage" id="board-stage">
          ${renderBoardHtml(state, { mode3d, diceRolling, pawnPositions, hoppingPlayerId })}
        </div>
      </main>

      <footer class="dock">
        ${renderActionDock(state, myPlayerId)}
        <div class="dock-tabs">
          <button class="tab-btn" id="tab-props">🏡 Fincas</button>
          <button class="tab-btn" id="tab-log">📜 Registro</button>
          <button class="tab-btn" id="tab-chat">💬 Chat</button>
        </div>
      </footer>

      ${renderModal()}
    </div>
  `;

  // HUD & tools
  root.querySelector('#btn-hud-rules')?.addEventListener('click', () => { activeModal = 'rules'; render(); });
  root.querySelector('#btn-zoom-in')?.addEventListener('click', () => { zoom = Math.min(2.1, +(zoom + 0.25).toFixed(2)); render(); });
  root.querySelector('#btn-zoom-out')?.addEventListener('click', () => { zoom = Math.max(0.85, +(zoom - 0.25).toFixed(2)); render(); });
  root.querySelector('#btn-center')?.addEventListener('click', () => { zoom = 1; panX = 0; panY = 0; render(); });
  root.querySelector('#btn-toggle-3d')?.addEventListener('click', () => { mode3d = !mode3d; render(); });

  // Board tile click
  root.querySelectorAll<HTMLElement>('[data-tile-id]').forEach((el) => {
    el.addEventListener('click', () => {
      inspectedTileId = Number(el.dataset.tileId);
      activeModal = 'tile';
      render();
    });
  });

  // Dock actions
  root.querySelector('#btn-roll')?.addEventListener('click', () => socket?.send({ type: 'ROLL_DICE' }));
  root.querySelector('#btn-buy')?.addEventListener('click', () => socket?.send({ type: 'BUY_PROPERTY' }));
  root.querySelector('#btn-decline')?.addEventListener('click', () => socket?.send({ type: 'DECLINE_PROPERTY' }));
  root.querySelector('#btn-end-turn')?.addEventListener('click', () => socket?.send({ type: 'END_TURN' }));
  root.querySelector('#btn-pay-jail')?.addEventListener('click', () => socket?.send({ type: 'PAY_JAIL_FINE' }));
  root.querySelector('#btn-use-jail-card')?.addEventListener('click', () => socket?.send({ type: 'USE_JAIL_CARD' }));
  root.querySelector('#btn-pass-auction')?.addEventListener('click', () => socket?.send({ type: 'PASS_AUCTION' }));
  root.querySelector('#btn-resolve-debt')?.addEventListener('click', () => socket?.send({ type: 'RESOLVE_DEBT' }));
  root.querySelector('#btn-bankrupt')?.addEventListener('click', () => socket?.send({ type: 'DECLARE_BANKRUPTCY' }));
  root.querySelector('#btn-open-props-debt')?.addEventListener('click', () => { activeModal = 'props'; render(); });
  root.querySelectorAll<HTMLButtonElement>('[data-bid]').forEach((btn) => {
    btn.addEventListener('click', () => socket?.send({ type: 'PLACE_BID', amount: Number(btn.dataset.bid) }));
  });

  // Tabs
  root.querySelector('#tab-props')?.addEventListener('click', () => { activeModal = 'props'; render(); });
  root.querySelector('#tab-log')?.addEventListener('click', () => { activeModal = 'log'; render(); });
  root.querySelector('#tab-chat')?.addEventListener('click', () => { activeModal = 'chat'; render(); });

  // Modal actions
  root.querySelector('#btn-close-modal')?.addEventListener('click', () => { activeModal = null; render(); });
  root.querySelector('#modal-backdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) { activeModal = null; render(); }
  });
  root.querySelectorAll<HTMLButtonElement>('[data-inspect]').forEach((btn) => {
    btn.addEventListener('click', () => { inspectedTileId = Number(btn.dataset.inspect); activeModal = 'tile'; render(); });
  });
  root.querySelectorAll<HTMLButtonElement>('[data-build]').forEach((btn) => {
    btn.addEventListener('click', () => socket?.send({ type: 'BUILD', tileId: Number(btn.dataset.build) }));
  });
  root.querySelectorAll<HTMLButtonElement>('[data-sell]').forEach((btn) => {
    btn.addEventListener('click', () => socket?.send({ type: 'SELL_IMPROVEMENT', tileId: Number(btn.dataset.sell) }));
  });
  root.querySelectorAll<HTMLButtonElement>('[data-mortgage]').forEach((btn) => {
    btn.addEventListener('click', () => socket?.send({ type: 'MORTGAGE', tileId: Number(btn.dataset.mortgage) }));
  });
  root.querySelectorAll<HTMLButtonElement>('[data-unmortgage]').forEach((btn) => {
    btn.addEventListener('click', () => socket?.send({ type: 'UNMORTGAGE', tileId: Number(btn.dataset.unmortgage) }));
  });
  root.querySelectorAll<HTMLButtonElement>('[data-quick-chat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      socket?.send({ type: 'CHAT', text: btn.dataset.quickChat ?? '' });
    });
  });
  root.querySelector<HTMLFormElement>('#chat-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = root.querySelector<HTMLInputElement>('#chat-input');
    const txt = input?.value.trim() ?? '';
    if (txt) {
      socket?.send({ type: 'CHAT', text: txt });
      if (input) input.value = '';
    }
  });
  root.querySelector('#btn-reset-lobby')?.addEventListener('click', () => {
    socket?.send({ type: 'RESET_LOBBY' });
  });

  bindBoardPanZoom();
}

// Auto-reconnect on page reload if we have a saved session matching URL code (or no URL code)
if (saved && saved.roomCode && (!urlCode || urlCode === saved.roomCode)) {
  connectToRoom(saved.roomCode, 'reconnect');
}

render();
