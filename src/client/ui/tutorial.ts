import { pxIcon, type PixelIconName } from './pixelArt';

export interface TutorialStep {
  icon: PixelIconName;
  title: string;
  body: string;
  tip: string;
  timeHint: string;
  interactive?: 'jail' | 'upgrade';
}

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    icon: 'sunflower',
    title: '1 · Tablero 3D y cámara',
    body: 'Arrastra para girar el tablero y pellizca o usa + / − para acercar. Pulsa «Paseo» para seguir a tu personaje en tercera persona. Toca cualquier casilla para ver rentas y dueño.',
    tip: 'Por defecto ves las 40 casillas cuadradas completas para leer todo el tablero de un vistazo.',
    timeHint: '10 s',
  },
  {
    icon: 'dice',
    title: '2 · Turno, Salida y compra',
    body: 'Tira 2 dados. Al pasar por Salida cobras $200. Al caer en una propiedad libre puedes comprarla o abrir una subasta rápida de 15 segundos.',
    tip: 'Si sacas dobles, vuelves a tirar. Tres dobles seguidos te mandan directo a la Cárcel.',
    timeHint: '12 s',
  },
  {
    icon: 'jail',
    title: '3 · Cárcel: visita vs preso',
    body: 'Al caer de paso en la casilla 10 estás solo de visita (sin castigo). Si te envían por «Ve a la Cárcel», carta o 3 dobles, elige cómo salir:',
    tip: 'En la Cárcel ves barrotes alrededor de tu ficha para distinguirla de una visita normal.',
    timeHint: '15 s',
    interactive: 'jail',
  },
  {
    icon: 'barn',
    title: '4 · Grupos, mejoras e hipotecas',
    body: 'Reúne un grupo de color completo para duplicar rentas y construir de forma pareja hasta Hacienda. Si te falta efectivo, vende mejoras o hipoteca antes de quebrar.',
    tip: 'Las piezas del banco son finitas (32 casas y 12 haciendas) si activas la regla clásica.',
    timeHint: '13 s',
    interactive: 'upgrade',
  },
  {
    icon: 'trophy',
    title: '5 · Trueques, progreso y recompensas',
    body: 'Negocia escrituras o Cartas de Libertad con contraofertas. Cada compra, obra, fuga de Cárcel y victoria suma XP, semillas y misiones para desbloquear dados, marcos, efectos, temas y personajes.',
    tip: 'Guarda o transfiere tu progreso de invitado desde «Vitrina y dados → Respaldo».',
    timeHint: '10 s',
  },
];

const JAIL_DEMO: Record<string, string> = {
  doubles: 'Tira los dados: si sacas dobles (ej. 4 y 4) escapas gratis y avanzas esa tirada.',
  bail: 'Paga la fianza ($50 o la definida en sala) antes de tirar y avanza normalmente.',
  card: 'Usa una Carta de Libertad (o cómprala en un trueque) para salir sin pagar.',
};

export function renderTutorialHtml(stepIndex: number, jailDemo = 'doubles', upgradeLvl = 0): string {
  const safe = Math.max(0, Math.min(TUTORIAL_STEPS.length - 1, stepIndex));
  const step = TUTORIAL_STEPS[safe];
  const isLast = safe === TUTORIAL_STEPS.length - 1;
  const pct = Math.round(((safe + 1) / TUTORIAL_STEPS.length) * 100);
  const rentSample = [12, 36, 90, 195, 300, 450][Math.min(5, Math.max(0, upgradeLvl))];

  const demoHtml =
    step.interactive === 'jail'
      ? `<div class="tut-interactive">
          <div class="tut-demo-tabs">
            <button type="button" class="btn btn-compact ${jailDemo === 'doubles' ? 'btn-primary' : 'btn-parchment'}" data-tut-jail="doubles">${pxIcon('dice', 14)} Dobles</button>
            <button type="button" class="btn btn-compact ${jailDemo === 'bail' ? 'btn-primary' : 'btn-parchment'}" data-tut-jail="bail">${pxIcon('coin', 14)} Fianza</button>
            <button type="button" class="btn btn-compact ${jailDemo === 'card' ? 'btn-primary' : 'btn-parchment'}" data-tut-jail="card">${pxIcon('key', 14)} Carta</button>
          </div>
          <p class="tut-demo-out">${JAIL_DEMO[jailDemo] ?? JAIL_DEMO.doubles}</p>
        </div>`
      : step.interactive === 'upgrade'
        ? `<div class="tut-interactive">
            <div class="tut-demo-tabs">
              ${[0, 1, 2, 3, 4, 5].map((lv) => `<button type="button" class="btn btn-compact ${upgradeLvl === lv ? 'btn-primary' : 'btn-parchment'}" data-tut-lvl="${lv}">N${lv}</button>`).join('')}
            </div>
            <p class="tut-demo-out tabular">Ejemplo (Arroyo del Martín Pescador) · Nivel ${upgradeLvl}: <strong>$${rentSample} de renta</strong>${upgradeLvl === 0 ? ' (×2 con grupo completo)' : upgradeLvl === 5 ? ' (¡Finca Completa!)' : ''}</p>
          </div>`
        : '';

  return `
    <div class="tutorial-showcase">
      <div class="tut-meta-row"><span>Guía rápida · 60 s</span><span class="tabular">${step.timeHint}</span></div>
      <div class="ach-overall-bar"><div class="ach-overall-fill" style="width:${pct}%;"></div></div>
      <div class="tut-badge">${pxIcon(step.icon, 42)}</div>
      <h3 class="tut-title">${step.title}</h3>
      <p class="tut-body">${step.body}</p>
      ${demoHtml}
      <div class="tut-tip">
        ${pxIcon('lamp', 18)}
        <span>${step.tip}</span>
      </div>
      <div class="tut-dots">
        ${TUTORIAL_STEPS.map(
          (_, i) => `<span class="tut-dot ${i === safe ? 'active' : ''}"></span>`,
        ).join('')}
      </div>
      <div class="two-col-actions">
        ${
          safe > 0
            ? `<button type="button" class="btn btn-parchment" id="btn-tut-prev">${pxIcon('arrowLeft', 16)} Anterior</button>`
            : `<button type="button" class="btn btn-parchment" id="btn-tut-skip">Saltar</button>`
        }
        <button type="button" class="btn btn-primary" id="btn-tut-next">
          <span>${isLast ? 'A jugar' : 'Siguiente'}</span>
          ${isLast ? pxIcon('check', 16) : pxIcon('arrowRight', 16)}
        </button>
      </div>
    </div>
  `;
}
