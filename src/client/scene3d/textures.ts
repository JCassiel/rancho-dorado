import { getFlagDef } from '../../shared/cosmetics';
import * as THREE from 'three';
import { GROUP_META, GROUP_MARK } from '../../shared/board';
import type { Tile } from '../../shared/types';


export type TileCardOrientation = 'vertical' | 'horizontal-left' | 'horizontal-right' | 'corner';
export type TileHighlightKind = 'none' | 'active' | 'destination' | 'selected' | 'pending';

export interface TileCardVisualState {
  occupied?:boolean;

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

/** Fit whole words to a bounded label at a uniform size, without stretching glyphs. */
export function drawFittedName(
  ctx: CanvasRenderingContext2D,
  name: string,
  box: { x: number; y: number; width: number; height: number },
  maxSize: number,
  maxLines: number,
  family = '"Fredoka", sans-serif',
): void {
  const words = name.split(' ');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let size = maxSize; size > 0; size--) {
    ctx.font = `700 ${size}px ${family}`;
    const lines: string[] = [];
    let line = '';
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(candidate).width > box.width) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    lines.push(line);
    if (lines.length > maxLines) continue;

    // Move trailing words down when they make the next line more balanced.
    for (let i = 0; i < lines.length - 1; i++) {
      while (true) {
        const split = lines[i].lastIndexOf(' ');
        if (split < 0) break;
        const next = lines[i].slice(split + 1) + ' ' + lines[i + 1];
        const nextWidth = ctx.measureText(next).width;
        if (nextWidth > box.width ||
          nextWidth >= ctx.measureText(lines[i]).width) break;
        lines[i] = lines[i].slice(0, split);
        lines[i + 1] = next;
      }
    }

    const metrics = lines.map((text) => ctx.measureText(text));
    if (metrics.some((m) => m.width > box.width ||
      Math.max(m.actualBoundingBoxLeft, m.actualBoundingBoxRight) > box.width / 2)) continue;
    const lineHeight = Math.ceil(size * 1.09);
    const ascent = Math.max(...metrics.map((m) => m.actualBoundingBoxAscent ?? size / 2));
    const descent = Math.max(...metrics.map((m) => m.actualBoundingBoxDescent ?? size / 2));
    const inkHeight = (lines.length - 1) * lineHeight + ascent + descent;
    if (inkHeight > box.height || ascent + descent > lineHeight) continue;

    const blockHeight = (lines.length - 1) * lineHeight;
    const firstLine = box.y + (box.height - blockHeight) / 2;
    lines.forEach((text, index) => ctx.fillText(text, box.x + box.width / 2, firstLine + index * lineHeight));
    return;
  }
}

/** Draw "<Familia>" smaller on top and "<Apodo>" larger below when space permits. */
function drawFamilyName(
  ctx: CanvasRenderingContext2D,
  name: string,
  box: { x: number; y: number; width: number; height: number },
  maxNickSize: number,
  maxNickLines: number,
): void {
  const space = name.indexOf(' ');
  if (space <= 0 || box.height < 44) {
    drawFittedName(ctx, name, box, maxNickSize, maxNickLines + 1);
    return;
  }
  const familyWord = name.slice(0, space);
  const nickname = name.slice(space + 1).trim();
  if (!nickname) {
    drawFittedName(ctx, name, box, maxNickSize, maxNickLines + 1);
    return;
  }
  const famH = Math.max(18, Math.round(box.height * 0.28));
  const gap = 2;
  const nickH = box.height - famH - gap;
  drawFittedName(
    ctx,
    familyWord,
    { x: box.x, y: box.y, width: box.width, height: famH },
    Math.min(20, famH),
    1,
    '"Nunito", sans-serif',
  );
  drawFittedName(
    ctx,
    nickname,
    { x: box.x, y: box.y + famH + gap, width: box.width, height: nickH },
    maxNickSize,
    maxNickLines,
    '"Fredoka", sans-serif',
  );
}

