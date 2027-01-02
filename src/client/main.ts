import './style.css';
import { dismissRoll, receipts, showEventCue, showRoll, ReceiptQueue } from './ui/feedback';
import { AVATARS, GROUP_META, tilesFor, roster } from '../shared/board';
import { evaluateAchievements, getDailyMissions, getWeekKey, getWeeklyMissions } from '../shared/achievements';
import { LUCKY_DIE_META, MODE_DESCRIPTIONS, RANCH_DISCOVERIES, SEASON_META, WEEKLY_SEASON_EVENTS, getWeeklySeasonEvent } from '../shared/content';
import { getDailySeedString } from '../shared/rng';
import type { AvatarId, BotDifficulty, ClientMessage, DealCardId, GameMode, GameState, HouseRules, MapId, MoneyEvent } from '../shared/types';
import { menu, sceneFor } from './score';
import { audio } from './audio';
import { calculateNetWorth, calculateRent } from '../shared/engine';
import { canSendEmote, isExpensiveRent, GAME_EMOTES, QUICK_EMOTES, QUICK_PHRASES, resolveReaction } from '../shared/emotes';
import { buildSmartCounterOffer, evaluateTradeFairness, type SmartCounterOffer } from '../shared/tradeValuation';
import { advanceCoachStep, COACH_STEPS, renderCoachOverlayHtml, shouldAutoStartCoach } from './ui/coachTutorial';
import { extractMatchHighlights, renderHighlightReelHtml, renderShareCardPng } from './ui/shareCard';
import { LocalController, readLocalSave, type LocalSave } from './localController';
import { GameSocket, clearSession, createRoom, loadSession, saveSession } from './network';
import {
  BOARD_THEMES,
  DICE,
  EFFECTS,
  FRAMES,
  applyAccessibilitySettings,
  applyCosmeticSettings,
  claimMissionReward,
  claimWeeklyMissionReward,
  exportProfileCode,
  importProfileCode,
  isAvatarUnlocked,
  isTitleUnlocked,
  loadProfile,
  recordCollectedProperty,
  recordGameStart,
  recordMatchHistory,
  recordMissionProgress,
  recordRivalMatchResult,
  recordWeeklyMissionProgress,
  resetDailyMissionsIfNeeded,
  resetWeeklyMissionsIfNeeded,
  saveProfile,
  touchDailyPlayStreak,
  type PlayerProfile,
  type TextScale,
} from './progression';
import { CharacterPreview3D } from './scene3d/characterPreview';
import { MapPreview3D } from './scene3d/mapPreview3d';
import { MAP_CATALOG } from '../shared/board';
import { RanchoWorld3D } from './scene3d/world';
import {
  renderActionDock,
  renderBankModalHtml,
  renderCardDrawnModalHtml,
  renderEventCardHtml,
  renderMyPropertiesHtml,
  type PropsListFilter,
  type RematchChallenge,
  renderPlayersModalHtml,
  renderRulesHtml,
  renderTileInspectorHtml,
  renderTuristaBillsHtml,
  renderWinnerHtml,
} from './ui/controls';
import { type AvatarGenderFilter, renderCharactersModalHtml, renderFriendsHereModalHtml, renderLobby, renderModePickerModalHtml } from './ui/lobby';
import { createInitialMenuFlow, type MenuFlowState, type MenuStep, type MenuTransitionDir } from './ui/menuFlow';
import {
  renderAccountModalHtml,
  renderCreateOnlineContentHtml,
  renderLeaderboardModalHtml,
  renderPlazaContentHtml,
  renderProfileMissionsHtml,
  renderProfileTabBarHtml,
  renderShopAndPassModalHtml,
  type PlazaTab,
  type ProfileTab,
  type ShopCategory,
  type ShopTab,
} from './ui/hubModals';
import { renderAchievementsModalHtml, renderSettingsModalHtml, renderTradeModalHtml, simulateTradeImpact } from './ui/modals';
import { BOT_PERSONALITY_META, getBotBigPlayLine, getBotPersonality, getRivalMemoryLine } from '../shared/bots';
import { getModeIconName, getSeasonIconName, getWeatherIconName, pxIcon, pxPortrait, type PixelIconName } from './ui/pixelArt';
import { renderTutorialHtml, TUTORIAL_STEPS } from './ui/tutorial';
import {
  addSeasonXp,
  buyCosmeticWithSeeds,
  claimSeasonPassTier,
  getAlbumStats,
  getLevelFromXp,
  mergeCloudProfiles,
} from './progression';
import {
  claimWeeklyReward,
  deleteAccountConfirmed,
  fetchAccountProviders,
  fetchCurrentAccount,
  fetchLeaderboard,
  fetchPlaza,
  findFriendByCode,
  loadAccountSession,
  loginWithCode,
  logoutAccount,
  registerAccount,
  reportMatchComplete,
  requestQuickMatch,
  sendPlazaChat,
  sendPlazaHeartbeat,
  syncProfileToCloud,
  updateAccountSettings,
} from './hubClient';
import {
  getLeagueForLevel,
  type AccountProvidersResponse,
  type AccountSummary,
  type LeaderboardMetric,
  type LeaderboardResponse,
  type LeaderboardScope,
  type LeagueId,
  type PlazaSnapshot,
} from '../shared/hubTypes';
import { EMOTES, isCosmeticOwned } from '../shared/cosmetics';

type ModalType =
  | null
  | 'rules'
  | 'create_online'
  | 'props'
  | 'players'
  | 'trade'
  | 'log'
  | 'chat'
  | 'tile'
  | 'card'
  | 'event'
  | 'bank'
  | 'achievements'
  | 'settings'
  | 'tutorial'
  | 'modes'
  | 'friends_here'
  | 'characters'
  | 'account'
  | 'profile'
  | 'leaderboard'
  | 'plaza'
  | 'shop';

const DEFAULT_HOUSE_RULES: HouseRules = {
  freeParkingPot: false,
  doubleOnStart: false,
  noRentInJail: false,
  buildingScarcity: true,
  valleyEvents: false,
  jailFine: 50,
};

const root = document.getElementById('app')!;
const urlCode =
  new URLSearchParams(location.search).get('codigo')?.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) ?? '';

const saved = loadSession();
const todayKey = getDailySeedString();
let profile: PlayerProfile = resetWeeklyMissionsIfNeeded(
  resetDailyMissionsIfNeeded(loadProfile(), todayKey),
  getWeekKey(),
);
const streakRes = touchDailyPlayStreak(profile, todayKey);
profile = streakRes.profile;
saveProfile(profile);
profile.settings.reducedMotion ||= matchMedia('(prefers-reduced-motion: reduce)').matches;
applyAccessibilitySettings(profile.settings);
applyCosmeticSettings(profile);
audio.setMasterVolume(profile.settings.masterVolume);
audio.setMusicVolume(profile.settings.musicVolume);
audio.setSfxVolume(profile.settings.sfxVolume);
audio.setMuted(profile.settings.muted);

let name = saved?.name ?? profile.playerName ?? '';
let avatar: AvatarId = (saved?.avatar as AvatarId) || (profile.preferredAvatar as AvatarId) || 'fox';
if (!AVATARS.some((a) => a.id === avatar)) avatar = 'fox';
let lobbyTab: 'local' | 'online' = urlCode ? 'online' : 'local';
let selectedMap: MapId = roster('mexico').some(a => a.id === avatar) ? 'mexico' : 'valle';
let menuFlow: MenuFlowState = {
  ...createInitialMenuFlow(selectedMap),
  ...(urlCode ? { step: 'character' as MenuStep, playBranch: 'online' as const, onlineIntent: 'join' as const } : {}),
};
let mfStampTimer = 0;
const initialLastMode = profile.lastMode && MODE_DESCRIPTIONS.some((m) => m.id === profile.lastMode && !m.isOnlineOnly)
  ? profile.lastMode
  : 'solo_bots';
let selectedMode: GameMode = initialLastMode;
let pickedMode: GameMode = initialLastMode;
let botCount = 2;
let shared = false;
let sharedPlayers: Array<{ name: string; avatar: AvatarId }> = [];
let sharedHumanCount = 3;
let sharedBotCount = 0;
let charGenderFilter: AvatarGenderFilter = 'all';
let fhGenderFilter: AvatarGenderFilter = 'all';
let compareAvatars: AvatarId[] = [];
let lastHumanPlayerId: string | null = null;
let moving = false;
let handoff = false;
let botDifficulty: BotDifficulty = 'medium';
let houseRules: HouseRules = { ...DEFAULT_HOUSE_RULES };
let turnTimerSec: number | null = null;
let lobbyPreview3d: CharacterPreview3D | null = null;
let lobbyMapPreview3d: MapPreview3D | null = null;
let activeChallenge: RematchChallenge | null = null;
let lastMatchChallenge: RematchChallenge | null = null;
let lastMatchXpEarned = 0;
let botCardTimer: number | null = null;
let preMoveMoney: number | null = null;
let lastTurnOwnerId = '';
let lastTradeAlertId = '';
let pendingCardOpen = false;
let pendingCardAction: (() => void) | null = null;
let heldPawnPlayerId: string | null = null;
let flippedCardKey = '';
let joinCode = urlCode || saved?.roomCode || '';
let busy = false;
let connected = false;
let isSpectator = false;
let roomCode: string | null = saved?.roomCode ?? null;
let myPlayerId: string | null = saved?.playerId ?? null;
let sessionToken: string | null = saved?.sessionToken ?? null;
let socket: GameSocket | null = null;
let localCtrl: LocalController | null = null;
let state: GameState | null = null;

// UI & 3D state
let activeModal: ModalType = null;
let achFilter: 'all' | 'unlocked' | 'locked' = 'all';
let propsFilter: PropsListFilter = 'mine';
let inspectedTileId: number | null = null;
let counterId: string | undefined;
let smartCounterDraft: SmartCounterOffer | null = null;
let tradePartnerId: string | undefined;
let coachActive = false;
let coachLayerEl: HTMLElement | null = null;
let lastEmoteSentAt = 0;
let highlightIdx = 0;
let highlightTimer: number | null = null;
let tutorialStep = 0;
let tutorialJailDemo = 'doubles';
let tutorialUpgradeLvl = 0;
let lastAnimatedMoveSeq = 0;
let lastProcessedMoneySeq = 0;
let lastDangerEmoteKey = '';
let lastShownRoundModKey = '';
function showRoundModifierPill(s: GameState): void {
  const mod = s.roundModifier;
  if (!mod || mod.round !== s.roundNumber || !fxLayerEl) return;
  const key = `${mod.id}:${mod.round}`;
  if (key === lastShownRoundModKey) return;
  lastShownRoundModKey = key;
  fxLayerEl.querySelector('.round-mod-pill')?.remove();
  const el = document.createElement('div');
  el.className = 'round-mod-pill';
  el.setAttribute('role', 'status');
  el.textContent = mod.title;
  fxLayerEl.appendChild(el);
  window.setTimeout(() => el.remove(), 4200);
}
/** Máximo un emote de peligro por turno y jugador (v3.38). */
function claimDangerEmote(s: GameState, playerId: string): boolean {
  const key = `${playerId}:${s.roundNumber}:${s.currentTurnIndex}`;
  if (key === lastDangerEmoteKey) return false;
  lastDangerEmoteKey = key;
  return true;
}
function reliefEmoteAfterMove(s: GameState, move: { playerId: string; path: number[] }): void {
  const player = s.players.find((p) => p.id === move.playerId);
  if (!player || player.bankrupt || !move.path.length) return;
  const landing = move.path[move.path.length - 1];
  const landProp = s.properties[landing];
  if (landProp?.ownerId && landProp.ownerId !== player.id && !landProp.mortgaged) return; // cae en ajena: lo maneja el emote de renta
  const passedDanger = move.path.slice(0, -1).some((tid) => {
    const pr = s.properties[tid];
    if (!pr?.ownerId || pr.ownerId === player.id || pr.mortgaged) return false;
    return isExpensiveRent(calculateRent(s, tid, 7, player.id), player.money);
  });
  if (!passedDanger || !claimDangerEmote(s, player.id)) return;
  world3d?.setPlayerMood(player.id, 'celebrate');
  showFloatingEmote(player.id, '😮‍💨');
}
let lastSeenCardSeq = 0;
let lastSeenChatCount = 0;
let lastEmoteChatId = '';
let unreadChatCount = 0;
let myMoneyFlash: '' | 'up' | 'down' = '';
let lastMyMoney: number | null = null;
let auctionTickTimer: number | null = null;
let world3d: RanchoWorld3D | null = null;
let gameShellMounted = false;
let isAutoFollowing = true;
let fxLayerEl: HTMLElement | null = null;
let diceLayerEl: HTMLElement | null = null;

// v3.14.0 Hub state (account, leaderboard, plaza, shop/pass)
let plazaTab: PlazaTab = 'plaza';
let onlineError: string | null = null;
let onlineRoomIsPublic = false;
let onlineMaxPlayers = 6;
let onlineInitialBots = 0;
let onlineRounds: number | null = 20;
let pendingInitialBots = 0;
let modesCustomOpen = false;
let currentAccount: AccountSummary | null = loadAccountSession()?.account ?? null;
let accountProviders: AccountProvidersResponse | null = null;
let accountNewRecoveryCode: string | null = null;
let accountConfirmDelete = false;
let accountBusy = false;
let accountError: string | null = null;
let lbScope: LeaderboardScope = 'global';
let lbMetric: LeaderboardMetric = 'xp';
let lbLeague: LeagueId | 'all' = 'all';
let lbData: LeaderboardResponse | null = null;
let lbLoading = false;
let lbError: string | null = null;
let plazaData: PlazaSnapshot | null = null;
let plazaLoading = false;
let plazaBusy = false;
let shopTab: ShopTab = 'pass';
let shopCategory: ShopCategory = 'flags';
let matchStartedAt = Date.now();
let hudLayerEl: HTMLElement | null = null;
let modalLayerEl: HTMLElement | null = null;
let returnFocus = '';
let toastLayerEl: HTMLElement | null = null;
let pendingActionUntil = 0;
let emotePopoverOpen = false;
let camRailCollapsed = false;
let camRailDimmed = false;
let camRailIdleTimer = 0;
let lastSummaryRound = 0;
let roundRentPaid: Record<string, number> = {};
let roundBiggestMoment: { playerId: string; amount: number; reason: string } | null = null;
let idleSleepTimer = 0;

function wakeCamRail(): void {
  camRailDimmed = false;
  const rail = hudLayerEl?.querySelector<HTMLElement>('.cam-corner-rail');
  if (rail) rail.classList.remove('is-dimmed');
  if (camRailIdleTimer) window.clearTimeout(camRailIdleTimer);
  camRailIdleTimer = window.setTimeout(() => {
    camRailDimmed = true;
    hudLayerEl?.querySelector<HTMLElement>('.cam-corner-rail')?.classList.add('is-dimmed');
  }, 3500);
}

const GUARDED_ACTIONS = new Set<ClientMessage['type']>([
  'ROLL_DICE',
  'BUY_PROPERTY',
  'DECLINE_PROPERTY',
  'END_TURN',
  'PAY_JAIL_FINE',
  'USE_JAIL_CARD',
  'PLACE_BID',
  'PASS_AUCTION',
  'RESOLVE_DEBT',
]);

function esc(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sendAction(msg: ClientMessage): void {
  audio.unlock();
  if (isSpectator) {
    if (msg.type === 'CHAT' || msg.type === 'REACTION') {
      socket?.send(msg);
      return;
    }
    showToast('Estás observando la partida.', 'info', 'eye');
    return;
  }
  if (GUARDED_ACTIONS.has(msg.type)) {
    const now = Date.now();
    if (now < pendingActionUntil) return;
    pendingActionUntil = now + 260;
  }
  if (localCtrl) {
    if (moving || handoff) return;
    localCtrl.send(msg);
  } else {
    if(!connected) return showToast('Espera a que se recupere la conexión.', 'info', 'warning');
    socket?.send(msg);
  }
}

function ensureToastLayer(): HTMLElement {
  if (toastLayerEl && document.body.contains(toastLayerEl)) return toastLayerEl;
  let existing = document.body.querySelector<HTMLElement>(':scope > #toast-layer');
  if (!existing) {
    existing = document.createElement('div');
    existing.id = 'toast-layer';
    document.body.appendChild(existing);
  }
  toastLayerEl = existing;
  return existing;
}

function showToast(msg: string, tone: 'info' | 'achievement' | 'good' = 'info', icon: PixelIconName = 'sunflower'): void {
  if (icon === 'warning') audio.playError();
  else if (tone === 'achievement') audio.playCoinGain();
  const container = ensureToastLayer();
  const el = document.createElement('div');
  el.className = `toast ${tone === 'achievement' ? 'toast-ach' : tone === 'good' ? 'toast-good' : ''}`;
  el.innerHTML = `${pxIcon(tone === 'achievement' ? 'trophy' : icon, 16)} <span>${esc(msg)}</span>`;
  el.role = icon==='warning'?'alert':'status';
  el.title = 'Toca para cerrar';
  el.addEventListener('click', () => el.remove(), { once: true });
  const deliver = () => {
    if (!container.isConnected) return;
    if (icon!=='warning' && (payments.busy || moving || Boolean(document.querySelector('.mf-step-character')))) {
      window.setTimeout(deliver, 420);
      return;
    }
    while (container.children.length >= 1) container.firstElementChild?.remove();
    container.appendChild(el);
    window.setTimeout(() => el.remove(), tone === 'achievement' ? 3200 : 2400);
  };
  deliver();
}

function showFloatingEmote(playerId: string, emoji: string, isPhrase = false): void {
  if (!fxLayerEl) return;
  const el = document.createElement('div');
  el.className = isPhrase ? 'emote-float is-phrase' : 'emote-float';
  el.textContent = emoji;
  let placed = false;
  if (world3d) {
    const pos = world3d.getPlayerWorldPos(playerId);
    if (pos) {
      const p2d = world3d.projectWorldToScreen(pos.clone().setY(pos.y + 2.3));
      if (p2d.visible) {
        el.style.left = `${p2d.x}px`;
        el.style.top = `${p2d.y}px`;
        placed = true;
      }
    }
  }
  if (!placed) {
    el.style.left = '50%';
    el.style.top = '38%';
  }
  fxLayerEl.appendChild(el);
  window.setTimeout(() => el.remove(), 1950);
}

function resetIdleSleepTimer(): void {
  if (idleSleepTimer) {
    window.clearTimeout(idleSleepTimer);
    idleSleepTimer = 0;
  }
  if (!state || state.phase === 'lobby' || state.phase === 'finished') return;
  const activeId = state.turnOrder[state.currentTurnIndex];
  const activePlayer = state.players.find((p) => p.id === activeId);
  if (!activePlayer || activePlayer.isBot || activePlayer.bankrupt) return;
  idleSleepTimer = window.setTimeout(() => {
    if (!state || state.phase === 'lobby' || state.phase === 'finished') return;
    if (state.turnOrder[state.currentTurnIndex] !== activeId) return;
    showFloatingEmote(activeId, '💤');
    world3d?.setPlayerMood(activeId, 'sad');
    audio.playClick();
  }, 18000);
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
    el.style.top = '44%';
  }
  // A single purchase may also award the three-property bonus.
  el.dataset.player = ev.playerId;
  const stacked = Array.from(fxLayerEl.querySelectorAll<HTMLElement>('.money-float'))
    .filter(label => label.dataset.player === ev.playerId).length;
  el.style.marginTop = -32 * stacked + 'px';
  fxLayerEl.appendChild(el);
  if (!profile.settings.reducedMotion && !fxLayerEl.querySelector('.edge-flash')) {
    const flash=document.createElement('div');
    flash.className=ev.delta<0 && ev.kind!=='buy'?'edge-flash cost':'edge-flash';
    if(ev.kind==='buy' || ev.kind==='festival' || ev.kind==='start'){
      for(let i=0;i<14;i++){
        const coin=document.createElement('i');
        coin.style.left=(i*7+3)+'%';
        coin.style.animationDelay=(i%5)*64+'ms';
        flash.appendChild(coin);
      }
    }
    fxLayerEl.appendChild(flash);
    setTimeout(()=>flash.remove(),1400);
  }
  window.setTimeout(() => el.remove(), 1450);
}

function getInviteUrl(): string {
  const code = state?.roomCode ?? roomCode ?? '';
  return `${location.origin}/?codigo=${code}`;
}

function copyOrShareInvite(): void {
  const code = state?.roomCode ?? roomCode ?? '';
  if (!code || code === 'LOCAL' || code === 'DIARIO') {
    showToast(`Modo ${code || 'Local'} en curso`, 'info', 'sunflower');
    return;
  }
  const url = getInviteUrl();
  if (navigator.share) {
    navigator
      .share({
        title: 'Monopolio Bravío',
        text: `Únete a mi partida de Monopolio Bravío. Código: ${code}`,
        url,
      })
      .catch(error => {
        if(error.name!=='AbortError') showToast(`Código de sala: ${code}`, 'info', 'copy');
      });
  } else if (navigator.clipboard) {
    navigator.clipboard.writeText(url).then(
      () => showToast(`Enlace de sala ${code} copiado`, 'good', 'copy'),
      () => showToast(`Código de sala: ${code}`, 'info', 'copy'),
    );
  } else {
    showToast(`Código de sala: ${code}`, 'info', 'copy');
  }
}

const payments = new ReceiptQueue();

