import { footprint } from '../src/client/scene3d/layout';
import { describe, expect, it, vi } from 'vitest';
import { BOARD_SIZE, TILES } from '../src/shared/board';
import { CAMERA_BOUNDS, computeFollowFrame, OrbitCameraController } from '../src/client/scene3d/camera';
import { createTileTexture, getContrastTextColor } from '../src/client/scene3d/textures';
import {
  BOARD_LAYOUT,
  getPawnAnchorPos,
  getTileOrientation,
  getTileWorldPos,
  tileGeometry,
  walkSegment,
} from '../src/client/scene3d/world';

describe('Board layout & readable card geometry', () => {
  it('batches the wooden sides without changing the top face', () => {
    const box = tileGeometry(BOARD_LAYOUT.step, BOARD_LAYOUT.thickness, BOARD_LAYOUT.step);
    expect(box.groups.map(g => g.count)).toEqual([30, 6]);
    const indices = Array.from(box.index!.array);
    expect(indices).toHaveLength(36);
    for (const [i, vertex] of indices.entries()) {
      expect(box.attributes.normal.getY(vertex) === 1).toBe(i >= 30);
    }
    box.dispose();
  });

  it('places all 40 tiles without overlapping footprints', () => {
    expect(TILES).toHaveLength(BOARD_SIZE);
    const rects = TILES.map((t) => {
      const p = getTileWorldPos(t.id);
      const {w,d} = footprint(t.id);
      const half = BOARD_LAYOUT.plaza / 2;
      expect(Math.max(Math.abs(p.x)-w/2, Math.abs(p.z)-d/2)).toBeCloseTo(half);
      expect(Math.max(Math.abs(p.x)+w/2, Math.abs(p.z)+d/2)).toBeCloseTo(BOARD_LAYOUT.span/2);
      expect(w).toBe(d);
      expect(BOARD_LAYOUT.plaza/BOARD_LAYOUT.span).toBeCloseTo(9/11);
      expect(p.distanceTo(getTileWorldPos(t.id+1))).toBeCloseTo(BOARD_LAYOUT.step);
      return { id: t.id, minX: p.x - w / 2, maxX: p.x + w / 2, minZ: p.z - d / 2, maxZ: p.z + d / 2 };
    });

    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i];
        const b = rects[j];
        const overlapX = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX);
        const overlapZ = Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ);
        expect(overlapX > 1e-6 && overlapZ > 1e-6, `Tiles ${a.id} and ${b.id} overlap`).toBe(false);
      }
    }
  });

  it('keeps the walk clear of the next shop on all four bends', () => {
    for (const from of [9, 19, 29, 39]) {
      const to = (from + 1) % BOARD_SIZE;
      const start = getPawnAnchorPos(from), end = getPawnAnchorPos(to);
      const shop = getTileWorldPos(to + 1);
      const {w, d} = footprint(to + 1);
      const foot = start.clone();
      for (let i = 0; i <= 100; i++) {
        walkSegment(foot, start, end, from, to, i/100);
        const clearance = Math.max(Math.abs(foot.x-shop.x)-w/2, Math.abs(foot.z-shop.z)-d/2);
        expect(clearance).toBeGreaterThan(.44);
      }
      expect(foot.distanceTo(end)).toBeLessThan(1e-8);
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

  it('centres the foot on the top face on every side including corners and wraparound', () => {
    for (let i = -40; i <= 80; i++) {
      const center = getTileWorldPos(i);
      const foot = getPawnAnchorPos(i);
      expect(foot.toArray()).toEqual([center.x, BOARD_LAYOUT.top, center.z]);
    }
  });

  it('keeps all six seats distinct, balanced and inside the narrowest lot', () => {
    for (let count = 2; count <= 6; count++)
      for (let tile = 0; tile < 40; tile++) {
        const center = getPawnAnchorPos(tile);
        const points = Array.from({ length: count }, (_, i) => getPawnAnchorPos(tile, i, count));
        const mean = center.clone().setScalar(0);
        for (const p of points) {
          mean.add(p);
          expect(Math.max(Math.abs(p.x - center.x), Math.abs(p.z - center.z)) + 0.44).toBeLessThan(
            BOARD_LAYOUT.cardWidth / 2,
          );
          for (const q of points) if (p !== q) expect(p.distanceTo(q)).toBeGreaterThan(0.64);
        }
        expect(mean.divideScalar(count).distanceTo(center)).toBeLessThan(1e-12);
      }
  });

  it('mantiene tinta oscura para el precio y nombre tras pintar la insignia del dueño', () => {
    const ink = new Map<string,string>();
    const context = {
      fillStyle: '',
      fillRect() {}, strokeRect() {},
      measureText: () => ({ width: 100 }),
      fillText(label:string) { ink.set(label,this.fillStyle); },
    };
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => context }) });
    try {
      const tile = TILES[39];
      createTileTexture(tile, {
        ownerName:'Lola', ownerSymbol:'●', ownerColor:'#ad391b', level:2,
        mortgaged:false, colorblind:true, orientation:'vertical',
      }).dispose();
      const full = tile.shortName ?? tile.name;
      const space = full.indexOf(' ');
      expect(ink.get(full.slice(0, space))).toBe('#372114');
      expect(ink.get(full.slice(space + 1))).toBe('#372114');
      expect(ink.get('$'+tile.price)).toBe('#372114');
      expect(ink.get('N2')).not.toBe('#372114');
    } finally {
      vi.unstubAllGlobals();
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

describe('Projection of the contact plane', () => {
  it('matches the projected mesh surface at any camera rotation or pixel ratio', async () => {
    const { PerspectiveCamera, Mesh, BoxGeometry, Vector3 } = await import('three');
    for (const [w, h, dpr] of [
      [320, 568, 2],
      [390, 844, 3],
      [844, 390, 2],
      [1440, 900, 1],
    ]) {
      const camera = new PerspectiveCamera(w < h ? 44 : 42, w / h, 0.5, 240);
      for (const tile of TILES) {
        const lot = footprint(tile.id);
        const mesh = new Mesh(new BoxGeometry(lot.w, BOARD_LAYOUT.thickness, lot.d));
        const center = getTileWorldPos(tile.id);
        mesh.position.copy(center).setY(BOARD_LAYOUT.top-BOARD_LAYOUT.thickness/2);
        const top = mesh.localToWorld(new Vector3(0, mesh.geometry.parameters.height / 2, 0));
        for (const angle of [0, Math.PI / 2, Math.PI, 1.5 * Math.PI, 0.37]) {
          camera.position.copy(center).add(new Vector3(10 * Math.sin(angle), 15, 10 * Math.cos(angle)));
          camera.lookAt(center);
          camera.updateMatrixWorld();
          const delta = top.clone().project(camera).sub(getPawnAnchorPos(tile.id).project(camera));
          expect((Math.hypot(delta.x * w, delta.y * h) * dpr) / 2).toBeLessThan(1e-6);
        }
      }
    }
  });
});

it.each([[390,844],[1280,800]])('encuadra las 40 casillas y sigue desde atrás a la izquierda a %i × %i', async (width,height) => {
  const {PerspectiveCamera,Vector3} = await import('three');
  vi.stubGlobal('window', new EventTarget());
  const camera = new PerspectiveCamera(44,width/height,.1,250);
  const controls = new OrbitCameraController(camera,Object.assign(new EventTarget(),{clientWidth:width,clientHeight:height}) as unknown as HTMLElement);
  try {
    controls.computeFramingForMode('overview',true);
    camera.updateMatrixWorld();
    for(const tile of TILES){
      const {w,d}=footprint(tile.id);
      const points=[[0,0],[w,0],[0,d]].map(([x,z])=>{
        const p=getPawnAnchorPos(tile.id).add(new Vector3(x-w/2,0,z-d/2)).project(camera);
        expect(Math.abs(p.x)).toBeLessThan(.995);
        expect(Math.abs(p.y)).toBeLessThan(1);
        return p.multiply(new Vector3(width,height,0));
      });
      expect(points[0].distanceTo(points[1])/points[0].distanceTo(points[2])).toBeCloseTo(1,2);
    }
    controls.setMode('trail');
    for(const tile of TILES){
      const foot=getPawnAnchorPos(tile.id);
      const next=getPawnAnchorPos(tile.id+1);
      const dir=next.clone().sub(foot).setY(0).normalize();
      controls.trail(foot,Math.atan2(dir.x,dir.z),true,false);
      camera.updateMatrixWorld();
      const offset = camera.position.clone().sub(foot);
      expect(camera.position.z).toBeGreaterThan(foot.z);
      expect(offset.length()).toBeGreaterThanOrEqual(18);
      for(const point of [foot,next]){
        point.project(camera);
        expect(Math.max(Math.abs(point.x),Math.abs(point.y))).toBeLessThan(1);
      }
    }
  } finally {
    controls.dispose();
    vi.unstubAllGlobals();
  }
});
