import * as THREE from 'three';
import { createFlagTexture } from './textures';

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

/**
 * Compact rim miniature showing property ownership & upgrade level
 * WITHOUT fences or billboards covering the readable card face text.
 */
export class PropertyVisualizer {
  public readonly group = new THREE.Group();
  private buildingGroup = new THREE.Group();
  private flagMesh: THREE.Mesh | null = null;
  private vaneMesh: THREE.Mesh | null = null;
  private cropGroup: THREE.Group | null = null;

  private lastKey = '';
  private lastLevel = -1;
  private popTimer = 0;
  private popActive = false;
  private flagTex: THREE.CanvasTexture | null = null;

  private readonly baseScale = 0.54;

  constructor(private colorblind = false) {
    this.buildingGroup.scale.setScalar(this.baseScale);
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
    this.buildFlag(state.ownerColor, state.ownerInitial, state.ownerSymbol);
    this.buildStage(state.level);

    if (state.mortgaged) {
      this.buildingGroup.scale.setScalar(this.baseScale * 0.85);
    } else {
      this.buildingGroup.scale.setScalar(this.baseScale);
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
    this.flagMesh = null;
    this.vaneMesh = null;
    this.cropGroup = null;
  }

  private buildFlag(color: string, initial: string, symbol: string): void {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 1.15, 6), DARK_WOOD_MAT);
    pole.position.set(-0.35, 0.58, -0.25);
    pole.castShadow = true;
    this.buildingGroup.add(pole);

    this.flagTex = createFlagTexture(color, initial, symbol, this.colorblind);
    const flagGeo = new THREE.PlaneGeometry(0.62, 0.38, 4, 1);
    flagGeo.translate(0.31, 0, 0);
    const flagMat = new THREE.MeshStandardMaterial({
      map: this.flagTex,
      side: THREE.DoubleSide,
      roughness: 0.65,
    });
    const flag = new THREE.Mesh(flagGeo, flagMat);
    flag.position.set(-0.35, 0.96, -0.25);
    flag.castShadow = true;
    this.flagMesh = flag;
    this.buildingGroup.add(flag);
  }

  private buildStage(level: number): void {
    if (level <= 0) {
      // Surcos compactos con brotes
      for (let i = -1; i <= 1; i++) {
        const furrow = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.2), SOIL_MAT);
        furrow.position.set(0.18, 0.04, i * 0.28);
        this.buildingGroup.add(furrow);
        for (let j = -1; j <= 1; j++) {
          const sprout = new THREE.Mesh(
            new THREE.ConeGeometry(0.055, 0.16, 5),
            new THREE.MeshStandardMaterial({ color: '#66BB6A', roughness: 0.8 }),
          );
          sprout.position.set(0.18 + j * 0.26, 0.14, i * 0.28);
          this.buildingGroup.add(sprout);
        }
      }
      return;
    }

    if (level === 1) {
      // Cultivos coloridos
      const cg = new THREE.Group();
      for (let i = -1; i <= 1; i++) {
        const furrow = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.2), SOIL_MAT);
        furrow.position.set(0.18, 0.04, i * 0.28);
        this.buildingGroup.add(furrow);
        for (let j = -1; j <= 1; j++) {
          const color = CROP_COLORS[(i + j + 4) % CROP_COLORS.length];
          const plant = new THREE.Mesh(
            new THREE.DodecahedronGeometry(0.11, 0),
            new THREE.MeshStandardMaterial({ color, roughness: 0.72 }),
          );
          plant.position.set(0.18 + j * 0.28, 0.19, i * 0.28);
          plant.castShadow = true;
          cg.add(plant);
        }
      }
      this.cropGroup = cg;
      this.buildingGroup.add(cg);
      return;
    }

    if (level === 2 || level === 3) {
      // Granero pequeño (+ silo en nivel 3)
      const barn = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.46, 0.62), ROOF_RED_MAT);
      barn.position.set(level === 3 ? 0.08 : 0.22, 0.23, 0.04);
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
        silo.position.set(0.62, 0.42, -0.05);
        silo.castShadow = true;
        this.buildingGroup.add(silo);
        const cap = new THREE.Mesh(
          new THREE.SphereGeometry(0.185, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2),
          ROOF_RED_MAT,
        );
        cap.position.set(0.62, 0.84, -0.05);
        this.buildingGroup.add(cap);
      }
      return;
    }

    if (level === 4) {
      // Casa rural con chimenea
      const house = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.56, 0.7), WALL_CREAM_MAT);
      house.position.set(0.2, 0.28, 0.05);
      house.castShadow = true;
      this.buildingGroup.add(house);

      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.7, 0.42, 4), ROOF_RED_MAT);
      roof.position.set(0.2, 0.76, 0.05);
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1.06, 1, 0.92);
      roof.castShadow = true;
      this.buildingGroup.add(roof);

      const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.14), DARK_WOOD_MAT);
      chimney.position.set(0.46, 0.86, -0.14);
      this.buildingGroup.add(chimney);

      const winL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.04), WINDOW_GLOW_MAT);
      winL.position.set(-0.02, 0.32, 0.4);
      const winR = winL.clone();
      winR.position.x = 0.42;
      this.buildingGroup.add(winL, winR);

      const door = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.04), WOOD_MAT);
      door.position.set(0.2, 0.14, 0.4);
      this.buildingGroup.add(door);
      return;
    }

    // Nivel 5: Hacienda dorada compacta
    const terrace = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.1, 0.98), WOOD_MAT);
    terrace.position.set(0.22, 0.05, 0.04);
    this.buildingGroup.add(terrace);

    const manor = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.7, 0.74), WALL_CREAM_MAT);
    manor.position.set(0.22, 0.44, -0.02);
    manor.castShadow = true;
    this.buildingGroup.add(manor);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.76, 0.46, 4), ROOF_GOLD_MAT);
    roof.position.set(0.22, 0.98, -0.02);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.08, 1, 0.92);
    roof.castShadow = true;
    this.buildingGroup.add(roof);

    const vane = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), GOLD_MAT);
    vane.position.set(0.22, 1.3, -0.02);
    this.vaneMesh = vane;
    this.buildingGroup.add(vane);

    for (const x of [-0.04, 0.48]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.17, 0.04), WINDOW_GLOW_MAT);
      w.position.set(x, 0.56, 0.35);
      this.buildingGroup.add(w);
    }
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.04), DARK_WOOD_MAT);
    door.position.set(0.22, 0.24, 0.35);
    this.buildingGroup.add(door);
  }

  public update(dt: number, elapsed: number, reducedMotion: boolean): void {
    if (this.popActive && !reducedMotion) {
      this.popTimer += dt;
      const p = Math.min(this.popTimer / 0.45, 1);
      const elastic = p === 1 ? 1 : 1 - Math.pow(2, -10 * p) * Math.cos(p * Math.PI * 3.5);
      const s = this.baseScale * Math.max(0.2, elastic);
      this.buildingGroup.scale.set(this.baseScale + (s - this.baseScale) * 0.25, s, this.baseScale + (s - this.baseScale) * 0.25);
      if (p >= 1) {
        this.buildingGroup.scale.setScalar(this.baseScale);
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
