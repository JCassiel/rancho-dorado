import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createFlagTexture, createMortgageSignTexture, drawFittedName } from './textures';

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
  cyl(c: string, x: number, y: number, z: number, rt: number, rb: number, h: number, seg = 10) {
    this.add(new T.CylinderGeometry(rt, rb, h, seg), c, x, y, z);
  }
  cone(c: string, x: number, y: number, z: number, r: number, h: number, seg = 8, ry = 0) {
    this.add(new T.ConeGeometry(r, h, seg), c, x, y, z, 0, ry);
  }
  get hasParts(): boolean {
    return this.parts.length > 0;
  }
  bake() {
    const mesh = new T.Mesh(
      mergeGeometries(this.parts),
      new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.72 }),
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
    ball = art.ball.bind(art),
    cyl = art.cyl.bind(art),
    cone = art.cone.bind(art);
  const wet = [6, 8, 9, 25].includes(id);
  const sand = id === 6;
  box(sand ? '#f0d494' : wet ? water : id === 29 || id === 34 ? '#9e9aa6' : '#9fcd54', 0, 0.055, 0, 1.84, 0.11, 1.22);
  if (sand) box(water, 0, 0.06, -0.42, 1.84, 0.115, 0.42);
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
  const hen = (x: number, z: number) => {
    ball('#fffaf0', x, 0.22, z, 0.11);
    ball('#e4432f', x, 0.33, z + 0.04, 0.045);
    ball('#f5b42a', x + 0.09, 0.24, z, 0.04);
  };

  if (id === 1) {
    // Gallinero del Amanecer: wooden coop, ramp, straw and two hens
    box('#c48850', -0.22, 0.46, -0.06, 0.96, 0.68, 0.72);
    roof(red, -0.22, 0.94, 1.24, 0.92);
    box(dark, -0.22, 0.36, 0.31, 0.28, 0.42, 0.05);
    box('#d9a86c', -0.22, 0.18, 0.44, 0.26, 0.06, 0.32, 0, 0);
    // Hay bale + two little hens
    art.add(new T.CylinderGeometry(0.14, 0.14, 0.28, 8).rotateZ(Math.PI / 2), honey, 0.56, 0.23, -0.18);
    hen(0.46, 0.26);
    hen(0.68, 0.12);
    ball('#fffaf0', 0.24, 0.22, 0.32, 0.09);
  } else if (id === 3) {
    // Invernadero de Cristal: arched glasshouse with white ribs and green beds inside
    box('#a87246', 0, 0.22, 0, 1.44, 0.24, 0.96);
    box('#8edcf0', 0, 0.62, 0, 1.36, 0.58, 0.88);
    art.add(new T.CylinderGeometry(0.44, 0.44, 1.36, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), '#b8ecfa', 0, 0.9, 0);
    // Visible green crop rows + pink blooms
    for (const x of [-0.36, 0, 0.36]) {
      box(leaf, x, 0.39, 0.12, 0.24, 0.18, 0.58);
      ball('#ff85a2', x, 0.52, 0.22, 0.08);
    }
    // White structural ribs
    for (const x of [-0.66, -0.22, 0.22, 0.66]) box(white, x, 0.68, 0, 0.05, 0.88, 0.94);
    box(wood, 0, 0.42, 0.46, 0.28, 0.5, 0.05);
  } else if (id === 5) {
    // Parada del Autobús: yellow village bus + sheltered stop sign
    box('#f5c036', 0.12, 0.52, 0.06, 1.24, 0.58, 0.66);
    box('#fff5d6', 0.12, 0.84, 0.06, 1.22, 0.12, 0.64);
    for (const wx of [-0.32, 0.48]) for (const wz of [-0.32, 0.32]) wheel(0.12 + wx, 0.26, 0.06 + wz * 1.15, 0.2);
    for (let i = -2; i <= 2; i++) box('#3a5d7c', 0.12 + i * 0.21, 0.6, 0.4, 0.16, 0.22, 0.04);
    // Bus stop post
    box(dark, -0.74, 0.56, -0.18, 0.07, 0.96, 0.07);
    box('#2d7ec4', -0.74, 1.02, -0.18, 0.32, 0.26, 0.06);
  } else if (id === 6) {
    // Playa de las Conchas: sandy beach, umbrella, shells and starfish
    box('#805432', -0.34, 0.54, 0.12, 0.06, 0.84, 0.06);
    cone('#f25c54', -0.34, 0.96, 0.12, 0.52, 0.24, 8);
    cone('#fff8e6', -0.34, 0.98, 0.12, 0.28, 0.16, 8);
    for (const [cx, cz, cc] of [[0.34, 0.18, '#ff9aa2'], [0.6, 0.04, '#fff2c9'], [0.18, 0.34, '#ff7b54'], [0.54, 0.36, '#ffd166']] as const)
      ball(cc, cx, 0.16, cz, 0.12);
    for (let i = -2; i <= 2; i++) box(white, i * 0.34, 0.125, -0.22, 0.22, 0.025, 0.04);
  } else if (id === 8) {
    // Muelle del Pescador: plank pier + moored wooden boat with sail & lantern
    for (let i = -3; i <= 3; i++) box('#cf8846', i * 0.23, 0.3, -0.14, 0.2, 0.1, 0.58);
    for (const x of pair) for (const z of [-0.36, 0.08]) box(wood, x * 0.72, 0.24, z, 0.11, 0.42, 0.11);
    // Boat beside pier
    box('#a85d36', 0.28, 0.22, 0.34, 0.94, 0.22, 0.38);
    box(dark, 0.22, 0.62, 0.34, 0.05, 0.72, 0.05);
    box(white, 0.42, 0.68, 0.34, 0.34, 0.48, 0.05);
    // Pier lantern
    box(dark, -0.72, 0.62, -0.34, 0.06, 0.44, 0.06);
    ball('#ffe37a', -0.72, 0.88, -0.34, 0.09);
  } else if (id === 9) {
    // Cabaña de Pesca: coastal shack over water, deck, rod & lifebuoy
    box(teal, 0, 0.48, -0.12, 1.06, 0.68, 0.74);
    roof('#5c3e32', 0, 0.94, 1.38, 0.94);
    box(wood, 0, 0.34, 0.26, 0.28, 0.44, 0.05);
    // Wooden deck & fishing rod
    box('#cf8846', 0, 0.16, 0.42, 1.44, 0.08, 0.34);
    box(dark, 0.56, 0.54, 0.46, 0.04, 0.84, 0.04, -0.52);
    // Lifebuoy ring on front wall
    art.add(new T.TorusGeometry(0.11, 0.035, 6, 12), red, -0.36, 0.54, 0.28);
  } else if (id === 11) {
    // Clínica del Valle: white village clinic, burgundy roof, green cross
    box('#f8f9fa', 0, 0.5, 0, 1.18, 0.78, 0.84);
    roof('#a63a50', 0, 1.02, 1.5, 1.08);
    box(wood, 0, 0.38, 0.43, 0.28, 0.54, 0.05);
    for (const k of pair) {
      box('#7ec8e3', 0.36 * k, 0.58, 0.43, 0.22, 0.26, 0.04);
      box(leaf, 0.36 * k, 0.34, 0.48, 0.28, 0.1, 0.12);
    }
    for (const a of [0, Math.PI / 2]) box('#2f9e66', 0, 0.96, 0.56, 0.12, 0.42, 0.06, a);
  } else if (id === 12) {
    // Molino de Viento: cream tower with red cone cap and wooden sails
    cyl('#f2e2c4', 0, 0.64, 0, 0.38, 0.58, 1.24, 10);
    cone(red, 0, 1.48, 0, 0.56, 0.52, 10);
    for (const r of [0.62, 0.62 + Math.PI / 2]) box(wood, 0, 1.0, 0.55, 0.14, 1.82, 0.08, r);
    ball(honey, 0, 1.0, 0.65, 0.14);
  } else if (id === 13) {
    // Tienda General del Valle: cozy general store with striped awning & seed crates
    box('#fff0cf', 0, 0.5, -0.06, 1.38, 0.76, 0.8);
    roof('#3d6fb6', 0, 1.02, 1.62, 1.04);
    for (let i = -3; i <= 3; i++) box(i % 2 ? white : '#2f8a6b', i * 0.2, 0.68, 0.42, 0.2, 0.1, 0.28);
    box(wood, 0, 0.36, 0.36, 0.28, 0.48, 0.05);
    for (const sx of [-0.52, 0.52]) {
      box('#a86e3b', sx, 0.22, 0.48, 0.32, 0.2, 0.22);
      ball(leaf, sx - 0.06, 0.36, 0.48, 0.08);
      ball(honey, sx + 0.07, 0.36, 0.48, 0.08);
    }
  } else if (id === 14) {
    // Taberna Estrella Dorada: timber saloon, barrels, chimney & golden star emblem
    box('#7c4d30', 0, 0.5, -0.04, 1.32, 0.78, 0.84);
    roof('#c94a38', 0, 1.02, 1.6, 1.08);
    box('#5c3420', 0.48, 1.16, -0.18, 0.24, 0.68, 0.26);
    box('#f2c14e', 0, 0.38, 0.4, 0.32, 0.52, 0.05);
    for (const k of pair) {
      box('#ffe699', 0.42 * k, 0.56, 0.4, 0.24, 0.26, 0.04);
      cyl('#59331d', 0.58 * k, 0.24, 0.5, 0.13, 0.12, 0.28, 8);
    }
    ball('#ffd54f', 0, 0.92, 0.52, 0.14);
  } else if (id === 15) {
    // Vagoneta de la Mina: tracks & minecart heaped with glowing gems
    for (const z of [-0.26, 0.26]) box(dark, 0, 0.14, z, 1.72, 0.06, 0.06);
    for (let i = -3; i <= 3; i++) box(wood, i * 0.24, 0.12, 0, 0.08, 0.04, 0.64);
    box('#5e6773', 0, 0.46, 0, 1.12, 0.46, 0.66);
    for (const x of pair) for (const z of pair) wheel(x * 0.36, 0.25, z * 0.35, 0.16);
    ball('#56cadd', -0.22, 0.76, 0, 0.18);
    ball('#b388ff', 0.16, 0.78, 0.06, 0.17);
    ball(honey, 0, 0.84, -0.08, 0.14);
  } else if (id === 16) {
    // Herrería del Yunque: stone forge, tall chimney & outside anvil
    box('#8f8b85', -0.06, 0.48, -0.04, 1.2, 0.76, 0.82);
    roof('#4d596b', -0.06, 1.0, 1.48, 1.06);
    box(dark, 0.44, 1.12, -0.18, 0.28, 1.08, 0.3);
    box('#2b2625', -0.12, 0.38, 0.39, 0.38, 0.5, 0.05);
    // Anvil
    box('#3c4452', -0.62, 0.2, 0.44, 0.28, 0.12, 0.22);
    box('#2a303b', -0.62, 0.34, 0.44, 0.4, 0.14, 0.18);
    ball('#ff6f3c', -0.12, 0.32, 0.42, 0.08);
  } else if (id === 18) {
    // Rancho de los Animales: red barn with white X door, silo and cow
    box(red, -0.16, 0.52, -0.04, 1.16, 0.82, 0.82);
    roof('#6b2d26', -0.16, 1.06, 1.48, 1.06);
    box(dark, -0.16, 0.4, 0.38, 0.58, 0.56, 0.05);
    for (const k of pair) box(white, -0.16, 0.4, 0.42, 0.06, 0.76, 0.04, k * 0.82);
    cyl('#bfcac7', 0.64, 0.64, -0.18, 0.23, 0.24, 1.08, 9);
    cone(red, 0.64, 1.32, -0.18, 0.28, 0.3, 9);
    // Little spotted cow
    box(white, -0.68, 0.24, 0.42, 0.3, 0.2, 0.18);
    ball(dark, -0.66, 0.26, 0.5, 0.06);
  } else if (id === 19) {
    // Carpintería del Bosque: log cabin workshop & stacked lumber
    box('#c8925a', -0.12, 0.48, -0.04, 1.18, 0.74, 0.8);
    roof('#8f4f28', -0.12, 0.98, 1.48, 1.04);
    box(wood, -0.12, 0.38, 0.38, 0.28, 0.5, 0.05);
    for (let i = 0; i < 3; i++) box('#a66b38', 0.66, 0.18 + i * 0.14, 0.14, 0.2, 0.12, 0.72);
    cyl('#d8dde3', -0.68, 0.48, 0.28, 0.2, 0.2, 0.05, 10);
  } else if (id === 21) {
    // Mercado Nocturno: twin glowing stalls with lanterns
    for (const sx of [-0.46, 0.46]) {
      box('#3a4a78', sx, 0.46, 0, 0.74, 0.58, 0.64);
      roof(sx < 0 ? '#2b6cb0' : '#d69e2e', sx, 0.88, 0.94, 0.82);
    }
    for (let i = -2; i <= 2; i++) ball(i % 2 ? '#ffe37a' : '#ff85a2', i * 0.32, 0.96, 0.44, 0.09);
    ball('#ffe88a', 0, 1.18, 0, 0.11);
  } else if (id === 23) {
    // Biblioteca y Museo: brick hall, white columns, dome & clock
    box('#c47452', 0, 0.54, -0.04, 1.44, 0.84, 0.86);
    for (const x of [-0.52, -0.2, 0.2, 0.52]) box(white, x, 0.48, 0.44, 0.1, 0.74, 0.1);
    box(white, 0, 0.94, 0, 1.56, 0.14, 1.0);
    ball('#3b8a75', 0, 1.12, -0.06, 0.42);
    ball('#ffe37a', 0, 0.76, 0.45, 0.11);
  } else if (id === 24) {
    // Granja Rival MegaAgro: sleek steel-blue corporate warehouse
    box('#d6e0ea', 0, 0.56, -0.04, 1.58, 0.86, 0.86);
    box('#2b6cb0', 0, 0.98, -0.04, 1.66, 0.16, 0.94);
    box('#1d4e89', 0, 0.4, 0.41, 0.58, 0.54, 0.05);
    for (const k of pair) box('#63b3ed', 0.52 * k, 0.62, 0.41, 0.28, 0.24, 0.04);
    // Generic geometric emblem on roof
    box('#2b6cb0', 0, 1.24, -0.04, 0.46, 0.34, 0.2);
    ball('#90cdf4', 0, 1.24, 0.08, 0.12);
  } else if (id === 25) {
    // Barca del Puerto: wooden sailboat with twin sails on water
    box(wood, 0, 0.26, 0, 1.46, 0.33, 0.62);
    box(dark, 0, 0.82, 0, 0.07, 1.32, 0.08);
    box(white, 0.27, 1.0, 0, 0.48, 0.74, 0.07);
    box(red, -0.24, 0.85, 0, 0.39, 0.48, 0.08);
  } else if (id === 26) {
    // Baños Termales del Spa: timber bathhouse + steaming turquoise spring pool
    box('#b08968', -0.28, 0.48, -0.14, 0.96, 0.68, 0.68);
    roof('#5a8f7b', -0.28, 0.94, 1.2, 0.9);
    cyl('#808b96', 0.42, 0.16, 0.18, 0.46, 0.5, 0.22, 12);
    cyl('#48cae4', 0.42, 0.26, 0.18, 0.36, 0.36, 0.08, 12);
    // Steam puffs
    ball('#ffffff', 0.32, 0.52, 0.18, 0.12);
    ball('#f0f9ff', 0.54, 0.68, 0.14, 0.1);
  } else if (id === 27) {
    // Alcantarilla Misteriosa: mossy stone arch, iron bars & glowing green pool
    box('#5b6b5c', 0, 0.46, -0.16, 1.24, 0.76, 0.54);
    box('#1e2420', 0, 0.36, 0.12, 0.68, 0.54, 0.08);
    for (let i = -2; i <= 2; i++) box('#8c9690', i * 0.14, 0.36, 0.18, 0.045, 0.52, 0.045);
    cyl('#38b000', 0, 0.14, 0.38, 0.46, 0.46, 0.06, 10);
    ball('#9ef01a', -0.18, 0.2, 0.4, 0.07);
    ball('#70e000', 0.2, 0.22, 0.34, 0.06);
  } else if (id === 28) {
    // Pozo de la Montaña: stone well with shingled gable roof
    cyl('#ad967e', 0, 0.26, 0, 0.39, 0.52, 0.52, 10);
    for (const x of pair) box(wood, x * 0.42, 0.87, 0, 0.1, 0.8, 0.12);
    cyl(water, 0, 0.54, 0, 0.38, 0.38, 0.03, 12);
    roof(red, 0, 1.25, 1.36, 1);
  } else if (id === 29) {
    // Mina de la Sierra: rocky face, timber tunnel frame, rails & gem cart
    for (const x of [-0.52, 0, 0.52]) ball('#7d7b8c', x, x === 0 ? 0.82 : 0.42, -0.16, 0.52);
    box(wood, -0.26, 0.42, 0.26, 0.1, 0.62, 0.1);
    box(wood, 0.26, 0.42, 0.26, 0.1, 0.62, 0.1);
    box(wood, 0, 0.72, 0.26, 0.66, 0.12, 0.12);
    box('#1f1d24', 0, 0.4, 0.2, 0.42, 0.56, 0.08);
    // Little cart on rails
    box('#5c6370', 0.22, 0.26, 0.46, 0.42, 0.24, 0.28);
    ball('#56cadd', 0.22, 0.42, 0.46, 0.11);
  } else if (id === 31) {
    // Torre del Mago: lavender stone tower, glowing window & tall pointed starry roof
    cyl('#9c89b8', 0, 0.72, 0, 0.38, 0.52, 1.34, 10);
    cone('#2b3a67', 0, 1.76, 0, 0.62, 0.96, 10);
    ball('#ffd54f', 0, 2.28, 0, 0.11);
    box('#ffe066', 0, 0.92, 0.38, 0.16, 0.28, 0.06);
    box(wood, 0, 0.34, 0.48, 0.24, 0.44, 0.05);
    ball('#b388ff', -0.56, 0.26, 0.34, 0.14);
    ball('#80d8ff', 0.58, 0.28, 0.32, 0.12);
  } else if (id === 32) {
    // Mirador de la Sierra: tall pines, wooden deck & brass telescope
    for (const x of [-0.55, 0.55]) tree(x, -0.18, 1.12);
    box(wood, 0, 0.38, 0.28, 1.32, 0.42, 0.36);
    cyl('#d9a441', 0, 0.88, 0.28, 0.09, 0.12, 0.62, 8);
    box(dark, 0, 0.66, 0.28, 0.08, 0.32, 0.08);
  } else if (id === 34) {
    // Cueva de los Cristales: dark rock cavern with tall violet & cyan crystals
    for (const x of [-0.54, 0, 0.54]) ball('#6e6b7d', x, x === 0 ? 0.76 : 0.38, -0.1, 0.5);
    ball('#22202a', 0, 0.36, 0.26, 0.36);
    for (const k of pair)
      art.add(new T.OctahedronGeometry(0.22).scale(0.7, 2.0, 1.0), k < 0 ? '#b388ff' : '#4cc9f0', k * 0.54, 0.62, 0.38, k * 0.22);
    ball('#ff85a2', 0, 0.32, 0.46, 0.12);
  } else if (id === 35) {
    // Estación del Tren: classic locomotive on tracks
    box(teal, 0, 0.53, 0, 1.44, 0.48, 0.78);
    for (const x of pair) for (const z of pair) wheel(x * 0.48, 0.33, z * 0.42, 0.27);
    box(red, -0.43, 0.94, 0, 0.58, 0.64, 0.81);
    box(dark, -0.43, 1.32, 0, 0.8, 0.1, 1);
    box(dark, 0.39, 1.0, 0, 0.21, 0.53, 0.26);
  } else if (id === 37) {
    // Ayuntamiento del Valle: grand civic hall with clock tower & red flag
    box(white, 0, 0.62, 0, 1.24, 1.02, 0.86);
    roof('#356396', 0, 1.26, 1.56, 1.1);
    box(wood, 0, 0.4, 0.44, 0.32, 0.58, 0.05);
    box(white, 0, 1.5, 0, 0.48, 0.56, 0.48);
    cone('#356396', 0, 1.98, 0, 0.46, 0.46, 4, Math.PI / 4);
    ball(dark, 0, 1.56, 0.25, 0.11);
    box(dark, 0, 2.34, 0, 0.05, 0.52, 0.05);
    box(red, 0.2, 2.48, 0, 0.36, 0.2, 0.05);
  } else {
    // 39: Centro Comunitario: warm wooden & cream pavilion, golden roof, stained glass & gardens
    box('#fff3d6', 0, 0.62, 0, 1.48, 0.96, 0.9);
    roof('#d99026', 0, 1.22, 1.78, 1.16);
    box(wood, 0, 0.4, 0.46, 0.38, 0.58, 0.05);
    // Stained-glass medallion above entrance
    cyl('#4cc9f0', 0, 0.92, 0.46, 0.18, 0.18, 0.06, 10);
    ball('#ffd54f', 0, 0.92, 0.5, 0.08);
    // Cupola bell tower
    box('#fff3d6', 0, 1.52, 0, 0.48, 0.52, 0.48);
    cone('#c94a38', 0, 1.98, 0, 0.46, 0.46, 4, Math.PI / 4);
    for (const k of pair) {
      box(dark, k * 0.64, 0.28, 0.54, 0.08, 0.34, 0.08);
      ball('#FFE88A', k * 0.64, 0.48, 0.54, 0.075);
      tree(k * 0.78, 0.34, 0.7);
    }
  }

  // Framing details
  if (!wet && id !== 29 && id !== 34) {
    for (const k of pair) {
      box(dark, k * 0.88, 0.22, -0.54, 0.07, 0.24, 0.07);
      box(dark, k * 0.88, 0.22, 0.54, 0.07, 0.24, 0.07);
      box(wood, k * 0.88, 0.26, 0, 0.04, 0.05, 1.08);
    }
  }
  for (const k of pair) ball(wet ? white : leaf, 0.75 * k, 0.17, 0.46, 0.13);
  return art.bake();
}

