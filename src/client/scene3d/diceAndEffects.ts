import * as THREE from 'three';
import type { Season, WeatherType } from '../../shared/types';
import { createDiceFaceTexture } from './textures';

interface CoinParticle {
  mesh: THREE.Mesh;
  from: THREE.Vector3;
  to: THREE.Vector3;
  t: number;
  duration: number;
  arcHeight: number;
}

interface ConfettiParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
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
    onDone?: () => void;
  } = { active: false, t: 0, duration: 1.0, values: [1, 1] };

  private coins: CoinParticle[] = [];
  private confetti: ConfettiParticle[] = [];
  private coinGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.05, 10);
  private coinGainMat = new THREE.MeshStandardMaterial({
    color: '#F4C430',
    metalness: 0.7,
    roughness: 0.25,
    emissive: '#7A5400',
    emissiveIntensity: 0.2,
  });
  private coinLossMat = new THREE.MeshStandardMaterial({
    color: '#D96459',
    metalness: 0.4,
    roughness: 0.4,
  });
  private confettiGeo = new THREE.PlaneGeometry(0.16, 0.1);
  private confettiColors = ['#FFD54F', '#FF7043', '#66BB6A', '#42A5F5', '#EC407A', '#FFF8E1'];

  // Weather particles
  private weatherPoints: THREE.Points;
  private weatherVel: Float32Array;
  private currentWeather: WeatherType = 'sol';
  private currentSeason: Season = 'primavera';

  constructor() {
    this.group.add(this.diceGroup);

    const faceMats = [2, 5, 1, 6, 3, 4].map(
      (v) =>
        new THREE.MeshStandardMaterial({
          map: createDiceFaceTexture(v),
          roughness: 0.34,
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

    // Weather particles (160 lightweight points)
    const count = 160;
    const positions = new Float32Array(count * 3);
    this.weatherVel = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 26;
      positions[i * 3 + 1] = Math.random() * 14 + 1;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 26;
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
    this.updateWeatherStyle('sol', 'primavera');
  }

  public setWeather(weather: WeatherType, season: Season): void {
    if (weather === this.currentWeather && season === this.currentSeason) return;
    this.currentWeather = weather;
    this.currentSeason = season;
    this.updateWeatherStyle(weather, season);
  }

  private updateWeatherStyle(weather: WeatherType, season: Season): void {
    const mat = this.weatherPoints.material as THREE.PointsMaterial;
    if (weather === 'lluvia') {
      this.weatherPoints.visible = true;
      mat.color.set('#B3E5FC');
      mat.size = 0.14;
      mat.opacity = 0.65;
    } else if (season === 'invierno') {
      this.weatherPoints.visible = true;
      mat.color.set('#FFFFFF');
      mat.size = 0.16;
      mat.opacity = 0.55;
    } else if (season === 'otono') {
      this.weatherPoints.visible = true;
      mat.color.set('#E6A259');
      mat.size = 0.14;
      mat.opacity = 0.38;
    } else {
      // Keep calm clear-day center crisp without square dot noise
      this.weatherPoints.visible = false;
    }
  }

  public setDiceColor(color: string) {
    for (const mat of this.diceMeshes[0].material as THREE.MeshStandardMaterial[]) mat.color.set(color);
  }

  public setEffectPalette(colors: string[]) {
    if (colors.length > 0) this.confettiColors = [...colors];
  }

  public rollDice(
    values: [number, number],
    reducedMotion: boolean,
    onDone?: () => void,
    origin?: THREE.Vector3,
    heading = 0,
  ): void {
    this.diceGroup.rotation.y = heading;
    this.diceGroup.visible = true;
    if (origin) {
      this.diceGroup.position.set(origin.x, 0, origin.z);
    } else {
      this.diceGroup.position.set(0, 0, 0);
    }
    this.diceAnim = {
      active: true,
      t: 0,
      duration: reducedMotion ? 0.25 : 0.95,
      values,
      onDone,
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

  public spawnMoneyTransfer(fromPos: THREE.Vector3, toPos: THREE.Vector3, count = 6, isGain = true): void {
    const clamped = Math.min(Math.max(count, 2), 14);
    for (let i = 0; i < clamped; i++) {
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
        duration: 0.75,
        arcHeight: 2.2 + Math.random() * 1.4,
      });
    }
  }

  public spawnStartCelebration(pos: THREE.Vector3, count = 26): void {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: this.confettiColors[i % this.confettiColors.length],
        side: THREE.DoubleSide,
      });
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

  public spawnDust(pos: THREE.Vector3) {
    for (let i = 0; i < 5; i++) {
      const angle = i * 2.4;
      const color = this.confettiColors[i % this.confettiColors.length] ?? '#fff399';
      const mesh = new THREE.Mesh(
        this.confettiGeo,
        new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }),
      );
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
    // Dice animation
    if (this.diceAnim.active) {
      this.diceAnim.t += dt;
      const p = Math.min(this.diceAnim.t / this.diceAnim.duration, 1);
      if (reduced && p < 1) return;
      if (p < 1) {
        const bounce0 = Math.abs(Math.sin(p * Math.PI * 2.6)) * (1 - p) * 2.8;
        const bounce1 = bounce0 * 0.88;
        const spin = (1 - p) * 11;
        this.diceMeshes[0].position.set(-0.75, 0.72 + bounce0, Math.sin(p * 4) * 0.25);
        this.diceMeshes[1].position.set(0.75, 0.72 + bounce1, -Math.sin(p * 4) * 0.25);
        this.diceMeshes[0].rotation.set(spin * 1.1, spin * 0.8, spin * 0.9);
        this.diceMeshes[1].rotation.set(spin * 0.9, spin * 1.2, spin * 0.7);
        this.diceShadows[0].position.set(-0.75, 0.27, Math.sin(p * 4) * 0.25);
        this.diceShadows[1].position.set(0.75, 0.27, -Math.sin(p * 4) * 0.25);
        this.diceShadows[0].scale.setScalar(Math.max(0.42, 1 - bounce0 * 0.2));
        this.diceShadows[1].scale.setScalar(Math.max(0.42, 1 - bounce1 * 0.2));
      } else {
        this.applyDiceFinal(this.diceAnim.values);
        this.diceShadows[0].position.set(-0.75, 0.27, 0.15);
        this.diceShadows[1].position.set(0.75, 0.27, -0.1);
        this.diceShadows[0].scale.setScalar(1);
        this.diceShadows[1].scale.setScalar(1);
        if (!reduced && this.diceAnim.values[0] === this.diceAnim.values[1]) {
          this.spawnStartCelebration(this.diceGroup.position.clone().setY(0.9), 14);
        }
        this.diceAnim.active = false;
        const cb = this.diceAnim.onDone;
        this.diceAnim.onDone = undefined;
        cb?.();
      }
    }

    if (!this.diceAnim.active && this.diceGroup.visible) {
      this.diceAnim.t += dt;
      if (this.diceAnim.t > this.diceAnim.duration + 0.7) this.diceGroup.visible = false;
    }
    // Flying coins
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.t += dt;
      if (c.t < 0) continue;
      const u = Math.min(c.t / c.duration, 1);
      c.mesh.position.lerpVectors(c.from, c.to, u);
      c.mesh.position.y += Math.sin(u * Math.PI) * c.arcHeight;
      c.mesh.rotation.z += dt * 10;
      if (u >= 1) {
        this.group.remove(c.mesh);
        this.coins.splice(i, 1);
      }
    }

    // Confetti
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
        (p.mesh.material as THREE.Material).dispose();
        this.confetti.splice(i, 1);
      }
    }

    if (reduced) return;
    // Weather particles
    const posAttr = this.weatherPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const isRain = this.currentWeather === 'lluvia';
    const isWinter = this.currentSeason === 'invierno';
    for (let i = 0; i < this.weatherVel.length; i++) {
      const idx = i * 3;
      const speed = isRain
        ? this.weatherVel[i] * 7.5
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
        arr[idx] = (Math.random() - 0.5) * 26;
        arr[idx + 2] = (Math.random() - 0.5) * 26;
      }
    }
    posAttr.needsUpdate = true;
  }

  public dispose(): void {
    this.coinGeo.dispose();
    this.coinGainMat.dispose();
    this.coinLossMat.dispose();
    this.confettiGeo.dispose();
    this.weatherPoints.geometry.dispose();
    (this.weatherPoints.material as THREE.Material).dispose();
  }
}
