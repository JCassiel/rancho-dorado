import { getSkinDef } from '../../shared/cosmetics';
import { Diorama } from './propertyMeshes';
import * as THREE from 'three';
import type { AvatarId } from '../../shared/types';

export type CharacterMood = 'idle' | 'walk' | 'celebrate' | 'sad' | 'wave' | 'nervous';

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
  private skinRing?: THREE.Mesh;
  private lastSkinId = 'classic';
  private moodTimer = 0;
  private seed: number;
  heading = -.23;
  active = false;
  waiting = false;
  private eyes: THREE.Mesh[];
  private mouth: THREE.Mesh;
  private shadowDisc: THREE.Mesh;
  private cheeks: THREE.Mesh[] = [];
  private halo: THREE.Mesh;
  private turnPointer: THREE.Mesh;
  private jailBars: THREE.Group;
  private stride = 0;

  constructor(private readonly avatar: AvatarId, colorHex: string, accentColor?: string) {
    this.seed = Math.random() * 10;
    const hash = avatar.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);

    const outfitMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.58 });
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
    const goldMat = new THREE.MeshStandardMaterial({ color: '#F4C430', roughness: 0.3, metalness: 0.55 });

    // Wooden-brass pedestal base ring for crisp tabletop grounding
    const woodBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.4, 0.055, 16),
      new THREE.MeshStandardMaterial({ color: '#5C341B', roughness: 0.65 }),
    );
    woodBase.position.y = 0.027;
    woodBase.receiveShadow = true;
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.34, 0.06, 16),
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.4, metalness: 0.18 }),
    );
    ring.position.y = 0.072;
    ring.receiveShadow = true;
    const trim = new THREE.Mesh(
      new THREE.TorusGeometry(0.34, 0.018, 6, 20),
      new THREE.MeshStandardMaterial({ color: accentColor ?? '#F4C430', roughness: 0.32, metalness: 0.42 }),
    );
    trim.rotation.x = Math.PI / 2;
    trim.position.y = 0.098;
    const shadowMat = new THREE.MeshBasicMaterial({ color: '#1b1008', transparent: true, opacity: 0.28, depthWrite: false });
    this.shadowDisc = new THREE.Mesh(new THREE.CircleGeometry(0.47, 20), shadowMat);
    this.shadowDisc.rotation.x = -Math.PI / 2;
    this.shadowDisc.position.y = 0.008;
    this.group.add(this.shadowDisc, woodBase, ring, trim);

    this.halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.415, 0.03, 6, 28),
      new THREE.MeshBasicMaterial({ color: '#ffd73c' }),
    );
    this.halo.rotation.x = Math.PI / 2;
    this.halo.position.y = 0.04;

    this.turnPointer = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      new THREE.MeshStandardMaterial({
        color: '#FFD54F',
        emissive: '#E09100',
        emissiveIntensity: 0.45,
        roughness: 0.28,
        metalness: 0.5,
      }),
    );
    this.turnPointer.scale.set(0.85, 1.35, 0.85);
    this.turnPointer.position.y = 1.62;
    this.turnPointer.visible = false;


    this.jailBars = new THREE.Group();
    const barMat = new THREE.MeshStandardMaterial({ color: '#2D3748', metalness: 0.65, roughness: 0.38 });
    const barGeo = new THREE.CylinderGeometry(0.025, 0.025, 1.28, 6);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const bar = new THREE.Mesh(barGeo, barMat);
      bar.position.set(Math.cos(a) * 0.41, 0.66, Math.sin(a) * 0.41);
      this.jailBars.add(bar);
    }
    const barRim = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.028, 6, 20), barMat);
    barRim.rotation.x = Math.PI / 2;
    barRim.position.y = 1.26;
    this.jailBars.add(barRim);
    this.jailBars.visible = false;

    this.group.add(this.halo, this.turnPointer, this.jailBars);

    this.group.add(this.bodyPivot);

    // Legs (boots/trousers)
    const legGeo = new THREE.CylinderGeometry(0.065, 0.06, 0.26, 6);
    this.leftLeg = new THREE.Mesh(legGeo, denimMat);
    this.leftLeg.position.set(-0.095, 0.19, 0);
    this.rightLeg = new THREE.Mesh(legGeo, denimMat);
    this.rightLeg.position.set(0.095, 0.19, 0);
    this.bodyPivot.add(this.leftLeg, this.rightLeg);

    // Torso (shirt/overalls or dress)
    const isDress = avatar !== 'fox' && hash % 4 === 1;
    if (isDress) {
      const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.08, 6, 10), outfitMat);
      chest.position.y = 0.54;
      chest.castShadow = true;
      const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.30, 10), outfitMat);
      skirt.position.y = 0.36;
      skirt.castShadow = true;
      this.bodyPivot.add(chest, skirt);
    } else {
      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.22, 6, 10), outfitMat);
      torso.position.y = 0.46;
      torso.castShadow = true;
      this.bodyPivot.add(torso);
    }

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

    // Arms (origin at shoulder so rotations swing naturally without detaching)
    const armGeo = new THREE.CapsuleGeometry(0.052, 0.16, 4, 6);
    armGeo.translate(0, -0.09, 0);
    this.leftArm = new THREE.Mesh(armGeo, outfitMat);
    this.leftArm.position.set(-0.175, 0.56, 0);
    this.leftArm.rotation.z = -0.22;
    this.rightArm = new THREE.Mesh(armGeo, outfitMat);
    this.rightArm.position.set(0.175, 0.56, 0);
    this.rightArm.rotation.z = 0.22;
    this.bodyPivot.add(this.leftArm, this.rightArm);

    // Head
    this.head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), skinMat);
    this.head.position.y = 0.79;
    this.head.castShadow = true;
    this.bodyPivot.add(this.head);

    // Hair cap
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.205, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.4),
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
    const blush = new THREE.MeshBasicMaterial({ color: '#eb8466', transparent: true, opacity: 0.55 });
    for (const side of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.027, 7, 5), blush);
      cheek.scale.y = 0.55;
      cheek.position.set(0.113 * side, 0.759, 0.148);
      this.bodyPivot.add(cheek);
      this.cheeks.push(cheek);
    }
    // Stylized farmer/villager hats & accessories
    // Rigid details share one draw call per articulated section.
    const hat = new Diorama(),
      gear = new Diorama(),
      leftHand = new Diorama(),
      rightHand = new Diorama();
    const white = '#fff4dc',
      ink = '#322039',
      gold = '#ffbf2f',
      jade = '#118878';
    for (const k of [-1, 1]) {
      hat.ball(SKIN_TONES[hash % 4], k * 0.18, 0.78, 0, 0.047);
      hat.ball(white, k * 0.065 - 0.009, 0.801, 0.211, 0.012);
      gear.box(white, k * 0.075, 0.61, 0.138, 0.104, 0.059, 0.051, k * 0.56);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.096, 0.19), darkMat);
      boot.position.set(0, -0.091, 0.02);
      (k < 0 ? this.leftLeg : this.rightLeg).add(boot);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.063, 8, 6), skinMat);
      hand.position.y = -0.22;
      (k < 0 ? this.leftArm : this.rightArm).add(hand);
    }
    gear.box(ink, 0, 0.337, 0.104, 0.292, 0.055, 0.09);
    gear.box(gold, 0, 0.337, 0.164, 0.071, 0.06, 0.04);
    // Rolled picnic blanket and stitched satchel face the trail camera.
    gear.box('#824532',0,.466,-.148,.31,.29,.13);
    gear.box('#b86b3c',0,.531,-.22,.325,.12,.043);
    gear.box(gold,0,.488,-.25,.058,.067,.018);
    gear.add(new THREE.CylinderGeometry(.063,.063,.375,10).rotateZ(Math.PI/2),colorHex,0,.64,-.175);
    for (const k of [-1,1]) {
      gear.add(new THREE.CylinderGeometry(.067,.067,.031,10).rotateZ(Math.PI/2),white,k*.113,.64,-.175);
      gear.box('#603729',k*.102,.405,-.217,.025,.132,.018);
      hat.box(ink,k*.071,.843,.183,.054,.012,.016,k*.13);
      gear.ball(gold,k*.085,.533,.15,.019);
    }
    gear.box(colorHex,0,.605,.175,.1,.08,.032,.74);
    const glasses = () => {
      for (const k of [-1, 1])
        hat.add(new THREE.TorusGeometry(0.057, 0.009, 5, 12), ink, k * 0.069, 0.795, 0.217);
      hat.box(ink, 0, 0.8, 0.215, 0.04, 0.016, 0.02);
    };
    switch (avatar) {
      case 'fox':
        this.addAccessory(0, outfitMat, darkMat, goldMat);
        for (const k of [-1,1]) gear.box('#d82c31',k*.055,.55,.17,.066,.18,.046,k*.58);
        gear.ball(gold,0,.61,.197,.035);
        break;
      case 'cow':
        for (const k of [-1,1]) {
          hat.add(new THREE.ConeGeometry(.065,.19,8),white,k*.17,1.03,0,-k*.45);
          hat.ball(ink,k*.19,.94,.03,.075);
        }
        gear.add(new THREE.CylinderGeometry(.04,.085,.12,8),gold,0,.53,.18);
        break;
      case 'chick':
        for(let i=0;i<8;i++){
          const angle=i*Math.PI/4;
          hat.ball('#ff9732',.14+.093*Math.cos(angle),.99+.093*Math.sin(angle),.14,.054);
        }
        hat.ball('#76391f',.14,.99,.176,.074);
        break;
      case 'brisa':
        hat.box('#06a6ae',0,1,0,.48,.12,.44);
        hat.box(gold,0,1.07,0,.62,.045,.085,.15);
        gear.box('#fba92f',0,.54,-.22,.32,.37,.16);
        break;
      case 'pico_picoso':
        hat.add(new THREE.ConeGeometry(.17,.42,9),'#e54024',0,1.13,0,.12);
        hat.ball('#299449',0,1.37,0,.065);
        gear.box('#f2bd35',0,.46,.19,.28,.075,.045);
        break;
      case 'nina_nimbo':
        hat.ball('#f7fdff',0,1.01,-.01,.19);
        hat.ball('#f7fdff',-.14,.98,.015,.12);
        hat.ball('#f7fdff',.14,.98,.015,.12);
        hat.ball('#9ed8ef',.08,1.14,.025,.045);
        rightHand.ball('#8bd8f1', 0, -0.22, 0.07, 0.048);
        break;
      case 'chile':
        hat.add(new THREE.ConeGeometry(.31,.52,14),'#ee3521',0,1.12,0,.18);
        hat.box('#378543',-.06,1.4,0,.08,.19,.08,.35);
        break;
      case 'mielera':
        this.addAccessory(0, outfitMat, darkMat, goldMat);
        for (const side of [-1,1]) {
          gear.ball('#fff3cc', side*.16,.51,-.16,.15);
          hat.box(ink,side*.12,1.06,0,.023,.22,.026,-side*.35);
          hat.ball(gold,side*.16,1.17,0,.054);
        }
        break;
      case 'luna':
        hat.add(new THREE.ConeGeometry(.3,.48,12),'#4546a9',0,1.12,0,.24);
        hat.ball(gold,-.06,1.37,0,.063);
        rightHand.box(ink, 0.04, -0.02, 0.05, 0.032, 0.72, 0.032);
        rightHand.box(gold, 0.04, 0.32, 0.05, 0.16, 0.18, 0.16);
        rightHand.add(new THREE.ConeGeometry(0.14, 0.11, 6), ink, 0.04, 0.45, 0.05);
        break;
      case 'doctor':
        glasses();
        // A prickly pear hood with blossoms and a copper stethoscope.
        hat.ball(jade, 0, 0.932, -0.085, 0.214);
        for (const k of [-1, 1]) {
          hat.ball(jade, k * 0.18, 1.022, 0, 0.079);
          hat.ball('#ff4a7a', k * 0.19, 1.096, 0, 0.038);
          gear.box(white, k * 0.095, 0.475, 0.152, 0.135, 0.288, 0.055, k * -0.13);
        }
        hat.ball('#8ad045', 0, 1.128, -0.01, 0.057);
        gear.add(new THREE.TorusGeometry(0.105, 0.013, 6, 12, Math.PI).rotateZ(Math.PI), ink, 0, 0.571, 0.2);
        gear.ball(gold, 0.01, 0.425, 0.21, 0.043);
        break;
      case 'pregon':
        this.addAccessory(1, outfitMat, darkMat, goldMat);
        leftHand.add(new THREE.CylinderGeometry(0.11, 0.04, 0.21, 10).rotateX(Math.PI / 2), gold, 0, -0.22, 0.11);
        leftHand.ball(ink, 0, -0.22, 0.21, 0.07);
        break;
      case 'skater':
        this.addAccessory(5, outfitMat, darkMat, goldMat);
        hat.box('#9856dc', 0, 0.86, 0.185, 0.35, 0.036, 0.042);
        gear.add(new THREE.TorusGeometry(0.091, 0.016, 5, 10), gold, 0, 0.51, 0.191);
        leftHand.box('#7daa28', -0.03, -0.22, 0.07, 0.10, 0.44, 0.038, -0.1);
        for (const y of [-0.36, -0.08]) leftHand.ball(ink, -0.03, y, 0.10, 0.038);
        break;
      case 'tendera':
        this.addAccessory(4, outfitMat, darkMat, goldMat);
        for (const k of [-1, 1]) hat.ball(ink, 0.163 * k, 0.709, -0.08, 0.091);
        gear.box(white, 0, 0.408, 0.171, 0.3, 0.23, 0.042);
        gear.box(colorHex, 0, 0.39, 0.199, 0.19, 0.09, 0.02);
        leftHand.ball('#ff4c2f', 0, -0.22, 0.07, 0.078);
        leftHand.ball(jade, 0, -0.14, 0.07, 0.034);
        break;
      case 'tacos':
        hat.box(white, 0, 0.981, 0, 0.36, 0.125, 0.32);
        for (let i = -1; i <= 1; i++) hat.ball(white, i * 0.116, 1.055, 0, 0.103);
        for (const k of [-1, 1]) hat.box(ink, k * 0.037, 0.747, 0.196, 0.09, 0.026, 0.028, k * -0.23);
        gear.box(white, 0, 0.43, 0.17, 0.294, 0.292, 0.05);
        rightHand.add(new THREE.CylinderGeometry(0.14, 0.12, 0.03, 12), white, 0.02, -0.21, 0.10);
        for (let i = -1; i <= 1; i++) rightHand.ball(gold, 0.02 + i * 0.06, -0.17, 0.10, 0.044);
        break;
      case 'bici':
        this.addAccessory(3, outfitMat, darkMat, goldMat);
        gear.box(gold, 0, 0.48, -0.193, 0.48, 0.436, 0.25);
        for (const k of [-1, 1]) {
          gear.add(new THREE.TorusGeometry(0.137, 0.023, 6, 14), ink, k * 0.246, 0.224, 0.216);
          gear.box(jade, k * 0.124, 0.325, 0.219, 0.038, 0.33, 0.033, k * 0.87);
          gear.ball(white, k * 0.246, 0.224, 0.22, 0.037);
        }
        gear.box(ink, 0.244, 0.373, 0.211, 0.035, 0.32, 0.04, 0.07);
        gear.box(ink, 0.17, 0.53, 0.211, 0.15, 0.032, 0.036);
        break;
      case 'abuela':
        glasses();
        hat.ball(white, 0, 1.014, -0.073, 0.105);
        for (let i = -2; i <= 2; i++) hat.ball('#d8d3df', i * 0.081, 0.971 - 0.025 * i * i, 0.057, 0.079);
        rightHand.add(new THREE.TorusGeometry(0.068, 0.015, 5, 10), gold, 0, -0.23, 0.04);
        rightHand.box('#efa72c', 0, -0.32, 0.04, 0.20, 0.16, 0.11);
        for (let i = -1; i <= 1; i++) rightHand.box(white, i * 0.056, -0.32, 0.10, 0.022, 0.16, 0.016);
        break;
      case 'musico':
        this.addAccessory(0, outfitMat, darkMat, goldMat);
        gear.ball('#bb5722', -0.138, 0.389, 0.203, 0.141);
        gear.ball('#e28836', 0.011, 0.486, 0.203, 0.111);
        gear.box(ink, 0.169, 0.571, 0.23, 0.39, 0.063, 0.053, 0.54);
        gear.ball(ink, -0.05, 0.445, 0.297, 0.059);
        gear.ball(gold, 0.347, 0.68, 0.232, 0.055);
        break;
      case 'bunny':
        this.addAccessory(1, outfitMat, darkMat, goldMat);
        for (const k of [-1, 1]) {
          hat.ball('#F9D8E6', k * 0.1, 1.09, -0.02, 0.075);
          hat.box('#F9D8E6', k * 0.1, 1.2, -0.02, 0.065, 0.22, 0.04, k * 0.14);
        }
        rightHand.box('#7D4826', 0, -0.08, 0.05, 0.028, 0.40, 0.028, -0.12);
        rightHand.ball('#E94B7A', 0.025, 0.13, 0.05, 0.046);
        break;
      case 'pig':
        this.addAccessory(5, outfitMat, darkMat, goldMat);
        rightHand.box('#5C341B', 0, -0.10, 0.05, 0.036, 0.38, 0.036, -0.1);
        rightHand.box('#4B5563', 0.02, 0.09, 0.05, 0.18, 0.095, 0.095, -0.1);
        break;
      case 'sheep':
        this.addAccessory(0, outfitMat, darkMat, goldMat);
        rightHand.box('#9E6338', 0, -0.09, 0.05, 0.036, 0.42, 0.036, -0.12);
        rightHand.box('#D6C099', 0.03, 0.10, 0.05, 0.20, 0.055, 0.055, 1.35);
        break;
      case 'frog':
        hat.add(new THREE.CylinderGeometry(0.3, 0.32, 0.05, 12), '#3A8F49', 0, 0.94, 0);
        hat.add(new THREE.CylinderGeometry(0.17, 0.19, 0.15, 10), '#2E703A', 0, 1.02, 0);
        rightHand.box('#6E452A', 0.04, 0.02, 0.06, 0.028, 0.58, 0.028, 0.28);
        break;
      case 'bee':
        hat.box(white, 0, 0.98, 0, 0.34, 0.12, 0.32);
        for (let i = -1; i <= 1; i++) hat.ball('#F6C851', i * 0.11, 1.06, 0, 0.09);
        leftHand.add(new THREE.CylinderGeometry(0.095, 0.095, 0.15, 8), '#E8A328', 0, -0.22, 0.08);
        break;
      case 'owl':
        glasses();
        this.addAccessory(2, outfitMat, darkMat, goldMat);
        rightHand.box('#7A4B2A', 0.02, -0.22, 0.08, 0.15, 0.20, 0.045, 0.14);
        break;
      case 'cat':
        this.addAccessory(4, outfitMat, darkMat, goldMat);
        for (const k of [-1, 1]) hat.cone('#C77A3C', k * 0.14, 1.03, -0.02, 0.07, 0.15, 4);
        leftHand.add(new THREE.CylinderGeometry(0.068, 0.075, 0.13, 8), '#94D2BD', 0, -0.22, 0.07);
        break;
      case 'dog':
        this.addAccessory(3, outfitMat, darkMat, goldMat);
        rightHand.box('#8D6E63', 0, -0.10, 0.05, 0.036, 0.38, 0.036, -0.12);
        rightHand.box('#607D8B', 0.025, 0.07, 0.05, 0.18, 0.07, 0.07, -0.12);
        break;
      case 'duck':
        hat.add(new THREE.CylinderGeometry(0.28, 0.3, 0.045, 12), '#2B83A6', 0, 0.94, 0);
        hat.ball('#56CADD', 0.16, 1.01, 0.08, 0.065);
        leftHand.box('#528A78', 0, -0.22, 0.08, 0.12, 0.16, 0.10);
        break;
      case 'comisario':
        hat.add(new THREE.CylinderGeometry(0.34, 0.36, 0.045, 14), '#27384D', 0, 0.94, 0);
        hat.add(new THREE.CylinderGeometry(0.16, 0.2, 0.17, 10), '#3A506B', 0, 1.03, 0);
        hat.box('#F4C430', 0, 0.97, 0.17, 0.08, 0.08, 0.03);
        hat.box('#3B2A20', -0.04, 0.72, 0.19, 0.08, 0.03, 0.03, 0.18);
        hat.box('#3B2A20', 0.04, 0.72, 0.19, 0.08, 0.03, 0.03, -0.18);
        gear.add(new THREE.OctahedronGeometry(0.065, 0), '#F4C430', 0.09, 0.54, 0.19);
        break;
      case 'catrina':
        hat.add(new THREE.CylinderGeometry(0.38, 0.4, 0.04, 16), '#6F2A62', 0, 0.95, 0);
        hat.add(new THREE.CylinderGeometry(0.17, 0.19, 0.14, 12), '#8E3B7B', 0, 1.02, 0);
        hat.ball('#FF8C1A', -0.16, 1.0, 0.14, 0.075);
        hat.ball('#FFD166', 0, 1.01, 0.17, 0.07);
        hat.ball('#FF5A7A', 0.16, 1.0, 0.14, 0.07);
        gear.box('#F7B2D9', 0, 0.46, 0.16, 0.28, 0.16, 0.08);
        break;
      case 'valeria':
        glasses();
        hat.add(new THREE.ConeGeometry(0.28, 0.42, 12), '#3F4B8C', 0, 1.12, 0, 0.12);
        hat.add(new THREE.CylinderGeometry(0.32, 0.34, 0.04, 14), '#3F4B8C', 0, 0.95, 0);
        hat.ball(gold, 0.06, 1.32, 0.02, 0.06);
        rightHand.add(new THREE.CylinderGeometry(0.044, 0.028, 0.32, 8).rotateX(Math.PI / 2), '#FFD447', 0, -0.22, 0.12);
        break;
      case 'mateo_brasa':
        hat.box('#8C4023', 0, 0.92, 0.01, 0.38, 0.09, 0.36);
        hat.box('#F6C851', 0, 0.94, 0.19, 0.22, 0.04, 0.03);
        hat.box('#342117', -0.04, 0.72, 0.19, 0.08, 0.03, 0.03, 0.15);
        hat.box('#342117', 0.04, 0.72, 0.19, 0.08, 0.03, 0.03, -0.15);
        leftHand.add(new THREE.CylinderGeometry(0.09, 0.06, 0.18, 10), '#C7663D', 0, -0.22, 0.07);
        break;
      case 'ximena_luz':
        for (const k of [-1, 1]) {
          hat.ball('#26181A', k * 0.21, 0.76, -0.04, 0.075);
          hat.ball('#26181A', k * 0.22, 0.65, -0.04, 0.06);
          hat.ball('#FFD166', k * 0.22, 0.59, -0.04, 0.035);
        }
        hat.ball('#B83B6D', -0.1, 0.99, 0.1, 0.07);
        hat.ball('#FFD166', 0, 1.01, 0.13, 0.07);
        hat.ball('#B83B6D', 0.1, 0.99, 0.1, 0.07);
        gear.box('#FADAE7', 0, 0.46, 0.17, 0.28, 0.14, 0.05);
        break;
      case 'diego_rueda':
        glasses();
        hat.add(new THREE.CylinderGeometry(0.21, 0.22, 0.12, 12), '#1E6E73', 0, 0.96, 0);
        hat.box('#FACC15', 0, 0.92, 0.2, 0.26, 0.04, 0.14);
        rightHand.box('#94A3B8', 0.01, -0.13, 0.05, 0.045, 0.30, 0.036, -0.22);
        leftHand.add(new THREE.TorusGeometry(0.095, 0.022, 6, 12), '#334155', -0.02, -0.22, 0.06);
        break;
      case 'camila_son':
        hat.ball('#1F1412', 0, 0.92, -0.05, 0.27);
        hat.box('#D94A32', 0, 0.95, 0.06, 0.36, 0.06, 0.3);
        rightHand.add(new THREE.CylinderGeometry(0.032, 0.095, 0.30, 10).rotateX(Math.PI / 2), '#FFD447', 0, -0.22, 0.12);
        break;
      case 'hector_cafe':
        hat.add(new THREE.CylinderGeometry(0.24, 0.2, 0.09, 12), '#4F3222', -0.02, 0.97, 0);
        hat.box('#432F23', -0.04, 0.72, 0.19, 0.08, 0.03, 0.03, 0.15);
        hat.box('#432F23', 0.04, 0.72, 0.19, 0.08, 0.03, 0.03, -0.15);
        leftHand.add(new THREE.CylinderGeometry(0.07, 0.062, 0.12, 10), '#FFF4E6', 0, -0.22, 0.07);
        break;
      default:
        this.addAccessory(hash % 6, outfitMat, darkMat, goldMat);
    }
    if (leftHand.hasParts) this.leftArm.add(leftHand.bake());
    if (rightHand.hasParts) this.rightArm.add(rightHand.bake());
    this.bodyPivot.add(hat.bake());
    const torsoGear = gear.bake();
    this.bodyPivot.add(torsoGear);
    this.eyes = [eyeL, eyeR];
    this.mouth = smile;
    const face = new THREE.Group();
    face.position.y = 0.79;
    for (const part of this.bodyPivot.children.slice(this.bodyPivot.children.indexOf(this.head))) {
      if (part === torsoGear) continue;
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


  public applySkin(skinId?: string): void {
    const id = skinId || 'classic';
    if (id === this.lastSkinId) return;
    this.lastSkinId = id;
    if (id === 'classic') {
      if (this.skinRing) this.skinRing.visible = false;
      return;
    }
    const def = getSkinDef(id);
    if (!this.skinRing) {
      const geo = new THREE.TorusGeometry(0.46, 0.055, 8, 24);
      geo.rotateX(Math.PI / 2);
      const mat = new THREE.MeshStandardMaterial({
        color: def.accent,
        emissive: def.accent,
        emissiveIntensity: 0.35,
        roughness: 0.35,
        metalness: 0.25,
      });
      this.skinRing = new THREE.Mesh(geo, mat);
      this.skinRing.position.y = 0.08;
      this.group.add(this.skinRing);
    } else {
      const mat = this.skinRing.material as THREE.MeshStandardMaterial;
      mat.color.set(def.accent);
      mat.emissive.set(def.accent);
      this.skinRing.visible = true;
    }
  }

  public setMood(mood: CharacterMood, duration = 0): void {
    this.mood = mood;
    this.moodTimer = duration;
  }

  public update(dt: number, elapsed: number, reducedMotion: boolean): void {
    const turn = this.heading-this.group.rotation.y;
    this.group.rotation.y += Math.atan2(Math.sin(turn),Math.cos(turn)) * (reducedMotion ? 1 : 1-Math.exp(-dt*18));
    if (this.moodTimer > 0) {
      this.moodTimer -= dt;
      if (this.moodTimer <= 0) {
        this.mood = 'idle';
      }
    }

    this.halo.visible = this.active;
    this.turnPointer.visible = this.active;
    this.jailBars.visible = this.waiting;
    const sad = this.mood === 'sad' || this.mood === 'nervous' || (this.waiting && this.mood === 'idle');
    this.halo.scale.setScalar(reducedMotion ? 1 : 1 + 0.068 * Math.sin(elapsed * 5));
    if (this.active) {
      this.turnPointer.position.y = reducedMotion ? 1.66 : 1.64 + Math.sin(elapsed * 4.2) * 0.12;
      this.turnPointer.rotation.y = reducedMotion ? 0 : elapsed * 2.1;
    }
    this.mouth.rotation.z = sad ? 0 : Math.PI;
    for (const c of this.cheeks) {
      (c.material as THREE.MeshBasicMaterial).opacity = sad ? 0.12 : this.mood === 'celebrate' ? 0.85 : 0.52;
    }
    for (const eye of this.eyes)
      eye.scale.y = this.mood === 'nervous' ? 1.25 : sad ? 0.45 : !reducedMotion && (elapsed + this.seed) % 3.7 < 0.102 ? 0.1 : 1;
    this.bodyPivot.rotation.set(0, 0, 0);
    this.bodyPivot.position.y = 0;
    this.bodyPivot.scale.set(1, 1, 1);
    this.leftLeg.rotation.x = this.rightLeg.rotation.x = 0;
    this.leftArm.rotation.set(0, 0, -0.22);
    this.rightArm.rotation.set(0, 0, 0.22);
    if (reducedMotion) {
      this.shadowDisc.scale.setScalar(1);
      (this.shadowDisc.material as THREE.MeshBasicMaterial).opacity = 0.28;
      return;
    }

    const t = elapsed + this.seed;
    if (this.waiting && this.mood === 'idle') {
      this.bodyPivot.rotation.x = 0.22;
      this.bodyPivot.position.y = -0.048 + Math.sin(t * 2.6) * 0.012;
      this.leftArm.rotation.x = this.rightArm.rotation.x = -1.28;
      this.bodyPivot.rotation.y = 0.28 * Math.sin(t * 2.1);
      this.rightLeg.rotation.x = Math.max(0, Math.sin(t * 6.5)) * 0.26;
    } else if (this.mood === 'idle') {
      const breath = Math.sin(t * 2.4) * 0.025;
      this.bodyPivot.scale.set(1 - breath * 0.4, 1 + breath, 1 - breath * 0.4);
      this.bodyPivot.position.y = Math.sin(t * 2.4) * 0.03;
      this.bodyPivot.rotation.y = this.active ? .11*Math.sin(t*1.7) : .22*Math.sin(t*.87);
      this.leftArm.rotation.x = this.rightArm.rotation.x = 0;
      this.leftLeg.rotation.x = 0;
      this.rightLeg.rotation.x = 0;
      this.leftArm.rotation.z = -0.22 - Math.sin(t * 2.0) * 0.05;
      this.rightArm.rotation.z = 0.22 + Math.sin(t * 2.0) * 0.05;
      if(this.avatar==='brisa'){
        this.leftArm.rotation.z=-1.1-.3*Math.sin(t*5);
        this.rightArm.rotation.z=-this.leftArm.rotation.z;
      } else if(this.avatar==='chile'||this.avatar==='pico_picoso'){
        this.bodyPivot.position.y=.12*Math.abs(Math.sin(t*4));
        this.bodyPivot.rotation.y=.46*Math.sin(t*4);
      } else if(this.avatar==='nina_nimbo'){
        this.bodyPivot.position.y=.04+Math.sin(t*1.7)*.035;
        this.bodyPivot.rotation.z=.035*Math.sin(t*1.3);
      }
    } else if (this.mood === 'walk') {
      this.stride += dt * 16.5;
      const bounce = Math.abs(Math.sin(this.stride));
      const squash = 1 + (bounce - 0.5) * 0.14;
      this.bodyPivot.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
      this.bodyPivot.position.y = bounce * 0.075;
      this.bodyPivot.rotation.x = 0.13;
      this.bodyPivot.rotation.y = 0.14 * Math.cos(this.stride);
      this.leftLeg.rotation.x = Math.sin(this.stride) * 0.72;
      this.rightLeg.rotation.x = -Math.sin(this.stride) * 0.72;
      this.leftArm.rotation.x = -Math.sin(this.stride) * 0.62;
      this.rightArm.rotation.x = Math.sin(this.stride) * 0.62;
      this.bodyPivot.rotation.z = Math.sin(this.stride) * 0.09;
    } else if (this.mood === 'celebrate') {
      const u = Math.max(0, Math.min(1, 1 - this.moodTimer/1.32));
      const lift = Math.sin(Math.PI*u);
      this.bodyPivot.position.y = Math.abs(Math.sin(u*Math.PI*3))*.38*lift;
      this.bodyPivot.rotation.y = Math.sin(u*12)*.72*lift;
      this.leftArm.rotation.z = -0.22 - 2.2 * lift;
      this.rightArm.rotation.z = 0.22 + 2.2 * lift;
    } else if (this.mood === 'sad') {
      const bow = Math.sin(Math.PI*Math.max(0, Math.min(1, this.moodTimer/1.32)));
      this.bodyPivot.position.y = -.08*bow;
      this.bodyPivot.rotation.x = .38*bow;
      this.bodyPivot.rotation.y = Math.sin(elapsed * 9) * 0.16 * bow;
      this.rightArm.rotation.x = -1.36*bow;
      this.leftArm.rotation.z = -0.22 - 0.3 * bow;
    } else if (this.mood === 'nervous') {
      const u = Math.max(0, Math.min(1, this.moodTimer/1.32));
      const jolt = Math.sin(Math.PI * u);
      this.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 14)) * 0.09 * jolt;
      this.bodyPivot.rotation.y = Math.sin(elapsed * 18) * 0.24 * jolt;
      this.leftArm.rotation.x = this.rightArm.rotation.x = -1.45 * jolt;
      this.leftArm.rotation.z = -0.58 * jolt;
      this.rightArm.rotation.z = 0.58 * jolt;
    } else if (this.mood === 'wave') {
      this.bodyPivot.position.y = Math.sin(t * 3) * 0.03;
      this.rightArm.rotation.z = 2.1 + Math.sin(elapsed * 10) * 0.4;
    }
    const lift = Math.max(0, this.bodyPivot.position.y);
    const sScale = Math.max(0.55, 1 - lift * 0.65);
    this.shadowDisc.scale.setScalar(sScale);
    (this.shadowDisc.material as THREE.MeshBasicMaterial).opacity = Math.max(0.08, 0.28 - lift * 0.35);
  }
}
