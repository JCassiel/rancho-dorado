import { BOARD_LAYOUT, footprint } from './layout';
import * as THREE from 'three';
import { AVATARS, BOARD_SIZE, tilesFor } from '../../shared/board';
import { calculateRent } from '../../shared/engine';
import { computeDangerRadar } from '../../shared/emotes';
import type { GameState, MoneyEvent, Season, WeatherType } from '../../shared/types';
import { OrbitCameraController, type CameraMode } from './camera';
import { CharacterRig, type CharacterMood } from './characters';
import { DiceAndEffects } from './diceAndEffects';
import { RanchEnvironment } from './environment';
import { PropertyVisualizer, createSpecialTileProp } from './propertyMeshes';
import type { BoardThemeDef } from '../progression';
import { createTileTexture, createWoodGrainTexture, type TileCardOrientation, type TileHighlightKind, type TileCardVisualState } from './textures';
import { VillageCenter } from './villagers';

export type QualityLevel = 'auto' | 'high' | 'medium' | 'low';

export interface RanchoWorldOptions {
  map?: GameState['config']['map'];
  onStep?: () => void;
  onDiceBounce?: () => void;
  onTileClick?: (tileId: number) => void;
  onAutoFollowChange?: (following: boolean) => void;
  quality?: QualityLevel;
  reducedMotion?: boolean;
  fastAnimations?: boolean;
  colorblind?: boolean;
  shadows?: boolean;
}

interface MoveAnimTask {
  playerId: string;
  path: number[];
  origin: THREE.Vector3;
  stepIndex: number;
  stepT: number;
  stepDuration: number;
  passedStart: boolean;
  destTileId: number;
  destPos: THREE.Vector3;
  onDone?: () => void;
}

export { BOARD_LAYOUT } from './layout';

export function getTileOrientation(tileId: number): TileCardOrientation {
  const i = ((tileId % BOARD_SIZE) + BOARD_SIZE) % BOARD_SIZE;
  if (i % 10 === 0) return 'corner';
  if (i < 10) return 'vertical';
  if (i < 20) return 'horizontal-left';
  if (i < 30) return 'vertical';
  return 'horizontal-right';
}

export function getTileWorldPos(tileId: number): THREE.Vector3 {
  const i = ((tileId % BOARD_SIZE) + BOARD_SIZE) % BOARD_SIZE;
  const { step } = BOARD_LAYOUT;
  const offset = i % 10;
  const x = (BOARD_LAYOUT.edge / 2 - offset) * step;
  const z = BOARD_LAYOUT.edge / 2 * step;
  switch (Math.floor(i / 10)) {
    case 0: return new THREE.Vector3(x, 0, z);
    case 1: return new THREE.Vector3(-z, 0, x);
    case 2: return new THREE.Vector3(-x, 0, -z);
    default: return new THREE.Vector3(z, 0, -x);
  }
}

// Use the same top plane for mesh construction, travel and resting poses.
export function getPawnAnchorPos(tileId: number, index = 0, count = 1) {
  const p = getTileWorldPos(tileId);
  p.y = BOARD_LAYOUT.top;
  if (count === 1) return p;
  const columns = Math.ceil(count / 2);
  const firstRow = count <= 3 ? count : columns;
  const second = index >= firstRow;
  const n = second ? count - firstRow : firstRow;
  const offset = ((index % firstRow) - (n - 1) / 2) * (count === 2 ? 1.14 : 0.78);
  const depth = count <= 3 ? 0 : ((second ? firstRow : -(count - firstRow)) * 0.84) / count;
  return p.add(new THREE.Vector3(offset, 0, depth));
}

// Round the end of a row before entering the next one. A straight diagonal
// would cut through the first shop of the adjoining row at two corners.
export function walkSegment(out: THREE.Vector3, from: THREE.Vector3, to: THREE.Vector3,
  fromId: number, toId: number, t: number) {
  out.lerpVectors(from, to, t);
  if (fromId % 10 !== 9 || (fromId + 1) % BOARD_SIZE !== toId) return;
  const along = Math.floor(fromId / 10) % 2 ? 'z' : 'x';
  const across = along === 'x' ? 'z' : 'x';
  out[along] = THREE.MathUtils.lerp(from[along], to[along], t ** 1.7);
  out[across] = THREE.MathUtils.lerp(from[across], to[across], 1 - (1 - t) ** 2.5);
}

// BoxGeometry normally draws six material groups. Keep the printed face separate
// and draw all five wooden faces together, without changing vertices or UVs.
export function tileGeometry(width: number, height: number, depth: number) {
  const box = new THREE.BoxGeometry(width, height, depth);
  const top = box.groups[2]; // +Y
  const indices = Array.from(box.index!.array);
  const printed = indices.splice(top.start, top.count);
  box.setIndex([...indices, ...printed]);
  box.clearGroups();
  box.addGroup(0, indices.length, 0);
  box.addGroup(indices.length, printed.length, 1);
  return box;
}

function textureKey(v: TileCardVisualState) {
  return JSON.stringify([!!v.occupied, v.ownerName, v.ownerColor, v.ownerSymbol, v.level,
    v.mortgaged, v.colorblind, v.orientation, v.highlighted]);
}

export class RanchoWorld3D {
  private container: HTMLElement;
  private opts: RanchoWorldOptions;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene;
  private cameraCtrl: OrbitCameraController;
  private environment: RanchEnvironment;
  private village: VillageCenter;
  private effects: DiceAndEffects;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private tileHighlightRing: THREE.Mesh;
  private tileHighlightMat: THREE.MeshBasicMaterial;
  private tileMeshes: THREE.Mesh[] = [];
  private radarGroup = new THREE.Group();
  private lastRoundNumber = 1;
  private radarMeshes: { mesh: THREE.Mesh; danger: boolean }[] = [];
  private tileTextures: THREE.CanvasTexture[] = [];
  private tileVisualKeys: string[] = [];
  private propertyVisuals = new Map<number, PropertyVisualizer>();
  private playerRigs = new Map<string, CharacterRig>();
  private playerPositions = new Map<string, number>();