interface SpecialTileTheme {
  bg: string;
  innerBg: string;
  border: string;
  pillBg: string;
  pillText: string;
  label: string;
  frameStyle: 'double' | 'dashed' | 'rail' | 'stripe' | 'festive' | 'bars';
}

export function getSpecialTileTheme(tile: Tile): SpecialTileTheme | null {
  switch (tile.type) {
    case 'utility':
      return {
        bg: '#CBEBF5',
        innerBg: '#E6F7FC',
        border: '#0E7490',
        pillBg: '#0E7490',
        pillText: '#FFFDF7',
        label: 'SERVICIO',
        frameStyle: 'dashed',
      };
    case 'station':
      return {
        bg: '#DCE2EC',
        innerBg: '#F1F5F9',
        border: '#334155',
        pillBg: '#1E293B',
        pillText: '#FFFDF7',
        label: 'TRANSPORTE',
        frameStyle: 'rail',
      };
    case 'tax':
      return {
        bg: '#FBD5C9',
        innerBg: '#FEECE6',
        border: '#B83E28',
        pillBg: '#B83E28',
        pillText: '#FFFDF7',
        label: 'IMPUESTO',
        frameStyle: 'double',
      };
    case 'chance':
      return {
        bg: '#C3F0D6',
        innerBg: '#E7FAEF',
        border: '#1E7A44',
        pillBg: '#1E7A44',
        pillText: '#FFFDF7',
        label: 'SUERTE',
        frameStyle: 'festive',
      };
    case 'community':
      return {
        bg: '#FDE4A8',
        innerBg: '#FFF5DA',
        border: '#B45309',
        pillBg: '#B45309',
        pillText: '#FFFDF7',
        label: 'MINISTERIO',
        frameStyle: 'double',
      };
    case 'start':
      return {
        bg: '#FFE066',
        innerBg: '#FFF3BF',
        border: '#B45309',
        pillBg: '#92400E',
        pillText: '#FFFDF7',
        label: 'SALIDA · +$200',
        frameStyle: 'festive',
      };
    case 'jail':
      return {
        bg: '#CBD5E1',
        innerBg: '#E2E8F0',
        border: '#334155',
        pillBg: '#1E293B',
        pillText: '#FFFDF7',
        label: 'CÁRCEL',
        frameStyle: 'bars',
      };
    case 'go_to_jail':
      return {
        bg: '#F8BDBD',
        innerBg: '#FEE2E2',
        border: '#B91C1C',
        pillBg: '#991B1B',
        pillText: '#FFFDF7',
        label: '¡ALTO!',
        frameStyle: 'stripe',
      };
    case 'rest':
      return {
        bg: '#C2F0CF',
        innerBg: '#E8FCEB',
        border: '#15803D',
        pillBg: '#15803D',
        pillText: '#FFFDF7',
        label: 'DESCANSO',
        frameStyle: 'festive',
      };
    default:
      return null;
  }
}

function getTileHeaderAccent(tile: Tile): { color: string; label: string } {
  if (tile.group) {
    const meta = GROUP_META[tile.group];
    return { color: meta.color, label: meta.name.toUpperCase() };
  }
  const special = getSpecialTileTheme(tile);
  if (special) return { color: special.pillBg, label: special.label };
  return { color: '#7A4E2D', label: tile.zone.toUpperCase() };
}

/**
 * Draw a large, high-contrast original vector icon for special tiles so they
 * are immediately recognizable from afar without reading text.
 */
