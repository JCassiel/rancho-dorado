import './style.css';
import { TILES } from '../shared/board';
import { evaluateAchievements } from '../shared/achievements';
import { MODE_DESCRIPTIONS, SEASON_META, WEATHER_META } from '../shared/content';
import { getDailySeedString } from '../shared/rng';
import type { AvatarId, BotDifficulty, ClientMessage, GameMode, GameState, MoneyEvent } from '../shared/types';
import { audio } from './audio';
import { LocalController } from './localController';
import { GameSocket, clearSession, createRoom, loadSession, saveSession } from './network';
import {
  applyAccessibilitySettings,
  claimMissionReward,
  loadProfile,
  recordGameStart,
  recordMissionProgress,
  resetDailyMissionsIfNeeded,
  saveProfile,
  type PlayerProfile,
} from './progression';
import { RanchoWorld3D } from './scene3d/world';
import {
  renderActionDock,
  renderMyPropertiesHtml,
  renderRulesHtml,
  renderTileInspectorHtml,
  renderWinnerHtml,
} from './ui/controls';
import { renderLobby } from './ui/lobby';
import { renderAchievementsModalHtml, renderSettingsModalHtml, renderTradeModalHtml } from './ui/modals';
import { renderTutorialHtml, TUTORIAL_STEPS } from './ui/tutorial';

type ModalType = null | 'rules' | 'props' | 'trade' | 'log' | 'chat' | 'tile' | 'achievements' | 'settings' | 'tutorial';

const root = document.getElementById('app')!;
const urlCode =
  new URLSearchParams(location.search).get('codigo')?.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) ?? '';

const saved = loadSession();
let profile: PlayerProfile = resetDailyMissionsIfNeeded(loadProfile(), getDailySeedString());
saveProfile(profile);
applyAccessibilitySettings(profile.settings);

let name = saved?.name ?? '';
let avatar: AvatarId = (saved?.avatar as AvatarId) || 'fox';
let lobbyTab: 'local' | 'online' = urlCode ? 'online' : 'local';
let selectedMode: GameMode = 'solo_bots';
let botCount = 2;
let botDifficulty: BotDifficulty = 'medium';
let joinCode = urlCode || saved?.roomCode || '';
let busy = false;
let connected = false;
let roomCode: string | null = saved?.roomCode ?? null;
let myPlayerId: string | null = saved?.playerId ?? null;
let sessionToken: string | null = saved?.sessionToken ?? null;
let socket: GameSocket | null = null;
let localCtrl: LocalController | null = null;
let state: GameState | null = null;

// UI & 3D state
let activeModal: ModalType = null;
let inspectedTileId: number | null = null;
let tradePartnerId: string | undefined;
let tutorialStep = 0;
let lastAnimatedMoveSeq = 0;
let lastProcessedMoneySeq = 0;
let lastToastTimer: number | null = null;
let auctionTickTimer: number | null = null;
let world3d: RanchoWorld3D | null = null;
let gameShellMounted = false;
let fxLayerEl: HTMLElement | null = null;
let hudLayerEl: HTMLElement | null = null;
let modalLayerEl: HTMLElement | null = null;
let toastLayerEl: HTMLElement | null = null;
const displayedMoney: Record<string, number> = {};

