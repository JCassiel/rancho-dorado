import * as THREE from 'three';
import { GROUP_META, GROUP_MARK } from '../../shared/board';
import type { Tile } from '../../shared/types';
import { getTileIconName, pxIcon } from '../ui/pixelArt';

export type TileCardOrientation = 'vertical' | 'horizontal-left' | 'horizontal-right' | 'corner';
export type TileHighlightKind = 'none' | 'active' | 'destination' | 'selected' | 'pending';

export interface TileCardVisualState {
  occupied?:boolean;
  overview?:boolean;
  ownerName: string | null;
  ownerColor: string | null;
  ownerSymbol: string | null;
  level: number;
  mortgaged: boolean;
  colorblind: boolean;
  orientation: TileCardOrientation;
  highlighted?: TileHighlightKind;
}

export interface CenterEventDisplay {
  tag: string;
  title: string;
  detail: string;
  accentColor: string;
  badgeColor: string;
  badgeTextColor?: string;
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(canvas: HTMLCanvasElement, maxAnisotropy = 8): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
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
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export function getContrastTextColor(hex: string): string {
  const cleaned = hex.replace('#', '').trim();
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return '#FFFDF7';
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const lum = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return lum > 0.21 ? '#2B1508' : '#FFFDF7';
}


function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number,
  baseFontPx: number,
  minFontPx: number,
  fontWeight: string,
  fontFamily = 'Fredoka, Nunito, system-ui, sans-serif',
  fillColor = '#2B1508',
): void {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return;

  const wrapAtSize = (px: number): string[] => {
    ctx.font = `${fontWeight} ${px}px ${fontFamily}`;
    const lines: string[] = [];
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth || !current) {
        current = candidate;
      } else {
        lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
    return lines;
  };

  let chosenPx = baseFontPx;
  let lines = wrapAtSize(chosenPx);
  while (chosenPx > minFontPx) {
    ctx.font = `${fontWeight} ${chosenPx}px ${fontFamily}`;
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
    if (lines.length <= maxLines && widest <= maxWidth) break;
    chosenPx -= 2;
    lines = wrapAtSize(chosenPx);
  }

  // Never clip — compress line count slightly if still over maxLines
  if (lines.length > maxLines) {
    const merged = [
      ...lines.slice(0, maxLines - 1),
      lines.slice(maxLines - 1).join(' '),
    ];
    lines = merged;
  }

  ctx.fillStyle = fillColor;
  ctx.font = `${fontWeight} ${chosenPx}px ${fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const scaledLineHeight = lineHeight * (chosenPx / baseFontPx);
  const totalH = (lines.length - 1) * scaledLineHeight;
  lines.forEach((line, idx) => {
    const ly = cy - totalH / 2 + idx * scaledLineHeight;
    ctx.fillText(line, cx, ly, maxWidth);
  });
}

function drawColorblindStripes(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  groupIndex: number,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.42)';
  ctx.lineWidth = 6;
  const step = 26;
  for (let px = x - h; px < x + w + h; px += step) {
    ctx.beginPath();
    if (groupIndex % 2 === 0) {
      ctx.moveTo(px, y);
      ctx.lineTo(px + h, y + h);
    } else {
      ctx.moveTo(px + h, y);
      ctx.lineTo(px, y + h);
    }
    ctx.stroke();
  }
  ctx.restore();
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

function getTileBg(tile: Tile): string {
  const map: Record<string, string> = {
    start: '#FFF0BA',
    jail: '#EDD8BE',
    rest: '#DDF0D8',
    go_to_jail: '#FAD6CE',
    chance: '#E4F0D7',
    community: '#FCE8CD',
    tax: '#F6DFD2',
    station: '#EFE6D7',
    utility: '#DFEEF4',
    property: '#FAF2DF',
  };
  return map[tile.type] ?? '#FAF2DF';
}

function getTileHeaderAccent(tile: Tile): { color: string; label: string } {
  if (tile.group) {
    const meta = GROUP_META[tile.group];
    return { color: meta.color, label: meta.name.toUpperCase() };
  }
  switch (tile.type) {
    case 'station':
      return { color: '#7A5234', label: 'CAMINO' };
    case 'utility':
      return { color: '#2E7C99', label: 'SERVICIO' };
    case 'chance':
      return { color: '#3F8B4F', label: tile.name==='Pregón'?'PREGÓN':'TABLÓN' };
    case 'community':
      return { color: '#C98218', label: 'BUZÓN' };
    case 'tax':
      return { color: '#B8442C', label: 'TRIBUTO' };
    case 'start':
      return { color: '#D69412', label: 'PLAZA DEL SOL' };
    case 'jail':
      return { color: '#7A4E2D', label: 'LA POSADA' };
    case 'rest':
      return { color: '#3F8B4F', label: tile.name==='Kiosco'?'KIOSCO':'LA FERIA' };
    case 'go_to_jail':
      return { color: '#CC593D', label: 'SIESTA' };
    default:
      return { color: '#7A4E2D', label: tile.zone.toUpperCase() };
  }
}

function drawHighlightBorder(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  highlighted: TileHighlightKind | undefined,
): void {
  if (!highlighted || highlighted === 'none') return;
  const color =
    highlighted === 'destination' || highlighted === 'pending' ? '#36B857' : '#F6C851';
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 22;
  roundRect(ctx, 11, 11, w - 22, h - 22, 18);
  ctx.stroke();

  ctx.strokeStyle = '#3E210F';
  ctx.lineWidth = 6;
  roundRect(ctx, 24, 24, w - 48, h - 48, 12);
  ctx.stroke();
  ctx.restore();
}

function drawOwnerPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  visual: TileCardVisualState,
  fontPx: number,
): void {
  const radius = Math.min(20, h * 0.24);
  if (!visual.ownerName || !visual.ownerColor) {
    // Available / unowned — crisp mint-cream badge
    ctx.fillStyle = '#E3F5E1';
    roundRect(ctx, x, y, w, h, radius);
    ctx.fill();
    ctx.strokeStyle = '#2D733B';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = '#1B5226';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${fontPx}px Fredoka, Nunito, system-ui, sans-serif`;
    ctx.fillText('Disponible', x + w / 2, y + h / 2 + 2, w - 24);
    return;
  }

  // Owned badge
  ctx.fillStyle = visual.ownerColor;
  roundRect(ctx, x, y, w, h, radius);
  ctx.fill();
  ctx.strokeStyle = '#3E210F';
  ctx.lineWidth = 5;
  ctx.stroke();

  const textColor = getContrastTextColor(visual.ownerColor);
  const symbol = visual.ownerSymbol ?? '●';
  const owner = symbol + ' ' + visual.ownerName;
  const drawName = (top: number, height: number) => {
    const size = owner.length > 11 ? Math.min(fontPx, Math.floor(height * .44)) : fontPx;
    drawWrappedText(ctx, owner, x + w/2, top + height/2 + 1, w - 24,
      size * 1.05, owner.length > 11 ? 2 : 1, size, Math.min(22, size), '700', undefined, textColor);
  };

  if (visual.mortgaged) {
    // Mortgaged ribbon above owner name
    const tagH = Math.round(h * 0.36);
    ctx.fillStyle = '#A8321C';
    roundRect(ctx, x + 8, y + 6, w - 16, tagH, 10);
    ctx.fill();
    ctx.fillStyle = '#FFFDF5';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${Math.round(fontPx * 0.62)}px Nunito, system-ui, sans-serif`;
    ctx.fillText('HIPOTECA', x + w / 2, y + 6 + tagH / 2 + 1, w - 26);

    drawName(y + tagH + 6, h - tagH - 6);
  } else {
    drawName(y, h);
  }
}

function drawPricePill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  fill: string,
  border: string,
  textColor: string,
  fontPx: number,
): void {
  const radius = Math.min(20, h * 0.28);
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, radius);
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${fontPx}px Nunito, system-ui, sans-serif`;
  ctx.fillText(label, x + w / 2, y + h / 2 + 2, w - 20);
}