// Oversized rooftop objects double as wayfinding signs in the bird's-eye view.
// Bake them with the shop: no per-frame material switches or extra draw calls.
function roofSign(art: Diorama, id: number) {
  const box = art.box.bind(art), ball = art.ball.bind(art);
  const porcelain = '#fff9ec', mint = '#4ccba1', plum = '#533965';
  const drum = (x:number, y:number, radius:number, height:number, color:string) =>
    art.add(new T.CylinderGeometry(radius, radius, height, 12), color, x, y, -.14);
  const ring = (x:number, y:number, radius:number, color:string) =>
    art.add(new T.TorusGeometry(radius, .055, 6, 16).rotateX(-.95), color, x, y, -.12);
  const pair = [-1,1];
  switch(id) {
    case 1: // Tiendita 24h sign
      box('#e53935',0,1.44,-.14,.92,.36,.16);
      box(honey,0,1.44,-.04,.74,.22,.05);
      break;
    case 3: // Tortillería stack of tortillas
      for(let i=0;i<5;i++) drum(0,1.22+i*.08,.49,.078,i%2?honey:white);
      for(let i=-1;i<=1;i++) ball(wood,i*.24,1.62,i*.12-.14,.044);
      break;
    case 6: // Papelería giant pencil & notebook
      box('#f7c948',0,1.42,-.18,1.28,.18,.18);
      art.add(new T.ConeGeometry(.12,.28,6).rotateZ(-Math.PI/2),'#f5deb3',.76,1.42,-.18);
      box('#e57373',-.7,1.42,-.18,.18,.18,.18);
      break;
    case 8: // Panadería giant concha
      art.add(new T.SphereGeometry(.45,12,8).scale(1.35,.65,.85), '#ce712c',0,1.38,-.19);
      for(let i=-1;i<=1;i++) box(white,i*.26,1.63,-.19,.085,.04,.43,0,.3);
      break;
    case 9: // Taquería open taco and chopped cilantro
      for(const k of pair) art.add(new T.CylinderGeometry(.48,.48,.09,16).rotateX(k*.98),honey,0,1.45,-.15+k*.2);
      for(let i=-2;i<=2;i++) ball(i%2?leaf:red,i*.18,1.67,-.15,.13);
      break;
    case 11: // Farmacia big green cross
      for (const a of [0,Math.PI/2]) box(mint,0,1.56,-.22,.24,.85,.3,a);
      break;
    case 12: // Gasolinera giant fuel drop
      art.add(new T.ConeGeometry(.24,.52,8),honey,0,1.62,-.14);
      ball(honey,0,1.36,-.14,.24);
      break;
    case 13: // Ferretería giant hammer
      box(wood,0,1.31,0,1.28,.15,.16,.17);
      box('#49586e',.46,1.41,0,.32,.26,.76,.17);
      break;
    case 14: // Mercado striped roof & fruit crest
      for(let i=-3;i<=3;i++) box(i%2?white:red,i*.22,1.58,-.15,.22,.12,.84);
      for(const k of pair) box(wood,k*.66,1.36,-.15,.08,.44,.08);
      break;
    case 16: // Refaccionaria spare tires & wrench
      for(const k of pair) ring(k*.42,1.48,.25,dark);
      box('#9aa5b1',0,1.48,-.12,.92,.14,.1);
      break;
    case 18: // Gimnasio giant dumbbell
      box('#3a4452',0,1.46,-.14,1.12,.11,.11);
      for(const k of pair) {
        art.add(new T.CylinderGeometry(.26,.26,.14,12).rotateZ(Math.PI/2),red,k*.48,1.46,-.14);
        art.add(new T.CylinderGeometry(.18,.18,.18,12).rotateZ(Math.PI/2),dark,k*.58,1.46,-.14);
      }
      break;
    case 19: // Súper shopping basket
      box('#2ea44f',0,1.4,-.16,1.18,.3,.54);
      for (let i=-2;i<=2;i++) ball([red,leaf,honey,red,mint][i+2],i*.2,1.62,-.14,.14);
      break;
    case 21: // Nevería giant ice cream cone
      art.add(new T.ConeGeometry(.24,.48,8).rotateZ(Math.PI),honey,0,1.39,-.13);
      for(const k of pair) ball(k<0?mint:'#ff93b2',k*.18,1.68,-.13,.23);
      ball(white,0,1.95,-.13,.2);
      break;
    case 23: // Cafetería steaming coffee cup
      drum(0,1.42,.36,.44,porcelain);
      ring(.38,1.44,.16,porcelain);
      drum(0,1.65,.31,.04,dark);
      break;
    case 24: // Fonda cazuela pot
      drum(0,1.34,.44,.37,'#b64d28');
      drum(0,1.55,.47,.09,teal);
      ball(wood,0,1.66,-.14,.13);
      break;
    case 26: // Zapatería giant boot
      box('#7c4d30',-.18,1.52,-.14,.42,.56,.34);
      box('#7c4d30',.14,1.3,-.14,.74,.26,.34);
      break;
    case 27: // Mueblería armchair crest
      box(teal,0,1.44,-.34,1.12,.46,.22);
      for(const k of pair) box(mint,k*.26,1.28,-.06,.5,.2,.46);
      break;
    case 28: // Luz y Fuerza Solar lightning bolt
      for(const k of pair) box(honey,k*.08,1.57+k*.16,-.2,.19,.57,.18,-.55);
      break;
    case 29: // Cine film reel
      ring(0,1.54,.38,plum);
      drum(0,1.46,.22,.2,'#a3acbd');
      break;
    case 31: // Almacenes crown-roof skylight
      box('#81e6d9',0,1.44,-.14,.92,.28,.54);
      box(honey,0,1.62,-.14,.96,.08,.58);
      break;
    case 32: // Banco golden coin crest
      art.add(new T.CylinderGeometry(.38,.38,.12,16).rotateX(Math.PI/2),'#f5c43e',0,1.72,-.12);
      break;
    case 34: // Clínica Santa Rosa red cross
      for (const a of [0,Math.PI/2]) box('#e53935',0,1.56,-.22,.22,.78,.26,a);
      break;
    case 37: // Gran Hotel golden crown
      box('#f5c43e',0,2.04,-.12,.68,.18,.26);
      for(const x of [-.24,0,.24]) art.cone('#ffd54f',x,2.24,-.12,.1,.22,4);
      break;
    case 39: // Torre Plaza Mayor spire
      art.cone('#f5c43e',0,2.26,-.12,.3,.52,8);
      break;
    default: // Route stops (Combi / Metro / Trolebús / Tren)
      box(id===15?'#f5c43e':id===25?'#2980b9':id===35?'#c0392b':teal,0,1.38,-.17,1.43,.36,.52);
      for(let i=-2;i<=2;i++) box(white,i*.24,1.42,.1,.17,.17,.04);
      for(const k of pair) ball(dark,k*.42,1.24,.1,.13);
  }
}