function processMoneyEvents(nextState: GameState): void {
  const events = nextState.recentMoneyEvents ?? [];
  payments.add(receipts(nextState).filter(item=>item.seq>lastProcessedMoneySeq));
  for (const ev of events) {
    if (ev.seq <= lastProcessedMoneySeq) continue;
    lastProcessedMoneySeq = ev.seq;
    if(ev.kind==='coop') continue;
    showFloatingMoney(ev);
    world3d?.spawnMoneyEvent(ev, nextState);
    if (ev.delta < 0) {
      if (ev.kind === 'rent') {
        roundRentPaid[ev.playerId] = (roundRentPaid[ev.playerId] ?? 0) + Math.abs(ev.delta);
      }
      if (!roundBiggestMoment || Math.abs(ev.delta) > Math.abs(roundBiggestMoment.amount)) {
        roundBiggestMoment = { playerId: ev.playerId, amount: ev.delta, reason: ev.reason };
      }
    }
    if ((ev.kind === 'buy' || ev.kind === 'build' || ev.kind === 'auction') && ev.delta < 0) {
      world3d?.celebratePlayer(ev.playerId);
      if (ev.kind === 'buy') showFloatingEmote(ev.playerId, '🏠');
      if (ev.kind === 'auction') {
        const actor = nextState.players.find((p) => p.id === ev.playerId);
        if (actor?.isBot) {
          fxLayerEl?.querySelectorAll('.emote-float').forEach((n) => n.remove());
          showFloatingEmote(ev.playerId, getBotBigPlayLine(getBotPersonality(actor), 'auction'), true);
        }
      }
      if (ev.kind === 'build') {
        const actor = nextState.players.find((p) => p.id === ev.playerId);
        if (actor?.isBot) {
          fxLayerEl?.querySelectorAll('.emote-float').forEach((n) => n.remove());
          showFloatingEmote(ev.playerId, getBotBigPlayLine(getBotPersonality(actor), 'build'), true);
        } else {
          showFloatingEmote(ev.playerId, '🔨');
        }
      }
      if (ev.tileId != null) world3d?.triggerFocusZoom(ev.tileId, 0.85);
    } else if (ev.kind === 'rent' && ev.delta < 0) {
      const paid = Math.abs(ev.delta);
      const payer = nextState.players.find((p) => p.id === ev.playerId);
      if (payer && isExpensiveRent(paid, payer.money + paid) && claimDangerEmote(nextState, ev.playerId)) {
        world3d?.setPlayerMood(ev.playerId, 'sad');
        showFloatingEmote(ev.playerId, '😭');
      }
      if (ev.tileId != null) world3d?.triggerFocusZoom(ev.tileId, 0.86);
    } else if (ev.kind === 'rent' && ev.delta > 0) {
      world3d?.celebratePlayer(ev.playerId);
      const earner = nextState.players.find((p) => p.id === ev.playerId);
      if (earner?.isBot && isExpensiveRent(ev.delta, Math.max(0, earner.money - ev.delta))) {
        fxLayerEl?.querySelectorAll('.emote-float').forEach((n) => n.remove());
        showFloatingEmote(ev.playerId, getBotBigPlayLine(getBotPersonality(earner), 'rent_in'), true);
      }
    } else if (ev.kind !== 'festival') {
      world3d?.setPlayerMood(ev.playerId, ev.delta < 0 ? 'sad' : 'celebrate');
    }

    if (ev.kind === 'festival' && ev.reason.includes('Bote')) {
      audio.playJackpot();
    } else if (ev.kind === 'start') {
      audio.playStartCelebration();
    } else if (ev.kind === 'buy' && ev.delta < 0) {
      audio.playBuy();
    } else if (ev.kind === 'auction' && ev.delta < 0) {
      audio.playAuctionWin();
    } else if (ev.kind === 'build') {
      audio.playBuild();
    } else if (ev.kind === 'mortgage' && ev.delta > 0) {
      audio.playMortgage();
    } else if (ev.kind === 'mortgage' && ev.delta < 0) {
      audio.playUnmortgage();
    } else if (ev.kind === 'trade') {
      audio.playTradeComplete();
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
  pendingActionUntil = 0;
  const prev = state;
  state = nextState;
  audio.setScene(sceneFor(state, localCtrl?.shared ? state.players[0]?.id : myPlayerId));
  root.dataset.mode=state.config.mode;
  syncAuctionTimer();
  if (prev?.activeEvent?.id !== state.activeEvent?.id && state.activeEvent && state.phase !== 'lobby') {
    audio.playCard();
    if (prev && activeModal === null && state.phase !== 'finished') {
      activeModal = 'event';
    }
  }

  if (state.phase !== 'lobby') {
    if ((prev?.phase === 'lobby' || prev?.phase === 'finished') && state.phase === 'rolling' && !localCtrl && !isSpectator) {
      profile = recordGameStart(profile);
      saveProfile(profile);
      if (prev.phase === 'finished') {
        lastMyMoney = null;
        activeModal = null;
        profile.settings.cameraMode = 'follow';
        isAutoFollowing = true;
        world3d?.setCameraMode('follow');
      }
    }
    if (!prev && !localCtrl) {
      lastProcessedMoneySeq=state.recentMoneyEvents.at(-1)?.seq ?? 0;
      lastAnimatedMoveSeq=state.lastMove?.seq ?? 0;
      lastSeenCardSeq=state.lastCard?.seq ?? 0;
      lastEmoteChatId=state.chat.at(-1)?.id ?? '';
    }
    if (!gameShellMounted) mountGameShell();

    // Detect turn start chime for my turn
    const turnOwnerId = state.turnOrder[state.currentTurnIndex] ?? '';
    if (prev && turnOwnerId !== lastTurnOwnerId) {
      lastTurnOwnerId = turnOwnerId;
      if (myPlayerId && !isSpectator && turnOwnerId === myPlayerId && state.phase === 'rolling') {
        audio.playTurnStart();
      }
    }

    // Detect incoming trade alert chime
    if (prev && state.pendingTrade && state.pendingTrade.id !== lastTradeAlertId) {
      lastTradeAlertId = state.pendingTrade.id;
      if (myPlayerId && !isSpectator && state.pendingTrade.toId === myPlayerId) {
        audio.playTradeAlert();
      }
    }

    // Detect auction bid sound
    if (prev?.auction && state.auction && state.auction.highestBid > prev.auction.highestBid) {
      audio.playBid();
    }

    // Detect jail escape sound
    if (prev) {
      for (const p of state.players) {
        const oldP = prev.players.find((x) => x.id === p.id);
        if (oldP?.inJail && !p.inJail && !p.bankrupt) {
          audio.playJailEscape();
          break;
        }
      }
    }

    const move = state.lastMove;
    const animate = !!(move && move.seq > lastAnimatedMoveSeq && prev);
    const roller = prev && state.lastDice
      ? state.players.find((p) => p.stats.turnsTaken > (prev.players.find((old) => old.id === p.id)?.stats.turnsTaken ?? p.stats.turnsTaken))
      : undefined;
    if (roller && state.lastDice && diceLayerEl) {
      const ld = state.lastLuckyDie && state.lastLuckyDie.playerId === roller.id
        ? {
            face: state.lastLuckyDie.face,
            label: state.lastLuckyDie.label,
            badge: LUCKY_DIE_META[state.lastLuckyDie.face].badge,
          }
        : null;
      showRoll(diceLayerEl, state.lastDice, {
        playerName: roller.name,
        persist: animate,
        fast: Boolean(profile.settings.fastAnimations),
        luckyDie: ld,
      });
      if (state.lastDice[0] === state.lastDice[1]) audio.playDoubles();
    }
    world3d?.syncState(
      state,
      myPlayerId,
      activeModal === 'tile' ? inspectedTileId : null,
      animate ? move?.playerId : (heldPawnPlayerId ?? undefined),
    );

    // Track money delta flash for my player
    if (myPlayerId && !isSpectator) {
      const me = state.players.find((p) => p.id === myPlayerId);
      if (me) {
        if (animate && preMoveMoney === null) {
          preMoveMoney = lastMyMoney ?? me.money;
        }
        if (!animate && !moving && lastMyMoney !== null && me.money !== lastMyMoney) {
          myMoneyFlash = me.money > lastMyMoney ? 'up' : 'down';
          window.setTimeout(() => {
            myMoneyFlash = '';
          }, 650);
        }
        if (!animate && !moving) lastMyMoney = me.money;
      }
    }

    // Track unread chat count & floating emotes
    const latestChat = state.chat.at(-1);
    if (prev && latestChat && latestChat.id !== lastEmoteChatId) {
      lastEmoteChatId = latestChat.id;
      const trimmed = latestChat.text.trim();
      const reaction = resolveReaction(trimmed);
      if (reaction) {
        showFloatingEmote(latestChat.playerId, reaction.display, reaction.isPhrase);
        world3d?.setPlayerMood(latestChat.playerId, reaction.mood);
        audio.playEmote();
      }
    }
    if (state.phase !== 'finished') {
      if (lastSummaryRound === 0) {
        lastSummaryRound = state.roundNumber;
      } else if (state.roundNumber > lastSummaryRound) {
        const completed = lastSummaryRound;
        lastSummaryRound = state.roundNumber;
        void completed; // v3.37: sin gaceta ni tarjeta de evento flotantes; el detalle vive en el Diario.
        showRoundModifierPill(state);
        roundRentPaid = {};
        roundBiggestMoment = null;
      }
      resetIdleSleepTimer();
    }
    if (activeModal === 'chat') {
      lastSeenChatCount = state.chat.length;
      unreadChatCount = 0;
    } else if (state.chat.length > lastSeenChatCount) {
      unreadChatCount = state.chat.length - lastSeenChatCount;
    }

    // Detect newly drawn Chance / Community card — defer until pawn finishes walking
    if (state.lastCard && state.lastCard.seq > lastSeenCardSeq) {
      lastSeenCardSeq = state.lastCard.seq;
      if (prev) {
        if (animate || moving) {
          pendingCardOpen = true;
        } else {
          audio.playCard();
          if (activeModal === null || activeModal === 'card') {
            activeModal = 'card';
            const drawer = state.players.find((p) => p.id === state!.lastCard?.playerId);
            if (drawer?.isBot && !isSpectator) {
              if (botCardTimer) clearTimeout(botCardTimer);
              botCardTimer = window.setTimeout(() => {
                if (activeModal === 'card') {
                  activeModal = null;
                  renderHudAndModal();
                }
              }, profile.settings.fastAnimations ? 1100 : 2000);
            }
          }
        }
      }
    }

    if (animate && state.lastMove) {
      moving = true;
      lastAnimatedMoveSeq = state.lastMove.seq;
      const move = state.lastMove;
      const splitIndex = move.secondLeg?.splitIndex;
      const hasSecondLeg = Boolean(move.secondLeg && splitIndex != null && splitIndex < move.path.length);
      const firstPath = hasSecondLeg ? move.path.slice(0, splitIndex!) : move.path;
      const secondPath = hasSecondLeg ? move.path.slice(splitIndex!) : [];
      const fast = Boolean(profile.settings.fastAnimations);

      const finishMoveSequence = () => {
        heldPawnPlayerId = null;
        moving = false;
        preMoveMoney = null;
        if (state) {
          world3d?.syncState(state, myPlayerId, activeModal === 'tile' ? inspectedTileId : null);
          const meNow = myPlayerId ? state.players.find((p) => p.id === myPlayerId) : undefined;
          if (meNow && lastMyMoney !== null && meNow.money !== lastMyMoney) {
            myMoneyFlash = meNow.money > lastMyMoney ? 'up' : 'down';
            window.setTimeout(() => { myMoneyFlash = ''; }, 650);
          }
          if (meNow) lastMyMoney = meNow.money;
          reliefEmoteAfterMove(state, move);
          processMoneyEvents(state);
        }
        renderHudAndModal();
        dismissRoll(diceLayerEl, fast ? 850 : 1350);
      };

      const runSecondLeg = () => {
        if (!secondPath.length) {
          finishMoveSequence();
          return;
        }
        moving = true;
        if (move.secondLeg?.reason === 'jail') { audio.playJail(); showFloatingEmote(move.playerId, '⛓️'); }
        world3d?.playMoveAnimation(move.playerId, secondPath, false, undefined, false, finishMoveSequence);
      };

      const openCardAndHold = () => {
        pendingCardOpen = false;
        heldPawnPlayerId = move.playerId;
        moving = false;
        audio.playCard();
        pendingCardAction = () => {
          if (hasSecondLeg && secondPath.length) {
            runSecondLeg();
          } else {
            finishMoveSequence();
          }
        };
        if (activeModal === null || activeModal === 'card') {
          activeModal = 'card';
          const drawer = state?.players.find((p) => p.id === state?.lastCard?.playerId);
          if (drawer?.isBot && !isSpectator) {
            if (botCardTimer) clearTimeout(botCardTimer);
            botCardTimer = window.setTimeout(() => {
              if (activeModal === 'card') closeModal();
            }, fast ? 1200 : 2100);
          }
        }
        renderHudAndModal();
      };

      audio.playDice();
      if (move.secondLeg?.reason === 'jail' && firstPath.length === 0) {
        heldPawnPlayerId = move.playerId;
        audio.playJail();
        void showEventCue(fxLayerEl, {
          title: move.secondLeg.title,
          detail: move.secondLeg.detail,
          icon: '⛓️',
          tone: 'bad',
          durationMs: fast ? 750 : 1200,
        }).then(() => runSecondLeg());
      } else {
        world3d?.playMoveAnimation(
          move.playerId,
          firstPath,
          true,
          state.lastDice ?? undefined,
          move.passedStart && !hasSecondLeg,
          () => {
            if (pendingCardOpen && state?.lastCard) {
              openCardAndHold();
              return;
            }
            if (move.secondLeg?.reason === 'jail' && secondPath.length) {
              heldPawnPlayerId = move.playerId;
              audio.playJail();
              void showEventCue(fxLayerEl, {
                title: move.secondLeg.title,
                detail: move.secondLeg.detail,
                icon: '⛓️',
                tone: 'bad',
                durationMs: fast ? 750 : 1200,
              }).then(() => runSecondLeg());
              return;
            }
            finishMoveSequence();
          },
        );
      }
    }

    if (!moving && !pendingCardAction && !heldPawnPlayerId) processMoneyEvents(state);

    // Evaluate achievements locally (not for spectators)
    if (myPlayerId && !isSpectator) {
      // The device profile always belongs to the first human at a shared table.
      const profileId = localCtrl?.shared ? state.players[0].id : myPlayerId;
      const player = state.players.find((p) => p.id === profileId);
      for (const discoveryId of state.discoveries?.[profileId] ?? []) {
        if (profile.discoveredSecrets.includes(discoveryId)) continue;
        audio.playAchievement();
        profile.discoveredSecrets.push(discoveryId);
        profile.xp += 25;
        const discovery = RANCH_DISCOVERIES.find((item) => item.id === discoveryId);
        showToast(`Descubrimiento: ${discovery?.title ?? 'Secreto del rancho'} (+25 XP)`, 'achievement', 'telescope');
        saveProfile(profile);
      }
      const meStats = player?.stats;
      const before = prev?.players.find((p) => p.id === profileId)?.stats;
      if (before && meStats) {
        const delta = (key: keyof typeof before) => Math.max(0, Number(meStats[key] ?? 0) - Number(before[key] ?? 0));
        for (const key of Object.keys(profile.stats) as (keyof typeof profile.stats)[])
          profile.stats[key] += delta(key);
        profile.seeds += 5 * delta('propertiesBought') + 3 * delta('buildsDone');
        const today = getDailySeedString();
        for (const m of getDailyMissions(today)) {
          if (m.metric !== 'wins') profile = recordMissionProgress(profile, m.id, delta(m.metric));
        }
        const weekKey = getWeekKey();
        for (const wm of getWeeklyMissions(weekKey)) {
          if (wm.metric !== 'wins') profile = recordWeeklyMissionProgress(profile, wm.id, delta(wm.metric));
        }
        profile.bestNetWorth = Math.max(profile.bestNetWorth, calculateNetWorth(state, profileId));
        saveProfile(profile);
      }
      const evalRes = evaluateAchievements(
        meStats ?? { ...profile.stats, turnsTaken: 0, rentPaid: 0, doublesRolled: 0 },
        state,
        profileId,
        profile.unlockedAchievements,
        profile.discoveredSecrets,
        profile.bestStreak,
      );
      if (evalRes.newlyUnlocked.length > 0) {
        for (const ach of evalRes.newlyUnlocked) {
          profile.unlockedAchievements.push(ach.id);
          profile.xp += ach.xp;
          profile.seeds += 5;
          showToast(`Logro: ${ach.title} (+${ach.xp} XP, +5 sem.)`, 'achievement', 'trophy');
          audio.playAchievement();
        }
        saveProfile(profile);
      }
      // Record newly owned properties into the player's collectible album
      const activeMap = state.config.map ?? 'valle';
      for (const [tidStr, prop] of Object.entries(state.properties)) {
        if (prop.ownerId === profileId) {
          const albRes = recordCollectedProperty(profile, activeMap, Number(tidStr));
          if (albRes.isNew) {
            profile = albRes.profile;
            const tName = tilesFor(activeMap)[Number(tidStr)]?.shortName ?? tilesFor(activeMap)[Number(tidStr)]?.name ?? 'propiedad';
            showToast(`Álbum: ¡${tName} coleccionada!`, 'good', 'book');
            saveProfile(profile);
          }
        }
      }
      if (state.phase === 'finished' && prev && prev.phase !== 'finished') {
        world3d?.setCameraMode('overview');
        if (sceneFor(state, profileId).mood === 'win') audio.playWin();
        else audio.playLoss();
        if (state.winnerId) world3d?.celebratePlayer(state.winnerId);
        const myNetWorth = calculateNetWorth(state, profileId);
        if (state.config.mode === 'daily') {
          const day = state.config.seed || getDailySeedString();
          profile.dailyBestScore = Math.max(
            profile.dailyBestDate === day ? profile.dailyBestScore : 0,
            myNetWorth,
          );
          profile.dailyBestDate = day;
        }
        const won =
          state.coopWon ||
          (state.config.mode !== 'coop' &&
            (state.winnerId === profileId || (player?.team && state.winnerTeam === player.team)));
        let matchXp = won ? 120 : 40;
        if (won) {
          profile.seeds += 10;
          profile.wins += 1;
          profile.currentStreak += 1;
          profile.bestStreak = Math.max(profile.bestStreak, profile.currentStreak);
          profile.xp += 120;
          for (const dm of getDailyMissions(getDailySeedString())) {
            if (dm.metric === 'wins') profile = recordMissionProgress(profile, dm.id, 1);
          }
          for (const wm of getWeeklyMissions(getWeekKey())) {
            if (wm.metric === 'wins') profile = recordWeeklyMissionProgress(profile, wm.id, 1);
          }
          if (activeChallenge) {
            profile.rivalChallengeLevel = (profile.rivalChallengeLevel ?? 0) + 1;
            profile.xp += 25;
            profile.seeds += 8;
            matchXp += 25;
            showToast(`¡Reto superado vs ${activeChallenge.rivalName}! +25 XP, +8 sem.`, 'achievement', 'trophy');
          }
        } else {
          profile.currentStreak = 0;
          profile.xp += 40;
        }
        lastMatchXpEarned = matchXp;
        activeChallenge = null;

        // Record rival AI memory for each bot in the match
        for (const p of state.players) {
          if (p.isBot) {
            profile = recordRivalMatchResult(profile, p.avatar, Boolean(won));
          }
        }

        // Prepare concrete rematch challenge against winner bot or top bot rival
        const botPlayers = state.players.filter((p) => p.isBot);
        if (localCtrl && botPlayers.length > 0) {
          const winnerBot = botPlayers.find((b) => b.id === state!.winnerId);
          const targetBot = winnerBot ?? [...botPlayers].sort((a, b) => calculateNetWorth(state!, b.id) - calculateNetWorth(state!, a.id))[0];
          const lvlStep = profile.rivalChallengeLevel ?? 0;
          const nextDiff: BotDifficulty = lvlStep >= 2 ? 'hard' : lvlStep >= 1 ? 'medium' : (won ? 'medium' : 'easy');
          lastMatchChallenge = {
            rivalName: targetBot.name,
            rivalAvatar: targetBot.avatar,
            mode: 'duel',
            difficulty: nextDiff,
            label: `Gánale a ${targetBot.name} en Relámpago`,
          };
        } else {
          lastMatchChallenge = null;
        }

        const winnerObj = state.players.find((p) => p.id === state!.winnerId);
        profile = recordMatchHistory(profile, {
          date: getDailySeedString(),
          mode: state.config.mode,
          map: state.config.map ?? 'valle',
          won: Boolean(won),
          netWorth: myNetWorth,
          rounds: state.roundNumber,
          players: state.players.length,
          winnerName: winnerObj?.name ?? (state.winnerTeam ? `Equipo ${state.winnerTeam === 'sol' ? 'Sol' : 'Río'}` : 'Empate'),
        });
        profile = recordMissionProgress(profile, 'play_game', 1);
        profile = addSeasonXp(profile, won ? 110 : 50);
        saveProfile(profile);
        if (currentAccount) {
          const durationSec = Math.max(5, Math.round((Date.now() - matchStartedAt) / 1000));
          const albumCount = getAlbumStats(profile).totalCount;
          const matchId = `m_${state.roomCode || 'local'}_${Date.now()}`;
          void syncProfileToCloud(profile).then((synced) => {
            if (synced) {
              currentAccount = synced.account;
              profile = mergeCloudProfiles(profile, synced.profile);
              saveProfile(profile);
            }
            return reportMatchComplete({
              matchId,
              mode: state!.config.mode,
              map: state!.config.map ?? 'valle',
              won: Boolean(won),
              rounds: Math.max(1, state!.roundNumber),
              durationSec,
              xpEarned: matchXp,
              albumCount,
              roomCode: !localCtrl ? (state!.roomCode || undefined) : undefined,
            });
          });
        }
      }
    }

    renderHudAndModal();
  } else {
    unmountGameShell();
    renderLobbyView();
  }
}

function mountGameShell(): void {
  lobbyPreview3d?.dispose();
  lobbyPreview3d = null;
  lobbyMapPreview3d?.dispose();
  lobbyMapPreview3d = null;
  root.innerHTML = `
    <div class="game-shell">
      <div id="viewport-3d"></div>
      <div id="fx-overlay"></div>
      <div id="hud-layer"></div>
      <div id="coach-layer"></div>
      <div id="modal-layer"></div>
      <div id="dice-layer"></div>
    </div>
  `;
  const vp = root.querySelector<HTMLElement>('#viewport-3d')!;
  fxLayerEl = root.querySelector<HTMLElement>('#fx-overlay');
  diceLayerEl = root.querySelector<HTMLElement>('#dice-layer');
  hudLayerEl = root.querySelector<HTMLElement>('#hud-layer');
  coachLayerEl = root.querySelector<HTMLElement>('#coach-layer');
  modalLayerEl = root.querySelector<HTMLElement>('#modal-layer');
  ensureToastLayer();
  gameShellMounted = true;
  if (shouldAutoStartCoach(profile, Boolean(localCtrl))) {
    coachActive = true;
  }

  const inspect = (tileId:number) => {
    audio.unlock();
    audio.playClick();
    inspectedTileId = tileId;
    activeModal = 'tile';
    world3d?.setSelectedTile(tileId);
    renderHudAndModal();
  };
  world3d = new RanchoWorld3D(vp, {
    map:state?.config.map,
    onStep:()=>audio.playStep(),
    onDiceBounce:()=>audio.playDiceLand(),
    quality: profile.settings.quality,
    shadows: profile.settings.shadows,
    reducedMotion: profile.settings.reducedMotion,
    fastAnimations: Boolean(profile.settings.fastAnimations),
    colorblind: profile.settings.colorblind,
    onAutoFollowChange: (following) => {
      isAutoFollowing = following;
      syncFollowButtonInPlace();
    },
    onTileClick: inspect,
  });
  world3d.effectsColor(DICE[profile.dice].color);
  const activeEffect = EFFECTS[profile.equippedEffect ?? 0] ?? EFFECTS[0];
  world3d.setEffectPalette(activeEffect.colors);
  const activeTheme = BOARD_THEMES[profile.boardTheme] ?? BOARD_THEMES[0];
  world3d.setBoardThemeDef(activeTheme);
  profile.settings.cameraMode = 'follow';
  isAutoFollowing = true;
  world3d.setLocalCosmetics(profile.equippedSkin, profile.equippedFlag);
  world3d.setCameraMode('follow');
}

function getActiveTurnPlayerName(): string {
  if (!state) return 'turno';
  const currentId = state.turnOrder[state.currentTurnIndex];
  const currentPlayer = state.players.find((p) => p.id === currentId);
  return currentPlayer?.name ?? 'turno';
}

function syncFollowButtonInPlace(): void {
  hudLayerEl?.querySelector('#trail')?.setAttribute('aria-pressed',String(!!world3d?.onTrail));
  const btn = hudLayerEl?.querySelector<HTMLButtonElement>('#btn-cam-follow');
  if (!btn) return;
  const activeName = getActiveTurnPlayerName();
  btn.classList.toggle('is-following', isAutoFollowing);
  btn.classList.toggle('needs-refollow', !isAutoFollowing);
  btn.setAttribute('aria-pressed', isAutoFollowing ? 'true' : 'false');
  btn.title = isAutoFollowing ? 'Siguiendo al personaje activo' : `Reactivar seguimiento a ${activeName}`;
  const label = btn.querySelector('span');
  if (label) {
    label.textContent = isAutoFollowing ? 'Siguiendo' : 'Seguir';
  }
}

function unmountGameShell(): void {
  payments.clear();
  if (world3d) {
    world3d.dispose();
    world3d = null;
  }
  gameShellMounted = false;
  fxLayerEl = null;
  diceLayerEl = null;
  hudLayerEl = null;
  modalLayerEl = null;
  toastLayerEl = null;
  lastMyMoney = null;
}

function syncAuctionTimer(): void {
  const needsTick = Boolean(state?.phase === 'auction' || (state?.turnDeadlineAt && state.phase !== 'finished' && state.phase !== 'lobby'));
  if (needsTick) {
    if (auctionTickTimer === null) {
      auctionTickTimer = window.setInterval(() => {
        if (!state || (state.phase !== 'auction' && !state.turnDeadlineAt) || state.phase === 'finished' || state.phase === 'lobby') {
          if (auctionTickTimer !== null) {
            clearInterval(auctionTickTimer);
            auctionTickTimer = null;
          }
          return;
        }
        const timer = hudLayerEl?.querySelector('[data-auction-clock]');
        if (timer && state.auction) timer.textContent = Math.max(0, Math.ceil((state.auction.endsAt - Date.now()) / 1000)) + 's';
        const turnClock = hudLayerEl?.querySelector('[data-turn-clock]');
        if (turnClock && state.turnDeadlineAt) {
          const left = Math.max(0, Math.ceil((state.turnDeadlineAt - Date.now()) / 1000));
          turnClock.textContent = left + 's';
          turnClock.classList.toggle('is-urgent', left <= 10);
        }
      }, 1000);
    }
  } else if (auctionTickTimer !== null) {
    clearInterval(auctionTickTimer);
    auctionTickTimer = null;
  }
}

function continueLocalGame(): void {
  const save = readLocalSave();
  if (save) return startLocalGame(save);
  renderLobbyView();
  showToast('La partida guardada ya no está disponible.', 'info', 'warning');
}

function requestNewGame(): void {
  const save = readLocalSave();
  if (!save) return startLocalGame();

  const dialog = document.createElement('dialog');
  dialog.className = 'save-choice';
  dialog.setAttribute('aria-labelledby', 'save-title');
  dialog.setAttribute('aria-describedby', 'save-description');
  dialog.innerHTML = `
    <div class="modal-header">
      <h2 class="modal-title" id="save-title">${pxIcon('barn', 24)} ¿Empezar de nuevo?</h2>
    </div>
    <form method="dialog">
      <p id="save-description">Tienes una partida de <strong>${esc(save.state.players[0].name)}</strong>
        en la ronda ${save.state.roundNumber}. Si empiezas una nueva con
        <strong>${esc(name.trim() || 'Granjero')}</strong>, perderás la partida guardada.</p>
      <button class="btn btn-primary" value="continue" autofocus>Continuar partida guardada</button>
      <button class="btn btn-danger" value="replace">Reemplazar y empezar nueva</button>
      <button class="btn btn-parchment" value="cancel">Cancelar</button>
    </form>`;
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (dialog.returnValue === 'continue') return continueLocalGame();
    if (dialog.returnValue !== 'replace') return;
    // Another tab may have saved a different game while the dialog was open.
    if (readLocalSave()?.savedAt !== save.savedAt) return requestNewGame();
    startLocalGame();
  }, { once: true });
  root.appendChild(dialog);
  dialog.showModal();
}

function ensureSharedPlayers(count: number): void {
  const mapRoster = roster(selectedMap);
  const unlocked = mapRoster.filter((a) => isAvatarUnlocked(a, profile));
  const pool = unlocked.length >= 2 ? unlocked : mapRoster;
  while (sharedPlayers.length < count) {
    const idx = sharedPlayers.length;
    const used = new Set(sharedPlayers.map((p) => p.avatar));
    const pick = pool.find((a) => !used.has(a.id)) ?? pool[idx % pool.length] ?? mapRoster[idx % mapRoster.length];
    sharedPlayers.push({
      name: idx === 0 ? (name.trim() || '') : '',
      avatar: idx === 0 && isAvatarUnlocked(mapRoster.find((a) => a.id === avatar) ?? pick, profile) && !used.has(avatar) ? avatar : pick.id,
    });
  }
}

function startLocalGame(resume?: LocalSave): void {
  audio.unlock();
  audio.playClick();
  const preset = MODE_DESCRIPTIONS.find((m) => m.id === selectedMode)?.preset ?? {};
  if (!resume) profile = recordGameStart(profile);
  saveProfile(profile);

  socket?.close();
  socket = null;
  localCtrl?.dispose();
  isSpectator = false;
  lastAnimatedMoveSeq = resume?.state.lastMove?.seq ?? 0;
  lastProcessedMoneySeq = resume?.state.recentMoneyEvents.at(-1)?.seq ?? 0;
  lastSeenCardSeq = resume?.state.lastCard?.seq ?? 0;
  lastEmoteChatId = '';
  lastMyMoney = null;
  state = null;
  moving = handoff = false;
  pendingCardOpen = false;
  pendingCardAction = null;
  heldPawnPlayerId = null;
  flippedCardKey = '';
  lastSeenChatCount = 0;
  unreadChatCount = 0;
  activeModal = null;

  const weeklyEvent = getWeeklySeasonEvent(getWeekKey());
  const activeSharedPlayers = shared
    ? sharedPlayers.slice(0, sharedHumanCount).map((p, i) => ({
        name: p.name.trim() || (i === 0 ? (name.trim() || 'Jugador 1') : `Jugador ${i + 1}`),
        avatar: p.avatar,
      }))
    : undefined;
  localCtrl = new LocalController({
    shared,
    sharedPlayers: activeSharedPlayers,
    sharedBotCount: shared ? sharedBotCount : 0,
    resume,
    name: name.trim() || 'Granjero',
    avatar,
    config: { ...preset, mode: selectedMode, map: selectedMap, turnTimerSec, houseRules: { ...houseRules }, weeklyEventId: weeklyEvent.id },
    botCount,
    botDifficulty,
    onState: (s) => {
      connected = true;
      const nextId = localCtrl!.getPlayerId();
      if (myPlayerId !== nextId) {
        const nextPlayer = s.players.find((p) => p.id === nextId);
        if (localCtrl!.shared && s.phase !== 'finished' && nextPlayer && !nextPlayer.isBot && nextId !== lastHumanPlayerId) {
          handoff = true;
          lastHumanPlayerId = nextId;
        }
        myPlayerId = nextId;
        lastMyMoney = null;
        activeModal = null;
      }
      handleIncomingState(s);
    },
    onError: (msg) => showToast(msg, 'info', 'warning'),
  });
  localCtrl.setFastMode(Boolean(profile.settings.fastAnimations));
  myPlayerId = localCtrl.getPlayerId();
  lastHumanPlayerId = localCtrl.getState().players.find((p) => p.id === myPlayerId && !p.isBot)?.id ?? null;
  handleIncomingState(localCtrl.getState());
  if (!resume) {
    const botWithMem = localCtrl.getState().players.find((p) => {
      if (!p.isBot) return false;
      const m = profile.rivalMemory?.[p.avatar];
      return Boolean(m && (m.winsAgainst > 0 || m.lossesAgainst > 0));
    });
    if (botWithMem) {
      const mem = profile.rivalMemory?.[botWithMem.avatar];
      showToast(`${botWithMem.name}: ${getRivalMemoryLine(botWithMem.name, getBotPersonality(botWithMem), mem)}`, 'info', 'bot');
    }
  }
}

