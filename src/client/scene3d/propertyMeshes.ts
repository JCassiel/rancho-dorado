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
  // Detail the roofs and foreground of the valley lots.
  if ([3,9,11,14,16,18,19,23,37,39].includes(id)) {
    const ridge = id>=37 ? 1.32 : 1.01;
    for (const k of pair) {
      for(let i=-2;i<=2;i++)
        box(id===23?white:'#5f3337', k*.365,ridge+.062,i*.21,.87,.025,.024,-k*.54);
      box(wood,k*.39,.37,.52,.35,.09,.14);
      for(let i=-1;i<=1;i++) ball(i===0?white:'#ff8070',k*.39+i*.11,.46,.55,.062);
    }
  }
  if(id===3) {
    for(const k of pair) art.add(new T.CylinderGeometry(.17,.17,.33,9),honey,k*.67,.29,.54);
  } else if(id===9) {
    box(water,0,.12,.65,1.59,.035,.3);
    for(let i=-2;i<=2;i++) box(wood,i*.13,.17,.64,.11,.05,.34);
  } else if(id===18) {
    art.add(new T.CylinderGeometry(.23,.23,1.08,9),'#bfcac7',.69,.64,-.22);
    art.add(new T.ConeGeometry(.28,.3,9),red,.69,1.32,-.22);
  } else if(id===34) {
    for(const k of pair) art.add(new T.OctahedronGeometry(.22).scale(.7,2,1),'#af8eee',k*.59,.58,.43,k*.25);
  } else if(id===37) {
    box(dark,0,2.33,0,.05,.57,.05);
    box(red,.2,2.5,0,.37,.21,.05);
  } else if(id===39) {
    for(const k of pair) tree(k*.75,.37,.77);
  }
  if(wet) {
    for(let i=-2;i<=2;i++) box(white,i*.31,.131,.53-.09*(i%2),.21,.026,.035);
  } else {
    for(let i=-2;i<=2;i++) box('#ffe6ac',i*.18,.129,.56,.16,.04,.16,0,.13*i);
    // Low rustic wooden fence corners framing each land lot
    for (const k of pair) {
      box(dark, k * 0.88, 0.24, -0.54, 0.08, 0.28, 0.08);
      box(dark, k * 0.88, 0.24, 0.54, 0.08, 0.28, 0.08);
      box(wood, k * 0.88, 0.3, 0, 0.05, 0.06, 1.08);
      box(wood, k * 0.88, 0.19, 0, 0.05, 0.06, 1.08);
    }
  }
  // Thematic hay bales / tiny ranch animals on classic valley lots
  if (id === 1 || id === 3 || id === 18) {
    art.add(new T.CylinderGeometry(0.14, 0.14, 0.24, 8).rotateZ(Math.PI / 2), honey, -0.68, 0.22, 0.42);
    // Little hen / sheep beside the barn or crops
    ball(white, 0.55, 0.22, 0.48, 0.11);
    ball(dark, 0.65, 0.24, 0.48, 0.06);
  } else if (id === 19 || id === 14) {
    art.cyl('#7A4424', -0.72, 0.24, 0.42, 0.12, 0.11, 0.26, 8);
  } else if (id === 39 || id === 37) {
    for (const k of pair) {
      box(dark, k * 0.64, 0.28, 0.54, 0.08, 0.34, 0.08);
      ball('#FFE88A', k * 0.64, 0.48, 0.54, 0.075);
    }
  }
  for (const k of pair) ball(wet ? white : leaf, 0.75 * k, 0.17, 0.46, 0.14);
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
    case 1: // Basket of groceries
      box(wood,0,1.3,-.18,1.07,.24,.48);
      for (let i=-2;i<=2;i++) ball([red,leaf,honey,red,mint][i+2],i*.19,1.49,-.14,.15);
      break;
    case 3:
      for(let i=0;i<5;i++) drum(0,1.22+i*.08,.49,.078,i%2?honey:white);
      for(let i=-1;i<=1;i++) ball(wood,i*.24,1.62,i*.12-.14,.044);
      break;
    case 6:
      for(const k of pair) {
        box(k<0?red:teal,k*.32,1.26,-.18,.62,.11,.72,k*.17);
        for(let i=-1;i<=1;i++) box(white,k*.32,1.34,-.17+i*.16,.43,.035,.05,k*.17);
      }
      break;
    case 8:
      ball('#f77ab1',0,1.5,-.2,.36);
      for(const k of pair) art.add(new T.ConeGeometry(.28,.44,6),mint,k*.5,1.5,-.2,k*1.57);
      break;
    case 9: // Open taco and chopped coriander
      for(const k of pair) art.add(new T.CylinderGeometry(.48,.48,.09,16).rotateX(k*.98),honey,0,1.45,-.15+k*.2);
      for(let i=-2;i<=2;i++) ball(i%2?leaf:red,i*.18,1.67,-.15,.13);
      break;
    case 11:
      for (const a of [0,Math.PI/2]) box(mint,0,1.56,-.22,.24,.85,.3,a);
      break;
    case 13:
      for(const k of pair) {
        drum(k*.29,1.41,.24,.48,k<0?porcelain:mint);
        drum(k*.29,1.7,.19,.1,plum);
      }
      break;
    case 14:
      art.add(new T.SphereGeometry(.45,12,8).scale(1.55,.65,.85), '#ce712c',0,1.36,-.19);
      for(let i=-1;i<=1;i++) box(white,i*.29,1.63,-.19,.085,.04,.43,0,.3);
      break;
    case 16:
      box(wood,0,1.31,0,1.36,.15,.16,.17);
      box('#49586e',.5,1.39,0,.32,.26,.8,.17);
      break;
    case 18:
      for(const k of pair) {
        ring(-.44,1.34+k*.13,.16,red);
        box('#deeee7',.23,1.37,-.14,.97,.12,.1,-k*.32);
      }
      ball(honey,0,1.4,-.11,.09);
      break;
    case 19:
      drum(0,1.34,.44,.37,'#b64d28');
      drum(0,1.55,.47,.09,teal);
      ball(wood,0,1.66,-.14,.13);
      for(const k of pair) box(wood,k*.5,1.45,-.14,.28,.1,.16);
      break;
    case 21:
      ball('#ff9335',0,1.52,-.2,.39);
      box(leaf,.2,1.88,-.2,.43,.09,.23,.34);
      break;
    case 23:
      art.add(new T.ConeGeometry(.24,.48,8).rotateZ(Math.PI),honey,0,1.39,-.13);
      for(const k of pair) ball(k<0?mint:'#ff93b2',k*.18,1.68,-.13,.23);
      ball(white,0,1.95,-.13,.2);
      break;
    case 24:
      for(let i=-3;i<=3;i++) box(i%2?white:red,i*.22,1.63,-.15,.22,.12,.84);
      for(const k of pair) box(wood,k*.66,1.4,-.15,.08,.5,.08);
      break;
    case 26:
      ring(0,1.49,.37,plum);
      drum(0,1.42,.23,.2,'#a3acbd');
      break;
    case 27:
      for(const k of pair) {
        ring(k*.4,1.47,.28,dark);
        box(red,k*.18,1.49,-.13,.54,.08,.09,k*.61);
      }
      break;
    case 29:
      box(teal,0,1.39,-.38,1.26,.48,.22);
      for(const k of pair) {
        box(mint,k*.3,1.26,-.02,.57,.21,.48);
        box(teal,k*.64,1.37,-.12,.15,.32,.56);
      }
      break;
    case 31:
      ring(.38,1.44,.19,porcelain);
      drum(0,1.4,.36,.43,porcelain);
      drum(0,1.62,.3,.03,dark);
      break;
    case 32:
      for(let i=0;i<8;i++) ball('#ff789d',.29*Math.cos(i*.785),1.42,-.15+.29*Math.sin(i*.785),.16);
      ball(honey,0,1.5,-.15,.2);
      break;
    case 34:
      box(wood,-.22,1.51,-.18,.52,.66,.44);
      box(wood,.13,1.32,-.18,1.02,.31,.45);
      box(dark,.13,1.21,-.18,1.1,.09,.49);
      break;
    case 37:
      drum(0,1.31,.48,.23,plum);
      for(let i=0;i<5;i++) ball(white,.31*Math.cos(i*1.257),1.43,-.14+.31*Math.sin(i*1.257),.094);
      break;
    case 39:
      for(const k of pair) {
        ball(k<0?'#ad4830':teal,k*.32,1.44,-.14,.29);
        drum(k*.32,1.71,.18,.14,honey);
        drum(k*.32,1.79,.12,.02,dark);
      }
      break;
    case 12:
      drum(0,1.45,.47,.56,water);
      drum(0,1.75,.5,.06,teal);
      break;
    case 28:
      for(const k of pair) box(honey,k*.08,1.57+k*.16,-.2,.19,.57,.18,-.55);
      break;
    default: // Route stops
      box(teal,0,1.38,-.17,1.43,.36,.52);
      for(let i=-2;i<=2;i++) box(white,i*.24,1.42,.1,.17,.17,.04);
      for(const k of pair) ball(dark,k*.42,1.24,.1,.13);
  }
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
  roofSign(art,id);
  // Glazed cornice, brass fittings and a pair of planters at the entrance.
  for(const k of [-1,1]){
    box(white,k*.78,.64,.3,.08,.89,.09);
    box(wood,k*.69,.23,.58,.25,.21,.24);
    ball(leaf,k*.69,.39,.58,.14);
    ball(k<0?honey:'#fa8293',k*.69,.5,.58,.082);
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
  drawFittedName(ctx, label, { x: 16, y: 9, width: 352, height: 70 }, 42, 2, 'sans-serif');
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const sign = new T.Mesh(new T.PlaneGeometry(1.74, 0.44), new T.MeshBasicMaterial({ map }));
  sign.rotation.x = -0.78;
  sign.position.set(0, 1.21, 0.53);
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
  private upgradeGroups: T.Mesh[] = [];
  private stagePops: number[] = [];
  private level = -1;
  private mortgaged = false;
  private pop = 0;
  private flagPop = 0;
  private flagPhase = 0;
  private hadOwner = false;
  private baseScale = 1;

  constructor(id: number, label?: string) {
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

    // Owner flagpole standing clearly beside the lot with emblem texture
    this.flagGroup = new T.Group();
    this.flagGroup.position.set(-0.98, 0, 0.56);
    const pole = new T.Mesh(
      new T.CylinderGeometry(0.04, 0.052, 1.88, 6),
      new T.MeshStandardMaterial({ color: '#5C341B', roughness: 0.78 }),
    );
    pole.position.y = 0.94;
    pole.castShadow = true;
    const finial = new T.Mesh(
      new T.SphereGeometry(0.1, 8, 6),
      new T.MeshStandardMaterial({ color: '#F4C430', roughness: 0.28, metalness: 0.6 }),
    );
    finial.position.y = 1.9;
    this.flagClothMat = new T.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.62,
      side: T.DoubleSide,
    });
    this.flagClothMesh = new T.Mesh(new T.BoxGeometry(0.72, 0.44, 0.04), this.flagClothMat);
    this.flagClothMesh.position.set(0.37, 1.62, 0);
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

  updateState(
    level: number,
    mortgaged: boolean,
    ownerColor?: string | null,
    ownerInitial?: string | null,
    ownerSymbol?: string | null,
    colorblind = false,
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
    this.house.scale.y = mortgaged ? 0.72 : 1 + Math.min(level, 5) * 0.07;
    this.house.scale.x = this.house.scale.z = mortgaged ? 0.84 : 1;
    (this.house.material as T.MeshStandardMaterial).color.set(mortgaged ? '#8A8A9A' : '#ffffff');

    if (ownerColor) {
      if (!this.hadOwner && prevLevel >= 0) this.flagPop = 0.48;
      this.hadOwner = true;
      this.flagGroup.visible = true;
      const initial = (ownerInitial || 'R').slice(0, 1).toUpperCase();
      const sym = ownerSymbol || '●';
      const flagKey = `${ownerColor}|${initial}|${sym}|${colorblind ? 1 : 0}`;
      if (flagKey !== this.lastFlagKey) {
        this.lastFlagKey = flagKey;
        let tex = flagTexCache.get(flagKey);
        if (!tex) {
          tex = createFlagTexture(ownerColor, initial, sym, colorblind);
          flagTexCache.set(flagKey, tex);
        }
        this.flagClothMat.map = tex;
        this.flagClothMat.color.set(mortgaged ? '#A5A0A0' : '#FFFFFF');
        this.flagClothMat.needsUpdate = true;
      } else {
        this.flagClothMat.color.set(mortgaged ? '#A5A0A0' : '#FFFFFF');
      }
      // Half-mast & drooped when mortgaged
      this.flagClothMesh.position.y = mortgaged ? 1.04 : 1.62;
      this.flagClothMesh.rotation.z = mortgaged ? -0.22 : 0;
    } else {
      this.hadOwner = false;
      this.flagGroup.visible = false;
      this.flagGroup.scale.setScalar(1);
    }
    this.mortgageSign.visible = mortgaged;
  }

  update(dt: number, reduced: boolean) {
    if (this.flagPop > 0) {
      this.flagPop = reduced ? 0 : Math.max(0, this.flagPop - dt);
      const t = 1 - this.flagPop / 0.48;
      const bounce = reduced ? 1 : 1 + Math.sin(t * Math.PI) * 0.38;
      this.flagGroup.scale.setScalar(bounce);
    }
    if (this.flagGroup.visible && !reduced && !this.mortgaged) {
      this.flagPhase += dt * 3.4;
      this.flagClothMesh.rotation.y = Math.sin(this.flagPhase) * 0.14;
    }
    for (let i = 0; i < this.stagePops.length; i++) {
      if (this.stagePops[i] > 0) {
        this.stagePops[i] = reduced ? 0 : Math.max(0, this.stagePops[i] - dt);
        const t = 1 - this.stagePops[i] / 0.62;
        const overshoot = reduced ? 1 : t < 1 ? Math.sin(t * Math.PI * 0.85) * 1.15 : 1;
        const s = Math.max(0.05, overshoot);
        this.upgradeGroups[i].scale.set(1, s, 1);
      } else if (this.upgradeGroups[i].scale.y !== 1) {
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
