import { pxIcon, type PixelIconName } from './pixelArt';

export interface CoachStep {
  id: 'roll' | 'buy' | 'build' | 'trade' | 'goal';
  icon: PixelIconName;
  title: string;
  body: string;
  targetSelector: string;
  timeHint: string;
}

export const COACH_STEPS: readonly CoachStep[] = [
  {
    id: 'roll',
    icon: 'dice',
    title: '1 · Tira los dados',
    body: 'Pulsa Tirar dados para avanzar por el tablero. Al pasar por Salida cobras $200.',
    targetSelector: '#btn-roll, .action-dock, .hud-bottom-dock',
    timeHint: 'Paso 1/5 · ~10 s',
  },
  {
    id: 'buy',
    icon: 'coin',
    title: '2 · Compra o subasta',
    body: 'Cuando caigas en una propiedad libre, cómprala para cobrar renta o déjala ir a subasta.',
    targetSelector: '.action-parchment, .hud-bottom-dock, #hud-layer',
    timeHint: 'Paso 2/5 · ~12 s',
  },
  {
    id: 'build',
    icon: 'barn',
    title: '3 · Construye casas y hotel',
    body: 'Abre Locales al completar una región para construir casas (1–4) y luego hotel.',
    targetSelector: '[data-dock="props"], #btn-props, .dock-nav-btn',
    timeHint: 'Paso 3/5 · ~12 s',
  },
  {
    id: 'trade',
    icon: 'trade',
    title: '4 · Trueque inteligente',
    body: 'Negocia escrituras con semáforo de justicia (Justo / Aceptable / Riesgoso) y contraoferta en 1 toque.',
    targetSelector: '[data-dock="trade"], #btn-trade, .dock-nav-btn',
    timeHint: 'Paso 4/5 · ~14 s',
  },
  {
    id: 'goal',
    icon: 'trophy',
    title: '5 · Objetivo y victoria',
    body: 'Suma más patrimonio que tus rivales al cierre de rondas o sé el último vecino en pie. Puedes repetir esta guía en Ajustes.',
    targetSelector: '.hud-money-pill, .hud-top-bar, #hud-layer',
    timeHint: 'Paso 5/5 · ~12 s',
  },
] as const;

export function shouldAutoStartCoach(
  profile: { coachDone?: boolean },
  isLocal: boolean,
): boolean {
  return isLocal && !profile.coachDone;
}

export function advanceCoachStep(current: number): { next: number; done: boolean } {
  const safe = Math.max(0, Math.min(COACH_STEPS.length - 1, Math.floor(current)));
  if (safe >= COACH_STEPS.length - 1) {
    return { next: COACH_STEPS.length - 1, done: true };
  }
  return { next: safe + 1, done: false };
}

export interface RectLike {
  left: number;
  top: number;
  width: number;
  height: number;
}

export function renderCoachOverlayHtml(
  stepIndex: number,
  targetRect: RectLike | null,
  viewportW = 390,
  viewportH = 844,
): string {
  const safe = Math.max(0, Math.min(COACH_STEPS.length - 1, Math.floor(stepIndex)));
  const step = COACH_STEPS[safe];
  const isLast = safe === COACH_STEPS.length - 1;
  const pct = Math.round(((safe + 1) / COACH_STEPS.length) * 100);

  const cardW = Math.min(340, Math.max(260, viewportW - 24));
  let cardTop = Math.round(viewportH * 0.24);
  let spotStyle = 'display:none;';

  if (targetRect && targetRect.width > 8 && targetRect.height > 8 && targetRect.height < viewportH * 0.85) {
    const pad = 6;
    const sx = Math.max(4, Math.round(targetRect.left - pad));
    const sy = Math.max(4, Math.round(targetRect.top - pad));
    const sw = Math.min(viewportW - sx - 4, Math.round(targetRect.width + pad * 2));
    const sh = Math.min(viewportH - sy - 4, Math.round(targetRect.height + pad * 2));
    spotStyle = `left:${sx}px;top:${sy}px;width:${sw}px;height:${sh}px;`;

    // Place card above target if target is in bottom half, else below target
    if (sy + sh / 2 > viewportH * 0.52) {
      cardTop = Math.max(16, sy - 196);
    } else {
      cardTop = Math.min(viewportH - 210, sy + sh + 14);
    }
  }

  return `
    <div class="coach-spotlight" style="${spotStyle}" aria-hidden="true"></div>
    <div class="coach-card" role="dialog" aria-live="polite" aria-label="Tutorial interactivo paso ${safe + 1} de ${COACH_STEPS.length}" style="width:${cardW}px;top:${cardTop}px;">
      <div class="coach-head">
        <span class="coach-badge">${pxIcon(step.icon, 16)} ${step.title}</span>
        <small class="tabular">${step.timeHint}</small>
      </div>
      <div class="coach-progress" aria-hidden="true"><div class="coach-progress-fill" style="width:${pct}%"></div></div>
      <p class="coach-body">${step.body}</p>
      <div class="coach-actions">
        ${
          safe > 0
            ? `<button type="button" class="btn btn-parchment btn-compact" id="btn-coach-prev">Anterior</button>`
            : `<button type="button" class="btn btn-parchment btn-compact" id="btn-coach-skip">Saltar</button>`
        }
        ${safe > 0 ? `<button type="button" class="btn btn-parchment btn-compact" id="btn-coach-skip">Saltar</button>` : ''}
        <button type="button" class="btn btn-primary btn-compact" id="btn-coach-next">${isLast ? '¡Listo!' : 'Siguiente →'}</button>
      </div>
    </div>
  `;
}
