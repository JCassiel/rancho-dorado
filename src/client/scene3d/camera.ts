import * as THREE from 'three';

export type CameraMode = 'follow' | 'overview' | 'top';

export class OrbitCameraController {
  public readonly camera: THREE.PerspectiveCamera;
  private domElement: HTMLElement;

  private mode: CameraMode = 'overview';
  private followTarget = new THREE.Vector3(0, 0, 0);

  // Spherical coordinates around target
  private azimuth = 0.06;
  private targetAzimuth = 0.06;
  private polar = 0.62;
  private targetPolar = 0.62;
  private radius = 42;
  private targetRadius = 42;

  private currentTarget = new THREE.Vector3(0, 0, 0);
  private desiredTarget = new THREE.Vector3(0, 0, 0);

  // Pointer / touch tracking
  private pointers = new Map<number, { x: number; y: number }>();
  private lastPinchDist = 0;
  private isDragging = false;
  private dragMoved = false;

  private readonly minPolar = 0.16;
  private readonly maxPolar = 1.28;
  private readonly minRadius = 12;
  private readonly maxRadius = 96;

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

    this.computeFramingForMode('overview', true);
  }

  /**
   * Dynamically computes ideal distance, FOV, angle, and vertical safe-zone offset
   * so the complete 40-tile board is visible without cropping on both portrait mobile
   * and landscape desktop viewports.
   */
  public computeFramingForMode(mode: CameraMode, immediate = false): void {
    this.mode = mode;
    const aspect = Math.max(this.camera.aspect || 1, 0.32);
    const isPortrait = aspect < 0.85;

    // Slightly wider vertical FOV on portrait phones keeps perspective natural and crisp
    const nextFov = isPortrait ? 52 : 42;
    if (Math.abs(this.camera.fov - nextFov) > 0.1) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }

    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const tanHalfV = Math.tan(vFovRad / 2);
    const tanHalfH = tanHalfV * aspect;
    const halfBoard = 11.7; // Includes board outer border & corner arches

    if (mode === 'overview') {
      const az = isPortrait ? 0.04 : 0.36;
      const pol = isPortrait ? 0.56 : 0.78;
      const spanFactor = Math.abs(Math.cos(az)) + Math.abs(Math.sin(az));
      const projHalfW = halfBoard * spanFactor;
      const projHalfV = halfBoard * spanFactor * Math.cos(pol) + 1.8;

      // Account for front edge being closer to the camera than the board center
      const frontDepthOffset = halfBoard * Math.sin(pol);
      const distH = projHalfW / (tanHalfH * 0.94) + frontDepthOffset;
      const distV = projHalfV / (tanHalfV * (isPortrait ? 0.64 : 0.72)) + frontDepthOffset;

      this.targetAzimuth = az;
      this.targetPolar = pol;
      this.targetRadius = THREE.MathUtils.clamp(Math.max(distH, distV), this.minRadius, this.maxRadius);
      // Shift look target slightly south so the board centers cleanly above the bottom dock
      this.desiredTarget.set(0, 0, isPortrait ? 2.1 : 1.0);
    } else if (mode === 'top') {
      const az = 0;
      const pol = 0.16;
      const frontDepthOffset = halfBoard * Math.sin(pol);
      const distH = halfBoard / (tanHalfH * 0.94) + frontDepthOffset;
      const distV = halfBoard / (tanHalfV * (isPortrait ? 0.66 : 0.76)) + frontDepthOffset;

      this.targetAzimuth = az;
      this.targetPolar = pol;
      this.targetRadius = THREE.MathUtils.clamp(Math.max(distH, distV), this.minRadius, this.maxRadius);
      this.desiredTarget.set(0, 0, isPortrait ? 1.8 : 0.6);
    } else {
      // Follow mode: closer, but still comfortable on mobile
      this.desiredTarget.copy(this.followTarget);
      this.targetPolar = isPortrait ? 0.76 : 0.82;
      this.targetRadius = isPortrait ? 26 : 19;
    }

    if (immediate) {
      this.applyImmediate();
    }
  }

  public onViewportResize(): void {
    if (this.mode === 'overview' || this.mode === 'top') {
      this.computeFramingForMode(this.mode, false);
    }
  }

  public setMode(mode: CameraMode): void {
    this.computeFramingForMode(mode, false);
  }

  public setFollowTarget(pos: THREE.Vector3): void {
    this.followTarget.copy(pos);
    if (this.mode === 'follow') {
      this.desiredTarget.copy(pos);
    }
  }

  public focusOn(target: THREE.Vector3, radius = 18): void {
    const isPortrait = (this.camera.aspect || 1) < 0.85;
    this.desiredTarget.copy(target);
    this.targetRadius = THREE.MathUtils.clamp(isPortrait ? Math.max(radius, 24) : radius, this.minRadius, this.maxRadius);
    if (this.mode === 'top') {
      this.targetPolar = 0.52;
    }
  }

  public wasDragging(): boolean {
    return this.dragMoved;
  }

  private onWheel(e: WheelEvent): void {
    e.preventDefault();
    this.targetRadius = THREE.MathUtils.clamp(
      this.targetRadius + e.deltaY * 0.03,
      this.minRadius,
      this.maxRadius,
    );
  }

  private onPointerDown(e: PointerEvent): void {
    // Only capture gestures directly on the 3D canvas, never over HUD buttons
    if (e.target !== this.domElement) return;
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
      if (Math.abs(dx) + Math.abs(dy) > 4) {
        this.dragMoved = true;
      }
      this.targetAzimuth -= dx * 0.006;
      this.targetPolar = THREE.MathUtils.clamp(
        this.targetPolar - dy * 0.005,
        this.minPolar,
        this.maxPolar,
      );
    } else if (this.pointers.size === 2) {
      this.dragMoved = true;
      const dist = this.getPinchDist();
      if (this.lastPinchDist > 0) {
        const delta = this.lastPinchDist - dist;
        this.targetRadius = THREE.MathUtils.clamp(
          this.targetRadius + delta * 0.08,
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