function esc(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sendAction(msg: ClientMessage): void {
  audio.unlock();
  if (localCtrl) {
    localCtrl.send(msg);
  } else {
    socket?.send(msg);
  }
}

function showToast(msg: string, tone: 'info' | 'achievement' | 'good' = 'info'): void {
  const container = toastLayerEl ?? document.body;
  const el = document.createElement('div');
  el.className = `toast ${tone === 'achievement' ? 'toast-ach' : ''}`;
  el.textContent = msg;
  container.appendChild(el);
  if (lastToastTimer !== null && tone !== 'achievement') {
    clearTimeout(lastToastTimer);
  }
  window.setTimeout(() => el.remove(), tone === 'achievement' ? 3800 : 2800);
}

function showFloatingMoney(ev: MoneyEvent): void {
  if (!fxLayerEl) return;
  const el = document.createElement('div');
  el.className = `money-float ${ev.delta >= 0 ? 'gain' : 'loss'}`;
  el.textContent = `${ev.delta >= 0 ? '+' : '−'}$${Math.abs(ev.delta)}`;

  let placed = false;
  if (world3d) {
    const pos = world3d.getPlayerWorldPos(ev.playerId);
    if (pos) {
      const p2d = world3d.projectWorldToScreen(pos.clone().setY(pos.y + 1.8));
      if (p2d.visible) {
        el.style.left = `${p2d.x}px`;
        el.style.top = `${p2d.y}px`;
        placed = true;
      }
    }
  }
  if (!placed) {
    el.style.left = '50%';
    el.style.top = '42%';
  }
  fxLayerEl.appendChild(el);
  window.setTimeout(() => el.remove(), 1400);
}

function showStartCelebrationBanner(playerName: string): void {
  if (!fxLayerEl) return;
  const b = document.createElement('div');
  b.className = 'start-banner';
  b.innerHTML = `☀️ <strong>${esc(playerName)}</strong> pasó por Plaza del Valle <span>+$200</span>`;
  fxLayerEl.appendChild(b);
  audio.playStartCelebration();
  window.setTimeout(() => b.remove(), 2200);
}

function getInviteUrl(): string {
  const code = state?.roomCode ?? roomCode ?? '';
  return `${location.origin}/?codigo=${code}`;
}

function processMoneyEvents(nextState: GameState): void {
  const events = nextState.recentMoneyEvents ?? [];
  for (const ev of events) {
    if (ev.seq <= lastProcessedMoneySeq) continue;
    lastProcessedMoneySeq = ev.seq;
    showFloatingMoney(ev);
    world3d?.spawnMoneyEvent(ev, nextState);
    if (ev.kind === 'start') {
      const p = nextState.players.find((pl) => pl.id === ev.playerId);
      showStartCelebrationBanner(p?.name || 'Granjero');
    } else if (ev.kind === 'buy' && ev.delta < 0) {
      audio.playBuy();
    } else if (ev.kind === 'build') {
      audio.playBuild();
    } else if (ev.kind === 'rent' && ev.delta < 0) {
      audio.playRent();
    } else if (ev.delta > 0) {
      audio.playCoinGain();
    } else if (ev.delta < 0) {
      audio.playCoinLoss();
    }
  }
}

function handleIncomingState(nextState: GameState): void {
  const prev = state;
  state = nextState;
  audio.setSeason(state.season);
  syncAuctionTimer();

  if (state.phase !== 'lobby') {
    if (!gameShellMounted) mountGameShell();
    world3d?.syncState(state);

    if (state.lastMove && state.lastMove.seq > lastAnimatedMoveSeq && prev) {
      lastAnimatedMoveSeq = state.lastMove.seq;
      const move = state.lastMove;
      if (move.reason === 'dice') audio.playDice();
      if (move.reason === 'jail') audio.playJail();
      world3d?.playMoveAnimation(
        move.playerId,
        move.path,
        move.reason === 'dice',
        state.lastDice ?? undefined,
        move.passedStart,
        () => {
          renderHudAndModal();
        },
      );
    }

    processMoneyEvents(state);

    // Evaluate achievements locally
    if (myPlayerId) {
      const evalRes = evaluateAchievements(
        { ...profile.stats, turnsTaken: 0, rentPaid: 0, doublesRolled: 0 },
        state,
        myPlayerId,
        profile.unlockedAchievements,
      );
      if (evalRes.newlyUnlocked.length > 0) {
        for (const ach of evalRes.newlyUnlocked) {
          profile.unlockedAchievements.push(ach.id);
          profile.xp += ach.xp;
          showToast(`🏆 ¡Logro desbloqueado! ${ach.icon} ${ach.title} (+${ach.xp} XP)`, 'achievement');
          audio.playAchievement();
        }
        saveProfile(profile);
      }
      if (state.phase === 'finished' && prev?.phase !== 'finished') {
        audio.playWin();
        const won = state.winnerId === myPlayerId || state.coopWon;
        if (won) {
          profile.wins += 1;
          profile.currentStreak += 1;
          profile.bestStreak = Math.max(profile.bestStreak, profile.currentStreak);
          profile.xp += 120;
        } else {
          profile.currentStreak = 0;
          profile.xp += 40;
        }
        profile = recordMissionProgress(profile, 'play_game', 1);
        saveProfile(profile);
      }
    }

    renderHudAndModal();
  } else {
    unmountGameShell();
    renderLobbyView();
  }
}

function mountGameShell(): void {
  root.innerHTML = `
    <div class="game-shell">
      <div id="viewport-3d"></div>
      <div id="fx-overlay"></div>
      <div id="hud-layer"></div>
      <div id="modal-layer"></div>
      <div id="toast-layer"></div>
    </div>
  `;
  const vp = root.querySelector<HTMLElement>('#viewport-3d')!;
  fxLayerEl = root.querySelector<HTMLElement>('#fx-overlay');
  hudLayerEl = root.querySelector<HTMLElement>('#hud-layer');
  modalLayerEl = root.querySelector<HTMLElement>('#modal-layer');
  toastLayerEl = root.querySelector<HTMLElement>('#toast-layer');
  gameShellMounted = true;

  world3d = new RanchoWorld3D(vp, {
    quality: profile.settings.quality,
    shadows: profile.settings.shadows,
    reducedMotion: profile.settings.reducedMotion,
    colorblind: profile.settings.colorblind,
    onTileClick: (tileId) => {
      audio.unlock();
      audio.playClick();
      inspectedTileId = tileId;
      activeModal = 'tile';
      renderHudAndModal();
    },
  });
  world3d.setCameraMode(profile.settings.cameraMode);
}

function unmountGameShell(): void {
  if (world3d) {
    world3d.dispose();
    world3d = null;
  }
  gameShellMounted = false;
  fxLayerEl = null;
  hudLayerEl = null;
  modalLayerEl = null;
  toastLayerEl = null;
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
        renderHudAndModal();
      }, 1000);
    }
  } else if (auctionTickTimer !== null) {
    clearInterval(auctionTickTimer);
    auctionTickTimer = null;
  }
}