function connectToRoom(code: string, mode: 'join' | 'reconnect' | 'spectate'): void {
  localCtrl?.dispose();
  localCtrl = null;
  socket?.close();
  isSpectator = mode === 'spectate';
  roomCode = code.toUpperCase();
  lastAnimatedMoveSeq = 0;
  lastProcessedMoneySeq = 0;
  lastSeenCardSeq = 0;
  lastSeenChatCount = 0;
  lastEmoteChatId = '';
  unreadChatCount = 0;

  socket = new GameSocket(roomCode, {
    onStatus: (isConn) => {
      // OPEN only confirms transport. Wait for an authenticated snapshot.
      if (isConn) return;
      connected = false;
      if (state && state.phase !== 'lobby') renderHudAndModal();
      else renderLobbyView();
    },
    onOpen: () => {
      if (mode === 'spectate') {
        socket?.send({ type: 'SPECTATE', name: name.trim() || 'Espectador' });
      } else if (mode === 'reconnect' && myPlayerId && sessionToken) {
        socket?.send({ type: 'RECONNECT', playerId: myPlayerId, sessionToken });
      } else {
        socket?.send({ type: 'JOIN', name: name.trim() || 'Granjero', avatar });
      }
    },
    onMessage: (msg) => {
      if (msg.type === 'SPECTATOR') {
        isSpectator = true;
        connected = true;
        busy = false;
        roomCode = msg.roomCode;
        myPlayerId = null;
        sessionToken = null;
        history.replaceState(null, '', `${location.pathname}?codigo=${msg.roomCode}`);
        showToast('Entraste en modo espectador', 'info', 'eye');
        return;
      }
      if (msg.type === 'SESSION') {
        // Subsequent socket opens must reclaim the same seat.
        isSpectator = false;
        mode = 'reconnect';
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
        onlineError = null;
        if (pendingInitialBots > 0) {
          const toAdd = pendingInitialBots;
          pendingInitialBots = 0;
          for (let i = 0; i < toAdd; i++) {
            socket?.send({ type: 'ADD_BOT', difficulty: botDifficulty });
          }
        }
        // Keep the live canvas and its HUD mounted when reclaiming a seat.
        return;
      }
      if (msg.type === 'ERROR') {
        busy = false;
        showToast(msg.message, 'info', 'warning');
        if (msg.message.includes('Sesión no encontrada')) {
          clearSession();
          isSpectator = false;
          myPlayerId = null;
          sessionToken = null;
          roomCode = null;
          state = null;
          activeModal = null;
          moving = false;
          unmountGameShell();
          socket?.close();
          socket = null;
        }
        if (state && state.phase !== 'lobby') renderHudAndModal();
        else renderLobbyView();
        return;
      }
      if (msg.type === 'STATE') {
        connected = true;
        const seat = myPlayerId ? msg.state.players.find(p => p.id === myPlayerId) : undefined;
        if (seat && sessionToken && seat.avatar !== avatar) {
          avatar = seat.avatar;
          saveSession({roomCode: msg.state.roomCode, playerId: seat.id, sessionToken, name: seat.name, avatar});
          showToast('Tu ficha en esta sala es ' + (AVATARS.find(a => a.id === avatar)?.name ?? seat.name));
        }
        handleIncomingState(msg.state);
      }
    },
  });
}

async function handleCreateRoom(overridePublic?: boolean): Promise<void> {
  audio.unlock();
  if (!name.trim()) name = 'Granjero';
  const isPublic = overridePublic ?? onlineRoomIsPublic;
  busy = true;
  onlineError = null;
  refreshCurrentView();
  try {
    const modeToUse: GameMode = selectedMode === 'online' ? 'classic' : selectedMode;
    const data = await createRoom(
      {
        mode: modeToUse,
        map: selectedMap,
        maxRounds: menuFlow.customRounds !== 'auto' ? menuFlow.customRounds : onlineRounds,
        maxPlayers: Math.max(2, Math.min(6, onlineMaxPlayers)),
        botDifficulty,
        turnTimerSec,
        houseRules: { ...houseRules },
        weeklyEventId: getWeeklySeasonEvent(getWeekKey()).id,
      },
      {
        isPublic,
        hostName: currentAccount?.publicName || name.trim() || 'Anfitrión',
        hostAvatar: avatar,
      },
    );
    pendingInitialBots = Math.max(0, Math.min(onlineMaxPlayers - 1, onlineInitialBots));
    activeModal = null;
    joinCode = data.code;
    roomCode = data.code;
    onlineError = null;
    showToast(isPublic ? `Sala pública ${data.code} creada.` : `Sala privada ${data.code} creada.`, 'good', isPublic ? 'globe' : 'users');
    connectToRoom(data.code, 'join');
  } catch (err) {
    busy = false;
    pendingInitialBots = 0;
    const message = err instanceof Error ? err.message : 'No se pudo crear la sala. Revisa tu conexión e intenta de nuevo.';
    onlineError = message;
    showToast(message, 'info', 'warning');
    refreshCurrentView();
  }
}

async function handleJoinRoom(): Promise<void> {
  audio.unlock();
  if (!name.trim()) name = 'Granjero';
  const code = joinCode.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length < 4) {
    onlineError = 'Ingresa un código de sala de 4 a 6 letras.';
    showToast(onlineError, 'info', 'warning');
    refreshCurrentView();
    return;
  }
  busy = true;
  onlineError = null;
  refreshCurrentView();
  try {
    const res = await fetch(`/api/rooms/${code}`);
    if (res.status === 404) {
      busy = false;
      onlineError = `No encontramos una sala con el código ${code}. Revisa las letras e intenta de nuevo.`;
      showToast(onlineError, 'info', 'warning');
      refreshCurrentView();
      return;
    }
    const info = await res.json().catch(() => null) as { phase?: string } | null;
    const isReconnect = Boolean(saved && saved.roomCode === code && saved.playerId && saved.sessionToken);
    if (info?.phase && info.phase !== 'lobby' && !isReconnect) {
      busy = false;
      onlineError = `La sala ${code} ya empezó. Puedes entrar como observador.`;
      showToast(`La sala ${code} ya empezó. Entrando en modo observador…`, 'info', 'eye');
      activeModal = null;
      connectToRoom(code, 'spectate');
      return;
    }
    activeModal = null;
    connectToRoom(code, 'join');
  } catch {
    busy = false;
    onlineError = 'No se pudo conectar con el servidor. Intenta de nuevo en un momento.';
    showToast(onlineError, 'info', 'warning');
    refreshCurrentView();
  }
}

async function handleSpectateRoom(): Promise<void> {
  audio.unlock();
  const code = joinCode.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length < 4) {
    showToast('Ingresa un código válido para observar.', 'info', 'warning');
    return;
  }
  busy = true;
  renderLobbyView();
  try {
    const res = await fetch(`/api/rooms/${code}`);
    if (res.status === 404) {
      busy = false;
      showToast('No encontramos una sala con ese código.', 'info', 'warning');
      renderLobbyView();
      return;
    }
    connectToRoom(code, 'spectate');
  } catch {
    busy = false;
    showToast('No se pudo conectar con el servidor.', 'info', 'warning');
    renderLobbyView();
  }
}

function handleLeaveRoom(): void {
  moving=handoff=false;
  pendingCardOpen = false;
  preMoveMoney = null;
  if (botCardTimer) { clearTimeout(botCardTimer); botCardTimer = null; }
  isSpectator = false;
  localCtrl?.dispose();
  localCtrl = null;
  socket?.close();
  socket = null;
  clearSession();
  roomCode = null;
  joinCode = '';
  myPlayerId = null;
  sessionToken = null;
  state = null;
  activeModal = null;
  unmountGameShell();
  history.replaceState(null, '', location.pathname);
  renderLobbyView();
}

function logToneIcon(tone: string): PixelIconName {
  switch (tone) {
    case 'dice':
      return 'dice';
    case 'card':
      return 'card';
    case 'good':
      return 'coin';
    case 'warn':
      return 'warning';
    case 'bad':
      return 'cross';
    default:
      return 'scroll';
  }
}

function renderModalHtml(): string {
  if (state?.phase === 'finished') {
    return `
      <div class="modal-backdrop">
        <div class="modal-sheet modal-wide">
          <div class="sheet-handle"></div>
          <div class="modal-header">
            <span class="modal-title">${pxIcon('trophy', 22)} <span>Fin de la Partida</span></span>
          </div>
          <div class="modal-body">${renderWinnerHtml(state, { myPlayerId, isSpectator, isLocal: !!localCtrl, profile, xpEarned: lastMatchXpEarned, challenge: lastMatchChallenge })}</div>
        </div>
      </div>
    `;
  }
  if (!activeModal) return '';

  let titleIcon: PixelIconName = 'sunflower';
  let title = '';
  let body = '';

  if (activeModal === 'rules') {
    titleIcon = 'book';
    title = 'Reglas de Monopolio Bravío';
    body = renderRulesHtml(state?.config.map ?? selectedMap);
  } else if (activeModal === 'bank' && state) {
    titleIcon = 'townhall';
    title = 'La Banca y Tu Cartera';
    body = renderBankModalHtml(state, myPlayerId);
  } else if (activeModal === 'tutorial') {
    titleIcon = 'lamp';
    title = 'Guía del Valle · 60 s';
    body = renderTutorialHtml(tutorialStep, tutorialJailDemo, tutorialUpgradeLvl);
  } else if (activeModal === 'achievements') {
    titleIcon = 'trophy';
    title = 'Perfil · Álbum y Logros';
    body = renderProfileTabBarHtml('achievements') + renderAchievementsModalHtml(profile, achFilter, avatar);
  } else if (activeModal === 'profile') {
    titleIcon = 'trophy';
    title = 'Perfil · Misiones';
    body = renderProfileTabBarHtml('missions') + renderProfileMissionsHtml(profile);
  } else if (activeModal === 'modes') {
    titleIcon = 'sparkle';
    title = 'Elige un modo';
    body = renderModePickerModalHtml({
      selectedMode: pickedMode,
      shared,
      map: selectedMap,
      houseRules,
      botCount,
      botDifficulty,
      turnTimerSec,
      playerName: name,
      customOpen: modesCustomOpen,
    });
  } else if (activeModal === 'friends_here') {
    ensureSharedPlayers(sharedHumanCount);
    titleIcon = 'users';
    title = 'Con amigos aquí';
    body = renderFriendsHereModalHtml({
      map: selectedMap,
      humanCount: sharedHumanCount,
      botCount: sharedBotCount,
      players: sharedPlayers,
      profile,
      selectedMode,
      genderFilter: fhGenderFilter,
    });
  } else if (activeModal === 'characters') {
    titleIcon = 'users';
    title = 'Personajes y mapa';
    body = renderCharactersModalHtml({
      map: selectedMap,
      name,
      avatar,
      profile,
      genderFilter: charGenderFilter,
      compareIds: compareAvatars,
    });
  } else if (activeModal === 'settings') {
    titleIcon = 'gear';
    title = localCtrl?'Pausa · Partida guardada':'Ajustes y menú';
    body = renderSettingsModalHtml(profile, audio.getSettings(), Boolean(gameShellMounted));
    if(!localCtrl && state?.roomCode) body=`<div class="invite"><strong>Sala ${esc(state.roomCode)}</strong><button class="btn btn-primary" id="invite-copy">Copiar código</button><button class="btn btn-parchment" id="invite-share">Invitar</button></div>`+body;
    if(localCtrl) body='<button id="resume" class="btn btn-primary btn-hero">Reanudar</button>'+body.replace('> Salir</button>', '> Guardar y salir</button>');
  } else if (activeModal === 'players' && state) {
    titleIcon = 'users';
    title = 'Vecinos en Partida';
    body = renderPlayersModalHtml(state, myPlayerId ?? '', profile.rivalMemory);
  } else if (activeModal === 'props' && state && myPlayerId) {
    titleIcon = 'barn';
    title = state?.config.map==='mexico'?'Locales y Fincas':'Propiedades';
    body = renderMyPropertiesHtml(state, myPlayerId, false, propsFilter);
  } else if (activeModal === 'trade' && state && myPlayerId) {
    titleIcon = 'trade';
    title = 'Trueque entre Vecinos';
    body = renderTradeModalHtml(state, myPlayerId, tradePartnerId, counterId, smartCounterDraft);
  } else if (activeModal === 'tile' && state && inspectedTileId !== null) {
    titleIcon = 'house';
    title = tilesFor(state.config.map)[inspectedTileId].name;
    body = renderTileInspectorHtml(state, inspectedTileId, myPlayerId ?? '');
  } else if (activeModal === 'card' && state?.lastCard) {
    titleIcon = state.lastCard.card.deck === 'chance' ? 'board' : 'mailbox';
    title = state.lastCard.card.deck === 'chance' ? 'Pregón de la Suerte' : 'Buzón del Ministerio';
    const drawer = state.players.find((p) => p.id === state!.lastCard?.playerId);
    const key = `card:${state.lastCard.seq}`;
    const flipped = Boolean(profile.settings.reducedMotion) || flippedCardKey === key;
    if (!flipped) {
      window.setTimeout(() => {
        flippedCardKey = key;
        const inner = modalLayerEl?.querySelector('.card-flip-inner');
        if (inner) inner.classList.add('is-flipped');
      }, 120);
    }
    body = renderCardDrawnModalHtml(state.lastCard, state.config.map, drawer?.money, flipped);
  } else if (activeModal === 'event' && state?.activeEvent) {
    titleIcon = 'festival';
    title = 'Evento del Valle';
    const key = `event:${state.activeEvent.id}:${state.roundNumber}`;
    const flipped = Boolean(profile.settings.reducedMotion) || flippedCardKey === key;
    if (!flipped) {
      window.setTimeout(() => {
        flippedCardKey = key;
        const inner = modalLayerEl?.querySelector('.card-flip-inner');
        if (inner) inner.classList.add('is-flipped');
      }, 120);
    }
    body = renderEventCardHtml(state.activeEvent, flipped);
  } else if (activeModal === 'log' && state) {
    titleIcon = 'scroll';
    title = 'Diario y Cartas';
    const lastCardBanner = state.lastCard
      ? `<div class="last-card-mini">
          <div class="lcm-head">${pxIcon('card', 18)} <strong>Última carta: ${esc(state.lastCard.card.title)}</strong></div>
          <div class="lcm-text">${esc(state.lastCard.card.text)} <em>(${esc(state.lastCard.playerName)})</em></div>
        </div>`
      : '';
    body = `
      ${lastCardBanner}
      <details class="ledger"><summary>Movimientos de dinero</summary>
      ${receipts(state).reverse().map(r=>`<p><b>${esc(r.title)} · $${r.amount}</b><br>${esc(r.concept)}<br>${esc(r.route)}<br>Saldo · ${esc(r.balances)}</p>`).join('') || 'Todavía no hay pagos.'}</details>
      <div class="log-list">
        ${state.log.length === 0
          ? `<div class="parchment-notice">${pxIcon('scroll', 18)} <span>Aún no hay movimientos registrados en el diario.</span></div>`
          : state.log
              .slice(0, 40)
              .map(
                (l) => `
              <div class="log-item tone-${l.tone}">
                <span class="log-ico">${pxIcon(logToneIcon(l.tone), 16)}</span>
                <span>${esc(l.text)}</span>
              </div>`,
              )
              .join('')}
      </div>
    `;
  } else if (activeModal === 'chat' && state) {
    titleIcon = 'chat';
    title = 'Chat Vecinal';
    const quickPhrases = [
      'Buena suerte',
      'Qué buena jugada',
      'Excelente trato',
      'A pagar renta',
      'Qué bonito clima',
      'Gran partida',
    ];
    const unlockedEmoteChars = EMOTES.filter((e) =>
      isCosmeticOwned(`emote:${e.id}`, profile.ownedCosmetics ?? [], e.shopSeeds, profile.seeds),
    ).map((e) => e.emoji);
    const allEmotes = Array.from(new Set([...QUICK_EMOTES, ...unlockedEmoteChars]));
    const blockedChat = new Set(profile.blockedUsers ?? []);
    const visibleChat = state.chat.filter((c) => !blockedChat.has(c.playerId) && !blockedChat.has(c.playerName));
    body = `
      <div class="emote-bar" aria-label="Reacciones rápidas">
        ${allEmotes.map((em) => `<button type="button" class="emote-btn" data-emote="${esc(em)}" aria-label="Enviar reacción ${esc(em)}">${esc(em)}</button>`).join('')}
      </div>
      <div class="quick-chat-grid">
        ${quickPhrases
          .map((t) => `<button type="button" class="quick-chat-btn" data-quick-chat="${esc(t)}">${esc(t)}</button>`)
          .join('')}
      </div>
      <div class="chat-feed">
        ${
          profile.chatMuted
            ? `<div class="parchment-notice">${pxIcon('soundOff', 18)} <span>Chat silenciado. Puedes reactivarlo desde la Plaza.</span></div>`
            : visibleChat.length === 0
              ? `<div class="parchment-notice">${pxIcon('chat', 18)} <span>Saluda a tus vecinos en la plaza.</span></div>`
              : visibleChat
                  .map((c) => {
                    const sender = state?.players.find((p) => p.id === c.playerId);
                    return `
                    <div class="chat-bubble ${c.playerId === myPlayerId ? 'is-me' : ''}">
                      <span class="cb-avatar">${sender ? pxPortrait(sender.avatar, 28) : pxIcon('users', 20)}</span>
                      <div class="cb-content">
                        <strong>${esc(c.playerName)}</strong>
                        <p>${esc(c.text)}</p>
                      </div>
                    </div>`;
                  })
                  .join('')
        }
      </div>
      <form id="chat-form" class="chat-form">
        <input class="parchment-input" id="chat-input" type="text" maxlength="140" placeholder="Escribe un mensaje..." />
        <button class="btn btn-primary" type="submit">Enviar</button>
      </form>
    `;
  } else if (activeModal === 'account') {
    titleIcon = 'shield';
    title = 'Perfil · Cuenta';
    body = renderProfileTabBarHtml('account') + renderAccountModalHtml({
      profile,
      account: currentAccount,
      providers: accountProviders,
      newRecoveryCode: accountNewRecoveryCode,
      confirmDelete: accountConfirmDelete,
      busy: accountBusy,
      avatar,
      error: accountError,
    });
  } else if (activeModal === 'leaderboard') {
    titleIcon = 'trophy';
    title = 'Perfil · Tabla';
    body = renderProfileTabBarHtml('leaderboard') + renderLeaderboardModalHtml({
      data: lbData,
      scope: lbScope,
      metric: lbMetric,
      league: lbLeague,
      account: currentAccount,
      profile,
      loading: lbLoading,
      error: lbError,
    });
  } else if (activeModal === 'plaza') {
    titleIcon = 'globe';
    title = plazaTab === 'private' ? 'Sala Privada' : 'Plaza y Sala Online';
    body = renderPlazaContentHtml({
      plaza: plazaData,
      profile,
      account: currentAccount,
      busy: plazaBusy || busy,
      loading: plazaLoading,
      tab: plazaTab,
      joinCode,
      map: selectedMap,
      avatar,
      onlineError,
    });
  } else if (activeModal === 'create_online') {
    titleIcon = onlineRoomIsPublic ? 'globe' : 'users';
    title = 'Crear partida online';
    body = renderCreateOnlineContentHtml({
      isPublic: onlineRoomIsPublic,
      map: selectedMap,
      mode: selectedMode === 'online' ? 'classic' : selectedMode,
      maxPlayers: onlineMaxPlayers,
      initialBots: onlineInitialBots,
      botDifficulty,
      maxRounds: onlineRounds,
      houseRules: houseRules as Record<string, boolean | number | undefined>,
      busy,
      error: onlineError,
    });
  } else if (activeModal === 'shop') {
    titleIcon = 'gift';
    title = 'Tienda y Pase Gratis';
    body = renderShopAndPassModalHtml({
      profile,
      tab: shopTab,
      category: shopCategory,
    });
  }

  const isCardModal = activeModal === 'card' || activeModal === 'event';
  const isTileModal = activeModal === 'tile';
  const isModesModal = activeModal === 'modes';
  const isCharsModal = activeModal === 'characters';
  const showBackBtn = ['modes', 'characters', 'achievements', 'profile', 'settings', 'rules', 'tutorial', 'account', 'leaderboard', 'plaza', 'shop'].includes(activeModal ?? '');
  return `
    <div class="modal-backdrop${isCardModal ? ' is-card-backdrop' : ''}${isModesModal ? ' is-modes-backdrop' : ''}" id="modal-backdrop">
      <div class="modal-sheet${isCardModal ? ' is-card-sheet' : ''}${isTileModal ? ' is-tile-sheet' : ''}${isModesModal ? ' is-modes-sheet' : ''}${isCharsModal ? ' is-characters-sheet' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <div class="sheet-handle"></div>
        <div class="modal-header">
          <div class="modal-header-left">
            ${showBackBtn ? `<button type="button" class="modal-back-btn" id="btn-modal-back" aria-label="Volver">← Volver</button>` : ''}
            <span class="modal-title">${pxIcon(titleIcon, 20)} <span>${esc(title)}</span></span>
          </div>
          <button type="button" class="wood-icon-btn" id="btn-close-modal" aria-label="Cerrar">${pxIcon('cross', 18)}</button>
        </div>
        <div class="modal-body">${body}</div>
      </div>
    </div>
  `;
}

function closeModal(): void {
  const wasCard = activeModal === 'card';
  if (wasCard && botCardTimer) {
    clearTimeout(botCardTimer);
    botCardTimer = null;
  }
  counterId = undefined;
  smartCounterDraft = null;
  activeModal = null;
  world3d?.setSelectedTile(null);
  if (wasCard && pendingCardAction) {
    const next = pendingCardAction;
    pendingCardAction = null;
    next();
    return;
  }
  if (gameShellMounted) renderHudAndModal();
  else renderLobbyView();
}

function refreshCurrentView(): void {
  if (gameShellMounted) renderHudAndModal();
  else renderLobbyView();
}

function triggerCloudSyncQuiet(): void {
  if (!currentAccount) return;
  void syncProfileToCloud(profile).then((res) => {
    if (!res) return;
    currentAccount = res.account;
    profile = mergeCloudProfiles(profile, res.profile);
    saveProfile(profile);
  });
}

async function loadLeaderboardView(): Promise<void> {
  lbLoading = true;
  lbError = null;
  if (activeModal === 'leaderboard') refreshCurrentView();
  try {
    lbData = await fetchLeaderboard({ scope: lbScope, metric: lbMetric, league: lbLeague });
  } catch (err) {
    lbError = err instanceof Error ? err.message : 'No se pudo cargar la tabla.';
  } finally {
    lbLoading = false;
    if (activeModal === 'leaderboard') refreshCurrentView();
  }
}

async function loadPlazaView(): Promise<void> {
  plazaLoading = true;
  if (activeModal === 'plaza') refreshCurrentView();
  try {
    await sendPlazaHeartbeat({
      name: currentAccount?.publicName || name || 'Invitado',
      avatar,
      frame: String(profile.frame ?? 0),
      friendCode: currentAccount?.friendCode,
      roomCode: roomCode ?? undefined,
    });
    plazaData = await fetchPlaza();
  } catch {
    // keep previous snapshot
  } finally {
    plazaLoading = false;
    if (activeModal === 'plaza') refreshCurrentView();
  }
}

function openAccountModal(): void {
  accountError = null;
  accountConfirmDelete = false;
  activeModal = 'account';
  refreshCurrentView();
  if (!accountProviders) {
    void fetchAccountProviders().then((p) => {
      accountProviders = p;
      if (activeModal === 'account') refreshCurrentView();
    });
  }
}

function openLeaderboardModal(): void {
  const myLeague = getLeagueForLevel(getLevelFromXp(profile.xp).level);
  lbLeague = myLeague.id;
  activeModal = 'leaderboard';
  void loadLeaderboardView();
}

function openProfileModal(): void {
  activeModal = 'profile';
  refreshCurrentView();
}

function openPlazaModal(tab: PlazaTab = 'plaza'): void {
  plazaTab = tab;
  activeModal = 'plaza';
  if (tab === 'plaza') {
    void loadPlazaView();
  } else {
    refreshCurrentView();
  }
}

function openShopModal(): void {
  activeModal = 'shop';
  refreshCurrentView();
}