function storefront(id: number, label: string) {
  const art = new Diorama(),
    box = art.box.bind(art),
    ball = art.ball.bind(art);
  const paintMap: Record<number, string> = {
    1: '#e53935', 3: '#e89d2c', 6: '#2d7ec4', 8: '#d97736', 9: '#c83e2b',
    11: '#008f83', 12: '#d9534f', 13: '#e38515', 14: '#c0392b',
    16: '#3d5a80', 18: '#2b2d42', 19: '#2ea44f', 21: '#dd3970',
    23: '#6f4e37', 24: '#c84747', 26: '#8d5524', 27: '#2b7a78',
    28: '#f5b42a', 29: '#6a1b9a', 31: '#1d4e89', 32: '#2c588c',
    34: '#00897b', 37: '#b8860b', 39: '#1e3a5f',
  };
  const wallMap: Record<number, string> = {
    1: '#ffe699', 11: '#f4fbf9', 16: '#d7dce2', 18: '#cfd8dc', 19: '#f7f9f7',
    29: '#2c223c', 31: '#f3ece1', 32: '#f0ece1', 34: '#f8fafc', 37: '#f7ebd3', 39: '#e8eef5',
  };
  const paint = paintMap[id] ?? ['#ee5544', '#008f83', '#a34588', '#3272ca', '#e38515', '#dd3970'][id % 6];
  const wall = wallMap[id] ?? ['#ffb456', '#ffd97d', '#99dbce', '#ff9e82'][id % 4];
  const night = '#263459';
  const isSuper = id === 19;
  const isGas = id === 12;
  const isBank = id === 32;
  const isHotel = id === 37 || id === 39;
  const isDept = id === 31;

  // Base lot (supermarket gets wide parking apron)
  box(isSuper || isGas ? '#6f7782' : '#d5c4ae', 0, 0.05, 0, 2, 0.1, 1.35);
  if (isSuper) {
    // Parking bay lines
    for (let i = -2; i <= 2; i++) box('#fffdf5', i * 0.36, 0.105, 0.48, 0.04, 0.015, 0.34);
  } else {
    for (let i = -3; i <= 3; i++) box(i % 2 ? white : honey, i * 0.28, 0.09, 0.63, 0.28, 0.16, 0.09);
  }

  if (isGas) {
    // Gasolinera canopy + 2 fuel pumps
    box(paint, 0, 1.06, -0.06, 1.88, 0.18, 1.04);
    for (const k of [-1, 1]) {
      box(white, k * 0.72, 0.54, -0.06, 0.12, 0.92, 0.12);
      box('#e53935', k * 0.34, 0.38, 0.08, 0.24, 0.56, 0.22);
      box('#222831', k * 0.34, 0.48, 0.2, 0.18, 0.16, 0.03);
    }
  } else {
    const bh = isHotel ? 1.56 : isDept ? 1.26 : 1.0;
    const bw = isSuper ? 1.88 : 1.66;
    box(wall, 0, bh / 2 + 0.09, -0.14, bw, bh, 0.84);
    box(paint, 0, bh + 0.12, -0.14, bw + 0.14, 0.14, 0.96);

    if (isBank) {
      // Neoclassical columns + pediment
      for (const x of [-0.62, -0.22, 0.22, 0.62]) box('#fffaf0', x, 0.58, 0.31, 0.11, 0.94, 0.11);
      art.cone('#e5dec9', 0, 1.38, -0.04, 0.96, 0.34, 4, Math.PI / 4);
    } else if (isHotel) {
      // Multi-floor lit windows grid
      for (let floor = 0; floor < 3; floor++) {
        for (let col = -2; col <= 2; col++) {
          box('#ffe699', col * 0.28, 0.52 + floor * 0.38, 0.3, 0.16, 0.2, 0.04);
        }
      }
      box(id === 37 ? '#c9382b' : '#2c588c', 0, 0.26, 0.42, 0.54, 0.1, 0.38);
    } else if (isDept) {
      // Two-level grand department store
      for (let col = -2; col <= 2; col++) {
        box('#a8e6f0', col * 0.3, 0.96, 0.3, 0.2, 0.24, 0.04);
        box('#48969c', col * 0.3, 0.46, 0.3, 0.22, 0.34, 0.04);
      }
    } else {
      // Classic shopfront door + display window
      box(night, -0.46, 0.48, 0.3, 0.43, 0.76, 0.06);
      box('#48969c', -0.46, 0.6, 0.34, 0.32, 0.42, 0.04);
      ball(honey, -0.31, 0.41, 0.38, 0.045);
      box(night, 0.31, 0.54, 0.3, 0.93, 0.63, 0.06);
      if (isSuper) {
        // Sliding glass doors & mini cart
        box('#90cdf4', -0.46, 0.44, 0.34, 0.56, 0.58, 0.04);
        box('#a0aec0', 0.68, 0.24, 0.52, 0.22, 0.22, 0.16);
      } else {
        for (const y of [0.29, 0.54]) {
          box(white, 0.31, y, 0.39, 0.94, 0.045, 0.16);
          for (let i = 0; i < 5; i++) {
            const x = i * 0.165 - 0.02,
              c = [honey, red, leaf, '#f592bd', white][(id + i) % 5];
            if ([1, 8, 9, 14, 21, 24].includes(id)) ball(c, x, y + 0.11, 0.41, 0.09);
            else {
              box(c, x, y + 0.11, 0.4, 0.12, 0.17, 0.09);
              box(white, x, y + 0.13, 0.45, 0.12, 0.04, 0.02);
            }
          }
        }
      }
      // Striped awning
      for (let i = -4; i <= 4; i++) {
        const color = i % 2 ? white : paint;
        art.add(new T.BoxGeometry(0.193, 0.08, 0.48).rotateX(0.3), color, i * 0.19, 0.94, 0.44);
        ball(color, i * 0.19, 0.84, 0.65, 0.098);
      }
    }
  }

  // Distinct sidewalk props
  if (id === 11 || id === 34) {
    for (const r of [0, Math.PI / 2]) box(id === 34 ? '#e53935' : '#1acf9e', -0.46, 0.61, 0.38, 0.09, 0.31, 0.03, r);
  } else if (id === 16) {
    // Stacked tires beside refaccionaria
    for (let t = 0; t < 3; t++) art.add(new T.TorusGeometry(0.18, 0.07, 6, 12).rotateX(Math.PI / 2), '#1f242b', -0.76, 0.16 + t * 0.13, 0.48);
  } else if (id === 9) {
    // Trompo de pastor
    art.add(new T.CylinderGeometry(0.16, 0.06, 0.41, 10), '#a52c19', -0.77, 0.44, 0.49);
    ball(honey, -0.77, 0.73, 0.49, 0.09);
  } else if (id === 29) {
    // Red carpet at cinema entrance
    box('#c8322b', -0.46, 0.11, 0.56, 0.36, 0.03, 0.42);
  } else if (!isSuper && !isGas) {
    box(wood, -0.82, 0.37, 0.44, 0.06, 0.55, 0.06);
    ball(leaf, -0.82, 0.64, 0.44, 0.22);
    ball('#9bd244', -0.86, 0.79, 0.42, 0.15);
  }

  roofSign(art, id);
  const building = art.bake();

  // High-resolution legible storefront sign board
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = paint;
  ctx.fillRect(0, 0, 512, 112);
  ctx.fillStyle = '#fff9ec';
  ctx.fillRect(6, 6, 500, 100);
  ctx.fillStyle = night;
  drawFittedName(ctx, label, { x: 18, y: 10, width: 476, height: 92 }, 46, 2, '"Fredoka", sans-serif');
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const signY = isHotel ? 1.76 : isDept ? 1.48 : 1.24;
  const sign = new T.Mesh(new T.PlaneGeometry(1.82, 0.46), new T.MeshBasicMaterial({ map }));
  sign.rotation.x = -0.72;
  sign.position.set(0, signY, 0.56);
  sign.userData.tileId = id;
  building.add(sign);
  return building;
}

