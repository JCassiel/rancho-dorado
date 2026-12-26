import * as THREE from 'three';
import { GROUP_META } from '../../shared/board';
import type { Tile } from '../../shared/types';

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function createTileTexture(tile: Tile, colorblind = false): THREE.CanvasTexture {
  const isCorner =
    tile.type === 'start' ||
    tile.type === 'jail' ||
    tile.type === 'rest' ||
    tile.type === 'go_to_jail';
  const size = isCorner ? 384 : 256;
  const [canvas, ctx] = makeCanvas(size, size);

  const bgColors: Record<string, string> = {
    start: '#FFF3C4',
    jail: '#EAD9C7',
    rest: '#D9F0DB',
    go_to_jail: '#FAD6D6',
    chance: '#E3F2D4',
    community: '#FCEAD5',
    tax: '#F5E1D6',
    station: '#E8E3DC',
    utility: '#DCEEF5',
    property: '#FBF6EB',
  };

  ctx.fillStyle = bgColors[tile.type] ?? '#FBF6EB';
  ctx.fillRect(0, 0, size, size);

  // Subtle inner border
  ctx.strokeStyle = 'rgba(92, 62, 34, 0.25)';
  ctx.lineWidth = isCorner ? 10 : 7;
  ctx.strokeRect(8, 8, size - 16, size - 16);

  // Color group stripe at the top for properties
  let stripeHeight = 0;
  if (tile.group) {
    const meta = GROUP_META[tile.group];
    stripeHeight = Math.round(size * 0.22);
    ctx.fillStyle = meta.color;
    ctx.fillRect(10, 10, size - 20, stripeHeight);

    if (colorblind) {
      // High-contrast diagonal hatch pattern for colorblind accessibility
      ctx.save();
      ctx.beginPath();
      ctx.rect(10, 10, size - 20, stripeHeight);
      ctx.clip();
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 4;
      const idx = Object.keys(GROUP_META).indexOf(tile.group);
      const step = 18;
      for (let x = -size; x < size * 2; x += step) {
        ctx.beginPath();
        if (idx % 2 === 0) {
          ctx.moveTo(x, 0);
          ctx.lineTo(x + stripeHeight, stripeHeight + 10);
        } else {
          ctx.moveTo(x, stripeHeight + 10);
          ctx.lineTo(x + stripeHeight, 0);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // Group initial badge on stripe
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = `bold ${Math.round(size * 0.085)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(meta.name.toUpperCase(), size / 2, 10 + stripeHeight / 2);
  } else if (isCorner) {
    const cornerAccent: Record<string, string> = {
      start: '#D69E0E',
      jail: '#7A5434',
      rest: '#3A8F49',
      go_to_jail: '#C84747',
    };
    ctx.fillStyle = cornerAccent[tile.type] ?? '#8A5A32';
    ctx.fillRect(10, 10, size - 20, 46);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const topLabel =
      tile.type === 'start'
        ? 'PLAZA DEL SOL'
        : tile.type === 'jail'
          ? 'VISITA / CORRAL'
          : tile.type === 'rest'
            ? 'DESCANSO'
            : '¡ATENCIÓN!';
    ctx.fillText(topLabel, size / 2, 33);
    stripeHeight = 46;
  }

  // Big icon
  const iconY = isCorner ? size * 0.46 : stripeHeight > 0 ? size * 0.47 : size * 0.38;
  ctx.font = `${Math.round(size * (isCorner ? 0.28 : 0.26))}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tile.icon, size / 2, iconY);

  // Short name
  const nameY = isCorner ? size * 0.72 : size * 0.7;
  ctx.fillStyle = '#3B2816';
  ctx.font = `800 ${Math.round(size * (isCorner ? 0.115 : 0.105))}px system-ui, -apple-system, sans-serif`;
  ctx.fillText(tile.shortName, size / 2, nameY, size - 28);

  // Price or subtitle badge
  if (tile.price != null) {
    const bw = size * 0.56;
    const bh = size * 0.15;
    const bx = (size - bw) / 2;
    const by = size * 0.8;
    ctx.fillStyle = '#3B2816';
    roundRect(ctx, bx, by, bw, bh, bh / 2);
    ctx.fill();
    ctx.fillStyle = '#FFE89E';
    ctx.font = `900 ${Math.round(size * 0.095)}px system-ui, sans-serif`;
    ctx.fillText(`$${tile.price}`, size / 2, by + bh / 2 + 1);
  } else if (tile.taxAmount != null) {
    const bw = size * 0.56;
    const bh = size * 0.15;
    const bx = (size - bw) / 2;
    const by = size * 0.8;
    ctx.fillStyle = '#A83838';
    roundRect(ctx, bx, by, bw, bh, bh / 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 ${Math.round(size * 0.095)}px system-ui, sans-serif`;
    ctx.fillText(`-$${tile.taxAmount}`, size / 2, by + bh / 2 + 1);
  } else if (tile.type === 'start') {
    const bw = size * 0.62;
    const bh = size * 0.13;
    const bx = (size - bw) / 2;
    const by = size * 0.81;
    ctx.fillStyle = '#2E7D32';
    roundRect(ctx, bx, by, bw, bh, bh / 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 ${Math.round(size * 0.085)}px system-ui, sans-serif`;
    ctx.fillText('COBRA $200', size / 2, by + bh / 2 + 1);
  } else if (tile.type === 'chance' || tile.type === 'community') {
    ctx.fillStyle = '#6A533D';
    ctx.font = `700 ${Math.round(size * 0.078)}px system-ui, sans-serif`;
    ctx.fillText('CARTA', size / 2, size * 0.86);
  }

  return finalizeTexture(canvas);
}

export function createDiceFaceTexture(value: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);

  // Cream wood-ivory face
  ctx.fillStyle = '#FFF9EC';
  ctx.fillRect(0, 0, size, size);

  // Rounded inner border
  ctx.strokeStyle = '#C9A87C';
  ctx.lineWidth = 14;
  roundRect(ctx, 10, 10, size - 20, size - 20, 32);
  ctx.stroke();

  const p = {
    tl: [68, 68],
    tr: [188, 68],
    ml: [68, 128],
    mc: [128, 128],
    mr: [188, 128],
    bl: [68, 188],
    br: [188, 188],
  } as const;

  const maps: Record<number, readonly (readonly [number, number])[]> = {
    1: [p.mc],
    2: [p.tl, p.br],
    3: [p.tl, p.mc, p.br],
    4: [p.tl, p.tr, p.bl, p.br],
    5: [p.tl, p.tr, p.mc, p.bl, p.br],
    6: [p.tl, p.tr, p.ml, p.mr, p.bl, p.br],
  };

  const pips = maps[value] ?? maps[1];
  ctx.fillStyle = value === 1 ? '#C84747' : '#3B2816';
  for (const [x, y] of pips) {
    ctx.beginPath();
    ctx.arc(x, y, value === 1 ? 26 : 21, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas);
}

export function createFlagTexture(
  color: string,
  initial: string,
  symbol: string,
  colorblind = false,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 160);

  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 256, 160);

  if (colorblind) {
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 10;
    for (let x = -160; x < 360; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 80, 160);
      ctx.stroke();
    }
  }

  // White border
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 10;
  ctx.strokeRect(6, 6, 244, 148);

  // Center badge
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(128, 80, 52, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = color;
  ctx.font = '900 56px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(initial.slice(0, 1).toUpperCase(), 112, 82);

  ctx.fillStyle = '#2A1D12';
  ctx.font = '900 38px system-ui, sans-serif';
  ctx.fillText(symbol, 154, 82);

  return finalizeTexture(canvas);
}

export function createMortgageSignTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#3B2816';
  ctx.fillRect(0, 0, 256, 128);

  ctx.fillStyle = '#C84747';
  roundRect(ctx, 10, 10, 236, 108, 18);
  ctx.fill();

  ctx.strokeStyle = '#FFE89E';
  ctx.lineWidth = 6;
  roundRect(ctx, 16, 16, 224, 96, 14);
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('HIPOTECA', 128, 66);

  return finalizeTexture(canvas);
}
