import { GROUP_META, TILES } from '../../shared/board';
import type { GameState, Player, Tile } from '../../shared/types';

/**
 * Maps tile index 0..27 onto an 8x8 CSS Grid perimeter (clockwise).
 * Bottom row: 0 (rightmost col 8) -> 7 (leftmost col 1)
 * Left col:   8 (row 7) -> 13 (row 2)
 * Top row:    14 (col 1, row 1) -> 21 (col 8, row 1)
 * Right col:  22 (row 2, col 8) -> 27 (row 7, col 8)
 */
export function getTileGridCoords(tileId: number): { col: number; row: number } {
  if (tileId >= 0 && tileId <= 7) {
    return { row: 8, col: 8 - tileId };
  }
  if (tileId >= 8 && tileId <= 13) {
    return { col: 1, row: 8 - (tileId - 7) };
  }
  if (tileId >= 14 && tileId <= 21) {
    return { row: 1, col: 1 + (tileId - 14) };
  }
  // 22..27
  return { col: 8, row: 1 + (tileId - 21) };
}

function getPawnPercentCenter(tileId: number, offsetIndex: number, totalOnTile: number): { left: number; top: number } {
  const { col, row } = getTileGridCoords(tileId);
  const cellW = 100 / 8;
  const cellH = 100 / 8;
  let cx = (col - 0.5) * cellW;
  let cy = (row - 0.5) * cellH;
  if (totalOnTile > 1) {
    const angle = (offsetIndex / totalOnTile) * Math.PI * 2;
    const radius = 2.6;
    cx += Math.cos(angle) * radius;
    cy += Math.sin(angle) * radius;
  }
  return { left: cx, top: cy };
}

function renderTileHtml(tile: Tile, state: GameState): string {
  const { col, row } = getTileGridCoords(tile.id);
  const isCorner = tile.id === 0 || tile.id === 7 || tile.id === 14 || tile.id === 21;
  const prop = state.properties[tile.id];
  const owner = prop?.ownerId ? state.players.find((p) => p.id === prop.ownerId) : undefined;
  const groupColor = tile.group ? GROUP_META[tile.group].color : '';

  const levelHtml = prop?.level
    ? prop.level === 5
      ? `<span class="level-hacienda" title="Hacienda">🏡</span>`
      : Array.from({ length: prop.level }, () => `<span class="level-dot"></span>`).join('')
    : '';

  return `
    <div
      class="tile ${isCorner ? 'corner' : ''} ${prop?.mortgaged ? 'mortgaged' : ''}"
      style="grid-column:${col};grid-row:${row};"
      data-tile-id="${tile.id}"
      role="button"
      tabindex="0"
      aria-label="${tile.name}"
    >
      ${
        tile.group
          ? `<div class="tile-band" style="background:${groupColor};">${levelHtml}</div>`
          : `<div style="height:3px;"></div>`
      }
      <div class="tile-icon">${tile.icon}</div>
      <div class="tile-name">${tile.shortName}</div>
      ${tile.price ? `<div class="tile-price tabular">$${tile.price}</div>` : tile.taxAmount ? `<div class="tile-price tabular" style="color:var(--barn-dark);">-$${tile.taxAmount}</div>` : `<div style="height:6px;"></div>`}
      ${owner ? `<div class="owner-bar" style="background:${owner.color};"></div>` : ''}
    </div>
  `;
}

export function renderBoardHtml(
  state: GameState,
  opts: {
    mode3d: boolean;
    diceRolling: boolean;
    pawnPositions: Record<string, number>;
    hoppingPlayerId: string | null;
  },
): string {
  const current = state.players.find((p) => p.id === state.turnOrder[state.currentTurnIndex]);
  const d1 = state.lastDice?.[0] ?? '?';
  const d2 = state.lastDice?.[1] ?? '?';

  const groupedByTile: Record<number, Player[]> = {};
  for (const p of state.players) {
    if (p.bankrupt) continue;
    const pos = opts.pawnPositions[p.id] ?? p.position;
    if (!groupedByTile[pos]) groupedByTile[pos] = [];
    groupedByTile[pos].push(p);
  }

  const pawnsHtml = state.players
    .filter((p) => !p.bankrupt)
    .map((p) => {
      const pos = opts.pawnPositions[p.id] ?? p.position;
      const list = groupedByTile[pos] ?? [p];
      const idx = list.findIndex((x) => x.id === p.id);
      const { left, top } = getPawnPercentCenter(pos, Math.max(0, idx), list.length);
      const hopping = opts.hoppingPlayerId === p.id ? 'hopping' : '';
      return `
        <div
          class="pawn ${hopping}"
          style="left:${left}%;top:${top}%;background:${p.color};"
          data-pawn-id="${p.id}"
          title="${p.name}"
        >${p.emoji}</div>
      `;
    })
    .join('');

  return `
    <div class="board-grid ${opts.mode3d ? 'mode-3d' : ''}" id="board-grid">
      ${TILES.map((t) => renderTileHtml(t, state)).join('')}

      <div class="board-center">
        <div class="center-emblem">🌻 Rancho Dorado</div>
        <div class="turn-banner">
          ${
            current
              ? `Turno: ${current.emoji} ${current.name}${current.inJail ? ' (Corral)' : ''}`
              : 'Esperando...'
          }
        </div>
        <div class="dice-row">
          <div class="die ${opts.diceRolling ? 'rolling' : ''}">${d1}</div>
          <div class="die ${opts.diceRolling ? 'rolling' : ''}">${d2}</div>
        </div>
        ${
          state.lastCard
            ? `<div class="center-card-toast">${state.lastCard.card.icon} <strong>${state.lastCard.card.title}:</strong> ${state.lastCard.card.text}</div>`
            : `<div style="font-size:0.72rem;font-weight:800;color:var(--meadow-dark);">Toca una casilla para ver detalles</div>`
        }
      </div>

      <div class="pawn-layer" id="pawn-layer">
        ${pawnsHtml}
      </div>
    </div>
  `;
}
