import * as THREE from 'three';
import { VILLAGERS } from '../../shared/content';
import type { Season } from '../../shared/types';

interface AnimatedNpc {
  group: THREE.Group;
  basePos: THREE.Vector3;
  activity: string;
  phase: number;
  rightArm: THREE.Mesh;
}

interface AnimatedAnimal {
  group: THREE.Group;
  basePos: THREE.Vector3;
  kind: 'chicken' | 'cow' | 'duck' | 'pet';
  phase: number;
}

export class VillageCenter {
  public readonly group = new THREE.Group();

  private windmillBlades = new THREE.Group();
  private riverMat: THREE.MeshStandardMaterial;
  private treeFoliageMat: THREE.MeshStandardMaterial;
  private groundMat: THREE.MeshStandardMaterial;
  private clouds: THREE.Group[] = [];
  private npcs: AnimatedNpc[] = [];
  private animals: AnimatedAnimal[] = [];
  private sprites: THREE.Mesh[] = [];
  private lanterns: THREE.MeshStandardMaterial[] = [];

  constructor() {
    const woodMat = new THREE.MeshStandardMaterial({ color: '#8B5A2B', roughness: 0.85 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#5A3A1E', roughness: 0.88 });
    const cream = new THREE.MeshStandardMaterial({ color: '#F6EBD8', roughness: 0.82 });
    const warmWindowMat = new THREE.MeshStandardMaterial({
      color: '#FFE599',
      emissive: '#FFB300',
      emissiveIntensity: 0.65,
    });

    // Ground island inside the board
    this.groundMat = new THREE.MeshStandardMaterial({ color: '#7BB661', roughness: 0.92 });
    const ground = new THREE.Mesh(new THREE.BoxGeometry(17.8, 0.35, 17.8), this.groundMat);
    ground.position.y = -0.18;
    ground.receiveShadow = true;
    this.group.add(ground);

    // Town Plaza stone square with fountain in the center
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#CFC8BC', roughness: 0.9 });
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.7, 0.08, 12), stoneMat);
    plaza.position.set(0, 0.02, 1.8);
    plaza.receiveShadow = true;
    this.group.add(plaza);

    const fountainBase = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.35, 12), stoneMat);
    fountainBase.position.set(0, 0.2, 1.8);
    this.group.add(fountainBase);
    this.riverMat = new THREE.MeshStandardMaterial({
      color: '#4CA9D4',
      roughness: 0.2,
      metalness: 0.18,
    });
    const fountainWater = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.1, 12), this.riverMat);
    fountainWater.position.set(0, 0.36, 1.8);
    this.group.add(fountainWater);

    // Lake + Wooden Pier (south-east cozy fishing spot)
    const lake = new THREE.Mesh(new THREE.CircleGeometry(2.5, 18), this.riverMat);
    lake.rotation.x = -Math.PI / 2;
    lake.position.set(4.5, 0.025, 4.4);
    this.group.add(lake);
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.14, 2.4), woodMat);
    pier.position.set(3.8, 0.12, 3.0);
    pier.castShadow = true;
    this.group.add(pier);

    // Community Center (north-center) with jumping green forest sprites
    const ccWall = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.35, 1.8), cream);
    ccWall.position.set(-0.2, 0.68, -4.6);
    ccWall.castShadow = true;
    this.group.add(ccWall);
    const ccRoof = new THREE.Mesh(
      new THREE.ConeGeometry(2.05, 0.95, 4),
      new THREE.MeshStandardMaterial({ color: '#4A7C59', roughness: 0.78 }),
    );
    ccRoof.position.set(-0.2, 1.82, -4.6);
    ccRoof.rotation.y = Math.PI / 4;
    ccRoof.scale.set(1.05, 1, 0.85);
    ccRoof.castShadow = true;
    this.group.add(ccRoof);
    const ccWin = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4, 0.06), warmWindowMat);
    ccWin.position.set(-0.2, 0.75, -3.68);
    this.group.add(ccWin);

    // Little green spirits bouncing near the Community Center
    const spriteMat = new THREE.MeshStandardMaterial({
      color: '#6FE07B',
      emissive: '#2E9E3B',
      emissiveIntensity: 0.35,
      roughness: 0.4,
    });
    for (let i = 0; i < 3; i++) {
      const sp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), spriteMat);
      sp.position.set(-1.3 + i * 1.1, 0.2, -3.1);
      this.sprites.push(sp);
      this.group.add(sp);
    }

    // General Store / Saloon (west plaza) with awning & warm windows
    const shop = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 1.4, 1.6),
      new THREE.MeshStandardMaterial({ color: '#C86D51', roughness: 0.78 }),
    );
    shop.position.set(-4.6, 0.7, 2.8);
    shop.castShadow = true;
    this.group.add(shop);
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 0.1, 0.9),
      new THREE.MeshStandardMaterial({ color: '#D9534F', roughness: 0.65 }),
    );
    awning.position.set(-4.6, 1.0, 3.8);
    awning.rotation.x = 0.2;
    this.group.add(awning);
    const shopWin = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 0.06), warmWindowMat);
    shopWin.position.set(-4.6, 0.65, 3.62);
    this.group.add(shopWin);

    // Glass Greenhouse (north-west)
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#D8F3F8',
      transparent: true,
      opacity: 0.68,
      roughness: 0.15,
      metalness: 0.2,
    });
    const gh = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.1, 1.5), glassMat);
    gh.position.set(-4.8, 0.55, -2.8);
    this.group.add(gh);
    const ghRoof = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 2.0, 8, 1, false, 0, Math.PI), glassMat);
    ghRoof.rotation.z = Math.PI / 2;
    ghRoof.position.set(-4.8, 1.1, -2.8);
    this.group.add(ghRoof);

    // Wizard's Tower (south-west corner inside board)
    const towerMat = new THREE.MeshStandardMaterial({ color: '#6E5A8A', roughness: 0.75 });
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.72, 2.8, 10), towerMat);
    tower.position.set(-5.8, 1.4, 5.8);
    tower.castShadow = true;
    this.group.add(tower);
    const towerRoof = new THREE.Mesh(
      new THREE.ConeGeometry(0.85, 1.4, 10),
      new THREE.MeshStandardMaterial({ color: '#3E2B66', roughness: 0.65 }),
    );
    towerRoof.position.set(-5.8, 3.5, 5.8);
    towerRoof.castShadow = true;
    this.group.add(towerRoof);

    // Windmill (east side)
    const millTower = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.68, 2.2, 8), cream);
    millTower.position.set(5.4, 1.1, -0.4);
    millTower.castShadow = true;
    this.group.add(millTower);
    this.windmillBlades.position.set(5.4, 1.9, 0.22);
    const bladeMat = new THREE.MeshStandardMaterial({ color: '#FFF3DC', roughness: 0.65 });
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.25, 0.05), bladeMat);
      blade.rotation.z = (i * Math.PI) / 2;
      blade.position.set(
        Math.sin((i * Math.PI) / 2) * 0.6,
        Math.cos((i * Math.PI) / 2) * 0.6,
        0,
      );
      this.windmillBlades.add(blade);
    }
    this.group.add(this.windmillBlades);

    // Hill + Mine entrance + minecart (north-east)
    const hillMat = new THREE.MeshStandardMaterial({ color: '#6E7F5E', roughness: 0.92 });
    const hill = new THREE.Mesh(new THREE.SphereGeometry(2.2, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), hillMat);
    hill.position.set(4.8, -0.1, -4.8);
    hill.scale.set(1.15, 0.95, 1.05);
    hill.castShadow = true;
    this.group.add(hill);

    const mineArch = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.95, 0.45), darkWoodMat);
    mineArch.position.set(3.5, 0.48, -3.7);
    mineArch.rotation.y = Math.PI * 0.25;
    this.group.add(mineArch);
    const mineHole = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.72, 0.48),
      new THREE.MeshBasicMaterial({ color: '#1F1B18' }),
    );
    mineHole.position.copy(mineArch.position);
    mineHole.rotation.copy(mineArch.rotation);
    this.group.add(mineHole);

    const cart = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.34, 0.4),
      new THREE.MeshStandardMaterial({ color: '#555A60', metalness: 0.5, roughness: 0.4 }),
    );
    cart.position.set(2.9, 0.22, -3.1);
    cart.rotation.y = Math.PI * 0.25;
    this.group.add(cart);

    // Lush pine forest (InstancedMesh)
    this.treeFoliageMat = new THREE.MeshStandardMaterial({ color: '#387D3C', roughness: 0.8 });
    const treePositions: [number, number][] = [
      [-7.0, -6.2], [-6.8, -0.6], [-2.5, -6.5], [1.8, -6.6],
      [6.8, -2.5], [6.9, 1.8], [1.4, 6.6], [-2.8, 6.4],
      [-7.0, 3.8], [2.2, 6.0], [-1.8, 5.2], [6.2, -6.2],
    ];
    const trunkGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.65, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#6E4726', roughness: 0.9 });
    const foliageGeo = new THREE.ConeGeometry(0.62, 1.45, 6);

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
    const foliage = new THREE.InstancedMesh(foliageGeo, this.treeFoliageMat, treePositions.length);
    trunks.castShadow = true;
    foliage.castShadow = true;

    const dummy = new THREE.Object3D();
    treePositions.forEach(([x, z], i) => {
      const s = 0.85 + (i % 3) * 0.2;
      dummy.position.set(x, 0.32 * s, z);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, 1.15 * s, z);
      dummy.updateMatrix();
      foliage.setMatrixAt(i, dummy.matrix);
    });
    this.group.add(trunks, foliage);

    // Warm plaza lanterns
    const lanternPositions: [number, number][] = [
      [1.9, 3.1], [-1.9, 3.1], [-2.2, 0.2], [2.0, 0.2],
    ];
    for (const [x, z] of lanternPositions) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.95, 6), darkWoodMat);
      pole.position.set(x, 0.47, z);
      this.group.add(pole);
      const glowMat = new THREE.MeshStandardMaterial({
        color: '#FFE599',
        emissive: '#FFB300',
        emissiveIntensity: 0.9,
      });
      this.lanterns.push(glowMat);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), glowMat);
      bulb.position.set(x, 0.98, z);
      this.group.add(bulb);
    }

    // Floating sunset clouds along the northern horizon behind the village
    const cloudMat = new THREE.MeshStandardMaterial({
      color: '#FFF6E4',
      roughness: 0.95,
      transparent: true,
      opacity: 0.88,
    });
    for (let i = 0; i < 4; i++) {
      const cloud = new THREE.Group();
      for (let j = 0; j < 3; j++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(1.0 + (j === 1 ? 0.35 : 0), 8, 8), cloudMat);
        puff.position.set((j - 1) * 1.05, j === 1 ? 0.25 : 0, 0);
        cloud.add(puff);
      }
      cloud.position.set(-16 + i * 10, 7.5 + (i % 2) * 1.6, -16 - (i % 3) * 2.5);
      this.clouds.push(cloud);
      this.group.add(cloud);
    }

    // All NPC Villagers from shared content (supports 6 or 8 NPCs)
    VILLAGERS.forEach((v, idx) => {
      const g = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({ color: v.color, roughness: 0.7 });
      const headMat = new THREE.MeshStandardMaterial({ color: '#F3D2B3', roughness: 0.75 });
      const hatMat = new THREE.MeshStandardMaterial({ color: v.hatColor, roughness: 0.8 });

      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.22, 4, 8), bodyMat);
      torso.position.y = 0.32;
      torso.castShadow = true;
      g.add(torso);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), headMat);
      head.position.y = 0.62;
      head.castShadow = true;
      g.add(head);

      const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.04, 8), hatMat);
      hatBrim.position.y = 0.73;
      g.add(hatBrim);

      const rightArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.14, 4, 6), bodyMat);
      rightArm.position.set(0.19, 0.36, 0);
      rightArm.rotation.z = -0.3;
      g.add(rightArm);

      const basePos = new THREE.Vector3(v.pos[0], 0, v.pos[1]);
      g.position.copy(basePos);
      this.group.add(g);
      this.npcs.push({ group: g, basePos, activity: v.activity, phase: idx * 1.1, rightArm });
    });

    // Cute 3D Farm Animals
    const animalDefs: { kind: 'chicken' | 'cow' | 'duck' | 'pet'; pos: [number, number] }[] = [
      { kind: 'chicken', pos: [-2.6, -2.0] },
      { kind: 'chicken', pos: [-2.1, -2.5] },
      { kind: 'cow', pos: [-5.4, -0.6] },
      { kind: 'duck', pos: [4.2, 4.6] },
      { kind: 'duck', pos: [5.0, 4.1] },
      { kind: 'pet', pos: [1.1, 3.8] },
    ];
    animalDefs.forEach((a, i) => {
      const g = new THREE.Group();
      if (a.kind === 'chicken') {
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), new THREE.MeshStandardMaterial({ color: '#FFF8E7' }));
        body.position.y = 0.15;
        const beak = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.08, 4), new THREE.MeshStandardMaterial({ color: '#F59E0B' }));
        beak.rotation.x = Math.PI / 2;
        beak.position.set(0, 0.18, 0.14);
        g.add(body, beak);
      } else if (a.kind === 'cow') {
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.34), new THREE.MeshStandardMaterial({ color: '#FAF6F0' }));
        body.position.y = 0.3;
        body.castShadow = true;
        const spot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.36), new THREE.MeshStandardMaterial({ color: '#3E332A' }));
        spot.position.set(0.05, 0.34, 0);
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.24), new THREE.MeshStandardMaterial({ color: '#FAF6F0' }));
        head.position.set(0.36, 0.38, 0);
        g.add(body, spot, head);
      } else if (a.kind === 'duck') {
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), new THREE.MeshStandardMaterial({ color: '#FFD54F' }));
        body.position.y = 0.09;
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), new THREE.MeshStandardMaterial({ color: '#FFD54F' }));
        head.position.set(0, 0.21, 0.08);
        g.add(body, head);
      } else {
        const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.18, 4, 6), new THREE.MeshStandardMaterial({ color: '#C68642' }));
        body.rotation.z = Math.PI / 2;
        body.position.y = 0.18;
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshStandardMaterial({ color: '#C68642' }));
        head.position.set(0.16, 0.28, 0);
        g.add(body, head);
      }
      const basePos = new THREE.Vector3(a.pos[0], 0, a.pos[1]);
      g.position.copy(basePos);
      this.group.add(g);
      this.animals.push({ group: g, basePos, kind: a.kind, phase: i * 1.4 });
    });
  }

  public setSeason(season: Season): void {
    if (season === 'primavera') {
      this.groundMat.color.set('#7BB661');
      this.treeFoliageMat.color.set('#387D3C');
    } else if (season === 'verano') {
      this.groundMat.color.set('#6BA84F');
      this.treeFoliageMat.color.set('#2E7D32');
    } else if (season === 'otono') {
      this.groundMat.color.set('#B09A52');
      this.treeFoliageMat.color.set('#C96A29');
    } else {
      this.groundMat.color.set('#DDE7EE');
      this.treeFoliageMat.color.set('#7F9DAA');
    }
  }

  public update(dt: number, elapsed: number, reducedMotion: boolean): void {
    if (reducedMotion) return;

    this.windmillBlades.rotation.z -= dt * 0.85;
    this.riverMat.color.setHSL(0.55, 0.62, 0.55 + Math.sin(elapsed * 1.6) * 0.025);

    for (const c of this.clouds) {
      c.position.x += dt * 0.35;
      if (c.position.x > 24) c.position.x = -24;
    }

    for (let i = 0; i < this.sprites.length; i++) {
      this.sprites[i].position.y = 0.2 + Math.abs(Math.sin(elapsed * 4.2 + i * 1.3)) * 0.35;
    }

    for (const npc of this.npcs) {
      const t = elapsed + npc.phase;
      if (npc.activity === 'walk') {
        npc.group.position.x = npc.basePos.x + Math.sin(t * 0.5) * 0.8;
        npc.group.position.z = npc.basePos.z + Math.cos(t * 0.5) * 0.4;
        npc.group.rotation.y = Math.cos(t * 0.5) * 1.2;
      } else if (npc.activity === 'wave') {
        npc.rightArm.rotation.z = -2.0 + Math.sin(t * 5) * 0.35;
      } else {
        npc.group.position.y = Math.sin(t * 2.2) * 0.025;
      }
    }

    for (const a of this.animals) {
      const t = elapsed + a.phase;
      if (a.kind === 'chicken') {
        a.group.rotation.x = Math.max(0, Math.sin(t * 4.5)) * 0.35;
      } else if (a.kind === 'duck') {
        a.group.position.x = a.basePos.x + Math.sin(t * 0.65) * 0.55;
        a.group.position.y = Math.sin(t * 3) * 0.02;
      } else if (a.kind === 'pet') {
        a.group.position.y = Math.abs(Math.sin(t * 3.5)) * 0.08;
      } else {
        a.group.rotation.y = Math.sin(t * 0.5) * 0.25;
      }
    }

    for (let i = 0; i < this.lanterns.length; i++) {
      this.lanterns[i].emissiveIntensity = 0.78 + Math.sin(elapsed * 4 + i) * 0.16;
    }
  }
}
