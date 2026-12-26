import { describe, expect, it } from 'vitest';
import { BOARD_SIZE, TILES } from '../src/shared/board';
import { CAMERA_BOUNDS, computeFollowFrame } from '../src/client/scene3d/camera';
import { getContrastTextColor } from '../src/client/scene3d/textures';
import { BOARD_LAYOUT, getPawnAnchorPos, getTileOrientation, getTileWorldPos } from '../src/client/scene3d/world';

describe('Board layout & readable card geometry', () => {
  it('places all 40 tiles without overlapping footprints', () => {
    expect(TILES).toHaveLength(BOARD_SIZE);
    const rects = TILES.map((t) => {
      const p = getTileWorldPos(t.id);
      const o = getTileOrientation(t.id);
      const w = o === 'corner' ? BOARD_LAYOUT.cornerSize : o === 'vertical' ? BOARD_LAYOUT.cardWidth : BOARD_LAYOUT.cardDepth;
      const d = o === 'corner' ? BOARD_LAYOUT.cornerSize : o === 'vertical' ? BOARD_LAYOUT.cardDepth : BOARD_LAYOUT.cardWidth;
      return { id: t.id, minX: p.x - w / 2, maxX: p.x + w / 2, minZ: p.z - d / 2, maxZ: p.z + d / 2 };
    });

    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i];
        const b = rects[j];
        const overlapX = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX);
        const overlapZ = Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ);
        expect(overlapX > 0.001 && overlapZ > 0.001, `Tiles ${a.id} and ${b.id} overlap`).toBe(false);
      }
    }
  });

  it('assigns upright orientations to all four edges and corners', () => {
    expect(getTileOrientation(0)).toBe('corner');
    expect(getTileOrientation(10)).toBe('corner');
    expect(getTileOrientation(20)).toBe('corner');
    expect(getTileOrientation(30)).toBe('corner');
    expect(getTileOrientation(5)).toBe('vertical');
    expect(getTileOrientation(15)).toBe('horizontal-left');
    expect(getTileOrientation(25)).toBe('vertical');
    expect(getTileOrientation(35)).toBe('horizontal-right');
  });

  it('anchors pawns near card edges so card text stays unobstructed', () => {
    for (const tile of [1, 8, 13, 24, 37]) {
      const center = getTileWorldPos(tile);
      const anchor = getPawnAnchorPos(tile);
      const dist = Math.hypot(anchor.x - center.x, anchor.z - center.z);
      expect(dist).toBeGreaterThan(1.5);
    }
  });

  it('computes high-contrast text color for owner badges', () => {
    expect(getContrastTextColor('#2C588C')).toBe('#FFFDF7');
    expect(getContrastTextColor('#FFF3C4')).toBe('#2B1508');
    expect(getContrastTextColor('#3E210F')).toBe('#FFFDF7');
  });
});

describe('Camera auto-follow framing math', () => {
  it('biases slightly inward when idle and keeps target within bounds', () => {
    const start = getTileWorldPos(0);
    const frame = computeFollowFrame({ x: start.x, z: start.z }, null, 21);
    expect(Math.abs(frame.targetX)).toBeLessThan(Math.abs(start.x));
    expect(Math.abs(frame.targetZ)).toBeLessThan(Math.abs(start.z));
    expect(frame.radius).toBe(21);
  });

  it('frames both active player and destination tile during movement and zooms out safely', () => {
    const from = getTileWorldPos(1);
    const to = getTileWorldPos(9);
    const frame = computeFollowFrame({ x: from.x, z: from.z }, { x: to.x, z: to.z }, 21);
    expect(frame.targetX).toBeLessThan(from.x);
    expect(frame.targetX).toBeGreaterThan(to.x);
    expect(frame.radius).toBeGreaterThan(21);
    expect(frame.radius).toBeLessThanOrEqual(34);
    expect(Math.abs(frame.targetX)).toBeLessThanOrEqual(CAMERA_BOUNDS.followTargetLimit);
    expect(Math.abs(frame.targetZ)).toBeLessThanOrEqual(CAMERA_BOUNDS.followTargetLimit);
  });
});
