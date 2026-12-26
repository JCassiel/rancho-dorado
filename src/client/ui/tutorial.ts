export interface TutorialStep {
  icon: string;
  title: string;
  body: string;
  tip: string;
}

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    icon: '🌻',
    title: '¡Bienvenido al Pueblo en 3D!',
    body: 'Arrastra con un dedo para girar la cámara alrededor del valle y pellizca (o usa la rueda) para acercar. Toca cualquier casilla para ver sus detalles, dueño y rentas.',
    tip: 'Usa los botones de cámara arriba a la derecha para alternar entre Seguimiento, Vista General y Cenital.',
  },
  {
    icon: '🎲',
    title: 'Dados, SALIDA y Propiedades',
    body: 'Tira 2 dados para avanzar casilla por casilla. Cada vez que pases o caigas en Plaza del Valle cobras $200 con celebración. Si caes en una propiedad libre puedes comprarla o mandarla a subasta.',
    tip: 'Si sacas dobles, ¡vuelves a tirar! Pero 3 dobles seguidos te mandan a Reposo en Clínica (2:00 AM).',
  },
  {
    icon: '🏡',
    title: 'Mejoras, Trueques y Dueños',
    body: 'Cuando reúnas todas las casillas del mismo color podrás mejorar tus fincas en 3D: Semillas → Cultivo → Granero → Granero+Silo → Casa Rural → Finca Completa. También puedes proponer trueques con otros vecinos.',
    tip: 'Cada propiedad comprada muestra la bandera, color y símbolo accesible de su dueño directamente sobre el tablero.',
  },
  {
    icon: '🏆',
    title: 'Modos, Clima y Logros',
    body: 'Juega Solo vs Bots, Clásico, Rápido, Cooperativo, Por Equipos, Fiesta (con estaciones y festivales que cambian rentas), Desafío Diario o Multijugador en línea con código.',
    tip: 'Revisa tus Logros y Misiones Diarias para subir de nivel de granjero y escuchar música cozy en cada estación.',
  },
];

export function renderTutorialHtml(stepIndex: number): string {
  const safe = Math.max(0, Math.min(TUTORIAL_STEPS.length - 1, stepIndex));
  const step = TUTORIAL_STEPS[safe];
  const isLast = safe === TUTORIAL_STEPS.length - 1;
  return `
    <div style="display:flex;flex-direction:column;gap:14px;text-align:center;">
      <div style="font-size:3rem;line-height:1;">${step.icon}</div>
      <div style="font-family:var(--font-display);font-size:1.35rem;color:var(--wood);">${step.title}</div>
      <p style="margin:0;font-size:1rem;font-weight:700;line-height:1.45;">${step.body}</p>
      <div style="background:var(--gold-soft);border:2px solid var(--gold);border-radius:14px;padding:10px 12px;font-size:0.9rem;font-weight:800;color:var(--wood);">
        💡 ${step.tip}
      </div>
      <div style="display:flex;justify-content:center;gap:6px;">
        ${TUTORIAL_STEPS.map(
          (_, i) =>
            `<span style="width:${i === safe ? '22px' : '8px'};height:8px;border-radius:999px;background:${i === safe ? 'var(--meadow)' : 'var(--oat-deep)'};transition:all 0.2s;"></span>`,
        ).join('')}
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        ${safe > 0 ? `<button class="btn btn-soft btn-sm" id="btn-tut-prev">← Anterior</button>` : `<button class="btn btn-soft btn-sm" id="btn-tut-skip">Saltar</button>`}
        <button class="btn btn-primary btn-sm" id="btn-tut-next">${isLast ? '¡A jugar!' : 'Siguiente →'}</button>
      </div>
    </div>
  `;
}
