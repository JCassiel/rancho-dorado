import * as THREE from 'three';
import type { AvatarId } from '../../shared/types';
import { CharacterRig } from './characters';

/**
 * Lightweight interactive 3D turntable preview for the character picker in the lobby.
 * Uses a single reusable WebGL context that is re-parented across lobby re-renders
 * and disposed cleanly when entering the full 3D game board.
 */
export class CharacterPreview3D {
  public readonly canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(32, 1, 0.1, 20);
  private stage = new THREE.Group();
  private rig: CharacterRig | null = null;
  private currentAvatar: AvatarId | null = null;
  private currentColor = '';
  private yaw = 0.25;
  private dragVelocity = 0;
  private dragging = false;
  private lastX = 0;
  private rafId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private disposed = false;
  private reducedMotion = false;
  private pedestalGeo: THREE.CylinderGeometry;
  private pedestalMat: THREE.MeshStandardMaterial;
  private trimGeo: THREE.TorusGeometry;
  private trimMat: THREE.MeshStandardMaterial;

  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerUpBound: () => void;
  private onClickBound: () => void;
  private hoverYaw = 0;

  constructor(width = 118, height = 128) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'preview-3d-canvas';
    this.canvas.width = width;
    this.canvas.height = height;
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.canvas.tabIndex = 0;
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', 'Vista 3D giratoria del personaje. Arrastra para girar o pulsa para saludar.');

    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'low-power',
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(width, height, false);
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.08;
    } catch {
      this.renderer = null;
    }

    this.camera.aspect = width / height;
    this.camera.position.set(0, 1.35, 3.05);
    this.camera.lookAt(0, 0.72, 0);
    this.camera.updateProjectionMatrix();

    const hemi = new THREE.HemisphereLight('#FFF8E6', '#8C5B34', 1.45);
    const key = new THREE.DirectionalLight('#FFF0D4', 1.4);
    key.position.set(2.5, 4.5, 3.5);
    const rim = new THREE.DirectionalLight('#B8D8FF', 0.45);
    rim.position.set(-2.5, 2.5, -2.5);
    this.scene.add(hemi, key, rim);

    this.pedestalGeo = new THREE.CylinderGeometry(0.68, 0.78, 0.14, 24);
    this.pedestalMat = new THREE.MeshStandardMaterial({ color: '#7D4A26', roughness: 0.72 });
    const base = new THREE.Mesh(this.pedestalGeo, this.pedestalMat);
    base.position.y = -0.07;

    this.trimGeo = new THREE.TorusGeometry(0.69, 0.036, 8, 28);
    this.trimGeo.rotateX(Math.PI / 2);
    this.trimMat = new THREE.MeshStandardMaterial({ color: '#F4C430', emissive: '#F4C430', emissiveIntensity: 0.25, metalness: 0.55, roughness: 0.28 });
    const trim = new THREE.Mesh(this.trimGeo, this.trimMat);
    trim.position.y = 0.005;

    this.stage.add(base, trim);
    this.scene.add(this.stage);

    this.onPointerDownBound = (e: PointerEvent) => {
      this.dragging = true;
      this.lastX = e.clientX;
      this.dragVelocity = 0;
      this.canvas.setPointerCapture?.(e.pointerId);
    };
    this.onPointerMoveBound = (e: PointerEvent) => {
      if (!this.dragging) {
        const rect = this.canvas.getBoundingClientRect();
        if (rect.width > 0) {
          this.hoverYaw = ((e.clientX - rect.left) / rect.width - 0.5) * 0.55;
        }
        return;
      }
      const dx = e.clientX - this.lastX;
      this.lastX = e.clientX;
      const delta = dx * 0.02;
      this.yaw += delta;
      this.dragVelocity = delta * 24;
    };
    this.onPointerUpBound = () => {
      this.dragging = false;
    };
    this.onClickBound = () => {
      if (Math.abs(this.dragVelocity) < 1.5) {
        this.rig?.setMood('celebrate', 1.32);
      }
    };

    this.canvas.addEventListener('pointerdown', this.onPointerDownBound);
    this.canvas.addEventListener('pointermove', this.onPointerMoveBound);
    this.canvas.addEventListener('pointerup', this.onPointerUpBound);
    this.canvas.addEventListener('pointercancel', this.onPointerUpBound);
    this.canvas.addEventListener('click', this.onClickBound);

    if (this.renderer) {
      this.lastTime = performance.now();
      this.animate(this.lastTime);
    }
  }

  public get supported(): boolean {
    return this.renderer !== null;
  }

  public setReducedMotion(val: boolean): void {
    this.reducedMotion = val;
  }

  public nudgeYaw(delta: number): void {
    if (!this.reducedMotion) this.dragVelocity = delta;
  }

  public celebrate(): void {
    this.rig?.setMood('celebrate', 1.38);
    if (!this.reducedMotion && !this.dragging) {
      this.dragVelocity = 3.2;
    }
  }

  public resize(width: number, height: number): void {
    if (this.disposed) return;
    if (this.canvas.width === width && this.canvas.height === height) return;
    this.canvas.width = width;
    this.canvas.height = height;
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer?.setSize(width, height, false);
    this.rig?.update(0, this.elapsed, this.reducedMotion);
    this.renderNow();
  }

  public setAvatar(avatar: AvatarId, color: string, accentColor?: string): void {
    if (this.currentAvatar === avatar && this.currentColor === color) return;
    this.currentAvatar = avatar;
    this.currentColor = color;
    this.trimMat.color.set(accentColor || color || '#F4C430');
    this.trimMat.emissive.set(color || '#F4C430');
    this.trimMat.emissiveIntensity = 0.3;
    if (this.rig) {
      this.stage.remove(this.rig.group);
      this.disposeRig(this.rig);
      this.rig = null;
    }
    this.rig = new CharacterRig(avatar, color, accentColor);
    this.rig.active = false;
    this.rig.heading = 0;
    this.rig.group.scale.setScalar(1.06);
    this.rig.setMood('celebrate', 1.32);
    this.stage.add(this.rig.group);
    this.yaw = 0.22;
    if (!this.reducedMotion) this.dragVelocity = 2.6;
    this.stage.rotation.y = this.yaw;
    this.renderNow();
  }

  private renderNow(): void {
    if (!this.renderer || this.disposed) return;
    this.renderer.render(this.scene, this.camera);
  }

  private animate(now: number): void {
    if (this.disposed || !this.renderer) return;
    this.rafId = requestAnimationFrame((t) => this.animate(t));
    const dt = Math.max(0, Math.min((now - this.lastTime) / 1000, 0.08));
    this.lastTime = now;
    if (!this.canvas.isConnected) return;
    this.elapsed += dt;

    if (!this.dragging) {
      if (Math.abs(this.dragVelocity) > 0.02) {
        this.yaw += this.dragVelocity * dt;
        this.dragVelocity *= Math.exp(-dt * 4.5);
      } else if (!this.reducedMotion) {
        this.yaw += dt * 0.48;
      }
    }
    this.stage.rotation.y = this.yaw + (this.reducedMotion || this.dragging ? 0 : this.hoverYaw);
    this.rig?.update(dt, this.elapsed, this.reducedMotion);
    this.renderer.render(this.scene, this.camera);
  }

  private disposeRig(rig: CharacterRig): void {
    rig.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m.dispose());
      }
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.canvas.removeEventListener('pointerdown', this.onPointerDownBound);
    this.canvas.removeEventListener('pointermove', this.onPointerMoveBound);
    this.canvas.removeEventListener('pointerup', this.onPointerUpBound);
    this.canvas.removeEventListener('pointercancel', this.onPointerUpBound);
    this.canvas.removeEventListener('click', this.onClickBound);
    if (this.rig) {
      this.disposeRig(this.rig);
      this.rig = null;
    }
    this.pedestalGeo.dispose();
    this.pedestalMat.dispose();
    this.trimGeo.dispose();
    this.trimMat.dispose();
    this.renderer?.forceContextLoss();
    this.renderer?.dispose();
    this.renderer = null;
    this.canvas.remove();
  }
}