function bindHubModalEvents(container: HTMLElement): void {
  container.querySelectorAll<HTMLButtonElement>('[data-profile-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.profileTab as ProfileTab;
      if (target === 'missions') openProfileModal();
      else if (target === 'account') openAccountModal();
      else if (target === 'leaderboard') openLeaderboardModal();
      else if (target === 'achievements') {
        activeModal = 'achievements';
        refreshCurrentView();
      }
    });
  });
  if (activeModal === 'profile') {
    container.querySelectorAll<HTMLButtonElement>('[data-home-claim-daily]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.homeClaimDaily || '';
        const xp = Number(btn.dataset.claimXp) || 0;
        const seeds = Number(btn.dataset.claimSeeds) || 0;
        if (!id) return;
        audio.unlock();
        audio.playAchievement();
        profile = addSeasonXp(claimMissionReward(profile, id, xp, seeds), 40);
        saveProfile(profile);
        triggerCloudSyncQuiet();
        showToast(`¡Misión diaria reclamada! +${xp} XP · +${seeds} sem. · +40 Temp.`, 'achievement', 'gift');
        refreshCurrentView();
      });
    });
    container.querySelectorAll<HTMLButtonElement>('[data-home-claim-weekly]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.homeClaimWeekly || '';
        const xp = Number(btn.dataset.claimXp) || 0;
        const seeds = Number(btn.dataset.claimSeeds) || 0;
        if (!id) return;
        audio.unlock();
        audio.playAchievement();
        profile = addSeasonXp(claimWeeklyMissionReward(profile, id, xp, seeds), 90);
        saveProfile(profile);
        triggerCloudSyncQuiet();
        showToast(`¡Misión semanal reclamada! +${xp} XP · +${seeds} sem. · +90 Temp.`, 'achievement', 'gift');
        refreshCurrentView();
      });
    });
    return;
  }
  if (activeModal === 'account') {
    container.querySelector('#btn-copy-recovery-code')?.addEventListener('click', () => {
      const code = accountNewRecoveryCode || '';
      if (!code) return;
      navigator.clipboard?.writeText(code).then(
        () => showToast('Código de recuperación copiado.', 'good', 'copy'),
        () => showToast(`Código: ${code}`, 'info', 'copy'),
      );
    });
    container.querySelector('#btn-copy-friend-code-acc')?.addEventListener('click', () => {
      const code = currentAccount?.friendCode || '';
      if (!code) return;
      navigator.clipboard?.writeText(code).then(
        () => showToast(`Código de amigo ${code} copiado.`, 'good', 'copy'),
        () => showToast(`Código: ${code}`, 'info', 'copy'),
      );
    });
    container.querySelector('#btn-register-account')?.addEventListener('click', async () => {
      const pubInput = container.querySelector<HTMLInputElement>('#input-reg-public-name');
      const optInput = container.querySelector<HTMLInputElement>('#chk-reg-optin');
      const publicName = (pubInput?.value ?? name).trim();
      const optInLeaderboard = Boolean(optInput?.checked && publicName.length > 0);
      accountBusy = true;
      accountError = null;
      refreshCurrentView();
      try {
        const res = await registerAccount({
          publicName,
          avatar,
          optInLeaderboard,
          profile: { ...profile, publicName, optInLeaderboard, updatedAt: Date.now() },
        });
        currentAccount = res.account;
        accountNewRecoveryCode = res.recoveryCode;
        profile = mergeCloudProfiles(profile, res.profile);
        saveProfile(profile);
        if (publicName && !name.trim()) name = publicName;
        showToast('¡Cuenta creada! Guarda tu código de recuperación.', 'achievement', 'shield');
      } catch (err) {
        accountError = err instanceof Error ? err.message : 'No se pudo crear la cuenta.';
      } finally {
        accountBusy = false;
        refreshCurrentView();
      }
    });
    container.querySelector('#btn-login-account')?.addEventListener('click', async () => {
      const codeInput = container.querySelector<HTMLInputElement>('#input-login-recovery-code');
      const code = (codeInput?.value ?? '').trim();
      if (!code) {
        accountError = 'Escribe tu código MB-XXXX-XXXX-XXXX.';
        refreshCurrentView();
        return;
      }
      accountBusy = true;
      accountError = null;
      refreshCurrentView();
      try {
        const res = await loginWithCode(code, profile);
        currentAccount = res.account;
        accountNewRecoveryCode = null;
        profile = mergeCloudProfiles(profile, res.profile);
        saveProfile(profile);
        if (res.account.publicName) name = res.account.publicName;
        showToast('¡Cuenta conectada! Progreso sincronizado.', 'good', 'shield');
      } catch (err) {
        accountError = err instanceof Error ? err.message : 'No se pudo entrar.';
      } finally {
        accountBusy = false;
        refreshCurrentView();
      }
    });
    container.querySelector('#btn-save-account-settings')?.addEventListener('click', async () => {
      const pubInput = container.querySelector<HTMLInputElement>('#input-account-public-name');
      const optInput = container.querySelector<HTMLInputElement>('#chk-account-optin');
      accountBusy = true;
      accountError = null;
      refreshCurrentView();
      try {
        const res = await updateAccountSettings({
          publicName: (pubInput?.value ?? '').trim(),
          optInLeaderboard: Boolean(optInput?.checked),
          avatar,
        });
        currentAccount = res.account;
        profile = mergeCloudProfiles(profile, res.profile);
        saveProfile(profile);
        showToast('Preferencias de cuenta guardadas.', 'good', 'check');
      } catch (err) {
        accountError = err instanceof Error ? err.message : 'No se pudo guardar.';
      } finally {
        accountBusy = false;
        refreshCurrentView();
      }
    });
    container.querySelector('#btn-sync-account-now')?.addEventListener('click', async () => {
      accountBusy = true;
      accountError = null;
      refreshCurrentView();
      const res = await syncProfileToCloud(profile);
      accountBusy = false;
      if (res) {
        currentAccount = res.account;
        profile = mergeCloudProfiles(profile, res.profile);
        saveProfile(profile);
        showToast('Progreso sincronizado en la nube.', 'good', 'check');
      } else {
        accountError = 'No se pudo sincronizar ahora.';
      }
      refreshCurrentView();
    });
    container.querySelector('#btn-logout-account')?.addEventListener('click', async () => {
      accountBusy = true;
      refreshCurrentView();
      await logoutAccount();
      currentAccount = null;
      accountNewRecoveryCode = null;
      accountConfirmDelete = false;
      accountBusy = false;
      showToast('Sesión cerrada. Tu progreso local sigue aquí.', 'info', 'door');
      refreshCurrentView();
    });
    container.querySelector('#btn-delete-account-step1')?.addEventListener('click', () => {
      accountConfirmDelete = true;
      refreshCurrentView();
    });
    container.querySelector('#btn-delete-account-cancel')?.addEventListener('click', () => {
      accountConfirmDelete = false;
      refreshCurrentView();
    });
    container.querySelector('#btn-delete-account-confirm')?.addEventListener('click', async () => {
      accountBusy = true;
      refreshCurrentView();
      try {
        await deleteAccountConfirmed();
        currentAccount = null;
        accountNewRecoveryCode = null;
        accountConfirmDelete = false;
        showToast('Cuenta y datos en la nube borrados.', 'info', 'cross');
      } catch (err) {
        accountError = err instanceof Error ? err.message : 'No se pudo borrar.';
      } finally {
        accountBusy = false;
        refreshCurrentView();
      }
    });
  }

  if (activeModal === 'leaderboard') {
    container.querySelectorAll<HTMLButtonElement>('[data-lb-scope]').forEach((btn) => {
      btn.addEventListener('click', () => {
        lbScope = btn.dataset.lbScope === 'weekly' ? 'weekly' : 'global';
        void loadLeaderboardView();
      });
    });
    container.querySelectorAll<HTMLButtonElement>('[data-lb-metric]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const m = btn.dataset.lbMetric;
        lbMetric = m === 'wins' || m === 'album' ? m : 'xp';
        void loadLeaderboardView();
      });
    });
    container.querySelectorAll<HTMLButtonElement>('[data-lb-league]').forEach((btn) => {
      btn.addEventListener('click', () => {
        lbLeague = (btn.dataset.lbLeague || 'all') as LeagueId | 'all';
        void loadLeaderboardView();
      });
    });
    container.querySelector('#btn-claim-weekly-lb')?.addEventListener('click', async () => {
      try {
        const res = await claimWeeklyReward();
        profile = mergeCloudProfiles(profile, res.profile);
        saveProfile(profile);
        audio.playAchievement();
        showToast(`¡Premio semanal! +${res.seeds} sem. · +${res.xp} XP`, 'achievement', 'gift');
        void loadLeaderboardView();
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Sin premio disponible.', 'info', 'warning');
      }
    });
    container.querySelector('#btn-lb-enable-optin')?.addEventListener('click', async () => {
      try {
        const fallbackName = currentAccount?.publicName || name.trim() || 'Jugador Bravío';
        const res = await updateAccountSettings({ publicName: fallbackName, optInLeaderboard: true });
        currentAccount = res.account;
        profile = mergeCloudProfiles(profile, res.profile);
        saveProfile(profile);
        showToast('¡Listo! Ya apareces en tu liga.', 'good', 'trophy');
        void loadLeaderboardView();
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'No se pudo activar.', 'info', 'warning');
      }
    });
    container.querySelector('#btn-lb-open-account')?.addEventListener('click', () => {
      openAccountModal();
    });
  }

  if (activeModal === 'create_online') {
    container.querySelectorAll<HTMLButtonElement>('[data-co-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        onlineRoomIsPublic = btn.dataset.coType === 'public';
        refreshCurrentView();
      });
    });
    container.querySelectorAll<HTMLButtonElement>('[data-co-map]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMap: 'mexico' | 'costa' | 'valle' = btn.dataset.coMap === 'mexico' ? 'mexico' : btn.dataset.coMap === 'costa' ? 'costa' : 'valle';
        selectedMap = nextMap;
        const mapRoster = roster(nextMap);
        if (!mapRoster.some((a) => a.id === avatar)) {
          avatar = (mapRoster.find((a) => isAvatarUnlocked(a, profile)) ?? mapRoster[0]).id;
        }
        refreshCurrentView();
      });
    });
    container.querySelectorAll<HTMLButtonElement>('[data-co-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = btn.dataset.coMode as GameMode | undefined;
        if (nextMode) {
          selectedMode = nextMode;
          refreshCurrentView();
        }
      });
    });
    container.querySelectorAll<HTMLButtonElement>('[data-co-max]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const max = Math.max(2, Math.min(6, Number(btn.dataset.coMax) || 6));
        onlineMaxPlayers = max;
        if (onlineInitialBots > max - 1) onlineInitialBots = max - 1;
        refreshCurrentView();
      });
    });
    container.querySelector('#co-bots-select')?.addEventListener('change', (e) => {
      onlineInitialBots = Math.max(0, Math.min(onlineMaxPlayers - 1, Number((e.target as HTMLSelectElement).value) || 0));
      refreshCurrentView();
    });
    container.querySelector('#co-diff-select')?.addEventListener('change', (e) => {
      botDifficulty = (e.target as HTMLSelectElement).value as BotDifficulty;
      refreshCurrentView();
    });
    container.querySelectorAll<HTMLButtonElement>('[data-co-rounds]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = Number(btn.dataset.coRounds);
        onlineRounds = val > 0 ? val : null;
        refreshCurrentView();
      });
    });
    container.querySelectorAll<HTMLInputElement>('[data-co-rule]').forEach((input) => {
      input.addEventListener('change', () => {
        const key = input.dataset.coRule as keyof HouseRules;
        if (key) {
          houseRules = { ...houseRules, [key]: input.checked };
        }
      });
    });
    container.querySelectorAll<HTMLButtonElement>('[data-co-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const all = btn.dataset.coPreset === 'all';
        houseRules = {
          ...houseRules,
          luckyDie: all,
          dealCards: all,
          secretMissions: all,
          characterPerks: all,
          groupUpgrades: all,
          modernBank: all,
          valleyEvents: all,
          freeParkingPot: all,
          doubleOnStart: all,
        };
        refreshCurrentView();
      });
    });
    container.querySelector('#btn-co-submit')?.addEventListener('click', () => {
      void handleCreateRoom();
    });
  }

  if (activeModal === 'plaza') {
    container.querySelectorAll<HTMLButtonElement>('[data-plaza-map]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMap = btn.dataset.plazaMap as 'mexico' | 'valle';
        if (!nextMap || nextMap === selectedMap) return;
        selectedMap = nextMap;
        const mapRoster = roster(nextMap);
        if (!mapRoster.some((a) => a.id === avatar)) {
          avatar = (mapRoster.find((a) => isAvatarUnlocked(a, profile)) ?? mapRoster[0]).id;
          profile.preferredAvatar = avatar;
        }
        saveProfile(profile);
        audio.unlock();
        audio.playClick();
        refreshCurrentView();
      });
    });
    container.querySelectorAll<HTMLButtonElement>('[data-plaza-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.plazaTab as PlazaTab;
        if (target === 'plaza' || target === 'private') openPlazaModal(target);
      });
    });
    container.querySelector('#btn-plaza-create-private')?.addEventListener('click', () => {
      onlineRoomIsPublic = false;
      onlineError = null;
      activeModal = 'create_online';
      refreshCurrentView();
    });
    container.querySelector<HTMLInputElement>('#input-join-code')?.addEventListener('input', (e) => {
      const val = (e.target as HTMLInputElement).value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      (e.target as HTMLInputElement).value = val;
      joinCode = val;
    });
    container.querySelector('#btn-plaza-join-private')?.addEventListener('click', () => {
      handleJoinRoom();
    });
    container.querySelector('#btn-plaza-spectate-private')?.addEventListener('click', () => {
      activeModal = null;
      handleSpectateRoom();
    });
    container.querySelector('#btn-plaza-refresh')?.addEventListener('click', () => void loadPlazaView());
    container.querySelector('#btn-plaza-quick-match')?.addEventListener('click', async () => {
      plazaBusy = true;
      refreshCurrentView();
      try {
        const res = await requestQuickMatch({
          mode: selectedMode === 'online' ? 'classic' : selectedMode,
          map: selectedMap,
          hostName: currentAccount?.publicName || name || 'Anfitrión',
          hostAvatar: avatar,
        });
        activeModal = null;
        roomCode = res.code;
        joinCode = res.code;
        showToast(res.action === 'join' ? `Uniéndote a sala ${res.code}...` : `Sala pública ${res.code} creada.`, 'good', 'globe');
        connectToRoom(res.code, 'join');
      } catch (err) {
        onlineError = err instanceof Error ? err.message : 'Error en partida rápida.';
        showToast(onlineError, 'info', 'warning');
      } finally {
        plazaBusy = false;
        refreshCurrentView();
      }
    });
    container.querySelector('#btn-plaza-create-public')?.addEventListener('click', () => {
      onlineRoomIsPublic = true;
      onlineError = null;
      activeModal = 'create_online';
      refreshCurrentView();
    });
    container.querySelector('#btn-copy-my-friend-code')?.addEventListener('click', () => {
      const code = currentAccount?.friendCode || '';
      if (!code) return;
      navigator.clipboard?.writeText(code).then(
        () => showToast(`Código de amigo ${code} copiado.`, 'good', 'copy'),
        () => showToast(`Código: ${code}`, 'info', 'copy'),
      );
    });
    container.querySelector('#btn-join-friend-code')?.addEventListener('click', async () => {
      const code = container.querySelector<HTMLInputElement>('#input-friend-code')?.value.trim() || '';
      if (!code) return;
      try {
        const res = await findFriendByCode(code);
        if (!res.found) {
          showToast('Código de amigo no encontrado.', 'info', 'warning');
          return;
        }
        if (res.roomCode) {
          activeModal = null;
          joinCode = res.roomCode;
          roomCode = res.roomCode;
          showToast(`Uniéndote a la sala de ${res.publicName || 'tu amigo'} (${res.roomCode}).`, 'good', 'users');
          connectToRoom(res.roomCode, 'join');
        } else {
          showToast(`${res.publicName || 'Tu amigo'} ${res.online ? 'está en la plaza' : 'no está en sala ahora'}.`, 'info', 'users');
        }
      } catch {
        showToast('No se pudo buscar el código.', 'info', 'warning');
      }
    });
    container.querySelectorAll<HTMLButtonElement>('[data-plaza-join]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const code = btn.dataset.plazaJoin;
        if (!code) return;
        activeModal = null;
        joinCode = code;
        roomCode = code;
        connectToRoom(code, 'join');
      });
    });
    container.querySelectorAll<HTMLButtonElement>('[data-plaza-spectate]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const code = btn.dataset.plazaSpectate;
        if (!code) return;
        activeModal = null;
        joinCode = code;
        roomCode = code;
        connectToRoom(code, 'spectate');
      });
    });
    container.querySelectorAll<HTMLButtonElement>('[data-plaza-ai-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = (btn.dataset.plazaAiMode || 'duel') as GameMode;
        selectedMode = mode;
        pickedMode = mode;
        lobbyTab = 'local';
        activeModal = null;
        matchStartedAt = Date.now();
        requestNewGame();
      });
    });
    container.querySelector('#btn-plaza-mute-chat')?.addEventListener('click', () => {
      profile = { ...profile, chatMuted: !profile.chatMuted, updatedAt: Date.now() };
      saveProfile(profile);
      refreshCurrentView();
    });
    container.querySelectorAll<HTMLButtonElement>('[data-plaza-block]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const uid = btn.dataset.plazaBlock;
        if (!uid) return;
        const set = new Set(profile.blockedUsers ?? []);
        set.add(uid);
        profile = { ...profile, blockedUsers: Array.from(set), updatedAt: Date.now() };
        saveProfile(profile);
        showToast('Usuario silenciado en el chat.', 'info', 'shield');
        refreshCurrentView();
      });
    });
    container.querySelector('#btn-plaza-unblock-all')?.addEventListener('click', () => {
      profile = { ...profile, blockedUsers: [], updatedAt: Date.now() };
      saveProfile(profile);
      showToast('Lista de bloqueados limpiada.', 'good', 'check');
      refreshCurrentView();
    });
    container.querySelectorAll<HTMLButtonElement>('[data-plaza-emote]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const emoteId = btn.dataset.plazaEmote || '';
        const text = btn.dataset.plazaEmoteText || emoteId;
        const res = await sendPlazaChat({
          senderName: currentAccount?.publicName || name || 'Vecino',
          avatar,
          text,
          emoteId,
        });
        if (res.ok) void loadPlazaView();
        else showToast(res.error || 'Espera un momento.', 'info', 'clock');
      });
    });
    container.querySelector('#form-plaza-chat')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = container.querySelector<HTMLInputElement>('#input-plaza-chat');
      const text = (input?.value ?? '').trim();
      if (!text) return;
      const res = await sendPlazaChat({
        senderName: currentAccount?.publicName || name || 'Vecino',
        avatar,
        text,
      });
      if (res.ok) {
        if (input) input.value = '';
        void loadPlazaView();
      } else {
        showToast(res.error || 'No se pudo enviar.', 'info', 'warning');
      }
    });
  }

  if (activeModal === 'shop') {
    container.querySelectorAll<HTMLButtonElement>('[data-shop-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        shopTab = (btn.dataset.shopTab || 'pass') as ShopTab;
        refreshCurrentView();
      });
    });
    container.querySelectorAll<HTMLButtonElement>('[data-shop-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        shopCategory = (btn.dataset.shopCat || 'flags') as ShopCategory;
        refreshCurrentView();
      });
    });
    container.querySelectorAll<HTMLButtonElement>('[data-buy-cosmetic]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.buyCosmetic || '';
        const price = Number(btn.dataset.buyPrice) || 0;
        const kind = btn.dataset.buyKind || '';
        const raw = btn.dataset.buyRaw || '';
        const res = buyCosmeticWithSeeds(profile, id, price);
        if (!res.ok) {
          showToast(res.reason || 'Faltan semillas.', 'info', 'warning');
          return;
        }
        profile = res.profile;
        if (kind === 'flag' && raw) profile.equippedFlag = raw;
        if (kind === 'skin' && raw) profile.equippedSkin = raw;
        saveProfile(profile);
        triggerCloudSyncQuiet();
        audio.playAchievement();
        showToast('¡Cosmético desbloqueado y equipado!', 'achievement', 'gift');
        refreshCurrentView();
      });
    });
    container.querySelectorAll<HTMLButtonElement>('[data-equip-flag]').forEach((btn) => {
      btn.addEventListener('click', () => {
        profile = { ...profile, equippedFlag: btn.dataset.equipFlag || 'classic', updatedAt: Date.now() };
        world3d?.setLocalCosmetics(profile.equippedSkin, profile.equippedFlag);
        saveProfile(profile);
        triggerCloudSyncQuiet();
        audio.playClick();
        showToast('Bandera equipada.', 'good', 'flag');
        refreshCurrentView();
      });
    });
    container.querySelectorAll<HTMLButtonElement>('[data-equip-skin]').forEach((btn) => {
      btn.addEventListener('click', () => {
        profile = { ...profile, equippedSkin: btn.dataset.equipSkin || 'classic', updatedAt: Date.now() };
        world3d?.setLocalCosmetics(profile.equippedSkin, profile.equippedFlag);
        saveProfile(profile);
        triggerCloudSyncQuiet();
        audio.playClick();
        showToast('Skin equipada.', 'good', 'star');
        refreshCurrentView();
      });
    });
    container.querySelectorAll<HTMLButtonElement>('[data-claim-pass-tier]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tier = Number(btn.dataset.claimPassTier) || 0;
        const res = claimSeasonPassTier(profile, tier);
        if (!res.ok) {
          showToast(res.reason || 'No disponible aún.', 'info', 'warning');
          return;
        }
        profile = res.profile;
        saveProfile(profile);
        triggerCloudSyncQuiet();
        audio.playAchievement();
        showToast(`¡Pase Niv. ${tier}! ${res.rewardLabel ?? ''}`, 'achievement', 'gift');
        refreshCurrentView();
      });
    });
  }
}