  private activeMove: MoveAnimTask | null = null;
  private diceRollFollowPos: THREE.Vector3 | null = null;
  private diceRollDestPos: THREE.Vector3 | null = null;
  private destinationTileId: number | null = null;
  private selectedTileId: number | null = null;
  private myPlayerId: string | null = null;
  private localCosmetics: { skinId?: string; flagId?: string } = {};
  private hasSyncedOnce = false;
  private lastTurnPlayerId: string | null = null;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private resizeObserver: ResizeObserver | null = null;
  private rafId = 0;
  private lastTime = 0;
  private shadowTime = 0;
  private slowFrames = 0;
  private fastFrames = 0;

  // Use hysteresis so a single shader compile or camera transition never resizes the canvas.
  private adaptResolution(seconds: number) {
    if (!this.renderer || this.reducedMotion || (this.opts.quality ?? 'auto') !== 'auto') return;
    this.slowFrames = seconds > .023 ? this.slowFrames + 1 : 0;
    this.fastFrames = seconds < .018 ? this.fastFrames + 1 : 0;
    if (this.slowFrames < 24 && this.fastFrames < 240) return;
    const ratio = this.renderer.getPixelRatio();
    const target = this.slowFrames ? Math.max(1, ratio - .25) : Math.min(this.pixelRatio('auto'), ratio + .25);
    if (target !== ratio) this.renderer.setPixelRatio(target);
    this.slowFrames = this.fastFrames = 0;
  }
  private elapsed = 0;
  private disposed = false;
  private maxAnisotropy = 8;

  private reducedMotion: boolean;
  private fastAnimations: boolean;
  private colorblind: boolean;
  private currentWeather: WeatherType = 'sol';
  private currentSeason: Season = 'primavera';
  private activeTheme: BoardThemeDef | null = null;
  private woodBaseTex: THREE.CanvasTexture | null = null;
  private woodSideTex: THREE.CanvasTexture | null = null;
  private lastState: GameState | null = null;

  private onClickBound: (e: PointerEvent) => void;

