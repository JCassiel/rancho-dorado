import { pxIcon, type PixelIconName } from './pixelArt';

export interface TutorialStep {
  icon: PixelIconName;
  title: string;
  body: string;
  tip: string;
}

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    icon: 'sunflower',
    title: 'Bienvenido al Pueblo en 3D',
    body: 'Arrastra con un dedo para girar la cámara alrededor del valle y pellizca (o usa la rueda) para acercar. Toca cualquier casilla para consultar sus rentas y mejoras.',
    tip: 'Por defecto verás el tablero completo. Puedes cambiar la cámara desde el botón de cámara o en Ajustes.',
  },
  {
    icon: 'dice',
    title: 'Dados, SALIDA y Fincas',
    body: 'Tira 2 dados para avanzar casilla por casilla. Al pasar o caer en Plaza del Gallo cobras $200. Si caes en una finca libre puedes comprarla o abrir una subasta rápida.',
    tip: 'Si sacas dobles, vuelves a tirar. Tres dobles seguidos te mandan a la Posada del Descanso.',
  },
  {
    icon: 'barn',
    title: 'Mejoras 3D, Trueques y Dueños',
    body: 'Al reunir todas las casillas del mismo color mejoras tus fincas en 3D: Semillas, Cultivo, Granero, Granero+Silo, Casa Rural y Finca Completa.',
    tip: 'Cada finca comprada muestra la bandera y símbolo de su dueño directamente sobre el tablero.',
  },
  {
    icon: 'trophy',
    title: 'Modos, Clima y Logros',
    body: 'Juega Solo vs Vecinos IA, Clásico, Rápido, Cooperativo, Por Equipos, Fiesta del Valle, Desafío Diario o crea una sala privada en línea con código.',
    tip: 'Activa el sonido para escuchar la melodía original del pueblo que cambia con cada estación.',
  },
];

export function renderTutorialHtml(stepIndex: number): string {
  const safe = Math.max(0, Math.min(TUTORIAL_STEPS.length - 1, stepIndex));
  const step = TUTORIAL_STEPS[safe];
  const isLast = safe === TUTORIAL_STEPS.length - 1;
  return `
    <div class="tutorial-showcase">
      <div class="tut-badge">${pxIcon(step.icon, 44)}</div>
      <h3 class="tut-title">${step.title}</h3>
      <p class="tut-body">${step.body}</p>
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
