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
    body: 'Arrastra para explorar el tablero y pellizca o usa + / − para acercar. Pulsa «Paseo» para seguir a tu personaje en tercera persona. Toca cualquier casilla para consultar precios, rentas y dueño.',
    tip: 'Pulsa «Centrar» para ver las 40 casillas cuadradas completas de un vistazo.',
    timeHint: 'Paso 1/5 · 10 s',
  },
  {
    icon: 'coin',
    title: '2 · La Banca, billetes y Salida',
    body: 'Empiezas con billetes de soles ($1500 clásico) administrados por La Banca. Al pasar por Salida cobras $200. Al caer en una propiedad libre puedes comprarla o abrir una subasta de 15 segundos.',
    tip: 'Toca tu saldo arriba en cualquier momento para ver tus billetes, tu Patrimonio y las piezas de La Banca.',
    timeHint: 'Paso 2/5 · 12 s',
  },
  {
    icon: 'jail',
    title: '3 · Cárcel: visita vs preso',
    body: 'Al caer de paso en la casilla 10 estás solo de visita (sin castigo). Si te envían por «Ve a la Cárcel», carta o 3 dobles seguidos, ves barrotes 3D y eliges cómo salir (máximo 3 intentos):',
    tip: 'Al 3er intento fallido pagas la fianza y avanzas esa tirada automáticamente.',
    timeHint: 'Paso 3/5 · 15 s',
    interactive: 'jail',
  },
  {
    icon: 'barn',
    title: '4 · Regiones, mejoras e Hipoteca',
    body: 'Completa una región de color para duplicar la renta base y construir parejo hasta Hacienda/Plaza. Hipotecar entrega 50% en efectivo ($0 de renta mientras dure); levantarla cuesta +10% de interés.',
    tip: 'Antes de hipotecar debes vender las mejoras de esa región. En Valle cada nivel suma cosecha; en Barrio cada 3 compras dan +$75.',
    timeHint: 'Paso 4/5 · 13 s',
    interactive: 'upgrade',
  },
  {
    icon: 'trophy',
    title: '5 · Trueques, eventos y temas',
    body: 'Negocia escrituras o Cartas de Libertad con contraofertas. Activa Eventos del Valle (feria, lluvia, cosecha) y reloj por turno opcional. Gana semillas para desbloquear dados, personajes y temas 3D.',
    tip: 'Guarda o mueve tu progreso desde «Vitrina y dados → Respaldo» (código RB1-…).',
    timeHint: 'Paso 5/5 · 10 s',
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
            <p class="tut-demo-out tabular">Ejemplo (Arroyo del Martín Pescador) · Nivel ${upgradeLvl}: <strong>$${rentSample} de renta</strong>${upgradeLvl === 0 ? ' (×2 con región completa · Hipoteca $50)' : upgradeLvl === 5 ? ' (¡Finca Completa!)' : ''}</p>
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
