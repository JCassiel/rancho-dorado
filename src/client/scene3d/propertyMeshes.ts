import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Bake each little diorama into one vertex-coloured mesh, including the trim.
export class Diorama {
  private parts: T.BufferGeometry[] = [];
  add(g: T.BufferGeometry, c: string, x: number, y: number, z: number, rz = 0, ry = 0) {
    const part = g.index ? g.toNonIndexed() : g;
    part.rotateZ(rz).rotateY(ry).translate(x, y, z);
    const color = new T.Color(c);
    const rgb = new Float32Array(part.attributes.position.count * 3);
    for (let i = 0; i < rgb.length; i += 3) color.toArray(rgb, i);
    part.setAttribute('color', new T.BufferAttribute(rgb, 3));
    this.parts.push(part);
  }
  box(c: string, x: number, y: number, z: number, w: number, h: number, d: number, rz = 0, ry = 0) {
    this.add(new T.BoxGeometry(w, h, d), c, x, y, z, rz, ry);
  }
  ball(c: string, x: number, y: number, z: number, r: number) {
    this.add(new T.DodecahedronGeometry(r), c, x, y, z);
  }
  bake() {
    const mesh = new T.Mesh(
      mergeGeometries(this.parts),
      new T.MeshStandardMaterial({ vertexColors: true, flatShading: true }),
    );
    this.parts = [];
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}
const wood = '#935037',
  dark = '#542f27',
  honey = '#ffb229',
  white = '#fff2c9',
  red = '#e4432f',
  teal = '#288e87',
  leaf = '#609938',
  water = '#56cadd';
function landmark(id: number) {
  const art = new Diorama();
  const box = art.box.bind(art),
    ball = art.ball.bind(art);
  const wet = [6, 8, 25, 27].includes(id);
  box(wet ? water : '#9fcd54', 0, 0.055, 0, 1.84, 0.11, 1.22);
  const pair = [-1, 1];
  const tree = (x: number, z: number, s: number) => {
    box(wood, x, 0.35 * s, z, 0.13, 0.7 * s, 0.13);
    for (let i = 0; i < 2; i++)
      art.add(
        new T.ConeGeometry((0.36 - i * 0.09) * s, 0.68 * s, 7),
        i ? '#89ba3d' : '#277a4e',
        x,
        (0.63 + i * 0.35) * s,
        z,
      );
  };
  const roof = (c: string, x: number, y: number, w: number, d: number) => {
    for (const k of pair) {
      box(c, x + k * w * 0.235, y, 0, w * 0.58, 0.12, d, -k * 0.54);
      box(white, x + k * w * 0.235, y, 0.5 * d, w * 0.58, 0.075, 0.06, -k * 0.54);
    }
    box(c, x, y + w * 0.136, 0, 0.11, 0.1, d);
  };
  const wheel = (x: number, y: number, z: number, r: number) => {
    art.add(new T.CylinderGeometry(r, r, 0.12, 12).rotateX(Math.PI / 2), dark, x, y, z);
    ball(honey, x, y, z + 0.08, 0.1);
  };
  if (id === 1 || id === 21) {
    for (const x of [-0.55, 0, 0.55]) {
      box(wood, x, 0.13, 0, 0.43, 0.09, 1.12);
      for (const z of [-0.33, 0.29]) {
        const y = id === 1 ? 0.33 : 0.83 + x * 0.23 - z * 0.3;
        box(leaf, x, y / 2 + 0.07, z, 0.06, y, 0.06);
        ball(id === 1 ? '#ff7618' : honey, x, y, z, 0.25);
        ball(id === 1 ? leaf : dark, x, y + 0.15, z + 0.08, 0.09);
      }
    }
  } else if (id === 12 || id === 28 || id === 31) {
    const h = id === 28 ? 0.52 : 1.22;
    art.add(new T.CylinderGeometry(0.39, 0.59, h, 10), id === 28 ? '#ad967e' : white, 0, h / 2, 0);
    if (id === 28) {
      for (const x of pair) box(wood, x * 0.42, 0.87, 0, 0.1, 0.8, 0.12);
      art.add(new T.CylinderGeometry(0.4, 0.4, 0.03, 12), water, 0, h + 0.02, 0);
      roof(red, 0, 1.25, 1.36, 1);
    } else if (id === 12) {
      art.add(new T.ConeGeometry(0.6, 0.55, 10), red, 0, h + 0.27, 0);
      for (const r of [0.62, 0.62 + Math.PI / 2]) box(wood, 0, 1, 0.55, 0.14, 1.89, 0.08, r);
      ball(honey, 0, 1, 0.65, 0.14);
    } else {
      ball(teal, 0, h, 0, 0.54);
      art.add(new T.CylinderGeometry(0.14, 0.21, 0.97, 10), dark, 0.32, 1.61, 0.2, -0.95);
    }
  } else if (wet) {
    if (id === 8) {
      for (let i = -3; i <= 3; i++) box('#cf8846', i * 0.23, 0.3, 0, 0.2, 0.12, 0.76);
      for (const x of pair) for (const z of pair) box(wood, x * 0.72, 0.34, z * 0.31, 0.12, 0.62, 0.12);
    } else if (id === 25) {
      box(wood, 0, 0.26, 0, 1.46, 0.33, 0.62);
      box(dark, 0, 0.82, 0, 0.07, 1.32, 0.08);
      box(white, 0.27, 1, 0, 0.48, 0.74, 0.07);
      box(red, -0.24, 0.85, 0, 0.39, 0.48, 0.08);
    } else {
      for (let i = 0; i < 5; i++)
        ball(id === 6 ? white : '#818c93', i * 0.33 - 0.67, 0.17, Math.sin(i * 4) * 0.38, 0.22);
      if (id === 27) tree(0.48, -0.18, 1);
      else for (const x of pair) box('#ff8871', 0, 0.34, 0, 0.09, 0.87, 0.09, x * 0.8);
    }
  } else if ([26, 29, 32, 34].includes(id)) {
    if (id === 26 || id === 32) {
      for (const x of [-0.55, 0, 0.55]) tree(x, x === 0 ? -0.25 : 0.18, x === 0 ? 1.36 : 0.92);
      if (id === 32) box(wood, 0, 0.39, 0.4, 1.61, 0.41, 0.24);
    } else {
      for (const x of [-0.54, 0, 0.54]) ball('#848193', x, x === 0 ? 0.77 : 0.37, 0, 0.53);
      if (id === 34) ball(dark, 0, 0.36, 0.39, 0.37);
      else for (const x of pair) box('#b3b4ac', x * 0.25, 0.29, 0.46, 0.46, 0.38, 0.31);
    }
  } else if ([5, 15, 35].includes(id)) {
    box(id === 35 ? teal : wood, 0, 0.53, 0, 1.44, 0.48, 0.78);
    for (const x of pair) for (const z of pair) wheel(x * 0.48, 0.33, z * 0.42, 0.27);
    if (id === 5)
      art.add(new T.CylinderGeometry(0.45, 0.45, 1.4, 10).rotateZ(Math.PI / 2), white, 0, 0.79, 0);
    if (id === 15) for (let i = -1; i <= 1; i++) ball('#706976', i * 0.42, 0.84, 0, 0.29);
    if (id === 35) {
      box(red, -0.43, 0.94, 0, 0.58, 0.64, 0.81);
      box(dark, -0.43, 1.32, 0, 0.8, 0.1, 1);
      box(dark, 0.39, 1, 0, 0.21, 0.53, 0.26);
    }
  } else if (id === 24 || id === 13) {
    for (const x of pair) box(wood, x * 0.68, 0.66, 0, 0.1, 1.22, 0.09);
    box(wood, 0, 0.34, 0.24, 1.58, 0.48, 0.53);
    for (let i = -3; i <= 3; i++) {
      box(i % 2 ? white : id === 24 ? red : teal, i * 0.24, 1.22, 0, 0.24, 0.15, 1.1);
      ball(i % 2 ? honey : leaf, i * 0.22, 0.64, 0.4, 0.14);
    }
  } else {
    const c: Record<number, string> = {
      3: red,
      9: teal,
      11: '#ad5489',
      14: '#dc6441',
      16: '#4d596b',
      18: red,
      19: '#b46334',
      23: '#75dbe7',
      37: '#4773a8',
      39: honey,
    };
    const barn = id === 18,
      glass = id === 23,
      tall = id >= 37;
    const h = tall ? 1.07 : 0.76;
    box(barn ? red : glass ? '#a1e0eb' : id === 19 ? '#d29a62' : white, 0, h / 2 + 0.11, 0, 1.16, h, 0.84);
    roof(c[id], 0, h + 0.25, 1.55, 1.11);
    box(barn ? dark : wood, 0, 0.4, 0.43, barn ? 0.68 : 0.29, 0.59, 0.04);
    for (const k of pair) {
      if (barn) box(white, 0, 0.41, 0.47, 0.06, 0.83, 0.04, k * 0.86);
      else {
        box(dark, 0.39 * k, 0.57, 0.44, 0.24, 0.3, 0.05);
        box(honey, 0.39 * k, 0.57, 0.47, 0.17, 0.23, 0.04);
      }
      if (glass) box(white, k * 0.33, 0.66, 0, 0.06, 1.14, 1);
    }
    if (id === 11) for (const a of [0, Math.PI / 2]) box(leaf, 0, 0.94, 0.6, 0.14, 0.49, 0.06, a);
    if (id === 16 || id === 14)
      box(id === 16 ? dark : red, 0.49, 1.16, -0.19, 0.26, id === 16 ? 1.1 : 0.68, 0.3);
    if (id === 19) for (let i = 0; i < 3; i++) box(wood, 0.7, 0.18 + i * 0.14, 0.23, 0.18, 0.13, 0.68);
    if (id === 3 || id === 9) tree(-0.7, 0.21, 0.83);
    if (tall) {
      box(white, 0, 1.49, 0, 0.48, 0.58, 0.48);
      art.add(new T.ConeGeometry(0.46, 0.47, 4), c[id], 0, 1.98, 0, 0, Math.PI / 4);
      ball(id === 39 ? red : dark, 0, 1.56, 0.25, 0.12);
    }
  }
  for (const k of pair) ball(wet ? white : leaf, 0.75 * k, 0.17, 0.46, 0.14);
  return art.bake();
}

export class PropertyVisualizer {
  readonly group = new T.Group();
  private house: T.Mesh;
  private level = -1;
  private pop = 0;
  constructor(id: number) {
    this.house = landmark(id);
    this.house.rotation.y = -0.28;
    this.house.userData.tileId = id;
    this.group.add(this.house);
  }
  updateState(level: number, mortgaged: boolean) {
    if (this.level >= 0 && level > this.level) this.pop = 0.55;
    this.level = level;
    this.house.scale.setScalar(mortgaged ? 0.76 : 1);
  }
  update(dt: number, reduced: boolean) {
    if (!this.pop) return;
    this.pop = reduced ? 0 : Math.max(0, this.pop - dt);
    this.group.scale.y = 1 + Math.sin(this.pop * 11) * this.pop;
  }
  dispose() {
    this.house.geometry.dispose();
    (this.house.material as T.Material).dispose();
  }
}