  constructor(container: HTMLElement, opts: RanchoWorldOptions = {}) {
    this.container = container;
    this.opts = opts;
    this.reducedMotion = opts.reducedMotion ?? false;
    this.fastAnimations = opts.fastAnimations ?? false;
    this.colorblind = opts.colorblind ?? false;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#EFE0C4');

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    const isPortrait = width / height < 0.85;
    const camera = new THREE.PerspectiveCamera(isPortrait ? 44 : 42, width / height, 0.5, 360);

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: opts.quality !== 'low',
        alpha: false,
        powerPreference: 'high-performance',
      });
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.06;
      this.renderer.shadowMap.enabled = opts.shadows !== false;
      this.renderer.shadowMap.autoUpdate = false;
      this.renderer.shadowMap.needsUpdate = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.setPixelRatio(this.pixelRatio(opts.quality ?? 'auto'));
      this.renderer.setSize(width, height, false);
      this.maxAnisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy?.() || 4);
      container.innerHTML = '';
      container.appendChild(this.renderer.domElement);
    } catch {
      this.renderer = null;
    }

    this.cameraCtrl = new OrbitCameraController(camera, this.renderer?.domElement ?? container, {
      onAutoFollowChange: (following) => this.opts.onAutoFollowChange?.(following),
    });

    // Warm golden-hour ranch lighting with cool sky fill for crisp depth
    this.hemiLight = new THREE.HemisphereLight('#FFFBF0', '#7FA860', 1.55);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#FFF0D4', 1.55);
    this.sunLight.position.set(22, 42, 24);
    this.sunLight.castShadow = opts.shadows !== false;
    const resolution = opts.quality === 'high' ? 2048 : opts.quality === 'low' ? 512 : 1024;
    this.sunLight.shadow.mapSize.set(resolution, resolution);
    this.sunLight.shadow.camera.near = 4;
    this.sunLight.shadow.camera.far = 120;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    const d = 36;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.scene.add(this.sunLight);

    const fillLight = new THREE.DirectionalLight('#C8E4FF', 0.35);
    fillLight.position.set(-20, 18, -18);
    this.scene.add(fillLight);

    // Artisanal beveled walnut board frame with wood grain texture & brass corner studs
    this.woodBaseTex = createWoodGrainTexture('#683B1E', '#3A1F0E');
    this.woodSideTex = createWoodGrainTexture('#A16E40', '#633C1F');
    const frameBaseMat = new THREE.MeshStandardMaterial({ map: this.woodBaseTex, color: '#ffffff', roughness: 0.78 });
    const frameTrimMat = new THREE.MeshStandardMaterial({ map: this.woodSideTex, color: '#f0d8bd', roughness: 0.68 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#E8B84B', roughness: 0.32, metalness: 0.62 });

    const basePlinth = new THREE.Mesh(
      new THREE.BoxGeometry(BOARD_LAYOUT.span + 2.2, 0.76, BOARD_LAYOUT.span + 2.2),
      frameBaseMat,
    );
    basePlinth.position.y = -0.56;
    basePlinth.receiveShadow = true;
    this.scene.add(basePlinth);

    const trimPlinth = new THREE.Mesh(
      new THREE.BoxGeometry(BOARD_LAYOUT.span + 1.0, 0.34, BOARD_LAYOUT.span + 1.0),
      frameTrimMat,
    );
    trimPlinth.position.y = -0.08;
    trimPlinth.receiveShadow = true;
    this.scene.add(trimPlinth);

    const studGeo = new THREE.CylinderGeometry(0.42, 0.48, 0.24, 12);
    const studOffset = BOARD_LAYOUT.span / 2 + 0.68;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const stud = new THREE.Mesh(studGeo, brassMat);
        stud.position.set(sx * studOffset, 0.08, sz * studOffset);
        stud.castShadow = true;
        this.scene.add(stud);
      }
    }

    // Full 3D ranch / city / coastal environment surrounding the board
    this.environment = new RanchEnvironment(this.scene, this.opts.map);
    this.scene.add(this.environment.group);

    this.buildBoardTiles();

    // Subtle 3D highlight frame marking the active, destination, pending, or selected tile
    this.tileHighlightMat = new THREE.MeshBasicMaterial({
      color: '#ffbd18',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const halfTile = BOARD_LAYOUT.cardWidth / 2;
    // Leave the shared divider visible, even in the 35 px mobile overview.
    const ringGeo = new THREE.RingGeometry(halfTile - 0.36, halfTile - 0.18, 4);
    ringGeo.rotateZ(Math.PI / 4);
    ringGeo.rotateX(-Math.PI / 2);
    ringGeo.scale(Math.SQRT2, 1, Math.SQRT2);
    this.tileHighlightRing = new THREE.Mesh(ringGeo, this.tileHighlightMat);
    this.tileHighlightRing.position.y = BOARD_LAYOUT.top + 0.035;
    this.tileHighlightRing.visible = false;
    this.scene.add(this.tileHighlightRing);
    this.scene.add(this.radarGroup);

    this.village = new VillageCenter(this.maxAnisotropy, this.opts.map);
    this.village.group.scale.setScalar((BOARD_LAYOUT.plaza / 22.1) * 0.84);
    this.scene.add(this.village.group);

    this.effects = new DiceAndEffects();
    this.scene.add(this.effects.group);

    this.onClickBound = this.onPointerUp.bind(this);
    (this.renderer?.domElement ?? container).addEventListener('pointerup', this.onClickBound);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(container);
    }

    this.lastTime = performance.now();
    this.animate(this.lastTime);
  }

  private buildBoardTiles(): void {
    const sideMat = new THREE.MeshStandardMaterial({ map: this.woodSideTex, color: '#f0d8be', roughness: 0.84 });


    for (const tile of tilesFor(this.opts.map)) {
      const orientation = getTileOrientation(tile.id);

      const isHoriz = orientation === 'horizontal-left' || orientation === 'horizontal-right';
      const { w, d } = footprint(tile.id);
      const h = BOARD_LAYOUT.thickness;

      const visual: TileCardVisualState = {
        ownerName: null, ownerColor: null, ownerSymbol: null, level: 0, mortgaged: false,
        colorblind: this.colorblind, orientation, highlighted: 'none',
      };
      const tex = createTileTexture(tile, visual, this.maxAnisotropy);
      this.tileTextures[tile.id] = tex;
      this.tileVisualKeys[tile.id] = textureKey(visual);

      const topMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.78, fog: false });
      const mesh = new THREE.Mesh(tileGeometry(w, h, d), [sideMat, topMat]);
      const pos = getTileWorldPos(tile.id);
      mesh.position.set(pos.x, getPawnAnchorPos(tile.id).y - h / 2, pos.z);
      mesh.receiveShadow = true;
      mesh.userData.tileId = tile.id;
      this.scene.add(mesh);
      this.tileMeshes[tile.id] = mesh;

      if (tile.price != null) {
        const pv = new PropertyVisualizer(tile.id, this.opts.map === 'mexico' ? tile.name : undefined);
        // Keep the centre lane free even while walking through unoccupied lots.
        pv.group.position.set(isHoriz ? (orientation === 'horizontal-left' ? -w * 0.27 : w * 0.27) : 0, h / 2, -d * 0.26);
        pv.group.scale.setScalar(isHoriz ? 0.92 : 1.04);
        mesh.add(pv.group);
        this.propertyVisuals.set(tile.id, pv);
      } else {
        const special = createSpecialTileProp(tile.id, tile.type, this.opts.map === 'mexico');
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
  }


  private refreshTileTextures(state: GameState): void {
    const playerById = new Map(state.players.map((p) => [p.id, p]));
    const activePlayerId = state.turnOrder[state.currentTurnIndex];
    const activeTileId = state.players.find((p) => p.id === activePlayerId && !p.bankrupt)?.position ?? null;

    for (const tile of tilesFor(this.opts.map)) {
      const prop = state.properties[tile.id];
      const owner = prop?.ownerId ? playerById.get(prop.ownerId) : undefined;
      const avatarDef = owner ? AVATARS.find((a) => a.id === owner.avatar) : undefined;
      const orientation = getTileOrientation(tile.id);

      let highlighted: TileHighlightKind = 'none';
      if (this.selectedTileId === tile.id) {
        highlighted = 'selected';
      } else if (this.destinationTileId === tile.id) {
        highlighted = 'destination';
      } else if (state.phase === 'awaiting_buy' && state.pendingTileId === tile.id) {
        highlighted = 'pending';
      } else if (activeTileId === tile.id) {
        highlighted = 'active';
      }

      const ownerName = owner?.name ?? null;
      const ownerColor = owner?.color ?? null;
      const ownerSymbol = avatarDef?.symbol ?? null;
      const level = prop?.level ?? 0;
      const mortgaged = prop?.mortgaged ?? false;

      const occupied = state.players.some((p) => !p.bankrupt && p.position === tile.id);
      const visual = { occupied, ownerName, ownerColor, ownerSymbol, level, mortgaged,
        colorblind: this.colorblind, orientation, highlighted };
      const key = textureKey(visual);
      if (key !== this.tileVisualKeys[tile.id]) {
        this.tileVisualKeys[tile.id] = key;
        if (this.renderer) this.renderer.shadowMap.needsUpdate = true;
        const oldTex = this.tileTextures[tile.id];
        const newTex = createTileTexture(tile, visual, this.maxAnisotropy);
        this.tileTextures[tile.id] = newTex;
        const mats = this.tileMeshes[tile.id].material as THREE.MeshStandardMaterial[];
        mats[1].map = newTex;
        // Replacing an existing map leaves the shader defines unchanged.
        oldTex?.dispose();
      }

      const building = this.propertyVisuals.get(tile.id);
      if (building) {
        const newlyOwned = building.updateState(level, mortgaged, ownerColor, ownerName, ownerSymbol, this.colorblind, Boolean(prop?.specialty), owner?.id === this.myPlayerId ? this.localCosmetics.flagId : undefined);
        if (newlyOwned && ownerColor && !this.reducedMotion && this.hasSyncedOnce) {
          this.effects.spawnOwnerConfetti(getTileWorldPos(tile.id), ownerColor, 18);
        }
      }
    }

    this.lastRoundNumber = state.roundNumber;
    this.updateDangerRadar(state, this.myPlayerId);
    // Update 3D highlight ring position & color for highest-priority tile
    const focusId =
      this.selectedTileId ??
      this.destinationTileId ??
      (state.phase === 'awaiting_buy' ? state.pendingTileId : null) ??
      activeTileId;
    if (focusId != null) {
      const fp = getTileWorldPos(focusId);
      this.tileHighlightRing.position.set(fp.x, BOARD_LAYOUT.top + 0.035, fp.z);
      const ringColor =
        this.selectedTileId === focusId
          ? '#19c8be'
          : this.destinationTileId === focusId
            ? '#ff9924'
            : state.phase === 'awaiting_buy' && state.pendingTileId === focusId
              ? '#38b85a'
              : '#ffbd18';
      this.tileHighlightMat.color.set(ringColor);
      this.tileHighlightRing.visible = true;
    } else {
      this.tileHighlightRing.visible = false;
    }
  }

  private onPointerUp(e: PointerEvent): void {
    if (!this.opts.onTileClick || !this.renderer) return;
    if (this.cameraCtrl.wasDragging()) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.cameraCtrl.camera);
    const hits = this.raycaster.intersectObjects(this.tileMeshes, true);
    if (hits.length > 0) {
      // A roof or sign can be closer than the deed beneath it.
      let hit = hits[0].object;
      while (hit.parent && hit.userData.tileId == null) hit = hit.parent;
      const tileId = hit.userData.tileId;
      if (typeof tileId === 'number') {
        this.opts.onTileClick(tileId);
      }
    }
  }

  private handleResize(): void {
    if (!this.renderer) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.cameraCtrl.camera.aspect = width / height;
    this.cameraCtrl.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.cameraCtrl.onViewportResize();
  }

  private applyEnvironment(weather: WeatherType, season: Season): void {
    if (weather === this.currentWeather && season === this.currentSeason) return;
    this.currentWeather = weather;
    this.currentSeason = season;
    this.environment.setEnvironment(weather, season);
    this.village.setSeason(season);
    this.effects.setWeather(weather, season);

    if (this.activeTheme) {
      this.applyThemeLighting(this.activeTheme);
      return;
    }

    if (weather === 'atardecer') {
      this.scene.background = new THREE.Color('#EED1B0');
      this.sunLight.color.set(this.lastRoundNumber >= 15 ? '#FFB87A' : this.lastRoundNumber >= 8 ? '#FFC996' : '#FFD8B2');
      this.sunLight.intensity = 1.38;
      this.hemiLight.intensity = 1.38;
    } else if (weather === 'lluvia') {
      this.scene.background = new THREE.Color('#C5D2DC');
      this.sunLight.color.set('#E2ECF4');
      this.sunLight.intensity = 1.1;
      this.hemiLight.intensity = 1.28;
    } else if (weather === 'niebla') {
      this.scene.background = new THREE.Color('#E7E2D8');
      this.sunLight.color.set(this.lastRoundNumber >= 15 ? '#FFD4A3' : this.lastRoundNumber >= 8 ? '#FFE8C8' : '#FFF9EE');
      this.sunLight.intensity = 1.25;
      this.hemiLight.intensity = 1.42;
    } else {
      this.scene.background = new THREE.Color(season === 'invierno' ? '#DDE6ED' : '#EFE0C4');
      this.sunLight.color.set('#FFF0D4');
      this.sunLight.intensity = 1.55;
      this.hemiLight.intensity = 1.55;
    }
  }

  private applyThemeLighting(theme: BoardThemeDef): void {
    this.scene.background = new THREE.Color(theme.bg);
    this.sunLight.color.set(theme.sun);
    this.sunLight.intensity = theme.sunIntensity;
    this.hemiLight.color.set(theme.hemiSky);
    this.hemiLight.groundColor.set(theme.hemiGround);
    this.hemiLight.intensity = theme.hemiIntensity;
    this.environment.applyThemeOverride(theme);
    this.effects.setThemeAmbient(theme.ambientMode === 'clear' ? 'auto' : theme.ambientMode);
  }

  public syncState(
    state: GameState,
    myPlayerId: string | null = null,
    selectedTileId: number | null = null,
    movingId?: string,
  ): void {
    this.lastState = state;
    this.myPlayerId = myPlayerId;
    this.selectedTileId = selectedTileId;
    this.applyEnvironment(state.weather, state.season);

    this.refreshTileTextures(state);
    this.village.updateCenterEvent(state, myPlayerId);

    // Sync players
    const aliveIds = new Set(state.players.map((p) => p.id));
    for (const [id, rig] of this.playerRigs.entries()) {
      if (!aliveIds.has(id)) {
        rig.group.traverse(part => {
          if (!(part instanceof THREE.Mesh)) return;
          part.geometry.dispose();
          for (const mat of [part.material].flat()) mat.dispose();
        });
        this.scene.remove(rig.group);
        this.playerRigs.delete(id);
        this.playerPositions.delete(id);
      }
    }

    const tileOccupants = new Map<number, string[]>();
    for (const p of state.players) {
      if (p.bankrupt) continue;
      if (!this.playerRigs.has(p.id)) {
        const avDef = AVATARS.find((a) => a.id === p.avatar);
        const rig = new CharacterRig(p.avatar, p.color, avDef?.accentColor);
        rig.group.scale.setScalar(1.32);
        this.scene.add(rig.group);
        this.playerRigs.set(p.id, rig);
      }
      const list = tileOccupants.get(p.position) ?? [];
      list.push(p.id);
      tileOccupants.set(p.position, list);
    }

    for (const p of state.players) {
      const rig = this.playerRigs.get(p.id);
      if (!rig) continue;
      rig.group.visible = !p.bankrupt;
      if (p.bankrupt) continue;
      if (p.id === this.myPlayerId) rig.applySkin(this.localCosmetics.skinId);

      if (
        movingId === p.id ||
        this.activeMove?.playerId === p.id ||
        (this.diceRollFollowPos && this.lastState?.lastMove?.playerId === p.id)
      )
        continue;

      const occupants = tileOccupants.get(p.position) ?? [p.id];
      const idx = occupants.indexOf(p.id);
      rig.group.scale.setScalar(occupants.length === 1 ? 1.32 : occupants.length === 2 ? 1.16 : .84);
      rig.group.position.copy(getPawnAnchorPos(p.position, idx, occupants.length));
      rig.active = p.id === state.turnOrder[state.currentTurnIndex];
      rig.waiting = p.inJail;
      if(!this.onTrail) rig.heading = -.23;
      this.playerPositions.set(p.id, p.position);
    }

    // Keep auto-follow locked onto the active turn player when not mid-move
    if (!movingId && !this.activeMove && !this.diceRollFollowPos) {
      const activeId = state.turnOrder[state.currentTurnIndex];
      const activePlayer = state.players.find((p) => p.id === activeId && !p.bankrupt);
      if (activePlayer) {
        const turnChanged = Boolean(activeId && activeId !== this.lastTurnPlayerId);
        this.lastTurnPlayerId = activeId;
        if (turnChanged && this.cameraCtrl.getMode() !== 'overview') {
          this.cameraCtrl.enableFollow(false);
        }
        const activePos = getTileWorldPos(activePlayer.position);
        this.cameraCtrl.setFollowFraming(activePos, null, this.reducedMotion || !this.hasSyncedOnce);
        this.hasSyncedOnce = true;
      }
    }
  }

  public playMoveAnimation(
    playerId: string,
    path: number[],
    withDice: boolean,
    dice?: [number, number],
    passedStart = false,
    onDone?: () => void,
  ): void {
    const startTileId = this.playerPositions.get(playerId) ?? path[0] ?? 0;
    const perimeterPath = expandPerimeterPath(startTileId, path);
    const destTileId = perimeterPath.length > 0 ? perimeterPath[perimeterPath.length - 1] : startTileId;
    const startPos = getTileWorldPos(startTileId);
    const destPos = getTileWorldPos(destTileId);

    this.cameraCtrl.enableFollow(false);
    this.destinationTileId = destTileId;
    if (this.lastState) this.refreshTileTextures(this.lastState);

    const startMove = () => {
      this.diceRollFollowPos = null;
      this.diceRollDestPos = null;
      if (perimeterPath.length === 0) {
        this.destinationTileId = null;
        if (this.lastState) this.refreshTileTextures(this.lastState);
        this.cameraCtrl.setFollowFraming(destPos, null);
        onDone?.();
        return;
      }
      const rig = this.playerRigs.get(playerId);
      rig?.setMood('walk');
      this.activeMove = {
        playerId,
        path: perimeterPath,
        origin: rig?.group.position.clone() ?? getPawnAnchorPos(startTileId),
        stepIndex: 0,
        stepT: 0,
        stepDuration: this.reducedMotion ? 0.015 : perimeterPath.length > 14 ? 0.11 : this.fastAnimations ? 0.13 : 0.25,
        passedStart,
        destTileId,
        destPos,
        onDone,
      };
    };

    if (withDice && dice) {
      // Keep both dice abreast on the walking lane, including after a corner.
      const direction = getTileWorldPos(startTileId + 1).sub(getTileWorldPos(startTileId)).normalize();
      const diceOrigin = getPawnAnchorPos(startTileId).addScaledVector(direction, 2.6);
      this.diceRollFollowPos = startPos.clone();
      this.diceRollDestPos = diceOrigin;
      if (!this.reducedMotion) this.cameraCtrl.setFollowFraming(startPos, diceOrigin);
      this.effects.rollDice(
        dice,
        this.reducedMotion,
        startMove,
        diceOrigin,
        Math.atan2(direction.x, direction.z),
        this.fastAnimations,
        this.opts.onDiceBounce,
      );
    } else {
      startMove();
    }
  }

  public spawnMoneyEvent(ev: MoneyEvent, state: GameState): void {
    if (this.reducedMotion) return;
    const pPos = this.getPlayerWorldPos(ev.playerId) ?? new THREE.Vector3(0, 1, 0);
    const otherPos = ev.otherPlayerId
      ? (this.getPlayerWorldPos(ev.otherPlayerId) ?? new THREE.Vector3(0, 1, 0))
      : new THREE.Vector3(0, 1.5, 0);
    const count = Math.min(12, Math.max(3, Math.round(Math.abs(ev.delta) / 45)));
    const amount = Math.abs(ev.delta);
    if (ev.delta >= 0) {
      this.effects.spawnMoneyTransfer(otherPos, pPos, count, true, amount);
    } else {
      this.effects.spawnMoneyTransfer(pPos, otherPos, count, false, amount);
    }
    if (ev.kind === 'start') {
      this.effects.spawnStartCelebration(getTileWorldPos(0));
    }
    void state;
  }

  public effectsColor(color: string) {
    this.effects.setDiceColor(color);
  }

  public setEffectPalette(colors: string[]) {
    this.effects.setEffectPalette(colors);
  }

  public setBoardTheme(bgHex: string, sunHex: string): void {
    this.scene.background = new THREE.Color(bgHex);
    this.sunLight.color.set(sunHex);
    this.environment.setThemeTint(bgHex);
  }

  public setBoardThemeDef(theme: BoardThemeDef): void {
    this.activeTheme = theme;
    this.applyThemeLighting(theme);
  }

  public setFastAnimations(val: boolean): void {
    this.fastAnimations = val;
  }

  public triggerFocusZoom(tileId: number, factor = 0.86): void {
    if (this.reducedMotion) return;
    this.cameraCtrl.triggerFocusZoom(getTileWorldPos(tileId), factor);
  }

  public celebratePlayer(playerId: string): void {
    this.setPlayerMood(playerId, 'celebrate');
    const pos = this.getPlayerWorldPos(playerId);
    if (pos && !this.reducedMotion) this.effects.spawnStartCelebration(pos, 18);
  }

  public setPlayerMood(playerId: string, mood: CharacterMood): void {
    const rig = this.playerRigs.get(playerId);
    rig?.setMood(mood, 1.32);
  }

  public setSelectedTile(tileId: number | null): void {
    if (this.selectedTileId === tileId) return;
    this.selectedTileId = tileId;
    if (this.lastState) this.refreshTileTextures(this.lastState);
  }

  // ---- Accessible Camera Controls ----

  get onTrail() { return this.cameraCtrl.getMode() === 'trail'; }

  private landingUntil = 0;
  private trailSubject?: CharacterRig;
  private followTrail() {
    const state = this.lastState;
    if (!state) return;
    const id = this.activeMove?.playerId ?? state.turnOrder[state.currentTurnIndex];
    const rig = this.playerRigs.get(id);
    if (!rig) return;
    this.trailSubject=rig;
    if (!this.activeMove) {
      const index = this.playerPositions.get(id) ?? 0;
      const delta = getTileWorldPos(index + 1).sub(getTileWorldPos(index));
      rig.heading = Math.atan2(delta.x, delta.z);
    }
    this.cameraCtrl.trail(rig.group.position, rig.heading, this.reducedMotion, !this.activeMove && (this.elapsed < this.landingUntil || state.phase === "awaiting_buy"));
  }



  private createRentBadgeSprite(rent: number): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 56;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#c62828';
  ctx.strokeStyle = '#fff8e1';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(6, 6, 116, 44, 14);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fffdf5';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`$${rent}`, 64, 29);
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(1.75, 0.76, 1);
  return sp;
}

  private updateDangerRadar(state: GameState, localPlayerId: string | null): void {
    while (this.radarGroup.children.length) {
      const c = this.radarGroup.children.pop() as THREE.Object3D;
      if (c instanceof THREE.Mesh) {
        c.geometry.dispose();
        (c.material as THREE.Material).dispose();
      } else if (c instanceof THREE.Sprite) {
        c.material.map?.dispose();
        c.material.dispose();
      }
    }
    this.radarMeshes = [];
    if (!localPlayerId || state.phase !== 'rolling') return;
    const activeId = state.turnOrder[state.currentTurnIndex];
    if (activeId !== localPlayerId) return;
    const me = state.players.find((p) => p.id === localPlayerId);
    if (!me || me.bankrupt || me.inJail) return;
    const tiles = tilesFor(this.opts.map);
    const radar = computeDangerRadar(
      me.position,
      tiles.length,
      (tid) => {
        const pr = state.properties[tid];
        if (!pr?.ownerId || pr.ownerId === me.id || pr.mortgaged) return 0;
        return calculateRent(state, tid, 7, me.id);
      },
      me.money,
    );
    for (const item of radar) {
      const { w, d } = footprint(item.tileId);
      const pos = getTileWorldPos(item.tileId);
      const geo = new THREE.RingGeometry(Math.min(w, d) * 0.42 * Math.SQRT2, Math.min(w, d) * 0.48 * Math.SQRT2, 4);
      geo.rotateX(-Math.PI / 2);
      geo.rotateY(Math.PI / 4);
      const mat = new THREE.MeshBasicMaterial({
        color: item.danger ? '#ff2d20' : '#2ec27e',
        transparent: true,
        opacity: item.danger ? 0.78 : 0.38,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(geo, mat);
      ring.position.set(pos.x, getPawnAnchorPos(item.tileId).y + 0.04, pos.z);
      this.radarGroup.add(ring);
      this.radarMeshes.push({ mesh: ring, danger: item.danger });
      if (item.danger) {
        const badge = this.createRentBadgeSprite(item.rent);
        badge.position.set(pos.x, getPawnAnchorPos(item.tileId).y + 1.55, pos.z);
        this.radarGroup.add(badge);
      }
    }
  }

  public setLocalCosmetics(skinId?: string, flagId?: string): void {
    this.localCosmetics = { skinId, flagId };
    if (this.myPlayerId) {
      this.playerRigs.get(this.myPlayerId)?.applySkin(skinId);
    }
    if (this.lastState) this.refreshTileTextures(this.lastState);
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraCtrl.setMode(mode);
  }

  public zoomIn(): void {
    this.cameraCtrl.zoomIn();
  }

  public zoomOut(): void {
    this.cameraCtrl.zoomOut();
  }

  public rotateCamera(): void {
    this.cameraCtrl.rotateStep(Math.PI / 2);
  }

  public resetCamera(): void {
    this.cameraCtrl.resetCenter();
  }

  public enableAutoFollow(): void {
    if (this.lastState) {
      const activeId = this.lastState.turnOrder[this.lastState.currentTurnIndex];
      const activePlayer = this.lastState.players.find((p) => p.id === activeId && !p.bankrupt);
      if (activePlayer) {
        this.cameraCtrl.enableFollow(false);
        this.cameraCtrl.setFollowFraming(getTileWorldPos(activePlayer.position), null, false);
        return;
      }
    }
    this.cameraCtrl.enableFollow(false);
  }

  public resumeAutoFollowForRoll(): void {
    this.cameraCtrl.enableFollow(false);
    if (this.lastState) {
      const activeId = this.lastState.turnOrder[this.lastState.currentTurnIndex];
      const activePlayer = this.lastState.players.find((p) => p.id === activeId && !p.bankrupt);
      if (activePlayer) {
        this.cameraCtrl.setFollowFraming(getTileWorldPos(activePlayer.position), null, this.reducedMotion);
      }
    }
  }

  public isAutoFollowing(): boolean {
    return this.cameraCtrl.isAutoFollowing();
  }

  public focusTile(tileId: number): void {
    this.cameraCtrl.focusOn(getTileWorldPos(tileId), 26);
  }

  private pixelRatio(quality: QualityLevel) {
    const limit = quality === 'low' ? 1 : quality === 'high' ? 2 : 1.5;
    return Math.min(window.devicePixelRatio || 1, limit);
  }

  public setQuality(quality: QualityLevel, shadows: boolean): void {
    this.opts.quality = quality;
    if (!this.renderer) return;
    this.renderer.shadowMap.enabled = shadows;
    this.renderer.shadowMap.needsUpdate = true;
    this.sunLight.castShadow = shadows;
    this.renderer.setPixelRatio(this.pixelRatio(quality));
  }

  public setReducedMotion(val: boolean): void {
    this.reducedMotion = val;
  }

  public setColorblind(val: boolean): void {
    if (this.colorblind === val) return;
    this.colorblind = val;

    if (this.lastState) {
      this.refreshTileTextures(this.lastState);
    }
  }

  public projectWorldToScreen(pos: THREE.Vector3): { x: number; y: number; visible: boolean } {
    const v = pos.clone().project(this.cameraCtrl.camera);
    const w = this.container.clientWidth || 1;
    const h = this.container.clientHeight || 1;
    return {
      x: (v.x * 0.5 + 0.5) * w,
      y: (-v.y * 0.5 + 0.5) * h,
      visible: v.z >= -1 && v.z <= 1,
    };
  }

  public getPlayerWorldPos(playerId: string): THREE.Vector3 | null {
    const rig = this.playerRigs.get(playerId);
    if (!rig) return null;
    return rig.group.position.clone();
  }

  public getTileWorldPos(tileId: number): THREE.Vector3 {
    return getTileWorldPos(tileId);
  }

  private updateMoveAnimation(dt: number): void {
    if (!this.reducedMotion && this.diceRollFollowPos) {
      this.cameraCtrl.setFollowFraming(this.diceRollFollowPos, this.diceRollDestPos);
    }

    const m = this.activeMove;
    if (!m) return;
    const rig = this.playerRigs.get(m.playerId);
    if (!rig) {
      this.activeMove = null;
      this.destinationTileId = null;
      if (this.lastState) this.refreshTileTextures(this.lastState);
      m.onDone?.();
      return;
    }

    const fromId =
      m.stepIndex === 0 ? (this.playerPositions.get(m.playerId) ?? m.path[0]) : m.path[m.stepIndex - 1];
    const toId = m.path[m.stepIndex];
    const fromPos = m.stepIndex === 0 ? m.origin : getPawnAnchorPos(fromId);
    const toPos = getPawnAnchorPos(toId);

    m.stepT += dt;
    const distance = fromPos.distanceTo(toPos);
    const walkSpeed = this.fastAnimations ? 28 : 17;
    const duration = this.reducedMotion ? m.stepDuration : Math.max(m.stepDuration, distance / walkSpeed);
    const u = Math.min(m.stepT / duration, 1);

    // Ease only at departure and final landing, never stop between steps.
    let travel = u;
    if (m.stepIndex===0) travel -= .55*u*(1-u)**2;
    if (m.stepIndex===m.path.length-1) travel += .55*(1-u)*u*u;
    walkSegment(rig.group.position, fromPos, toPos, fromId, toId, travel);
    rig.group.scale.setScalar(1.32);
    if (!this.reducedMotion) rig.group.position.y += Math.sin(u * Math.PI) ** 2 * 0.48;

    const dx = toPos.x - fromPos.x;
    const dz = toPos.z - fromPos.z;
    if (Math.abs(dx) + Math.abs(dz) > 0.01) {
      rig.heading = Math.atan2(dx, dz);
    }

    // Smoothly frame both active pawn and its destination card
    const ahead = getPawnAnchorPos(m.path[m.stepIndex + 1] ?? toId);
    if (!this.reducedMotion)
      this.cameraCtrl.setFollowFraming(rig.group.position, toPos.clone().lerp(ahead, u * 0.65));

    if (u >= 1) {
      rig.group.position.copy(toPos);
      this.reportLanding(toId, rig);
      if (!this.reducedMotion || m.stepIndex === m.path.length - 1) this.opts.onStep?.();
      if (!this.reducedMotion) {
        this.effects.spawnDust(toPos);
        const trailColor = this.lastState?.players.find((p) => p.id === m.playerId)?.color ?? '#F4C430';
        this.effects.spawnStepTrail(toPos, trailColor);
      }
      this.playerPositions.set(m.playerId, toId);
      if (!this.reducedMotion && toId === 0 && m.passedStart) {
        this.effects.spawnStartCelebration(getTileWorldPos(0), 24);
      }
      m.stepIndex += 1;
      m.stepT = Math.min(.04, m.stepT-duration);
      if (m.stepIndex >= m.path.length) {
        rig.setMood('idle');
        const cb = m.onDone;
        const finalPos = m.destPos;
        this.landingUntil = this.elapsed + 1.25;
        this.activeMove = null;
        this.destinationTileId = null;
        if (this.lastState) this.refreshTileTextures(this.lastState);
        this.cameraCtrl.setFollowFraming(finalPos, null, this.reducedMotion);
        if (this.lastState) this.syncState(this.lastState, this.myPlayerId, this.selectedTileId);
        cb?.();
      }
    }
  }

  private reportLanding(id: number, rig: CharacterRig) {
    const tile = this.tileMeshes[id];
    const center = tile.localToWorld(
      new THREE.Vector3(0, (tile.geometry as THREE.BoxGeometry).parameters.height / 2, 0),
    );
    const foot = rig.group.getWorldPosition(new THREE.Vector3());
    const a = this.projectWorldToScreen(center),
      b = this.projectWorldToScreen(foot);
    const error = Math.hypot(a.x - b.x, a.y - b.y);
    console.assert(error < 1e-5 && center.distanceTo(foot) < 1e-8, 'Aterrizaje fuera del centro', id, error);
    this.container.dispatchEvent(new CustomEvent('rancho:step', { bubbles: true, detail: { id, error } }));
  }

  paused = false;
  private animate(now: number): void {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame((t) => this.animate(t));

    const frameTime = (now - this.lastTime) / 1000;
    // Limit redraws on high-refresh displays while preserving elapsed time.
    if (!this.activeMove && !this.diceRollFollowPos && frameTime < (this.reducedMotion ? .049 : .015)) return;
    // Keep the pawn and camera in step even when a frame is delayed.
    const dt = Math.min(frameTime, 0.2);
    this.lastTime = now;
    if (this.paused) return;
    this.adaptResolution(frameTime);
    this.elapsed += dt;

    const steps = Math.max(1, Math.ceil(dt / 0.04));
    for (let i = 0; i < steps; i++) {
      this.updateMoveAnimation(dt / steps);
      if(this.onTrail) this.followTrail();
      this.cameraCtrl.update(dt / steps, this.reducedMotion);
    }
    this.environment.update(dt, this.elapsed, this.reducedMotion);
    const activePos = this.activeMove
      ? this.playerRigs.get(this.activeMove.playerId)?.group.position
      : this.playerRigs.values().next().value?.group.position;
    this.village.update(dt, this.elapsed, this.reducedMotion, activePos);
    this.effects.update(dt, this.elapsed, this.reducedMotion);
    if (this.tileHighlightRing.visible && !this.reducedMotion) {
      this.tileHighlightMat.opacity = 0.62 + 0.28 * Math.sin(this.elapsed * 3.8);
    }

    for (const pv of this.propertyVisuals.values()) {
      pv.update(dt, this.reducedMotion);
    }
    for (const rig of this.playerRigs.values()) {
      rig.update(dt, this.elapsed, this.reducedMotion);
    }

    if (this.renderer && (this.activeMove || this.diceRollFollowPos) &&
        (this.opts.quality === 'high' || this.elapsed - this.shadowTime >= 1 / 24)) {
      this.renderer.shadowMap.needsUpdate = true;
      this.shadowTime = this.elapsed;
    }
    // A second pawn on the same square can stand directly between the lens and the player.
    const subject = this.trailSubject;
    if(subject && this.onTrail) {
      const hidden: CharacterRig[] = [];
      for(const rig of this.playerRigs.values()) {
        if(rig!==subject && rig.group.visible && rig.group.position.distanceToSquared(subject.group.position)<4) {
          rig.group.visible=false;
          hidden.push(rig);
        }
      }
      this.renderer?.render(this.scene,this.cameraCtrl.camera);
      for(const rig of hidden) rig.group.visible=true;
    } else {
      if(subject && !this.activeMove) subject.heading=-.23;
      this.trailSubject=undefined;
      this.renderer?.render(this.scene, this.cameraCtrl.camera);
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.resizeObserver?.disconnect();
    (this.renderer?.domElement ?? this.container).removeEventListener('pointerup', this.onClickBound);
    this.cameraCtrl.dispose();
    this.environment.dispose();
    this.village.dispose();
    this.effects.dispose();
    this.tileHighlightRing.geometry.dispose();
    this.tileHighlightMat.dispose();
    for (const pv of this.propertyVisuals.values()) pv.dispose();
    for (const t of this.tileTextures) t?.dispose();
    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const mat of materials) {
          mat.map?.dispose();
          mat.dispose();
        }
      }
    });
    this.sunLight.shadow.dispose();
    this.renderer?.dispose();
  }
}

/**
 * Guarantees every step in a movement path moves strictly tile-by-tile
 * (±1 mod boardSize) along the board perimeter — never cutting across the center.
 */
export function expandPerimeterPath(startTile: number, rawPath: number[], boardSize = 40): number[] {
  const norm = (n: number) => ((n % boardSize) + boardSize) % boardSize;
  const out: number[] = [];
  let cur = norm(startTile);
  for (const rawTarget of rawPath) {
    const target = norm(rawTarget);
    if (target === cur) continue;
    const fwd = (target - cur + boardSize) % boardSize;
    const bwd = (cur - target + boardSize) % boardSize;
    if (fwd === 1 || bwd === 1) {
      out.push(target);
      cur = target;
      continue;
    }
    const step = bwd <= 5 ? -1 : 1;
    let safety = boardSize;
    while (cur !== target && safety-- > 0) {
      cur = norm(cur + step);
      out.push(cur);
    }
  }
  return out;
}