function bindModalEvents(container: HTMLElement): void {
  bindHubModalEvents(container);
  container.onkeydown = event => {
    if (event.key === 'Escape' && !handoff && state?.phase !== 'finished') closeModal();
  };
  const sheet = container.querySelector<HTMLElement>('.modal-sheet');
  const dragTargets = container.querySelectorAll<HTMLElement>('.sheet-handle, .modal-header');
  if (sheet && !handoff && state?.phase !== 'finished') {
    let startY = 0;
    let deltaY = 0;
    let dragging = false;
    dragTargets.forEach((el) => {
      el.addEventListener('pointerdown', (e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        startY = e.clientY;
        deltaY = 0;
        dragging = true;
        sheet.style.transition = 'none';
        el.setPointerCapture?.(e.pointerId);
      });
      el.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        deltaY = Math.max(0, e.clientY - startY);
        sheet.style.transform = deltaY > 0 ? `translateY(${deltaY}px)` : '';
      });
      const finish = () => {
        if (!dragging) return;
        dragging = false;
        sheet.style.transition = '';
        if (deltaY > 60) {
          closeModal();
        } else {
          sheet.style.transform = '';
        }
      };
      el.addEventListener('pointerup', finish);
      el.addEventListener('pointercancel', finish);
    });
  }
  container.querySelector('#invite-share')?.addEventListener('click',copyOrShareInvite);
  container.querySelector('#invite-copy')?.addEventListener('click',async ()=>{
    if(!state) return;
    try { await navigator.clipboard.writeText(state.roomCode); showToast('¡Código copiado! Compártelo con tus amigos', 'good', 'copy'); }
    catch { showToast('Código de sala: ' + state.roomCode); }
  });
  container.querySelector('#resume')?.addEventListener('click', closeModal);
  container.querySelector('#btn-modal-back')?.addEventListener('click', closeModal);
  container.querySelectorAll<HTMLButtonElement>('[data-pick-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = btn.dataset.pickMode as GameMode;
      if (!m) return;
      audio.unlock();
      audio.playClick();
      pickedMode = m;
      if (m === 'online') {
        lobbyTab = 'online';
        openPlazaModal('plaza');
        return;
      }
      selectedMode = m;
      lobbyTab = 'local';
      profile.lastMode = m;
      saveProfile(profile);
      if (m === 'teams' && botCount !== 5) botCount = 3;
      const modeName = MODE_DESCRIPTIONS.find((d) => d.id === m)?.name ?? m;
      activeModal = null;
      showToast(`Modo: ${modeName}`, 'good', 'sparkle');
      renderLobbyView();
    });
  });
  container.querySelectorAll<HTMLInputElement>('[data-pro-rule]').forEach((input) => {
    input.addEventListener('change', () => {
      const key = input.dataset.proRule as keyof HouseRules;
      if (!key) return;
      houseRules = { ...houseRules, [key]: input.checked };
      const ml = root.querySelector<HTMLElement>('#modal-layer');
      if (ml) {
        const scrollTop =
          ml.querySelector('.is-modes-sheet .modal-body')?.scrollTop ??
          ml.querySelector('.mp-groups-scroll')?.scrollTop ??
          0;
        const wasOpen = Boolean(ml.querySelector('.pro-features-box')?.hasAttribute('open'));
        ml.innerHTML = renderModalHtml();
        if (wasOpen) ml.querySelector('.pro-features-box')?.setAttribute('open', '');
        bindModalEvents(ml);
        const nextScroll =
          ml.querySelector('.is-modes-sheet .modal-body') ??
          ml.querySelector('.mp-groups-scroll');
        if (nextScroll) nextScroll.scrollTop = scrollTop;
      }
    });
  });
  container.querySelectorAll<HTMLButtonElement>('[data-pro-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const isAll = btn.dataset.proPreset === 'all';
      houseRules = {
        ...houseRules,
        luckyDie: isAll,
        dealCards: isAll,
        secretMissions: isAll,
        characterPerks: isAll,
        groupUpgrades: isAll,
        modernBank: isAll,
        valleyEvents: isAll,
      };
      const ml = root.querySelector<HTMLElement>('#modal-layer');
      if (ml) {
        const scrollTop =
          ml.querySelector('.is-modes-sheet .modal-body')?.scrollTop ??
          ml.querySelector('.mp-groups-scroll')?.scrollTop ??
          0;
        ml.innerHTML = renderModalHtml();
        ml.querySelector('.pro-features-box')?.setAttribute('open', '');
        bindModalEvents(ml);
        const nextScroll =
          ml.querySelector('.is-modes-sheet .modal-body') ??
          ml.querySelector('.mp-groups-scroll');
        if (nextScroll) nextScroll.scrollTop = scrollTop;
      }
    });
  });
  container.querySelector<HTMLButtonElement>('#btn-play-picked-mode')?.addEventListener('click', (e) => {
    const m = (e.currentTarget as HTMLButtonElement).dataset.playMode as GameMode;
    audio.unlock();
    audio.playClick();
    if (m === 'online') {
      lobbyTab = 'online';
      openPlazaModal('plaza');
      return;
    }
    selectedMode = m;
    pickedMode = m;
    lobbyTab = 'local';
    profile.lastMode = m;
    saveProfile(profile);
    if (m === 'teams' && botCount !== 5) botCount = 3;
    activeModal = null;
    requestNewGame();
  });
  if (activeModal === 'friends_here') {
    const rerenderFriendsHere = () => {
      const ml = root.querySelector<HTMLElement>('#modal-layer');
      if (!ml) return;
      const scrollTop = ml.querySelector('.modal-body')?.scrollTop ?? 0;
      ml.innerHTML = renderModalHtml();
      bindModalEvents(ml);
      const nextScroll = ml.querySelector('.modal-body');
      if (nextScroll) nextScroll.scrollTop = scrollTop;
    };
    container.querySelectorAll<HTMLButtonElement>('[data-fh-map]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMap: 'mexico' | 'costa' | 'valle' = btn.dataset.fhMap === 'mexico' ? 'mexico' : btn.dataset.fhMap === 'costa' ? 'costa' : 'valle';
        if (!nextMap || nextMap === selectedMap) return;
        selectedMap = nextMap;
        const mapRoster = roster(nextMap);
        const unlocked = mapRoster.filter((a) => isAvatarUnlocked(a, profile));
        const pool = unlocked.length >= 2 ? unlocked : mapRoster;
        if (!mapRoster.some((a) => a.id === avatar)) {
          avatar = pool[0].id;
          profile.preferredAvatar = avatar;
        }
        sharedPlayers = sharedPlayers.map((p, i) => {
          if (mapRoster.some((a) => a.id === p.avatar)) return p;
          return { ...p, avatar: (pool[i % pool.length] ?? mapRoster[i % mapRoster.length]).id };
        });
        ensureSharedPlayers(sharedHumanCount);
        saveProfile(profile);
        audio.unlock();
        audio.playClick();
        rerenderFriendsHere();
      });
    });
    container.querySelectorAll<HTMLButtonElement>('[data-fh-count]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextCount = Number(btn.dataset.fhCount) || 2;
        sharedHumanCount = Math.max(2, Math.min(6, nextCount));
        ensureSharedPlayers(sharedHumanCount);
        sharedBotCount = Math.min(sharedBotCount, Math.max(0, 6 - sharedHumanCount));
        audio.unlock();
        audio.playClick();
        rerenderFriendsHere();
      });
    });
    container.querySelectorAll<HTMLInputElement>('[data-fh-name]').forEach((input) => {
      input.addEventListener('input', () => {
        const idx = Number(input.dataset.fhName);
        if (!Number.isFinite(idx) || idx < 0) return;
        ensureSharedPlayers(idx + 1);
        sharedPlayers[idx].name = input.value;
      });
    });
    container.querySelectorAll<HTMLButtonElement>('[data-fh-gender-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        fhGenderFilter = (btn.dataset.fhGenderTab as AvatarGenderFilter) || 'all';
        audio.unlock();
        audio.playClick();
        rerenderFriendsHere();
      });
    });
    container.querySelectorAll<HTMLButtonElement>('[data-fh-avatar]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [idxStr, avId] = (btn.dataset.fhAvatar ?? '').split(':');
        const idx = Number(idxStr);
        if (!Number.isFinite(idx) || idx < 0 || !avId) return;
        ensureSharedPlayers(Math.max(sharedHumanCount, idx + 1));
        const swapIdx = sharedPlayers.findIndex((p, i) => i < sharedHumanCount && i !== idx && p.avatar === avId);
        const prev = sharedPlayers[idx].avatar;
        sharedPlayers[idx].avatar = avId as AvatarId;
        if (swapIdx >= 0) sharedPlayers[swapIdx].avatar = prev;
        audio.unlock();
        audio.playClick();
        rerenderFriendsHere();
      });
    });
    container.querySelectorAll<HTMLButtonElement>('[data-fh-bots]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const bots = Number(btn.dataset.fhBots) || 0;
        sharedBotCount = Math.max(0, Math.min(bots, Math.max(0, 6 - sharedHumanCount)));
        audio.unlock();
        audio.playClick();
        rerenderFriendsHere();
      });
    });
    container.querySelector('#btn-start-friends-here')?.addEventListener('click', () => {
      ensureSharedPlayers(sharedHumanCount);
      shared = true;
      if (selectedMode === 'solo_bots') selectedMode = 'classic';
      pickedMode = selectedMode;
      profile.lastMode = selectedMode;
      saveProfile(profile);
      activeModal = null;
      startLocalGame();
    });
  }
  if (activeModal === 'modes') {
    const rerenderModesModal = () => {
      const ml = root.querySelector<HTMLElement>('#modal-layer');
      if (!ml) return;
      const scrollTop = ml.querySelector('.is-modes-sheet .modal-body')?.scrollTop ?? 0;
      modesCustomOpen = Boolean(ml.querySelector('.mode-custom-box')?.hasAttribute('open'));
      const hrOpen = Boolean(ml.querySelector('.house-rules-box')?.hasAttribute('open'));
      ml.innerHTML = renderModalHtml();
      if (modesCustomOpen) ml.querySelector('.mode-custom-box')?.setAttribute('open', '');
      if (hrOpen) ml.querySelector('.house-rules-box')?.setAttribute('open', '');
      bindModalEvents(ml);
      const nextScroll = ml.querySelector('.is-modes-sheet .modal-body');
      if (nextScroll) nextScroll.scrollTop = scrollTop;
    };
    container.querySelector('.mode-custom-box')?.addEventListener('toggle', (e) => {
      modesCustomOpen = (e.currentTarget as HTMLDetailsElement).open;
    });
    container.querySelectorAll<HTMLButtonElement>('[data-mode-map]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const map = btn.dataset.modeMap as 'mexico' | 'valle';
        if (map === selectedMap) return;
        selectedMap = map;
        const mapRoster = roster(map);
        avatar = (mapRoster.find((a) => isAvatarUnlocked(a, profile)) ?? mapRoster[0]).id;
        profile.preferredAvatar = avatar;
        saveProfile(profile);
        audio.unlock();
        audio.playClick();
        rerenderModesModal();
      });
    });
    container.querySelector('#btn-mode-open-chars')?.addEventListener('click', () => {
      activeModal = 'characters';
      refreshCurrentView();
    });
    container.querySelector<HTMLInputElement>('#mode-shared')?.addEventListener('change', (e) => {
      shared = (e.target as HTMLInputElement).checked;
      if (shared && pickedMode === 'solo_bots') pickedMode = 'classic';
      if (shared && selectedMode === 'solo_bots') selectedMode = 'classic';
      rerenderModesModal();
    });
    container.querySelector('#mode-sel-bots')?.addEventListener('change', (e) => {
      botCount = Number((e.target as HTMLSelectElement).value) || 3;
      rerenderModesModal();
    });
    container.querySelector('#mode-sel-diff')?.addEventListener('change', (e) => {
      botDifficulty = (e.target as HTMLSelectElement).value as BotDifficulty;
    });
    container.querySelector<HTMLInputElement>('#hr-pot')?.addEventListener('change', (e) => {
      houseRules = { ...houseRules, freeParkingPot: (e.target as HTMLInputElement).checked };
      rerenderModesModal();
    });
    container.querySelector<HTMLInputElement>('#hr-double-start')?.addEventListener('change', (e) => {
      houseRules = { ...houseRules, doubleOnStart: (e.target as HTMLInputElement).checked };
      rerenderModesModal();
    });
    container.querySelector<HTMLInputElement>('#hr-no-rent-jail')?.addEventListener('change', (e) => {
      houseRules = { ...houseRules, noRentInJail: (e.target as HTMLInputElement).checked };
      rerenderModesModal();
    });
    container.querySelector<HTMLInputElement>('#hr-scarcity')?.addEventListener('change', (e) => {
      houseRules = { ...houseRules, buildingScarcity: (e.target as HTMLInputElement).checked };
      rerenderModesModal();
    });
    container.querySelector<HTMLInputElement>('#hr-valley-events')?.addEventListener('change', (e) => {
      houseRules = { ...houseRules, valleyEvents: (e.target as HTMLInputElement).checked };
      rerenderModesModal();
    });
    container.querySelector('#hr-jail-fine')?.addEventListener('change', (e) => {
      houseRules = { ...houseRules, jailFine: Number((e.target as HTMLSelectElement).value) || 50 };
      rerenderModesModal();
    });
    container.querySelector('#sel-turn-timer')?.addEventListener('change', (e) => {
      const val = Number((e.target as HTMLSelectElement).value);
      turnTimerSec = val > 0 ? val : null;
      rerenderModesModal();
    });
  }
  if (activeModal === 'characters') {
    container.querySelectorAll<HTMLButtonElement>('[data-map]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const map = btn.dataset.map as 'mexico' | 'valle';
        if (map === selectedMap) return;
        selectedMap = map;
        document.documentElement.dataset.map = map;
        const mapRoster = roster(map);
        avatar = (mapRoster.find((a) => isAvatarUnlocked(a, profile)) ?? mapRoster[0]).id;
        profile.preferredAvatar = avatar;
        saveProfile(profile);
        audio.unlock();
        audio.playClick();
        renderLobbyView();
      });
    });
    container.querySelector<HTMLInputElement>('#modal-input-name')?.addEventListener('input', (e) => {
      const v = (e.target as HTMLInputElement).value;
      name = v;
      profile.playerName = v.trim() || undefined;
      saveProfile(profile);
    });
    container.querySelectorAll<HTMLButtonElement>('[data-gender-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        charGenderFilter = (btn.dataset.genderTab as AvatarGenderFilter) || 'all';
        audio.unlock();
        audio.playClick();
        renderLobbyView();
      });
    });
    container.querySelectorAll<HTMLButtonElement>('[data-compare-avatar]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.dataset.compareAvatar as AvatarId;
        if (!id) return;
        audio.unlock();
        audio.playClick();
        if (compareAvatars.includes(id)) {
          compareAvatars = compareAvatars.filter((x) => x !== id);
        } else {
          compareAvatars = [...compareAvatars.slice(-3), id];
        }
        renderLobbyView();
      });
    });
    container.querySelector<HTMLButtonElement>('[data-compare-clear]')?.addEventListener('click', () => {
      audio.unlock();
      audio.playClick();
      compareAvatars = [];
      renderLobbyView();
    });
    container.querySelectorAll<HTMLButtonElement>('[data-avatar]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const a = btn.dataset.avatar as AvatarId;
        const def = AVATARS.find((x) => x.id === a);
        if (def && !isAvatarUnlocked(def, profile)) {
          showToast(def.unlockHint ?? `Requiere ${def.unlockSeeds} semillas`, 'info', 'shield');
          return;
        }
        audio.unlock();
        audio.playClick();
        avatar = a;
        if (sharedPlayers[0]) {
          const swapIdx = sharedPlayers.findIndex((p, i) => i > 0 && p.avatar === a);
          const prev = sharedPlayers[0].avatar;
          sharedPlayers[0].avatar = a;
          if (swapIdx >= 0) sharedPlayers[swapIdx].avatar = prev;
        }
        profile.preferredAvatar = a;
        saveProfile(profile);
        activeModal = null;
        if (def) showToast(`Personaje: ${def.name}`, 'good', 'star');
        renderLobbyView();
      });
    });
    const modalPreviewSlot = container.querySelector<HTMLElement>('.svb-stage-3d');
    if (modalPreviewSlot && lobbyPreview3d?.supported) {
      const def = AVATARS.find((a) => a.id === avatar) ?? AVATARS[0];
      modalPreviewSlot.innerHTML = '';
      modalPreviewSlot.appendChild(lobbyPreview3d.canvas);
      lobbyPreview3d.setAvatar(avatar, def.color, def.accentColor);
    }
  }
  container.querySelector('#chk-vibrate')?.addEventListener('change', (e) => {
    profile.settings.vibrate = (e.target as HTMLInputElement).checked;
    saveProfile(profile);
  });
  container.querySelectorAll<HTMLButtonElement>('[data-dice]').forEach(
    (btn) =>
      (btn.onclick = () => {
        const i = Number(btn.dataset.dice);
        if (profile.seeds < DICE[i].seeds) return;
        profile.dice = i;
        saveProfile(profile);
        audio.playClick();
        world3d?.effectsColor(DICE[i].color);
        showToast(`Dado equipado: ${DICE[i].name}`, 'good', 'dice');
        if (gameShellMounted) renderHudAndModal();
        else renderLobbyView();
      }),
  );
  container.querySelectorAll<HTMLButtonElement>('[data-frame]').forEach(
    (btn) =>
      (btn.onclick = () => {
        const i = Number(btn.dataset.frame);
        if (!FRAMES[i] || profile.seeds < FRAMES[i].seeds) return;
        profile.frame = i;
        saveProfile(profile);
        applyCosmeticSettings(profile);
        audio.playClick();
        showToast(`Marco equipado: ${FRAMES[i].name}`, 'good', 'star');
        if (gameShellMounted) renderHudAndModal();
        else renderLobbyView();
      }),
  );
  container.querySelectorAll<HTMLButtonElement>('[data-theme]').forEach(
    (btn) =>
      (btn.onclick = () => {
        const i = Number(btn.dataset.theme);
        if (!BOARD_THEMES[i] || profile.seeds < BOARD_THEMES[i].seeds) return;
        profile.boardTheme = i;
        saveProfile(profile);
        audio.playClick();
        world3d?.setBoardThemeDef(BOARD_THEMES[i]);
        showToast(`Ambientación: ${BOARD_THEMES[i].name}`, 'good', 'sun');
        if (gameShellMounted) renderHudAndModal();
        else renderLobbyView();
      }),
  );
  container.querySelectorAll<HTMLButtonElement>('[data-effect]').forEach(
    (btn) =>
      (btn.onclick = () => {
        const i = Number(btn.dataset.effect);
        if (!EFFECTS[i] || profile.seeds < EFFECTS[i].seeds) return;
        profile.equippedEffect = i;
        saveProfile(profile);
        audio.playClick();
        world3d?.setEffectPalette(EFFECTS[i].colors);
        showToast(`Efecto equipado: ${EFFECTS[i].name}`, 'good', 'sparkle');
        if (gameShellMounted) renderHudAndModal();
        else renderLobbyView();
      }),
  );
  container.querySelectorAll<HTMLButtonElement>('[data-title]').forEach(
    (btn) =>
      (btn.onclick = () => {
        const tid = btn.dataset.title || '';
        if (!tid || !isTitleUnlocked(tid, profile)) return;
        profile.equippedTitle = tid;
        saveProfile(profile);
        audio.playClick();
        showToast('Título actualizado', 'good', 'shield');
        if (gameShellMounted) renderHudAndModal();
        else renderLobbyView();
      }),
  );
  container.querySelector('#btn-copy-profile-code')?.addEventListener('click', async () => {
    const code = exportProfileCode(profile);
    try {
      await navigator.clipboard.writeText(code);
      showToast('Código de perfil copiado', 'good', 'copy');
    } catch {
      const inp = container.querySelector<HTMLInputElement>('#input-profile-code');
      if (inp) { inp.value = code; inp.select(); }
      showToast('Código listo para copiar', 'info', 'copy');
    }
  });
  container.querySelector<HTMLFormElement>('#form-import-profile')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const raw = container.querySelector<HTMLInputElement>('#input-profile-code')?.value.trim() ?? '';
    const imported = importProfileCode(raw);
    if (!imported) {
      showToast('Código de perfil no válido (RB1-...)', 'info', 'warning');
      return;
    }
    profile = resetWeeklyMissionsIfNeeded(resetDailyMissionsIfNeeded(imported, getDailySeedString()), getWeekKey());
    saveProfile(profile);
    applyAccessibilitySettings(profile.settings);
    applyCosmeticSettings(profile);
    if (profile.playerName) name = profile.playerName;
    if (profile.preferredAvatar && AVATARS.some((a) => a.id === profile.preferredAvatar)) avatar = profile.preferredAvatar;
    world3d?.effectsColor(DICE[profile.dice]?.color ?? DICE[0].color);
    world3d?.setEffectPalette((EFFECTS[profile.equippedEffect ?? 0] ?? EFFECTS[0]).colors);
    const activeTheme = BOARD_THEMES[profile.boardTheme] ?? BOARD_THEMES[0];
    world3d?.setBoardThemeDef(activeTheme);
    audio.playAchievement();
    showToast('Perfil restaurado con éxito', 'good', 'check');
    if (gameShellMounted) renderHudAndModal();
    else renderLobbyView();
  });
  container.querySelectorAll<HTMLButtonElement>('[data-ach-filter]').forEach(
    (btn) =>
      (btn.onclick = () => {
        achFilter = (btn.dataset.achFilter as 'all' | 'unlocked' | 'locked') || 'all';
        audio.playClick();
        if (gameShellMounted) renderHudAndModal();
        else renderLobbyView();
      }),
  );
  container.querySelector('#btn-close-modal')?.addEventListener('click', closeModal);
  container.querySelector('#btn-dismiss-card')?.addEventListener('click', closeModal);
  container.querySelector('#modal-backdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeModal();
  });

  container.querySelector('#btn-tut-prev')?.addEventListener('click', () => {
    tutorialStep = Math.max(0, tutorialStep - 1);
    if (gameShellMounted) renderHudAndModal();
    else renderLobbyView();
  });
  container.querySelector('#btn-tut-skip')?.addEventListener('click', () => {
    profile.tutorialSeen = true;
    saveProfile(profile);
    closeModal();
  });
  container.querySelector('#btn-tut-next')?.addEventListener('click', () => {
    if (tutorialStep >= TUTORIAL_STEPS.length - 1) {
      profile.tutorialSeen = true;
      saveProfile(profile);
      closeModal();
    } else {
      tutorialStep += 1;
      if (gameShellMounted) renderHudAndModal();
      else renderLobbyView();
    }
  });
  container.querySelectorAll<HTMLButtonElement>('[data-tut-jail]').forEach((btn) => {
    btn.addEventListener('click', () => {
      tutorialJailDemo = btn.dataset.tutJail || 'doubles';
      audio.playClick();
      if (gameShellMounted) renderHudAndModal();
      else renderLobbyView();
    });
  });
  container.querySelectorAll<HTMLButtonElement>('[data-tut-lvl]').forEach((btn) => {
    btn.addEventListener('click', () => {
      tutorialUpgradeLvl = Number(btn.dataset.tutLvl || 0);
      audio.playClick();
      if (gameShellMounted) renderHudAndModal();
      else renderLobbyView();
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-claim-mission]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.claimMission || '';
      const xp = Number(btn.dataset.claimXp || 0);
      const seeds = Number(btn.dataset.claimSeeds || 0);
      profile = claimMissionReward(profile, id, xp, seeds);
      saveProfile(profile);
      audio.playAchievement();
      showToast(seeds > 0 ? `+${xp} XP y +${seeds} sem. reclamados` : `+${xp} XP reclamados`, 'good', 'gift');
      if (gameShellMounted) renderHudAndModal();
      else renderLobbyView();
    });
  });
  container.querySelectorAll<HTMLButtonElement>('[data-claim-weekly]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.claimWeekly || '';
      const xp = Number(btn.dataset.claimXp || 0);
      const seeds = Number(btn.dataset.claimSeeds || 0);
      profile = claimWeeklyMissionReward(profile, id, xp, seeds);
      saveProfile(profile);
      audio.playAchievement();
      showToast(`Semanal: +${xp} XP y +${seeds} sem.`, 'good', 'gift');
      if (gameShellMounted) renderHudAndModal();
      else renderLobbyView();
    });
  });

  // Direct trade button from Mis Fincas pre-selecting the offered deed
  container.querySelectorAll<HTMLButtonElement>('[data-trade-tile]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const tid = Number(btn.dataset.tradeTile);
      const partner = state?.players.find((p) => p.id !== myPlayerId && !p.bankrupt);
      if (partner) tradePartnerId = partner.id;
      activeModal = 'trade';
      renderHudAndModal();
      if (Number.isInteger(tid)) {
        const cb = modalLayerEl?.querySelector<HTMLInputElement>(`input[name="offerTiles"][value="${tid}"]`);
        if (cb) cb.checked = true;
      }
    });
  });

  // Player focus from Vecinos modal
  container.querySelectorAll<HTMLElement>('[data-focus-player]').forEach((card) => {
    card.addEventListener('click', () => {
      const pid = card.dataset.focusPlayer;
      const pl = state?.players.find((x) => x.id === pid);
      if (pl) {
        world3d?.focusTile(pl.position);
        activeModal = null;
        renderHudAndModal();
      }
    });
  });

  // Settings events
  container.querySelector<HTMLInputElement>('#rng-master')?.addEventListener('input', (e) => {
    const value = (e.target as HTMLInputElement).valueAsNumber;
    audio.setMasterVolume(value);
    profile.settings.masterVolume = value;
    saveProfile(profile);
  });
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
    audio.unlock();
    audio.toggleMute();
    profile.settings.muted = audio.getSettings().muted;
    saveProfile(profile);
    if (gameShellMounted) renderHudAndModal();
    else renderLobbyView();
  });
  container.querySelector<HTMLInputElement>('#chk-fast-anim')?.addEventListener('change', (e) => {
    const fast = (e.target as HTMLInputElement).checked;
    profile.settings.fastAnimations = fast;
    saveProfile(profile);
    world3d?.setFastAnimations(fast);
    localCtrl?.setFastMode(fast);
    if (gameShellMounted) renderHudAndModal();
  });
  container.querySelectorAll<HTMLButtonElement>('[data-cam-pick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.camPick as PlayerProfile['settings']['cameraMode'];
      profile.settings.cameraMode = mode;
      saveProfile(profile);
      world3d?.setCameraMode(mode);
      renderHudAndModal();
    });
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
  container.querySelector('#sel-board-theme')?.addEventListener('change', (e) => {
    const idx = Number((e.target as HTMLSelectElement).value);
    const theme = BOARD_THEMES[idx];
    if (theme && profile.seeds >= theme.seeds) {
      profile.boardTheme = idx;
      saveProfile(profile);
      world3d?.setBoardThemeDef(theme);
      audio.playClick();
      showToast(`Ambiente 3D: ${theme.name}`, 'good', 'sun');
    }
  });
  container.querySelector<HTMLInputElement>('#chk-reduced')?.addEventListener('change', (e) => {
    profile.settings.reducedMotion = (e.target as HTMLInputElement).checked;
    saveProfile(profile);
    applyAccessibilitySettings(profile.settings);
    world3d?.setReducedMotion(profile.settings.reducedMotion);
    lobbyPreview3d?.setReducedMotion(profile.settings.reducedMotion);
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
  container.querySelector('#sel-text-scale')?.addEventListener('change', (e) => {
    profile.settings.textScale = (e.target as HTMLSelectElement).value as TextScale;
    saveProfile(profile);
    applyAccessibilitySettings(profile.settings);
  });
  container.querySelectorAll<HTMLButtonElement>('[data-ui-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.uiTheme;
      if (next !== 'light' && next !== 'dark' && next !== 'auto') return;
      profile.settings.uiTheme = next;
      saveProfile(profile);
      applyAccessibilitySettings(profile.settings);
      if (gameShellMounted) renderHudAndModal();
      else renderLobbyView();
    });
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
  container.querySelector('#btn-open-ach-from-set')?.addEventListener('click', () => {
    activeModal = 'achievements';
    renderHudAndModal();
  });
  container.querySelector('#btn-exit-from-set')?.addEventListener('click', handleLeaveRoom);

  const replayCoach = () => {
    audio.playClick();
    profile.coachStep = 0;
    profile.coachDone = false;
    saveProfile(profile);
    coachActive = true;
    activeModal = null;
    renderHudAndModal();
  };
  container.querySelector('#btn-replay-coach')?.addEventListener('click', replayCoach);
  container.querySelector('#btn-replay-coach-rules')?.addEventListener('click', replayCoach);

  container.querySelector('#btn-counter')?.addEventListener('click', () => {
    counterId = state?.pendingTrade?.id;
    smartCounterDraft = null;
    renderHudAndModal();
  });
  container.querySelector('#btn-smart-counter')?.addEventListener('click', () => {
    if (!state?.pendingTrade) return;
    audio.playClick();
    counterId = state.pendingTrade.id;
    smartCounterDraft = buildSmartCounterOffer(state, state.pendingTrade);
    renderHudAndModal();
  });
  container.querySelectorAll<HTMLButtonElement>('[data-apply-suggestion]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [partnerId, tileIdStr, cashStr] = (btn.dataset.applySuggestion ?? '').split(':');
      if (!partnerId) return;
      tradePartnerId = partnerId;
      audio.playClick();
      renderHudAndModal();
      const offerInput = modalLayerEl?.querySelector<HTMLInputElement>('#trade-offer-money');
      if (offerInput && cashStr) offerInput.value = cashStr;
      const reqCb = modalLayerEl?.querySelector<HTMLInputElement>(`input[name="reqTiles"][value="${tileIdStr}"]`);
      if (reqCb) reqCb.checked = true;
      offerInput?.dispatchEvent(new Event('input', { bubbles: true }));
    });
  });
  container.querySelector('#trade-partner')?.addEventListener('change', (e) => {
    tradePartnerId = (e.target as HTMLSelectElement).value;
    smartCounterDraft = null;
    renderHudAndModal();
  });
  const tradeForm = container.querySelector<HTMLFormElement>('#trade-form');
  if (tradeForm) {
    const updateTradeBalance = () => {
      const preview = tradeForm.querySelector<HTMLElement>('#trade-balance-preview');
      const myCash = Number(tradeForm.dataset.myMoney || 0);
      const offerCash = Math.max(0, Number(tradeForm.querySelector<HTMLInputElement>('#trade-offer-money')?.value || 0));
      const reqCash = Math.max(0, Number(tradeForm.querySelector<HTMLInputElement>('#trade-req-money')?.value || 0));
      const after = myCash - offerCash + reqCash;
      if (preview) {
        preview.classList.toggle('is-low', after < 150);
        preview.innerHTML = `Tu saldo tras el trato: <strong>$${after}</strong>${after < 150 ? ' · ⚠ Efectivo bajo' : ''}`;
      }
      const impactEl = tradeForm.querySelector<HTMLElement>('#trade-impact-live');
      const valEl = tradeForm.querySelector<HTMLElement>('#trade-valuation-live');
      const partnerId = tradeForm.dataset.partner || '';
      if (state && myPlayerId && partnerId) {
        const offerTiles = Array.from(tradeForm.querySelectorAll<HTMLInputElement>('input[name="offerTiles"]:checked')).map((el) => Number(el.value));
        const reqTiles = Array.from(tradeForm.querySelectorAll<HTMLInputElement>('input[name="reqTiles"]:checked')).map((el) => Number(el.value));
        const offerPasses = Number(tradeForm.querySelector<HTMLInputElement>('#offer-passes')?.value || 0);
        const reqPasses = Number(tradeForm.querySelector<HTMLInputElement>('#request-passes')?.value || 0);
        if (valEl) {
          const val = evaluateTradeFairness(state, myPlayerId, myPlayerId, partnerId, offerCash, reqCash, offerTiles, reqTiles, offerPasses, reqPasses);
          valEl.className = `trade-verdict-box tv-${val.verdict}`;
          valEl.innerHTML = `<div class="tv-head"><span class="tv-badge">${val.symbol} ${val.label}</span><small class="tabular">Dif.: ${val.delta >= 0 ? '+' : '−'}$${Math.abs(val.delta)}</small></div><p class="tv-note">${esc(val.explanation)}</p><div class="tv-breakdown tabular"><span>Prop.: $${val.receive.propertyValue} vs $${val.give.propertyValue}</span><span>Renta pot.: $${val.receive.potentialRent} vs $${val.give.potentialRent}</span><span>Efec.: $${val.receive.cashValue} vs $${val.give.cashValue}</span></div>`;
        }
        if (impactEl) {
          const imp = simulateTradeImpact(state, myPlayerId, partnerId, offerCash, reqCash, offerTiles, reqTiles);
          const tags = [
            ...imp.fromCompletes.map((z) => `<span class="pill-tag pill-mono">✓ Completas ${esc(z)}</span>`),
            ...imp.toCompletes.map((z) => `<span class="pill-tag pill-warn">⚠ Rival completa ${esc(z)}</span>`),
            ...imp.breaksRival.map((z) => `<span class="pill-tag">Rompes ${esc(z)}</span>`),
          ].join(' ');
          impactEl.innerHTML = `<div><small>Tu patrimonio</small> <strong>$${imp.fromBefore} → $${imp.fromAfter}</strong></div><div><small>Rival</small> <strong>$${imp.toBefore} → $${imp.toAfter}</strong></div>${tags ? `<div class="tib-tags">${tags}</div>` : ''}`;
        }
      }
    };
    updateTradeBalance();
    tradeForm.querySelector('#btn-balance-trade')?.addEventListener('click', () => {
      if (!state || !myPlayerId) return;
      const partnerId = tradeForm.dataset.partner || '';
      const offerInput = tradeForm.querySelector<HTMLInputElement>('#trade-offer-money');
      const reqInput = tradeForm.querySelector<HTMLInputElement>('#trade-req-money');
      const offerTiles = Array.from(tradeForm.querySelectorAll<HTMLInputElement>('input[name="offerTiles"]:checked')).map((el) => Number(el.value));
      const reqTiles = Array.from(tradeForm.querySelectorAll<HTMLInputElement>('input[name="reqTiles"]:checked')).map((el) => Number(el.value));
      const offerPasses = Number(tradeForm.querySelector<HTMLInputElement>('#offer-passes')?.value || 0);
      const reqPasses = Number(tradeForm.querySelector<HTMLInputElement>('#request-passes')?.value || 0);
      const draft = buildSmartCounterOffer(state, {
        id: 'draft',
        fromId: partnerId,
        toId: myPlayerId,
        offerMoney: Math.max(0, Number(reqInput?.value || 0)),
        requestMoney: Math.max(0, Number(offerInput?.value || 0)),
        offerTiles: reqTiles,
        requestTiles: offerTiles,
        offerJailCards: reqPasses,
        requestJailCards: offerPasses,
        createdAt: Date.now(),
      });
      if (offerInput) offerInput.value = String(draft.offerMoney);
      if (reqInput) reqInput.value = String(draft.requestMoney);
      audio.playClick();
      updateTradeBalance();
      showToast(draft.adjustmentNote, 'info', 'sparkle');
    });
    tradeForm.querySelector('#trade-offer-money')?.addEventListener('input', updateTradeBalance);
    tradeForm.querySelector('#trade-req-money')?.addEventListener('input', updateTradeBalance);
    tradeForm.querySelector('#offer-passes')?.addEventListener('input', updateTradeBalance);
    tradeForm.querySelector('#request-passes')?.addEventListener('input', updateTradeBalance);
    tradeForm.querySelectorAll('input[type="checkbox"]').forEach((cb) => cb.addEventListener('change', updateTradeBalance));
  }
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
    const offerJailCards = Number(form.querySelector<HTMLInputElement>('#offer-passes')?.value || 0);
    const requestJailCards = Number(form.querySelector<HTMLInputElement>('#request-passes')?.value || 0);
    if (offerMoney === requestMoney && offerJailCards === requestJailCards && !offerTiles.length && !requestTiles.length) {
      showToast('Incluye dinero, pases o propiedades para negociar.', 'info', 'warning');
      return;
    }
    const offer = { toId, offerMoney, requestMoney, offerTiles, requestTiles, offerJailCards, requestJailCards };
    const tradeId = form.dataset.counter;
    sendAction(tradeId ? { type: 'COUNTER_TRADE', tradeId, offer } : { type: 'PROPOSE_TRADE', offer });
    counterId = undefined;
    smartCounterDraft = null;
    activeModal = null;
    renderHudAndModal();
  });
  container.querySelector('#btn-accept-trade-modal')?.addEventListener('click', () => {
    if (state?.pendingTrade) sendAction({ type: 'ACCEPT_TRADE', tradeId: state.pendingTrade.id });
    closeModal();
  });
  container.querySelector('#btn-reject-trade-modal')?.addEventListener('click', () => {
    if (state?.pendingTrade) sendAction({ type: 'REJECT_TRADE', tradeId: state.pendingTrade.id });
    closeModal();
  });
  container.querySelector('#btn-cancel-trade-modal')?.addEventListener('click', () => {
    if (state?.pendingTrade) sendAction({ type: 'CANCEL_TRADE', tradeId: state.pendingTrade.id });
    closeModal();
  });

  // Property / Inspector events
  container.querySelector('#btn-resolve-debt-modal')?.addEventListener('click', () => {
    sendAction({ type: 'RESOLVE_DEBT' });
    closeModal();
  });
  container.querySelector('#btn-inspector-buy')?.addEventListener('click', () => {
    sendAction({ type: 'BUY_PROPERTY' });
    closeModal();
  });
  container.querySelector('#btn-inspector-decline')?.addEventListener('click', () => {
    sendAction({ type: 'DECLINE_PROPERTY' });
    closeModal();
  });
  container.querySelectorAll<HTMLButtonElement>('[data-quick-offer-tile]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tileId = Number(btn.dataset.quickOfferTile);
      const toId = btn.dataset.quickOfferOwner ?? '';
      const offerMoney = Number(btn.dataset.quickOfferPrice);
      if (!toId || !Number.isFinite(tileId) || !Number.isFinite(offerMoney) || offerMoney <= 0) return;
      audio.playClick();
      sendAction({
        type: 'PROPOSE_TRADE',
        offer: {
          toId,
          offerMoney,
          offerTiles: [],
          requestMoney: 0,
          requestTiles: [tileId],
          offerJailCards: 0,
          requestJailCards: 0,
        },
      });
      activeModal = null;
      showToast(`Oferta enviada por $${offerMoney}.`, 'info', 'trade');
      renderHudAndModal();
    });
  });
  container.querySelectorAll<HTMLButtonElement>('[data-trade-owner]').forEach((btn) => {
    btn.addEventListener('click', () => {
      tradePartnerId = btn.dataset.tradeOwner;
      activeModal = 'trade';
      world3d?.setSelectedTile(null);
      renderHudAndModal();
    });
  });
  container.querySelectorAll<HTMLButtonElement>('[data-prop-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      propsFilter = (btn.dataset.propFilter as PropsListFilter) || 'mine';
      audio.playClick();
      renderHudAndModal();
    });
  });
  container.querySelectorAll<HTMLElement>('[data-focus-tile]').forEach((el) => {
    el.addEventListener('click', (ev) => {
      const target = ev.target as HTMLElement | null;
      if (el.tagName !== 'BUTTON' && target?.closest('button')) return;
      ev.stopPropagation();
      const tid = Number(el.dataset.focusTile);
      if (!Number.isNaN(tid)) {
        world3d?.focusTile(tid);
        world3d?.setSelectedTile(tid);
      }
      closeModal();
    });
  });
  container.querySelectorAll<HTMLButtonElement>('[data-inspect]').forEach((btn) => {
    btn.addEventListener('click', () => {
      inspectedTileId = Number(btn.dataset.inspect);
      activeModal = 'tile';
      world3d?.setSelectedTile(inspectedTileId);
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
  container.querySelectorAll<HTMLButtonElement>('[data-emote]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const now = Date.now();
      if (!canSendEmote(lastEmoteSentAt, now)) {
        showToast('Espera un momento antes de enviar otro emote.', 'info', 'clock');
        return;
      }
      const em = btn.dataset.emote ?? '';
      if (em) {
        lastEmoteSentAt = now;
        sendAction({ type: 'REACTION', emoji: em });
      }
    });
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
  container.querySelectorAll<HTMLButtonElement>('[data-build-specialty]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sendAction({ type: 'BUILD_SPECIALTY', tileId: Number(btn.dataset.buildSpecialty) });
    });
  });
  container.querySelector('#btn-take-loan')?.addEventListener('click', () => sendAction({ type: 'TAKE_LOAN' }));
  container.querySelector('#btn-repay-loan')?.addEventListener('click', () => sendAction({ type: 'REPAY_LOAN' }));
  container.querySelector('#btn-buy-insurance')?.addEventListener('click', () => sendAction({ type: 'BUY_INSURANCE' }));
  const bindReel = (host: HTMLElement | null) => {
    if (!host || !state) return;
    const highlights = extractMatchHighlights(state);
    if (highlights.length <= 1) return;
    const rerenderReel = () => {
      const cur = host.querySelector('.hl-reel');
      if (!cur) return;
      const wrap = document.createElement('div');
      wrap.innerHTML = renderHighlightReelHtml(highlights, highlightIdx);
      const next = wrap.firstElementChild;
      if (next) cur.replaceWith(next);
      bindReel(host);
    };
    host.querySelector('.hl-prev')?.addEventListener('click', () => {
      highlightIdx = (highlightIdx - 1 + highlights.length) % highlights.length;
      rerenderReel();
    });
    host.querySelector('.hl-next')?.addEventListener('click', () => {
      highlightIdx = (highlightIdx + 1) % highlights.length;
      rerenderReel();
    });
    host.querySelectorAll<HTMLButtonElement>('[data-hl-idx]').forEach((dot) => {
      dot.addEventListener('click', () => {
        highlightIdx = Number(dot.dataset.hlIdx || 0);
        rerenderReel();
      });
    });
  };
  bindReel(container);
  if (state?.phase === 'finished' && !profile.settings.reducedMotion) {
    if (highlightTimer) clearInterval(highlightTimer);
    const hlList = extractMatchHighlights(state);
    if (hlList.length > 1) {
      highlightTimer = window.setInterval(() => {
        if (!state || state.phase !== 'finished' || !modalLayerEl) {
          if (highlightTimer) clearInterval(highlightTimer);
          highlightTimer = null;
          return;
        }
        highlightIdx = (highlightIdx + 1) % hlList.length;
        const cur = modalLayerEl.querySelector('.hl-reel');
        if (!cur) return;
        const wrap = document.createElement('div');
        wrap.innerHTML = renderHighlightReelHtml(hlList, highlightIdx);
        const next = wrap.firstElementChild;
        if (next) cur.replaceWith(next);
        bindReel(modalLayerEl);
      }, 4200);
    }
  }
  container.querySelector('#btn-share-card')?.addEventListener('click', async () => {
    if (!state) return;
    audio.playClick();
    const blob = await renderShareCardPng(state);
    if (!blob) {
      showToast('No se pudo generar la postal.', 'info', 'warning');
      return;
    }
    const file = new File([blob], 'monopolio-bravio-victoria.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
      try {
        await navigator.share({
          title: 'Monopolio Bravío — Victoria',
          text: '¡Mira los highlights de mi partida en Monopolio Bravío!',
          files: [file],
        });
        return;
      } catch {
        // Fallback to download below
      }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'monopolio-bravio-victoria.png';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast('Postal PNG descargada', 'good', 'star');
  });
  container.querySelector('#btn-copy-moments')?.addEventListener('click', () => {
    if (!state) return;
    const m = state.moments;
    const lines = [
      `Monopolio Bravío — Momentos (${state.config.mode})`,
      m?.biggestPurchase ? `Compra más cara: ${m.biggestPurchase.tileName} ($${m.biggestPurchase.amount}) · ${m.biggestPurchase.playerName}` : null,
      m?.biggestRent ? `Renta más grande: $${m.biggestRent.amount} en ${m.biggestRent.tileName} (${m.biggestRent.payerName} → ${m.biggestRent.ownerName})` : null,
      m?.biggestComeback ? `Mayor remontada: ${m.biggestComeback.playerName} (+$${Math.max(0, m.biggestComeback.recovery)})` : null,
    ].filter(Boolean).join('\n');
    navigator.clipboard?.writeText(lines).then(
      () => showToast('Tarjeta copiada', 'good', 'copy'),
      () => showToast('No se pudo copiar', 'info', 'warning'),
    );
  });
  container.querySelector('#btn-challenge-rematch')?.addEventListener('click', () => {
    audio.unlock();
    audio.playClick();
    if (!lastMatchChallenge || !localCtrl) return;
    activeChallenge = lastMatchChallenge;
    selectedMode = 'duel';
    botCount = 1;
    botDifficulty = lastMatchChallenge.difficulty;
    shared = false;
    startLocalGame();
  });
  container.querySelector('#btn-rematch')?.addEventListener('click', () => {
    audio.unlock();
    audio.playClick();
    if (localCtrl) {
      lastAnimatedMoveSeq = 0;
      lastProcessedMoneySeq = 0;
      lastSeenCardSeq = 0;
      lastSeenChatCount = 0;
      lastEmoteChatId = '';
      unreadChatCount = 0;
      lastMyMoney = null;
      lastSummaryRound = 0;
      roundRentPaid = {};
      roundBiggestMoment = null;
      activeModal = null;
      moving = handoff = false;
      profile = recordGameStart(profile);
      saveProfile(profile);
      localCtrl.rematch();
    } else {
      sendAction({ type: 'REMATCH' });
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

const MF_STEPS: MenuStep[] = ['title', 'mode', 'character', 'map', 'rules', 'summary'];
const MF_MAPS: MapId[] = ['valle', 'mexico', 'costa', 'sierra', 'desierto'];

function mfFlashStamp(text: string): void {
  if (mfStampTimer) window.clearTimeout(mfStampTimer);
  menuFlow = { ...menuFlow, confirmStampText: text };
  mfStampTimer = window.setTimeout(() => {
    mfStampTimer = 0;
    if (menuFlow.confirmStampText === text) {
      menuFlow = { ...menuFlow, confirmStampText: null };
      root.querySelector('.mf-confirm-stamp')?.remove();
    }
  }, 680);
}

function mfTransition(nextStep: MenuStep, explicitDir?: MenuTransitionDir): void {
  const prev = menuFlow.step;
  const pIdx = MF_STEPS.indexOf(prev);
  const nIdx = MF_STEPS.indexOf(nextStep);
  const dir: MenuTransitionDir = explicitDir ?? (nextStep === prev ? 'none' : nIdx > pIdx ? 'forward' : nIdx < pIdx ? 'back' : 'jump');
  menuFlow = {
    ...menuFlow,
    prevStep: prev,
    step: nextStep,
    dir: profile.settings.reducedMotion ? 'none' : dir,
    rulesDrawerOpen: false,
  };
  audio.unlock();
  if (dir === 'forward') audio.playWhoosh('forward');
  else if (dir === 'back') audio.playWhoosh('back');
  else if (dir === 'jump') audio.playPop();
  renderLobbyView();
}

function mfHandleBack(): void {
  if (menuFlow.rulesDrawerOpen) {
    menuFlow = { ...menuFlow, rulesDrawerOpen: false };
    audio.playPop();
    renderLobbyView();
    return;
  }
  if (menuFlow.step === 'character' && menuFlow.playBranch === 'local' && menuFlow.localSubstep === 'pick') {
    if (menuFlow.localPickerIndex > 0) {
      menuFlow = { ...menuFlow, localPickerIndex: menuFlow.localPickerIndex - 1, dir: 'none' };
      audio.playPop();
      renderLobbyView();
      return;
    }
    menuFlow = { ...menuFlow, localSubstep: 'count', dir: profile.settings.reducedMotion ? 'none' : 'back' };
    audio.playWhoosh('back');
    renderLobbyView();
    return;
  }
  const idx = MF_STEPS.indexOf(menuFlow.step);
  if (idx > 0) {
    mfTransition(MF_STEPS[idx - 1], 'back');
  }
}

function applyMapPreviewInPlace(next: MapId, playSfx = false): void {
  const changed = menuFlow.focusedMap !== next || selectedMap !== next;
  selectedMap = next;
  menuFlow = { ...menuFlow, focusedMap: next, dir: 'none' };
  if (changed && playSfx) {
    audio.unlock();
    audio.playPop();
  }
  audio.setScene(menu(state?.config.mode ?? selectedMode, next === 'mexico', next === 'costa', 'map'));

  const stageBg = root.querySelector<HTMLElement>('.mf-stage-bg');
  if (stageBg) {
    stageBg.dataset.focusMap = next;
    stageBg.querySelectorAll<HTMLElement>('.mf-stage-layer').forEach((layer) => {
      layer.classList.toggle('is-active', layer.classList.contains(`mf-layer-${next}`));
    });
  }
  const mapDef = MAP_CATALOG.find((m) => m.id === next) ?? MAP_CATALOG[0];
  const showcase = root.querySelector<HTMLElement>('.mf-map-showcase');
  if (showcase) showcase.style.setProperty('--map-accent', mapDef.accent);
  const badge = root.querySelector<HTMLElement>('#mf-map-badge');
  if (badge) badge.textContent = mapDef.badge;
  const fun = root.querySelector<HTMLElement>('#mf-map-fun');
  if (fun) fun.textContent = mapDef.funName;
  const title = root.querySelector<HTMLElement>('#mf-map-title');
  if (title) title.textContent = mapDef.name;
  const gimmick = root.querySelector<HTMLElement>('#mf-map-gimmick');
  if (gimmick) gimmick.innerHTML = `<strong>Efecto real:</strong> ${esc(mapDef.gimmick)}`;
  const syn = root.querySelector<HTMLElement>('#mf-map-synopsis');
  if (syn) syn.textContent = mapDef.synopsis;
  const meta = root.querySelector<HTMLElement>('#mf-map-meta');
  if (meta) {
    meta.innerHTML = `<span class="mf-meta-chip"><b>Ambiente:</b> ${esc(mapDef.vibe)}</span><span class="mf-meta-chip"><b>Ritmo:</b> ${esc(mapDef.pace)}</span><span class="mf-meta-chip"><b>Jug.:</b> ${esc(mapDef.players)}</span>`;
  }
  root.querySelectorAll<HTMLButtonElement>('[data-mf-map]').forEach((btn) => {
    const active = btn.dataset.mfMap === next;
    btn.classList.toggle('is-selected', active);
    btn.setAttribute('aria-pressed', String(active));
  });
  const stage3d = root.querySelector<HTMLElement>('.mf-map-stage-3d');
  if (stage3d) stage3d.dataset.mapPreview = next;
  const veil = root.querySelector<HTMLElement>('.mf-map-fade-veil');
  if (veil && changed && !profile.settings.reducedMotion) {
    veil.style.setProperty('--map-accent', mapDef.accent);
    veil.classList.remove('is-pulsing');
    void veil.offsetWidth;
    veil.classList.add('is-pulsing');
  }
  if (lobbyMapPreview3d) {
    lobbyMapPreview3d.setMap(next);
  }
}

function mfCycleMap(delta: number): void {
  const curIdx = MF_MAPS.indexOf(menuFlow.focusedMap);
  const next = MF_MAPS[(curIdx + delta + MF_MAPS.length) % MF_MAPS.length];
  if (root.querySelector('.mf-map-stage-3d')) {
    applyMapPreviewInPlace(next, true);
  } else {
    menuFlow = { ...menuFlow, focusedMap: next, dir: 'none' };
    selectedMap = next;
    audio.unlock();
    audio.playPop();
    renderLobbyView();
  }
}

function ensureMenuFlowAudioUnlock(): void {
  if ((window as unknown as { __mfAudioUnlockBound?: boolean }).__mfAudioUnlockBound) return;
  (window as unknown as { __mfAudioUnlockBound?: boolean }).__mfAudioUnlockBound = true;
  const unlockOnce = () => {
    audio.unlock();
    window.removeEventListener('pointerdown', unlockOnce);
    window.removeEventListener('keydown', unlockOnce);
  };
  window.addEventListener('pointerdown', unlockOnce, { passive: true });
  window.addEventListener('keydown', unlockOnce);
}

function ensureMenuFlowKeyboard(): void {
  if ((window as unknown as { __mfKeysBound?: boolean }).__mfKeysBound) return;
  (window as unknown as { __mfKeysBound?: boolean }).__mfKeysBound = true;
  window.addEventListener('keydown', (e: KeyboardEvent) => {
    if (gameShellMounted || activeModal || (state && state.phase === 'lobby')) return;
    const tag = (document.activeElement?.tagName ?? '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') {
      if (e.key === 'Escape') (document.activeElement as HTMLElement)?.blur();
      return;
    }
    if (e.key === 'Escape') {
      if (menuFlow.step !== 'title') {
        e.preventDefault();
        mfHandleBack();
      }
      return;
    }
    const isPrev = e.key === 'ArrowLeft' || e.key === 'ArrowUp';
    const isNext = e.key === 'ArrowRight' || e.key === 'ArrowDown';

    if (menuFlow.step === 'mode' && (isPrev || isNext)) {
      e.preventDefault();
      const branches: Array<'solo' | 'local' | 'online'> = ['solo', 'local', 'online'];
      const idx = branches.indexOf(menuFlow.playBranch);
      const next = branches[(idx + (isNext ? 1 : -1) + branches.length) % branches.length];
      menuFlow = { ...menuFlow, playBranch: next, dir: 'none' };
      audio.unlock();
      audio.playPop();
      renderLobbyView();
      return;
    }
    if (menuFlow.step === 'character' && (isPrev || isNext)) {
      e.preventDefault();
      if (menuFlow.playBranch === 'local' && menuFlow.localSubstep === 'count') {
        const nextCount = Math.max(2, Math.min(6, sharedHumanCount + (isNext ? 1 : -1)));
        sharedHumanCount = nextCount;
        sharedBotCount = Math.min(sharedBotCount, Math.max(0, 6 - nextCount));
        ensureSharedPlayers(nextCount);
        audio.playPop();
        renderLobbyView();
        return;
      }
      const list = roster('valle').filter((a) => isAvatarUnlocked(a, profile) && (menuFlow.genderFilter === 'all' || a.gender === menuFlow.genderFilter));
      if (!list.length) return;
      const curId = menuFlow.playBranch === 'local' ? (sharedPlayers[menuFlow.localPickerIndex]?.avatar ?? avatar) : avatar;
      const idx = Math.max(0, list.findIndex((a) => a.id === curId));
      const picked = list[(idx + (isNext ? 1 : -1) + list.length) % list.length];
      if (menuFlow.playBranch === 'local') {
        ensureSharedPlayers(sharedHumanCount);
        const swapIdx = sharedPlayers.findIndex((p, i) => i !== menuFlow.localPickerIndex && p.avatar === picked.id);
        const prevAv = sharedPlayers[menuFlow.localPickerIndex].avatar;
        sharedPlayers[menuFlow.localPickerIndex].avatar = picked.id;
        if (swapIdx >= 0) sharedPlayers[swapIdx].avatar = prevAv;
        if (menuFlow.localPickerIndex === 0) avatar = picked.id;
      } else {
        avatar = picked.id;
        profile.preferredAvatar = picked.id;
        saveProfile(profile);
      }
      audio.unlock();
      audio.playPop();
      renderLobbyView();
      lobbyPreview3d?.celebrate();
      return;
    }
    if (menuFlow.step === 'map' && (isPrev || isNext)) {
      e.preventDefault();
      mfCycleMap(isNext ? 1 : -1);
      return;
    }
    if (menuFlow.step === 'rules' && (isPrev || isNext)) {
      e.preventDefault();
      const modes = MODE_DESCRIPTIONS.filter((m) => !m.isOnlineOnly && (menuFlow.playBranch !== 'local' || m.id !== 'solo_bots'));
      const idx = Math.max(0, modes.findIndex((m) => m.id === selectedMode));
      const nextMode = modes[(idx + (isNext ? 1 : -1) + modes.length) % modes.length];
      selectedMode = nextMode.id;
      pickedMode = nextMode.id;
      profile.lastMode = nextMode.id;
      saveProfile(profile);
      audio.unlock();
      audio.playPop();
      renderLobbyView();
      return;
    }
    if (e.key === 'Enter' && tag !== 'button') {
      if (menuFlow.step === 'title') {
        e.preventDefault();
        mfTransition('mode', 'forward');
      } else if (menuFlow.step === 'mode') {
        e.preventDefault();
        if (menuFlow.playBranch === 'local') {
          shared = true;
          ensureSharedPlayers(sharedHumanCount);
          menuFlow = { ...menuFlow, localSubstep: 'count', localPickerIndex: 0 };
        } else {
          shared = false;
        }
        mfTransition('character', 'forward');
      } else if (menuFlow.step === 'character') {
        e.preventDefault();
        root.querySelector<HTMLButtonElement>('#btn-mf-char-next, #btn-mf-local-count-next')?.click();
      } else if (menuFlow.step === 'map') {
        e.preventDefault();
        selectedMap = menuFlow.focusedMap;
        audio.playConfirmStamp();
        mfFlashStamp(`✓ ${selectedMap === 'costa' ? 'Puerto Brisa' : selectedMap === 'mexico' ? 'Barrio del Comal' : 'Valle del Agave'}`);
        mfTransition('rules', 'forward');
      } else if (menuFlow.step === 'rules') {
        e.preventDefault();
        mfTransition('summary', 'forward');
      } else if (menuFlow.step === 'summary') {
        e.preventDefault();
        root.querySelector<HTMLButtonElement>('#btn-mf-launch')?.click();
      }
    }
  });
}

function bindMenuFlowSwipe(): void {
  const mapStep = root.querySelector<HTMLElement>('.mf-step-map');
  if (mapStep) {
    let sx = 0;
    let sy = 0;
    mapStep.addEventListener('touchstart', (e) => {
      const t = e.touches[0];
      if (t) { sx = t.clientX; sy = t.clientY; }
    }, { passive: true });
    mapStep.addEventListener('touchend', (e) => {
      const t = e.changedTouches[0];
      if (!t) return;
      const dx = t.clientX - sx;
      const dy = t.clientY - sy;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.3) {
        mfCycleMap(dx < 0 ? 1 : -1);
      }
    }, { passive: true });
  }
  const charStep = root.querySelector<HTMLElement>('.mf-step-character');
  if (charStep) {
    let sx = 0;
    let sy = 0;
    const filters: AvatarGenderFilter[] = ['all', 'mujer', 'hombre'];
    charStep.addEventListener('touchstart', (e) => {
      const t = e.touches[0];
      if (t) { sx = t.clientX; sy = t.clientY; }
    }, { passive: true });
    charStep.addEventListener('touchend', (e) => {
      const t = e.changedTouches[0];
      if (!t) return;
      const dx = t.clientX - sx;
      const dy = t.clientY - sy;
      if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        const cur = filters.indexOf(menuFlow.genderFilter);
        const next = filters[(cur + (dx < 0 ? 1 : -1) + filters.length) % filters.length];
        menuFlow = { ...menuFlow, genderFilter: next, dir: 'none' };
        audio.playPop();
        renderLobbyView();
      }
    }, { passive: true });
  }
}

function renderLobbyView(): void {
  ensureMenuFlowAudioUnlock();
  ensureMenuFlowKeyboard();
  const bgMap = state?.phase === 'lobby'
    ? state.config.map
    : (menuFlow.step === 'map' ? menuFlow.focusedMap : selectedMap);
  root.dataset.mode = state?.config.mode ?? selectedMode;
  audio.setScene(menu(state?.config.mode ?? selectedMode, bgMap === 'mexico', bgMap === 'costa', state?.phase === 'lobby' ? 'summary' : menuFlow.step));
  const offset = root.querySelector('.lobby-viewport')?.scrollTop ?? 0;
  const hrOpen = root.querySelector<HTMLDetailsElement>('.house-rules-box')?.open ?? false;
  const wasWaitingRoom = Boolean(root.querySelector('#invite-code-display'));
  renderLobby(
    root,
    {
      name,
      avatar,
      map: selectedMap,
      tab: lobbyTab,
      shared,
      sharedHumanCount,
      sharedBotCount,
      sharedPlayers,
      savedRound: readLocalSave()?.state.roundNumber,
      savedMap: readLocalSave()?.state.config.map ?? 'valle',
      selectedMode,
      botCount,
      botDifficulty,
      houseRules: state?.config.houseRules ?? houseRules,
      turnTimerSec: state?.config.turnTimerSec ?? turnTimerSec,
      joinCode,
      onlineRoomIsPublic,
      onlineMaxPlayers,
      onlineInitialBots,
      busy,
      state,
      myPlayerId,
      isSpectator,
      connected,
      profile,
      accountName: currentAccount ? (currentAccount.publicName || 'Cuenta') : null,
      muted: audio.getSettings().muted,
      menuFlow,
    },
    {
      onMapChange: (map) => {
        if (map === selectedMap) return;
        selectedMap = map;
        menuFlow = { ...menuFlow, focusedMap: map };
        if (state && state.phase === 'lobby' && !localCtrl) {
          sendAction({ type: 'UPDATE_CONFIG', config: { map } });
        }
        audio.unlock();
        audio.playPop();
        renderLobbyView();
      },
      onNameChange: (v) => {
        name = v;
        profile.playerName = v.trim() || undefined;
        saveProfile(profile);
      },
      onAvatarChange: (a) => {
        const def = AVATARS.find((x) => x.id === a);
        if (def && !isAvatarUnlocked(def, profile)) {
          showToast(def.unlockHint ?? `Requiere ${def.unlockSeeds} semillas`, 'info', 'shield');
          return;
        }
        audio.unlock();
        audio.playPop();
        avatar = a;
        profile.preferredAvatar = a;
        saveProfile(profile);
        renderLobbyView();
      },
      onTabChange: (t) => {
        lobbyTab = t;
        renderLobbyView();
      },
      onModeChange: (m) => {
        if (m === 'online') {
          lobbyTab = 'online';
        } else {
          lobbyTab = 'local';
          selectedMode = m;
        requestAnimationFrame(() => root.querySelector('.mf-mode-option.is-selected')?.scrollIntoView({ inline: 'center', block: 'nearest' }));
          pickedMode = m;
          profile.lastMode = m;
          saveProfile(profile);
          if (m === 'teams' && botCount !== 5) botCount = 3;
        }
        renderLobbyView();
      },
      onBotCountChange: (c) => {
        botCount = c;
        if (shared) renderLobbyView();
      },
      onSharedPlayerName: (idx, val) => {
        const available = roster('valle');
        while (sharedPlayers.length <= idx) {
          const i = sharedPlayers.length;
          sharedPlayers.push({
            name: i === 0 ? name : `Jugador ${i + 1}`,
            avatar: i === 0 ? avatar : (available[i % available.length]?.id ?? avatar),
          });
        }
        sharedPlayers[idx].name = val;
        if (idx === 0) {
          name = val;
          profile.playerName = val;
          saveProfile(profile);
        }
      },
      onSharedPlayerAvatar: (idx, avId) => {
        const available = roster('valle');
        while (sharedPlayers.length <= idx) {
          const i = sharedPlayers.length;
          sharedPlayers.push({
            name: i === 0 ? name : `Jugador ${i + 1}`,
            avatar: i === 0 ? avatar : (available[i % available.length]?.id ?? avatar),
          });
        }
        const swapIdx = sharedPlayers.findIndex((p, i) => i !== idx && p.avatar === avId);
        const prev = sharedPlayers[idx].avatar;
        sharedPlayers[idx].avatar = avId;
        if (swapIdx >= 0) sharedPlayers[swapIdx].avatar = prev;
        if (idx === 0) {
          avatar = avId;
        }
        renderLobbyView();
      },
      onBotDifficultyChange: (d) => (botDifficulty = d),
      onHouseRulesChange: (patch) => {
        houseRules = { ...houseRules, ...patch };
        if (state && state.phase === 'lobby' && !localCtrl) {
          sendAction({ type: 'UPDATE_CONFIG', config: { houseRules: { ...(state.config.houseRules ?? DEFAULT_HOUSE_RULES), ...patch } } });
        } else {
          renderLobbyView();
        }
      },
      onTurnTimerChange: (sec) => {
        turnTimerSec = sec;
        if (state && state.phase === 'lobby' && !localCtrl) {
          sendAction({ type: 'UPDATE_CONFIG', config: { turnTimerSec: sec } });
        } else {
          renderLobbyView();
        }
      },
      onStartLocal: () => {
        shared = false;
        profile.lastMode = selectedMode;
        saveProfile(profile);
        requestNewGame();
      },
      onJoinCodeChange: (c) => (joinCode = c),
      onCreateRoom: handleCreateRoom,
      onJoinRoom: handleJoinRoom,
      onSpectateRoom: handleSpectateRoom,
      onRoundsChange: (maxRounds) => sendAction({ type: 'UPDATE_CONFIG', config: { maxRounds } }),
      onStartGame: () => sendAction({ type: 'START_GAME' }),
      onAddBotOnline: () => sendAction({ type: 'ADD_BOT', difficulty: botDifficulty }),
      onRemoveBotOnline: (botId) => sendAction({ type: 'REMOVE_BOT', botId }),
      onLeaveRoom: handleLeaveRoom,
      onCopyCode: () => {
        const code = state?.roomCode ?? roomCode ?? '';
        navigator.clipboard?.writeText(code).then(
          () => showToast(`Código ${code} copiado.`, 'good', 'copy'),
          () => showToast(`Código: ${code}`, 'info', 'copy'),
        );
      },
      onCopyInvite: () => {
        navigator.clipboard?.writeText(getInviteUrl()).then(
          () => showToast('Enlace copiado. Compártelo con tus vecinos.', 'good', 'copy'),
          () => showToast(`Código: ${state?.roomCode ?? roomCode}`, 'info', 'copy'),
        );
      },
      onShareInvite: copyOrShareInvite,
      onOpenRules: () => {
        activeModal = 'rules';
        renderLobbyView();
      },
      onOpenAchievements: () => {
        activeModal = 'achievements';
        renderLobbyView();
      },
      onOpenAlbum: () => {
        activeModal = 'achievements';
        renderLobbyView();
        setTimeout(() => {
          root.querySelector('#album-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 40);
      },
      onOpenAccount: openAccountModal,
      onOpenProfile: openProfileModal,
      onOpenMissions: () => {
        openProfileModal();
      },
      onOpenLeaderboard: openLeaderboardModal,
      onOpenPlaza: () => openPlazaModal('plaza'),
      onCreateOnline: () => {
        audio.unlock();
        onlineError = null;
        activeModal = 'create_online';
        refreshCurrentView();
      },
      onJoinOnlineCode: () => {
        audio.unlock();
        onlineError = null;
        openPlazaModal('private');
      },
      onOpenShop: openShopModal,
      onClaimDailyMission: (id, xp, seeds) => {
        audio.unlock();
        audio.playAchievement();
        profile = addSeasonXp(claimMissionReward(profile, id, xp, seeds), 40);
        saveProfile(profile);
        triggerCloudSyncQuiet();
        showToast(`¡Misión diaria reclamada! +${xp} XP · +${seeds} sem. · +40 Temp.`, 'achievement', 'gift');
        renderLobbyView();
      },
      onClaimWeeklyMission: (id, xp, seeds) => {
        audio.unlock();
        audio.playAchievement();
        profile = addSeasonXp(claimWeeklyMissionReward(profile, id, xp, seeds), 90);
        saveProfile(profile);
        triggerCloudSyncQuiet();
        showToast(`¡Misión semanal reclamada! +${xp} XP · +${seeds} sem. · +90 Temp.`, 'achievement', 'gift');
        renderLobbyView();
      },
      onOpenTutorial: () => {
        tutorialStep = 0;
        activeModal = 'tutorial';
        renderLobbyView();
      },
      onOpenSettings: () => {
        activeModal = 'settings';
        renderLobbyView();
      },
      onOpenModes: () => {
        pickedMode = lobbyTab === 'online' ? 'online' : selectedMode;
        activeModal = 'modes';
        renderLobbyView();
      },
      onOpenFriendsHere: () => {
        ensureSharedPlayers(sharedHumanCount);
        activeModal = 'friends_here';
        renderLobbyView();
      },
      onOpenCharacters: () => {
        activeModal = 'characters';
        renderLobbyView();
      },
      onOpenNavHome: () => {
        activeModal = null;
        renderLobbyView();
      },
      onToggleMute: () => {
        audio.unlock();
        audio.toggleMute();
        profile.settings.muted = audio.getSettings().muted;
        saveProfile(profile);
        renderLobbyView();
      },
      // Chained menu flow callbacks
      onMfGoStep: (step) => {
        if (step === 'character' && menuFlow.playBranch === 'local') {
          ensureSharedPlayers(sharedHumanCount);
        }
        mfTransition(step);
      },
      onMfBack: mfHandleBack,
      onMfSelectBranch: (branch) => {
        audio.unlock();
        audio.playPop();
        if (branch === 'local') {
          shared = true;
          lobbyTab = 'local';
          if (selectedMode === 'solo_bots') selectedMode = 'classic';
          ensureSharedPlayers(sharedHumanCount);
          menuFlow = { ...menuFlow, playBranch: 'local', onlineIntent: 'create', localSubstep: 'count', localPickerIndex: 0 };
        } else if (branch === 'online') {
          shared = false;
          lobbyTab = 'online';
          if (selectedMode === 'solo_bots') selectedMode = 'classic';
          menuFlow = { ...menuFlow, playBranch: 'online', onlineIntent: 'create' };
        } else {
          shared = false;
          lobbyTab = 'local';
          menuFlow = { ...menuFlow, playBranch: 'solo', onlineIntent: 'create' };
        }
        mfTransition('character', 'forward');
      },
      onMfSelectOnlineJoin: () => {
        audio.unlock();
        audio.playPop();
        shared = false;
        lobbyTab = 'online';
        menuFlow = { ...menuFlow, playBranch: 'online', onlineIntent: 'join' };
        mfTransition('character', 'forward');
      },
      onMfGenderFilter: (filter) => {
        menuFlow = { ...menuFlow, genderFilter: filter, dir: 'none' };
        audio.unlock();
        audio.playPop();
        renderLobbyView();
      },
      onMfToggleCompare: (avatarId) => {
        const cur = [...menuFlow.compareIds];
        const idx = cur.indexOf(avatarId);
        if (idx >= 0) cur.splice(idx, 1);
        else {
          if (cur.length >= 2) cur.shift();
          cur.push(avatarId);
        }
        menuFlow = { ...menuFlow, compareIds: cur, compareOpen: cur.length >= 1, dir: 'none' };
        audio.unlock();
        audio.playPop();
        renderLobbyView();
      },
      onMfSetCompareOpen: (open) => {
        menuFlow = { ...menuFlow, compareOpen: open, dir: 'none' };
        audio.playPop();
        renderLobbyView();
      },
      onMfPickChar: (avatarId) => {
        const def = AVATARS.find((x) => x.id === avatarId);
        if (def && !isAvatarUnlocked(def, profile)) {
          showToast(def.unlockHint ?? `Requiere ${def.unlockSeeds} semillas`, 'info', 'shield');
          return;
        }
        audio.unlock();
        audio.playPop();
        if (menuFlow.playBranch === 'local') {
          ensureSharedPlayers(sharedHumanCount);
          const idx = menuFlow.localPickerIndex;
          const swapIdx = sharedPlayers.findIndex((p, i) => i !== idx && p.avatar === avatarId);
          const prev = sharedPlayers[idx]?.avatar ?? avatar;
          if (!sharedPlayers[idx]) sharedPlayers[idx] = { name: `Jugador ${idx + 1}`, avatar: avatarId };
          else sharedPlayers[idx].avatar = avatarId;
          if (swapIdx >= 0) sharedPlayers[swapIdx].avatar = prev;
          if (idx === 0) avatar = avatarId;
        } else {
          avatar = avatarId;
          profile.preferredAvatar = avatarId;
          saveProfile(profile);
        }
        menuFlow = { ...menuFlow, compareOpen: false, dir: 'none' };
        renderLobbyView();
        lobbyPreview3d?.celebrate();
      },
      onMfCharNext: () => {
        audio.unlock();
        if (menuFlow.playBranch === 'local') {
          if (menuFlow.localPickerIndex < sharedHumanCount - 1) {
            menuFlow = { ...menuFlow, localPickerIndex: menuFlow.localPickerIndex + 1, dir: 'none' };
            audio.playPop();
            renderLobbyView();
            return;
          }
          audio.playConfirmStamp();
          mfFlashStamp(`✓ ${sharedHumanCount} jugadores listos`);
          mfTransition('map', 'forward');
          return;
        }
        if (menuFlow.playBranch === 'online' && menuFlow.onlineIntent === 'join') {
          void handleJoinRoom();
          return;
        }
        const def = AVATARS.find((x) => x.id === avatar) ?? AVATARS[0];
        audio.playConfirmStamp();
        mfFlashStamp(`✓ ${def.name}`);
        mfTransition('map', 'forward');
      },
      onMfLocalCount: (count) => {
        sharedHumanCount = count;
        sharedBotCount = Math.min(sharedBotCount, Math.max(0, 6 - count));
        ensureSharedPlayers(count);
        menuFlow = { ...menuFlow, dir: 'none' };
        audio.unlock();
        audio.playPop();
        renderLobbyView();
      },
      onMfLocalBots: (bots) => {
        sharedBotCount = Math.max(0, Math.min(6 - sharedHumanCount, bots));
        menuFlow = { ...menuFlow, dir: 'none' };
        audio.unlock();
        audio.playPop();
        renderLobbyView();
      },
      onMfLocalCountNext: () => {
        ensureSharedPlayers(sharedHumanCount);
        menuFlow = { ...menuFlow, localSubstep: 'pick', localPickerIndex: 0, dir: profile.settings.reducedMotion ? 'none' : 'forward' };
        audio.unlock();
        audio.playWhoosh('forward');
        renderLobbyView();
      },
      onMfLocalTab: (index) => {
        menuFlow = { ...menuFlow, localPickerIndex: Math.max(0, Math.min(sharedHumanCount - 1, index)), dir: 'none' };
        audio.playPop();
        renderLobbyView();
      },
      onMfFocusMap: (map) => {
        if (root.querySelector('.mf-map-stage-3d')) {
          applyMapPreviewInPlace(map, true);
        } else {
          selectedMap = map;
          menuFlow = { ...menuFlow, focusedMap: map, dir: 'none' };
          audio.unlock();
          audio.playPop();
          renderLobbyView();
        }
      },
      onMfMapNext: () => {
        selectedMap = menuFlow.focusedMap;
        const mDef = MAP_CATALOG.find((m) => m.id === selectedMap) ?? MAP_CATALOG[0];
        audio.unlock();
        audio.playConfirmStamp();
        mfFlashStamp(`✓ ${mDef.funName}`);
        mfTransition('rules', 'forward');
      },
      onMfRuleMode: (mode) => {
        selectedMode = mode;
        pickedMode = mode;
        profile.lastMode = mode;
        saveProfile(profile);
        if (mode === 'teams' && botCount !== 5) botCount = 3;
        menuFlow = { ...menuFlow, dir: 'none' };
        audio.unlock();
        audio.playPop();
        renderLobbyView();
        requestAnimationFrame(() => {
          const active = root.querySelector<HTMLElement>('.mf-mode-listbox .mf-mode-option.is-selected');
          active?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'instant' });
        });
      },
      onMfRounds: (rounds) => {
        menuFlow = { ...menuFlow, customRounds: rounds, dir: 'none' };
        if (rounds !== 'auto') onlineRounds = rounds;
        audio.unlock();
        audio.playPop();
        renderLobbyView();
      },
      onMfOnlineVis: (isPublic) => {
        onlineRoomIsPublic = isPublic;
        menuFlow = { ...menuFlow, dir: 'none' };
        audio.unlock();
        audio.playPop();
        renderLobbyView();
      },
      onMfOnlineMax: (maxPlayers) => {
        onlineMaxPlayers = Math.max(2, Math.min(6, maxPlayers));
        menuFlow = { ...menuFlow, dir: 'none' };
        audio.unlock();
        audio.playPop();
        renderLobbyView();
      },
      onMfProDrawer: (open) => {
        menuFlow = { ...menuFlow, rulesDrawerOpen: open, dir: 'none' };
        audio.playPop();
        renderLobbyView();
      },
      onMfRulesNext: () => {
        mfTransition('summary', 'forward');
      },
      onMfLaunch: () => {
        audio.unlock();
        audio.playConfirmStamp();
        if (menuFlow.playBranch === 'online') {
          if (menuFlow.onlineIntent === 'join') void handleJoinRoom();
          else void handleCreateRoom(onlineRoomIsPublic);
        } else if (menuFlow.playBranch === 'local') {
          shared = true;
          ensureSharedPlayers(sharedHumanCount);
          startLocalGame();
        } else {
          shared = false;
          profile.lastMode = selectedMode;
          saveProfile(profile);
          startLocalGame();
        }
      },
    },
  );

  // Bind swipe gestures on map & character steps
  bindMenuFlowSwipe();

  // Bind desktop hover & keyboard focus live 3D preview on map switcher cards
  let mapHoverTimer = 0;
  root.querySelectorAll<HTMLButtonElement>('[data-mf-map]').forEach((btn) => {
    const m = btn.dataset.mfMap as MapId | undefined;
    if (!m) return;
    btn.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse') return;
      if (mapHoverTimer) window.clearTimeout(mapHoverTimer);
      mapHoverTimer = window.setTimeout(() => applyMapPreviewInPlace(m, false), 90);
    });
    btn.addEventListener('pointerleave', () => {
      if (mapHoverTimer) { window.clearTimeout(mapHoverTimer); mapHoverTimer = 0; }
    });
    btn.addEventListener('focus', () => applyMapPreviewInPlace(m, false));
  });

  // Mount & size live 3D map preview on Step 4 (map)
  const mapStageSlot = root.querySelector<HTMLElement>('.mf-map-stage-3d');
  if (mapStageSlot) {
    const mountMap3d = () => {
      if (!mapStageSlot.isConnected) return;
      const w = Math.max(mapStageSlot.clientWidth || 0, window.innerWidth >= 900 ? 640 : 340);
      const h = Math.max(mapStageSlot.clientHeight || 0, window.innerWidth >= 900 ? 440 : 280);
      if (!lobbyMapPreview3d) {
        lobbyMapPreview3d = new MapPreview3D(menuFlow.focusedMap, w, h);
      } else {
        lobbyMapPreview3d.resize(w, h);
      }
      lobbyMapPreview3d.setReducedMotion(profile.settings.reducedMotion);
      if (lobbyMapPreview3d.supported) {
        if (!mapStageSlot.contains(lobbyMapPreview3d.canvas)) {
          const fallback = mapStageSlot.querySelector('.mf-map-fallback-svg');
          if (fallback?.nextSibling) mapStageSlot.insertBefore(lobbyMapPreview3d.canvas, fallback.nextSibling);
          else mapStageSlot.appendChild(lobbyMapPreview3d.canvas);
        }
        mapStageSlot.classList.add('has-3d');
        lobbyMapPreview3d.setMap(menuFlow.focusedMap);
      }
    };
    if (lobbyMapPreview3d) mountMap3d();
    else requestAnimationFrame(() => window.setTimeout(mountMap3d, 30));
  }

  // Mount & size reusable 3D rotating character preview on Step 3 (and character modal)
  const previewSlot = root.querySelector<HTMLElement>('.svb-stage-3d');
  if (previewSlot) {
    const isXL = window.innerWidth >= 1440;
    const isWide = window.innerWidth >= 900;
    const pw = isXL ? 306 : isWide ? 248 : 108;
    const ph = isXL ? 316 : isWide ? 258 : 114;
    const activePreviewId: AvatarId = (menuFlow.step === 'character' && menuFlow.playBranch === 'local' && menuFlow.localSubstep === 'pick')
      ? (sharedPlayers[menuFlow.localPickerIndex]?.avatar ?? avatar)
      : avatar;
    const mountPreview = () => {
      if (!previewSlot.isConnected) return;
      if (!lobbyPreview3d) {
        lobbyPreview3d = new CharacterPreview3D(pw, ph);
      } else {
        lobbyPreview3d.resize(pw, ph);
      }
      lobbyPreview3d.setReducedMotion(profile.settings.reducedMotion);
      if (lobbyPreview3d.supported) {
        const def = AVATARS.find((a) => a.id === activePreviewId) ?? AVATARS[0];
        previewSlot.innerHTML = '';
        previewSlot.appendChild(lobbyPreview3d.canvas);
        lobbyPreview3d.setAvatar(activePreviewId, def.color, def.accentColor);
      }
    };
    if (lobbyPreview3d) mountPreview();
    else requestAnimationFrame(() => window.setTimeout(mountPreview, 40));
  }

  // Immediately clear boot loader once the first view mounts
  const boot = document.getElementById('boot-loader');
  if (boot && !boot.classList.contains('hidden')) {
    boot.classList.add('hidden');
  }

  const nowWaitingRoom = Boolean(root.querySelector('#invite-code-display'));
  if (!wasWaitingRoom && nowWaitingRoom) {
    root.querySelector('.lobby-viewport')?.scrollTo(0, 0);
  } else if (offset) {
    root.querySelector('.lobby-viewport')?.scrollTo(0, offset);
  }
  if (hrOpen) {
    const details = root.querySelector<HTMLDetailsElement>('.house-rules-box');
    if (details) details.open = true;
  }

  if (hrOpen) {
    const details = root.querySelector<HTMLDetailsElement>('.house-rules-box');
    if (details) details.open = true;
  }
  root.querySelector('.lobby-viewport')?.scrollTo(0, offset);
  const selected=root.querySelector<HTMLElement>('.avatar-tile.selected');
  const strip=selected?.parentElement;
  if(strip && selected) strip.scrollLeft=selected.getBoundingClientRect().left-strip.getBoundingClientRect().left-(strip.clientWidth-selected.offsetWidth)/2;
  root.querySelector('#continue-local')?.addEventListener('click', continueLocalGame);
  root.querySelector('#collection')?.addEventListener('click', () => {
    activeModal = 'achievements';
    renderLobbyView();
  });
  root.querySelector('#preferences')?.addEventListener('click', () => {
    activeModal = 'settings';
    renderLobbyView();
  });
  root.querySelector('#shared')?.addEventListener('change', (e) => {
    shared = (e.target as HTMLInputElement).checked;
    if (shared && selectedMode === 'solo_bots') selectedMode = 'classic';
    renderLobbyView();
  });
  ensureToastLayer();

  if (activeModal) {
    const ml = document.createElement('div');
    ml.id = 'modal-layer';
    ml.className = 'open';
    ml.innerHTML = renderModalHtml();
    root.appendChild(ml);
    bindModalEvents(ml);
  }
}

function getModeHudSummary(s: GameState): { name: string; color: string; progress: string; pct: number; goalLabel: string } {
  const m = MODE_DESCRIPTIONS.find((x) => x.id === s.config.mode) ?? MODE_DESCRIPTIONS[0];
  let progress = '';
  let pct = 0;
  let goalLabel = '';
  if (s.config.mode === 'coop') {
    const target = Math.max(1, s.coopTarget);
    pct = Math.min(100, Math.round((s.coopFund / target) * 100));
    goalLabel = `Meta coop: $${s.coopFund}/$${s.coopTarget}`;
    progress = `$${s.coopFund}/$${s.coopTarget} · R${s.roundNumber}${s.config.maxRounds ? '/' + s.config.maxRounds : ''}`;
  } else if (s.config.maxRounds) {
    const left = Math.max(0, s.config.maxRounds - s.roundNumber + 1);
    pct = Math.min(100, Math.round((s.roundNumber / Math.max(1, s.config.maxRounds)) * 100));
    goalLabel = `Meta: Ronda ${s.roundNumber}/${s.config.maxRounds}`;
    progress = `R${s.roundNumber}/${s.config.maxRounds} · ${left} rest.`;
    if (s.config.mode === 'sprint') {
      progress += s.roundNumber >= 5 ? ' · Rentas ×2' : ' · ×2 en R5';
    } else if (s.config.mode === 'duel') {
      progress += ' · Rentas ×2';
    } else if (s.config.mode === 'boom' && s.roundNumber > 1) {
      progress += ` · +${(s.roundNumber - 1) * 10}%`;
    }
  } else {
    const ownedCounts = s.players.filter((p) => !p.bankrupt).map((p) =>
      Object.values(s.properties).filter((pr) => pr.ownerId === p.id).length,
    );
    const maxOwned = ownedCounts.length ? Math.max(...ownedCounts) : 0;
    pct = Math.min(100, Math.round((maxOwned / 28) * 100));
    goalLabel = `Meta dominio: ${maxOwned}/28`;
    progress = `Ronda ${s.roundNumber} · Sin límite`;
  }
  return { name: m.name, color: m.color, progress, pct, goalLabel };
}

function renderHudAndModal(): void {
  if (!state || (!myPlayerId && !isSpectator) || !hudLayerEl || !modalLayerEl) return;
  const currentId = state.turnOrder[state.currentTurnIndex];
  const currentPlayer = state.players.find((p) => p.id === currentId);
  const currentBotMeta = currentPlayer?.isBot ? BOT_PERSONALITY_META[getBotPersonality(currentPlayer)] : null;
  const modeSummary = getModeHudSummary(state);
  const me = myPlayerId ? state.players.find((p) => p.id === myPlayerId) : undefined;
  const isMyTurn = !isSpectator && currentId === myPlayerId;
  const sMeta = SEASON_META[state.season];
  const activeName = currentPlayer?.name ?? 'turno';
  if (world3d) {
    isAutoFollowing = world3d.isAutoFollowing();
  }

  const focusId = hudLayerEl.contains(document.activeElement) ? document.activeElement?.id : '';
  const previousBalance=hudLayerEl.querySelector('.hud-money-pill strong')?.textContent;
  hudLayerEl.innerHTML = `
    <header class="hud-top-wrap">
      ${!localCtrl && !connected ? '<div role="status" class="hud-event-chip">Recuperando conexión con la sala…</div>' : ''}
      <div class="hud-ribbon${activeName.length > 18 ? ' long-name' : ''}">
        <button type="button" class="hud-turn-btn ${isMyTurn ? 'is-my-turn' : ''}" id="btn-hud-players" title="Ver vecinos en partida">
          <span class="htb-portrait">${currentPlayer ? pxPortrait(currentPlayer.avatar, 32) : pxIcon('users', 22)}</span>
          <span class="htb-meta" aria-live="polite">
            <span class="htb-label">${isSpectator ? 'Observando' : isMyTurn ? 'Tu turno' : currentBotMeta ? `IA · ${esc(currentBotMeta.label)}` : 'Turno'}${!localCtrl && state.config.maxRounds ? ' · ' + state.roundNumber + '/' + state.config.maxRounds : ''}</span>
            <strong class="htb-name">${esc(currentPlayer?.name ?? '...')}</strong>
          </span>
        </button>

        <button type="button" class="hud-money-pill ${myMoneyFlash === 'up' ? 'flash-up' : myMoneyFlash === 'down' ? 'flash-down' : ''}" id="btn-hud-bank" title="${isSpectator ? 'Ver La Banca' : 'Ver La Banca, tus billetes y patrimonio'}">
          ${pxIcon(isSpectator ? 'eye' : 'coin', 18)}
          <span class="hmp-stack">
            <strong class="tabular">${isSpectator ? `${state.spectatorCount ?? 1}` : `$${moving && preMoveMoney !== null ? preMoveMoney : (me?.money ?? 0)}`}</strong>
            ${!isSpectator && me ? `<small class="hud-worth tabular">Pat. $${calculateNetWorth(state, me.id)}</small>` : ''}
          </span>
        </button>

        <button type="button" class="hud-code-btn" id="btn-hud-share" title="${localCtrl?'Reglas':'Compartir código de sala'}">
          ${localCtrl ? 'R'+state.roundNumber+(state.config.maxRounds?'/'+state.config.maxRounds:'') : pxIcon('share',14)+esc(state.roomCode)}
        </button>

        <div class="hud-icon-cluster">
          <button type="button" class="hud-mini-btn" id="btn-hud-mute" aria-label="Silenciar sonido" aria-pressed="${audio.getSettings().muted}" title="${audio.getSettings().muted ? 'Activar sonido' : 'Silenciar'}">
            ${pxIcon(audio.getSettings().muted ? 'soundOff' : 'soundOn', 19)}
          </button>
          <button type="button" class="hud-mini-btn" id="btn-hud-settings" aria-label="Menú y ajustes" title="Ajustes y menú">
            ${pxIcon('gear', 19)}
          </button>
        </div>
      </div>
      <div class="hud-goal-bar" role="progressbar" aria-valuenow="${modeSummary.pct}" aria-valuemin="0" aria-valuemax="100" aria-label="${esc(modeSummary.goalLabel)}" title="${esc(modeSummary.goalLabel)}">
        <span class="hud-goal-fill" style="width:${modeSummary.pct}%;background:${modeSummary.color};"></span>
      </div>

      <div class="game-notices">
      ${state.config.houseRules?.secretMissions && me?.secretMission ? `<div class="hud-sub-ribbons"><button type="button" class="hud-event-chip notice-mission" id="btn-hud-mission">${pxIcon('star', 14)} ${me.secretMission.completed ? 'Misión cumplida' : `Misión ${me.secretMission.progress}/${me.secretMission.target}`}</button></div>` : ''}
      ${state.turnDeadlineAt && state.phase !== 'auction' && state.phase !== 'finished' ? `<div class="hud-sub-ribbons"><div class="hud-event-chip notice-clock tabular">${pxIcon('clock', 13)} <span data-turn-clock>${Math.max(0, Math.ceil((state.turnDeadlineAt - Date.now()) / 1000))}s</span></div></div>` : ''}
      </div>
      <div class="payment-slot"></div>
    </header>

    <aside class="desktop-villagers-rail" aria-label="Vecinos">
      <div class="dvr-head">
        ${pxIcon(getSeasonIconName(state.season), 16)}
        <span>${esc(sMeta.label)} · R${state.roundNumber}</span>
        ${pxIcon(getWeatherIconName(state.weather), 16)}
      </div>
      ${!isSpectator && me ? `<div class="dvr-bills-row">${renderTuristaBillsHtml(moving && preMoveMoney !== null ? preMoveMoney : me.money, true)}</div>` : ''}
      <div class="dvr-list">
        ${state.players
          .map((p) => {
            const ownedEntries = Object.entries(state!.properties).filter(([, pr]) => pr.ownerId === p.id);
            const pCount = ownedEntries.length;
            const ownedPips = ownedEntries
              .map(([tid, pr]) => {
                const t = tilesFor(state!.config.map)[Number(tid)];
                const gColor = t?.group ? (GROUP_META[t.group]?.color ?? '#8b6f47') : '#8b6f47';
                const label = t ? t.name : `#${tid}`;
                return `<span class="dvr-prop-pip ${pr.mortgaged ? 'is-mortgaged' : ''}" style="--pip-color:${gColor}" title="${esc(label)}${pr.mortgaged ? ' (hipotecada)' : ''}"></span>`;
              })
              .join('');
            const bm = p.isBot ? BOT_PERSONALITY_META[getBotPersonality(p)] : null;
            const isTurn = p.id === currentId;
            return `
            <button type="button" class="dvr-card ${isTurn ? 'is-turn' : ''} ${p.bankrupt ? 'is-bankrupt' : ''}" style="--p-color:${p.color};" data-focus-player="${p.id}" title="${bm ? `${bm.label}: ${bm.trait}` : esc(p.name)}">
              <span class="dvr-portrait">${pxPortrait(p.avatar, 36)}</span>
              <span class="dvr-info">
                <span class="dvr-name-row"><strong>${esc(p.name)}${p.id === myPlayerId ? ' (tú)' : ''}</strong>${isTurn ? '<span class="dvr-turn-badge">Turno</span>' : ''}</span>
                <span class="dvr-stats tabular">$${p.money} · ${pCount} prop.${bm ? ` · ${esc(bm.label)}` : ''}</span>
                <span class="wealth">Patrimonio $${calculateNetWorth(state!, p.id)}</span>
                ${ownedPips ? `<span class="dvr-props" aria-label="Propiedades">${ownedPips}</span>` : ''}
              </span>
            </button>`;
          })
          .join('')}
      </div>
    </aside>

    <div class="desktop-kbd-hints" aria-label="Atajos de teclado">
      <span><kbd>Espacio</kbd> Tirar/Turno</span>
      <span><kbd>C</kbd> Comprar</span>
      <span><kbd>P</kbd> Pasar</span>
      <span><kbd>M</kbd> Audio</span>
      <span><kbd>Esc</kbd> Cerrar</span>
    </div>

    <section class="latest-plays" aria-label="Últimas jugadas">
      <div class="lp-head">
        <strong>Últimas jugadas</strong>
        <span class="lp-count tabular">${state.log.length}</span>
      </div>
      <div class="lp-list">
        ${state.log.length === 0
          ? '<div class="lp-empty">Tira los dados para comenzar la ronda.</div>'
          : state.log.slice(0, 8).map((entry) => {
              const lower = entry.text.toLowerCase();
              const iconName: PixelIconName =
                /tiró|dados|avanzó|sacó/.test(lower) ? 'dice' :
                /pagó|renta|cobró|impuesto|multa|recibió/.test(lower) ? 'coin' :
                /compró|construyó|mejoró|casa|hotel/.test(lower) ? 'star' :
                /ganó|monopolio|victoria|logro/.test(lower) ? 'trophy' :
                'sunflower';
              return `<div class="lp-item"><span class="lp-icon">${pxIcon(iconName, 14)}</span><span class="lp-text">${esc(entry.text)}</span><span class="lp-meta tabular">R${state!.roundNumber}</span></div>`;
            }).join('')}
      </div>
    </section>
    <footer class="hud-dock-wrap">
      <div class="dock-cam-bar" role="toolbar" aria-label="Controles de cámara">
        <button
          type="button"
          class="cam-follow-btn ${isAutoFollowing ? 'is-following' : 'needs-refollow'}"
          id="btn-cam-follow"
          aria-pressed="${isAutoFollowing ? 'true' : 'false'}"
          title="${isAutoFollowing ? 'Siguiendo al personaje activo' : `Reactivar seguimiento a ${esc(activeName)}`}"
        >
          ${pxIcon('camera', 16)}
          <span>${isAutoFollowing ? 'Siguiendo' : 'Seguir'}</span>
        </button>

        <button class="cam-follow-btn" id="trail" aria-pressed="${!!world3d?.onTrail}" title="Vista detrás del personaje">Paseo</button>
        <div class="quick-emote-wrap">
          <button type="button" class="cam-ctrl-btn ${emotePopoverOpen ? 'is-fast-on' : ''}" id="btn-quick-emote" aria-expanded="${emotePopoverOpen}" aria-label="Enviar reacción rápida" title="Reacción rápida">
            <span aria-hidden="true">😄</span>
          </button>
          ${emotePopoverOpen ? `<div class="quick-emote-popover" role="dialog" aria-label="Emotes y mensajes rápidos">
            <div class="qep-head">
              <span>Reacciones</span>
              <button type="button" class="qep-close" id="btn-close-emote" aria-label="Cerrar reacciones">×</button>
            </div>
            <div class="qep-grid" role="group" aria-label="Emotes">
              ${GAME_EMOTES.map((em) => `<button type="button" class="qep-btn" data-hud-emote="${esc(em.emoji)}" aria-label="Enviar ${esc(em.label)}" title="${esc(em.label)}">${esc(em.emoji)}</button>`).join('')}
            </div>
            <div class="qep-phrases" role="group" aria-label="Mensajes rápidos">
              ${QUICK_PHRASES.map((p) => `<button type="button" class="qep-phrase-btn" data-hud-phrase="${esc(p.text)}" aria-label="Enviar mensaje: ${esc(p.text)}"><span aria-hidden="true">${esc(p.emoji)}</span> ${esc(p.text)}</button>`).join('')}
            </div>
          </div>` : ''}
        </div>
      </div>

      <div class="dock-action-slot">
        ${moving ? `<div class="dock-status-pill">${pxIcon('dice', 18)} <span>Avanzando por el tablero...</span></div>` : renderActionDock(state, myPlayerId ?? '', isSpectator)}
      </div>

      <nav class="dock-nav-bar" aria-label="Paneles del pueblo">
        <button type="button" class="dock-nav-btn ${activeModal === 'props' ? 'active' : ''}" id="tab-props">
          ${pxIcon('barn', 20)}
          <span>${state.config.map==='mexico'?'Locales':'Fincas'}${myPlayerId ? ' '+Object.values(state.properties).filter(p=>p.ownerId===myPlayerId).length : ''}</span>
        </button>
        <button type="button" class="dock-nav-btn ${activeModal === 'players' ? 'active' : ''}" id="tab-players">
          ${pxIcon('users', 20)}
          <span>Vecinos</span>
        </button>
        <button type="button" class="dock-nav-btn ${activeModal === 'trade' ? 'active' : ''}" id="tab-trade">
          ${pxIcon('trade', 20)}
          <span>Trueque</span>
        </button>
        <button type="button" class="dock-nav-btn ${activeModal === 'log' ? 'active' : ''}" id="tab-log">
          ${pxIcon('scroll', 20)}
          <span>Diario</span>
        </button>
        <button type="button" class="dock-nav-btn ${activeModal === 'chat' ? 'active' : ''}" id="tab-chat">
          ${pxIcon('chat', 20)}
          <span>Chat</span>
          ${unreadChatCount > 0 ? `<em class="nav-badge tabular">${Math.min(unreadChatCount, 9)}</em>` : ''}
        </button>
      </nav>
    </footer>
    <aside class="cam-corner-rail ${camRailCollapsed ? 'is-collapsed' : ''} ${camRailDimmed ? 'is-dimmed' : ''}" role="toolbar" aria-label="Controles de cámara">
      <button type="button" class="cam-rail-btn cam-rail-toggle" id="btn-cam-collapse" aria-expanded="${!camRailCollapsed}" aria-label="${camRailCollapsed ? 'Mostrar controles de cámara' : 'Ocultar controles de cámara'}" title="${camRailCollapsed ? 'Cámara' : 'Ocultar'}">
        <span aria-hidden="true">${camRailCollapsed ? '⌖' : '⋯'}</span>
      </button>
      <div class="cam-rail-items">
        <button type="button" class="cam-rail-btn ${profile.settings.fastAnimations ? 'is-fast-on' : ''}" id="btn-fast-mode" aria-pressed="${Boolean(profile.settings.fastAnimations)}" aria-label="Animaciones rápidas" title="Rápido ×2">
          <span aria-hidden="true">⚡</span>
        </button>
        <button type="button" class="cam-rail-btn" id="btn-cam-zoom-out" aria-label="Alejar cámara" title="Alejar">
          <span aria-hidden="true">−</span>
        </button>
        <button type="button" class="cam-rail-btn" id="btn-cam-zoom-in" aria-label="Acercar cámara" title="Acercar">
          <span aria-hidden="true">+</span>
        </button>
        <button type="button" class="cam-rail-btn" id="btn-cam-rotate" aria-label="Rotar tablero" title="Rotar 90°">
          <span aria-hidden="true">⟳</span>
        </button>
        <button type="button" class="cam-rail-btn cam-ctrl-reset" id="btn-cam-reset" aria-label="Centrar y ver tablero completo" title="Centrar">
          <span aria-hidden="true">◎</span>
        </button>
      </div>
    </aside>
  `;

  const dockEl = hudLayerEl.querySelector<HTMLElement>('.hud-dock-wrap');
  if (dockEl) {
    const dockH = Math.ceil(dockEl.getBoundingClientRect().height);
    if (dockH > 0) document.documentElement.style.setProperty('--dock-h', `${dockH}px`);
  }

  if (focusId && !activeModal) document.getElementById(focusId)?.focus({preventScroll:true});
  const counter=hudLayerEl.querySelector<HTMLElement>('.hud-money-pill strong');
  if(counter && me && previousBalance && myMoneyFlash && !profile.settings.reducedMotion){
    const before=Number(previousBalance.slice(1)), start=performance.now();
    function count(now:number){
      if(!counter?.isConnected || !me) return;
      const t=Math.min(1,Math.max(0,(now-start)/390));
      counter.textContent='$'+Math.round(me.money+(before-me.money)*(1-t)**3);
      if(t<1) requestAnimationFrame(count);
    }
    requestAnimationFrame(count);
  }
  if (world3d) world3d.paused = !!localCtrl && !moving && (handoff || (!!activeModal && activeModal !== 'tile'));
  localCtrl?.pause(moving || !!activeModal || handoff);
  const hasModal = Boolean(activeModal && !(moving && activeModal === 'card')) || state.phase === 'finished';
  const previousModalFocus = modalLayerEl.contains(document.activeElement) ? document.activeElement?.id : '';
  const wasOpen = modalLayerEl.classList.contains('open');
  if (!wasOpen && (hasModal || handoff)) returnFocus = focusId || '';
  const previousScroll=modalLayerEl.querySelector<HTMLElement>('.modal-body')?.scrollTop ?? 0;
  const previousKey = modalLayerEl.dataset.modalKey ?? '';
  const nextKey = hasModal ? `${activeModal ?? ''}:${inspectedTileId ?? ''}` : '';
  const previousSheetScroll = modalLayerEl.querySelector<HTMLElement>('.mp-groups-scroll')?.scrollTop ?? 0;
  const expanded=Array.from(modalLayerEl.querySelectorAll('details[open]'), item=>item.getAttribute('data-owner'));
  modalLayerEl.classList.toggle('open', hasModal);
  // Keep an unfinished negotiation intact across chat, presence and HUD updates.
  const draft = modalLayerEl.querySelector<HTMLFormElement>('#trade-form');
  const draftValues = draft && Array.from(draft.querySelectorAll('input'), el =>
    ({ id: el.id, name: el.name, value: el.value, checked: el.checked }));
  modalLayerEl.innerHTML = hasModal ? renderModalHtml() : '';
  const form = modalLayerEl.querySelector<HTMLFormElement>('#trade-form');
  if (draft && form && draftValues && draft.dataset.counter === form.dataset.counter &&
      draft.querySelector('select')?.value === form.querySelector('select')?.value &&
      draft.dataset.partner === form.dataset.partner) {
    for (const input of form.querySelectorAll('input')) {
      const old = draftValues.find(x => input.id ? x.id === input.id : x.name === input.name && x.value === input.value);
      if (!old) continue;
      if (input.type === 'checkbox') input.checked = old.checked;
      else input.value = old.value;
    }
    modalLayerEl.querySelector('.modal-body')?.scrollTo(0, previousScroll);
  }
  if(activeModal==='players' && expanded.length){
    modalLayerEl.querySelectorAll<HTMLDetailsElement>('details[data-owner]').forEach(item=>{
      item.open=expanded.includes(item.dataset.owner ?? '');
    });
    modalLayerEl.querySelector('.modal-body')?.scrollTo(0,previousScroll);
  }
  modalLayerEl.dataset.modalKey = nextKey;
  if (hasModal && previousKey === nextKey && ['props', 'tile'].includes(activeModal ?? '')) {
    const restore = () => {
      const body = modalLayerEl?.querySelector<HTMLElement>('.modal-body');
      if (body) body.scrollTop = previousScroll;
      const groups = modalLayerEl?.querySelector<HTMLElement>('.mp-groups-scroll');
      if (groups) groups.scrollTop = previousSheetScroll;
    };
    restore();
    requestAnimationFrame(restore);
  }
  const receiptHost = hasModal
    ? (['tile','card','props'].includes(activeModal ?? '') || state.phase==='finished'
      ? modalLayerEl.querySelector<HTMLElement>('.modal-body') : null)
    : hudLayerEl.querySelector<HTMLElement>('.payment-slot');
  payments.attach(!moving && !handoff && receiptHost ? receiptHost : undefined);

  if (coachLayerEl) {
    if (coachActive && state && state.phase !== 'finished' && !hasModal) {
      const stepIdx = Math.max(0, Math.min(COACH_STEPS.length - 1, profile.coachStep ?? 0));
      const step = COACH_STEPS[stepIdx];
      let targetRect: DOMRect | null = null;
      for (const sel of step.targetSelector.split(',').map((s) => s.trim())) {
        const el = document.querySelector<HTMLElement>(sel);
        if (el) {
          const r = el.getBoundingClientRect();
          if (r.width > 8 && r.height > 8) {
            targetRect = r;
            break;
          }
        }
      }
      coachLayerEl.innerHTML = renderCoachOverlayHtml(stepIdx, targetRect, window.innerWidth, window.innerHeight);
      coachLayerEl.classList.add('is-active');
      coachLayerEl.querySelector('#btn-coach-prev')?.addEventListener('click', () => {
        audio.playClick();
        profile.coachStep = Math.max(0, stepIdx - 1);
        saveProfile(profile);
        renderHudAndModal();
      });
      coachLayerEl.querySelector('#btn-coach-skip')?.addEventListener('click', () => {
        audio.playClick();
        coachActive = false;
        profile.coachDone = true;
        saveProfile(profile);
        renderHudAndModal();
      });
      coachLayerEl.querySelector('#btn-coach-next')?.addEventListener('click', () => {
        audio.playClick();
        const res = advanceCoachStep(stepIdx);
        profile.coachStep = res.next;
        if (res.done) {
          coachActive = false;
          profile.coachDone = true;
          showToast('¡Tutorial completado! Puedes repetirlo en Ajustes.', 'good', 'trophy');
        }
        saveProfile(profile);
        renderHudAndModal();
      });
    } else {
      coachLayerEl.innerHTML = '';
      coachLayerEl.classList.remove('is-active');
    }
  }

  // Top HUD actions
  hudLayerEl.querySelector('#btn-hud-players')?.addEventListener('click', () => {
    audio.playClick();
    activeModal = 'players';
    renderHudAndModal();
  });
  hudLayerEl.querySelector('#btn-hud-bank')?.addEventListener('click', () => {
    audio.playClick();
    activeModal = 'bank';
    renderHudAndModal();
  });
  hudLayerEl.querySelector('#btn-fast-mode')?.addEventListener('click', () => {
    audio.playClick();
    const fast = !profile.settings.fastAnimations;
    profile.settings.fastAnimations = fast;
    saveProfile(profile);
    world3d?.setFastAnimations(fast);
    localCtrl?.setFastMode(fast);
    showToast(fast ? 'Animaciones rápidas ×2 activadas' : 'Velocidad normal', 'info', 'clock');
    renderHudAndModal();
  });
  hudLayerEl.querySelector('#btn-hud-share')?.addEventListener('click', () => {
    if(localCtrl){activeModal='rules';renderHudAndModal();return;}
    audio.playClick();
    copyOrShareInvite();
  });
  hudLayerEl.querySelector('#btn-hud-mute')?.addEventListener('click', () => {
    audio.unlock();
    audio.toggleMute();
    profile.settings.muted = audio.getSettings().muted;
    saveProfile(profile);
    renderHudAndModal();
  });
  hudLayerEl.querySelector('#btn-hud-settings')?.addEventListener('click', () => {
    audio.playClick();
    activeModal = 'settings';
    renderHudAndModal();
  });

  hudLayerEl.querySelector('#trail')?.addEventListener('click',()=>{
    profile.settings.cameraMode = world3d?.onTrail ? 'follow' : 'trail';
    saveProfile(profile);
    world3d?.setCameraMode(profile.settings.cameraMode);
    renderHudAndModal();
  });
  hudLayerEl.querySelector('#btn-quick-emote')?.addEventListener('click', () => {
    audio.playClick();
    emotePopoverOpen = !emotePopoverOpen;
    renderHudAndModal();
  });
  hudLayerEl.querySelector('#btn-close-emote')?.addEventListener('click', () => {
    audio.playClick();
    emotePopoverOpen = false;
    renderHudAndModal();
  });
  hudLayerEl.querySelectorAll<HTMLButtonElement>('[data-hud-emote]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const now = Date.now();
      if (!canSendEmote(lastEmoteSentAt, now)) {
        showToast('Espera un momento antes de enviar otro emote.', 'info', 'clock');
        return;
      }
      const em = btn.dataset.hudEmote ?? '';
      emotePopoverOpen = false;
      if (em) {
        lastEmoteSentAt = now;
        sendAction({ type: 'REACTION', emoji: em });
      }
      renderHudAndModal();
    });
  });
  hudLayerEl.querySelectorAll<HTMLButtonElement>('[data-hud-phrase]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const now = Date.now();
      if (!canSendEmote(lastEmoteSentAt, now)) {
        showToast('Espera un momento antes de enviar otra frase.', 'info', 'clock');
        return;
      }
      const text = btn.dataset.hudPhrase ?? '';
      emotePopoverOpen = false;
      if (text) {
        lastEmoteSentAt = now;
        sendAction({ type: 'CHAT', text });
      }
      renderHudAndModal();
    });
  });
  // Accessible camera toolbar actions
  const camRailEl = hudLayerEl.querySelector<HTMLElement>('.cam-corner-rail');
  if (camRailEl) {
    camRailEl.addEventListener('pointerdown', wakeCamRail, { passive: true });
    camRailEl.addEventListener('mouseenter', wakeCamRail, { passive: true });
    camRailEl.addEventListener('focusin', wakeCamRail, { passive: true });
    if (!camRailIdleTimer) wakeCamRail();
  }
  hudLayerEl.querySelector('#btn-cam-collapse')?.addEventListener('click', () => {
    audio.playClick();
    camRailCollapsed = !camRailCollapsed;
    wakeCamRail();
    renderHudAndModal();
  });
  hudLayerEl.querySelector('#btn-cam-follow')?.addEventListener('click', () => {
    audio.playClick();
    profile.settings.cameraMode = 'follow';
    saveProfile(profile);
    world3d?.enableAutoFollow();
    isAutoFollowing = true;
    syncFollowButtonInPlace();
  });
  hudLayerEl.querySelector('#btn-cam-zoom-in')?.addEventListener('click', () => {
    audio.playClick();
    wakeCamRail();
    world3d?.zoomIn();
  });
  hudLayerEl.querySelector('#btn-cam-zoom-out')?.addEventListener('click', () => {
    audio.playClick();
    wakeCamRail();
    world3d?.zoomOut();
  });
  hudLayerEl.querySelector('#btn-cam-rotate')?.addEventListener('click', () => {
    audio.playClick();
    wakeCamRail();
    world3d?.rotateCamera();
  });
  hudLayerEl.querySelector('#btn-cam-reset')?.addEventListener('click', () => {
    audio.playClick();
    wakeCamRail();
    profile.settings.cameraMode = 'overview';
    saveProfile(profile);
    world3d?.resetCamera();
  });

  // Desktop rail focus
  hudLayerEl.querySelectorAll<HTMLElement>('[data-focus-player]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pid = btn.dataset.focusPlayer;
      const pl = state?.players.find((x) => x.id === pid);
      if (pl) world3d?.focusTile(pl.position);
    });
  });

  // Dock actions
  hudLayerEl.querySelector('#btn-roll')?.addEventListener('click', () => {
    if(profile.settings.vibrate) navigator.vibrate?.(30);
    if (coachActive && (profile.coachStep ?? 0) === 0) {
      profile.coachStep = 1;
      saveProfile(profile);
    }
    sendAction({ type: 'ROLL_DICE' });
  });
  hudLayerEl.querySelector('#btn-buy')?.addEventListener('click', () => sendAction({ type: 'BUY_PROPERTY' }));
  hudLayerEl.querySelectorAll<HTMLElement>('[data-inspect]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tid = Number(btn.dataset.inspect);
      if (Number.isFinite(tid)) {
        audio.playClick();
        inspectedTileId = tid;
        activeModal = 'tile';
        world3d?.setSelectedTile(tid);
        renderHudAndModal();
      }
    });
  });
  hudLayerEl.querySelector('#btn-decline')?.addEventListener('click', () => sendAction({ type: 'DECLINE_PROPERTY' }));
  hudLayerEl.querySelector('#btn-end-turn')?.addEventListener('click', () => sendAction({ type: 'END_TURN' }));
  hudLayerEl.querySelector('#btn-pay-jail')?.addEventListener('click', () => sendAction({ type: 'PAY_JAIL_FINE' }));
  hudLayerEl.querySelector('#btn-use-jail-card')?.addEventListener('click', () => sendAction({ type: 'USE_JAIL_CARD' }));
  hudLayerEl.querySelector('#btn-pass-auction')?.addEventListener('click', () => sendAction({ type: 'PASS_AUCTION' }));
  hudLayerEl.querySelector('#btn-resolve-debt')?.addEventListener('click', () => sendAction({ type: 'RESOLVE_DEBT' }));
  hudLayerEl.querySelector('#btn-rescue-loan')?.addEventListener('click', () => sendAction({ type: 'TAKE_LOAN' }));
  hudLayerEl.querySelectorAll<HTMLButtonElement>('[data-rescue-sell]').forEach((btn) => {
    btn.addEventListener('click', () => sendAction({ type: 'SELL_IMPROVEMENT', tileId: Number(btn.dataset.rescueSell) }));
  });
  hudLayerEl.querySelectorAll<HTMLButtonElement>('[data-rescue-mortgage]').forEach((btn) => {
    btn.addEventListener('click', () => sendAction({ type: 'MORTGAGE', tileId: Number(btn.dataset.rescueMortgage) }));
  });
  hudLayerEl.querySelectorAll<HTMLButtonElement>('[data-play-deal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cardId = btn.dataset.playDeal as DealCardId;
      if (cardId) sendAction({ type: 'PLAY_DEAL_CARD', cardId });
    });
  });
  hudLayerEl.querySelector('#btn-hud-mission')?.addEventListener('click', () => {
    activeModal = 'bank';
    renderHudAndModal();
  });
  hudLayerEl.querySelector('#btn-bankrupt')?.addEventListener('click', () => { if(confirm('¿Declararte en quiebra y dejar la partida?')) sendAction({ type: 'DECLARE_BANKRUPTCY' }); });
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

  // Bottom nav tabs
  hudLayerEl.querySelector('#tab-props')?.addEventListener('click', () => {
    if (isSpectator) { showToast('Modo espectador: sin propiedades.', 'info', 'eye'); return; }
    audio.playClick();
    activeModal = 'props';
    renderHudAndModal();
  });
  hudLayerEl.querySelector('#tab-players')?.addEventListener('click', () => {
    audio.playClick();
    activeModal = 'players';
    renderHudAndModal();
  });
  hudLayerEl.querySelector('#tab-trade')?.addEventListener('click', () => {
    if (isSpectator) { showToast('Modo espectador: sin trueques.', 'info', 'eye'); return; }
    audio.playClick();
    activeModal = 'trade';
    renderHudAndModal();
  });
  hudLayerEl.querySelector('#tab-log')?.addEventListener('click', () => {
    audio.playClick();
    activeModal = 'log';
    renderHudAndModal();
  });
  hudLayerEl.querySelector('#tab-chat')?.addEventListener('click', () => {
    audio.playClick();
    lastSeenChatCount = state?.chat.length ?? 0;
    unreadChatCount = 0;
    activeModal = 'chat';
    renderHudAndModal();
  });

  if (handoff && state.phase !== 'finished') {
    const pColor = me?.color ?? '#d97706';
    modalLayerEl.classList.add('open');
    modalLayerEl.innerHTML = `<div class="modal-backdrop handoff-backdrop"><div class="modal-sheet handoff-sheet" style="--p-color:${pColor}"><div class="modal-body handoff-card"><span class="handoff-badge">Siguiente turno</span><div class="handoff-portrait">${me ? pxPortrait(me.avatar, 76) : ''}</div><h2 class="handoff-title">Pasa el cel a <strong>${esc(me?.name ?? '')}</strong></h2><p class="handoff-sub tabular">Tienes <strong>$${me?.money ?? 0}</strong> · Toca cuando ya lo tengas en la mano</p><button id="ready" class="btn btn-primary btn-hero handoff-btn">¡Listo, es mi turno!</button></div></div></div>`;
    modalLayerEl.querySelector('#ready')?.addEventListener('click', () => {
      handoff = false;
      renderHudAndModal();
    });
  } else if (hasModal) {
    bindModalEvents(modalLayerEl);
  }

  const open = modalLayerEl.classList.contains('open');
  hudLayerEl.inert = open;
  if (open) {
    const previous = previousModalFocus && document.getElementById(previousModalFocus);
    const target = previous || modalLayerEl.querySelector<HTMLElement>('#ready, #btn-close-modal, button');
    target?.focus({preventScroll:true});
  } else if (wasOpen) {
    const target = document.getElementById(returnFocus) ?? document.getElementById('btn-roll') ?? document.getElementById('btn-hud-players');
    target?.focus({preventScroll:true});
  }
}

// Hide boot loader smoothly
window.setTimeout(() => {
  document.getElementById('boot-loader')?.classList.add('hidden');
}, 260);

// Auto-unlock audio politely on first user interaction (never aggressive autoplay)
const unlockOnce = () => audio.unlock();
window.addEventListener('pointerdown', unlockOnce, { once: true });
window.addEventListener('keydown', unlockOnce, { once: true });
window.addEventListener('pointerup', unlockOnce, { once: true });
window.addEventListener('keydown', e => {
  if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.target instanceof HTMLElement && (e.target.isContentEditable || e.target.closest('input,textarea,select'))) return;
  const key = e.key.toLowerCase();
  if (key === 'm') {
    const button = document.querySelector<HTMLButtonElement>('#btn-set-mute') ??
      document.querySelector<HTMLButtonElement>('#btn-hud-mute, #btn-toggle-mute');
    button?.click();
    return;
  }
  if (e.key === 'Escape' && activeModal) {
    e.preventDefault();
    closeModal();
    return;
  }
  if (activeModal) return;
  const clickEnabled = (selector: string): boolean => {
    const btn = document.querySelector<HTMLButtonElement>(selector);
    if (!btn || btn.disabled || btn.offsetParent === null) return false;
    btn.click();
    return true;
  };
  if (e.code === 'Space' || e.key === ' ') {
    if (clickEnabled('#btn-roll') || clickEnabled('#btn-end-turn')) {
      e.preventDefault();
    }
    return;
  }
  if (key === 'c' || key === 'b') {
    clickEnabled('#btn-buy');
    return;
  }
  if (key === 'p') {
    clickEnabled('#btn-decline') || clickEnabled('#btn-auction-pass') || clickEnabled('#btn-end-turn');
  }
});

// Auto-reconnect on page reload if we have a saved session matching URL code (or no URL code)
if (saved && saved.roomCode && (!urlCode || urlCode === saved.roomCode)) {
  connectToRoom(saved.roomCode, 'reconnect');
}

renderLobbyView();
if (currentAccount) {
  void fetchCurrentAccount().then((res) => {
    if (!res) {
      currentAccount = null;
      return;
    }
    currentAccount = res.account;
    profile = mergeCloudProfiles(profile, res.profile);
    saveProfile(profile);
    if (!gameShellMounted) renderLobbyView();
  });
}
if (streakRes.rewarded) {
  window.setTimeout(() => {
    showToast(`+${streakRes.bonusSeeds} semillas por racha diaria (día ${profile.dailyPlayStreak?.count ?? 1})`, 'good', 'gift');
  }, 600);
}
