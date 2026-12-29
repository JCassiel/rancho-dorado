import { BOARD_SIZE } from '../../shared/board';

// Each row owns its leading corner. The next row owns the trailing one.
const edge = BOARD_SIZE / 4;
const step = 5.2;
const side = step;
const span = (edge + 1) * step;
export const BOARD_LAYOUT = {
  edge, step, cardWidth: side, cardDepth: side, cornerWidth: side,
  plaza: (edge - 1) * step, span, frame: span, top: 0.24, thickness: 0.48,
};

export function footprint(_id: number) {
  return { w: side, d: side };
}
