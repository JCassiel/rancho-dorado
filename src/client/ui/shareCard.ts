import { MODE_DESCRIPTIONS } from '../../shared/content';
import { calculateNetWorth } from '../../shared/engine';
import type { GameState } from '../../shared/types';
import { pxIcon, type PixelIconName } from './pixelArt';

export interface MatchHighlight {
  id: string;
  icon: PixelIconName;
  kicker: string;
  title: string;
  subtitle: string;
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function extractMatchHighlights(state: GameState): MatchHighlight[] {
  const ranked = [...state.players].sort(
    (a, b) => calculateNetWorth(state, b.id) - calculateNetWorth(state, a.id),
  );
  const winner = state.players.find((p) => p.id === state.winnerId) ?? ranked[0];
  const modeMeta = MODE_DESCRIPTIONS.find((m) => m.id === state.config.mode) ?? MODE_DESCRIPTIONS[0];
  const out: MatchHighlight[] = [];

  if (winner) {
    const worth = calculateNetWorth(state, winner.id);
    out.push({
      id: 'winner',
      icon: 'trophy',
      kicker: 'Campeón',
      title: `${winner.name} · $${worth}`,
      subtitle: `${modeMeta.name} · Ronda ${state.roundNumber}`,
    });
  }

  const m = state.moments;
  if (m?.biggestPurchase) {
    out.push({
      id: 'purchase',
      icon: 'coin',
      kicker: 'Compra clave',
      title: `${m.biggestPurchase.tileName} · $${m.biggestPurchase.amount}`,
      subtitle: m.biggestPurchase.playerName,
    });
  }
  if (m?.biggestRent) {
    out.push({
      id: 'rent',
      icon: 'star',
      kicker: 'Renta récord',
      title: `$${m.biggestRent.amount} en ${m.biggestRent.tileName}`,
      subtitle: `${m.biggestRent.payerName} → ${m.biggestRent.ownerName}`,
    });
  }
  if (m?.biggestComeback && m.biggestComeback.recovery > 0) {
    out.push({
      id: 'comeback',
      icon: 'sparkle',
      kicker: 'Mayor remontada',
      title: `+$${m.biggestComeback.recovery}`,
      subtitle: `${m.biggestComeback.playerName} (mín. $${m.biggestComeback.lowMoney})`,
    });
  }

  const topBuilder = [...ranked].sort((a, b) => b.stats.buildsDone - a.stats.buildsDone)[0];
  if (topBuilder && topBuilder.stats.buildsDone > 0) {
    out.push({
      id: 'builder',
      icon: 'barn',
      kicker: 'Gran constructor',
      title: `${topBuilder.stats.buildsDone} obra${topBuilder.stats.buildsDone === 1 ? '' : 's'}`,
      subtitle: topBuilder.name,
    });
  }

  return out.slice(0, 4);
}

export function renderHighlightReelHtml(highlights: MatchHighlight[], activeIdx = 0): string {
  if (!highlights.length) return '';
  const safe = ((activeIdx % highlights.length) + highlights.length) % highlights.length;
  const current = highlights[safe];
  return `
    <section class="hl-reel" aria-label="Resumen animado de highlights" data-hl-count="${highlights.length}" data-hl-index="${safe}">
      <div class="hl-slide" key="${current.id}">
        <span class="hl-icon">${pxIcon(current.icon, 24)}</span>
        <div class="hl-copy">
          <small>${esc(current.kicker)}</small>
          <strong>${esc(current.title)}</strong>
          <span>${esc(current.subtitle)}</span>
        </div>
      </div>
      ${
        highlights.length > 1
          ? `<div class="hl-controls">
              <button type="button" class="btn btn-parchment btn-compact hl-prev" aria-label="Highlight anterior">‹</button>
              <div class="hl-dots" role="tablist" aria-label="Highlights">
                ${highlights
                  .map(
                    (h, i) =>
                      `<button type="button" class="hl-dot ${i === safe ? 'is-active' : ''}" data-hl-idx="${i}" aria-label="${esc(h.kicker)}" aria-selected="${i === safe}"></button>`,
                  )
                  .join('')}
              </div>
              <button type="button" class="btn btn-parchment btn-compact hl-next" aria-label="Siguiente highlight">›</button>
            </div>`
          : ''
      }
    </section>
  `;
}

export async function renderShareCardPng(state: GameState): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 420;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createLinearGradient(0, 0, 720, 420);
  grad.addColorStop(0, '#4f2c14');
  grad.addColorStop(0.55, '#7c4821');
  grad.addColorStop(1, '#2b4f34');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 720, 420);

  // Cream frame
  ctx.fillStyle = '#fff6df';
  ctx.strokeStyle = '#d9a441';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(22, 22, 676, 376, 22);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#5c341b';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('Monopolio Bravío', 48, 70);

  const ranked = [...state.players].sort(
    (a, b) => calculateNetWorth(state, b.id) - calculateNetWorth(state, a.id),
  );
  const winner = state.players.find((p) => p.id === state.winnerId) ?? ranked[0];
  const modeMeta = MODE_DESCRIPTIONS.find((m) => m.id === state.config.mode) ?? MODE_DESCRIPTIONS[0];

  ctx.fillStyle = '#b76e14';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText(`${modeMeta.name.toUpperCase()} · RONDA ${state.roundNumber}`, 48, 98);

  if (winner) {
    ctx.fillStyle = '#2d1a0d';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(`🏆 ${winner.name}`, 48, 152);
    ctx.fillStyle = '#2f7d41';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(`Patrimonio final: $${calculateNetWorth(state, winner.id)}`, 48, 186);
  }

  const highlights = extractMatchHighlights(state).slice(0, 3);
  highlights.forEach((h, i) => {
    const x = 48 + i * 214;
    const y = 216;
    ctx.fillStyle = '#f6e7c4';
    ctx.strokeStyle = '#c89b54';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, 198, 112, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#8b572a';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(h.kicker.toUpperCase(), x + 14, y + 28);
    ctx.fillStyle = '#2d1a0d';
    ctx.font = 'bold 13.5px sans-serif';
    ctx.fillText(h.title.slice(0, 27), x + 12, y + 58);
    ctx.fillStyle = '#5c4028';
    ctx.font = '12.5px sans-serif';
    ctx.fillText(h.subtitle.slice(0, 28), x + 12, y + 86);
  });

  ctx.fillStyle = '#7c5333';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('Juega en monopolio.cassielrom.com', 48, 366);

  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png'));
}
