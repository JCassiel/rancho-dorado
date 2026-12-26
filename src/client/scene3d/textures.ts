import * as THREE from 'three';
import { GROUP_META } from '../../shared/board';
import type { Tile } from '../../shared/types';
import { getTileIconName, pxIcon } from '../ui/pixelArt';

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

/**
 * Draws a crisp 16x16 pixel-art icon from pxIcon() synchronously onto Canvas2D.
 */
function drawPixelIconOnCanvas(
  ctx: CanvasRenderingContext2D,
  svgMarkup: string,
  cx: number,
  cy: number,
  drawSize: number,
): void {
  const unit = drawSize / 16;
  const x0 = cx - drawSize / 2;
  const y0 = cy - drawSize / 2;
  const rectRegex = /<rect\s+x="([^"]+)"\s+y="([^"]+)"\s+width="([^"]+)"\s+height="([^"]+)"\s+fill="([^"]+)"\/>/g;
  let match: RegExpExecArray | null;
  while ((match = rectRegex.exec(svgMarkup)) !== null) {
    const rx = Number(match[1]);
    const ry = Number(match[2]);
    const rw = Number(match[3]);
    const rh = Number(match[4]);
    const fill = match[5] === 'currentColor' ? '#4D2C16' : match[5];
    ctx.fillStyle = fill;
    ctx.fillRect(
      Math.round(x0 + rx * unit),
      Math.round(y0 + ry * unit),
      Math.ceil(rw * unit),
      Math.ceil(rh * unit),
    );
  }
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
    start: '#FFF1C2',
    jail: '#EBD6BB',
    rest: '#DCEFD6',
    go_to_jail: '#F8D4CC',
    chance: '#E3F0D5',
    community: '#FCE7CA',
    tax: '#F4DDD0',
    station: '#EAE1D2',
    utility: '#DAEBF2',
    property: '#FAF1DC',
  };

  ctx.fillStyle = bgColors[tile.type] ?? '#FAF1DC';
  ctx.fillRect(0, 0, size, size);

  // Subtle warm parchment dots
  ctx.fillStyle = 'rgba(138, 90, 50, 0.08)';
  for (let i = 0; i < 18; i++) {
    const px = ((tile.id * 37 + i * 53) % (size - 24)) + 12;
    const py = ((tile.id * 61 + i * 29) % (size - 24)) + 12;
    ctx.fillRect(px, py, 4, 4);
  }

  // Wood-toned inner frame
  ctx.strokeStyle = '#6B3E22';
  ctx.lineWidth = isCorner ? 11 : 8;
  ctx.strokeRect(7, 7, size - 14, size - 14);

  // Color group stripe at the top for properties
  let stripeHeight = 0;
  if (tile.group) {
    const meta = GROUP_META[tile.group];
    stripeHeight = Math.round(size * 0.22);
    ctx.fillStyle = meta.color;
    ctx.fillRect(11, 11, size - 22, stripeHeight);

    if (colorblind) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(11, 11, size - 22, stripeHeight);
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

    ctx.fillStyle = 'rgba(255,252,240,0.96)';
    ctx.font = `bold ${Math.round(size * 0.075)}px Fredoka, Nunito, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(meta.name.toUpperCase(), size / 2, 11 + stripeHeight / 2, size - 30);
  } else if (isCorner) {
    const cornerAccent: Record<string, string> = {
      start: '#D69412',
      jail: '#7A4E2D',
      rest: '#3F8B4F',
      go_to_jail: '#CC593D',
    };
    ctx.fillStyle = cornerAccent[tile.type] ?? '#8A5A32';
    ctx.fillRect(11, 11, size - 22, 48);
    ctx.fillStyle = '#FFFDF5';
    ctx.font = 'bold 25px Fredoka, Nunito, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const topLabel =
      tile.type === 'start'
        ? 'PLAZA DEL SOL'
        : tile.type === 'jail'
          ? 'LA POSADA'
          : tile.type === 'rest'
            ? 'LA FERIA'
            : 'SIESTA';
    ctx.fillText(topLabel, size / 2, 35);
    stripeHeight = 48;
  }

  // Crisp pixel-art tile illustration (zero system emojis)
  const iconY = isCorner ? size * 0.45 : stripeHeight > 0 ? size * 0.47 : size * 0.37;
  const iconDrawSize = Math.round(size * (isCorner ? 0.3 : 0.3));
  const iconName = getTileIconName(tile.id, tile.type);
  drawPixelIconOnCanvas(ctx, pxIcon(iconName, 16), size / 2, iconY, iconDrawSize);

  // Short name
  const nameY = isCorner ? size * 0.71 : size * 0.7;
  ctx.fillStyle = '#3C2212';
  ctx.font = `800 ${Math.round(size * (isCorner ? 0.11 : 0.105))}px Fredoka, Nunito, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tile.shortName, size / 2, nameY, size - 28);

  // Price or subtitle badge
  if (tile.price != null) {
    const bw = size * 0.56;
    const bh = size * 0.15;
    const bx = (size - bw) / 2;
    const by = size * 0.8;
    ctx.fillStyle = '#4D2C16';
    roundRect(ctx, bx, by, bw, bh, bh / 2);
    ctx.fill();
    ctx.fillStyle = '#FFE89E';
    ctx.font = `900 ${Math.round(size * 0.095)}px Nunito, system-ui, sans-serif`;
    ctx.fillText(`$${tile.price}`, size / 2, by + bh / 2 + 1);
  } else if (tile.taxAmount != null) {
    const bw = size * 0.56;
    const bh = size * 0.15;
    const bx = (size - bw) / 2;
    const by = size * 0.8;
    ctx.fillStyle = '#B8442C';
    roundRect(ctx, bx, by, bw, bh, bh / 2);
    ctx.fill();
    ctx.fillStyle = '#FFFDF5';
    ctx.font = `900 ${Math.round(size * 0.095)}px Nunito, system-ui, sans-serif`;
    ctx.fillText(`-$${tile.taxAmount}`, size / 2, by + bh / 2 + 1);
  } else if (tile.type === 'start') {
    const bw = size * 0.62;
    const bh = size * 0.13;
    const bx = (size - bw) / 2;
    const by = size * 0.81;
    ctx.fillStyle = '#3F8B4F';
    roundRect(ctx, bx, by, bw, bh, bh / 2);
    ctx.fill();
    ctx.fillStyle = '#FFFDF5';
    ctx.font = `900 ${Math.round(size * 0.085)}px Nunito, system-ui, sans-serif`;
    ctx.fillText('COBRA $200', size / 2, by + bh / 2 + 1);
  } else if (tile.type === 'chance' || tile.type === 'community') {
    ctx.fillStyle = '#6B3E22';
    ctx.font = `800 ${Math.round(size * 0.08)}px Fredoka, system-ui, sans-serif`;
    ctx.fillText('CARTA', size / 2, size * 0.86);
  }

  return finalizeTexture(canvas);
}

