import * as THREE from 'three';
import { createFlagTexture, createMortgageSignTexture } from './textures';

export interface PropertyVisualState {
  ownerId: string | null;
  ownerColor: string;
  ownerInitial: string;
  ownerSymbol: string;
  level: number;
  mortgaged: boolean;
}

const WOOD_MAT = new THREE.MeshStandardMaterial({ color: '#8B5A2B', roughness: 0.85 });
const DARK_WOOD_MAT = new THREE.MeshStandardMaterial({ color: '#5A3A1E', roughness: 0.9 });
const SOIL_MAT = new THREE.MeshStandardMaterial({ color: '#6E4726', roughness: 0.95 });
const ROOF_RED_MAT = new THREE.MeshStandardMaterial({ color: '#B84434', roughness: 0.72 });
const ROOF_GOLD_MAT = new THREE.MeshStandardMaterial({ color: '#C98A1A', roughness: 0.65 });
const WALL_CREAM_MAT = new THREE.MeshStandardMaterial({ color: '#F6EBD8', roughness: 0.8 });
const SILO_MAT = new THREE.MeshStandardMaterial({ color: '#C8CFD4', roughness: 0.45, metalness: 0.3 });
const GOLD_MAT = new THREE.MeshStandardMaterial({
  color: '#F4C430',
  roughness: 0.25,
  metalness: 0.75,
});
const WINDOW_GLOW_MAT = new THREE.MeshStandardMaterial({
  color: '#FFE599',
  emissive: '#FFBE3B',
  emissiveIntensity: 0.75,
  roughness: 0.3,
});
const CROP_COLORS = ['#4CAF50', '#F59E0B', '#E53935', '#8BC34A'];

export class PropertyVisualizer {
  public readonly group = new THREE.Group();
  private buildingGroup = new THREE.Group();
  private flagMesh: THREE.Mesh | null = null;
  private mortgageMesh: THREE.Mesh | null = null;
  private vaneMesh: THREE.Mesh | null = null;
  private cropGroup: THREE.Group | null = null;

  private lastKey = '';
  private lastLevel = -1;
  private popTimer = 0;
  private popActive = false;
  private mortgageTex: THREE.CanvasTexture | null = null;
  private flagTex: THREE.CanvasTexture | null = null;

  constructor(private colorblind = false) {
    this.group.add(this.buildingGroup);
  }

  public setColorblind(val: boolean): void {
    if (this.colorblind === val) return;
    this.colorblind = val;
    this.lastKey = '';
  }

