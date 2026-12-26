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

function storefront(id: number, label: string) {
  const art = new Diorama(),
    box = art.box.bind(art),
    ball = art.ball.bind(art);
  const paint = ['#ee5544', '#008f83', '#a34588', '#3272ca', '#e38515', '#dd3970'][id % 6];
  const wall = ['#ffb456', '#ffd97d', '#99dbce', '#ff9e82'][id % 4];
  const night = '#263459';
  box('#d5c4ae', 0, 0.05, 0, 2, 0.1, 1.35);
  for (let i = -3; i <= 3; i++) box(i % 2 ? white : honey, i * 0.28, 0.09, 0.63, 0.28, 0.16, 0.09);
  box(wall, 0, 0.59, -0.14, 1.66, 1, 0.84);
  box(paint, 0, 1.11, -0.14, 1.8, 0.14, 0.96);
  box(night, -0.46, 0.48, 0.3, 0.43, 0.76, 0.06);
  box('#48969c', -0.46, 0.6, 0.34, 0.32, 0.42, 0.04);
  ball(honey, -0.31, 0.41, 0.38, 0.045);
  box(night, 0.31, 0.54, 0.3, 0.93, 0.63, 0.06);
  for (const y of [0.29, 0.54]) {
    box(white, 0.31, y, 0.39, 0.94, 0.045, 0.16);
    for (let i = 0; i < 5; i++) {
      const x = i * 0.165 - 0.02,
        c = [honey, red, leaf, '#f592bd', white][(id + i) % 5];
      if ([1, 8, 9, 14, 21, 24, 32].includes(id)) ball(c, x, y + 0.11, 0.41, 0.09);
      else {
        box(c, x, y + 0.11, 0.4, 0.12, 0.17, 0.09);
        box(white, x, y + 0.13, 0.45, 0.12, 0.04, 0.02);
      }
    }
  }
  for (let i = -4; i <= 4; i++) {
    const color = i % 2 ? white : paint;
    art.add(new T.BoxGeometry(0.193, 0.08, 0.48).rotateX(0.3), color, i * 0.19, 0.94, 0.44);
    ball(color, i * 0.19, 0.84, 0.65, 0.098);
  }
  if (id === 11 || id === 13) {
    for (const r of [0, Math.PI / 2]) box('#1acf9e', -0.46, 0.61, 0.38, 0.09, 0.31, 0.03, r);
  } else if (id === 26 || id === 27) {
    art.add(new T.TorusGeometry(0.22, 0.075, 6, 14), night, -0.76, 0.36, 0.52);
  } else if (id === 9) {
    art.add(new T.CylinderGeometry(0.16, 0.06, 0.41, 10), '#a52c19', -0.77, 0.44, 0.49);
    ball(honey, -0.77, 0.73, 0.49, 0.09);
  } else {
    box(wood, -0.82, 0.37, 0.44, 0.06, 0.55, 0.06);
    ball(leaf, -0.82, 0.64, 0.44, 0.22);
    ball('#9bd244', -0.86, 0.79, 0.42, 0.15);
  }
  const building = art.bake();
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 88;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = night;
  ctx.fillRect(0, 0, 384, 88);
  ctx.fillStyle = white;
  ctx.fillRect(5, 5, 374, 78);
  ctx.fillStyle = night;
  ctx.textAlign = 'center';
  ctx.font = 'bold 56px sans-serif';
  ctx.fillText(label.toUpperCase(), 192, 64, 348);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const sign = new T.Mesh(new T.PlaneGeometry(1.74, 0.44), new T.MeshBasicMaterial({ map }));
  sign.rotation.x = -0.78;
  sign.position.set(0, 1.28, 0.31);
  sign.userData.tileId = id;
  building.add(sign);
  return building;
}

export class PropertyVisualizer {
  readonly group = new T.Group();
  private house: T.Mesh;
  private crop?: T.Mesh;
  private level = -1;
  private pop = 0;
  constructor(id: number, label?: string) {
    this.house = label ? storefront(id, label) : landmark(id);
    this.house.rotation.y = label ? -0.09 : -0.28;
    this.house.userData.tileId = id;
    this.group.add(this.house);
    if (!label) {
      const bed = new Diorama();
      for(let i=0;i<5;i++){
        const x=(i-2)*.27;
        bed.box('#774231',x,.08,.69,.27,.16,.22);
        bed.box('#458047',x,.22,.69,.06,.24,.06);
        for(let j=0;j<6;j++){
          const angle=j*Math.PI/3;
          bed.ball('#ffbc29',x+.082*Math.cos(angle),.36+.082*Math.sin(angle),.69,.056);
        }
        bed.ball('#713a28',x,.36,.73,.073);
      }
      this.crop=bed.bake();
      this.crop.userData.tileId=id;
      this.group.add(this.crop);
    }
  }
  updateState(level: number, mortgaged: boolean) {
    if (this.level >= 0 && level > this.level) this.pop = 0.55;
    this.level = level;
    if(this.crop){
      const geometry=this.crop.geometry;
      geometry.setDrawRange(0, geometry.attributes.position.count * level / 5);
      this.crop.visible=level>0 && !mortgaged;
    }
    this.house.scale.setScalar(mortgaged ? 0.76 : 1);
  }
  update(dt: number, reduced: boolean) {
    if (!this.pop) return;
    this.pop = reduced ? 0 : Math.max(0, this.pop - dt);
    this.group.scale.y = 1 + Math.sin(this.pop * 11) * this.pop;
  }
  dispose() {
    for (const sign of this.house.children) if (sign instanceof T.Mesh) sign.material.map?.dispose();
    this.crop?.geometry.dispose();
    if(this.crop) (this.crop.material as T.Material).dispose();
    this.house.geometry.dispose();
    (this.house.material as T.Material).dispose();
  }
}