function startLocalGame(): void {
  audio.unlock();
  audio.playClick();
  const preset = MODE_DESCRIPTIONS.find((m) => m.id === selectedMode)?.preset ?? {};
  profile = recordGameStart(profile);
  saveProfile(profile);

  socket?.close();
  socket = null;
  localCtrl?.dispose();
  lastAnimatedMoveSeq = 0;
  lastProcessedMoneySeq = 0;

  localCtrl = new LocalController({
    name: name.trim() || 'Granjero',
    avatar,
    config: { ...preset, mode: selectedMode },
    botCount,
    botDifficulty,
    onState: (s) => {
      connected = true;
      handleIncomingState(s);
    },
    onError: (msg) => showToast(msg),
  });
  myPlayerId = localCtrl.getPlayerId();
  handleIncomingState(localCtrl.getState());
}

function connectToRoom(code: string, mode: 'join' | 'reconnect'): void {
  localCtrl?.dispose();
  localCtrl = null;
  socket?.close();
  roomCode = code.toUpperCase();
  lastAnimatedMoveSeq = 0;
  lastProcessedMoneySeq = 0;

  socket = new GameSocket(roomCode, {
    onStatus: (isConn) => {
      connected = isConn;
      if (state && state.phase !== 'lobby') renderHudAndModal();
      else renderLobbyView();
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
        history.replaceState(null, '', `${location.pathname}?codigo=${msg.roomCode}`);
        busy = false;
        renderLobbyView();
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
        if (state && state.phase !== 'lobby') renderHudAndModal();
        else renderLobbyView();
        return;
      }
      if (msg.type === 'STATE') {
        handleIncomingState(msg.state);
      }
    },
  });
}

async function handleCreateRoom(): Promise<void> {
  audio.unlock();
  if (!name.trim()) {
    showToast('Escribe tu nombre primero.');
    return;
  }
  busy = true;
  renderLobbyView();
  try {
    const data = await createRoom({ mode: 'online' });
    joinCode = data.code;
    connectToRoom(data.code, 'join');
  } catch (err) {
    busy = false;
    showToast(err instanceof Error ? err.message : 'Error de red.');
    renderLobbyView();
  }
}

async function handleJoinRoom(): Promise<void> {
  audio.unlock();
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
  renderLobbyView();
  try {
    const res = await fetch(`/api/rooms/${code}`);
    if (res.status === 404) {
      busy = false;
      showToast('No encontramos una sala con ese código.');
      renderLobbyView();
      return;
    }
    connectToRoom(code, 'join');
  } catch {
    busy = false;
    showToast('No se pudo conectar con el servidor.');
    renderLobbyView();
  }
}