export function createSpecialTileProp(tileId: number, tileType: string, isCity = false): T.Group | null {
  const g = new T.Group();
  const art = new Diorama();
  const box = art.box.bind(art);
  const ball = art.ball.bind(art);
  const cyl = art.cyl.bind(art);
  const cone = art.cone.bind(art);

  if (tileId === 0) {
    // Salida / Plaza del Gallo: adobe & terracotta welcome arch with golden sun rooster finial & garlands
    box('#D8C096', 0, 0.03, 0, 2.2, 0.06, 0.72);
    for (const k of [-1, 1]) {
      box('#A69682', k * 0.84, 0.1, 0, 0.34, 0.2, 0.34);
      box('#F5E1BE', k * 0.84, 0.62, 0, 0.22, 0.94, 0.22);
      box('#C4512D', k * 0.84, 1.09, 0, 0.32, 0.1, 0.32);
      ball('#FFD04E', k * 0.84, 1.24, 0, 0.09);
    }
    box('#8C4E27', 0, 1.15, 0, 2.02, 0.18, 0.24);
    // Terracotta roof ridge tiles
    for (let i = -3; i <= 3; i++) {
      cyl(i % 2 ? '#C44A2C' : '#D9643A', i * 0.26, 1.28, 0, 0.08, 0.08, 0.28, 6);
    }
    // Golden solar medallion & rooster crest
    cyl('#F5C43E', 0, 1.48, 0.02, 0.26, 0.26, 0.08, 12);
    ball('#FFE68C', 0, 1.48, 0.06, 0.14);
    box('#C9382B', 0, 1.76, 0.02, 0.08, 0.14, 0.14);
    // Festive corner garlands
    for (const k of [-1, 1]) {
      for (let n = 0; n < 3; n++) {
        ball(n % 2 ? '#29A39A' : '#E8533E', k * (0.28 + n * 0.16), 1.01 - Math.sin((n + 1) * 0.9) * 0.08, 0.11, 0.055);
      }
    }
    g.position.set(0, 0, -1.24);
  } else if (tileId === 10) {
    // Cárcel: adobe/stone comisaría cellhouse tucked cleanly in inner corner with barred window, lantern & bench
    box('#8E867B', 0, 0.03, 0.12, 1.46, 0.06, 1.24);
    box('#777F88', -0.06, 0.42, -0.14, 1.16, 0.78, 0.76);
    box('#5A4636', -0.06, 0.84, -0.14, 1.28, 0.1, 0.9);
    // Terracotta overhang tiles
    for (let i = -2; i <= 2; i++) {
      box(i % 2 ? '#B84B32' : '#9E3E2A', -0.06 + i * 0.24, 0.9, -0.14, 0.22, 0.07, 0.94);
    }
    // Cell bars window
    box('#222831', -0.06, 0.42, 0.25, 0.68, 0.54, 0.06);
    for (let i = -2; i <= 2; i++) {
      box('#D4DCE3', -0.06 + i * 0.13, 0.42, 0.29, 0.045, 0.52, 0.045);
    }
    box('#94A3B8', -0.06, 0.42, 0.295, 0.66, 0.045, 0.045);
    // Iron lantern post & warm light
    box('#38404B', 0.56, 0.45, 0.22, 0.07, 0.9, 0.07);
    box('#38404B', 0.46, 0.88, 0.22, 0.24, 0.06, 0.06);
    ball('#FFE380', 0.36, 0.82, 0.22, 0.11);
    // Small visitor bench outside
    box('#8C552B', -0.12, 0.18, 0.56, 0.56, 0.06, 0.18);
    for (const lx of [-0.34, 0.1]) box('#5C341B', lx, 0.1, 0.56, 0.07, 0.18, 0.16);
    g.position.set(-0.92, 0, -1.16);
  } else if (tileId === 20) {
    // Descanso — Pradera de Feria / Kiosco: octagonal quarry-stone gazebo with balustrade, roof cupola & bench
    cyl('#BFA988', 0, 0.08, 0, 0.94, 0.98, 0.16, 8);
    cyl('#DFC9A4', 0, 0.19, 0, 0.84, 0.88, 0.08, 8);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const px = Math.cos(a) * 0.72;
      const pz = Math.sin(a) * 0.72;
      box('#FFF5DE', px, 0.58, pz, 0.075, 0.72, 0.075);
      // Low balustrade segments on 6 sides
      if (i !== 1 && i !== 2) {
        const na = ((i + 1) / 8) * Math.PI * 2;
        const mx = (px + Math.cos(na) * 0.72) * 0.5;
        const mz = (pz + Math.sin(na) * 0.72) * 0.5;
        box(isCity ? '#287D82' : '#9A5A32', mx, 0.34, mz, 0.52, 0.07, 0.06, 0, -a - Math.PI / 8);
      }
    }
    cone(isCity ? '#1F8582' : '#C94E38', 0, 1.14, 0, 1.0, 0.44, 8);
    cone(isCity ? '#F4C43E' : '#F4B840', 0, 1.4, 0, 0.56, 0.24, 8);
    ball('#FFE37A', 0, 1.58, 0, 0.12);
    // Warm kiosk hanging lantern
    ball('#FFF1A8', 0, 0.9, 0, 0.09);
    g.position.set(0, 0, -1.16);
  } else if (tileId === 30) {
    // Ve a la Cárcel: striped checkpoint gate, guard post & red warning beacon
    box('#8E867B', -0.08, 0.03, 0, 1.24, 0.06, 0.78);
    box('#4A2E1B', 0.28, 0.58, -0.08, 0.16, 1.16, 0.16);
    box('#D8C7A8', 0.28, 0.1, -0.08, 0.34, 0.2, 0.34);
    // Striped boom barrier arm
    for (let i = 0; i < 4; i++) {
      box(i % 2 === 0 ? '#D93B2B' : '#FFF8EA', 0.12 - i * 0.24, 0.58, 0.14, 0.24, 0.1, 0.08);
    }
    // Red warning sign plate with mini bars icon
    box('#C8382C', 0.04, 0.94, -0.08, 0.74, 0.24, 0.1, -0.04);
    box('#222831', -0.44, 0.94, -0.08, 0.28, 0.24, 0.1, 0.04);
    for (let i = -1; i <= 1; i++) box('#D4DCE3', -0.44 + i * 0.075, 0.94, -0.02, 0.03, 0.18, 0.02);
    // Beacon lamp
    cyl('#38404B', 0.28, 1.18, -0.08, 0.1, 0.12, 0.08, 8);
    ball('#FF5A4E', 0.28, 1.3, -0.08, 0.13);
    g.position.set(0.84, 0, -1.16);
  } else if (tileType === 'chance') {
    // Tablón / Pregón wooden bulletin board
    for (const k of [-1, 1]) box('#6B3E22', k * 0.38, 0.42, 0, 0.09, 0.84, 0.09);
    box('#8C522B', 0, 0.62, 0, 0.92, 0.56, 0.1);
    box('#FFF4D6', 0, 0.62, 0.06, 0.76, 0.42, 0.04);
    box('#3F8B4F', 0, 0.92, 0, 1.04, 0.1, 0.22);
    box('#E4432F', -0.18, 0.66, 0.09, 0.22, 0.18, 0.02);
    box('#42B6CC', 0.18, 0.58, 0.09, 0.24, 0.2, 0.02);
  } else if (tileType === 'community') {
    // Buzón / Correo de la Feria
    box('#542F27', 0, 0.34, 0, 0.1, 0.68, 0.1);
    box('#C98218', 0, 0.7, 0, 0.38, 0.28, 0.58);
    cyl('#E8A328', 0, 0.84, 0, 0.19, 0.19, 0.58, 8);
    box('#E4432F', 0.21, 0.82, 0.1, 0.04, 0.26, 0.08);
    ball('#FFF2C9', 0, 0.72, 0.3, 0.055);
  } else if (tileType === 'tax') {
    // Tribute crate / golden coin chest
    box('#7A4424', 0, 0.24, 0, 0.68, 0.44, 0.48);
    box('#B8442C', 0, 0.48, 0, 0.74, 0.12, 0.52);
    box('#FFD04E', 0, 0.36, 0.25, 0.14, 0.16, 0.05);
    ball('#FFE37A', -0.16, 0.56, 0, 0.09);
    ball('#FFE37A', 0.12, 0.58, 0.06, 0.08);
  } else {
    return null;
  }

  const mesh = art.bake();
  mesh.userData.tileId = tileId;
  g.add(mesh);
  return g;
}

