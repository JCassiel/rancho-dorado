import { BOARD_LAYOUT } from './layout';
import * as THREE from 'three';

export type CameraMode = 'trail' | 'follow' | 'overview' | 'top';

export interface OrbitCameraOptions {
  onAutoFollowChange?: (following: boolean) => void;
}

export interface FollowFrameResult {
  targetX: number;
  targetZ: number;
  radius: number;
}

export const CAMERA_BOUNDS = {
  panLimit: 30,
  followTargetLimit: 26.5,
  minRadius: 11.5,
  maxRadius: 240,
  minPolar: 0.16,
  maxPolar: 1.04,
} as const;

/**
 * Pure framing helper: smoothly frames active player (+ optional destination tile)
 * within board bounds without ever pushing the camera off-board.
 */
export function computeFollowFrame(
  playerPos: { x: number; z: number },
  destinationPos: { x: number; z: number } | null | undefined,
  preferredRadius: number,
): FollowFrameResult {
  const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

  if (destinationPos) {
    const dist = Math.hypot(destinationPos.x - playerPos.x, destinationPos.z - playerPos.z);
    const tx = playerPos.x * 0.62 + destinationPos.x * 0.38;
    const tz = playerPos.z * 0.62 + destinationPos.z * 0.38;
    const radius = clamp(preferredRadius + Math.min(dist * 0.72, 11), CAMERA_BOUNDS.minRadius, 34);
    return {
      targetX: clamp(tx, -CAMERA_BOUNDS.followTargetLimit, CAMERA_BOUNDS.followTargetLimit),
      targetZ: clamp(tz, -CAMERA_BOUNDS.followTargetLimit, CAMERA_BOUNDS.followTargetLimit),
      radius,
    };
  }

  // Idle follow: gently bias slightly inward so neighboring cards & inner context stay visible
  const tx = playerPos.x * .975;
  const tz = playerPos.z * .975;
  return {
    targetX: clamp(tx, -CAMERA_BOUNDS.followTargetLimit, CAMERA_BOUNDS.followTargetLimit),
    targetZ: clamp(tz, -CAMERA_BOUNDS.followTargetLimit, CAMERA_BOUNDS.followTargetLimit),
    radius: clamp(preferredRadius, CAMERA_BOUNDS.minRadius, CAMERA_BOUNDS.maxRadius),
  };
}

export class OrbitCameraController {
  public readonly camera: THREE.PerspectiveCamera;
  private domElement: HTMLElement;
  private onAutoFollowChange?: (following: boolean) => void;

  private mode: CameraMode = 'follow';
  private autoFollow = true;
  private followTarget = new THREE.Vector3(13.28, 0, 13.28);
  private preferredFollowRadius = 21.0;

  // Spherical coordinates around target
  private azimuth = 0;
  private targetAzimuth = 0;
  private polar = 0.36;
  private targetPolar = 0.36;
  private radius = 21.0;
  private targetRadius = 21.0;

  private currentTarget = new THREE.Vector3(10.8, 0, 10.8);
  private desiredTarget = new THREE.Vector3(10.8, 0, 10.8);

  // Pointer / touch tracking
  private pointers = new Map<number, { x: number; y: number }>();
  private lastPinchDist = 0;
  private lastPinchAngle = 0;
  private lastMid = { x: 0, y: 0 };
  private twistActive = false;
  private isDragging = false;
  private isRotatingDrag = false;
  private dragMoved = false;
  private totalDragDist = 0;
  private isUserInteracting = false;

  private onWheelBound: (e: WheelEvent) => void;
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerUpBound: (e: PointerEvent) => void;
  private onContextMenuBound: (e: MouseEvent) => void;

  constructor(camera: THREE.PerspectiveCamera, domElement: HTMLElement, opts: OrbitCameraOptions = {}) {
    this.camera = camera;
    this.domElement = domElement;
    this.onAutoFollowChange = opts.onAutoFollowChange;

    this.onWheelBound = this.onWheel.bind(this);
    this.onPointerDownBound = this.onPointerDown.bind(this);
    this.onPointerMoveBound = this.onPointerMove.bind(this);
    this.onPointerUpBound = this.onPointerUp.bind(this);
    this.onContextMenuBound = (e: MouseEvent) => e.preventDefault();

    domElement.addEventListener('wheel', this.onWheelBound, { passive: false });
    domElement.addEventListener('pointerdown', this.onPointerDownBound);
    domElement.addEventListener('contextmenu', this.onContextMenuBound);
    window.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    window.addEventListener('pointercancel', this.onPointerUpBound);

    this.syncDefaultFollowProfile();
    this.enableFollow(true);
  }

