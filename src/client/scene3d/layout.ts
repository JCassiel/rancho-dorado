import { BOARD_SIZE } from '../../shared/board';

// Each row owns its leading corner. The next row owns the trailing one.
const edge = BOARD_SIZE / 4;
const step = 3.8;
const side = step - .09;
const span = (edge + 1) * step;
export const BOARD_LAYOUT = {
  edge, step, cardWidth: side, cardDepth: side, cornerWidth: side,
  plaza: (edge - 1) * step, span, frame: span + .8,
};

export function footprint(_id: number) {
  return { w: side, d: side };
}