const flagTexCache = new Map<string, T.CanvasTexture>();

export class PropertyVisualizer {
  readonly group = new T.Group();
  private house: T.Mesh;
  private crop?: T.Mesh;
  private level1Extra?: T.Mesh;
  private flagGroup: T.Group;
  private flagClothMesh: T.Mesh;
  private flagClothMat: T.MeshStandardMaterial;
  private lastFlagKey = '';
  private mortgageSign: T.Mesh;
  private specialtyMesh: T.Group;
  private specialtyPop = 0;
  private upgradeGroups: T.Mesh[] = [];
  private stagePops: number[] = [];
  private tileId = 0;
  private level = -1;
  private miniHouses = new T.Group();
  private miniHouseList: T.Group[] = [];
  private miniHotel = new T.Group();
  private ownerMat = new T.MeshStandardMaterial({ color: '#d94b3a', roughness: 0.6 });
  private mortgaged = false;
  private hadSpecialty = false;
  private pop = 0;
  private flagPop = 0;
  private flagPhase = 0;
  private hadOwner = false;
  private baseScale = 1;

  constructor(id: number, label?: string) {
    this.tileId = id;
    this.flagPhase = id * 0.7;
    this.house = label ? storefront(id, label) : landmark(id);
    this.house.rotation.y = label ? -0.045 : -0.08;
    this.house.userData.tileId = id;
    this.group.add(this.house);

    if (!label) {
      const bed = new Diorama();
      for (let i = 0; i < 5; i++) {
        const x = (i - 2) * 0.27;
        bed.box('#774231', x, 0.08, 0.69, 0.27, 0.16, 0.22);
        bed.box('#458047', x, 0.22, 0.69, 0.06, 0.24, 0.06);
        for (let j = 0; j < 6; j++) {
          const angle = (j * Math.PI) / 3;
          bed.ball('#ffbc29', x + 0.082 * Math.cos(angle), 0.36 + 0.082 * Math.sin(angle), 0.69, 0.056);
        }
        bed.ball('#713a28', x, 0.36, 0.73, 0.073);
      }
      this.crop = bed.bake();
      this.crop.userData.tileId = id;
      this.group.add(this.crop);
    } else {
      // Barrio del Comal Level 1 visible 3D upgrade: floral planters & market crates under awning
      const u1 = new Diorama();
      for (const sx of [-0.62, 0.62]) {
        u1.box('#B86B43', sx, 0.11, 0.64, 0.28, 0.22, 0.24);
        u1.ball('#3D8B4C', sx, 0.26, 0.64, 0.13);
        u1.ball('#F4B83E', sx - 0.05, 0.34, 0.68, 0.065);
        u1.ball('#E94E77', sx + 0.06, 0.33, 0.65, 0.06);
      }
      u1.box('#9C6539', 0, 0.09, 0.68, 0.38, 0.18, 0.22);
      u1.ball('#E55934', -0.09, 0.21, 0.68, 0.065);
      u1.ball('#F6C851', 0.02, 0.21, 0.68, 0.065);
      u1.ball('#5BB36A', 0.11, 0.21, 0.68, 0.065);
      this.level1Extra = u1.bake();
      this.level1Extra.userData.tileId = id;
      this.level1Extra.visible = false;
      this.group.add(this.level1Extra);
    }

    this.buildMiniHouses();

    // Specialty upgrade (v3.10.0): glowing golden rooftop lantern/sign visible when specialty is built
    const specGroup = new T.Group();
    const specPost = new T.Mesh(
      new T.CylinderGeometry(0.04, 0.05, 0.55, 6),
      new T.MeshStandardMaterial({ color: '#6E4728', roughness: 0.7 }),
    );
    specPost.position.set(0.68, 1.55, 0.42);
    const specLamp = new T.Mesh(
      new T.OctahedronGeometry(0.18, 0),
      new T.MeshStandardMaterial({
        color: '#FFD54F',
        emissive: '#FFA000',
        emissiveIntensity: 0.65,
        roughness: 0.25,
        metalness: 0.35,
      }),
    );
    specLamp.position.set(0.68, 1.92, 0.42);
    specGroup.add(specPost, specLamp);
    specGroup.visible = false;
    this.specialtyMesh = specGroup;
    this.group.add(specGroup);

    // Staged 3D upgrades (visible as level increases from 2 to 5)
    // Level 2: cozy wooden porch / awning annex
    const u2 = new Diorama();
    u2.box('#C88D56', -0.94, 0.24, -0.05, 0.42, 0.42, 0.62);
    u2.box(red, -0.94, 0.5, -0.05, 0.52, 0.1, 0.72, 0.22);
    u2.box(white, -0.94, 0.24, 0.27, 0.18, 0.22, 0.04);
    const m2 = u2.bake();
    m2.userData.tileId = id;
    m2.visible = false;
    this.upgradeGroups.push(m2);
    this.stagePops.push(0);
    this.group.add(m2);

    // Level 3: secondary barn wing on the right side
    const u3 = new Diorama();
    u3.box('#B84B36', 0.94, 0.38, -0.08, 0.48, 0.66, 0.68);
    u3.cone('#5C3426', 0.94, 0.88, -0.08, 0.46, 0.42, 4, Math.PI / 4);
    u3.box(white, 0.94, 0.26, 0.27, 0.24, 0.36, 0.04);
    const m3 = u3.bake();
    m3.userData.tileId = id;
    m3.visible = false;
    this.upgradeGroups.push(m3);
    this.stagePops.push(0);
    this.group.add(m3);

    // Level 4: tall agricultural silo / lookout tower
    const u4 = new Diorama();
    u4.cyl('#C9D2CE', 0.8, 0.74, -0.5, 0.24, 0.26, 1.38, 10);
    u4.cone(teal, 0.8, 1.62, -0.5, 0.29, 0.38, 10);
    u4.ball(honey, 0.8, 1.85, -0.5, 0.07);
    const m4 = u4.bake();
    m4.userData.tileId = id;
    m4.visible = false;
    this.upgradeGroups.push(m4);
    this.stagePops.push(0);
    this.group.add(m4);

    // Level 5: golden estate cupola & celebratory pennant trim
    const u5 = new Diorama();
    u5.box(white, 0, 1.56, -0.14, 0.46, 0.36, 0.46);
    u5.cone('#E8A328', 0, 1.96, -0.14, 0.4, 0.48, 4, Math.PI / 4);
    u5.ball('#FFE37A', 0, 2.26, -0.14, 0.12);
    for (const k of [-1, 1]) u5.box('#E4432F', k * 0.56, 1.48, 0.24, 0.16, 0.16, 0.04, 0.4);
    const m5 = u5.bake();
    m5.userData.tileId = id;
    m5.visible = false;
    this.upgradeGroups.push(m5);
    this.stagePops.push(0);
    this.group.add(m5);

    // Large owner flagpole standing clearly behind/above the lot so it never covers name or price
    this.flagGroup = new T.Group();
    this.flagGroup.position.set(-0.92, 0, -0.42);
    const pole = new T.Mesh(
      new T.CylinderGeometry(0.068, 0.088, 3.65, 8),
      new T.MeshStandardMaterial({ color: '#5C341B', roughness: 0.78 }),
    );
    pole.position.y = 1.825;
    pole.castShadow = true;
    const finial = new T.Mesh(
      new T.SphereGeometry(0.16, 10, 8),
      new T.MeshStandardMaterial({ color: '#F4C430', roughness: 0.25, metalness: 0.65 }),
    );
    finial.position.y = 3.70;
    this.flagClothMat = new T.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.56,
      side: T.DoubleSide,
      emissive: new T.Color('#000000'),
      emissiveIntensity: 0,
    });
    this.flagClothMesh = new T.Mesh(new T.BoxGeometry(2.05, 1.24, 0.08), this.flagClothMat);
    this.flagClothMesh.position.set(1.04, 3.05, 0);
    this.flagClothMesh.castShadow = true;
    this.flagGroup.add(pole, finial, this.flagClothMesh);
    this.flagGroup.visible = false;
    this.flagGroup.traverse((o) => {
      o.userData.tileId = id;
    });
    this.group.add(this.flagGroup);

    // Tilted HIPOTECA sign visible when mortgaged
    const mortTex = createMortgageSignTexture();
    this.mortgageSign = new T.Mesh(
      new T.PlaneGeometry(1.48, 0.74),
      new T.MeshBasicMaterial({ map: mortTex, side: T.DoubleSide }),
    );
    this.mortgageSign.position.set(0, 0.96, 0.68);
    this.mortgageSign.rotation.x = -0.38;
    this.mortgageSign.visible = false;
    this.mortgageSign.userData.tileId = id;
    this.group.add(this.mortgageSign);
  }

  /** v3.37: 1-4 mini houses in a row behind the model, and a taller hotel at level 5. Roofs use the owner's colour. */
  private buildMiniHouses() {
    const wallMat = new T.MeshStandardMaterial({ color: '#fff2c9', roughness: 0.8 });
    const doorMat = new T.MeshStandardMaterial({ color: '#6b3b26', roughness: 0.8 });
    for (let i = 0; i < 4; i++) {
      const h = new T.Group();
      const wall = new T.Mesh(new T.BoxGeometry(0.4, 0.44, 0.38), wallMat);
      wall.position.y = 0.22;
      const roof = new T.Mesh(new T.ConeGeometry(0.36, 0.4, 4), this.ownerMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 0.64;
      const door = new T.Mesh(new T.BoxGeometry(0.1, 0.2, 0.02), doorMat);
      door.position.set(0, 0.1, 0.2);
      h.add(wall, roof, door);
      h.position.set(1.42 + (i % 2) * 0.72, 0, -0.05 + Math.floor(i / 2) * 0.72 - 0.36);
      h.traverse((o) => { o.userData.tileId = this.tileId; o.castShadow = true; });
      h.visible = false;
      this.miniHouseList.push(h);
      this.miniHouses.add(h);
    }
    const hw = new T.Mesh(new T.BoxGeometry(0.95, 1.0, 0.7), wallMat);
    hw.position.y = 0.5;
    const band = new T.Mesh(new T.BoxGeometry(1.0, 0.14, 0.76), this.ownerMat);
    band.position.y = 1.05;
    const top = new T.Mesh(new T.BoxGeometry(0.6, 0.55, 0.5), wallMat);
    top.position.y = 1.4;
    const hroof = new T.Mesh(new T.ConeGeometry(0.5, 0.45, 4), this.ownerMat);
    hroof.rotation.y = Math.PI / 4;
    hroof.position.y = 1.9;
    const sign = new T.Mesh(new T.BoxGeometry(0.5, 0.2, 0.04), new T.MeshStandardMaterial({ color: '#ffd54f', emissive: '#ffa000', emissiveIntensity: 0.4 }));
    sign.position.set(0, 0.7, 0.37);
    this.miniHotel.add(hw, band, top, hroof, sign);
    this.miniHotel.position.set(1.78, 0, -0.02);
    this.miniHotel.visible = false;
    this.miniHouses.add(this.miniHotel);
    this.group.add(this.miniHouses);
  }

  updateState(
    level: number,
    mortgaged: boolean,
    ownerColor?: string | null,
    ownerInitial?: string | null,
    ownerSymbol?: string | null,
    colorblind = false,
    specialty = false,
    flagId?: string,
  ) {
    const prevLevel = this.level;
    if (prevLevel >= 0 && level > prevLevel) {
      this.baseScale = this.group.scale.x || 1;
      this.pop = 0.58;
      for (let i = 0; i < this.upgradeGroups.length; i++) {
        const stageLevel = i + 2;
        if (level >= stageLevel && prevLevel < stageLevel) {
          this.stagePops[i] = 0.62;
        }
      }
    }
    this.level = level;
    this.mortgaged = mortgaged;
    if (this.crop) {
      const geometry = this.crop.geometry;
      geometry.setDrawRange(0, (geometry.attributes.position.count * Math.min(5, Math.max(0, level))) / 5);
      this.crop.visible = level > 0 && !mortgaged;
    }
    if (this.level1Extra) {
      this.level1Extra.visible = level >= 1 && !mortgaged;
    }
    this.upgradeGroups.forEach((mesh, idx) => {
      mesh.visible = !mortgaged && level >= idx + 2;
    });
    this.ownerMat.color.set(mortgaged ? '#8A8A9A' : (ownerColor || '#d94b3a'));
    this.ownerMat.emissive.set(mortgaged || level < 1 ? '#000000' : (ownerColor || '#d94b3a'));
    this.ownerMat.emissiveIntensity = mortgaged || level < 1 ? 0 : 0.16;
    this.miniHouseList.forEach((h, i) => { h.visible = level >= 1 && level <= 4 && i < level; });
    this.miniHotel.visible = level >= 5;
    this.house.scale.y = mortgaged ? 0.72 : 1 + Math.min(level, 5) * 0.07;
    this.house.scale.x = this.house.scale.z = mortgaged ? 0.84 : 1;
    (this.house.material as T.MeshStandardMaterial).color.set(mortgaged ? '#8A8A9A' : '#ffffff');

    let newlyOwned = false;
    if (ownerColor) {
      if (!this.hadOwner && prevLevel >= 0) {
        this.flagPop = 0.65;
        newlyOwned = true;
      }
      this.hadOwner = true;
      this.flagGroup.visible = true;
      const initial = (ownerInitial || 'R').slice(0, 1).toUpperCase();
      const sym = ownerSymbol || '●';
      const flagKey = `${ownerColor}|${initial}|${sym}|${colorblind ? 1 : 0}|${flagId || 'classic'}`;
      if (flagKey !== this.lastFlagKey) {
        this.lastFlagKey = flagKey;
        let tex = flagTexCache.get(flagKey);
        if (!tex) {
          tex = createFlagTexture(ownerColor, initial, sym, colorblind, flagId);
          flagTexCache.set(flagKey, tex);
        }
        this.flagClothMat.map = tex;
        this.flagClothMat.color.set(mortgaged ? '#A5A0A0' : '#FFFFFF');
        this.flagClothMat.emissive.set(mortgaged ? '#000000' : ownerColor);
        this.flagClothMat.emissiveIntensity = mortgaged ? 0 : 0.14;
        this.flagClothMat.needsUpdate = true;
      } else {
        this.flagClothMat.color.set(mortgaged ? '#A5A0A0' : '#FFFFFF');
        this.flagClothMat.emissive.set(mortgaged ? '#000000' : ownerColor);
        this.flagClothMat.emissiveIntensity = mortgaged ? 0 : 0.14;
      }
      // Half-mast & drooped when mortgaged
      if (this.flagPop <= 0) {
        this.flagClothMesh.position.y = mortgaged ? 1.88 : 3.05;
      }
      this.flagClothMesh.rotation.z = mortgaged ? -0.26 : 0;
    } else {
      this.hadOwner = false;
      this.flagGroup.visible = false;
      this.flagGroup.scale.setScalar(1);
    }
    this.mortgageSign.visible = mortgaged;
    const showSpecialty = Boolean(specialty && !mortgaged);
    if (showSpecialty && !this.hadSpecialty && prevLevel >= 0) {
      this.specialtyPop = 0.65;
    }
    this.hadSpecialty = showSpecialty;
    this.specialtyMesh.visible = showSpecialty;
    return newlyOwned;
  }

  update(dt: number, reduced: boolean) {
    if (this.specialtyMesh.visible) {
      if (this.specialtyPop > 0) {
        this.specialtyPop = reduced ? 0 : Math.max(0, this.specialtyPop - dt);
        const t = 1 - this.specialtyPop / 0.65;
        const s = reduced ? 1 : Math.max(0.1, Math.sin(t * Math.PI * 0.85) * 1.2);
        this.specialtyMesh.scale.setScalar(s);
      } else if (!reduced) {
        const pulse = 1 + Math.sin(this.flagPhase * 1.5) * 0.06;
        this.specialtyMesh.scale.setScalar(pulse);
      }
    }
    if (this.flagPop > 0) {
      this.flagPop = reduced ? 0 : Math.max(0, this.flagPop - dt);
      const t = 1 - this.flagPop / 0.65;
      const easeOut = 1 - Math.pow(1 - t, 3);
      const targetY = this.mortgaged ? 1.88 : 3.05;
      this.flagClothMesh.position.y = reduced ? targetY : 0.75 + (targetY - 0.75) * easeOut;
      const bounce = reduced ? 1 : 1 + Math.sin(t * Math.PI) * 0.24;
      this.flagGroup.scale.setScalar(bounce);
    }
    if (this.flagGroup.visible && !reduced && !this.mortgaged) {
      this.flagPhase += dt * 3.6;
      this.flagClothMesh.rotation.y = Math.sin(this.flagPhase) * 0.22;
      this.flagClothMesh.rotation.z = Math.cos(this.flagPhase * 0.85) * 0.06;
    }
    for (let i = 0; i < this.stagePops.length; i++) {
      if (this.stagePops[i] > 0) {
        this.stagePops[i] = reduced ? 0 : Math.max(0, this.stagePops[i] - dt);
        const t = 1 - this.stagePops[i] / 0.62;
        const overshoot = reduced ? 1 : t < 1 ? Math.sin(t * Math.PI * 0.88) * 1.14 : 1;
        const sy = Math.max(0.05, overshoot);
        const sxz = reduced ? 1 : Math.max(0.6, 1 + (1 - sy) * 0.18);
        this.upgradeGroups[i].scale.set(sxz, sy, sxz);
      } else if (this.upgradeGroups[i].scale.y !== 1 || this.upgradeGroups[i].scale.x !== 1) {
        this.upgradeGroups[i].scale.set(1, 1, 1);
      }
    }
    if (!this.pop) return;
    this.pop = reduced ? 0 : Math.max(0, this.pop - dt);
    const s = this.baseScale || this.group.scale.x;
    this.group.scale.y = s * (1 + Math.sin(this.pop * 11) * this.pop * 0.38);
  }

  dispose() {
    for (const sign of this.house.children) if (sign instanceof T.Mesh) sign.material.map?.dispose();
    this.crop?.geometry.dispose();
    if (this.crop) (this.crop.material as T.Material).dispose();
    this.level1Extra?.geometry.dispose();
    if (this.level1Extra) (this.level1Extra.material as T.Material).dispose();
    for (const ug of this.upgradeGroups) {
      ug.geometry.dispose();
      (ug.material as T.Material).dispose();
    }
    this.flagGroup.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose();
        // Keep shared cached flag textures alive across instances
        const mat = o.material as T.MeshStandardMaterial;
        if (mat !== this.flagClothMat) mat.dispose();
      }
    });
    this.flagClothMat.dispose();
    this.mortgageSign.geometry.dispose();
    const mm = this.mortgageSign.material as T.MeshBasicMaterial;
    mm.map?.dispose();
    mm.dispose();
    this.house.geometry.dispose();
    (this.house.material as T.Material).dispose();
  }
}
