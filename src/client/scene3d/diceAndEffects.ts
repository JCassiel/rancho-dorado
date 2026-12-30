import * as THREE from 'three';
import type { Season, WeatherType } from '../../shared/types';
import { createBanknoteTexture, createDiceFaceTexture } from './textures';

interface CoinParticle {
  mesh: THREE.Mesh;
  from: THREE.Vector3;
  to: THREE.Vector3;
  t: number;
  duration: number;
  arcHeight: number;
  isBill: boolean;
}

interface ConfettiParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface TrailRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

// Rotations that bring face value 1..6 to the top (+Y)
const DICE_TOP_ROTATIONS: Record<number, [number, number, number]> = {
  1: [0, 0, 0],
  2: [0, 0, Math.PI / 2],
  3: [Math.PI / 2, 0, 0],
  4: [-Math.PI / 2, 0, 0],
  5: [0, 0, -Math.PI / 2],
  6: [Math.PI, 0, 0],
};

function pickBillDenoms(amount: number): number[] {
  const denoms = [500, 200, 100, 50, 20, 10, 5, 1];
  const out: number[] = [];
  let rem = Math.max(1, Math.abs(Math.round(amount)));
  for (const d of denoms) {
    while (rem >= d && out.length < 7) {
      out.push(d);
      rem -= d;
    }
    if (out.length >= 7) break;
  }
  return out.length ? out : [10];
}

export class DiceAndEffects {
  public readonly group = new THREE.Group();

  private diceGroup = new THREE.Group();
  private diceMeshes: [THREE.Mesh, THREE.Mesh];
  private diceShadows: [THREE.Mesh, THREE.Mesh];
  private diceAnim: {
    active: boolean;
    t: number;
    duration: number;
    values: [number, number];
    startQuats: [THREE.Quaternion, THREE.Quaternion];
    finalQuats: [THREE.Quaternion, THREE.Quaternion];
    bouncesHit: number;
    onDone?: () => void;
    onBounce?: () => void;
  } = {
    active: false,
    t: 0,
    duration: 0.92,
    values: [1, 1],
    startQuats: [new THREE.Quaternion(), new THREE.Quaternion()],
    finalQuats: [new THREE.Quaternion(), new THREE.Quaternion()],
    bouncesHit: 0,
  };

