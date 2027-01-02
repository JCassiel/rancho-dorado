import { getLevelFromXp } from '../../shared/achievements';
import { AVATARS, MAP_CATALOG, MAX_PLAYER_NAME_LENGTH, MAX_PLAYERS, getAvatarGender, roster } from '../../shared/board';
import { MODE_DESCRIPTIONS, PRO_FEATURE_TOGGLES } from '../../shared/content';
import type { AvatarId, BotDifficulty, GameMode, HouseRules, MapId } from '../../shared/types';
import { isAvatarUnlocked, type PlayerProfile } from '../progression';
import { getModeIconName, pxIcon, pxPortrait } from './pixelArt';
import type { AvatarGenderFilter } from './lobby';

export type MenuStep = 'title' | 'mode' | 'character' | 'map' | 'rules' | 'summary';
export type PlayBranch = 'solo' | 'local' | 'online';
export type OnlineIntent = 'create' | 'join';
export type MenuTransitionDir = 'forward' | 'back' | 'jump' | 'none';

export interface MenuFlowState {
  step: MenuStep;
  prevStep: MenuStep | null;
  dir: MenuTransitionDir;
  playBranch: PlayBranch;
  onlineIntent: OnlineIntent;
  localSubstep: 'count' | 'pick';
  localPickerIndex: number;
  genderFilter: AvatarGenderFilter;
  compareIds: AvatarId[];
  compareOpen: boolean;
  focusedMap: MapId;
  customRounds: number | null | 'auto';
  rulesDrawerOpen: boolean;
  confirmStampText: string | null;
}

export function createInitialMenuFlow(map: MapId = 'valle'): MenuFlowState {
  return {
    step: 'title',
    prevStep: null,
    dir: 'none',
    playBranch: 'solo',
    onlineIntent: 'create',
    localSubstep: 'count',
    localPickerIndex: 0,
    genderFilter: 'all',
    compareIds: [],
    compareOpen: false,
    focusedMap: map,
    customRounds: 'auto',
    rulesDrawerOpen: false,
    confirmStampText: null,
  };
}

export interface MenuFlowOptions {
  map: MapId;
  name: string;
  avatar: AvatarId;
  selectedMode: GameMode;
  sharedHumanCount: number;
  sharedBotCount: number;
  sharedPlayers: Array<{ name: string; avatar: AvatarId }>;
  savedRound?: number;
  botCount: number;
  botDifficulty: BotDifficulty;
  houseRules?: HouseRules;
  turnTimerSec?: number | null;
  joinCode: string;
  onlineRoomIsPublic: boolean;
  onlineMaxPlayers: number;
  onlineInitialBots: number;
  busy: boolean;
  profile: PlayerProfile;
  muted: boolean;
  claimableCount: number;
  passClaimableCount: number;
  flow: MenuFlowState;
}