function drawUpgradeStars(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  level: number,
  fontPx: number,
): void {
  if (level <= 0) return;
  const clamped = Math.min(5, Math.max(0, level));
  const stars = '★'.repeat(clamped);
  ctx.save();
  ctx.font = `900 ${fontPx}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = '#3E210F';
  ctx.lineWidth = 6;
  ctx.strokeText(stars, cx, cy);
  ctx.fillStyle = '#FFE875';
  ctx.fillText(stars, cx, cy);
  ctx.restore();
}

function renderVerticalTile(tile: Tile, visual: TileCardVisualState, maxAnisotropy: number): THREE.CanvasTexture {
  const w = 384;
  const h = 736;
  const [canvas, ctx] = makeCanvas(w, h);
  const accent = getTileHeaderAccent(tile);

  // Background
  ctx.fillStyle = getTileBg(tile);
  ctx.fillRect(0, 0, w, h);

  // Subtle parchment grain dots
  ctx.fillStyle = 'rgba(120, 74, 34, 0.06)';
  for (let i = 0; i < 22; i++) {
    const px = ((tile.id * 41 + i * 67) % (w - 36)) + 18;
    const py = ((tile.id * 59 + i * 83) % (h - 36)) + 18;
    ctx.fillRect(px, py, 5, 5);
  }

  // Outer card frame
  ctx.strokeStyle = '#5C351B';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, w - 10, h - 10);

  // Top header stripe
  const stripeY = 12;
  const stripeH = 106;
  ctx.fillStyle = accent.color;
  ctx.fillRect(12, stripeY, w - 24, stripeH);

  if (visual.colorblind && tile.group) {
    const idx = Object.keys(GROUP_META).indexOf(tile.group);
    drawColorblindStripes(ctx, 12, stripeY, w - 24, stripeH, idx);
  }

  ctx.fillStyle = 'rgba(255, 253, 245, 0.98)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 28px Fredoka, Nunito, system-ui, sans-serif';
  ctx.fillText(
    accent.label,
    w / 2,
    stripeY + (visual.level > 0 ? stripeH * 0.36 : stripeH * 0.52),
    w - 40,
  );
  if (visual.level > 0) {
    drawUpgradeStars(ctx, w / 2, stripeY + stripeH * 0.74, visual.level, 28);
  }

  // Divider under header
  ctx.fillStyle = '#3E210F';
  ctx.fillRect(12, stripeY + stripeH, w - 24, 5);

  // Crisp pixel icon
  const iconName = getTileIconName(tile.id, tile.type);
  drawPixelIconOnCanvas(ctx, pxIcon(iconName, 16), w / 2, tile.price != null ? 188 : 246, 108);

  // Full wrapped property name (never clipped)
  drawWrappedText(
    ctx,
    tile.name,
    w / 2,
    tile.price != null ? 344 : 420,
    w - 42,
    46,
    2,
    44,
    28,
    '700',
  );

  // Price & Owner OR Action pills
  if (tile.price != null) {
    drawPricePill(ctx, 32, 456, w - 64, 92, `$${tile.price}`, '#3E210F', '#D4953A', '#FFE89E', 54);
    drawOwnerPill(ctx, 26, 572, w - 52, 126, visual, 40);
  } else if (tile.taxAmount != null) {
    drawPricePill(ctx, 32, 540, w - 64, 108, `-$${tile.taxAmount}`, '#B8442C', '#5C2214', '#FFFDF5', 52);
  } else if (tile.type === 'chance' || tile.type === 'community') {
    drawPricePill(
      ctx,
      30,
      542,
      w - 60,
      108,
      'SACA CARTA',
      '#FFF8E7',
      accent.color,
      '#3E210F',
      38,
    );
  }

  drawHighlightBorder(ctx, w, h, visual.highlighted);
  return finalizeTexture(canvas, maxAnisotropy);
}

function renderHorizontalTile(
  tile: Tile,
  visual: TileCardVisualState,
  side: 'left' | 'right',
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = 736;
  const h = 384;
  const [canvas, ctx] = makeCanvas(w, h);
  const accent = getTileHeaderAccent(tile);

  // Background
  ctx.fillStyle = getTileBg(tile);
  ctx.fillRect(0, 0, w, h);

  // Subtle grain dots
  ctx.fillStyle = 'rgba(120, 74, 34, 0.06)';
  for (let i = 0; i < 20; i++) {
    const px = ((tile.id * 53 + i * 71) % (w - 40)) + 20;
    const py = ((tile.id * 37 + i * 47) % (h - 40)) + 20;
    ctx.fillRect(px, py, 5, 5);
  }

  // Outer card frame
  ctx.strokeStyle = '#5C351B';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, w - 10, h - 10);

  // Inner-edge color bar (right edge for left column, left edge for right column)
  const barW = 46;
  const barX = side === 'left' ? w - 12 - barW : 12;
  ctx.fillStyle = accent.color;
  ctx.fillRect(barX, 12, barW, h - 24);
  if (visual.colorblind && tile.group) {
    const idx = Object.keys(GROUP_META).indexOf(tile.group);
    drawColorblindStripes(ctx, barX, 12, barW, h - 24, idx);
  }
  ctx.fillStyle = '#3E210F';
  ctx.fillRect(side === 'left' ? barX - 5 : barX + barW, 12, 5, h - 24);

  // Content safe area (always upright left-to-right!)
  const contentX = side === 'left' ? 28 : barX + barW + 24;
  const contentW = w - barW - 68;

  // Small group/type label + upgrade stars across very top
  ctx.fillStyle = accent.color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '700 22px Fredoka, Nunito, system-ui, sans-serif';
  ctx.fillText(accent.label, contentX + 108, 42, contentW - 220);

  if (visual.level > 0) {
    drawUpgradeStars(ctx, contentX + contentW - 76, 42, visual.level, 26);
  }

  // Pixel icon on left of upper row
  const iconName = getTileIconName(tile.id, tile.type);
  drawPixelIconOnCanvas(ctx, pxIcon(iconName, 16), contentX + 48, 122, 90);

  // Full property name cleanly wrapped beside icon
  drawWrappedText(
    ctx,
    tile.name,
    contentX + 108 + (contentW - 116) / 2,
    134,
    contentW - 120,
    46,
    2,
    44,
    28,
    '700',
  );

  // Lower row: side-by-side price & owner pills (high legibility!)
  const pillY = 240;
  const pillH = 108;
  if (tile.price != null) {
    const priceW = 224;
    const gap = 18;
    const ownerW = contentW - priceW - gap;
    drawPricePill(
      ctx,
      contentX,
      pillY,
      priceW,
      pillH,
      `$${tile.price}`,
      '#3E210F',
      '#D4953A',
      '#FFE89E',
      50,
    );
    drawOwnerPill(ctx, contentX + priceW + gap, pillY, ownerW, pillH, visual, 38);
  } else if (tile.taxAmount != null) {
    drawPricePill(
      ctx,
      contentX + 40,
      pillY,
      contentW - 80,
      pillH,
      `-$${tile.taxAmount}`,
      '#B8442C',
      '#5C2214',
      '#FFFDF5',
      52,
    );
  } else if (tile.type === 'chance' || tile.type === 'community') {
    drawPricePill(
      ctx,
      contentX + 40,
      pillY,
      contentW - 80,
      pillH,
      'SACA CARTA',
      '#FFF8E7',
      accent.color,
      '#3E210F',
      42,
    );
  }

  drawHighlightBorder(ctx, w, h, visual.highlighted);
  return finalizeTexture(canvas, maxAnisotropy);
}

function renderCornerTile(tile: Tile, visual: TileCardVisualState, maxAnisotropy: number): THREE.CanvasTexture {
  const size = 640;
  const [canvas, ctx] = makeCanvas(size, size);
  const accent = getTileHeaderAccent(tile);

  ctx.fillStyle = getTileBg(tile);
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#5C351B';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, size - 14, size - 14);

  // Top banner
  ctx.fillStyle = accent.color;
  ctx.fillRect(16, 16, size - 32, 92);
  ctx.fillStyle = '#FFFDF5';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 40px Fredoka, Nunito, system-ui, sans-serif';
  ctx.fillText(accent.label, size / 2, 64, size - 56);

  ctx.fillStyle = '#3E210F';
  ctx.fillRect(16, 108, size - 32, 6);

  // Pixel icon
  const iconName = getTileIconName(tile.id, tile.type);
  drawPixelIconOnCanvas(ctx, pxIcon(iconName, 16), size / 2, 248, 148);

  // Name
  drawWrappedText(ctx, tile.name, size / 2, 412, size - 72, 50, 2, 48, 32, '700');

  // Bottom badge
  const badgeMap: Record<string, { label: string; bg: string; fg: string }> = {
    start: { label: 'COBRA $200', bg: '#2F7A3E', fg: '#FFFDF5' },
    jail: { label: 'DE VISITA', bg: '#6E4526', fg: '#FFEEC7' },
    rest: { label: 'DESCANSO', bg: '#2F7A3E', fg: '#FFFDF5' },
    go_to_jail: { label: 'VE A POSADA', bg: '#B8442C', fg: '#FFFDF5' },
  };
  const b = badgeMap[tile.type] ?? { label: tile.zone.toUpperCase(), bg: '#4D2C16', fg: '#FFE89E' };
  drawPricePill(ctx, 84, 504, size - 168, 92, b.label, b.bg, '#3E210F', b.fg, 40);

  drawHighlightBorder(ctx, size, size, visual.highlighted);
  return finalizeTexture(canvas, maxAnisotropy);
}

export function createTileTexture(
  tile: Tile,
  visual: TileCardVisualState,
  maxAnisotropy = 8,
): THREE.CanvasTexture {
  // In the map view, read along each lot's long axis. This leaves room
  // for two lines even on phones where the narrow end is only 21px wide.
  if (visual.overview) {
    const vertical = Math.floor(tile.id / 10) % 2 === 0;
    const w = 1024, h = tile.id % 10 ? 200 : 400;
    const [canvas, ctx] = makeCanvas(vertical ? h : w, vertical ? w : h);
    if (vertical) { ctx.translate(h, 0); ctx.rotate(Math.PI / 2); }
    const {color} = getTileHeaderAccent(tile);
    ctx.fillStyle = tile.group ? GROUP_META[tile.group].bg : '#fff1ca';
    ctx.fillRect(0,0,w,h);
    ctx.fillStyle = color;
    ctx.fillRect(0,0,w,18);
    const priced = tile.price != null;
    const left = visual.occupied ? 625 : priced ? 307 : 30;
    // On occupied deeds, place the price between the roof and the pawn
    // so the entire remaining half is available for the business name.
    const end = priced && !visual.occupied ? 817 : 1010;
    drawWrappedText(ctx,tile.name,(left+end)/2,h/2+7,end-left,h*.43,2,h*.41,32,'700');
    if (priced) {
      ctx.fillStyle = color;
      const badgeX = visual.occupied ? 298 : 822;
      const badgeWidth = visual.occupied ? 148 : 202;
      const badgeCenter = badgeX + badgeWidth/2;
      ctx.fillRect(badgeX,0,badgeWidth,h);
      ctx.fillStyle = getContrastTextColor(color);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 82px sans-serif';
      ctx.fillText(tile.group ? GROUP_MARK[tile.group] : tile.type==='station'?'↔':'⚡',badgeCenter,51);
      ctx.font = '700 79px Fredoka, sans-serif';
      ctx.fillText('$'+tile.price,badgeCenter,142,badgeWidth-12);
    }
    if (visual.ownerColor) {
      ctx.fillStyle=visual.ownerColor;
      ctx.fillRect(0,h-19,820,19);
    }
    ctx.strokeStyle='#56311e';
    ctx.lineWidth=7;
    ctx.strokeRect(3,3,w-6,h-6);
    drawHighlightBorder(ctx,w,h,visual.highlighted);
    return finalizeTexture(canvas,maxAnisotropy);
  }
  if (tile.price != null) {
    const side = visual.orientation !== 'vertical';
    // The long edge has three zones: diorama, walking lane and deed.
    const w = side ? 1800 : 360, h = side ? 360 : 1800;
    const [canvas, ctx] = makeCanvas(w, h);
    const { color } = getTileHeaderAccent(tile);
    const mark = tile.group ? GROUP_MARK[tile.group] : tile.type === 'station' ? '↔' : '⚡';
    const paper = ctx.createLinearGradient(0, 0, side ? w : 0, side ? 0 : h);
    paper.addColorStop(0, tile.group ? GROUP_META[tile.group].bg : '#ecd6a2');
    paper.addColorStop(.58, '#fff7dc');
    paper.addColorStop(1, '#ffedc8');
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, w, h);

    // Stitched binding and a soft contact shadow also work without WebGL shadows.
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, 64);
    ctx.strokeStyle = '#fff9de';
    ctx.setLineDash([12, 9]);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 49);
    ctx.lineTo(w, 49);
    ctx.stroke();
    ctx.setLineDash([]);
    if (visual.colorblind && tile.group)
      drawColorblindStripes(ctx, 0, 0, w, 44, Object.keys(GROUP_META).indexOf(tile.group));
    ctx.fillStyle = '#68412033';
    ctx.beginPath();
    ctx.ellipse(side ? 286 : 175, side ? 195 : 285, side ? 239 : 166, side ? 140 : 218, 0, 0, 2*Math.PI);
    ctx.fill();
    ctx.strokeStyle = '#643a24';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, w-10, h-10);

    // Stepping stones and flower beds from the porch to the walking lane.
    ctx.save();
    if (side) ctx.transform(0,1,1,0,0,0);
    for(let i=0;i<5;i++){
      const y=500+i*68;
      ctx.fillStyle=i%2?'#e6c08c':'#d9b783';
      roundRect(ctx,112+(i%2)*30,y,108,51,15);
      ctx.fill();
      for (const x of [58,302]) {
        ctx.fillStyle=i%2?'#769341':'#96b44a';
        ctx.beginPath();
        ctx.arc(x,y,29,0,Math.PI*2);
        ctx.fill();
        ctx.fillStyle=i%2?'#fff6ca':'#ff9b47';
        ctx.beginPath();
        ctx.arc(x+6,y-8,13,0,Math.PI*2);
        ctx.fill();
      }
    }
    ctx.restore();
    const x = side ? (visual.occupied ? 1060 : 864) : 20;
    const width = w - 20 - x;
    const titleY = side ? 128 : 1190;
    const priceY = side ? 203 : 1390;
    const priceH = side ? 72 : 132;
    const emblem = priceH;
    drawWrappedText(ctx, tile.name, x + width/2, titleY, width, side ? 63 : 79,
      side ? 2 : 5, side ? 62 : 78, 39, '700');
    ctx.fillStyle = color;
    roundRect(ctx, x, priceY, width, priceH, 16);
    ctx.fill();
    ctx.fillStyle = '#fffbed';
    roundRect(ctx, x+6, priceY+6, emblem-12, emblem-12, 11);
    ctx.fill();
    ctx.fillStyle = '#321e15';
    ctx.font = 'bold ' + Math.round(emblem*.61) + 'px sans-serif';
    ctx.fillText(mark, x + emblem/2, priceY + priceH/2 + 2);
    const label = '$' + tile.price + (visual.ownerName && tile.group ? ' · N' + visual.level : '');
    ctx.fillStyle = getContrastTextColor(color);
    ctx.font = '700 ' + (side ? 67 : 78) + 'px Fredoka, sans-serif';
    ctx.fillText(label, x + (width + emblem)/2, priceY + priceH/2, width - emblem - 14);
    drawOwnerPill(ctx, x, priceY + priceH + 10, width, side ? 58 : 193, visual, side ? 48 : 63);
    drawHighlightBorder(ctx, w, h, visual.highlighted);
    return finalizeTexture(canvas, maxAnisotropy);
  }
  if (visual.orientation === 'corner') {
    return renderCornerTile(tile, visual, maxAnisotropy);
  }
  if (visual.orientation === 'horizontal-left') {
    return renderHorizontalTile(tile, visual, 'left', maxAnisotropy);
  }
  if (visual.orientation === 'horizontal-right') {
    return renderHorizontalTile(tile, visual, 'right', maxAnisotropy);
  }
  return renderVerticalTile(tile, visual, maxAnisotropy);
}

/**
 * Compact, calm wooden tabletop plaque placed at the center of the board
 * showing ONLY the current event or immediate turn action.
 */
export function createCenterEventTexture(
  payload: CenterEventDisplay,
  maxAnisotropy = 8,
): THREE.CanvasTexture {
  const w = 640;
  const h = 328;
  const [canvas, ctx] = makeCanvas(w, h);

  // Soft warm parchment plaque
  ctx.fillStyle = '#FBF1DB';
  ctx.fillRect(0, 0, w, h);

  // Subtle inner frame
  ctx.strokeStyle = payload.accentColor;
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, w - 14, h - 14);

  ctx.strokeStyle = '#5C351B';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, w - 40, h - 40);

  // Small top status tag pill
  const tagText = payload.tag.toUpperCase();
  ctx.font = '800 24px Fredoka, Nunito, system-ui, sans-serif';
  const tagW = Math.min(w - 96, Math.max(196, ctx.measureText(tagText).width + 54));
  const tagH = 48;
  const tagX = (w - tagW) / 2;
  const tagY = 38;
  ctx.fillStyle = payload.badgeColor;
  roundRect(ctx, tagX, tagY, tagW, tagH, 24);
  ctx.fill();
  ctx.strokeStyle = '#3E210F';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = payload.badgeTextColor ?? '#FFFDF5';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tagText, w / 2, tagY + tagH / 2 + 1, tagW - 24);

  // Main headline (1-2 clean wrapped lines)
  ctx.fillStyle = '#301809';
  drawWrappedText(ctx, payload.title, w / 2, 166, w - 92, 54, 2, 48, 30, '700');

  // Single concise detail line
  ctx.fillStyle = '#6B462B';
  ctx.font = '800 28px Nunito, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(payload.detail, w / 2, 266, w - 84);

  return finalizeTexture(canvas, maxAnisotropy);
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

  return finalizeTexture(canvas, 4);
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

  return finalizeTexture(canvas, 4);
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

  return finalizeTexture(canvas, 4);
}