  private isPortrait(): boolean {
    return (this.camera.aspect || 1) < 0.85;
  }

  private syncDefaultFollowProfile(): void {
    const portrait = this.isPortrait();
    const nextFov = portrait ? 44 : 42;
    if (Math.abs(this.camera.fov - nextFov) > 0.1) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }
    this.preferredFollowRadius = portrait ? 28 : 27;
  }

  private setAutoFollowState(next: boolean): void {
    if (this.autoFollow === next) return;
    this.autoFollow = next;
    this.onAutoFollowChange?.(next);
  }

  public isAutoFollowing(): boolean {
    return this.autoFollow;
  }

  public getMode(): CameraMode {
    return this.mode;
  }

  public disableAutoFollow(): void {
    if(this.mode==='trail') this.enableFollow();
    this.setAutoFollowState(false);
  }

  /**
   * Computes comfortable framing for overview, top, or follow mode.
   */
  public computeFramingForMode(mode: CameraMode, immediate = false): void {
    this.mode = mode;
    const aspect = Math.max(this.camera.aspect || 1, 0.32);
    const portrait = aspect < 0.85;
    const nextFov = portrait ? 44 : 42;
    if (Math.abs(this.camera.fov - nextFov) > 0.1) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }

    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const tanHalfV = Math.tan(vFovRad / 2);
    if (mode === 'trail') {
      this.setAutoFollowState(true);
      return;
    }
    if (mode === 'overview' || mode === 'top') {
      this.setAutoFollowState(false);
      // Fit the whole 11 × 11 grid using ONE scale in CSS pixels. Snap the
      // pitch and origin so thin dividers don't alternate in width on mobile.
      const height = this.domElement.clientHeight || 844;
      const width = this.domElement.clientWidth || height * aspect;
      const count = BOARD_LAYOUT.edge + 1;
      const sidePanel = window.matchMedia?.('(min-width:1024px) and (min-height:640px)').matches;
      const available = Math.min(width - 5, sidePanel ? height - 16 : height * (portrait ? .64 : .62));
      const pitch = Math.max(1, Math.floor(available / count));
      const scale = pitch / BOARD_LAYOUT.step;
      const half = pitch * count / 2;
      const left = Math.round(width / 2 - half);
      const top = Math.round(height * (sidePanel ? .5 : portrait ? .465 : .414) - half);
      this.targetAzimuth = 0;
      this.targetPolar = 0;
      this.targetRadius = height / (2 * tanHalfV * scale);
      this.desiredTarget.set((width / 2 - left - half) / scale, BOARD_LAYOUT.top,
        (height / 2 - top - half) / scale);
    } else {
      this.enableFollow(immediate);
      return;
    }

    if (immediate) {
      this.applyImmediate();
    }
  }

  public enableFollow(immediate = false): void {
    this.mode = 'follow';
    this.setAutoFollowState(true);
    this.syncDefaultFollowProfile();
    this.targetAzimuth = 0;
    this.targetPolar = this.isPortrait() ? 0.49 : 0.52;
    this.setFollowFraming(this.followTarget);
    if (immediate) {
      this.applyImmediate();
    }
  }

  public setFollowFraming(
    playerPos: THREE.Vector3,
    destinationPos?: THREE.Vector3 | null,
    immediate = false,
  ): void {
    this.followTarget.copy(playerPos);
    if (this.mode === 'trail') return;
    // NEVER fight the player when auto-follow is paused or they are touching/dragging
    if (!this.autoFollow || this.isUserInteracting) return;

    const frame = computeFollowFrame(playerPos, destinationPos, this.preferredFollowRadius);
    const portraitSouthOffset = 2.1;
    this.desiredTarget.set(
      frame.targetX,
      0,
      THREE.MathUtils.clamp(frame.targetZ + portraitSouthOffset, -CAMERA_BOUNDS.panLimit, CAMERA_BOUNDS.panLimit),
    );
    this.targetRadius = frame.radius;
    if (immediate) {
      this.applyImmediate();
    }
  }

  private trailOffset = 0;
  private trailDistance = 21.5;
  public trail(position: THREE.Vector3, heading: number, immediate: boolean, landing: boolean) {
    // Keep camera oriented from the front/south so tiles are always readable upright.
    const portrait = this.isPortrait();
    const baseAzimuth = Math.sin(heading) * 0.22;
    const clampedOffset = THREE.MathUtils.clamp(this.trailOffset, -0.45, 0.45);
    const desiredAz = THREE.MathUtils.clamp(baseAzimuth + clampedOffset, -0.55, 0.55);
    const diff = desiredAz - this.azimuth;
    this.targetAzimuth = this.azimuth + Math.atan2(Math.sin(diff), Math.cos(diff));
    this.targetPolar = landing ? 0.56 : 0.68;
    this.targetRadius = (portrait ? this.trailDistance + 2.5 : this.trailDistance) + (landing ? 2 : 0);
    const ahead = landing ? 0 : 1.15;
    this.desiredTarget.set(
      THREE.MathUtils.clamp(position.x + Math.sin(heading) * ahead, -CAMERA_BOUNDS.followTargetLimit, CAMERA_BOUNDS.followTargetLimit),
      0.35,
      THREE.MathUtils.clamp(position.z + Math.cos(heading) * ahead + (portrait ? 1.4 : 0.8), -CAMERA_BOUNDS.followTargetLimit, CAMERA_BOUNDS.followTargetLimit),
    );
    if (immediate) this.applyImmediate();
  }

  public triggerFocusZoom(pos: THREE.Vector3, factor = 0.86): void {
    if (this.mode === 'overview' || this.mode === 'top') return;
    if (this.mode === 'trail') {
      this.trailDistance = Math.max(9.5, Math.min(this.trailDistance, 11.4));
      return;
    }
    this.desiredTarget.set(
      THREE.MathUtils.clamp(pos.x * 0.96, -CAMERA_BOUNDS.panLimit, CAMERA_BOUNDS.panLimit),
      0,
      THREE.MathUtils.clamp(pos.z * 0.96 + 1.8, -CAMERA_BOUNDS.panLimit, CAMERA_BOUNDS.panLimit),
    );
    this.targetRadius = THREE.MathUtils.clamp(this.preferredFollowRadius * factor, CAMERA_BOUNDS.minRadius, 32);
  }

  public zoomIn(): void {
    if(this.mode==="trail"){ this.trailDistance=Math.max(14,this.trailDistance-1.2); return; }
    this.targetRadius = THREE.MathUtils.clamp(
      this.targetRadius * 0.78,
      CAMERA_BOUNDS.minRadius,
      CAMERA_BOUNDS.maxRadius,
    );
    if (this.autoFollow) {
      this.preferredFollowRadius = THREE.MathUtils.clamp(
        this.targetRadius,
        CAMERA_BOUNDS.minRadius,
        34,
      );
    }
  }

  public zoomOut(): void {
    if(this.mode==="trail"){ this.trailDistance=Math.min(32,this.trailDistance+1.2); return; }
    this.targetRadius = THREE.MathUtils.clamp(
      this.targetRadius * 1.26,
      CAMERA_BOUNDS.minRadius,
      CAMERA_BOUNDS.maxRadius,
    );
    if (this.autoFollow) {
      this.preferredFollowRadius = THREE.MathUtils.clamp(
        this.targetRadius,
        CAMERA_BOUNDS.minRadius,
        34,
      );
    }
  }

  public rotateStep(deltaRad = Math.PI / 2): void {
    if(this.mode==='trail'){ this.trailOffset=(this.trailOffset+deltaRad)%(2*Math.PI); return; }
    this.disableAutoFollow(); this.idleTime=0; this.targetAzimuth += deltaRad;
  }



  public resetCenter(): void {
    this.trailOffset=0; this.trailDistance=21.5;
    this.computeFramingForMode('overview', false);
  }

  public onViewportResize(): void {
    this.syncDefaultFollowProfile();
    if(this.autoFollow)this.setFollowFraming(this.followTarget);
    if (this.mode === 'overview' || this.mode === 'top') {
      this.computeFramingForMode(this.mode, false);
    }
  }

  public setMode(mode: CameraMode): void {
    if (mode === 'trail' && this.mode !== mode) this.trailOffset = 0;
    if (mode === 'follow') {
      this.enableFollow(false);
    } else {
      this.computeFramingForMode(mode, false);
    }
  }

  public focusOn(target: THREE.Vector3, radius = 19): void {
    this.disableAutoFollow();
    const portrait = this.isPortrait();
    this.desiredTarget.set(
      THREE.MathUtils.clamp(target.x, -CAMERA_BOUNDS.panLimit, CAMERA_BOUNDS.panLimit),
      0,
      THREE.MathUtils.clamp(target.z, -CAMERA_BOUNDS.panLimit, CAMERA_BOUNDS.panLimit),
    );
    this.targetRadius = THREE.MathUtils.clamp(
      portrait ? Math.max(radius, 20) : radius,
      CAMERA_BOUNDS.minRadius,
      CAMERA_BOUNDS.maxRadius,
    );
  }

  public wasDragging(): boolean {
    return this.dragMoved;
  }

  private panByScreenDelta(dx: number, dy: number): void {
    const vpHeight = Math.max(this.domElement.clientHeight || window.innerHeight || 600, 200);
    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    // Scale screen pixels to world tabletop units matching current zoom distance
    const worldPerPixel = (2 * this.targetRadius * Math.tan(vFovRad / 2)) / vpHeight;

    // Ground-projected camera right & forward axes
    const rightX = Math.cos(this.azimuth);
    const rightZ = -Math.sin(this.azimuth);
    const forwardX = -Math.sin(this.azimuth);
    const forwardZ = -Math.cos(this.azimuth);

    const panScale = worldPerPixel * 1.15;
    const shiftRight = -dx * panScale;
    const shiftForward = dy * panScale;

    this.desiredTarget.x = THREE.MathUtils.clamp(
      this.desiredTarget.x + rightX * shiftRight + forwardX * shiftForward,
      -CAMERA_BOUNDS.panLimit,
      CAMERA_BOUNDS.panLimit,
    );
    this.desiredTarget.z = THREE.MathUtils.clamp(
      this.desiredTarget.z + rightZ * shiftRight + forwardZ * shiftForward,
      -CAMERA_BOUNDS.panLimit,
      CAMERA_BOUNDS.panLimit,
    );
  }

  private onWheel(e: WheelEvent): void {
    e.preventDefault();
    if(this.mode==='trail') return e.deltaY>0 ? this.zoomOut() : this.zoomIn();
    this.targetRadius = THREE.MathUtils.clamp(
      this.targetRadius + e.deltaY * 0.032,
      CAMERA_BOUNDS.minRadius,
      CAMERA_BOUNDS.maxRadius,
    );
    if (this.autoFollow) {
      this.preferredFollowRadius = THREE.MathUtils.clamp(
        this.targetRadius,
        CAMERA_BOUNDS.minRadius,
        34,
      );
    }
  }

  private onPointerDown(e: PointerEvent): void {
    // Only capture gestures directly on the 3D canvas, never over HUD buttons
    if (e.target !== this.domElement) return;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.isUserInteracting = true;

    if (this.pointers.size === 1) {
      this.isDragging = true;
      this.isRotatingDrag = e.button === 2 || e.shiftKey;
      this.dragMoved = false;
      this.totalDragDist = 0;
    } else if (this.pointers.size === 2) {
      this.isDragging = false;
      this.isRotatingDrag = false;
      this.dragMoved = true;
      this.lastPinchDist = this.getPinchDist();
      this.lastPinchAngle = this.getPinchAngle();
      this.lastMid = this.getPinchMidpoint();
      this.twistActive = false;
    }
  }

  private onPointerMove(e: PointerEvent): void {
    const prev = this.pointers.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.pointers.size === 1 && this.isDragging) {
      this.totalDragDist += Math.hypot(dx, dy);
      if (this.totalDragDist > 6) {
        this.dragMoved = true;
        if (this.mode === 'trail') {
          this.trailOffset -= dx * .007;
          return;
        }
        this.disableAutoFollow();
      }
      if (!this.dragMoved) return;

      if (this.isRotatingDrag) {
        // Desktop right-click or Shift+drag rotates smoothly
        this.targetAzimuth -= dx * 0.007;
        this.targetPolar = THREE.MathUtils.clamp(
          this.targetPolar - dy * 0.005,
          CAMERA_BOUNDS.minPolar,
          CAMERA_BOUNDS.maxPolar,
        );
      } else {
        // Intuitive 1-finger / left-drag PAN across the board
        this.panByScreenDelta(dx, dy);
      }
    } else if (this.pointers.size === 2) {
      this.dragMoved = true;
      const dist = this.getPinchDist();
      const angle = this.getPinchAngle();
      const mid = this.getPinchMidpoint();

      if (this.mode === 'trail') {
        if (dist > 0 && this.lastPinchDist > 0)
          this.trailDistance = THREE.MathUtils.clamp(this.trailDistance * this.lastPinchDist / dist, 9, 20);
        this.trailOffset -= angle - this.lastPinchAngle;
        this.lastPinchDist = dist;
        this.lastPinchAngle = angle;
        return;
      }
      this.disableAutoFollow();

      // Pinch to zoom
      if (this.lastPinchDist > 0 && dist > 0) {
        const distRatio = this.lastPinchDist / dist;
        this.targetRadius = THREE.MathUtils.clamp(
          this.targetRadius * distRatio,
          CAMERA_BOUNDS.minRadius,
          CAMERA_BOUNDS.maxRadius,
        );
      }

      // 2-finger midpoint pan
      const mdx = mid.x - this.lastMid.x;
      const mdy = mid.y - this.lastMid.y;
      if (Math.abs(mdx) + Math.abs(mdy) > 0.2) {
        this.panByScreenDelta(mdx, mdy);
      }

      // 2-finger twist to rotate (with deadzone so pure pinches stay aligned)
      let dAngle = angle - this.lastPinchAngle;
      while (dAngle > Math.PI) dAngle -= Math.PI * 2;
      while (dAngle < -Math.PI) dAngle += Math.PI * 2;
      if (!this.twistActive && Math.abs(dAngle) > 0.06) {
        this.twistActive = true;
      }
      if (this.twistActive) {
        this.targetAzimuth -= dAngle;
        this.lastPinchAngle = angle;
      }

      this.lastPinchDist = dist;
      this.lastMid = mid;
    }
  }

  private onPointerUp(e: PointerEvent): void {
    this.pointers.delete(e.pointerId);
    if (this.pointers.size < 2) {
      this.lastPinchDist = 0;
      this.twistActive = false;
    }
    if (this.pointers.size === 1) {
      this.isDragging = true;
      this.isRotatingDrag = false;
    }
    if (this.pointers.size === 0) {
      this.isDragging = false;
      this.isRotatingDrag = false;
      this.isUserInteracting = false;
    }
  }

  private getPinchDist(): number {
    const vals = Array.from(this.pointers.values());
    if (vals.length < 2) return 0;
    return Math.hypot(vals[0].x - vals[1].x, vals[0].y - vals[1].y);
  }

  private getPinchAngle(): number {
    const vals = Array.from(this.pointers.values());
    if (vals.length < 2) return 0;
    return Math.atan2(vals[1].y - vals[0].y, vals[1].x - vals[0].x);
  }

  private getPinchMidpoint(): { x: number; y: number } {
    const vals = Array.from(this.pointers.values());
    if (vals.length < 2) return { x: 0, y: 0 };
    return {
      x: (vals[0].x + vals[1].x) * 0.5,
      y: (vals[0].y + vals[1].y) * 0.5,
    };
  }

  // Two low-pass stages give starts and stops a gentle ramp, even on slow devices.
  private aim = new THREE.Vector3();
  private orbit = new THREE.Vector3();
  private applyImmediate(): void {
    this.aim.copy(this.desiredTarget);
    this.orbit.set(this.targetAzimuth,this.targetPolar,this.targetRadius);
    this.azimuth = this.targetAzimuth;
    this.polar = this.targetPolar;
    this.radius = this.targetRadius;
    this.currentTarget.copy(this.desiredTarget);
    this.syncCamera();
  }

  private idleTime=0;
  public update(dt: number, reduced = false): void {
    this.idleTime = 0;

    if (reduced) return this.applyImmediate();
    const k = 1 - Math.exp(-dt * (this.isUserInteracting ? 32 : 13));
    const follow = 1 - Math.exp(-dt * (this.mode==='trail' ? 26 : 17));
    const angle = this.targetAzimuth - this.orbit.x;
    this.orbit.x += Math.atan2(Math.sin(angle),Math.cos(angle))*k;
    this.orbit.y += (this.targetPolar-this.orbit.y)*k;
    this.orbit.z += (this.targetRadius-this.orbit.z)*k;
    this.azimuth += (this.orbit.x-this.azimuth)*k;
    this.polar += (this.orbit.y-this.polar)*k;
    this.radius += (this.orbit.z-this.radius)*k;
    this.aim.lerp(this.desiredTarget,follow);
    this.currentTarget.lerp(this.aim,follow);
    this.syncCamera();
  }

  private syncCamera(): void {
    const sinP = Math.sin(this.polar);
    const x = this.currentTarget.x + this.radius * sinP * Math.sin(this.azimuth);
    const y = this.currentTarget.y + this.radius * Math.cos(this.polar);
    const z = this.currentTarget.z + this.radius * sinP * Math.cos(this.azimuth);
    this.camera.position.set(x, y, z);
    // lookAt perturbs the direction at the pole when up and view are parallel.
    this.camera.rotation.set(this.polar - Math.PI / 2, this.azimuth, 0, 'YXZ');
  }

  public dispose(): void {
    this.domElement.removeEventListener('wheel', this.onWheelBound);
    this.domElement.removeEventListener('pointerdown', this.onPointerDownBound);
    this.domElement.removeEventListener('contextmenu', this.onContextMenuBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    window.removeEventListener('pointercancel', this.onPointerUpBound);
  }
}
