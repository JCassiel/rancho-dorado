import * as THREE from 'three';

export type CameraMode = 'follow' | 'overview' | 'top';

export class OrbitCameraController {
  public readonly camera: THREE.PerspectiveCamera;
  private domElement: HTMLElement;

  private mode: CameraMode = 'overview';
  private followTarget = new THREE.Vector3(0, 0, 0);

  // Spherical coordinates around target
  private azimuth = Math.PI * 0.25;
  private targetAzimuth = Math.PI * 0.25;
  private polar = 0.88;
  private targetPolar = 0.88;
  private radius = 29;
  private targetRadius = 29;

  private currentTarget = new THREE.Vector3(0, 0, 0);
  private desiredTarget = new THREE.Vector3(0, 0, 0);

  // Pointer / touch tracking
  private pointers = new Map<number, { x: number; y: number }>();
  private lastPinchDist = 0;
  private isDragging = false;
  private dragMoved = false;

  private readonly minPolar = 0.28;
  private readonly maxPolar = 1.32;
  private readonly minRadius = 11;
  private readonly maxRadius = 46;

  private onWheelBound: (e: WheelEvent) => void;
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerUpBound: (e: PointerEvent) => void;

  constructor(camera: THREE.PerspectiveCamera, domElement: HTMLElement) {
    this.camera = camera;
    this.domElement = domElement;

    this.onWheelBound = this.onWheel.bind(this);
    this.onPointerDownBound = this.onPointerDown.bind(this);
    this.onPointerMoveBound = this.onPointerMove.bind(this);
    this.onPointerUpBound = this.onPointerUp.bind(this);

    domElement.addEventListener('wheel', this.onWheelBound, { passive: false });
    domElement.addEventListener('pointerdown', this.onPointerDownBound);
    window.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    window.addEventListener('pointercancel', this.onPointerUpBound);

    this.applyImmediate();
  }

  public setMode(mode: CameraMode): void {
    this.mode = mode;
    if (mode === 'overview') {
      this.desiredTarget.set(0, 0, 0);
      this.targetPolar = 0.88;
      this.targetRadius = 29;
    } else if (mode === 'top') {
      this.desiredTarget.set(0, 0, 0);
      this.targetPolar = 0.28;
      this.targetRadius = 31;
    } else if (mode === 'follow') {
      this.desiredTarget.copy(this.followTarget);
      this.targetPolar = 0.82;
      this.targetRadius = 17;
    }
  }

  public setFollowTarget(pos: THREE.Vector3): void {
    this.followTarget.copy(pos);
    if (this.mode === 'follow') {
      this.desiredTarget.copy(pos);
    }
  }

  public focusOn(target: THREE.Vector3, radius = 16): void {
    this.desiredTarget.copy(target);
    this.targetRadius = THREE.MathUtils.clamp(radius, this.minRadius, this.maxRadius);
    if (this.mode === 'top') {
      this.targetPolar = 0.55;
    }
  }

  public wasDragging(): boolean {
    return this.dragMoved;
  }

  private onWheel(e: WheelEvent): void {
    e.preventDefault();
    this.targetRadius = THREE.MathUtils.clamp(
      this.targetRadius + e.deltaY * 0.025,
      this.minRadius,
      this.maxRadius,
    );
  }

  private onPointerDown(e: PointerEvent): void {
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 1) {
      this.isDragging = true;
      this.dragMoved = false;
    } else if (this.pointers.size === 2) {
      this.isDragging = false;
      this.lastPinchDist = this.getPinchDist();
    }
  }

  private onPointerMove(e: PointerEvent): void {
    const prev = this.pointers.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.pointers.size === 1 && this.isDragging) {
      if (Math.abs(dx) + Math.abs(dy) > 3) {
        this.dragMoved = true;
      }
      this.targetAzimuth -= dx * 0.0065;
      this.targetPolar = THREE.MathUtils.clamp(
        this.targetPolar - dy * 0.0055,
        this.minPolar,
        this.maxPolar,
      );
    } else if (this.pointers.size === 2) {
      const dist = this.getPinchDist();
      if (this.lastPinchDist > 0) {
        const delta = this.lastPinchDist - dist;
        this.targetRadius = THREE.MathUtils.clamp(
          this.targetRadius + delta * 0.06,
          this.minRadius,
          this.maxRadius,
        );
      }
      this.lastPinchDist = dist;
    }
  }

  private onPointerUp(e: PointerEvent): void {
    this.pointers.delete(e.pointerId);
    if (this.pointers.size < 2) {
      this.lastPinchDist = 0;
    }
    if (this.pointers.size === 0) {
      this.isDragging = false;
    }
  }

  private getPinchDist(): number {
    const vals = Array.from(this.pointers.values());
    if (vals.length < 2) return 0;
    return Math.hypot(vals[0].x - vals[1].x, vals[0].y - vals[1].y);
  }

  private applyImmediate(): void {
    this.azimuth = this.targetAzimuth;
    this.polar = this.targetPolar;
    this.radius = this.targetRadius;
    this.currentTarget.copy(this.desiredTarget);
    this.syncCamera();
  }

  public update(dt: number): void {
    const k = 1 - Math.exp(-dt * 6.5);
    this.azimuth += (this.targetAzimuth - this.azimuth) * k;
    this.polar += (this.targetPolar - this.polar) * k;
    this.radius += (this.targetRadius - this.radius) * k;
    this.currentTarget.lerp(this.desiredTarget, k);
    this.syncCamera();
  }

  private syncCamera(): void {
    const sinP = Math.sin(this.polar);
    const x = this.currentTarget.x + this.radius * sinP * Math.sin(this.azimuth);
    const y = this.currentTarget.y + this.radius * Math.cos(this.polar);
    const z = this.currentTarget.z + this.radius * sinP * Math.cos(this.azimuth);
    this.camera.position.set(x, y, z);
    this.camera.lookAt(this.currentTarget);
  }

  public dispose(): void {
    this.domElement.removeEventListener('wheel', this.onWheelBound);
    this.domElement.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    window.removeEventListener('pointercancel', this.onPointerUpBound);
  }
}