function drawSpecialTileIcon(
  ctx: CanvasRenderingContext2D,
  tile: Tile,
  cx: number,
  cy: number,
  size: number,
): void {
  if (typeof ctx.beginPath !== 'function') return;
  ctx.save();
  ctx.translate(cx, cy);
  const s = size / 100;
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const outline = '#2B1508';

  if (tile.type === 'chance') {
    // Bold tilted die + sparkle star (Pregón de la Suerte)
    ctx.save();
    ctx.rotate(-0.16);
    ctx.fillStyle = '#FFFDF5';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 6;
    roundRect(ctx, -32, -32, 64, 64, 14);
    ctx.fill();
    ctx.stroke();
    // Pips in rich emerald
    ctx.fillStyle = '#1E7A44';
    const pips: Array<[number, number]> = [[-16, -16], [16, -16], [0, 0], [-16, 16], [16, 16]];
    for (const [px, py] of pips) {
      ctx.beginPath();
      ctx.arc(px, py, 6.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // Golden sparkle star at top-right
    ctx.fillStyle = '#FFD447';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? 18 : 7;
      const sx = 30 + Math.cos(ang) * rad;
      const sy = -28 + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (tile.type === 'community') {
    // Bold sealed envelope with red wax seal (Buzón del Ministerio)
    ctx.fillStyle = '#FFF8E7';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 6;
    roundRect(ctx, -40, -26, 80, 52, 8);
    ctx.fill();
    ctx.stroke();
    // Envelope flap
    ctx.fillStyle = '#F6DFB0';
    ctx.beginPath();
    ctx.moveTo(-38, -24);
    ctx.lineTo(0, 6);
    ctx.lineTo(38, -24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Red wax seal
    ctx.fillStyle = '#C9382E';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 6, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFE4A3';
    ctx.beginPath();
    ctx.arc(0, 6, 5.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (tile.type === 'start') {
    // Golden sun/coin emblem + bold forward arrow (Salida)
    ctx.fillStyle = '#FFD447';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFF4C4';
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    // Bold arrow pointing left-to-right
    ctx.fillStyle = '#C9382E';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-24, -8);
    ctx.lineTo(4, -8);
    ctx.lineTo(4, -20);
    ctx.lineTo(26, 0);
    ctx.lineTo(4, 20);
    ctx.lineTo(4, 8);
    ctx.lineTo(-24, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (tile.type === 'jail') {
    // Crisp prison window bars + padlock (Cárcel)
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 6;
    roundRect(ctx, -36, -30, 72, 60, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E2E8F0';
    for (let i = -2; i <= 2; i++) {
      ctx.fillRect(i * 13 - 3, -27, 6, 54);
    }
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(-33, -3, 66, 6);
  } else if (tile.type === 'go_to_jail') {
    // Bold warning triangle / arrow with handcuffs feel (Ve a la Cárcel)
    ctx.fillStyle = '#DC2626';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FEF08A';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.lineTo(22, 16);
    ctx.lineTo(-22, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = outline;
    ctx.font = '900 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', 0, 4);
  } else if (tile.type === 'rest') {
    // Festive kiosk/pavilion awning + golden star (Feria / Kiosco)
    ctx.fillStyle = '#F59E0B';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(-40, -2);
    ctx.lineTo(0, -34);
    ctx.lineTo(40, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Awning pillars + base
    ctx.fillStyle = '#FFFDF5';
    roundRect(ctx, -32, -2, 64, 30, 5);
    ctx.fill();
    ctx.stroke();
    // Festive bunting stripes
    ctx.fillStyle = '#16A34A';
    ctx.fillRect(-30, -2, 20, 12);
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(-10, -2, 20, 12);
    ctx.fillStyle = '#2563EB';
    ctx.fillRect(10, -2, 20, 12);
    // Star peak
    ctx.fillStyle = '#FFD447';
    ctx.beginPath();
    ctx.arc(0, -36, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (tile.type === 'tax') {
    // Bold coin pouch with $ sign (Predial / Semilla / Tributo / Cuota)
    ctx.fillStyle = '#D97706';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 6, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#B45309';
    ctx.beginPath();
    ctx.moveTo(-14, -20);
    ctx.lineTo(0, -34);
    ctx.lineTo(14, -20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFDF5';
    ctx.font = '900 36px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('$', 0, 8);
  } else if (tile.type === 'utility') {
    if (tile.icon === 'well') {
      // Clear water drop with crisp ripple (Pozo / Agua)
      ctx.fillStyle = '#0284C7';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(0, -36);
      ctx.bezierCurveTo(26, -6, 30, 14, 24, 26);
      ctx.arc(0, 14, 26, 0.35, Math.PI - 0.35);
      ctx.bezierCurveTo(-30, 14, -26, -6, 0, -36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#BAE6FD';
      ctx.beginPath();
      ctx.arc(-8, 12, 8, 0, Math.PI * 2);
      ctx.fill();
    } else if (tile.icon === 'windmill') {
      // Spinning windmill blades (Molino / Energía eólica)
      ctx.fillStyle = '#F59E0B';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 5;
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 2 + 0.35);
        roundRect(ctx, -7, -38, 14, 34, 4);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#0E7490';
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFDF5';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Bold lightning bolt (Servicio eléctrico/general)
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(8, -36);
      ctx.lineTo(-22, 6);
      ctx.lineTo(-2, 6);
      ctx.lineTo(-10, 36);
      ctx.lineTo(24, -8);
      ctx.lineTo(4, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (tile.type === 'station') {
    if (tile.icon === 'ferry') {
      // Crisp riverboat/ferry (Barca)
      ctx.fillStyle = '#2563EB';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(-36, 10);
      ctx.lineTo(36, 10);
      ctx.lineTo(26, 30);
      ctx.lineTo(-26, 30);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFDF5';
      roundRect(ctx, -20, -14, 40, 24, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(-6, -32, 12, 18);
      ctx.strokeRect(-6, -32, 12, 18);
    } else if (tile.icon === 'cart') {
      // Stagecoach / express cart (Parada / Ruta)
      ctx.fillStyle = '#D97706';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 5.5;
      roundRect(ctx, -34, -20, 68, 34, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FEF3C7';
      ctx.fillRect(-24, -12, 18, 14);
      ctx.strokeRect(-24, -12, 18, 14);
      ctx.fillRect(6, -12, 18, 14);
      ctx.strokeRect(6, -12, 18, 14);
      ctx.fillStyle = '#334155';
      for (const wx of [-18, 18]) {
        ctx.beginPath();
        ctx.arc(wx, 20, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.arc(wx, 20, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#334155';
      }
    } else {
      // Bold locomotive front (Vagoneta / Estación / Tren)
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 5.5;
      roundRect(ctx, -28, -26, 56, 46, 9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#BAE6FD';
      roundRect(ctx, -19, -17, 38, 16, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(-13, 8, 5, 0, Math.PI * 2);
      ctx.arc(13, 8, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#B91C1C';
      ctx.beginPath();
      ctx.moveTo(-26, 20);
      ctx.lineTo(26, 20);
      ctx.lineTo(34, 34);
      ctx.lineTo(-34, 34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}

export function createTileTexture(
  tile: Tile,
  visual: TileCardVisualState,
  maxAnisotropy = 8,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  const canPath = typeof ctx.beginPath === 'function';
  if (typeof ctx.save === 'function') ctx.save();
  if (typeof ctx.scale === 'function') ctx.scale(2, 2);

  const special = getSpecialTileTheme(tile);
  const tileLabel = tile.shortName ?? tile.name;

  if (special) {
    // Full-tile distinct background — NO property group header band
    ctx.fillStyle = visual.mortgaged ? '#cfc8be' : special.bg;
    ctx.fillRect(0, 0, 256, 256);

    if (canPath) {
      // Decorative frame patterns so each special category reads from afar
      if (special.frameStyle === 'stripe') {
        ctx.save();
        ctx.strokeStyle = 'rgba(185, 28, 28, 0.18)';
        ctx.lineWidth = 14;
        for (let x = -256; x < 512; x += 36) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x + 256, 256);
          ctx.stroke();
        }
        ctx.restore();
      } else if (special.frameStyle === 'rail') {
        ctx.save();
        ctx.fillStyle = '#334155';
        for (let i = 20; i < 236; i += 24) {
          ctx.fillRect(i, 12, 10, 6);
          ctx.fillRect(i, 238, 10, 6);
          ctx.fillRect(12, i, 6, 10);
          ctx.fillRect(238, i, 6, 10);
        }
        ctx.restore();
      } else if (special.frameStyle === 'bars') {
        ctx.save();
        ctx.fillStyle = 'rgba(30, 41, 59, 0.12)';
        for (let x = 24; x < 232; x += 26) {
          ctx.fillRect(x, 12, 8, 232);
        }
        ctx.restore();
      }

      // Inner contrasting card surface
      ctx.fillStyle = visual.mortgaged ? 'rgba(255,255,255,0.22)' : special.innerBg;
      roundRect(ctx, 18, 18, 220, 220, 14);
      ctx.fill();

      // Category-specific border style
      ctx.save();
      ctx.strokeStyle = visual.mortgaged ? '#6B5E53' : special.border;
      ctx.lineWidth = special.frameStyle === 'double' ? 4 : 5;
      if (special.frameStyle === 'dashed' && typeof ctx.setLineDash === 'function') {
        ctx.setLineDash([12, 8]);
      }
      roundRect(ctx, 20, 20, 216, 216, 12);
      ctx.stroke();
      if (special.frameStyle === 'double') {
        ctx.lineWidth = 2.5;
        roundRect(ctx, 27, 27, 202, 202, 8);
        ctx.stroke();
      }
      ctx.restore();

      if (visual.mortgaged) {
        ctx.save();
        ctx.strokeStyle = 'rgba(73, 41, 29, 0.18)';
        ctx.lineWidth = 9;
        for (let x = -256; x < 512; x += 36) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x + 256, 256);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Crisp top category pill (replaces property color strip)
      ctx.font = '800 18px "Nunito", sans-serif';
      const pillW = Math.min(206, Math.max(118, ctx.measureText(special.label).width + 26));
      const pillH = 30;
      const pillX = (256 - pillW) / 2;
      const pillY = 27;
      ctx.fillStyle = visual.mortgaged ? '#645A52' : special.pillBg;
      roundRect(ctx, pillX, pillY, pillW, pillH, 15);
      ctx.fill();
      ctx.fillStyle = special.pillText;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(special.label, 128, pillY + pillH / 2 + 1, pillW - 14);
    }

    // Owner badge for ownable special tiles (utility / station)
    if (visual.ownerName && canPath) {
      const owX = visual.orientation === 'horizontal-left' ? 48 : 208;
      const owY = 216;
      ctx.fillStyle = visual.ownerColor ?? '#372114';
      roundRect(ctx, owX - 24, owY - 12, 48, 24, 6);
      ctx.fill();
      ctx.strokeStyle = '#FFFDF5';
      ctx.lineWidth = 2;
      roundRect(ctx, owX - 24, owY - 12, 48, 24, 6);
      ctx.stroke();
      ctx.fillStyle = getContrastTextColor(visual.ownerColor ?? '#372114');
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        visual.mortgaged ? 'HIP' : (visual.ownerSymbol || visual.ownerName.slice(0, 1).toUpperCase()),
        owX,
        owY,
        40,
      );
    }

    // Large central icon + readable full name + price/tax tag
    const iconY = visual.occupied ? 100 : tile.price != null || tile.taxAmount != null || tile.type === 'jail' ? 104 : 114;
    const iconSize = visual.occupied ? 64 : tile.price != null || tile.taxAmount != null || tile.type === 'jail' ? 86 : 98;
    drawSpecialTileIcon(ctx, tile, 128, iconY, iconSize);

    ctx.fillStyle = '#2B1508';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (tile.price != null) {
      drawFamilyName(ctx, tileLabel, { x: 24, y: 150, width: 208, height: 52 }, 28, 2);
      ctx.fillStyle = visual.mortgaged ? '#8D2F22' : special.pillBg;
      ctx.font = '800 28px "Nunito", sans-serif';
      ctx.fillText(visual.mortgaged ? 'Hip.' : '$' + tile.price, 128, 218);
    } else if (tile.taxAmount != null) {
      drawFittedName(ctx, tileLabel, { x: 24, y: 154, width: 208, height: 42 }, 28, 2);
      ctx.fillStyle = '#991B1B';
      ctx.font = '800 28px "Nunito", sans-serif';
      ctx.fillText('-$' + tile.taxAmount, 128, 216);
    } else if (tile.type === 'jail') {
      drawFittedName(ctx, tileLabel, { x: 24, y: 152, width: 208, height: 40 }, 30, 1);
      if (canPath) {
        ctx.fillStyle = '#334155';
        roundRect(ctx, 50, 198, 156, 28, 12);
        ctx.fill();
        ctx.fillStyle = '#FFFDF7';
        ctx.font = '800 16px "Nunito", sans-serif';
        ctx.fillText('SOLO VISITA', 128, 213);
      }
    } else {
      drawFittedName(ctx, tileLabel, { x: 22, y: 168, width: 212, height: 54 }, 34, 2);
    }
  } else {
    // Normal property tile: preserve exact group color header band
    const { color } = getTileHeaderAccent(tile);
    ctx.fillStyle = visual.mortgaged ? '#cfc8be' : tile.group ? GROUP_META[tile.group].bg : '#ffedbf';
    ctx.fillRect(0, 0, 256, 256);

    // Subtle artisanal adobe / paper grain speckles (kept light so text contrast stays sharp)
    if (!visual.mortgaged && canPath) {
      ctx.fillStyle = 'rgba(110, 68, 34, 0.045)';
      for (let i = 0; i < 18; i++) {
        const gx = 16 + ((i * 53 + tile.id * 19) % 218);
        const gy = 98 + ((i * 37 + tile.id * 11) % 136);
        ctx.fillRect(gx, gy, 5, 3);
      }
    }

    if (visual.mortgaged && canPath) {
      ctx.save();
      ctx.strokeStyle = 'rgba(73, 41, 29, 0.16)';
      ctx.lineWidth = 10;
      for (let x = -256; x < 512; x += 36) {
        ctx.beginPath();
        ctx.moveTo(x, 93);
        ctx.lineTo(x + 163, 256);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Subtle parchment inner sheen for tactile printed-card look
    ctx.fillStyle = visual.mortgaged ? 'rgba(255,255,255,0.08)' : 'rgba(255,252,240,0.28)';
    ctx.fillRect(10, 96, 236, 150);

    // Header band with terracotta/wood bevel
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 256, 93);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(0, 0, 256, 18);
    ctx.fillStyle = 'rgba(40,20,8,0.18)';
    ctx.fillRect(0, 86, 256, 7);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const badgeX = visual.orientation === 'horizontal-left' ? 214 : 42;
    const markY = visual.ownerName ? 31 : 46;
    if (canPath) {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 252, 240, 0.22)';
      ctx.beginPath();
      ctx.arc(badgeX, markY, visual.ownerName ? 20 : 25, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = getContrastTextColor(color);
    ctx.font = 'bold 38px sans-serif';
    ctx.fillText(tile.group ? GROUP_MARK[tile.group] : '◆', badgeX, markY, 44);
    if (visual.ownerName) {
      const ownerY = 67;
      ctx.fillStyle = visual.ownerColor ?? '#372114';
      ctx.fillRect(badgeX - 28, ownerY - 15, 56, 30);
      ctx.strokeStyle = '#FFFDF5';
      ctx.lineWidth = 2;
      ctx.strokeRect(badgeX - 28, ownerY - 15, 56, 30);
      ctx.fillStyle = getContrastTextColor(visual.ownerColor ?? '#372114');
      ctx.font = 'bold 19px sans-serif';
      ctx.fillText(visual.ownerSymbol || visual.ownerName.slice(0, 1).toUpperCase(), badgeX - 14, ownerY, 20);
      ctx.fillText(visual.mortgaged ? 'HIP' : 'N' + visual.level, badgeX + 12, ownerY, 26);
      if (!visual.mortgaged && visual.level > 0 && !visual.colorblind && canPath) {
        for (let pip = 0; pip < Math.min(5, visual.level); pip++) {
          const px = visual.orientation === 'horizontal-left' ? 32 + pip * 22 : 224 - pip * 22;
          ctx.fillStyle = pip === 4 ? '#FF7043' : '#FFE082';
          ctx.beginPath();
          ctx.arc(px, 31, 8.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#372114';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }
      }
    }

    ctx.fillStyle = '#372114';
    // Keep the text cleanly above the price tag and below the pawn footprint while visited.
    const box = visual.occupied
      ? { x: 16, y: 144, width: 224, height: 58 }
      : { x: 16, y: 97, width: 224, height: 96 };
    drawFamilyName(ctx, tileLabel, box, visual.occupied ? 30 : 40, 2);
    ctx.fillStyle = visual.mortgaged ? '#8D2F22' : '#372114';
    ctx.font = '800 30px "Nunito", sans-serif';
    ctx.fillText(visual.mortgaged ? 'Hip.' : '$' + tile.price, 128, 226);
  }

  if (visual.ownerColor || (visual.highlighted && visual.highlighted !== 'none')) {
    const highlightColor =
      visual.highlighted === 'pending'
        ? '#38b85a'
        : visual.highlighted === 'selected'
          ? '#19c8be'
          : visual.highlighted === 'destination'
            ? '#ff9924'
            : visual.highlighted === 'active'
              ? '#ffbd18'
              : visual.ownerColor!;
    ctx.strokeStyle = highlightColor;
    ctx.lineWidth = visual.highlighted && visual.highlighted !== 'none' ? 12 : 9;
    ctx.strokeRect(12, 12, 232, 232);
  }

  // Crisp frame separator around every tile (required by e2e-grid.mjs!)
  ctx.strokeStyle = '#49291d';
  ctx.lineWidth = 16;
  ctx.strokeRect(0, 0, 256, 256);
  if (typeof ctx.restore === 'function') ctx.restore();
  return finalizeTexture(canvas, maxAnisotropy);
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
  const [canvas, ctx] = makeCanvas(size * 2, size * 2);
  ctx.scale(2, 2);

  ctx.fillStyle = '#FFF9EC';
  ctx.fillRect(0, 0, size, size);

  // Warm beveled wood-ivory border
  ctx.strokeStyle = '#7A4725';
  ctx.lineWidth = 14;
  roundRect(ctx, 10, 10, size - 20, size - 20, 34);
  ctx.stroke();

  ctx.strokeStyle = '#F2DCAC';
  ctx.lineWidth = 4;
  roundRect(ctx, 21, 21, size - 42, size - 42, 26);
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
  for (const [x, y] of pips) {
    const r = value === 1 ? 26 : 21;
    ctx.fillStyle = 'rgba(67, 36, 17, 0.16)';
    ctx.beginPath();
    ctx.arc(x, y + 2.5, r + 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = value === 1 ? '#C84734' : '#3C200F';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas, 4);
}

export function createFlagTexture(
  color: string,
  initial: string,
  symbol: string,
  colorblind = false,
  flagId?: string,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 160);

  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 256, 160);



  if (colorblind) {
    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.lineWidth = 10;
    for (let x = -160; x < 360; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 80, 160);
      ctx.stroke();
    }
  }

  // Bold dark outer outline for contrast on any building or sky
  ctx.strokeStyle = '#1f120a';
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, 244, 148);

  // Crisp warm-white inner border
  ctx.strokeStyle = 'rgba(255,252,240,0.95)';
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, 228, 132);

  if (flagId && flagId !== 'classic') {
    const fdef = getFlagDef(flagId);
    ctx.fillStyle = fdef.secondary;
    ctx.fillRect(18, 18, 220, 20);
    ctx.fillRect(18, 122, 220, 20);
    ctx.fillStyle = fdef.accent;
    if (fdef.pattern === 'stripe') {
      for (let x = 28; x < 232; x += 40) ctx.fillRect(x, 18, 14, 124);
    } else if (fdef.pattern === 'stars' || fdef.pattern === 'cempasuchil' || fdef.pattern === 'crown') {
      for (const [cx, cy] of [[42, 42], [214, 42], [42, 118], [214, 118]]) {
        ctx.beginPath(); ctx.arc(cx, cy, 11, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      ctx.fillRect(18, 18, 220, 12);
      ctx.fillRect(18, 130, 220, 12);
    }
    ctx.strokeStyle = fdef.accent;
    ctx.lineWidth = 6;
    ctx.strokeRect(20, 20, 216, 120);
  }

  // Larger central medallion with subtle drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(31,18,10,0.42)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = 'rgba(255,252,242,0.97)';
  ctx.beginPath();
  ctx.arc(128, 80, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = color;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(128, 80, 54, 0, Math.PI * 2);
  ctx.stroke();

  // Large bold initial + clear symbol
  ctx.fillStyle = color;
  ctx.font = '900 66px Fredoka, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(initial.slice(0, 1).toUpperCase(), 110, 82);

  ctx.fillStyle = '#2d1a0e';
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText(symbol, 160, 82);

  return finalizeTexture(canvas, 4);
}

export function createMortgageSignTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#432411';
  ctx.fillRect(0, 0, 256, 128);

  ctx.fillStyle = '#B83C28';
  roundRect(ctx, 10, 10, 236, 108, 18);
  ctx.fill();

  ctx.strokeStyle = '#FFE89E';
  ctx.lineWidth = 6;
  roundRect(ctx, 16, 16, 224, 96, 14);
  ctx.stroke();

  ctx.fillStyle = '#FFFDF5';
  ctx.font = '900 32px Fredoka, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('HIPOTECADA', 128, 52);
  ctx.fillStyle = '#FFE89E';
  ctx.font = '800 22px Nunito, system-ui, sans-serif';
  ctx.fillText('$0 RENTA', 128, 86);

  return finalizeTexture(canvas, 4);
}

export function createWoodGrainTexture(baseHex = '#7A4A28', grainHex = '#4E2D16'): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = grainHex;
  ctx.globalAlpha = 0.28;
  for (let i = 0; i < 16; i++) {
    const y = (i / 16) * 128 + ((i * 7) % 5);
    ctx.lineWidth = 2 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(85, y + Math.sin(i) * 6, 170, y - Math.cos(i) * 6, 256, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.needsUpdate = true;
  return tex;
}

const banknoteTexCache = new Map<number, THREE.CanvasTexture>();
const BANKNOTE_PALETTES: Record<number, { bg: string; edge: string; ink: string }> = {
  500: { bg: '#E6D4F2', edge: '#6A3A8A', ink: '#3F1C58' },
  200: { bg: '#CBEAD8', edge: '#1F7A52', ink: '#124A32' },
  100: { bg: '#F7D2C2', edge: '#B6462B', ink: '#6B2413' },
  50: { bg: '#F9D3E6', edge: '#B33572', ink: '#6B1942' },
  20: { bg: '#CDE3F5', edge: '#2A6EA6', ink: '#163F63' },
  10: { bg: '#FBE8B8', edge: '#B87A18', ink: '#633E08' },
  5: { bg: '#D6EFE6', edge: '#2B856E', ink: '#154A3D' },
  1: { bg: '#E8ECD4', edge: '#6D7E3A', ink: '#3A4519' },
};

export function createBanknoteTexture(denom: number): THREE.CanvasTexture {
  const key = BANKNOTE_PALETTES[denom] ? denom : 100;
  const cached = banknoteTexCache.get(key);
  if (cached) return cached;
  const pal = BANKNOTE_PALETTES[key];
  const [canvas, ctx] = makeCanvas(128, 64);
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, 128, 64);
  ctx.strokeStyle = pal.edge;
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 122, 58);
  ctx.strokeStyle = '#FFFDF5';
  ctx.lineWidth = 2;
  ctx.strokeRect(9, 9, 110, 46);
  ctx.fillStyle = pal.edge;
  ctx.beginPath();
  ctx.arc(64, 32, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFDF5';
  ctx.font = '900 18px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`$${key}`, 64, 33);
  ctx.fillStyle = pal.ink;
  ctx.font = '800 10px Nunito, sans-serif';
  ctx.fillText(`${key}`, 20, 19);
  ctx.fillText(`${key}`, 108, 46);
  const tex = finalizeTexture(canvas, 2);
  banknoteTexCache.set(key, tex);
  return tex;
}
