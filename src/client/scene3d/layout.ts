// Four interlocking rows. Each spans eleven pitches (a double start and
// nine lots), leaving six pitches for the plaza and five per facing row.
const step = 2.6;
const gutter = .08;
export const BOARD_LAYOUT = {
  step,
  cardWidth: step - gutter,
  cardDepth: 5 * step - gutter,
  cornerWidth: 2 * step - gutter,
  plaza: 6 * step,
  span: 16 * step,
  frame: 16 * step + .8,
};

export function footprint(id: number) {
  const width = id % 10 === 0 ? BOARD_LAYOUT.cornerWidth : BOARD_LAYOUT.cardWidth;
  return Math.floor(id / 10) % 2
    ? { w: BOARD_LAYOUT.cardDepth, d: width }
    : { w: width, d: BOARD_LAYOUT.cardDepth };
}