  private coins: CoinParticle[] = [];
  private confetti: ConfettiParticle[] = [];
  private trails: TrailRing[] = [];
  private coinGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.05, 10);
  private billGeo = new THREE.BoxGeometry(0.62, 0.024, 0.34);
  private billMats = new Map<number, THREE.MeshStandardMaterial>();
  private coinGainMat = new THREE.MeshStandardMaterial({
    color: '#F4C430',
    metalness: 0.72,
    roughness: 0.24,
    emissive: '#7A5400',
    emissiveIntensity: 0.22,
  });
  private coinLossMat = new THREE.MeshStandardMaterial({
    color: '#D96459',
    metalness: 0.4,
    roughness: 0.4,
  });
  private confettiGeo = new THREE.PlaneGeometry(0.16, 0.1);
  private confettiColors = ['#FFD54F', '#FF7043', '#66BB6A', '#42A5F5', '#EC407A', '#FFF8E1'];
  private confettiMats: THREE.MeshBasicMaterial[] = [];
  private trailGeo = new THREE.RingGeometry(0.32, 0.56, 20);

  // Weather & theme ambient particles (single draw call)
  private weatherPoints: THREE.Points;
  private weatherVel: Float32Array;
  private currentWeather: WeatherType = 'sol';
  private currentSeason: Season = 'primavera';
  private themeAmbient: 'auto' | 'clear' | 'rain' | 'fireflies' = 'auto';

  constructor() {
    this.trailGeo.rotateX(-Math.PI / 2);
    this.group.add(this.diceGroup);

    const faceMats = [2, 5, 1, 6, 3, 4].map(
      (v) =>
        new THREE.MeshStandardMaterial({
          map: createDiceFaceTexture(v),
          roughness: 0.32,
          metalness: 0.06,
        }),
    );
    const dieGeo = new THREE.BoxGeometry(0.95, 0.95, 0.95);
    const d1 = new THREE.Mesh(dieGeo, faceMats);
    const d2 = new THREE.Mesh(dieGeo, faceMats);
    d1.castShadow = true;
    d2.castShadow = true;
    d1.position.set(-0.75, 0.65, 0);
    d2.position.set(0.75, 0.65, 0);
    this.diceMeshes = [d1, d2];

    const shadowGeo = new THREE.CircleGeometry(0.68, 20);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: '#2A160B',
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const s1 = new THREE.Mesh(shadowGeo, shadowMat);
    const s2 = new THREE.Mesh(shadowGeo, shadowMat);
    s1.rotation.x = s2.rotation.x = -Math.PI / 2;
    s1.position.set(-0.75, 0.27, 0);
    s2.position.set(0.75, 0.27, 0);
    this.diceShadows = [s1, s2];

    this.diceGroup.add(s1, s2, d1, d2);
    this.diceGroup.scale.setScalar(1.36);
    this.diceGroup.visible = false;

    this.rebuildConfettiPool();

    // Weather / theme ambient particles (160 lightweight points, 1 draw call)
    const count = 160;
    const positions = new Float32Array(count * 3);
    this.weatherVel = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 44;
      positions[i * 3 + 1] = Math.random() * 14 + 0.8;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 44;
      this.weatherVel[i] = 0.6 + Math.random() * 1.4;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: '#FFF6C4',
      size: 0.16,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.weatherPoints = new THREE.Points(geo, mat);
    this.group.add(this.weatherPoints);
    this.updateWeatherStyle();
  }

  private rebuildConfettiPool(): void {
    for (const m of this.confettiMats) m.dispose();
    this.confettiMats = this.confettiColors.map(
      (c) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }),
    );
  }

  private getBillMaterial(denom: number): THREE.MeshStandardMaterial {
    let mat = this.billMats.get(denom);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        map: createBanknoteTexture(denom),
        roughness: 0.55,
        metalness: 0.05,
        side: THREE.DoubleSide,
      });
      this.billMats.set(denom, mat);
    }
    return mat;
  }

  public setWeather(weather: WeatherType, season: Season): void {
    if (weather === this.currentWeather && season === this.currentSeason) return;
    this.currentWeather = weather;
    this.currentSeason = season;
    this.updateWeatherStyle();
  }

  public setThemeAmbient(mode: 'auto' | 'clear' | 'rain' | 'fireflies'): void {
    if (this.themeAmbient === mode) return;
    this.themeAmbient = mode;
    this.updateWeatherStyle();
  }

  private updateWeatherStyle(): void {
    const mat = this.weatherPoints.material as THREE.PointsMaterial;
    const isRain = this.themeAmbient === 'rain' || this.currentWeather === 'lluvia';
    const isFireflies = this.themeAmbient === 'fireflies' && !isRain;
    if (isRain) {
      this.weatherPoints.visible = true;
      mat.color.set('#BFE9FF');
      mat.size = 0.16;
      mat.opacity = 0.68;
    } else if (isFireflies) {
      this.weatherPoints.visible = true;
      mat.color.set('#FFE97D');
      mat.size = 0.28;
      mat.opacity = 0.82;
    } else if (this.currentSeason === 'invierno') {
      this.weatherPoints.visible = true;
      mat.color.set('#FFFFFF');
      mat.size = 0.16;
      mat.opacity = 0.55;
    } else if (this.currentSeason === 'otono') {
      this.weatherPoints.visible = true;
      mat.color.set('#E6A259');
      mat.size = 0.14;
      mat.opacity = 0.38;
    } else {
      this.weatherPoints.visible = false;
    }
  }

  public setDiceColor(color: string) {
    for (const mat of this.diceMeshes[0].material as THREE.MeshStandardMaterial[]) mat.color.set(color);
  }

  public setEffectPalette(colors: string[]) {
    if (colors.length > 0) {
      this.confettiColors = [...colors];
      this.rebuildConfettiPool();
    }
  }

  public rollDice(
    values: [number, number],
    reducedMotion: boolean,
    onDone?: () => void,
    origin?: THREE.Vector3,
    heading = 0,
    fastMode = false,
    onBounce?: () => void,
  ): void {
    this.diceGroup.rotation.y = heading;
    this.diceGroup.visible = true;
    if (origin) {
      this.diceGroup.position.set(origin.x, 0, origin.z);
    } else {
      this.diceGroup.position.set(0, 0, 0);
    }

    const qFinal0 = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(
        (DICE_TOP_ROTATIONS[values[0]] ?? DICE_TOP_ROTATIONS[1])[0],
        (DICE_TOP_ROTATIONS[values[0]] ?? DICE_TOP_ROTATIONS[1])[1] - 0.18,
        (DICE_TOP_ROTATIONS[values[0]] ?? DICE_TOP_ROTATIONS[1])[2],
      ),
    );
    const qFinal1 = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(
        (DICE_TOP_ROTATIONS[values[1]] ?? DICE_TOP_ROTATIONS[1])[0],
        (DICE_TOP_ROTATIONS[values[1]] ?? DICE_TOP_ROTATIONS[1])[1] + 0.22,
        (DICE_TOP_ROTATIONS[values[1]] ?? DICE_TOP_ROTATIONS[1])[2],
      ),
    );
    const qStart0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(2.4, 1.3, 3.1));
    const qStart1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.9, 2.7, -2.2));

    this.diceAnim = {
      active: true,
      t: 0,
      duration: reducedMotion ? 0.22 : fastMode ? 0.45 : 0.92,
      values,
      startQuats: [qStart0, qStart1],
      finalQuats: [qFinal0, qFinal1],
      bouncesHit: 0,
      onDone,
      onBounce,
    };
    if (reducedMotion) {
      this.applyDiceFinal(values);
    }
  }

  private applyDiceFinal(values: [number, number]): void {
    for (let i = 0; i < 2; i++) {
      const mesh = this.diceMeshes[i];
      const rot = DICE_TOP_ROTATIONS[values[i]] ?? DICE_TOP_ROTATIONS[1];
      mesh.rotation.set(rot[0], rot[1] + (i === 0 ? -0.18 : 0.22), rot[2]);
      mesh.position.set(i === 0 ? -0.75 : 0.75, 0.7, i === 0 ? 0.15 : -0.1);
    }
  }

  public spawnMoneyTransfer(
    fromPos: THREE.Vector3,
    toPos: THREE.Vector3,
    count = 6,
    isGain = true,
    amount = 0,
  ): void {
    const bills = amount >= 10 ? pickBillDenoms(amount) : [];
    // Spawn crisp Turista banknotes first
    bills.slice(0, 6).forEach((denom, i) => {
      const mesh = new THREE.Mesh(this.billGeo, this.getBillMaterial(denom));
      mesh.position.copy(fromPos);
      this.group.add(mesh);
      this.coins.push({
        mesh,
        from: fromPos
          .clone()
          .add(new THREE.Vector3((Math.random() - 0.5) * 0.45, 0.75, (Math.random() - 0.5) * 0.45)),
        to: toPos
          .clone()
          .add(new THREE.Vector3((Math.random() - 0.5) * 0.45, 0.85, (Math.random() - 0.5) * 0.45)),
        t: -i * 0.065,
        duration: 0.78,
        arcHeight: 2.5 + Math.random() * 1.4,
        isBill: true,
      });
    });

    // Complement with glinting gold/copper coins
    const coinCount = Math.min(Math.max(Math.round(count * 0.6), 2), 8);
    for (let i = 0; i < coinCount; i++) {
      const mesh = new THREE.Mesh(this.coinGeo, isGain ? this.coinGainMat : this.coinLossMat);
      mesh.position.copy(fromPos);
      mesh.rotation.x = Math.PI / 2;
      this.group.add(mesh);
      this.coins.push({
        mesh,
        from: fromPos
          .clone()
          .add(new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.6, (Math.random() - 0.5) * 0.4)),
        to: toPos
          .clone()
          .add(new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.7, (Math.random() - 0.5) * 0.4)),
        t: -i * 0.055,
        duration: 0.72,
        arcHeight: 2.0 + Math.random() * 1.2,
        isBill: false,
      });
    }
  }

  public spawnStepTrail(pos: THREE.Vector3, colorHex: string): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(this.trailGeo, mat);
    mesh.position.set(pos.x, pos.y + 0.025, pos.z);
    mesh.scale.setScalar(0.85);
    this.group.add(mesh);
    this.trails.push({ mesh, mat, life: 0, maxLife: 0.56 });
  }

  public spawnStartCelebration(pos: THREE.Vector3, count = 26): void {
    for (let i = 0; i < count; i++) {
      const mat = this.confettiMats[i % this.confettiMats.length];
      const mesh = new THREE.Mesh(this.confettiGeo, mat);
      mesh.position.copy(pos).add(new THREE.Vector3(0, 1.0, 0));
      this.group.add(mesh);
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.6 + Math.random() * 2.8;
      this.confetti.push({
        mesh,
        vel: new THREE.Vector3(Math.cos(angle) * speed, 3.8 + Math.random() * 2.8, Math.sin(angle) * speed),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 10,
        ),
        life: 0,
        maxLife: 1.4 + Math.random() * 0.6,
      });
    }
  }

  public spawnOwnerConfetti(pos: THREE.Vector3, ownerColor: string, count = 18): void {
    const palette = [ownerColor, '#FFE37A', '#FFFDF5'];
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: palette[i % palette.length],
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.confettiGeo, mat);
      mesh.position.copy(pos).add(new THREE.Vector3(-0.35, 2.2, -0.25));
      this.group.add(mesh);
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.2 + Math.random() * 2.2;
      this.confetti.push({
        mesh,
        vel: new THREE.Vector3(Math.cos(angle) * speed, 3.0 + Math.random() * 2.4, Math.sin(angle) * speed),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 10,
        ),
        life: 0,
        maxLife: 1.15 + Math.random() * 0.45,
      });
    }
  }

  public spawnDust(pos: THREE.Vector3) {
    for (let i = 0; i < 5; i++) {
      const angle = i * 2.4;
      const mat = this.confettiMats[i % this.confettiMats.length];
      const mesh = new THREE.Mesh(this.confettiGeo, mat);
      mesh.position.copy(pos).y += 0.11;
      this.group.add(mesh);
      this.confetti.push({
        mesh,
        vel: new THREE.Vector3(Math.sin(angle) * 1.4, 1.7 + i * 0.15, Math.cos(angle) * 1.4),
        rotVel: new THREE.Vector3(1, 3, 4),
        life: 0,
        maxLife: 0.32,
      });
    }
  }

  public update(dt: number, elapsed: number, reduced = false): void {
    // Dice animation with damped physical bounces & smooth quaternion settle
    if (this.diceAnim.active) {
      this.diceAnim.t += dt;
      const p = Math.min(this.diceAnim.t / this.diceAnim.duration, 1);
      if (reduced && p < 1) {
        this.diceAnim.t = this.diceAnim.duration;
        this.applyDiceFinal(this.diceAnim.values);
        this.diceShadows[0].position.set(-0.75, 0.27, 0.15);
        this.diceShadows[1].position.set(0.75, 0.27, -0.1);
        this.diceShadows[0].scale.setScalar(1);
        this.diceShadows[1].scale.setScalar(1);
        this.diceAnim.active = false;
        const cb = this.diceAnim.onDone;
        this.diceAnim.onDone = undefined;
        cb?.();
        return;
      }
      if (p < 1) {
        // 3 damped parabolic bounces across [0, 0.52, 0.80, 1.0]
        const bouncePhase = p < 0.52 ? p / 0.52 : p < 0.8 ? (p - 0.52) / 0.28 : (p - 0.8) / 0.2;
        const amp = p < 0.52 ? 2.65 : p < 0.8 ? 1.15 : 0.38;
        const bounceIndex = p < 0.52 ? 0 : p < 0.8 ? 1 : 2;
        if (bounceIndex > this.diceAnim.bouncesHit) {
          this.diceAnim.bouncesHit = bounceIndex;
          this.diceAnim.onBounce?.();
        }
        const h0 = Math.sin(bouncePhase * Math.PI) * amp;
        const h1 = Math.sin(Math.min(1, bouncePhase * 1.04) * Math.PI) * amp * 0.9;
        // Slide forward & settle laterally
        const spreadZ0 = (1 - p) * -0.9 + 0.15 * p;
        const spreadZ1 = (1 - p) * -0.75 - 0.1 * p;
        this.diceMeshes[0].position.set(-0.75, 0.7 + h0, spreadZ0);
        this.diceMeshes[1].position.set(0.75, 0.7 + h1, spreadZ1);

        // Smooth slerp to final face quaternion + decaying tumble spin
        const settle = 1 - Math.pow(1 - p, 2.6);
        const tumble = Math.pow(1 - p, 1.8) * Math.PI * 5;
        for (let i = 0; i < 2; i++) {
          const base = this.diceAnim.startQuats[i].clone().slerp(this.diceAnim.finalQuats[i], settle);
          const extra = new THREE.Quaternion().setFromEuler(
            new THREE.Euler(tumble * (i === 0 ? 1.1 : -0.95), tumble * 0.7, tumble * (i === 0 ? 0.5 : 0.8)),
          );
          this.diceMeshes[i].quaternion.copy(base).multiply(extra);
        }

        this.diceShadows[0].position.set(-0.75, 0.27, spreadZ0);
        this.diceShadows[1].position.set(0.75, 0.27, spreadZ1);
        this.diceShadows[0].scale.setScalar(Math.max(0.4, 1 - h0 * 0.18));
        this.diceShadows[1].scale.setScalar(Math.max(0.4, 1 - h1 * 0.18));
      } else {
        this.applyDiceFinal(this.diceAnim.values);
        this.diceShadows[0].position.set(-0.75, 0.27, 0.15);
        this.diceShadows[1].position.set(0.75, 0.27, -0.1);
        this.diceShadows[0].scale.setScalar(1);
        this.diceShadows[1].scale.setScalar(1);
        this.diceAnim.onBounce?.();
        if (!reduced) {
          this.spawnDust(this.diceGroup.position.clone().setY(0.2));
        }
        if (!reduced && this.diceAnim.values[0] === this.diceAnim.values[1]) {
          this.spawnStartCelebration(this.diceGroup.position.clone().setY(0.9), 18);
        }
        this.diceAnim.active = false;
        const cb = this.diceAnim.onDone;
        this.diceAnim.onDone = undefined;
        cb?.();
      }
    }

    if (!this.diceAnim.active && this.diceGroup.visible) {
      this.diceAnim.t += dt;
      if (this.diceAnim.t > this.diceAnim.duration + 0.75) this.diceGroup.visible = false;
    }

    // Flying banknotes & coins
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.t += dt;
      if (c.t < 0) continue;
      const u = Math.min(c.t / c.duration, 1);
      c.mesh.position.lerpVectors(c.from, c.to, u);
      c.mesh.position.y += Math.sin(u * Math.PI) * c.arcHeight;
      if (c.isBill) {
        c.mesh.rotation.y += dt * 7.5;
        c.mesh.rotation.x = Math.sin(u * Math.PI * 3) * 0.65;
        c.mesh.rotation.z = Math.cos(u * Math.PI * 2.5) * 0.4;
      } else {
        c.mesh.rotation.z += dt * 10;
      }
      if (u >= 1) {
        this.group.remove(c.mesh);
        this.coins.splice(i, 1);
      }
    }

    // Step trail rings
    for (let i = this.trails.length - 1; i >= 0; i--) {
      const tr = this.trails[i];
      tr.life += dt;
      const p = tr.life / tr.maxLife;
      if (p >= 1) {
        this.group.remove(tr.mesh);
        tr.mat.dispose();
        this.trails.splice(i, 1);
      } else {
        tr.mat.opacity = 0.6 * (1 - p);
        tr.mesh.scale.setScalar(0.85 + p * 0.75);
      }
    }

    // Confetti (uses pooled materials — zero per-particle disposal!)
    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const p = this.confetti[i];
      p.life += dt;
      p.vel.y -= 6.5 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += p.rotVel.x * dt;
      p.mesh.rotation.y += p.rotVel.y * dt;
      p.mesh.rotation.z += p.rotVel.z * dt;
      const s = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(Math.max(0.01, s));
      if (p.life >= p.maxLife) {
        this.group.remove(p.mesh);
        this.confetti.splice(i, 1);
      }
    }

    if (reduced) return;
    // Weather & theme ambient particles
    const posAttr = this.weatherPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const isRain = this.themeAmbient === 'rain' || this.currentWeather === 'lluvia';
    const isFireflies = this.themeAmbient === 'fireflies' && !isRain;
    const isWinter = this.currentSeason === 'invierno';
    for (let i = 0; i < this.weatherVel.length; i++) {
      const idx = i * 3;
      if (isFireflies) {
        arr[idx] += Math.sin(elapsed * 0.9 + i * 1.3) * 0.45 * dt;
        arr[idx + 1] += Math.cos(elapsed * 1.2 + i * 0.7) * 0.32 * dt;
        arr[idx + 2] += Math.cos(elapsed * 0.8 + i * 1.1) * 0.42 * dt;
        if (arr[idx + 1] < 0.8) arr[idx + 1] = 1.2;
        if (arr[idx + 1] > 11) arr[idx + 1] = 8;
        continue;
      }
      const speed = isRain
        ? this.weatherVel[i] * 8.2
        : isWinter
          ? this.weatherVel[i] * 1.1
          : this.weatherVel[i] * 0.45;
      arr[idx + 1] -= speed * dt;
      if (!isRain) {
        arr[idx] += Math.sin(elapsed * 0.7 + i) * 0.25 * dt;
        arr[idx + 2] += Math.cos(elapsed * 0.6 + i) * 0.2 * dt;
      }
      if (arr[idx + 1] < 0.2) {
        arr[idx + 1] = 12 + Math.random() * 3;
        arr[idx] = (Math.random() - 0.5) * 44;
        arr[idx + 2] = (Math.random() - 0.5) * 44;
      }
    }
    posAttr.needsUpdate = true;
  }

  public dispose(): void {
    this.coinGeo.dispose();
    this.billGeo.dispose();
    this.billMats.forEach((m) => m.dispose());
    this.billMats.clear();
    this.coinGainMat.dispose();
    this.coinLossMat.dispose();
    this.confettiGeo.dispose();
    this.confettiMats.forEach((m) => m.dispose());
    this.confettiMats = [];
    this.trailGeo.dispose();
    this.trails.forEach((tr) => tr.mat.dispose());
    this.trails = [];
    this.weatherPoints.geometry.dispose();
    (this.weatherPoints.material as THREE.Material).dispose();
  }
}
