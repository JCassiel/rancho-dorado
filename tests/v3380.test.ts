import { describe, expect, it } from 'vitest';
import { isExpensiveRent } from '../src/shared/emotes';
import { APP_VERSION } from '../src/shared/version';

describe('v3.47.0 — emotes de peligro', () => {
  it('umbral de renta cara', () => {
    expect(isExpensiveRent(150, 5000)).toBe(true);
    expect(isExpensiveRent(149, 5000)).toBe(false);
    expect(isExpensiveRent(60, 150)).toBe(true); // >=35% del dinero
    expect(isExpensiveRent(40, 100)).toBe(false); // bajo el piso de $50
    expect(isExpensiveRent(50, 100)).toBe(true);
  });
  it('versión', () => expect(APP_VERSION).toBe('3.47.0'));
});