export function createDiceFaceTexture(value: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);

  ctx.fillStyle = '#FFF8E7';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#854F2B';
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
  ctx.fillStyle = value === 1 ? '#CC593D' : '#432411';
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

  ctx.strokeStyle = 'rgba(255,250,236,0.9)';
  ctx.lineWidth = 10;
  ctx.strokeRect(6, 6, 244, 148);

  ctx.fillStyle = 'rgba(255,250,236,0.95)';
  ctx.beginPath();
  ctx.arc(128, 80, 52, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = color;
  ctx.font = '900 56px Fredoka, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(initial.slice(0, 1).toUpperCase(), 112, 82);

  ctx.fillStyle = '#3C2212';
  ctx.font = '900 38px system-ui, sans-serif';
  ctx.fillText(symbol, 154, 82);

  return finalizeTexture(canvas);
}

export function createMortgageSignTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#432411';
  ctx.fillRect(0, 0, 256, 128);

  ctx.fillStyle = '#CC593D';
  roundRect(ctx, 10, 10, 236, 108, 18);
  ctx.fill();

  ctx.strokeStyle = '#FFE89E';
  ctx.lineWidth = 6;
  roundRect(ctx, 16, 16, 224, 96, 14);
  ctx.stroke();

  ctx.fillStyle = '#FFFDF5';
  ctx.font = '900 34px Fredoka, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('HIPOTECA', 128, 66);

  return finalizeTexture(canvas);
}