  public updateState(state: PropertyVisualState | null): void {
    if (!state || !state.ownerId) {
      if (this.lastKey !== '') {
        this.clear();
        this.lastKey = '';
        this.lastLevel = -1;
      }
      return;
    }

    const key = `${state.ownerId}|${state.ownerColor}|${state.ownerInitial}|${state.ownerSymbol}|${state.level}|${state.mortgaged}|${this.colorblind}`;
    if (key === this.lastKey) return;

    const leveledUp = this.lastLevel >= 0 && state.level > this.lastLevel;
    this.lastKey = key;
    this.lastLevel = state.level;

    this.clear();
    this.buildFence();
    this.buildFlag(state.ownerColor, state.ownerInitial, state.ownerSymbol);
    this.buildStage(state.level);

    if (state.mortgaged) {
      this.buildMortgageSign();
      this.buildingGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj !== this.mortgageMesh && obj !== this.flagMesh) {
          obj.scale.multiplyScalar(0.92);
        }
      });
    }

    if (leveledUp) {
      this.popActive = true;
      this.popTimer = 0;
    }
  }

  private clear(): void {
    while (this.buildingGroup.children.length > 0) {
      this.buildingGroup.remove(this.buildingGroup.children[0]);
    }
    if (this.flagTex) {
      this.flagTex.dispose();
      this.flagTex = null;
    }
    if (this.mortgageTex) {
      this.mortgageTex.dispose();
      this.mortgageTex = null;
    }
    this.flagMesh = null;
    this.mortgageMesh = null;
    this.vaneMesh = null;
    this.cropGroup = null;
  }

  private buildFence(): void {
    const postGeo = new THREE.BoxGeometry(0.06, 0.24, 0.06);
    const corners: [number, number][] = [
      [-0.78, -0.78],
      [0.78, -0.78],
      [-0.78, 0.78],
      [0.78, 0.78],
    ];
    for (const [x, z] of corners) {
      const p = new THREE.Mesh(postGeo, WOOD_MAT);
      p.position.set(x, 0.12, z);
      this.buildingGroup.add(p);
    }
    const railH = new THREE.BoxGeometry(1.56, 0.04, 0.03);
    const railV = new THREE.BoxGeometry(0.03, 0.04, 1.56);
    for (const y of [0.1, 0.19]) {
      const n = new THREE.Mesh(railH, WOOD_MAT);
      n.position.set(0, y, -0.78);
      const s = new THREE.Mesh(railH, WOOD_MAT);
      s.position.set(0, y, 0.78);
      const w = new THREE.Mesh(railV, WOOD_MAT);
      w.position.set(-0.78, y, 0);
      const e = new THREE.Mesh(railV, WOOD_MAT);
      e.position.set(0.78, y, 0);
      this.buildingGroup.add(n, s, w, e);
    }
  }

  private buildFlag(color: string, initial: string, symbol: string): void {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 1.15, 6), DARK_WOOD_MAT);
    pole.position.set(-0.62, 0.58, -0.62);
    pole.castShadow = true;
    this.buildingGroup.add(pole);

    this.flagTex = createFlagTexture(color, initial, symbol, this.colorblind);
    const flagGeo = new THREE.PlaneGeometry(0.56, 0.34, 4, 1);
    flagGeo.translate(0.28, 0, 0);
    const flagMat = new THREE.MeshStandardMaterial({
      map: this.flagTex,
      side: THREE.DoubleSide,
      roughness: 0.65,
    });
    const flag = new THREE.Mesh(flagGeo, flagMat);
    flag.position.set(-0.62, 0.96, -0.62);
    flag.castShadow = true;
    this.flagMesh = flag;
    this.buildingGroup.add(flag);
  }

  private buildStage(level: number): void {
    if (level <= 0) {
      // Surcos con semillas brotando
      for (let i = -1; i <= 1; i++) {
        const furrow = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.08, 0.22), SOIL_MAT);
        furrow.position.set(0, 0.04, i * 0.32);
        this.buildingGroup.add(furrow);
        for (let j = -1; j <= 1; j++) {
          const sprout = new THREE.Mesh(
            new THREE.ConeGeometry(0.055, 0.14, 5),
            new THREE.MeshStandardMaterial({ color: '#66BB6A', roughness: 0.8 }),
          );
          sprout.position.set(j * 0.3, 0.14, i * 0.32);
          this.buildingGroup.add(sprout);
        }
      }
      return;
    }

    if (level === 1) {
      // Cultivos 3D coloridos que se mecen
      const cg = new THREE.Group();
      for (let i = -1; i <= 1; i++) {
        const furrow = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.08, 0.22), SOIL_MAT);
        furrow.position.set(0, 0.04, i * 0.32);
        this.buildingGroup.add(furrow);
        for (let j = -1; j <= 1; j++) {
          const color = CROP_COLORS[(i + j + 4) % CROP_COLORS.length];
          const plant = new THREE.Mesh(
            new THREE.DodecahedronGeometry(0.11, 0),
            new THREE.MeshStandardMaterial({ color, roughness: 0.72 }),
          );
          plant.position.set(j * 0.32, 0.19, i * 0.32);
          plant.castShadow = true;
          cg.add(plant);
        }
      }
      this.cropGroup = cg;
      this.buildingGroup.add(cg);
      return;
    }

    if (level === 2 || level === 3) {
      // Granero pequeño con techo a dos aguas (+ silo en nivel 3)
      const barn = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.46, 0.62), ROOF_RED_MAT);
      barn.position.set(level === 3 ? -0.14 : 0, 0.23, 0.04);
      barn.castShadow = true;
      this.buildingGroup.add(barn);

      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.36, 4), DARK_WOOD_MAT);
      roof.position.set(barn.position.x, 0.64, 0.04);
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1.05, 1, 0.92);
      roof.castShadow = true;
      this.buildingGroup.add(roof);

      const door = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.04), WALL_CREAM_MAT);
      door.position.set(barn.position.x, 0.13, 0.35);
      this.buildingGroup.add(door);

      if (level === 3) {
        const silo = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.85, 10), SILO_MAT);
        silo.position.set(0.42, 0.42, -0.05);
        silo.castShadow = true;
        this.buildingGroup.add(silo);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.185, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), ROOF_RED_MAT);
        cap.position.set(0.42, 0.84, -0.05);
        this.buildingGroup.add(cap);
      }
      return;
    }

    if (level === 4) {
      // Casa rural cálida con chimenea y ventanas iluminadas
      const house = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.56, 0.72), WALL_CREAM_MAT);
      house.position.set(0, 0.28, 0.05);
      house.castShadow = true;
      this.buildingGroup.add(house);

      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.72, 0.42, 4), ROOF_RED_MAT);
      roof.position.set(0, 0.76, 0.05);
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1.06, 1, 0.92);
      roof.castShadow = true;
      this.buildingGroup.add(roof);

      const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.14), DARK_WOOD_MAT);
      chimney.position.set(0.28, 0.86, -0.14);
      this.buildingGroup.add(chimney);

      const winL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.04), WINDOW_GLOW_MAT);
      winL.position.set(-0.24, 0.32, 0.41);
      const winR = winL.clone();
      winR.position.x = 0.24;
      this.buildingGroup.add(winL, winR);

      const door = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.04), WOOD_MAT);
      door.position.set(0, 0.14, 0.41);
      this.buildingGroup.add(door);
      return;
    }

    // Nivel 5: Finca / hacienda completa con terraza, flores y veleta dorada
    const terrace = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.1, 1.05), WOOD_MAT);
    terrace.position.set(0, 0.05, 0.05);
    this.buildingGroup.add(terrace);

    const manor = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.7, 0.76), WALL_CREAM_MAT);
    manor.position.set(0, 0.44, -0.02);
    manor.castShadow = true;
    this.buildingGroup.add(manor);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.8, 0.48, 4), ROOF_GOLD_MAT);
    roof.position.set(0, 1.0, -0.02);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.08, 1, 0.92);
    roof.castShadow = true;
    this.buildingGroup.add(roof);

    // Golden weather vane
    const vane = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), GOLD_MAT);
    vane.position.set(0, 1.32, -0.02);
    this.vaneMesh = vane;
    this.buildingGroup.add(vane);

    for (const x of [-0.28, 0.28]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.04), WINDOW_GLOW_MAT);
      w.position.set(x, 0.56, 0.36);
      this.buildingGroup.add(w);
    }
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.32, 0.04), DARK_WOOD_MAT);
    door.position.set(0, 0.24, 0.36);
    this.buildingGroup.add(door);

    // Flowers around terrace
    for (let i = 0; i < 4; i++) {
      const fl = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 6, 6),
        new THREE.MeshStandardMaterial({ color: CROP_COLORS[i], roughness: 0.6 }),
      );
      fl.position.set(-0.48 + i * 0.32, 0.16, 0.48);
      this.buildingGroup.add(fl);
    }
  }

  private buildMortgageSign(): void {
    this.mortgageTex = createMortgageSignTexture();
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.48),
      new THREE.MeshBasicMaterial({ map: this.mortgageTex, side: THREE.DoubleSide }),
    );
    sign.position.set(0, 0.58, 0.68);
    this.mortgageMesh = sign;
    this.buildingGroup.add(sign);
  }

  public update(dt: number, elapsed: number, reducedMotion: boolean): void {
    if (this.popActive && !reducedMotion) {
      this.popTimer += dt;
      const p = Math.min(this.popTimer / 0.45, 1);
      // Elastic ease out
      const scale = p === 1 ? 1 : 1 - Math.pow(2, -10 * p) * Math.cos(p * Math.PI * 3.5);
      this.buildingGroup.scale.set(1 + (scale - 1) * 0.25, Math.max(0.2, scale), 1 + (scale - 1) * 0.25);
      if (p >= 1) {
        this.buildingGroup.scale.set(1, 1, 1);
        this.popActive = false;
      }
    }

    if (!reducedMotion) {
      if (this.flagMesh) {
        this.flagMesh.rotation.y = Math.sin(elapsed * 3.2) * 0.22;
      }
      if (this.cropGroup) {
        this.cropGroup.rotation.z = Math.sin(elapsed * 2.1) * 0.05;
      }
      if (this.vaneMesh) {
        this.vaneMesh.rotation.y = elapsed * 1.4;
      }
    }
  }

  public dispose(): void {
    this.clear();
  }
}
