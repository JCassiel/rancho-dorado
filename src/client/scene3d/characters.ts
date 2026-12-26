import * as THREE from 'three';
import type { AvatarId } from '../../shared/types';

export type CharacterMood = 'idle' | 'walk' | 'celebrate' | 'sad' | 'wave';

const HAIR_COLORS = ['#4A3121', '#6E4726', '#2B2118', '#C89B54', '#A64B2A', '#5E4B66'];
const SKIN_TONES = ['#F2C9A5', '#E5B48C', '#C68E65', '#F7D7BC'];

export class CharacterRig {
  public readonly group = new THREE.Group();
  private bodyPivot = new THREE.Group();
  private head: THREE.Mesh;
  private leftArm: THREE.Mesh;
  private rightArm: THREE.Mesh;
  private leftLeg: THREE.Mesh;
  private rightLeg: THREE.Mesh;
  private mood: CharacterMood = 'idle';
  private moodTimer = 0;
  private seed: number;

  constructor(avatar: AvatarId, colorHex: string) {
    this.seed = Math.random() * 10;
    const hash = avatar.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);

    const outfitMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.62 });
    const denimMat = new THREE.MeshStandardMaterial({ color: '#3E5F8A', roughness: 0.72 });
    const skinMat = new THREE.MeshStandardMaterial({
      color: SKIN_TONES[hash % SKIN_TONES.length],
      roughness: 0.75,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: HAIR_COLORS[hash % HAIR_COLORS.length],
      roughness: 0.8,
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: '#2B2118', roughness: 0.7 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#F4C430', roughness: 0.35, metalness: 0.45 });

    // Base pedestal ring for crisp board visibility
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.36, 0.08, 12),
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.45, metalness: 0.15 }),
    );
    ring.position.y = 0.04;
    ring.receiveShadow = true;
    this.group.add(ring);

    this.group.add(this.bodyPivot);

    // Legs (boots/trousers)
    const legGeo = new THREE.CylinderGeometry(0.065, 0.06, 0.26, 6);
    this.leftLeg = new THREE.Mesh(legGeo, denimMat);
    this.leftLeg.position.set(-0.095, 0.19, 0);
    this.rightLeg = new THREE.Mesh(legGeo, denimMat);
    this.rightLeg.position.set(0.095, 0.19, 0);
    this.bodyPivot.add(this.leftLeg, this.rightLeg);

    // Torso (shirt/overalls or dress)
    const isDress = avatar!=='fox' && hash % 4 === 1;
    const torso = isDress
      ? new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.44, 10), outfitMat)
      : new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.22, 6, 10), outfitMat);
    torso.position.y = 0.46;
    torso.castShadow = true;
    this.bodyPivot.add(torso);

    if (!isDress) {
      // Overall bib / suspenders
      const bib = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.06), denimMat);
      bib.position.set(0, 0.44, 0.155);
      this.bodyPivot.add(bib);
      for (const side of [-1, 1]) {
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.17, 0.04), denimMat);
        strap.position.set(side * 0.082, 0.548, 0.15);
        const stud = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), goldMat);
        stud.position.set(side * 0.082, 0.51, 0.19);
        this.bodyPivot.add(strap, stud);
      }
    }

    // Arms
    const armGeo = new THREE.CapsuleGeometry(0.052, 0.16, 4, 6);
    this.leftArm = new THREE.Mesh(armGeo, outfitMat);
    this.leftArm.position.set(-0.22, 0.48, 0);
    this.leftArm.rotation.z = 0.3;
    this.rightArm = new THREE.Mesh(armGeo, outfitMat);
    this.rightArm.position.set(0.22, 0.48, 0);
    this.rightArm.rotation.z = -0.3;
    this.bodyPivot.add(this.leftArm, this.rightArm);

    // Head
    this.head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), skinMat);
    this.head.position.y = 0.79;
    this.head.castShadow = true;
    this.bodyPivot.add(this.head);

    // Hair cap
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.205, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.40),
      hairMat,
    );
    hair.position.set(0, 0.81, -0.02);
    this.bodyPivot.add(hair);

    // Eyes
    const eyeGeo = new THREE.SphereGeometry(0.035, 6, 6);
    const eyeL = new THREE.Mesh(eyeGeo, darkMat);
    eyeL.position.set(-0.065, 0.79, 0.18);
    const eyeR = new THREE.Mesh(eyeGeo, darkMat);
    eyeR.position.set(0.065, 0.79, 0.18);
    this.bodyPivot.add(eyeL, eyeR);

    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.009, 5, 10, Math.PI), darkMat);
    smile.rotation.z = Math.PI;
    smile.position.set(0, 0.75, 0.185);
    this.bodyPivot.add(smile);
    const blush = new THREE.MeshBasicMaterial({ color: '#eb8466' });
    for (const side of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.027, 7, 5), blush);
      cheek.scale.y = 0.55;
      cheek.position.set(0.113 * side, 0.759, 0.148);
      this.bodyPivot.add(cheek);
    }
    // Stylized farmer/villager hats & accessories
    this.addAccessory(avatar === 'fox' ? 0 : hash % 6, outfitMat, darkMat, goldMat);
    const face = new THREE.Group();
    face.position.y = 0.79;
    for (const part of this.bodyPivot.children.slice(this.bodyPivot.children.indexOf(this.head))) {
      part.position.y -= 0.79;
      face.add(part);
    }
    face.scale.setScalar(1.28);
    face.rotation.x = -0.68;
    face.position.y = 0.87;
    this.bodyPivot.add(face);
  }

  private addAccessory(
    style: number,
    outfitMat: THREE.Material,
    darkMat: THREE.Material,
    goldMat: THREE.Material,
  ): void {
    if (style === 0) {
      // Wide straw farmer hat
      const straw = new THREE.MeshStandardMaterial({ color: '#E8C56C', roughness: 0.85 });
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.04, 12), straw);
      brim.position.y = 0.94;
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.14, 10), straw);
      top.position.y = 1.01;
      const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.182, 0.182, 0.04, 10), outfitMat);
      ribbon.position.y = 0.96;
      this.bodyPivot.add(brim, top, ribbon);
    } else if (style === 1) {
      // Cozy beret
      const beret = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), outfitMat);
      beret.scale.set(1.15, 0.45, 1.15);
      beret.position.set(0.03, 0.97, -0.02);
      beret.rotation.z = -0.18;
      this.bodyPivot.add(beret);
    } else if (style === 2) {
      // Wizard hat
      const wizMat = new THREE.MeshStandardMaterial({ color: '#5E4396', roughness: 0.65 });
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.035, 12), wizMat);
      brim.position.y = 0.94;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 10), wizMat);
      cone.position.y = 1.15;
      cone.rotation.z = 0.08;
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), goldMat);
      star.position.set(0.06, 1.04, 0.12);
      this.bodyPivot.add(brim, cone, star);
    } else if (style === 3) {
      // Miner helmet with warm lamp
      const helmet = new THREE.Mesh(
        new THREE.SphereGeometry(0.21, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
        goldMat,
      );
      helmet.position.y = 0.85;
      const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 8, 8),
        new THREE.MeshStandardMaterial({ color: '#FFF7C2', emissive: '#FFD54F', emissiveIntensity: 0.9 }),
      );
      lamp.position.set(0, 0.98, 0.19);
      this.bodyPivot.add(helmet, lamp);
    } else if (style === 4) {
      // Flower crown / blossom
      const petalMat = new THREE.MeshStandardMaterial({ color: '#F472B6', roughness: 0.6 });
      const flower = new THREE.Mesh(new THREE.DodecahedronGeometry(0.08, 0), petalMat);
      flower.position.set(0.14, 0.98, 0.08);
      const center = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), goldMat);
      center.position.set(0.14, 0.99, 0.13);
      this.bodyPivot.add(flower, center);
    } else {
      // Classic cap
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
        darkMat,
      );
      cap.position.y = 0.86;
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.035, 0.16), darkMat);
      visor.position.set(0, 0.88, 0.17);
      this.bodyPivot.add(cap, visor);
    }
  }

  public setMood(mood: CharacterMood, duration = 0): void {
    this.mood = mood;
    this.moodTimer = duration;
  }

  public update(dt: number, elapsed: number, reducedMotion: boolean): void {
    if (this.moodTimer > 0) {
      this.moodTimer -= dt;
      if (this.moodTimer <= 0) {
        this.mood = 'idle';
      }
    }

    if (reducedMotion) {
      this.bodyPivot.position.y = 0;
      this.bodyPivot.rotation.set(0, 0, 0);
      return;
    }

    const t = elapsed + this.seed;
    if (this.mood === 'idle') {
      this.bodyPivot.position.y = Math.sin(t * 2.4) * 0.03;
      this.bodyPivot.rotation.set(0, 0, 0);
      this.leftArm.rotation.x=this.rightArm.rotation.x=0;
      this.leftLeg.rotation.x = 0;
      this.rightLeg.rotation.x = 0;
      this.leftArm.rotation.z = 0.3 + Math.sin(t * 2.0) * 0.06;
      this.rightArm.rotation.z = -0.3 - Math.sin(t * 2.0) * 0.06;
    } else if (this.mood === 'walk') {
      this.leftLeg.rotation.x = Math.sin(elapsed * 14) * 0.65;
      this.rightLeg.rotation.x = -Math.sin(elapsed * 14) * 0.65;
      this.leftArm.rotation.x = -Math.sin(elapsed * 14) * 0.55;
      this.rightArm.rotation.x = Math.sin(elapsed * 14) * 0.55;
      this.bodyPivot.rotation.z = Math.sin(elapsed * 14) * 0.08;
    } else if (this.mood === 'celebrate') {
      this.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 9)) * 0.42;
      this.bodyPivot.rotation.y += dt * 5.2;
      this.leftArm.rotation.z = 2.4;
      this.rightArm.rotation.z = -2.4;
    } else if (this.mood === 'sad') {
      this.bodyPivot.position.y = -0.04;
      this.bodyPivot.rotation.x = 0.22;
      this.bodyPivot.rotation.z = Math.sin(elapsed * 3.5) * 0.06;
    } else if (this.mood === 'wave') {
      this.bodyPivot.position.y = Math.sin(t * 3) * 0.03;
      this.rightArm.rotation.z = -2.1 + Math.sin(elapsed * 10) * 0.4;
    }
  }
}