function handleLeaveRoom(): void {
  localCtrl?.dispose();
  localCtrl = null;
  socket?.close();
  socket = null;
  clearSession();
  roomCode = null;
  myPlayerId = null;
  sessionToken = null;
  state = null;
  activeModal = null;
  unmountGameShell();
  history.replaceState(null, '', location.pathname);
  renderLobbyView();
}

function renderModalHtml(): string {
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
  } else if (activeModal === 'tutorial') {
    title = '💡 Guía del Valle';
    body = renderTutorialHtml(tutorialStep);
  } else if (activeModal === 'achievements') {
    title = '🏆 Logros y Misiones';
    body = renderAchievementsModalHtml(profile);
  } else if (activeModal === 'settings') {
    title = '⚙️ Ajustes y Accesibilidad';
    body = renderSettingsModalHtml(profile, audio.getSettings());
  } else if (activeModal === 'props' && state && myPlayerId) {
    title = '🏡 Mis Propiedades';
    body = renderMyPropertiesHtml(state, myPlayerId);
  } else if (activeModal === 'trade' && state && myPlayerId) {
    title = '🤝 Trueque entre Vecinos';
    body = renderTradeModalHtml(state, myPlayerId, tradePartnerId);
  } else if (activeModal === 'tile' && state && myPlayerId && inspectedTileId !== null) {
    title = TILES[inspectedTileId].name;
    body = renderTileInspectorHtml(state, inspectedTileId, myPlayerId);
  } else if (activeModal === 'log' && state) {
    title = '📜 Registro del Valle';
    body = state.log
      .slice(0, 40)
      .map((l) => `<div class="log-item ${l.tone}">${esc(l.text)}</div>`)
      .join('');
  } else if (activeModal === 'chat' && state) {
    title = '💬 Chat Rápido';
    body = `
      <div class="quick-chat">
        ${['¡Buena suerte! 🍀', '¡Jaja! 😄', '¡Buen trato! 🤝', '¡Págale! 💰', '¡Qué clima! 🌤️', '¡GG! 🏆']
          .map((t) => `<button type="button" data-quick-chat="${esc(t)}">${esc(t)}</button>`)
          .join('')}
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;max-height:200px;overflow-y:auto;">
        ${
          state.chat.length === 0
            ? `<div class="wait-msg">Di ¡hola! a tus vecinos.</div>`
            : state.chat
                .map((c) => `<div class="chat-msg"><strong>${c.emoji} ${esc(c.playerName)}:</strong> ${esc(c.text)}</div>`)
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

function bindModalEvents(container: HTMLElement): void {
  container.querySelector('#btn-close-modal')?.addEventListener('click', () => {
    activeModal = null;
    if (gameShellMounted) renderHudAndModal();
    else renderLobbyView();
  });
  container.querySelector('#modal-backdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      activeModal = null;
      if (gameShellMounted) renderHudAndModal();
      else renderLobbyView();
    }
  });
  container.querySelector('#btn-tut-prev')?.addEventListener('click', () => {
    tutorialStep = Math.max(0, tutorialStep - 1);
    if (gameShellMounted) renderHudAndModal();
    else renderLobbyView();
  });
  container.querySelector('#btn-tut-skip')?.addEventListener('click', () => {
    profile.tutorialSeen = true;
    saveProfile(profile);
    activeModal = null;
    if (gameShellMounted) renderHudAndModal();
    else renderLobbyView();
  });
  container.querySelector('#btn-tut-next')?.addEventListener('click', () => {
    if (tutorialStep >= TUTORIAL_STEPS.length - 1) {
      profile.tutorialSeen = true;
      saveProfile(profile);
      activeModal = null;
    } else {
      tutorialStep += 1;
    }
    if (gameShellMounted) renderHudAndModal();
    else renderLobbyView();
  });
  container.querySelectorAll<HTMLButtonElement>('[data-claim-mission]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.claimMission || '';
      const xp = Number(btn.dataset.claimXp || 0);
      profile = claimMissionReward(profile, id, xp);
      saveProfile(profile);
      audio.playAchievement();
      showToast(`🎁 +${xp} XP reclamados`);
      if (gameShellMounted) renderHudAndModal();
      else renderLobbyView();
    });
  });

  // Settings events
  container.querySelector<HTMLInputElement>('#rng-music')?.addEventListener('input', (e) => {
    const v = Number((e.target as HTMLInputElement).value);
    audio.setMusicVolume(v);
    profile.settings.musicVolume = v;
    saveProfile(profile);
  });
  container.querySelector<HTMLInputElement>('#rng-sfx')?.addEventListener('input', (e) => {
    const v = Number((e.target as HTMLInputElement).value);
    audio.setSfxVolume(v);
    profile.settings.sfxVolume = v;
    saveProfile(profile);
  });
  container.querySelector('#btn-set-mute')?.addEventListener('click', () => {
    audio.toggleMute();
    profile.settings.muted = audio.getSettings().muted;
    saveProfile(profile);
    if (gameShellMounted) renderHudAndModal();
    else renderLobbyView();
  });
  container.querySelector('#sel-quality')?.addEventListener('change', (e) => {
    const q = (e.target as HTMLSelectElement).value as PlayerProfile['settings']['quality'];
    profile.settings.quality = q;
    saveProfile(profile);
    world3d?.setQuality(q, profile.settings.shadows);
  });
  container.querySelector<HTMLInputElement>('#chk-shadows')?.addEventListener('change', (e) => {
    profile.settings.shadows = (e.target as HTMLInputElement).checked;
    saveProfile(profile);
    world3d?.setQuality(profile.settings.quality, profile.settings.shadows);
  });
  container.querySelector<HTMLInputElement>('#chk-reduced')?.addEventListener('change', (e) => {
    profile.settings.reducedMotion = (e.target as HTMLInputElement).checked;
    saveProfile(profile);
    applyAccessibilitySettings(profile.settings);
    world3d?.setReducedMotion(profile.settings.reducedMotion);
  });
  container.querySelector<HTMLInputElement>('#chk-contrast')?.addEventListener('change', (e) => {
    profile.settings.highContrast = (e.target as HTMLInputElement).checked;
    saveProfile(profile);
    applyAccessibilitySettings(profile.settings);
  });
  container.querySelector<HTMLInputElement>('#chk-colorblind')?.addEventListener('change', (e) => {
    profile.settings.colorblind = (e.target as HTMLInputElement).checked;
    saveProfile(profile);
    applyAccessibilitySettings(profile.settings);
    world3d?.setColorblind(profile.settings.colorblind);
  });
  container.querySelector('#btn-open-tut-from-set')?.addEventListener('click', () => {
    tutorialStep = 0;
    activeModal = 'tutorial';
    if (gameShellMounted) renderHudAndModal();
    else renderLobbyView();
  });
  container.querySelector('#btn-open-rules-from-set')?.addEventListener('click', () => {
    activeModal = 'rules';
    if (gameShellMounted) renderHudAndModal();
    else renderLobbyView();
  });

  // Trade events
  container.querySelector('#trade-partner')?.addEventListener('change', (e) => {
    tradePartnerId = (e.target as HTMLSelectElement).value;
    renderHudAndModal();
  });
  container.querySelector<HTMLFormElement>('#trade-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const toId = (form.querySelector('#trade-partner') as HTMLSelectElement | null)?.value || '';
    const offerMoney = Math.max(0, Number(form.querySelector<HTMLInputElement>('#trade-offer-money')?.value || 0));
    const requestMoney = Math.max(0, Number(form.querySelector<HTMLInputElement>('#trade-req-money')?.value || 0));
    const offerTiles = Array.from(form.querySelectorAll<HTMLInputElement>('input[name="offerTiles"]:checked')).map((el) =>
      Number(el.value),
    );
    const requestTiles = Array.from(form.querySelectorAll<HTMLInputElement>('input[name="reqTiles"]:checked')).map((el) =>
      Number(el.value),
    );
    sendAction({
      type: 'PROPOSE_TRADE',
      offer: { toId, offerMoney, requestMoney, offerTiles, requestTiles, offerJailCards: 0, requestJailCards: 0 },
    });
    activeModal = null;
    renderHudAndModal();
  });
  container.querySelector('#btn-accept-trade-modal')?.addEventListener('click', () => {
    if (state?.pendingTrade) sendAction({ type: 'ACCEPT_TRADE', tradeId: state.pendingTrade.id });
    activeModal = null;
  });
  container.querySelector('#btn-reject-trade-modal')?.addEventListener('click', () => {
    if (state?.pendingTrade) sendAction({ type: 'REJECT_TRADE', tradeId: state.pendingTrade.id });
    activeModal = null;
  });
  container.querySelector('#btn-cancel-trade-modal')?.addEventListener('click', () => {
    if (state?.pendingTrade) sendAction({ type: 'CANCEL_TRADE', tradeId: state.pendingTrade.id });
    activeModal = null;
  });

  // Property / Inspector events
  container.querySelectorAll<HTMLButtonElement>('[data-inspect]').forEach((btn) => {
    btn.addEventListener('click', () => {
      inspectedTileId = Number(btn.dataset.inspect);
      activeModal = 'tile';
      renderHudAndModal();
    });
  });
  container.querySelectorAll<HTMLButtonElement>('[data-build]').forEach((btn) => {
    btn.addEventListener('click', () => sendAction({ type: 'BUILD', tileId: Number(btn.dataset.build) }));
  });
  container.querySelectorAll<HTMLButtonElement>('[data-sell]').forEach((btn) => {
    btn.addEventListener('click', () => sendAction({ type: 'SELL_IMPROVEMENT', tileId: Number(btn.dataset.sell) }));
  });
  container.querySelectorAll<HTMLButtonElement>('[data-mortgage]').forEach((btn) => {
    btn.addEventListener('click', () => sendAction({ type: 'MORTGAGE', tileId: Number(btn.dataset.mortgage) }));
  });
  container.querySelectorAll<HTMLButtonElement>('[data-unmortgage]').forEach((btn) => {
    btn.addEventListener('click', () => sendAction({ type: 'UNMORTGAGE', tileId: Number(btn.dataset.unmortgage) }));
  });
  container.querySelectorAll<HTMLButtonElement>('[data-quick-chat]').forEach((btn) => {
    btn.addEventListener('click', () => sendAction({ type: 'CHAT', text: btn.dataset.quickChat ?? '' }));
  });
  container.querySelector<HTMLFormElement>('#chat-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = container.querySelector<HTMLInputElement>('#chat-input');
    const txt = input?.value.trim() ?? '';
    if (txt) {
      sendAction({ type: 'CHAT', text: txt });
      if (input) input.value = '';
    }
  });
  container.querySelector('#btn-reset-lobby')?.addEventListener('click', () => {
    if (localCtrl) {
      handleLeaveRoom();
    } else {
      sendAction({ type: 'RESET_LOBBY' });
    }
  });
}

function renderLobbyView(): void {
  renderLobby(
    root,
    {
      name,
      avatar,
      tab: lobbyTab,
      selectedMode,
      botCount,
      botDifficulty,
      joinCode,
      busy,
      state,
      myPlayerId,
      connected,
      profile,
      muted: audio.getSettings().muted,
    },
    {
      onNameChange: (v) => (name = v),
      onAvatarChange: (a) => {
        audio.unlock();
        audio.playClick();
        avatar = a;
        renderLobbyView();
      },
      onTabChange: (t) => {
        lobbyTab = t;
        renderLobbyView();
      },
      onModeChange: (m) => {
        selectedMode = m;
        renderLobbyView();
      },
      onBotCountChange: (c) => (botCount = c),
      onBotDifficultyChange: (d) => (botDifficulty = d),
      onStartLocal: startLocalGame,
      onJoinCodeChange: (c) => (joinCode = c),
      onCreateRoom: handleCreateRoom,
      onJoinRoom: handleJoinRoom,
      onStartGame: () => sendAction({ type: 'START_GAME' }),
      onAddBotOnline: () => sendAction({ type: 'ADD_BOT', difficulty: botDifficulty }),
      onRemoveBotOnline: (botId) => sendAction({ type: 'REMOVE_BOT', botId }),
      onLeaveRoom: handleLeaveRoom,
      onCopyInvite: () => {
        navigator.clipboard?.writeText(getInviteUrl()).then(
          () => showToast('¡Enlace copiado! Compártelo con tu pareja o amigos.'),
          () => showToast(`Código: ${state?.roomCode ?? roomCode}`),
        );
      },
      onShareInvite: () => {
        const url = getInviteUrl();
        if (navigator.share) {
          navigator
            .share({
              title: 'Rancho Dorado',
              text: `¡Únete a mi partida de Rancho Dorado! Código: ${state?.roomCode}`,
              url,
            })
            .catch(() => {});
        } else {
          navigator.clipboard?.writeText(url).catch(() => {});
          showToast('Enlace copiado al portapapeles.');
        }
      },
      onOpenRules: () => {
        activeModal = 'rules';
        renderLobbyView();
      },
      onOpenAchievements: () => {
        activeModal = 'achievements';
        renderLobbyView();
      },
      onOpenTutorial: () => {
        tutorialStep = 0;
        activeModal = 'tutorial';
        renderLobbyView();
      },
      onToggleMute: () => {
        audio.unlock();
        audio.toggleMute();
        profile.settings.muted = audio.getSettings().muted;
        saveProfile(profile);
        renderLobbyView();
      },
    },
  );

  if (activeModal) {
    root.insertAdjacentHTML('beforeend', renderModalHtml());
    bindModalEvents(root);
  }
}

function renderHudAndModal(): void {
  if (!state || !myPlayerId || !hudLayerEl || !modalLayerEl) return;
  const currentId = state.turnOrder[state.currentTurnIndex];
  const sMeta = SEASON_META[state.season];
  const wMeta = WEATHER_META[state.weather];
  const camMode = profile.settings.cameraMode;
  const camLabel = camMode === 'follow' ? '🎯' : camMode === 'overview' ? '🗺️' : '⬇️';

  for (const p of state.players) {
    displayedMoney[p.id] = p.money;
  }

  hudLayerEl.innerHTML = `
    <header class="hud-top">
      <div class="hud-bar">
        <div class="hud-title">
          <span>🌻 Rancho Dorado</span>
          <span class="code-pill">${esc(state.roomCode)}</span>
          <span class="season-pill">${sMeta.icon} ${wMeta.icon} R${state.roundNumber}</span>
        </div>
        <div class="hud-right">
          <button class="icon-btn" id="btn-cam-mode" title="Cambiar cámara">${camLabel}</button>
          <button class="icon-btn" id="btn-hud-mute" title="Sonido">${audio.getSettings().muted ? '🔇' : '🔊'}</button>
          <button class="icon-btn" id="btn-hud-settings" title="Ajustes">⚙️</button>
          <button class="icon-btn" id="btn-hud-exit" title="Salir">🚪</button>
        </div>
      </div>
      ${
        state.activeEvent
          ? `<div class="event-pill">${state.activeEvent.icon} <strong>${esc(state.activeEvent.title)}:</strong> ${esc(state.activeEvent.description)}</div>`
          : ''
      }
      ${
        state.config.mode === 'coop'
          ? `<div class="event-pill">🤝 Fondo Comunitario: <strong>$${state.coopFund} / $${state.coopTarget}</strong></div>`
          : ''
      }
      <div class="player-strip">
        ${state.players
          .map(
            (p) => `
          <div class="p-chip ${p.id === currentId ? 'active' : ''} ${p.id === myPlayerId ? 'me' : ''} ${p.bankrupt ? 'bankrupt' : ''}" data-focus-player="${p.id}">
            <span class="emo">${p.emoji}</span>
            <div class="info">
              <span class="nm">${esc(p.name)} ${p.inJail ? '🛏️' : ''}${p.isBot ? '🤖' : ''}${p.team ? (p.team === 'sol' ? '☀️' : '💧') : ''}</span>
              <span class="money tabular">$${displayedMoney[p.id]}</span>
            </div>
          </div>`,
          )
          .join('')}
      </div>
    </header>

    <footer class="dock">
      ${renderActionDock(state, myPlayerId)}
      <div class="dock-tabs">
        <button class="tab-btn" id="tab-props">🏡 Fincas</button>
        <button class="tab-btn" id="tab-trade">🤝 Trueque</button>
        <button class="tab-btn" id="tab-ach">🏆 Logros</button>
        <button class="tab-btn" id="tab-log">📜 Diario</button>
        <button class="tab-btn" id="tab-chat">💬 Chat</button>
      </div>
    </footer>
  `;

  modalLayerEl.innerHTML = renderModalHtml();

  hudLayerEl.querySelector('#btn-cam-mode')?.addEventListener('click', () => {
    const order: PlayerProfile['settings']['cameraMode'][] = ['follow', 'overview', 'top'];
    const next = order[(order.indexOf(profile.settings.cameraMode) + 1) % order.length];
    profile.settings.cameraMode = next;
    saveProfile(profile);
    world3d?.setCameraMode(next);
    showToast(next === 'follow' ? 'Cámara: Seguir turno' : next === 'overview' ? 'Cámara: Vista general' : 'Cámara: Cenital');
    renderHudAndModal();
  });
  hudLayerEl.querySelector('#btn-hud-mute')?.addEventListener('click', () => {
    audio.unlock();
    audio.toggleMute();
    profile.settings.muted = audio.getSettings().muted;
    saveProfile(profile);
    renderHudAndModal();
  });
  hudLayerEl.querySelector('#btn-hud-settings')?.addEventListener('click', () => {
    activeModal = 'settings';
    renderHudAndModal();
  });
  hudLayerEl.querySelector('#btn-hud-exit')?.addEventListener('click', handleLeaveRoom);

  hudLayerEl.querySelectorAll<HTMLElement>('[data-focus-player]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const pid = chip.dataset.focusPlayer;
      const pl = state?.players.find((x) => x.id === pid);
      if (pl) world3d?.focusTile(pl.position);
    });
  });

  // Dock actions
  hudLayerEl.querySelector('#btn-roll')?.addEventListener('click', () => sendAction({ type: 'ROLL_DICE' }));
  hudLayerEl.querySelector('#btn-buy')?.addEventListener('click', () => sendAction({ type: 'BUY_PROPERTY' }));
  hudLayerEl.querySelector('#btn-decline')?.addEventListener('click', () => sendAction({ type: 'DECLINE_PROPERTY' }));
  hudLayerEl.querySelector('#btn-end-turn')?.addEventListener('click', () => sendAction({ type: 'END_TURN' }));
  hudLayerEl.querySelector('#btn-pay-jail')?.addEventListener('click', () => sendAction({ type: 'PAY_JAIL_FINE' }));
  hudLayerEl.querySelector('#btn-use-jail-card')?.addEventListener('click', () => sendAction({ type: 'USE_JAIL_CARD' }));
  hudLayerEl.querySelector('#btn-pass-auction')?.addEventListener('click', () => sendAction({ type: 'PASS_AUCTION' }));
  hudLayerEl.querySelector('#btn-resolve-debt')?.addEventListener('click', () => sendAction({ type: 'RESOLVE_DEBT' }));
  hudLayerEl.querySelector('#btn-bankrupt')?.addEventListener('click', () => sendAction({ type: 'DECLARE_BANKRUPTCY' }));
  hudLayerEl.querySelector('#btn-open-props-debt')?.addEventListener('click', () => {
    activeModal = 'props';
    renderHudAndModal();
  });
  hudLayerEl.querySelector('#btn-accept-trade')?.addEventListener('click', () => {
    if (state?.pendingTrade) sendAction({ type: 'ACCEPT_TRADE', tradeId: state.pendingTrade.id });
  });
  hudLayerEl.querySelector('#btn-reject-trade')?.addEventListener('click', () => {
    if (state?.pendingTrade) sendAction({ type: 'REJECT_TRADE', tradeId: state.pendingTrade.id });
  });
  hudLayerEl.querySelector('#btn-open-trade-detail')?.addEventListener('click', () => {
    activeModal = 'trade';
    renderHudAndModal();
  });
  hudLayerEl.querySelectorAll<HTMLButtonElement>('[data-bid]').forEach((btn) => {
    btn.addEventListener('click', () => sendAction({ type: 'PLACE_BID', amount: Number(btn.dataset.bid) }));
  });

  // Tabs
  hudLayerEl.querySelector('#tab-props')?.addEventListener('click', () => { activeModal = 'props'; renderHudAndModal(); });
  hudLayerEl.querySelector('#tab-trade')?.addEventListener('click', () => { activeModal = 'trade'; renderHudAndModal(); });
  hudLayerEl.querySelector('#tab-ach')?.addEventListener('click', () => { activeModal = 'achievements'; renderHudAndModal(); });
  hudLayerEl.querySelector('#tab-log')?.addEventListener('click', () => { activeModal = 'log'; renderHudAndModal(); });
  hudLayerEl.querySelector('#tab-chat')?.addEventListener('click', () => { activeModal = 'chat'; renderHudAndModal(); });

  bindModalEvents(modalLayerEl);
}

// Hide boot loader smoothly
window.setTimeout(() => {
  document.getElementById('boot-loader')?.classList.add('hidden');
}, 260);

// Auto-unlock audio on first interaction
window.addEventListener('pointerdown', () => audio.unlock(), { once: true });

// Auto-reconnect on page reload if we have a saved session matching URL code (or no URL code)
if (saved && saved.roomCode && (!urlCode || urlCode === saved.roomCode)) {
  connectToRoom(saved.roomCode, 'reconnect');
}

renderLobbyView();