function esc(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const STEP_ORDER: Array<{ id: MenuStep; label: string }> = [
  { id: 'mode', label: 'Modo' },
  { id: 'character', label: 'Personaje' },
  { id: 'map', label: 'Mapa' },
  { id: 'rules', label: 'Reglas' },
  { id: 'summary', label: '¡A jugar!' },
];

const PARADE_IDS: AvatarId[] = ['fox', 'cow', 'chick', 'bunny', 'pig', 'sheep', 'frog', 'bee'];

function mapDisplayName(map: MapId): string {
  return MAP_CATALOG.find((m) => m.id === map)?.name ?? 'Valle del Agave';
}

function renderValleScenicSvg(): string {
  return `
    <svg class="mf-scenic-svg" viewBox="0 0 800 450" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="mf-valle-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f5c68f"/>
          <stop offset="52%" stop-color="#fbe4b8"/>
          <stop offset="100%" stop-color="#b8d9a3"/>
        </linearGradient>
      </defs>
      <rect width="800" height="450" fill="url(#mf-valle-sky)"/>
      <circle cx="620" cy="112" r="56" fill="#ffe99f" opacity="0.5"/>
      <circle cx="620" cy="112" r="34" fill="#ffd15c"/>
      <g class="mf-clouds-slow" fill="#fff8e8" opacity="0.8">
        <rect x="80" y="64" width="90" height="16" rx="8"/>
        <rect x="104" y="50" width="44" height="16" rx="8"/>
        <rect x="340" y="42" width="110" height="18" rx="9"/>
        <rect x="370" y="28" width="52" height="18" rx="9"/>
        <rect x="640" y="76" width="84" height="15" rx="7"/>
      </g>
      <path d="M0 280 Q120 215 260 265 T520 245 T800 265 L800 450 L0 450 Z" fill="#8bb07c"/>
      <path d="M0 320 Q180 268 380 308 T800 296 L800 450 L0 450 Z" fill="#5e9453"/>
      <path d="M0 365 Q240 330 480 360 T800 348 L800 450 L0 450 Z" fill="#3e7840"/>
      <!-- Agave silhouettes -->
      <g fill="#2e6b4f">
        <path d="M120 356 L108 326 L120 342 L120 318 L126 342 L138 324 L126 356 Z"/>
        <path d="M180 366 L168 338 L180 352 L182 330 L188 352 L200 336 L186 366 Z"/>
        <path d="M560 354 L548 324 L560 340 L562 316 L568 340 L580 322 L566 354 Z"/>
        <path d="M625 362 L614 336 L625 348 L628 328 L633 348 L644 334 L632 362 Z"/>
      </g>
      <!-- Windmill -->
      <g transform="translate(658, 210)">
        <polygon points="18,90 28,22 44,22 54,90" fill="#e6d2b0" stroke="#6b3e22" stroke-width="2"/>
        <polygon points="24,24 36,6 48,24" fill="#b8442c"/>
        <g class="mf-windmill-spin" transform="translate(36, 26)">
          <rect x="-3" y="-34" width="6" height="68" fill="#6b3e22"/>
          <rect x="-34" y="-3" width="68" height="6" fill="#6b3e22"/>
          <rect x="3" y="-30" width="10" height="22" fill="#faf0d7"/>
          <rect x="-13" y="8" width="10" height="22" fill="#faf0d7"/>
          <rect x="8" y="3" width="22" height="10" fill="#faf0d7"/>
          <rect x="-30" y="-13" width="22" height="10" fill="#faf0d7"/>
          <circle r="5" fill="#e8a328"/>
        </g>
      </g>
      <!-- Barn -->
      <g transform="translate(92, 268)">
        <polygon points="0,28 38,0 76,28" fill="#a83824" stroke="#5c2116" stroke-width="2"/>
        <rect x="8" y="28" width="60" height="44" fill="#c94b32" stroke="#5c2116" stroke-width="2"/>
        <rect x="26" y="44" width="24" height="28" fill="#5c351b"/>
        <path d="M26 44 L50 72 M50 44 L26 72" stroke="#e6d2b0" stroke-width="2"/>
      </g>
      <!-- Golden wheat tufts -->
      <g fill="#f0ba43">
        <rect x="260" y="390" width="12" height="26" rx="4"/>
        <rect x="282" y="396" width="12" height="22" rx="4"/>
        <rect x="304" y="388" width="12" height="28" rx="4"/>
        <rect x="440" y="392" width="12" height="24" rx="4"/>
        <rect x="462" y="386" width="12" height="30" rx="4"/>
      </g>
    </svg>
  `;
}

function renderMexicoScenicSvg(): string {
  return `
    <svg class="mf-scenic-svg" viewBox="0 0 800 450" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="mf-mex-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f28c64"/>
          <stop offset="52%" stop-color="#f9c88a"/>
          <stop offset="100%" stop-color="#f7e3c4"/>
        </linearGradient>
      </defs>
      <rect width="800" height="450" fill="url(#mf-mex-sky)"/>
      <circle cx="400" cy="150" r="68" fill="#ffe194" opacity="0.48"/>
      <circle cx="400" cy="150" r="40" fill="#ffd15c"/>
      <!-- Papel picado banner -->
      <g class="mf-bunting-sway">
        <path d="M0 78 Q200 112 400 84 T800 92" fill="none" stroke="#6b3e22" stroke-width="2.5"/>
        <polygon points="48,86 78,90 63,116" fill="#e63946"/>
        <polygon points="108,94 138,97 123,122" fill="#f4b942"/>
        <polygon points="168,99 198,100 183,126" fill="#2a9d8f"/>
        <polygon points="228,99 258,97 243,123" fill="#e76f51"/>
        <polygon points="288,95 318,92 303,118" fill="#9b5de5"/>
        <polygon points="482,88 512,92 497,118" fill="#e63946"/>
        <polygon points="542,95 572,97 557,123" fill="#2a9d8f"/>
        <polygon points="602,98 632,99 617,124" fill="#f4b942"/>
        <polygon points="662,98 692,96 677,122" fill="#9b5de5"/>
        <polygon points="722,95 752,92 737,118" fill="#e76f51"/>
      </g>
      <!-- Terracotta rooftops -->
      <rect x="0" y="290" width="140" height="160" fill="#e89a6a"/>
      <rect x="0" y="280" width="148" height="16" fill="#b8442c"/>
      <rect x="130" y="256" width="130" height="194" fill="#f4c16f"/>
      <rect x="122" y="246" width="146" height="16" fill="#a83b24"/>
      <rect x="540" y="262" width="132" height="188" fill="#e87a8c"/>
      <rect x="532" y="252" width="148" height="16" fill="#9e3346"/>
      <rect x="664" y="292" width="136" height="158" fill="#7fc8b6"/>
      <rect x="656" y="282" width="144" height="16" fill="#2c7a6e"/>
      <!-- Plaza ground -->
      <rect x="0" y="348" width="800" height="102" fill="#d95d39"/>
      <rect x="0" y="356" width="800" height="94" fill="#c94f2e" opacity="0.5"/>
      <!-- Central Kiosk -->
      <g transform="translate(328, 224)">
        <ellipse cx="72" cy="136" rx="84" ry="14" fill="#a63c22" opacity="0.45"/>
        <polygon points="8,54 72,8 136,54" fill="#2a9d8f" stroke="#1d5b54" stroke-width="2"/>
        <circle cx="72" cy="6" r="7" fill="#f4b942"/>
        <rect x="20" y="54" width="10" height="72" fill="#f6e7c6"/>
        <rect x="67" y="54" width="10" height="72" fill="#f6e7c6"/>
        <rect x="114" y="54" width="10" height="72" fill="#f6e7c6"/>
        <rect x="10" y="118" width="124" height="22" rx="4" fill="#b8442c"/>
      </g>
      <!-- Warm glowing windows -->
      <g fill="#ffe48f">
        <rect x="34" y="312" width="24" height="32" rx="12"/>
        <rect x="166" y="282" width="24" height="32" rx="12"/>
        <rect x="210" y="282" width="24" height="32" rx="12"/>
        <rect x="572" y="288" width="24" height="32" rx="12"/>
        <rect x="616" y="288" width="24" height="32" rx="12"/>
        <rect x="712" y="314" width="24" height="32" rx="12"/>
      </g>
    </svg>
  `;
}

function renderCostaScenicSvg(): string {
  return `
    <svg class="mf-scenic-svg" viewBox="0 0 800 450" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="mf-costa-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#5ec4e8"/>
          <stop offset="56%" stop-color="#bceefa"/>
          <stop offset="100%" stop-color="#fff4d6"/>
        </linearGradient>
      </defs>
      <rect width="800" height="450" fill="url(#mf-costa-sky)"/>
      <circle cx="640" cy="96" r="56" fill="#fff0a6" opacity="0.52"/>
      <circle cx="640" cy="96" r="34" fill="#ffbe0b"/>
      <g class="mf-clouds-slow" fill="#ffffff" opacity="0.86">
        <rect x="90" y="58" width="96" height="16" rx="8"/>
        <rect x="116" y="42" width="44" height="18" rx="9"/>
        <rect x="380" y="48" width="108" height="16" rx="8"/>
        <rect x="410" y="34" width="48" height="16" rx="8"/>
      </g>
      <!-- Ocean horizon layers -->
      <rect x="0" y="264" width="800" height="186" fill="#0e8aa3"/>
      <path class="mf-wave-shift" d="M0 292 Q100 272 200 292 T400 292 T600 292 T800 292 L800 450 L0 450 Z" fill="#1fa7b8"/>
      <path class="mf-wave-shift-fast" d="M0 338 Q100 318 200 338 T400 338 T600 338 T800 338 L800 450 L0 450 Z" fill="#4ec5c1"/>
      <path d="M0 388 Q160 364 360 392 T800 382 L800 450 L0 450 Z" fill="#f3d59c"/>
      <!-- Sailboats -->
      <g class="mf-boat-bob" transform="translate(215, 240)">
        <polygon points="0,36 68,36 56,52 12,52" fill="#fffdf7" stroke="#5c351b" stroke-width="2"/>
        <line x1="34" y1="36" x2="34" y2="2" stroke="#5c351b" stroke-width="3"/>
        <polygon points="36,4 62,30 36,30" fill="#ff6b6b"/>
        <polygon points="32,12 12,30 32,30" fill="#ffe66d"/>
      </g>
      <g class="mf-boat-bob" style="animation-delay: -1.4s" transform="translate(505, 256) scale(0.76)">
        <polygon points="0,36 68,36 56,52 12,52" fill="#fffdf7" stroke="#5c351b" stroke-width="2"/>
        <line x1="34" y1="36" x2="34" y2="2" stroke="#5c351b" stroke-width="3"/>
        <polygon points="36,4 60,30 36,30" fill="#ff9f1c"/>
      </g>
      <!-- Lighthouse -->
      <g transform="translate(650, 178)">
        <polygon points="10,126 24,22 46,22 60,126" fill="#fffdf7" stroke="#3c4c57" stroke-width="2"/>
        <rect x="20" y="42" width="30" height="18" fill="#e63946"/>
        <rect x="16" y="80" width="38" height="18" fill="#e63946"/>
        <rect x="24" y="10" width="22" height="12" fill="#ffe66d"/>
        <polygon points="20,10 35,-6 50,10" fill="#e63946"/>
      </g>
      <!-- Palm tree -->
      <g transform="translate(92, 232)">
        <path d="M24 166 Q18 96 42 28" fill="none" stroke="#8a5a32" stroke-width="12" stroke-linecap="round"/>
        <g class="mf-palm-sway" transform="translate(42, 28)">
          <path d="M0 0 Q-34 -18 -58 6" fill="none" stroke="#2d8a4e" stroke-width="10" stroke-linecap="round"/>
          <path d="M0 0 Q-16 -34 -42 -26" fill="none" stroke="#3fa35f" stroke-width="9" stroke-linecap="round"/>
          <path d="M0 0 Q30 -26 60 -6" fill="none" stroke="#2d8a4e" stroke-width="10" stroke-linecap="round"/>
          <path d="M0 0 Q28 -6 48 22" fill="none" stroke="#3fa35f" stroke-width="9" stroke-linecap="round"/>
        </g>
      </g>
    </svg>
  `;
}


function renderSierraScenicSvg(): string {
  return `<svg viewBox="0 0 800 450" preserveAspectRatio="xMidYMid slice" class="mf-scene-svg">
    <defs><linearGradient id="mf-sierra-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#3b6e99"/><stop offset="60%" stop-color="#9cc6d8"/><stop offset="100%" stop-color="#eaf4f7"/></linearGradient></defs>
    <rect width="800" height="450" fill="url(#mf-sierra-sky)"/>
    <polygon points="0,310 150,150 320,310" fill="#5b7d85"/>
    <polygon points="220,320 420,120 630,320" fill="#466973"/>
    <polygon points="480,320 680,165 860,320" fill="#5c827b"/>
    <polygon points="384,156 420,120 456,156 436,162 420,150 404,162" fill="#f5fafc"/>
    <path d="M0 310 Q200 285 400 312 T800 300 L800 450 L0 450 Z" fill="#4f7c5e"/>
    <path d="M0 355 Q240 335 480 360 T800 350 L800 450 L0 450 Z" fill="#3a6149"/>
    <g fill="#234733">
      <polygon points="85,345 105,275 125,345"/><polygon points="120,355 144,265 168,355"/>
      <polygon points="620,348 644,268 668,348"/><polygon points="670,358 696,260 722,358"/>
    </g>
    <rect x="355" y="298" width="90" height="48" rx="6" fill="#9c6239"/>
    <polygon points="342,300 400,262 458,300" fill="#5c351e"/>
    <rect x="386" y="316" width="28" height="30" rx="4" fill="#ffe194"/>
  </svg>`;
}

function renderDesiertoScenicSvg(): string {
  return `<svg viewBox="0 0 800 450" preserveAspectRatio="xMidYMid slice" class="mf-scene-svg">
    <defs><linearGradient id="mf-desierto-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#c97132"/><stop offset="55%" stop-color="#f2ba74"/><stop offset="100%" stop-color="#fdebc4"/></linearGradient></defs>
    <rect width="800" height="450" fill="url(#mf-desierto-sky)"/>
    <circle cx="620" cy="128" r="46" fill="#fff0ba" opacity="0.92"/>
    <path d="M0 285 Q180 230 390 278 T800 265 L800 450 L0 450 Z" fill="#dfa156"/>
    <path d="M0 335 Q260 285 520 335 T800 315 L800 450 L0 450 Z" fill="#c7833d"/>
    <ellipse cx="405" cy="368" rx="140" ry="26" fill="#2ea8b8"/>
    <ellipse cx="405" cy="368" rx="108" ry="15" fill="#7be0eb" opacity="0.55"/>
    <rect x="190" y="268" width="66" height="48" rx="6" fill="#e8c393"/>
    <rect x="208" y="286" width="20" height="30" rx="8" fill="#6b3d20"/>
    <rect x="530" y="274" width="58" height="42" rx="6" fill="#e5b882"/>
  </svg>`;
}

export function renderMapVistaSvg(map: MapId): string {
  if (map === 'mexico') return renderMexicoScenicSvg();
  if (map === 'costa') return renderCostaScenicSvg();
  if (map === 'sierra') return renderSierraScenicSvg();
  if (map === 'desierto') return renderDesiertoScenicSvg();
  return renderValleScenicSvg();
}

export function renderMenuStageBackdropHtml(map: MapId, step: MenuStep): string {
  const paradeHtml = step === 'title' ? `
    <div class="mf-parade-layer" aria-hidden="true">
      <div class="mf-board-ring"></div>
      <div class="mf-parade-orbit">
        ${PARADE_IDS.map((id, i) => `
          <span class="mf-parade-token" style="--pi:${i}; --ptotal:${PARADE_IDS.length};">
            ${pxPortrait(id, 42)}
          </span>
        `).join('')}
      </div>
      <span class="mf-float-die mf-die-1">⚄</span>
      <span class="mf-float-die mf-die-2">⚂</span>
      <div class="mf-confetti">
        ${Array.from({ length: 12 }, (_, i) => `<i style="--ci:${i};"></i>`).join('')}
      </div>
    </div>
  ` : '';

  return `
    <div class="mf-stage-bg" data-focus-map="${map}" data-step="${step}" aria-hidden="true">
      <div class="mf-stage-layer mf-layer-valle ${map === 'valle' ? 'is-active' : ''}">${renderValleScenicSvg()}</div>
      <div class="mf-stage-layer mf-layer-mexico ${map === 'mexico' ? 'is-active' : ''}">${renderMexicoScenicSvg()}</div>
      <div class="mf-stage-layer mf-layer-costa ${map === 'costa' ? 'is-active' : ''}">${renderCostaScenicSvg()}</div>
      <div class="mf-stage-layer mf-layer-sierra ${map === 'sierra' ? 'is-active' : ''}">${renderSierraScenicSvg()}</div>
      <div class="mf-stage-layer mf-layer-desierto ${map === 'desierto' ? 'is-active' : ''}">${renderDesiertoScenicSvg()}</div>
      <div class="mf-stage-vignette"></div>
      ${paradeHtml}
    </div>
  `;
}

function renderTopBar(opts: MenuFlowOptions): string {
  const { flow } = opts;
  const isTitle = flow.step === 'title';
  const currentIdx = STEP_ORDER.findIndex((s) => s.id === flow.step);

  const stepperHtml = !isTitle ? `
    <nav class="mf-stepper" aria-label="Progreso de configuración">
      ${STEP_ORDER.map((s, idx) => {
        const isCurrent = s.id === flow.step;
        const isDone = idx < currentIdx;
        return `
          <button
            type="button"
            class="mf-step-pill ${isCurrent ? 'is-current' : ''} ${isDone ? 'is-done' : ''}"
            data-mf-jump="${s.id}"
            aria-current="${isCurrent ? 'step' : 'false'}"
          >
            <span class="mf-step-num">${isDone ? '✓' : idx + 1}</span>
            <span class="mf-step-lbl">${esc(s.label)}</span>
          </button>
        `;
      }).join('')}
    </nav>
  ` : '<div class="mf-topbar-spacer"></div>';

  return `
    <header class="mf-topbar">
      <div class="mf-topbar-left">
        ${!isTitle ? `
          <button type="button" class="wood-icon-btn mf-back-btn" id="btn-mf-back" aria-label="Volver al paso anterior">
            <span aria-hidden="true">←</span>
            <span class="mf-back-lbl">Atrás</span>
          </button>
        ` : ''}
      </div>
      ${stepperHtml}
      <div class="mf-topbar-right">
        <button type="button" class="wood-icon-btn" id="btn-toggle-mute" aria-label="${opts.muted ? 'Activar sonido' : 'Silenciar sonido'}" aria-pressed="${opts.muted}" title="${opts.muted ? 'Activar sonido' : 'Silenciar'}">
          ${pxIcon(opts.muted ? 'soundOff' : 'soundOn', 20)}
        </button>
        <button type="button" class="wood-icon-btn" id="btn-lobby-rules" aria-label="Cómo se juega" title="Cómo se juega">
          ${pxIcon('book', 20)}
        </button>
        <button type="button" class="wood-icon-btn" id="btn-home-settings" aria-label="Ajustes" title="Ajustes">
          ${pxIcon('gear', 20)}
        </button>
      </div>
    </header>
  `;
}

function renderSideDock(opts: MenuFlowOptions): string {
  return `
    <aside class="mf-side-dock" aria-label="Extras fuera del flujo principal">
      <button type="button" class="mf-dock-btn" id="dock-profile" aria-label="Perfil" title="Perfil">
        <span class="mf-dock-ico">${pxIcon('trophy', 18)}${opts.claimableCount > 0 ? `<em class="nav-badge tabular">${opts.claimableCount}</em>` : ''}</span>
        <span>Perfil</span>
      </button>
      <button type="button" class="mf-dock-btn" id="dock-shop" aria-label="Tienda y Pase" title="Tienda">
        <span class="mf-dock-ico">${pxIcon('gift', 18)}${opts.passClaimableCount > 0 ? `<em class="nav-badge tabular">${opts.passClaimableCount}</em>` : ''}</span>
        <span>Tienda</span>
      </button>
      <button type="button" class="mf-dock-btn" id="dock-missions" aria-label="Misiones" title="Misiones">
        <span class="mf-dock-ico">${pxIcon('star', 18)}</span>
        <span>Misiones</span>
      </button>
      <button type="button" class="mf-dock-btn" id="dock-album" aria-label="Álbum" title="Álbum">
        <span class="mf-dock-ico">${pxIcon('book', 18)}</span>
        <span>Álbum</span>
      </button>
      <button type="button" class="mf-dock-btn" id="dock-leaderboard" aria-label="Ranking" title="Leaderboard">
        <span class="mf-dock-ico">${pxIcon('crown', 18)}</span>
        <span>Ranking</span>
      </button>
    </aside>
  `;
}

function renderTitleStep(opts: MenuFlowOptions): string {
  return `
    <section class="mf-step mf-step-title" aria-label="Pantalla de título">
      <div class="mf-title-center">
        <div class="mf-logo-wrap">
          <div class="mf-logo-badge" aria-hidden="true">${pxIcon('sunflower', 46)}</div>
          <h1 class="mf-logo-title">Monopolio Bravío</h1>
          <p class="mf-logo-sub">Compra negocios. Haz tratos. Domina el valle.</p>
          ${opts.profile ? `<div class="mf-title-stat-pill">Niv. ${getLevelFromXp(opts.profile.xp).level} · ${opts.profile.seeds} sem. · ${(opts.profile.wins ?? 0)} vict.</div>` : ''}
        </div>

        <div class="mf-title-actions">
          <button type="button" class="btn btn-primary mf-hero-play" id="btn-mf-play">
            ${pxIcon('gamepad', 26)}
            <span>¡Jugar!</span>
          </button>
          ${opts.savedRound ? `
            <button type="button" class="btn btn-gold mf-continue-btn" id="continue-local">
              ${pxIcon('sunflower', 18)}
              <span>Continuar · Ronda ${opts.savedRound}</span>
            </button>
          ` : ''}
        </div>
      </div>
      ${renderSideDock(opts)}
    </section>
  `;
}

function renderModeStep(opts: MenuFlowOptions): string {
  const { playBranch } = opts.flow;
  return `
    <section class="mf-step mf-step-mode" aria-label="Elige cómo jugar">
      <div class="mf-step-heading">
        <h2>¿Cómo quieres jugar?</h2>
        <p>Elige un modo para armar tu partida paso a paso.</p>
      </div>
      <div class="mf-mode-grid">
        <button type="button" class="mf-mode-card mf-mc-solo ${playBranch === 'solo' ? 'is-selected' : ''}" data-mf-branch="solo" style="--stagger-i:0;">
          <span class="mf-mc-badge">1 jug. + IA</span>
          <span class="mf-mc-ico">${pxIcon('wheat', 42)}</span>
          <strong class="mf-mc-title">Jugar solo</strong>
          <span class="mf-mc-desc">Contra vecinos IA con personalidad, al instante.</span>
          <span class="mf-mc-cta">Elegir →</span>
        </button>

        <button type="button" class="mf-mode-card mf-mc-local ${playBranch === 'local' ? 'is-selected' : ''}" data-mf-branch="local" style="--stagger-i:1;">
          <span class="mf-mc-badge">Pasa y juega</span>
          <span class="mf-mc-ico">${pxIcon('users', 42)}</span>
          <strong class="mf-mc-title">En este dispositivo</strong>
          <span class="mf-mc-desc">2 a 6 jugadores aquí mismo, pasando el turno.</span>
          <span class="mf-mc-cta">Elegir →</span>
        </button>

        <div class="mf-mode-card mf-mc-online ${playBranch === 'online' ? 'is-selected' : ''}" style="--stagger-i:2;">
          <div class="mf-mc-online-head">
            <span class="mf-mc-badge">Por internet</span>
            <span class="mf-mc-ico">${pxIcon('globe', 42)}</span>
            <strong class="mf-mc-title">Partida online</strong>
            <span class="mf-mc-desc">Crea una sala o entra con el código de un amigo.</span>
          </div>
          <div class="mf-mc-online-grid">
            <button type="button" class="mf-online-tile mf-online-create" data-mf-branch="online">
              <strong>Crear sala</strong>
              <span>Privada o pública →</span>
            </button>
            <button type="button" class="mf-online-tile mf-online-join" id="btn-mf-online-join">
              <strong>Unirse con código</strong>
              <span>Entrar a sala →</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  `;
}

function genderCounts(list: ReturnType<typeof roster>) {
  let mujer = 0;
  let hombre = 0;
  for (const a of list) {
    if (getAvatarGender(a) === 'mujer') mujer++;
    else hombre++;
  }
  return { all: list.length, mujer, hombre };
}

function renderCharacterStep(opts: MenuFlowOptions): string {
  const { flow } = opts;
  const fullRoster = roster('valle'); // All 19 main characters
  const counts = genderCounts(fullRoster);
  const filter = flow.genderFilter;
  const visibleRoster = filter === 'all' ? fullRoster : fullRoster.filter((a) => getAvatarGender(a) === filter);

  // Substep for Local: first choose how many players (2-6) with live animated party stage
  if (flow.playBranch === 'local' && flow.localSubstep === 'count') {
    const maxBots = Math.max(0, MAX_PLAYERS - opts.sharedHumanCount);
    const safeBots = Math.min(opts.sharedBotCount, maxBots);
    const totalParty = opts.sharedHumanCount + safeBots;
    const usedAvatars = new Set<string>();
    const partyColors = ['#d97706', '#2563eb', '#16a34a', '#dc2626', '#7c3aed', '#0891b2'];
    const humanCards = Array.from({ length: opts.sharedHumanCount }, (_, i) => {
      const entry = opts.sharedPlayers[i];
      const avId = entry?.avatar || fullRoster[i % fullRoster.length].id;
      usedAvatars.add(avId);
      const avDef = fullRoster.find((a) => a.id === avId) ?? fullRoster[i % fullRoster.length];
      const color = partyColors[i % partyColors.length];
      const label = entry?.name?.trim() || `Jugador ${i + 1}`;
      return `
        <div class="mf-party-actor is-human" style="--actor-color:${color}; --stagger-i:${i};">
          <span class="mf-pa-tag">J${i + 1}</span>
          <div class="mf-pa-figure">${pxPortrait(avDef.id, 66)}</div>
          <strong class="mf-pa-name">${esc(label)}</strong>
          <small class="mf-pa-role">${esc(avDef.name)}</small>
        </div>
      `;
    });
    const botPool = fullRoster.filter((a) => !usedAvatars.has(a.id));
    const botCards = Array.from({ length: safeBots }, (_, b) => {
      const avDef = botPool[b % botPool.length] ?? fullRoster[(opts.sharedHumanCount + b) % fullRoster.length];
      return `
        <div class="mf-party-actor is-bot" style="--actor-color:#4f7999; --stagger-i:${opts.sharedHumanCount + b};">
          <span class="mf-pa-tag is-ai">IA</span>
          <div class="mf-pa-figure">${pxPortrait(avDef.id, 66)}</div>
          <strong class="mf-pa-name">${esc(avDef.name)}</strong>
          <small class="mf-pa-role">Vecino IA</small>
        </div>
      `;
    });
    return `
      <section class="mf-step mf-step-character mf-local-count" aria-label="¿Cuántos juegan aquí?">
        <div class="mf-party-layout">
          <div class="mf-party-stage" aria-label="Grupo actual de ${totalParty} jugadores">
            <div class="mf-party-stage-head">
              <span class="mf-party-pill">${opts.sharedHumanCount} ${opts.sharedHumanCount === 1 ? 'humano' : 'humanos'}${safeBots > 0 ? ` + ${safeBots} IA` : ''}</span>
              <span class="mf-party-total">${totalParty}/${MAX_PLAYERS} en el tablero</span>
            </div>
            <div class="mf-party-grid mf-party-count-${Math.min(6, Math.max(2, totalParty))}">
              ${humanCards.join('')}${botCards.join('')}
            </div>
            <div class="mf-party-floor" aria-hidden="true"></div>
          </div>

          <div class="mf-count-card">
            <div class="mf-step-heading">
              <h2>¿Cuántos juegan aquí?</h2>
              <p>Elige de 2 a 6 personas en este dispositivo. Después cada una escoge personaje, nombre y color.</p>
            </div>
            <div class="mf-count-row" role="group" aria-label="Número de jugadores humanos">
              ${[2, 3, 4, 5, 6].map((n, i) => `
                <button type="button" class="mf-count-btn ${opts.sharedHumanCount === n ? 'is-selected' : ''}" data-mf-local-count="${n}" aria-pressed="${opts.sharedHumanCount === n}" style="--stagger-i:${i};">
                  <strong>${n}</strong>
                  <span>jug.</span>
                </button>
              `).join('')}
            </div>
            ${maxBots > 0 ? `
              <div class="mf-bots-inline">
                <span class="mf-inline-lbl">¿Sumar vecinos IA?</span>
                <div class="mf-pill-group">
                  ${Array.from({ length: maxBots + 1 }, (_, b) => `
                    <button type="button" class="mf-opt-pill ${safeBots === b ? 'is-selected' : ''}" data-mf-local-bots="${b}" aria-pressed="${safeBots === b}">
                      ${b === 0 ? 'Sin IA' : `+${b} IA`}
                    </button>
                  `).join('')}
                </div>
              </div>
            ` : `
              <div class="mf-bots-inline mf-bots-full">
                <span class="mf-inline-lbl">¡Mesa llena con ${MAX_PLAYERS} jugadores!</span>
              </div>
            `}
            <button type="button" class="btn btn-primary mf-cta-btn" id="btn-mf-local-count-next">
              <span>Elegir personajes →</span>
            </button>
          </div>
        </div>
      </section>
    `;
  }

  const isLocalPick = flow.playBranch === 'local';
  const pickerIdx = isLocalPick ? Math.min(Math.max(0, flow.localPickerIndex), opts.sharedHumanCount - 1) : 0;
  const activeEntry = isLocalPick ? opts.sharedPlayers[pickerIdx] : null;
  const activeAvatarId = isLocalPick ? (activeEntry?.avatar ?? fullRoster[pickerIdx % fullRoster.length].id) : opts.avatar;
  const activeAvatar = fullRoster.find((a) => a.id === activeAvatarId) ?? AVATARS.find((a) => a.id === activeAvatarId) ?? fullRoster[0];
  const activeName = isLocalPick ? (activeEntry?.name ?? '') : opts.name;
  const isOnlineJoin = flow.playBranch === 'online' && flow.onlineIntent === 'join';

  const compareDefs = flow.compareIds
    .map((id) => fullRoster.find((a) => a.id === id))
    .filter((a): a is (typeof fullRoster)[number] => Boolean(a));

  const localStripHtml = isLocalPick ? `
    <div class="mf-local-players-strip" role="tablist" aria-label="Turno de selección">
      ${Array.from({ length: opts.sharedHumanCount }, (_, i) => {
        const entry = opts.sharedPlayers[i];
        const def = fullRoster.find((a) => a.id === entry?.avatar) ?? fullRoster[i % fullRoster.length];
        const pName = entry?.name?.trim() || `Jugador ${i + 1}`;
        return `
          <button type="button" role="tab" class="mf-lp-chip ${i === pickerIdx ? 'is-active' : ''}" data-mf-local-tab="${i}" aria-selected="${i === pickerIdx}" style="--p-color:${def.color};">
            <span class="mf-lp-dot" style="background:${def.color};">J${i + 1}</span>
            <span class="mf-lp-name">${esc(pName)}</span>
          </button>
        `;
      }).join('')}
    </div>
  ` : '';

  const heroInnerHtml = flow.compareOpen && compareDefs.length >= 1 ? `
    <div class="mf-compare-box">
      <div class="mf-compare-head">
        <strong>Comparando (${compareDefs.length}/2)</strong>
        <button type="button" class="mf-mini-link" id="btn-mf-compare-close">Volver al personaje</button>
      </div>
      <div class="mf-compare-cols">
        ${compareDefs.map((c) => {
          const unlocked = isAvatarUnlocked(c, opts.profile);
          const isSel = c.id === activeAvatar.id;
          return `
            <div class="mf-cmp-col ${isSel ? 'is-selected' : ''}" style="--p-color:${c.color};">
              <div class="mf-cmp-top">
                ${pxPortrait(c.id, 42)}
                <div>
                  <strong>${esc(c.name)}</strong>
                  <small>${getAvatarGender(c) === 'mujer' ? 'Mujer' : 'Hombre'}</small>
                </div>
              </div>
              <div class="mf-cmp-stat"><b>Estilo:</b> ${esc(c.personality)}</div>
              <div class="mf-cmp-stat"><b>Ventaja:</b> ${esc(c.perk ?? 'Equilibrado')}</div>
              <button type="button" class="mf-sub-pill" data-mf-char="${c.id}" ${unlocked ? '' : 'disabled'}>${isSel ? 'Elegido' : 'Elegir'}</button>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  ` : `
    <div class="mf-char-hero-main" style="--p-color:${activeAvatar.color};">
      <div class="mf-char-stage-wrap">
        <div class="svb-stage-3d" data-preview-avatar="${activeAvatar.id}">${pxPortrait(activeAvatar.id, 80)}</div>
        <span class="mf-stage-hint" aria-hidden="true">Arrastra o gira 3D</span>
      </div>
      <div class="mf-char-info">
        <div class="mf-char-title-row">
          <span class="mf-color-badge" style="background:${activeAvatar.color};" aria-hidden="true"></span>
          <strong>${esc(activeAvatar.name)}</strong>
          <span class="mf-char-gender">${getAvatarGender(activeAvatar) === 'mujer' ? 'Mujer' : 'Hombre'}</span>
        </div>
        <div class="mf-char-personality">${esc(activeAvatar.personality)} · ${esc(activeAvatar.title)}</div>
        ${activeAvatar.perk ? `<div class="mf-char-perk">${pxIcon('star', 13)} ${esc(activeAvatar.perk)}</div>` : ''}
        <div class="mf-char-inputs">
          <input
            type="text"
            id="mf-player-name"
            class="parchment-input mf-name-input"
            maxlength="${MAX_PLAYER_NAME_LENGTH}"
            placeholder="${isLocalPick ? `Nombre J${pickerIdx + 1}` : 'Tu nombre...'}"
            value="${esc(activeName)}"
            aria-label="${isLocalPick ? `Nombre del jugador ${pickerIdx + 1}` : 'Tu nombre'}"
            autocomplete="nickname"
          />
          <button type="button" class="mf-compare-btn ${flow.compareIds.includes(activeAvatar.id) ? 'is-active' : ''}" id="btn-mf-compare-toggle" data-mf-compare="${activeAvatar.id}">
            ${compareDefs.length > 0 ? `Comparar (${compareDefs.length})` : '+ Comparar'}
          </button>
        </div>
      </div>
    </div>
  `;

  const ctaLabel = isLocalPick
    ? (pickerIdx < opts.sharedHumanCount - 1 ? `Siguiente: J${pickerIdx + 2} →` : 'Confirmar equipo →')
    : isOnlineJoin
      ? '¡Unirse a la sala!'
      : 'Confirmar personaje →';

  return `
    <section class="mf-step mf-step-character" aria-label="Selección de personaje">
      ${localStripHtml}
      <div class="mf-char-layout">
        <div class="mf-char-hero-card">
          ${heroInnerHtml}
        </div>

        <div class="mf-char-picker-card">
          <div class="mf-filter-bar">
            <div class="char-gender-tabs mf-gender-tabs" role="tablist" aria-label="Filtrar por género">
              <button type="button" role="tab" class="char-gender-tab ${filter === 'all' ? 'active' : ''}" data-mf-gender="all" aria-selected="${filter === 'all'}">Todos (${counts.all})</button>
              <button type="button" role="tab" class="char-gender-tab ${filter === 'mujer' ? 'active' : ''}" data-mf-gender="mujer" aria-selected="${filter === 'mujer'}">Mujer (${counts.mujer})</button>
              <button type="button" role="tab" class="char-gender-tab ${filter === 'hombre' ? 'active' : ''}" data-mf-gender="hombre" aria-selected="${filter === 'hombre'}">Hombre (${counts.hombre})</button>
            </div>
            ${compareDefs.length >= 1 && !flow.compareOpen ? `
              <button type="button" class="mf-mini-link" id="btn-mf-compare-open">Ver comparación (${compareDefs.length})</button>
            ` : ''}
          </div>

          <div class="mf-char-grid" role="group" aria-label="Personajes disponibles">
            ${visibleRoster.map((a) => {
              const unlocked = isAvatarUnlocked(a, opts.profile);
              const isSelected = a.id === activeAvatar.id;
              const isCompared = flow.compareIds.includes(a.id);
              const ownerIdx = isLocalPick ? opts.sharedPlayers.slice(0, opts.sharedHumanCount).findIndex((p) => p.avatar === a.id) : -1;
              return `
                <div class="mf-char-cell ${isSelected ? 'is-selected' : ''} ${isCompared ? 'is-compared' : ''} ${unlocked ? '' : 'is-locked'}" style="--p-color:${a.color};">
                  <button
                    type="button"
                    class="mf-char-tile"
                    data-mf-char="${a.id}"
                    aria-label="${esc(a.name)} — ${unlocked ? esc(a.personality) : 'Bloqueado'}"
                    aria-pressed="${isSelected}"
                    ${unlocked ? '' : 'disabled'}
                  >
                    ${ownerIdx >= 0 ? `<em class="mf-owner-tag" style="background:${a.color};">J${ownerIdx + 1}</em>` : ''}
                    ${unlocked ? '' : '<em class="mf-lock-tag" aria-hidden="true">★</em>'}
                    <span class="mf-ct-portrait">${pxPortrait(a.id, 38)}</span>
                    <span class="mf-ct-name">${esc(a.name.split(' ')[0])}</span>
                  </button>
                  <button type="button" class="mf-cmp-pin ${isCompared ? 'is-active' : ''}" data-mf-compare="${a.id}" aria-label="Comparar ${esc(a.name)}" title="Comparar">+</button>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>

      <div class="mf-action-bar">
        ${isOnlineJoin ? `
          <div class="mf-join-inline">
            <label for="mf-join-code" class="mf-inline-lbl">Código</label>
            <input id="mf-join-code" type="text" class="parchment-input mf-code-input" maxlength="6" placeholder="ABCD12" value="${esc(opts.joinCode)}" autocomplete="off" />
          </div>
        ` : ''}
        <button type="button" class="btn btn-primary mf-cta-btn" id="btn-mf-char-next" ${opts.busy ? 'disabled' : ''}>
          <span>${esc(ctaLabel)}</span>
        </button>
      </div>
    </section>
  `;
}

export function getModeAudience(modeId: GameMode): string {
  switch (modeId) {
    case 'solo_bots': return 'Jugar solo y aprender';
    case 'classic': return 'Sobremesa tradicional';
    case 'quick': return 'Partida ágil entre semana';
    case 'duel': return 'Duelo express de 5 min';
    case 'boom': return 'Fans de grandes rentas';
    case 'sprint': return 'Máxima tensión al final';
    case 'coop': return 'Ganar juntos en equipo';
    case 'teams': return 'Piques 2v2 o 3v3';
    case 'online': return 'Jugar con amigos por internet';
    case 'fiesta': return 'Risas y caos con amigos';
    case 'daily': return 'Superar tu récord del día';
    default: return 'Todo tipo de jugadores';
  }
}

export function renderModeSceneSvg(modeId: GameMode): string {
  switch (modeId) {
    case 'monopoly_race':
      return `<svg viewBox="0 0 120 76" class="mf-diorama-svg" aria-hidden="true">
        <rect width="120" height="76" rx="12" fill="#fff4d1"/>
        <rect x="12" y="34" width="44" height="30" rx="6" fill="#2e8b57" stroke="#1c5937" stroke-width="2"/>
        <rect x="18" y="42" width="12" height="14" rx="2" fill="#fffdf5"/>
        <rect x="36" y="42" width="12" height="14" rx="2" fill="#fffdf5"/>
        <rect x="64" y="34" width="44" height="30" rx="6" fill="#d48806" stroke="#8a5600" stroke-width="2"/>
        <rect x="70" y="42" width="10" height="14" rx="2" fill="#fffdf5"/>
        <rect x="82" y="42" width="10" height="14" rx="2" fill="#fffdf5"/>
        <rect x="94" y="42" width="10" height="14" rx="2" fill="#fffdf5"/>
        <g class="mf-dio-float"><polygon points="44,28 48,12 56,22 60,10 64,22 72,12 76,28" fill="#f6c851" stroke="#7a4c08" stroke-width="2" stroke-linejoin="round"/></g>
        <text x="95" y="24" font-size="13" font-weight="900" fill="#8a5600" font-family="Fredoka,sans-serif">×2</text>
      </svg>`;
    case 'auction_blitz':
      return `<svg viewBox="0 0 120 76" class="mf-diorama-svg" aria-hidden="true">
        <rect width="120" height="76" rx="12" fill="#ffe7d6"/>
        <ellipse cx="60" cy="60" rx="26" ry="7" fill="#6b3b20"/>
        <g class="mf-dio-bounce">
          <rect x="42" y="16" width="28" height="16" rx="4" transform="rotate(-24 56 24)" fill="#9c5525" stroke="#4a260e" stroke-width="2.5"/>
          <rect x="60" y="22" width="8" height="34" rx="3" transform="rotate(-24 64 39)" fill="#c98849" stroke="#4a260e" stroke-width="2"/>
        </g>
        <rect x="10" y="14" width="30" height="16" rx="8" fill="#1f7f5f"/>
        <text x="25" y="26" text-anchor="middle" font-size="9.5" font-weight="900" fill="#fffdf5" font-family="Fredoka,sans-serif">+$10</text>
        <rect x="82" y="28" width="30" height="16" rx="8" fill="#c2410c"/>
        <text x="97" y="40" text-anchor="middle" font-size="9.5" font-weight="900" fill="#fffdf5" font-family="Fredoka,sans-serif">+$50</text>
      </svg>`;
    case 'solo_bots':
      return `<svg viewBox="0 0 120 76" class="mf-diorama-svg" aria-hidden="true">
        <rect width="120" height="76" rx="12" fill="#e5f4df"/>
        <circle cx="34" cy="40" r="16" fill="#3f8b4f"/>
        <circle cx="34" cy="28" r="9" fill="#ffd199"/>
        <rect x="64" y="24" width="32" height="28" rx="7" fill="#5c7d99"/>
        <circle cx="74" cy="36" r="4" fill="#fff"/>
        <circle cx="86" cy="36" r="4" fill="#fff"/>
        <rect x="74" y="44" width="12" height="3" rx="1.5" fill="#ffd15c"/>
        <g class="mf-dio-bounce"><rect x="48" y="14" width="16" height="16" rx="4" fill="#fffdf5" stroke="#5c351b" stroke-width="2"/><circle cx="56" cy="22" r="2.2" fill="#5c351b"/></g>
      </svg>`;
    case 'classic':
      return `<svg viewBox="0 0 120 76" class="mf-diorama-svg" aria-hidden="true">
        <rect width="120" height="76" rx="12" fill="#fdf0d5"/>
        <rect x="14" y="52" width="92" height="10" rx="5" fill="#c9a87c"/>
        <g class="mf-dio-float"><polygon points="22,38 40,22 58,38" fill="#c94b32"/><rect x="28" y="38" width="24" height="18" fill="#f7e6c4"/><rect x="36" y="45" width="8" height="11" fill="#5c351b"/></g>
        <g class="mf-dio-float" style="animation-delay:-0.8s"><polygon points="62,36 82,16 102,36" fill="#2e8b57"/><rect x="68" y="36" width="28" height="20" fill="#fffdf5"/><rect x="78" y="44" width="8" height="12" fill="#5c351b"/></g>
      </svg>`;
    case 'quick':
      return `<svg viewBox="0 0 120 76" class="mf-diorama-svg" aria-hidden="true">
        <rect width="120" height="76" rx="12" fill="#ffebd6"/>
        <circle cx="42" cy="40" r="22" fill="#fffdf5" stroke="#e06d2b" stroke-width="4"/>
        <line class="mf-dio-spin" x1="42" y1="40" x2="42" y2="24" stroke="#5c351b" stroke-width="3" stroke-linecap="round"/>
        <line x1="42" y1="40" x2="54" y2="40" stroke="#e06d2b" stroke-width="3" stroke-linecap="round"/>
        <rect x="72" y="20" width="26" height="32" rx="4" fill="#fffdf5" stroke="#5c351b" stroke-width="2"/>
        <rect x="72" y="20" width="26" height="9" rx="3" fill="#2e8b57"/>
        <rect class="mf-dio-bounce" x="80" y="34" width="22" height="26" rx="4" fill="#ffd15c" stroke="#5c351b" stroke-width="2"/>
      </svg>`;
    case 'duel':
      return `<svg viewBox="0 0 120 76" class="mf-diorama-svg" aria-hidden="true">
        <rect width="120" height="76" rx="12" fill="#fde2de"/>
        <g class="mf-dio-bounce"><polygon points="62,10 42,40 58,40 52,66 78,34 62,34" fill="#ffbe0b" stroke="#c9443a" stroke-width="2.5"/></g>
        <text x="16" y="46" font-size="22" font-weight="900" fill="#c9443a" font-family="Fredoka,sans-serif">×2</text>
        <text x="84" y="54" font-size="16" font-weight="900" fill="#5c351b" font-family="Fredoka,sans-serif">R5</text>
      </svg>`;
    case 'boom':
      return `<svg viewBox="0 0 120 76" class="mf-diorama-svg" aria-hidden="true">
        <rect width="120" height="76" rx="12" fill="#fff3cc"/>
        <ellipse cx="38" cy="54" rx="16" ry="6" fill="#d48a1e"/>
        <ellipse class="mf-dio-float" cx="38" cy="44" rx="16" ry="6" fill="#f6c851" stroke="#a66c0c" stroke-width="1.5"/>
        <ellipse class="mf-dio-float" style="animation-delay:-0.4s" cx="38" cy="34" rx="16" ry="6" fill="#ffe17d" stroke="#a66c0c" stroke-width="1.5"/>
        <path class="mf-dio-bounce" d="M68 56 L84 36 L94 42 L106 18" fill="none" stroke="#2e8b57" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
        <polygon points="106,12 100,24 112,24" fill="#2e8b57"/>
      </svg>`;
    case 'sprint':
      return `<svg viewBox="0 0 120 76" class="mf-diorama-svg" aria-hidden="true">
        <rect width="120" height="76" rx="12" fill="#f7e1ed"/>
        <circle cx="60" cy="40" r="24" fill="#fffdf5" stroke="#b3477b" stroke-width="4"/>
        <line class="mf-dio-spin" x1="60" y1="40" x2="60" y2="22" stroke="#b3477b" stroke-width="3.5" stroke-linecap="round"/>
        <path d="M18 32 H30 M14 42 H28 M20 52 H32" stroke="#b3477b" stroke-width="3" stroke-linecap="round"/>
        <text x="86" y="46" font-size="18" font-weight="900" fill="#b3477b" font-family="Fredoka,sans-serif">8R</text>
      </svg>`;
    case 'coop':
      return `<svg viewBox="0 0 120 76" class="mf-diorama-svg" aria-hidden="true">
        <rect width="120" height="76" rx="12" fill="#daf2f0"/>
        <rect x="34" y="34" width="52" height="28" rx="6" fill="#b86b2b" stroke="#5c351b" stroke-width="2.5"/>
        <rect x="34" y="24" width="52" height="14" rx="5" fill="#d98c3e" stroke="#5c351b" stroke-width="2.5"/>
        <rect class="mf-dio-bounce" x="53" y="33" width="14" height="14" rx="3" fill="#ffd15c" stroke="#5c351b" stroke-width="2"/>
        <circle cx="24" cy="44" r="9" fill="#3f8b4f"/>
        <circle cx="96" cy="44" r="9" fill="#e86f88"/>
      </svg>`;
    case 'teams':
      return `<svg viewBox="0 0 120 76" class="mf-diorama-svg" aria-hidden="true">
        <rect width="120" height="76" rx="12" fill="#e4ecfa"/>
        <rect class="mf-dio-float" x="16" y="18" width="34" height="40" rx="8" fill="#3a86ff"/>
        <rect class="mf-dio-float" style="animation-delay:-0.6s" x="70" y="18" width="34" height="40" rx="8" fill="#e05a47"/>
        <text x="23" y="45" font-size="18" font-weight="900" fill="#fff" font-family="Fredoka,sans-serif">A</text>
        <text x="79" y="45" font-size="18" font-weight="900" fill="#fff" font-family="Fredoka,sans-serif">B</text>
        <text x="49" y="44" font-size="15" font-weight="900" fill="#5c351b" font-family="Fredoka,sans-serif">VS</text>
      </svg>`;
    case 'online':
      return `<svg viewBox="0 0 120 76" class="mf-diorama-svg" aria-hidden="true">
        <rect width="120" height="76" rx="12" fill="#ede4fa"/>
        <g class="mf-dio-gavel" transform="translate(52, 34)">
          <rect x="-20" y="-12" width="28" height="14" rx="4" fill="#8a5a32" stroke="#432411" stroke-width="2"/>
          <rect x="4" y="-4" width="30" height="7" rx="3" fill="#c48a4e" stroke="#432411" stroke-width="2"/>
        </g>
        <rect x="26" y="54" width="38" height="8" rx="4" fill="#5c351b"/>
        <text x="78" y="32" font-size="18" font-weight="900" fill="#7c5cbf" font-family="Fredoka,sans-serif">$</text>
      </svg>`;
    case 'fiesta':
      return `<svg viewBox="0 0 120 76" class="mf-diorama-svg" aria-hidden="true">
        <rect width="120" height="76" rx="12" fill="#fff0e0"/>
        <path d="M6 22 Q60 40 114 22" fill="none" stroke="#5c351b" stroke-width="2"/>
        <polygon class="mf-dio-float" points="16,26 30,29 22,48" fill="#e63946"/>
        <polygon class="mf-dio-float" style="animation-delay:-0.3s" points="40,31 54,32 47,52" fill="#f4b942"/>
        <polygon class="mf-dio-float" style="animation-delay:-0.6s" points="64,32 78,31 71,52" fill="#2a9d8f"/>
        <polygon class="mf-dio-float" style="animation-delay:-0.9s" points="88,29 102,26 96,48" fill="#9b5de5"/>
      </svg>`;
    default:
      return `<svg viewBox="0 0 120 76" class="mf-diorama-svg" aria-hidden="true">
        <rect width="120" height="76" rx="12" fill="#fff3cc"/>
        <g class="mf-dio-bounce"><rect x="44" y="16" width="32" height="28" rx="6" fill="#ffd15c" stroke="#a66c0c" stroke-width="2.5"/><rect x="54" y="44" width="12" height="12" fill="#d48a1e"/><rect x="42" y="56" width="36" height="6" rx="3" fill="#5c351b"/></g>
      </svg>`;
  }
}

function renderMapStep(opts: MenuFlowOptions): string {
  const focused = MAP_CATALOG.find((m) => m.id === opts.flow.focusedMap) ?? MAP_CATALOG[0];
  return `
    <section class="mf-step mf-step-map" aria-label="Elige el mapa">
      <div class="mf-map-layout">
        <div class="mf-map-showcase" style="--map-accent:${focused.accent};">
          <div class="mf-map-vista">
            <div class="mf-map-stage-3d" data-map-preview="${focused.id}">
              <div class="mf-map-fallback-svg">${renderMapVistaSvg(focused.id)}</div>
              <div class="mf-map-fade-veil" style="--map-accent:${focused.accent};"></div>
              <span class="mf-map-live-pill">3D en vivo · Arrastra para girar</span>
            </div>
            <span class="mf-map-badge" id="mf-map-badge">${esc(focused.badge)}</span>
            <div class="mf-map-details-overlay">
              <div class="mf-map-name-stack">
                <h2 id="mf-map-fun">${esc(focused.funName)}</h2>
                <span class="mf-map-real-name" id="mf-map-title">${esc(focused.name)}</span>
              </div>
              <p class="mf-map-gimmick-pill" id="mf-map-gimmick"><strong>Efecto real:</strong> ${esc(focused.gimmick)}</p>
              <p class="mf-map-synopsis" id="mf-map-synopsis">${esc(focused.synopsis)}</p>
              <div class="mf-map-meta-row" id="mf-map-meta">
                <span class="mf-meta-chip"><b>Ambiente:</b> ${esc(focused.vibe)}</span>
                <span class="mf-meta-chip"><b>Ritmo:</b> ${esc(focused.pace)}</span>
                <span class="mf-meta-chip"><b>Jug.:</b> ${esc(focused.players)}</span>
              </div>
            </div>
          </div>
        </div>

        <div class="mf-map-switcher" role="group" aria-label="Mapas disponibles">
          ${MAP_CATALOG.map((m, i) => `
            <button
              type="button"
              class="mf-map-card ${m.id === focused.id ? 'is-selected' : ''}"
              data-mf-map="${m.id}"
              aria-pressed="${m.id === focused.id}"
              style="--map-accent:${m.accent}; --stagger-i:${i};"
            >
              <span class="mf-mc-thumb">${renderMapVistaSvg(m.id)}</span>
              <span class="mf-mc-info">
                <strong>${esc(m.funName)}</strong>
                <small class="mf-mc-real">${esc(m.name)} · ${esc(m.pace)}</small>
                <span class="mf-mc-gimmick">${esc(m.gimmick)}</span>
                <span class="mf-mc-sub">${esc(m.badge)} · ${esc(m.players)}</span>
              </span>
            </button>
          `).join('')}
        </div>
      </div>

      <div class="mf-action-bar">
        <span class="mf-swipe-hint" aria-hidden="true">Pasa el cursor o usa flechas ← → para explorar en 3D</span>
        <button type="button" class="btn btn-primary mf-cta-btn" id="btn-mf-map-next">
          <span>Confirmar mapa →</span>
        </button>
      </div>
    </section>
  `;
}

function renderRulesStep(opts: MenuFlowOptions): string {
  const { flow } = opts;
  const allRuleModes = MODE_DESCRIPTIONS.filter((m) => !m.isOnlineOnly);
  const selectableModes = allRuleModes.filter((m) => flow.playBranch !== 'local' || m.id !== 'solo_bots');
  const activeMode = selectableModes.find((m) => m.id === opts.selectedMode) ?? selectableModes[0];
  const hr: Record<string, boolean> = {
    luckyDie: Boolean(opts.houseRules?.luckyDie),
    dealCards: Boolean(opts.houseRules?.dealCards),
    secretMissions: Boolean(opts.houseRules?.secretMissions),
    characterPerks: opts.houseRules?.characterPerks !== false,
    groupUpgrades: Boolean(opts.houseRules?.groupUpgrades),
    modernBank: Boolean(opts.houseRules?.modernBank),
    valleyEvents: Boolean(opts.houseRules?.valleyEvents),
  };
  const proActive = PRO_FEATURE_TOGGLES.filter((t) => hr[t.key]).length;
  const roundOptions: Array<{ val: string; label: string }> = [
    { val: 'auto', label: 'Auto' },
    { val: '12', label: '12' },
    { val: '20', label: '20' },
    { val: '30', label: '30' },
    { val: '0', label: '∞' },
  ];
  const curRoundVal = flow.customRounds === 'auto' ? 'auto' : String(flow.customRounds ?? 0);
  const totalOnlineIncl = MODE_DESCRIPTIONS.length;

  const proBodyHtml = `
    <div class="mf-pro-toggles">
      ${PRO_FEATURE_TOGGLES.map((t) => `
        <label class="mf-pro-chip ${hr[t.key] ? 'is-on' : ''}">
          <input type="checkbox" data-pro-rule="${t.key}" ${hr[t.key] ? 'checked' : ''} />
          <span>${esc(t.label)}</span>
        </label>
      `).join('')}
    </div>
  `;

  return `
    <section class="mf-step mf-step-rules" aria-label="Reglas y modo de juego">
      <div class="mf-rules-layout mf-modes-master-detail">
        <div class="mf-rules-modes-col">
          <div class="mf-rules-head-bar">
            <div class="mf-rules-title-wrap">
              <h2>Elige un modo de juego</h2>
              <span class="mf-rules-count-pill">${allRuleModes.length} modos · + Multijugador online (${totalOnlineIncl} en total)</span>
            </div>
          </div>
          <div class="mf-mode-carousel-wrap">
          <div class="mf-rule-cards-grid mf-mode-listbox" role="listbox" aria-label="Modos de juego disponibles">
            ${allRuleModes.map((m, i) => {
              const lockedForLocal = flow.playBranch === 'local' && m.id === 'solo_bots';
              const isSelected = !lockedForLocal && m.id === activeMode.id;
              return `
                <button
                  type="button"
                  role="option"
                  class="mf-rule-card mf-mode-option ${isSelected ? 'is-selected' : ''} ${lockedForLocal ? 'is-disabled' : ''}"
                  data-mf-rule-mode="${m.id}"
                  aria-selected="${isSelected}"
                  aria-pressed="${isSelected}"
                  ${lockedForLocal ? 'disabled aria-disabled="true" title="Disponible en Jugar solo"' : ''}
                  style="--mode-color:${m.color}; --stagger-i:${i};"
                >
                  <span class="mf-mo-ico">${pxIcon(getModeIconName(m.id), 22)}</span>
                  <span class="mf-mo-copy">
                    <strong class="mf-mcd-name">${esc(m.name)}</strong>
                    <small class="mf-mo-meta">${esc(m.paceLabel)} · ${esc(m.duration)}${lockedForLocal ? ' · Solo 1 jug.' : ''}</small>
                  </span>
                  ${m.badge ? `<span class="mf-mo-badge">${esc(m.badge)}</span>` : isSelected ? '<span class="mf-mo-check" aria-hidden="true">✓</span>' : ''}
                </button>
              `;
            }).join('')}
          </div>
          <div class="mf-carousel-nav-row" aria-label="Navegar modos">
            <button type="button" class="mf-car-arrow" id="btn-mf-mode-prev" aria-label="Modo anterior">‹</button>
            <div class="mf-carousel-dots" role="group" aria-label="Indicador de modo">
              ${allRuleModes.map((m) => {
                const lockedForLocal = flow.playBranch === 'local' && m.id === 'solo_bots';
                const isSelected = !lockedForLocal && m.id === activeMode.id;
                return `<button type="button" class="mf-car-dot ${isSelected ? 'is-active' : ''}" data-mf-mode-dot="${m.id}" aria-label="${esc(m.name)}" ${isSelected ? 'aria-current="true"' : ''} ${lockedForLocal ? 'disabled' : ''}></button>`;
              }).join('')}
            </div>
            <button type="button" class="mf-car-arrow" id="btn-mf-mode-next" aria-label="Siguiente modo">›</button>
          </div>
          </div>
        </div>

        <div class="mf-rules-cfg-col">
          <article class="mf-rule-diorama mf-mode-detail-card" aria-live="polite" style="--mode-color:${activeMode.color};">
            <div class="mf-detail-top">
              <div class="mf-diorama-art">${renderModeSceneSvg(activeMode.id)}</div>
              <div class="mf-diorama-copy">
                <div class="mf-diorama-head">
                  <h3>${esc(activeMode.name)}</h3>
                  <span class="mf-dio-badge">${esc(activeMode.paceLabel)}</span>
                </div>
                <p class="mf-dio-obj"><strong>Objetivo:</strong> ${esc(activeMode.objective)}</p>
                <p class="mf-dio-win"><strong>Cómo se gana:</strong> ${esc(activeMode.winCondition)}</p>
                <p class="mf-dio-win"><small><strong>Ideal:</strong> ${esc(getModeAudience(activeMode.id))}</small></p>
              </div>
            </div>

            <div class="mf-mode-specs" role="list" aria-label="Datos del modo">
              <div class="mf-spec-item" role="listitem">${pxIcon('coin', 14)} <span><small>Dinero</small> <strong>${esc(activeMode.startingMoneyLabel)}</strong></span></div>
              <div class="mf-spec-item" role="listitem">${pxIcon('clock', 14)} <span><small>Rondas</small> <strong>${esc(activeMode.roundsLabel)}</strong></span></div>
              <div class="mf-spec-item" role="listitem">${pxIcon('users', 14)} <span><small>Jugadores</small> <strong>${esc(activeMode.recommendedPlayers)}</strong></span></div>
              <div class="mf-spec-item" role="listitem">${pxIcon('star', 14)} <span><small>Dificultad</small> <strong>${esc(activeMode.difficultyLabel)}</strong></span></div>
            </div>

            <div class="mf-mode-rules-box">
              <strong>Reglas especiales</strong>
              <ul class="mf-mode-rules-list">
                ${activeMode.specialRules.map((r) => `<li>${esc(r)}</li>`).join('')}
              </ul>
            </div>
          </article>

          <div class="mf-cfg-block">
            <span class="mf-inline-lbl">Rondas</span>
            <div class="mf-pill-group mf-pill-big">
              ${roundOptions.map((r) => `
                <button type="button" class="mf-opt-pill ${curRoundVal === r.val ? 'is-selected' : ''}" data-mf-rounds="${r.val}" aria-pressed="${curRoundVal === r.val}">${r.label}</button>
              `).join('')}
            </div>
          </div>

          ${flow.playBranch === 'solo' ? `
            <div class="mf-cfg-block">
              <span class="mf-inline-lbl">Rivales IA</span>
              <div class="mf-pill-group mf-pill-big">
                ${(activeMode.id === 'teams' ? [3, 5] : [1, 2, 3, 4, 5]).map((n) => `
                  <button type="button" class="mf-opt-pill ${opts.botCount === n ? 'is-selected' : ''}" data-mf-bots="${n}" aria-pressed="${opts.botCount === n}">${n} IA</button>
                `).join('')}
              </div>
            </div>
            <div class="mf-cfg-block">
              <span class="mf-inline-lbl">Dificultad</span>
              <div class="mf-pill-group mf-pill-big">
                <button type="button" class="mf-opt-pill ${opts.botDifficulty === 'easy' ? 'is-selected' : ''}" data-mf-diff="easy">Tranquila</button>
                <button type="button" class="mf-opt-pill ${opts.botDifficulty === 'medium' ? 'is-selected' : ''}" data-mf-diff="medium">Equilibrada</button>
                <button type="button" class="mf-opt-pill ${opts.botDifficulty === 'hard' ? 'is-selected' : ''}" data-mf-diff="hard">Experta</button>
              </div>
            </div>
          ` : ''}

          ${flow.playBranch === 'online' ? `
            <div class="mf-cfg-block">
              <span class="mf-inline-lbl">Sala</span>
              <div class="mf-pill-group mf-pill-big">
                <button type="button" class="mf-opt-pill ${!opts.onlineRoomIsPublic ? 'is-selected' : ''}" data-mf-online-vis="private">Privada</button>
                <button type="button" class="mf-opt-pill ${opts.onlineRoomIsPublic ? 'is-selected' : ''}" data-mf-online-vis="public">Pública</button>
              </div>
            </div>
            <div class="mf-cfg-block">
              <span class="mf-inline-lbl">Máx. jug.</span>
              <div class="mf-pill-group mf-pill-big">
                ${[2, 3, 4, 5, 6].map((n) => `
                  <button type="button" class="mf-opt-pill ${opts.onlineMaxPlayers === n ? 'is-selected' : ''}" data-mf-online-max="${n}">${n}</button>
                `).join('')}
              </div>
            </div>
          ` : ''}

          <div class="mf-cfg-block mf-pro-desktop">
            <div class="mf-pro-head">
              <span class="mf-inline-lbl">${pxIcon('sparkle', 14)} Paquete Pro (${proActive}/${PRO_FEATURE_TOGGLES.length})</span>
            </div>
            ${proBodyHtml}
          </div>

          <button type="button" class="mf-sub-pill mf-pro-mobile-btn" id="btn-mf-pro-drawer">
            ${pxIcon('sparkle', 14)} Paquete Pro (${proActive}/${PRO_FEATURE_TOGGLES.length})
          </button>
        </div>
      </div>

      ${flow.rulesDrawerOpen ? `
        <div class="mf-pro-sheet" role="dialog" aria-label="Paquete Pro y modificadores">
          <div class="mf-pro-sheet-card">
            <div class="mf-pro-sheet-head">
              <strong>${pxIcon('sparkle', 16)} Paquete Pro</strong>
              <button type="button" class="mf-mini-link" id="btn-mf-pro-close">Listo</button>
            </div>
            ${proBodyHtml}
          </div>
        </div>
      ` : ''}

      <div class="mf-action-bar">
        <button type="button" class="btn btn-primary mf-cta-btn" id="btn-mf-rules-next">
          <span>Seleccionar «${esc(activeMode.name)}» →</span>
        </button>
      </div>
    </section>
  `;
}

function renderSummaryStep(opts: MenuFlowOptions): string {
  const { flow } = opts;
  const mapDef = MAP_CATALOG.find((m) => m.id === opts.map) ?? MAP_CATALOG[0];
  const modeDef = MODE_DESCRIPTIONS.find((m) => m.id === opts.selectedMode) ?? MODE_DESCRIPTIONS[0];
  const branchLabel = flow.playBranch === 'online'
    ? (flow.onlineIntent === 'join' ? 'Online · Unirse' : `Online · ${opts.onlineRoomIsPublic ? 'Pública' : 'Privada'}`)
    : flow.playBranch === 'local'
      ? `Local · ${opts.sharedHumanCount} jug.`
      : `Solo · ${opts.botCount} IA`;
  const roundsText = flow.customRounds === 'auto'
    ? (modeDef.preset.maxRounds ? `${modeDef.preset.maxRounds} r.` : 'Libre')
    : flow.customRounds ? `${flow.customRounds} r.` : 'Libre';
  const proActive = PRO_FEATURE_TOGGLES.filter((t) => {
    const val = (opts.houseRules as Record<string, unknown> | undefined)?.[t.key];
    return t.key === 'characterPerks' ? val !== false : Boolean(val);
  }).length;

  const myAv = AVATARS.find((a) => a.id === opts.avatar) ?? AVATARS[0];
  const charSummaryHtml = flow.playBranch === 'local'
    ? `<span class="mf-sum-avatars">${opts.sharedPlayers.slice(0, opts.sharedHumanCount).map((p) => pxPortrait(p.avatar, 30)).join('')}</span><strong>${opts.sharedHumanCount} jugadores${opts.sharedBotCount ? ` + ${opts.sharedBotCount} IA` : ''}</strong>`
    : `<span class="mf-sum-avatars">${pxPortrait(myAv.id, 38)}</span><strong>${esc(opts.name.trim() || myAv.name)}</strong>`;

  const launchLabel = flow.playBranch === 'online'
    ? (flow.onlineIntent === 'join' ? '¡Unirse a la sala!' : '¡Crear sala online!')
    : '¡A jugar!';

  return `
    <section class="mf-step mf-step-summary" aria-label="Resumen de partida">
      <div class="mf-summary-card">
        <div class="mf-step-heading">
          <h2>¡Todo listo!</h2>
          <p>Toca cualquier ficha si quieres cambiar algo antes de arrancar.</p>
        </div>

        <div class="mf-summary-chips">
          <button type="button" class="mf-sum-chip" data-mf-jump="mode" style="--stagger-i:0;">
            <span class="mf-sc-lbl">Modo</span>
            <span class="mf-sc-val">${pxIcon(flow.playBranch === 'online' ? 'globe' : flow.playBranch === 'local' ? 'users' : 'wheat', 24)}<strong>${esc(branchLabel)}</strong></span>
            <span class="mf-sc-edit">Cambiar</span>
          </button>

          <button type="button" class="mf-sum-chip" data-mf-jump="character" style="--stagger-i:1;">
            <span class="mf-sc-lbl">Personaje${flow.playBranch === 'local' ? 's' : ''}</span>
            <span class="mf-sc-val">${charSummaryHtml}</span>
            <span class="mf-sc-edit">Cambiar</span>
          </button>

          <button type="button" class="mf-sum-chip" data-mf-jump="map" style="--stagger-i:2; --map-accent:${mapDef.accent};">
            <span class="mf-sc-lbl">Mapa</span>
            <span class="mf-sc-val"><span class="mf-sum-map-dot" style="background:${mapDef.accent};"></span><strong>${esc(mapDef.funName)} <small class="mf-sum-sub">(${esc(mapDef.name)})</small></strong></span>
            <span class="mf-sc-edit">Cambiar</span>
          </button>

          <button type="button" class="mf-sum-chip" data-mf-jump="rules" style="--stagger-i:3;">
            <span class="mf-sc-lbl">Reglas</span>
            <span class="mf-sc-val">${pxIcon(getModeIconName(modeDef.id), 22)}<strong>${esc(modeDef.name)} · ${esc(roundsText)} · Pro ${proActive}</strong></span>
            <span class="mf-sc-edit">Cambiar</span>
          </button>
        </div>

        <button type="button" class="btn btn-primary mf-hero-launch" id="btn-mf-launch" ${opts.busy ? 'disabled' : ''}>
          ${pxIcon(flow.playBranch === 'online' ? 'globe' : 'wheat', 24)}
          <span>${esc(launchLabel)}</span>
        </button>
      </div>
    </section>
  `;
}

export function renderMenuFlowHtml(opts: MenuFlowOptions): string {
  const { flow } = opts;
  const activeBgMap: MapId = flow.step === 'map' ? flow.focusedMap : opts.map;
  const enterClass = flow.dir === 'forward'
    ? 'mf-enter-forward'
    : flow.dir === 'back'
      ? 'mf-enter-back'
      : flow.dir === 'jump'
        ? 'mf-enter-jump'
        : '';

  let stepHtml = '';
  switch (flow.step) {
    case 'title':
      stepHtml = renderTitleStep(opts);
      break;
    case 'mode':
      stepHtml = renderModeStep(opts);
      break;
    case 'character':
      stepHtml = renderCharacterStep(opts);
      break;
    case 'map':
      stepHtml = renderMapStep(opts);
      break;
    case 'rules':
      stepHtml = renderRulesStep(opts);
      break;
    case 'summary':
      stepHtml = renderSummaryStep(opts);
      break;
  }

  return `
    <div class="mf-viewport" data-mf-step="${flow.step}">
      ${renderMenuStageBackdropHtml(activeBgMap, flow.step)}
      ${renderTopBar(opts)}
      <main class="mf-stage-main ${enterClass}" id="mf-stage-main">
        ${stepHtml}
      </main>
      ${flow.confirmStampText ? `
        <div class="mf-confirm-stamp" role="status" aria-live="polite">
          <span>${esc(flow.confirmStampText)}</span>
          <div class="mf-burst-confetti" aria-hidden="true">
            ${Array.from({ length: 10 }, (_, i) => `<i style="--bi:${i};"></i>`).join('')}
          </div>
        </div>
      ` : ''}
    </div>
  `;
}
