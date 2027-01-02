import * as THREE from 'three';
import { tilesFor } from '../../shared/board';
import type { MapId } from '../../shared/types';
import { RanchEnvironment } from './environment';
import { BOARD_LAYOUT, footprint } from './layout';
import { PropertyVisualizer, createSpecialTileProp } from './propertyMeshes';
import { createTileTexture, createWoodGrainTexture, type TileCardVisualState } from './textures';
import { VillageCenter } from './villagers';
import { getPawnAnchorPos, getTileOrientation, getTileWorldPos, tileGeometry } from './world';

interface PreviewWorldScene {
  map: MapId;
  scene: THREE.Scene;
  environment: RanchEnvironment;
  village: VillageCenter;
  propertyVisuals: PropertyVisualizer[];
  tileTextures: THREE.CanvasTexture[];
  woodBaseTex: THREE.CanvasTexture;
  woodSideTex: THREE.CanvasTexture;
}

const MAP_BG_HEX: Record<MapId, string> = {
  valle: '#EEDDBB',
  mexico: '#F2C9A2',
  costa: '#B4E8F2',
  sierra: '#CFE4F5',
  desierto: '#FCE2B5',
};

const MAP_HEMI_GROUND: Record<MapId, string> = {
  valle: '#7FA860',
  mexico: '#C47E52',
  costa: '#2A9AA8',
  sierra: '#4B6F63',
  desierto: '#C48A45',
};

/**
 * Reusable live 3D turntable preview for Valle del Agave, Barrio del Comal, and Puerto Brisa.
 * Uses a single WebGLRenderer and lazily caches each map's real 3D scene (board tiles,
 * RanchEnvironment, PropertyVisualizer, VillageCenter with animated NPCs) so switching
 * maps on hover/click/arrows is instantaneous with a smooth orbital swoop.
 */
export class MapPreview3D {
  public readonly canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer | null = null;
  private camera = new THREE.PerspectiveCamera(40, 16 / 10, 0.5, 320);
  private cache = new Map<MapId, PreviewWorldScene>();
  private _currentMap: MapId = 'valle';
  private maxAnisotropy = 4;

  private orbitYaw = 0.62;
  private targetYawOffset = 0;
  private parallaxX = 0;
  private parallaxY = 0;
  private swoopT = 1; // 0 -> 1 eases in from offset hero angle after map switch
  private swoopFromYaw = 0.25;
  private swoopFromHeight = 29;
  private swoopFromRadius = 40;
  private dragVelocity = 0;
  private dragging = false;
  private lastX = 0;
  private elapsed = 0;
  private lastTime = 0;
  private rafId = 0;
  private reducedMotion = false;
  private disposed = false;

  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerUpBound: () => void;

