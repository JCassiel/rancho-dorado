import * as THREE from 'three';
import type { Season, WeatherType } from '../../shared/types';
import { BOARD_LAYOUT } from './layout';
import { Diorama } from './propertyMeshes';

// Deterministic pseudo-random helper so terrain & props never jitter across reloads.
function hash2(i: number, salt = 0): number {
  const s = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

const SEASON_PALETTE: Record<
  Season,
  {
    meadowA: string;
    meadowB: string;
    hill: string;
    road: string;
    pineA: string;
    pineB: string;
    leafA: string;
    leafB: string;
    water: string;
    mountainRock: string;
    mountainCap: string;
  }
> = {
  primavera: {
    meadowA: '#8CC45B',
    meadowB: '#74B24A',
    hill: '#68A348',
    road: '#D6AE72',
    pineA: '#2E7246',
    pineB: '#3E8A54',
    leafA: '#6CAE44',
    leafB: '#8FC44F',
    water: '#42B6CC',
    mountainRock: '#8598A4',
    mountainCap: '#E8F0E8',
  },
  verano: {
    meadowA: '#95C452',
    meadowB: '#7CB143',
    hill: '#7AA346',
    road: '#DCBA7E',
    pineA: '#286B3E',
    pineB: '#38814E',
    leafA: '#5FA23B',
    leafB: '#88BB44',
    water: '#32AECA',
    mountainRock: '#8A96A0',
    mountainCap: '#EDE6D4',
  },
  otono: {
    meadowA: '#C2A858',
    meadowB: '#B09248',
    hill: '#A67C42',
    road: '#CFA064',
    pineA: '#3A663F',
    pineB: '#4A7848',
    leafA: '#D97B2E',
    leafB: '#E6A83A',
    water: '#4E9EB0',
    mountainRock: '#8E847E',
    mountainCap: '#EFE6DC',
  },
  invierno: {
    meadowA: '#D6E2EA',
    meadowB: '#C3D3DE',
    hill: '#B2C5D3',
    road: '#B8A893',
    pineA: '#315C4F',
    pineB: '#467465',
    leafA: '#9EB3BE',
    leafB: '#DCE8F0',
    water: '#7CC0D6',
    mountainRock: '#8796A8',
    mountainCap: '#F5F8FC',
  },
};

function skyColorsFor(weather: WeatherType, season: Season): { top: string; mid: string; horizon: string; fog: string; fogDensity: number } {
  if (weather === 'atardecer') {
    return { top: '#5D6E9E', mid: '#E39A72', horizon: '#F9D6A4', fog: '#F0C79B', fogDensity: 0.0046 };
  }
  if (weather === 'lluvia') {
    return { top: '#6D8294', mid: '#9EB0BE', horizon: '#C8D4DD', fog: '#BFCBD5', fogDensity: 0.0068 };
  }
  if (weather === 'niebla') {
    return { top: '#B9C4C8', mid: '#D9DDD8', horizon: '#ECE7DC', fog: '#E7E2D8', fogDensity: 0.0092 };
  }
  if (season === 'invierno') {
    return { top: '#7AA6CC', mid: '#B9D4E6', horizon: '#E6EFF5', fog: '#DCE7EF', fogDensity: 0.0044 };
  }
  if (season === 'otono') {
    return { top: '#6C9CC2', mid: '#C8D3C8', horizon: '#F3DFBE', fog: '#ECD8B8', fogDensity: 0.0043 };
  }
  return { top: '#5DA3D6', mid: '#A8D4EC', horizon: '#F4E6CC', fog: '#EDE0C8', fogDensity: 0.0038 };
}

function terrainHeight(x: number, z: number): number {
  const halfBoard = BOARD_LAYOUT.span / 2 + 2.6;
  const distToEdge = Math.max(Math.abs(x), Math.abs(z)) - halfBoard;
  if (distToEdge <= 0) return -0.86;
  // Smooth plateau fade so the ranch sits solidly in the valley floor
  const blend = THREE.MathUtils.clamp(distToEdge / 18, 0, 1);
  const smooth = blend * blend * (3 - 2 * blend);

  // Carve gentle access roads along +X, -X, +Z, -Z
  const roadMask = Math.min(
    THREE.MathUtils.smoothstep(Math.abs(x), 4.0, 9.5),
    THREE.MathUtils.smoothstep(Math.abs(z), 4.0, 9.5),
  );

  // Shallow meandering creek trench along the west-southwest outer flank
  const creekCenterZ = 40 + Math.sin(x * 0.055) * 9;
  const creekDist = Math.abs(z - creekCenterZ);
  const creekCarve = (1 - THREE.MathUtils.smoothstep(creekDist, 3.8, 9.5)) * 2.25;

  const ridge =
    Math.sin(x * 0.042 + 0.5) * Math.cos(z * 0.038 - 0.3) * 5.2 +
    Math.sin((x + z) * 0.028) * 3.1 +
    Math.cos(x * 0.08 - z * 0.07) * 1.2;

  const outerLift = Math.pow(THREE.MathUtils.clamp((Math.hypot(x, z) - 46) / 62, 0, 1), 1.6) * 9.5;
  const h = -0.86 + smooth * (Math.max(0, ridge + 2.0) * (0.38 + 0.62 * roadMask) + outerLift) - creekCarve * smooth;
  return h;
}

function createSkyTexture(top: string, mid: string, horizon: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, top);
  grad.addColorStop(0.42, mid);
  grad.addColorStop(0.62, horizon);
  grad.addColorStop(1.0, horizon);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class RanchEnvironment {
  public readonly group = new THREE.Group();

  private skyMesh: THREE.Mesh;
  private skyMat: THREE.MeshBasicMaterial;
  private skyTex: THREE.CanvasTexture;
  private terrainGeo: THREE.PlaneGeometry;
  private terrainMat: THREE.MeshStandardMaterial;
  private terrainMesh: THREE.Mesh;
  private waterMesh: THREE.Mesh;
  private waterMat: THREE.MeshStandardMaterial;
  private waterGeo: THREE.PlaneGeometry;
  private mountainMesh: THREE.Mesh;
  private mountainMat: THREE.MeshStandardMaterial;

  private pineTrunks: THREE.InstancedMesh;
  private pineCrowns: THREE.InstancedMesh;
  private leafTrunks: THREE.InstancedMesh;
  private leafCrowns: THREE.InstancedMesh;
  private bushes: THREE.InstancedMesh;
  private rocks: THREE.InstancedMesh;
  private staticProps: THREE.Mesh;

  private currentWeather: WeatherType = 'sol';
  private currentSeason: Season = 'primavera';
  private city: boolean;
  private costa: boolean;
  private sierra: boolean;
  private desierto: boolean;
  private urbanVehicles: Array<{ group: THREE.Group; offset: number; speed: number; radius: number }> = [];

  constructor(private readonly scene: THREE.Scene, mapOrCity: boolean | 'valle' | 'mexico' | 'costa' | 'sierra' | 'desierto' = false) {
    this.city = mapOrCity === true || mapOrCity === 'mexico';
    this.costa = mapOrCity === 'costa';
    this.sierra = mapOrCity === 'sierra';
    this.desierto = mapOrCity === 'desierto';

    // 1. Sky dome with soft vertical gradient
    const sky = this.costa
      ? { top: '#2998cf', mid: '#8ce3ef', horizon: '#fff3da', fog: '#a8ecf5', fogDensity: 0.0042 }
      : this.sierra
        ? { top: '#3d7099', mid: '#9bc4d8', horizon: '#e6f2f5', fog: '#cde2eb', fogDensity: 0.0052 }
        : this.desierto
          ? { top: '#d98a4a', mid: '#f5c784', horizon: '#fde9c2', fog: '#f5d7a3', fogDensity: 0.0045 }
      : this.city
        ? { top: '#4a89c7', mid: '#f2b880', horizon: '#fce1b6', fog: '#f5d2a6', fogDensity: 0.004 }
        : skyColorsFor('sol', 'primavera');
    this.skyTex = createSkyTexture(sky.top, sky.mid, sky.horizon);
    this.skyMat = new THREE.MeshBasicMaterial({
      map: this.skyTex,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(210, 24, 16), this.skyMat);
    this.group.add(this.skyMesh);

    // Subtle atmospheric fog to add depth without softening the readable board
    this.scene.fog = new THREE.FogExp2(sky.fog, sky.fogDensity);

    // 2. Rolling valley terrain
    this.terrainGeo = new THREE.PlaneGeometry(290, 290, 56, 56);
    this.terrainGeo.rotateX(-Math.PI / 2);
    const pos = this.terrainGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, terrainHeight(x, z));
    }
    this.terrainGeo.computeVertexNormals();

    this.terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.0,
      flatShading: true,
    });
    this.terrainMesh = new THREE.Mesh(this.terrainGeo, this.terrainMat);
    this.terrainMesh.receiveShadow = true;
    this.group.add(this.terrainMesh);

    // 3. Winding creek water ribbon on the south-west outer edge
    this.waterGeo = new THREE.PlaneGeometry(220, 12.5, 44, 2);
    this.waterGeo.rotateX(-Math.PI / 2);
    const wPos = this.waterGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < wPos.count; i++) {
      const wx = wPos.getX(i);
      const wz = wPos.getZ(i);
      wPos.setZ(i, wz + Math.sin(wx * 0.055) * 9);
    }
    this.waterGeo.computeVertexNormals();
    this.waterMat = new THREE.MeshStandardMaterial({
      color: SEASON_PALETTE.primavera.water,
      roughness: 0.22,
      metalness: 0.14,
      transparent: true,
      opacity: 0.88,
    });
    this.waterMesh = new THREE.Mesh(this.waterGeo, this.waterMat);
    this.waterMesh.position.set(0, -1.12, 40);
    this.waterMesh.receiveShadow = true;
    this.group.add(this.waterMesh);

    // 4. Low-poly distant mountain ring (baked into 1 draw call)
    this.mountainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.92,
    });
    this.mountainMesh = new THREE.Mesh(this.buildMountains('primavera'), this.mountainMat);
    this.group.add(this.mountainMesh);

    // 5. Instanced trees, bushes & rocks outside board & roads
    const dummy = new THREE.Object3D();
    const halfClear = BOARD_LAYOUT.span / 2 + 12.5;
    const isClearZone = (x: number, z: number) => {
      if (Math.abs(x) < halfClear && Math.abs(z) < halfClear) return false;
      // Keep crossroad axes open
      if (Math.abs(x) < 6.4 || Math.abs(z) < 6.4) return false;
      // Keep creek ribbon clear
      const creekZ = 40 + Math.sin(x * 0.055) * 9;
      if (Math.abs(z - creekZ) < 6.2) return false;
      return true;
    };

    const pinePts: Array<{ x: number; z: number; s: number; rot: number }> = [];
    for (let i = 0; i < 240 && pinePts.length < 72; i++) {
      const angle = hash2(i, 1) * Math.PI * 2;
      const dist = 44 + hash2(i, 2) * 48;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      if (!isClearZone(x, z)) continue;
      pinePts.push({ x, z, s: 0.78 + hash2(i, 3) * 0.55, rot: hash2(i, 4) * Math.PI * 2 });
    }

    this.pineTrunks = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.24, 0.36, 2.2, 6),
      new THREE.MeshStandardMaterial({ color: '#6E452A', roughness: 0.9 }),
      pinePts.length,
    );
    this.pineCrowns = new THREE.InstancedMesh(
      new THREE.ConeGeometry(1.75, 4.9, 7),
      new THREE.MeshStandardMaterial({ color: SEASON_PALETTE.primavera.pineA, roughness: 0.85, flatShading: true }),
      pinePts.length * 2,
    );
    this.pineCrowns.castShadow = true;
    this.pineCrowns.receiveShadow = true;

    pinePts.forEach((p, idx) => {
      const y = terrainHeight(p.x, p.z);
      dummy.position.set(p.x, y + 1.0 * p.s, p.z);
      dummy.rotation.set(0, p.rot, 0);
      dummy.scale.setScalar(p.s);
      dummy.updateMatrix();
      this.pineTrunks.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(p.x, y + 3.4 * p.s, p.z);
      dummy.scale.set(p.s, p.s, p.s);
      dummy.updateMatrix();
      this.pineCrowns.setMatrixAt(idx * 2, dummy.matrix);

      dummy.position.set(p.x, y + 5.2 * p.s, p.z);
      dummy.scale.set(p.s * 0.72, p.s * 0.72, p.s * 0.72);
      dummy.updateMatrix();
      this.pineCrowns.setMatrixAt(idx * 2 + 1, dummy.matrix);
    });
    this.pineTrunks.instanceMatrix.needsUpdate = true;
    this.pineCrowns.instanceMatrix.needsUpdate = true;
    this.group.add(this.pineTrunks, this.pineCrowns);

    const leafPts: Array<{ x: number; z: number; s: number; rot: number }> = [];
    for (let i = 0; i < 200 && leafPts.length < 36; i++) {
      const angle = hash2(i, 11) * Math.PI * 2;
      const dist = 42 + hash2(i, 12) * 42;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      if (!isClearZone(x, z)) continue;
      leafPts.push({ x, z, s: 0.8 + hash2(i, 13) * 0.45, rot: hash2(i, 14) * Math.PI * 2 });
    }
    this.leafTrunks = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.26, 0.4, 2.3, 6),
      new THREE.MeshStandardMaterial({ color: '#784C30', roughness: 0.9 }),
      leafPts.length,
    );
    this.leafCrowns = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(1.75, 0),
      new THREE.MeshStandardMaterial({ color: SEASON_PALETTE.primavera.leafA, roughness: 0.85, flatShading: true }),
      leafPts.length,
    );
    this.leafCrowns.castShadow = true;
    this.leafCrowns.receiveShadow = true;
    leafPts.forEach((p, idx) => {
      const y = terrainHeight(p.x, p.z);
      dummy.position.set(p.x, y + 1.1 * p.s, p.z);
      dummy.rotation.set(0, p.rot, 0);
      dummy.scale.setScalar(p.s);
      dummy.updateMatrix();
      this.leafTrunks.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(p.x, y + 3.2 * p.s, p.z);
      dummy.scale.set(p.s * 1.15, p.s * 0.92, p.s * 1.1);
      dummy.updateMatrix();
      this.leafCrowns.setMatrixAt(idx, dummy.matrix);
    });
    this.leafTrunks.instanceMatrix.needsUpdate = true;
    this.leafCrowns.instanceMatrix.needsUpdate = true;
    this.group.add(this.leafTrunks, this.leafCrowns);

    const bushPts: Array<{ x: number; z: number; s: number }> = [];
    for (let i = 0; i < 200 && bushPts.length < 36; i++) {
      const angle = hash2(i, 21) * Math.PI * 2;
      const dist = 30 + hash2(i, 22) * 34;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      if (!isClearZone(x, z)) continue;
      bushPts.push({ x, z, s: 0.7 + hash2(i, 23) * 0.7 });
    }
    this.bushes = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(0.95, 0),
      new THREE.MeshStandardMaterial({ color: SEASON_PALETTE.primavera.leafB, roughness: 0.9, flatShading: true }),
      bushPts.length,
    );
    this.bushes.receiveShadow = true;
    bushPts.forEach((p, idx) => {
      const y = terrainHeight(p.x, p.z);
      dummy.position.set(p.x, y + 0.42 * p.s, p.z);
      dummy.rotation.set(0, hash2(idx, 24) * 3, 0);
      dummy.scale.set(p.s * 1.2, p.s * 0.68, p.s);
      dummy.updateMatrix();
      this.bushes.setMatrixAt(idx, dummy.matrix);
    });
    this.bushes.instanceMatrix.needsUpdate = true;
    this.group.add(this.bushes);

    const rockPts: Array<{ x: number; z: number; s: number }> = [];
    for (let i = 0; i < 160 && rockPts.length < 24; i++) {
      const angle = hash2(i, 31) * Math.PI * 2;
      const dist = 34 + hash2(i, 32) * 48;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      if (Math.abs(x) < halfClear && Math.abs(z) < halfClear) continue;
      rockPts.push({ x, z, s: 0.65 + hash2(i, 33) * 1.1 });
    }
    this.rocks = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(1.1, 0),
      new THREE.MeshStandardMaterial({ color: '#8F8A82', roughness: 0.94, flatShading: true }),
      rockPts.length,
    );
    this.rocks.receiveShadow = true;
    rockPts.forEach((p, idx) => {
      const y = terrainHeight(p.x, p.z);
      dummy.position.set(p.x, y + 0.35 * p.s, p.z);
      dummy.rotation.set(hash2(idx, 34), hash2(idx, 35), 0);
      dummy.scale.set(p.s * 1.3, p.s * 0.65, p.s);
      dummy.updateMatrix();
      this.rocks.setMatrixAt(idx, dummy.matrix);
    });
    this.rocks.instanceMatrix.needsUpdate = true;
    this.group.add(this.rocks);

    // 6. Baked perimeter ranch props: wooden fences flanking roads, hay bales & distant barns
    this.staticProps = this.buildPerimeterProps();
    this.group.add(this.staticProps);

    this.colorTerrain('primavera');

    if (this.costa) {
      // Remove all ranch trees, bushes, fences & hay bales in Puerto Brisa
      this.pineTrunks.visible = false;
      this.pineCrowns.visible = false;
      this.leafTrunks.visible = false;
      this.leafCrowns.visible = false;
      this.bushes.visible = false;
      this.staticProps.visible = false;
      this.terrainMesh.visible = false;
      this.mountainMesh.visible = false;
      this.rocks.visible = false;

      // Full surrounding turquoise ocean positioned safely below beach slabs & board plinth
      const oldWater = this.waterMesh.geometry;
      this.waterGeo = new THREE.PlaneGeometry(340, 340);
      this.waterGeo.rotateX(-Math.PI / 2);
      this.waterMesh.geometry = this.waterGeo;
      oldWater.dispose();
      this.waterMesh.position.set(0, -0.82, 0);
      this.waterMat.color.set('#18a2ba');
      this.waterMat.roughness = 0.16;
      this.waterMat.polygonOffset = true;
      this.waterMat.polygonOffsetFactor = 2;
      this.waterMat.polygonOffsetUnits = 2;

      // Dedicated coastal exterior: sandy beach ring, 12 palms, 4 wooden docks & 4 sailboats
      this.group.add(this.buildCoastalExterior());
    } else if (this.city) {
      // Remove ALL country/farm trees, bushes, rocks, hay bales, hills & creek in Barrio del Comal
      this.pineTrunks.visible = false;
      this.pineCrowns.visible = false;
      this.leafTrunks.visible = false;
      this.leafCrowns.visible = false;
      this.bushes.visible = false;
      this.rocks.visible = false;
      this.staticProps.visible = false;
      this.terrainMesh.visible = false;
      this.mountainMesh.visible = false;
      this.waterMesh.visible = false;

      // Dedicated urban exterior: sidewalks, asphalt avenues, crosswalks, 16 colorful buildings, traffic lights & moving cars
      this.group.add(this.buildUrbanExterior());
    }
  }

  private buildUrbanExterior(): THREE.Group {
    const g = new THREE.Group();
    const art = new Diorama();

    // Flat warm quarry-stone urban ground spanning well past the board
    art.box('#c7b49e', 0, -1.02, 0, 260, 0.36, 260);
    // Darker asphalt perimeter avenue loop strictly outside the playable board plinth (±29.7)
    const roadR = 35.5;
    const roadW = 5.4;
    for (const k of [-1, 1]) {
      art.box('#454a5c', 0, -0.78, k * roadR, roadR * 2 + roadW, 0.14, roadW);
      art.box('#454a5c', k * roadR, -0.78, 0, roadW, 0.14, roadR * 2 - roadW);
      // White dashed lane markings
      for (let i = -30; i <= 30; i += 4.6) {
        art.box('#f7f2e4', i, -0.7, k * roadR, 1.9, 0.03, 0.24);
        art.box('#f7f2e4', k * roadR, -0.7, i, 0.24, 0.03, 1.9);
      }
      // Crisp crosswalk zebra stripes near the center of each avenue
      for (let z = -1.9; z <= 1.9; z += 0.95) {
        art.box('#fffdf7', -1.8, -0.69, k * roadR + z, 2.2, 0.03, 0.48);
        art.box('#fffdf7', k * roadR + z, -0.69, -1.8, 0.48, 0.03, 2.2);
      }
    }

    // 16 colorful Mexican urban buildings — compact and set far back (±51.5) so they never block tiles or cards
    const bColors = ['#d95d39', '#2b6ea3', '#e8a838', '#cf5c78', '#2f9b86', '#e67d4f', '#f4e3c6', '#6e529b'];
    const spots: Array<[number, number, number, number, number]> = [];
    const buildRing = 51.5;
    for (const i of [-30, -10, 10, 30]) {
      spots.push([i, -buildRing, 6.4, 3.6 + Math.abs(i % 5) * 0.45, 5.2]);
      spots.push([i, buildRing, 6.4, 3.4 + Math.abs((i + 3) % 5) * 0.45, 5.2]);
      spots.push([-buildRing, i, 5.2, 3.8 + Math.abs((i + 2) % 5) * 0.4, 6.4]);
      spots.push([buildRing, i, 5.2, 3.5 + Math.abs((i + 4) % 5) * 0.45, 6.4]);
    }
    spots.forEach(([x, z, w, h, d], idx) => {
      const col = bColors[idx % bColors.length];
      art.box(col, x, h / 2 - 0.84, z, w, h, d);
      // Cornice roof rim
      art.box('#f5ead6', x, h - 0.72, z, w + 0.42, 0.34, d + 0.42);
      // Warm glowing windows facing the board (single tidy row for the lower facade)
      const winCount = 2;
      for (let wi = 0; wi < winCount; wi++) {
        const off = (wi - 0.5) * 2.1;
        if (Math.abs(z) > Math.abs(x)) {
          const faceZ = z < 0 ? z + d / 2 + 0.08 : z - d / 2 - 0.08;
          art.box('#ffe599', x + off, h * 0.52 - 0.25, faceZ, 1.05, 1.0, 0.12);
        } else {
          const faceX = x < 0 ? x + w / 2 + 0.08 : x - w / 2 - 0.08;
          art.box('#ffe599', faceX, h * 0.52 - 0.25, z + off, 0.12, 1.0, 1.05);
        }
      }
      // Colorful street awning at ground level
      const awnCol = idx % 2 === 0 ? '#fff5dc' : '#f4b942';
      if (Math.abs(z) > Math.abs(x)) {
        art.box(awnCol, x, 0.72, z < 0 ? z + d / 2 + 0.52 : z - d / 2 - 0.52, w * 0.72, 0.22, 1.0);
      } else {
        art.box(awnCol, x < 0 ? x + w / 2 + 0.52 : x - w / 2 - 0.52, 0.72, z, 1.0, 0.22, d * 0.72);
      }
    });

    // 4 corner traffic lights (semáforos) + street lamps (farolas) + Talavera planters outside the avenue
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const tx = sx * 39.6;
        const tz = sz * 39.6;
        art.box('#2c3242', tx, 0.65, tz, 0.24, 2.9, 0.24);
        art.box('#1f232e', tx, 2.15, tz, 0.54, 1.15, 0.44);
        art.ball('#ef4444', tx, 2.45, tz + sz * 0.24, 0.14);
        art.ball('#facc15', tx, 2.15, tz + sz * 0.24, 0.14);
        art.ball('#22c55e', tx, 1.85, tz + sz * 0.24, 0.14);
        // Talavera urban planter beside each outer corner
        const px = sx * 41.2;
        const pz = sz * 41.2;
        art.box('#2b5fa3', px, -0.2, pz, 1.35, 0.95, 1.35);
        art.box('#f8f2e4', px, 0.26, pz, 1.5, 0.18, 1.5);
        art.ball('#3c9454', px, 0.82, pz, 0.72);
      }
    }
    for (const k of [-1, 1]) {
      for (const p of [-22, 0, 22]) {
        art.box('#303448', p, 0.45, k * 39.2, 0.2, 2.5, 0.2);
        art.ball('#ffe07d', p, 1.85, k * 39.2, 0.3);
        art.box('#303448', k * 39.2, 0.45, p, 0.2, 2.5, 0.2);
        art.ball('#ffe07d', k * 39.2, 1.85, p, 0.3);
      }
    }
    g.add(art.bake());

    // 4 moving low-poly cars / delivery truck orbiting the outer asphalt avenue
    const carSpecs = [
      { color: '#e63946', cab: '#fff5e4', offset: 0.0, speed: 0.082, radius: roadR - 1.25, truck: false },
      { color: '#f4b942', cab: '#2b2d42', offset: 0.25, speed: 0.075, radius: roadR + 1.25, truck: false },
      { color: '#2a9d8f', cab: '#fffdf7', offset: 0.52, speed: 0.078, radius: roadR - 1.25, truck: false },
      { color: '#f77f00', cab: '#fff8e6', offset: 0.76, speed: 0.064, radius: roadR + 1.25, truck: true },
    ];
    for (const spec of carSpecs) {
      const vg = new THREE.Group();
      const vd = new Diorama();
      if (spec.truck) {
        vd.box(spec.color, 0, 0.55, -0.5, 1.5, 1.1, 2.2);
        vd.box(spec.cab, 0, 0.48, 1.1, 1.4, 0.9, 1.0);
      } else {
        vd.box(spec.color, 0, 0.38, 0, 1.35, 0.56, 2.5);
        vd.box(spec.cab, 0, 0.82, -0.1, 1.15, 0.46, 1.25);
      }
      for (const wx of [-0.68, 0.68]) {
        for (const wz of [-0.82, 0.82]) {
          vd.box('#22242c', wx, 0.2, wz, 0.24, 0.42, 0.42);
        }
      }
      vg.add(vd.bake());
      vg.position.set(0, -0.7, spec.radius);
      g.add(vg);
      this.urbanVehicles.push({ group: vg, offset: spec.offset, speed: spec.speed, radius: spec.radius });
    }
    return g;
  }

  private buildCoastalExterior(): THREE.Mesh {
    const art = new Diorama();
    // Non-coplanar sandy outer beach ring framing the board (strictly separated from ocean y=-0.82 and plinth)
    for (const k of [-1, 1]) {
      art.box('#eed6a3', 0, -0.54, k * 37, 92, 0.44, 16);
      art.box('#eed6a3', k * 37, -0.56, 0, 16, 0.4, 58);
    }
    // 12 coastal palm trees pushed back from the playable tiles
    const palms: Array<[number, number]> = [
      [-41, -38], [-14, -41], [14, -41], [41, -38],
      [-41, 38], [-14, 41], [14, 41], [41, 38],
      [-44, -12], [-44, 12], [44, -12], [44, 12],
    ];
    for (const [px, pz] of palms) {
      art.box('#8d5b34', px, 1.75, pz, 0.5, 3.8, 0.5);
      for (let f = 0; f < 5; f++) {
        const ang = (f * Math.PI * 2) / 5;
        art.box('#2e9e5b', px + Math.cos(ang) * 1.35, 3.85, pz + Math.sin(ang) * 1.35, 2.4, 0.22, 0.68, 0, ang);
      }
    }
    // 4 wooden docks extending into the turquoise sea + 4 anchored sailboats
    for (const [dx, dz, rot] of [[0, -45, 0], [0, 45, 0], [-45, 0, Math.PI / 2], [45, 0, Math.PI / 2]] as const) {
      art.box('#8c5e35', dx, -0.22, dz, 3.2, 0.24, 10, 0, rot);
      const sx = dx + (dx === 0 ? 5.5 : 0);
      const sz = dz + (dz === 0 ? 5.5 : 0);
      art.box('#7f4f24', sx, -0.25, sz, 2.4, 0.65, 1.2);
      art.box('#fffdf7', sx, 1.5, sz, 0.16, 2.8, 0.16);
      art.add(new THREE.ConeGeometry(0.95, 2.4, 3), '#fffdf7', sx + 0.55, 1.65, sz);
    }
    return art.bake();
  }

  private buildMountains(season: Season): THREE.BufferGeometry {
    const pal = SEASON_PALETTE[season];
    const art = new Diorama();
    const count = 22;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + hash2(i, 41) * 0.14;
      const dist = 98 + hash2(i, 42) * 26;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      const h = 24 + hash2(i, 43) * 26;
      const r = 18 + hash2(i, 44) * 14;
      art.add(new THREE.ConeGeometry(r, h, 6), pal.mountainRock, x, h / 2 - 2.2, z, 0, hash2(i, 45) * Math.PI);
      // Snow/light peak cap on taller ridges
      if (h > 31) {
        const capH = h * 0.34;
        const capR = r * 0.36;
        art.add(new THREE.ConeGeometry(capR, capH, 6), pal.mountainCap, x, h - capH / 2 - 1.9, z, 0, hash2(i, 45) * Math.PI);
      }
    }
    const mesh = art.bake();
    const geo = mesh.geometry;
    (mesh.material as THREE.Material).dispose();
    return geo;
  }

  private buildPerimeterProps(): THREE.Mesh {
    const art = new Diorama();
    const wood = '#8E5A36';
    const woodDark = '#5C371E';
    const hay = '#E5BE5E';
    const halfBoard = BOARD_LAYOUT.span / 2 + 1.6;

    // Wooden ranch fences along the four entry roads (grounded per post & rail midpoint)
    for (const dir of [0, 1, 2, 3]) {
      for (const side of [-1, 1]) {
        for (let step = 0; step < 3; step++) {
          const along = halfBoard + 2.5 + step * 3.8;
          const across = side * 4.4;
          const x = dir === 0 ? across : dir === 1 ? -across : dir === 2 ? along : -along;
          const z = dir === 0 ? along : dir === 1 ? -along : dir === 2 ? across : -across;
          const y = terrainHeight(x, z);
          const rotY = dir < 2 ? Math.PI / 2 : 0;
          art.box(woodDark, x, y + 0.56, z, 0.24, 1.18, 0.24);
          art.box('#B88456', x, y + 1.17, z, 0.28, 0.08, 0.28);
          if (step < 2) {
            const nextAlong = along + 3.8;
            const nx = dir === 0 ? across : dir === 1 ? -across : dir === 2 ? nextAlong : -nextAlong;
            const nz = dir === 0 ? nextAlong : dir === 1 ? -nextAlong : dir === 2 ? across : -across;
            const ny = terrainHeight(nx, nz);
            const mx = (x + nx) * 0.5;
            const mz = (z + nz) * 0.5;
            const my = (y + ny) * 0.5;
            art.box(wood, mx, my + 0.86, mz, 3.84, 0.14, 0.12, 0, rotY);
            art.box(wood, mx, my + 0.46, mz, 3.84, 0.14, 0.12, 0, rotY);
          }
        }
      }
    }

    // Distant charming hay bales & small barns on the rolling hills
    const baleSpots: Array<[number, number]> = [
      [34, 30], [36, 32], [-35, -31], [-37, -29], [38, -32], [-34, 24],
    ];
    for (const [bx, bz] of baleSpots) {
      const y = terrainHeight(bx, bz);
      art.add(new THREE.CylinderGeometry(0.95, 0.95, 1.6, 10).rotateZ(Math.PI / 2), hay, bx, y + 0.78, bz, 0, bx * 0.2);
    }

    // Golden farm crop strips flanking the fields (Valle del Agave signature)
    if (!this.city && !this.costa) {
      const cropPatches: Array<[number, number, number]> = [
        [-28, 30, 0], [28, 30, 0], [-28, -30, 0], [28, -30, 0],
      ];
      for (const [cx, cz] of cropPatches) {
        const y = terrainHeight(cx, cz);
        art.box('#6b4423', cx, y + 0.08, cz, 11, 0.16, 7.6);
        for (let row = -2.6; row <= 2.6; row += 1.3) {
          art.box('#e8a828', cx, y + 0.34, cz + row, 10.2, 0.52, 0.58);
        }
      }
    }

    const barnSpots: Array<[number, number, number, string]> = [
      [48, -42, -0.5, '#C44B39'],
      [-52, -40, 0.45, this.city ? '#3A7499' : '#B8503A'],
      [54, 18, -1.2, this.city ? '#D98E2B' : '#9E4832'],
    ];
    for (const [bx, bz, ry, roofCol] of barnSpots) {
      const y = terrainHeight(bx, bz);
      art.box('#FAF0D7', bx, y + 1.8, bz, 5.4, 3.6, 3.8, 0, ry);
      art.add(new THREE.ConeGeometry(4.2, 2.5, 4), roofCol, bx, y + 4.7, bz, 0, ry + Math.PI / 4);
      // Little silo beside distant barn
      art.add(new THREE.CylinderGeometry(1.05, 1.1, 4.6, 10), '#CCD4D1', bx + Math.cos(ry) * 3.7, y + 2.3, bz - Math.sin(ry) * 3.7);
      art.add(new THREE.ConeGeometry(1.25, 1.2, 10), roofCol, bx + Math.cos(ry) * 3.7, y + 5.1, bz - Math.sin(ry) * 3.7);
    }

    const mesh = art.bake();
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    return mesh;
  }

  private colorTerrain(season: Season): void {
    const pal = SEASON_PALETTE[season];
    const cMeadowA = new THREE.Color(this.costa ? '#eed6a3' : this.sierra ? '#5a7d65' : this.desierto ? '#e3b86d' : pal.meadowA);
    const cMeadowB = new THREE.Color(this.costa ? '#e3c383' : this.sierra ? '#486853' : this.desierto ? '#d49d54' : pal.meadowB);
    const cHill = new THREE.Color(this.costa ? '#d7b572' : this.sierra ? '#6d8278' : this.desierto ? '#c47b43' : pal.hill);
    const cRoad = new THREE.Color(this.costa ? '#f3e3be' : this.sierra ? '#b8b2a6' : this.desierto ? '#eed49b' : this.city ? '#A69C94' : pal.road);
    const cBank = new THREE.Color('#D8BF8A');
    const tmp = new THREE.Color();

    const pos = this.terrainGeo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const halfBoard = BOARD_LAYOUT.span / 2 + 2.2;

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);

      const patch = (Math.sin(x * 0.09) * Math.cos(z * 0.09) + 1) * 0.5;
      tmp.copy(cMeadowA).lerp(cMeadowB, patch);

      if (y > 2.2) {
        tmp.lerp(cHill, THREE.MathUtils.clamp((y - 2.2) / 7.5, 0, 0.72));
      }

      // Warm crossroad dirt paths extending from the 4 board sides
      const onRoad =
        (Math.abs(x) < 4.2 && Math.abs(z) > halfBoard - 1 && Math.abs(z) < 76) ||
        (Math.abs(z) < 4.2 && Math.abs(x) > halfBoard - 1 && Math.abs(x) < 76);
      if (onRoad) tmp.lerp(cRoad, 0.82);

      // Sandy bank near the creek
      const creekZ = 40 + Math.sin(x * 0.055) * 9;
      if (Math.abs(z - creekZ) < 6.4 && y < -0.5) {
        tmp.lerp(cBank, 0.7);
      }

      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    this.terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }

  public setEnvironment(weather: WeatherType, season: Season): void {
    if (weather === this.currentWeather && season === this.currentSeason) return;
    const seasonChanged = season !== this.currentSeason;
    this.currentWeather = weather;
    this.currentSeason = season;

    const sky = skyColorsFor(weather, season);
    const oldSkyTex = this.skyTex;
    this.skyTex = createSkyTexture(sky.top, sky.mid, sky.horizon);
    this.skyMat.map = this.skyTex;
    this.skyMat.needsUpdate = true;
    oldSkyTex.dispose();

    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.set(sky.fog);
      this.scene.fog.density = sky.fogDensity;
    } else {
      this.scene.fog = new THREE.FogExp2(sky.fog, sky.fogDensity);
    }

    if (seasonChanged) {
      const pal = SEASON_PALETTE[season];
      this.colorTerrain(season);
      (this.pineCrowns.material as THREE.MeshStandardMaterial).color.set(pal.pineA);
      (this.leafCrowns.material as THREE.MeshStandardMaterial).color.set(pal.leafA);
      (this.bushes.material as THREE.MeshStandardMaterial).color.set(pal.leafB);
      this.waterMat.color.set(pal.water);

      const oldGeo = this.mountainMesh.geometry;
      this.mountainMesh.geometry = this.buildMountains(season);
      oldGeo.dispose();
    }
  }

  public setThemeTint(bgHex: string): void {
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.set(bgHex);
    }
  }

  public applyThemeOverride(theme: {
    skyTop: string;
    skyMid: string;
    skyHorizon: string;
    fogColor: string;
    fogDensity: number;
    ambientMode: 'clear' | 'rain' | 'fireflies';
  }): void {
    const oldSkyTex = this.skyTex;
    this.skyTex = createSkyTexture(theme.skyTop, theme.skyMid, theme.skyHorizon);
    this.skyMat.map = this.skyTex;
    this.skyMat.needsUpdate = true;
    oldSkyTex.dispose();

    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.set(theme.fogColor);
      this.scene.fog.density = theme.fogDensity;
    } else {
      this.scene.fog = new THREE.FogExp2(theme.fogColor, theme.fogDensity);
    }
    this.terrainMat.roughness = theme.ambientMode === 'rain' ? 0.62 : 0.94;
    this.waterMat.roughness = theme.ambientMode === 'rain' ? 0.14 : 0.25;
  }

  public update(_dt: number, elapsed: number, reducedMotion: boolean): void {
    if (reducedMotion) return;
    // Gentle shimmer / breathing level on the creek water
    this.waterMesh.position.y = (this.costa ? -0.82 : -1.12) + Math.sin(elapsed * 0.9) * 0.04;
    for (const v of this.urbanVehicles) {
      const t = (elapsed * v.speed + v.offset) % 1;
      const side = Math.floor(t * 4);
      const frac = (t * 4) - side;
      const r = v.radius;
      const p = -r + frac * (r * 2);
      if (side === 0) {
        v.group.position.set(p, -0.68, r);
        v.group.rotation.y = Math.PI / 2;
      } else if (side === 1) {
        v.group.position.set(r, -0.68, r - frac * (r * 2));
        v.group.rotation.y = Math.PI;
      } else if (side === 2) {
        v.group.position.set(r - frac * (r * 2), -0.68, -r);
        v.group.rotation.y = -Math.PI / 2;
      } else {
        v.group.position.set(-r, -0.68, -r + frac * (r * 2));
        v.group.rotation.y = 0;
      }
    }
  }

  public dispose(): void {
    this.skyTex.dispose();
    this.skyMat.dispose();
    this.skyMesh.geometry.dispose();
    this.terrainGeo.dispose();
    this.terrainMat.dispose();
    this.waterGeo.dispose();
    this.waterMat.dispose();
    this.mountainMesh.geometry.dispose();
    this.mountainMat.dispose();
    for (const im of [this.pineTrunks, this.pineCrowns, this.leafTrunks, this.leafCrowns, this.bushes, this.rocks]) {
      im.geometry.dispose();
      (im.material as THREE.Material).dispose();
    }
    this.staticProps.geometry.dispose();
    (this.staticProps.material as THREE.Material).dispose();
    for (const v of this.urbanVehicles) {
      v.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          (obj.material as THREE.Material).dispose();
        }
      });
    }
    this.urbanVehicles = [];
  }
}