  constructor(initialMap: MapId = 'valle', width = 640, height = 420) {
    this._currentMap = initialMap;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'preview-map-3d-canvas';
    this.canvas.width = width;
    this.canvas.height = height;
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', 'Vista previa 3D en vivo del tablero. Arrastra para girar.');

    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        alpha: false,
        antialias: true,
        powerPreference: 'high-performance',
      });
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.08;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      this.renderer.setSize(width, height, false);
      this.maxAnisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy?.() || 4);
    } catch {
      this.renderer = null;
    }

    this.camera.aspect = Math.max(width, 1) / Math.max(height, 1);
    this.camera.updateProjectionMatrix();

    this.onPointerDownBound = (e: PointerEvent) => {
      this.dragging = true;
      this.lastX = e.clientX;
      this.dragVelocity = 0;
      this.canvas.setPointerCapture?.(e.pointerId);
    };
    this.onPointerMoveBound = (e: PointerEvent) => {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        this.parallaxX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
        this.parallaxY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      }
      if (!this.dragging) return;
      const dx = e.clientX - this.lastX;
      this.lastX = e.clientX;
      const delta = dx * 0.009;
      this.orbitYaw -= delta;
      this.dragVelocity = -delta * 20;
    };
    this.onPointerUpBound = () => {
      this.dragging = false;
    };

    this.canvas.addEventListener('pointerdown', this.onPointerDownBound);
    this.canvas.addEventListener('pointermove', this.onPointerMoveBound);
    this.canvas.addEventListener('pointerup', this.onPointerUpBound);
    this.canvas.addEventListener('pointercancel', this.onPointerUpBound);

    if (this.renderer) {
      this.ensureScene(initialMap);
      this.updateCamera(0);
      this.renderNow();
      this.lastTime = performance.now();
      this.animate(this.lastTime);
    }
  }

  public get supported(): boolean {
    return this.renderer !== null;
  }

  public get currentMap(): MapId {
    return this._currentMap;
  }

  public setReducedMotion(val: boolean): void {
    this.reducedMotion = val;
  }

  public resize(width: number, height: number): void {
    if (this.disposed || !this.renderer) return;
    const w = Math.max(120, Math.round(width));
    const h = Math.max(100, Math.round(height));
    if (this.canvas.width === w && this.canvas.height === h) return;
    this.canvas.width = w;
    this.canvas.height = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.updateCamera(0);
    this.renderNow();
  }

  public setMap(map: MapId): void {
    if (this.disposed) return;
    const changed = map !== this._currentMap;
    this._currentMap = map;
    if (!this.renderer) return;
    this.ensureScene(map);
    if (changed && !this.reducedMotion) {
      this.swoopT = 0;
      this.swoopFromYaw = this.orbitYaw - 0.36;
      const isPortrait = this.camera.aspect < 0.9;
      this.swoopFromHeight = isPortrait ? 34 : 26;
      this.swoopFromRadius = isPortrait ? 48 : 38;
    } else if (changed) {
      this.swoopT = 1;
      this.orbitYaw = 0.62;
    }
    this.updateCamera(0);
    this.renderNow();
  }

  public nudgeYaw(delta: number): void {
    this.targetYawOffset += delta;
  }

  private ensureScene(map: MapId): PreviewWorldScene {
    const existing = this.cache.get(map);
    if (existing) return existing;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(MAP_BG_HEX[map]);

    const hemi = new THREE.HemisphereLight('#FFFBF0', MAP_HEMI_GROUND[map], 1.55);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight('#FFF0D4', 1.45);
    sun.position.set(22, 42, 24);
    scene.add(sun);

    const fill = new THREE.DirectionalLight('#C8E4FF', 0.42);
    fill.position.set(-20, 18, -18);
    scene.add(fill);

    const woodBaseTex = createWoodGrainTexture('#683B1E', '#3A1F0E');
    const woodSideTex = createWoodGrainTexture('#A16E40', '#633C1F');
    const frameBaseMat = new THREE.MeshStandardMaterial({ map: woodBaseTex, color: '#ffffff', roughness: 0.78 });
    const frameTrimMat = new THREE.MeshStandardMaterial({ map: woodSideTex, color: '#f0d8bd', roughness: 0.68 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#E8B84B', roughness: 0.32, metalness: 0.62 });

    const basePlinth = new THREE.Mesh(
      new THREE.BoxGeometry(BOARD_LAYOUT.span + 2.2, 0.76, BOARD_LAYOUT.span + 2.2),
      frameBaseMat,
    );
    basePlinth.position.y = -0.56;
    scene.add(basePlinth);

    const trimPlinth = new THREE.Mesh(
      new THREE.BoxGeometry(BOARD_LAYOUT.span + 1.0, 0.34, BOARD_LAYOUT.span + 1.0),
      frameTrimMat,
    );
    trimPlinth.position.y = -0.08;
    scene.add(trimPlinth);

    const studGeo = new THREE.CylinderGeometry(0.42, 0.48, 0.24, 12);
    const studOffset = BOARD_LAYOUT.span / 2 + 0.68;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const stud = new THREE.Mesh(studGeo, brassMat);
        stud.position.set(sx * studOffset, 0.08, sz * studOffset);
        scene.add(stud);
      }
    }

    const environment = new RanchEnvironment(scene, map);
    scene.add(environment.group);

    const sideMat = new THREE.MeshStandardMaterial({ map: woodSideTex, color: '#f0d8be', roughness: 0.84 });
    const tileTextures: THREE.CanvasTexture[] = [];
    const propertyVisuals: PropertyVisualizer[] = [];

    for (const tile of tilesFor(map)) {
      const orientation = getTileOrientation(tile.id);
      const isHoriz = orientation === 'horizontal-left' || orientation === 'horizontal-right';
      const { w, d } = footprint(tile.id);
      const h = BOARD_LAYOUT.thickness;

      const visual: TileCardVisualState = {
        ownerName: null,
        ownerColor: null,
        ownerSymbol: null,
        level: 0,
        mortgaged: false,
        colorblind: false,
        orientation,
        highlighted: 'none',
      };
      const tex = createTileTexture(tile, visual, this.maxAnisotropy);
      tileTextures.push(tex);

      const topMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.78, fog: false });
      const mesh = new THREE.Mesh(tileGeometry(w, h, d), [sideMat, topMat]);
      const pos = getTileWorldPos(tile.id);
      mesh.position.set(pos.x, getPawnAnchorPos(tile.id).y - h / 2, pos.z);
      scene.add(mesh);

      if (tile.price != null) {
        const pv = new PropertyVisualizer(tile.id, map === 'mexico' ? tile.name : undefined);
        pv.group.position.set(isHoriz ? (orientation === 'horizontal-left' ? -w * 0.27 : w * 0.27) : 0, h / 2, -d * 0.26);
        pv.group.scale.setScalar(isHoriz ? 0.92 : 1.04);
        // Showcase a few lively built properties in the preview diorama
        if (tile.id % 5 === 1 || tile.id === 39) pv.updateState(tile.id === 39 ? 3 : 2, false, '#E8A328', null, null, false, false);
        else if (tile.id % 7 === 3) pv.updateState(1, false, '#3F8B4F', null, null, false, false);
        mesh.add(pv.group);
        propertyVisuals.push(pv);
      } else {
        const special = createSpecialTileProp(tile.id, tile.type, map === 'mexico');
        if (special) {
          special.position.y = h / 2;
          if (tile.id % 10 !== 0) {
            special.position.set(isHoriz ? (orientation === 'horizontal-left' ? -w * 0.3 : w * 0.3) : 0, h / 2, -d * 0.3);
            special.scale.setScalar(0.86);
          } else {
            special.scale.setScalar(0.95);
          }
          mesh.add(special);
        }
      }
    }

    const village = new VillageCenter(this.maxAnisotropy, map);
    village.group.scale.setScalar((BOARD_LAYOUT.plaza / 22.1) * 0.84);
    scene.add(village.group);

    const entry: PreviewWorldScene = {
      map,
      scene,
      environment,
      village,
      propertyVisuals,
      tileTextures,
      woodBaseTex,
      woodSideTex,
    };
    this.cache.set(map, entry);
    return entry;
  }

  private updateCamera(dt: number): void {
    if (!this.dragging) {
      if (Math.abs(this.dragVelocity) > 0.01) {
        this.orbitYaw += this.dragVelocity * dt;
        this.dragVelocity *= Math.exp(-dt * 4.5);
      } else if (!this.reducedMotion) {
        this.orbitYaw += dt * 0.14;
      }
    }
    if (Math.abs(this.targetYawOffset) > 0.001) {
      const step = this.targetYawOffset * Math.min(1, dt * 8);
      this.orbitYaw += step;
      this.targetYawOffset -= step;
    }

    const isPortrait = this.camera.aspect < 0.9;
    const baseRadius = isPortrait ? 43 : 33;
    const baseHeight = isPortrait ? 29 : 20.5;

    let radius = baseRadius;
    let height = baseHeight;
    let yaw = this.orbitYaw + (this.reducedMotion ? 0 : this.parallaxX * 0.08);
    if (!this.reducedMotion) height += this.parallaxY * -0.9;

    if (this.swoopT < 1) {
      this.swoopT = Math.min(1, this.swoopT + dt * 2.1);
      const ease = 1 - Math.pow(1 - this.swoopT, 3);
      yaw = THREE.MathUtils.lerp(this.swoopFromYaw, yaw, ease);
      radius = THREE.MathUtils.lerp(this.swoopFromRadius, radius, ease);
      height = THREE.MathUtils.lerp(this.swoopFromHeight, height, ease);
    }

    this.camera.position.set(Math.sin(yaw) * radius, height, Math.cos(yaw) * radius);
    this.camera.lookAt(0, 1.1, 0);
  }

  private renderNow(): void {
    if (!this.renderer || this.disposed) return;
    const entry = this.cache.get(this._currentMap);
    if (!entry) return;
    this.renderer.render(entry.scene, this.camera);
  }

  private animate(now: number): void {
    if (this.disposed || !this.renderer) return;
    this.rafId = requestAnimationFrame((t) => this.animate(t));
    const dt = Math.max(0, Math.min((now - this.lastTime) / 1000, 0.08));
    this.lastTime = now;
    if (!this.canvas.isConnected) return;
    this.elapsed += dt;

    const entry = this.cache.get(this._currentMap);
    if (!entry) return;

    this.updateCamera(dt);
    entry.environment.update(dt, this.elapsed, this.reducedMotion);
    entry.village.update(dt, this.elapsed, this.reducedMotion);
    for (const pv of entry.propertyVisuals) {
      pv.update(dt, this.reducedMotion);
    }
    this.renderer.render(entry.scene, this.camera);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.canvas.removeEventListener('pointerdown', this.onPointerDownBound);
    this.canvas.removeEventListener('pointermove', this.onPointerMoveBound);
    this.canvas.removeEventListener('pointerup', this.onPointerUpBound);
    this.canvas.removeEventListener('pointercancel', this.onPointerUpBound);

    for (const entry of this.cache.values()) {
      entry.environment.dispose();
      entry.village.dispose();
      for (const pv of entry.propertyVisuals) pv.dispose();
      for (const tex of entry.tileTextures) tex.dispose();
      entry.woodBaseTex.dispose();
      entry.woodSideTex.dispose();
      entry.scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            m.map?.dispose();
            m.dispose();
          }
        }
      });
    }
    this.cache.clear();
    this.renderer?.forceContextLoss();
    this.renderer?.dispose();
    this.renderer = null;
    this.canvas.remove();
  }
}
