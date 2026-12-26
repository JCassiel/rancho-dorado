import * as THREE from 'three';
import { AVATARS, BOARD_SIZE, TILES } from '../../shared/board';
import type { GameState, MoneyEvent, Season, WeatherType } from '../../shared/types';
import { OrbitCameraController, type CameraMode } from './camera';
import { CharacterRig, type CharacterMood } from './characters';
import { DiceAndEffects } from './diceAndEffects';
import { PropertyVisualizer } from './propertyMeshes';
import {
  createTileTexture,
  type TileCardOrientation,
  type TileHighlightKind,
} from './textures';
import { VillageCenter } from './villagers';

export type QualityLevel = 'auto' | 'high' | 'medium' | 'low';

export interface RanchoWorldOptions {
  onTileClick?: (tileId: number) => void;
  onAutoFollowChange?: (following: boolean) => void;
  quality?: QualityLevel;
  reducedMotion?: boolean;
  colorblind?: boolean;
  shadows?: boolean;
}

interface MoveAnimTask {
  playerId: string;
  path: number[];
  stepIndex: number;
  stepT: number;
  stepDuration: number;
  passedStart: boolean;
  destTileId: number;
  destPos: THREE.Vector3;
  onDone?: () => void;
}

export const BOARD_LAYOUT = {
  step: 2.44,
  cardWidth: 2.36,
  cardDepth: 4.52,
  cornerSize: 4.52,
  cornerPos: 13.28, // 5 * 2.44 = 12.20 center-to-outer edge? Wait: (9*2.44)/2 + 2.30 = 10.98 + 2.30 = 13.28
} as const;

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
  const { step, cornerPos } = BOARD_LAYOUT;
  if (i === 0) return new THREE.Vector3(cornerPos, 0, cornerPos);
  if (i < 10) return new THREE.Vector3((5 - i) * step, 0, cornerPos);
  if (i === 10) return new THREE.Vector3(-cornerPos, 0, cornerPos);
  if (i < 20) return new THREE.Vector3(-cornerPos, 0, (15 - i) * step);
  if (i === 20) return new THREE.Vector3(-cornerPos, 0, -cornerPos);
  if (i < 30) return new THREE.Vector3((i - 25) * step, 0, -cornerPos);
  if (i === 30) return new THREE.Vector3(cornerPos, 0, -cornerPos);
  return new THREE.Vector3(cornerPos, 0, (i - 35) * step);
}

// Keep pawns on the path just inside the property lots.
export function getPawnAnchorPos(tileId:number) {
  const p=getTileWorldPos(tileId);
  const side=tileId%10===0 ? 9.37 : 9.64
  return p.set(Math.abs(p.x)>11?Math.sign(p.x)*side:p.x*.79,.14,Math.abs(p.z)>11?Math.sign(p.z)*side:p.z*.79)
}

export class RanchoWorld3D {
  private container: HTMLElement;
  private opts: RanchoWorldOptions;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene;
  private cameraCtrl: OrbitCameraController;
  private village: VillageCenter;
  private effects: DiceAndEffects;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private tileMeshes: THREE.Mesh[] = [];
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
  private hasSyncedOnce = false;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private resizeObserver: ResizeObserver | null = null;
  private rafId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private disposed = false;
  private maxAnisotropy = 8;

  private reducedMotion: boolean;
  private colorblind: boolean;
  private currentWeather: WeatherType = 'sol';
  private currentSeason: Season = 'primavera';
  private lastState: GameState | null = null;

  private onClickBound: (e: PointerEvent) => void;

  constructor(container: HTMLElement, opts: RanchoWorldOptions = {}) {
    this.container = container;
    this.opts = opts;
    this.reducedMotion = opts.reducedMotion ?? false;
    this.colorblind = opts.colorblind ?? false;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#EFE0C4');

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    const isPortrait = width / height < 0.85;
    const camera = new THREE.PerspectiveCamera(isPortrait ? 44 : 42, width / height, 0.5, 240);

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: opts.quality !== 'low',
        alpha: false,
        powerPreference: 'high-performance',
      });
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.shadowMap.enabled = opts.shadows !== false;
      this.renderer.shadowMap.autoUpdate=false;
      this.renderer.shadowMap.needsUpdate=true;
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
      this.renderer.setPixelRatio(this.pixelRatio(opts.quality ?? 'auto'));
      this.renderer.setSize(width, height);
      this.maxAnisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy?.() || 4);
      container.innerHTML = '';
      container.appendChild(this.renderer.domElement);
    } catch {
      this.renderer = null;
    }

    this.cameraCtrl = new OrbitCameraController(camera, this.renderer?.domElement ?? container, {
      onAutoFollowChange: (following) => this.opts.onAutoFollowChange?.(following),
    });

    // Warm crisp lighting optimized for readable printed card surfaces
    this.hemiLight = new THREE.HemisphereLight('#FFFDF5', '#acc67f', 1.76);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff3df', 1.36);
    this.sunLight.position.set(14, 34, 18);
    this.sunLight.castShadow = opts.shadows !== false;
    const resolution = opts.quality==='high'?1024:512;
    this.sunLight.shadow.mapSize.set(resolution,resolution);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 80;
    const d = 20;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.scene.add(this.sunLight);

    // Clean walnut wooden board frame (no distracting giant meadow islands or corner cones)
    const outerFrame = new THREE.Mesh(
      new THREE.BoxGeometry(32.2, 0.85, 32.2),
      new THREE.MeshStandardMaterial({ color: '#5C351B', roughness: 0.88 }),
    );
    outerFrame.position.y = -0.58;
    outerFrame.receiveShadow = true;
    this.scene.add(outerFrame);

    const skirt = new THREE.Mesh(
      new THREE.BoxGeometry(31.4, 0.72, 31.4),
      new THREE.MeshStandardMaterial({ color: '#7E4C2A', roughness: 0.85 }),
    );
    skirt.position.y = -0.46;
    skirt.receiveShadow = true;
    this.scene.add(skirt);

    this.buildBoardTiles();

    this.village = new VillageCenter(this.maxAnisotropy);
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
    const sideMat = new THREE.MeshStandardMaterial({ color: '#9C6B3B', roughness: 0.86 });
    const { cardWidth, cardDepth, cornerSize } = BOARD_LAYOUT;

    for (const tile of TILES) {
      const orientation = getTileOrientation(tile.id);
      const isCorner = orientation === 'corner';
      const isHoriz = orientation === 'horizontal-left' || orientation === 'horizontal-right';
      const w = isCorner ? cornerSize : isHoriz ? cardDepth : cardWidth;
      const d = isCorner ? cornerSize : isHoriz ? cardWidth : cardDepth;
      const h = isCorner ? 0.4 : 0.34;

      const visualKey = `init|${this.colorblind}`;
      const tex = createTileTexture(
        tile,
        {
          ownerName: null,
          ownerColor: null,
          ownerSymbol: null,
          level: 0,
          mortgaged: false,
          colorblind: this.colorblind,
          orientation,
          highlighted: 'none',
        },
        this.maxAnisotropy,
      );
      this.tileTextures[tile.id] = tex;
      this.tileVisualKeys[tile.id] = visualKey;

      const topMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.78 });
      const materials = [sideMat, sideMat, topMat, sideMat, sideMat, sideMat];

      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), materials);
      const pos = getTileWorldPos(tile.id);
      mesh.position.set(pos.x, isCorner ? 0.02 : -0.01, pos.z);
      mesh.receiveShadow = true;
      mesh.userData.tileId = tile.id;
      this.scene.add(mesh);
      this.tileMeshes[tile.id] = mesh;

      if (tile.price != null) {
        const pv = new PropertyVisualizer(tile.id);
        pv.group.position.set(isHoriz ? -1.14 : 0, 0.17, isHoriz ? 0.23 : -0.83);
        if (isHoriz) pv.group.scale.setScalar(tile.id >= 37 ? 0.72 : 0.84);
        mesh.add(pv.group);
        this.propertyVisuals.set(tile.id, pv);
      }

      // Subtle corner accents kept well away from card text
      if (tile.id === 0) {
        const gold = new THREE.MeshStandardMaterial({ color: '#D69E0E', roughness: 0.4, metalness: 0.3 });
        const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), gold);
        marker.position.set(pos.x + 1.72, 0.48, pos.z - 1.72);
        this.scene.add(marker);
      } else if (tile.id === 30) {
        const sign = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.24, 0),
          new THREE.MeshStandardMaterial({ color: '#C84747', roughness: 0.5 }),
        );
        sign.position.set(pos.x - 1.72, 0.48, pos.z + 1.72);
        this.scene.add(sign);
      }
    }
  }

  private refreshTileTextures(state: GameState): void {
    const playerById = new Map(state.players.map((p) => [p.id, p]));
    const activePlayerId = state.turnOrder[state.currentTurnIndex];
    const activeTileId = state.players.find((p) => p.id === activePlayerId && !p.bankrupt)?.position ?? null;

    for (const tile of TILES) {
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

      const key = `${ownerName ?? ''}|${ownerColor ?? ''}|${ownerSymbol ?? ''}|${level}|${mortgaged}|${this.colorblind}|${orientation}|${highlighted}`;
      if (key !== this.tileVisualKeys[tile.id]) {
        this.tileVisualKeys[tile.id] = key;
        if(this.renderer)this.renderer.shadowMap.needsUpdate=true;
        const oldTex = this.tileTextures[tile.id];
        const newTex = createTileTexture(
          tile,
          {
            ownerName,
            ownerColor,
            ownerSymbol,
            level,
            mortgaged,
            colorblind: this.colorblind,
            orientation,
            highlighted,
          },
          this.maxAnisotropy,
        );
        this.tileTextures[tile.id] = newTex;
        const mats = this.tileMeshes[tile.id].material as THREE.MeshStandardMaterial[];
        mats[2].map = newTex;
        mats[2].needsUpdate = true;
        oldTex?.dispose();
      }

      this.propertyVisuals.get(tile.id)?.updateState(level,mortgaged);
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
      const tileId = hits[0].object.userData.tileId;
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
    this.renderer.setSize(width, height);
    this.cameraCtrl.onViewportResize();
  }

  private applyEnvironment(weather: WeatherType, season: Season): void {
    if (weather === this.currentWeather && season === this.currentSeason) return;
    this.currentWeather = weather;
    this.currentSeason = season;
    this.village.setSeason(season);
    this.effects.setWeather(weather, season);

    if (weather === 'atardecer') {
      this.scene.background = new THREE.Color('#EED1B0');
      this.sunLight.color.set('#FFD8B2');
      this.sunLight.intensity = 1.02;
    } else if (weather === 'lluvia') {
      this.scene.background = new THREE.Color('#C5D2DC');
      this.sunLight.color.set('#E2ECF4');
      this.sunLight.intensity = 0.85;
    } else if (weather === 'niebla') {
      this.scene.background = new THREE.Color('#E7E2D8');
      this.sunLight.color.set('#FFF9EE');
      this.sunLight.intensity = 0.96;
    } else {
      this.scene.background = new THREE.Color(season === 'invierno' ? '#DDE6ED' : '#EFE0C4');
      this.sunLight.color.set('#FFEED0');
      this.sunLight.intensity = 1.05;
    }
  }

  public syncState(state: GameState, myPlayerId: string | null = null, selectedTileId: number | null = null, movingId?:string): void {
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
        this.scene.remove(rig.group);
        this.playerRigs.delete(id);
        this.playerPositions.delete(id);
      }
    }

    const tileOccupants = new Map<number, string[]>();
    for (const p of state.players) {
      if (p.bankrupt) continue;
      if (!this.playerRigs.has(p.id)) {
        const rig = new CharacterRig(p.avatar, p.color);
        rig.group.scale.setScalar(1.58);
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

      if (movingId===p.id || this.activeMove?.playerId === p.id || (this.diceRollFollowPos && this.lastState?.lastMove?.playerId===p.id)) continue;

      const occupants = tileOccupants.get(p.position) ?? [p.id];
      const idx = occupants.indexOf(p.id);
      const anchor = getPawnAnchorPos(p.position);
      const row = Math.floor(idx / 3);
      const offset = ((idx % 3) - (Math.min(3, occupants.length - row * 3) - 1) / 2) * 1.13;
      const side = p.position % 10 !== 0 && Math.floor(p.position / 10) % 2 === 1;
      rig.group.position.set(
        anchor.x + (side ? -Math.sign(anchor.x) * row * 1.32 : offset),
        anchor.y,
        anchor.z + (side ? offset : -Math.sign(anchor.z) * row * 1.32),
      );
      rig.group.rotation.y = -0.23;
      this.playerPositions.set(p.id, p.position);
    }

    // Keep auto-follow locked onto the active turn player when not mid-move
    if (!movingId && !this.activeMove && !this.diceRollFollowPos) {
      const activeId = state.turnOrder[state.currentTurnIndex];
      const activePlayer = state.players.find((p) => p.id === activeId && !p.bankrupt);
      if (activePlayer) {
        const activePos = getTileWorldPos(activePlayer.position);
        this.cameraCtrl.setFollowFraming(activePos, null, !this.hasSyncedOnce);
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
    const startTileId = this.playerPositions.get(playerId) ?? (path[0] ?? 0);
    const destTileId = path.length > 0 ? path[path.length - 1] : startTileId;
    const startPos = getTileWorldPos(startTileId);
    const destPos = getTileWorldPos(destTileId);

    this.resumeAutoFollowForRoll();
    this.destinationTileId = destTileId;
    if (this.lastState) this.refreshTileTextures(this.lastState);

    const startMove = () => {
      this.diceRollFollowPos = null;
      this.diceRollDestPos = null;
      if (path.length === 0) {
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
        path,
        stepIndex: 0,
        stepT: 0,
        stepDuration: this.reducedMotion ? 0.015 : 0.19,
        passedStart,
        destTileId,
        destPos,
        onDone,
      };
    };

    if (withDice && dice) {
      // Roll dice near active player (slightly inward toward board) so follow camera shows both!
      const diceOrigin = getPawnAnchorPos(startTileId).multiplyScalar(.64);
      diceOrigin.z -= 1.4;
      this.diceRollFollowPos = startPos.clone();
      this.diceRollDestPos = diceOrigin;
      this.cameraCtrl.setFollowFraming(startPos, diceOrigin);
      this.effects.rollDice(dice, this.reducedMotion, startMove, diceOrigin);
    } else {
      startMove();
    }
  }

  public spawnMoneyEvent(ev: MoneyEvent, state: GameState): void {
    const pPos = this.getPlayerWorldPos(ev.playerId) ?? new THREE.Vector3(0, 1, 0);
    const otherPos = ev.otherPlayerId
      ? (this.getPlayerWorldPos(ev.otherPlayerId) ?? new THREE.Vector3(0, 1, 0))
      : new THREE.Vector3(0, 1.5, 0);
    const count = Math.min(12, Math.max(3, Math.round(Math.abs(ev.delta) / 45)));
    if (ev.delta >= 0) {
      this.effects.spawnMoneyTransfer(otherPos, pPos, count, true);
    } else {
      this.effects.spawnMoneyTransfer(pPos, otherPos, count, false);
    }
    if (ev.kind === 'start') {
      this.effects.spawnStartCelebration(getTileWorldPos(0));
    }
    void state;
  }

  public effectsColor(color:string){this.effects.setDiceColor(color)}

  public celebratePlayer(playerId: string): void {
    this.setPlayerMood(playerId, 'celebrate');
    const pos = this.getPlayerWorldPos(playerId);
    if (pos) this.effects.spawnStartCelebration(pos, 18);
  }

  public setPlayerMood(playerId: string, mood: CharacterMood): void {
    const rig = this.playerRigs.get(playerId);
    rig?.setMood(mood, 2.0);
  }

  public setSelectedTile(tileId: number | null): void {
    if (this.selectedTileId === tileId) return;
    this.selectedTileId = tileId;
    if (this.lastState) this.refreshTileTextures(this.lastState);
  }

  // ---- Accessible Camera Controls ----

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
    if (!this.cameraCtrl.isAutoFollowing()) {
      this.enableAutoFollow();
    }
  }

  public isAutoFollowing(): boolean {
    return this.cameraCtrl.isAutoFollowing();
  }

  public focusTile(tileId: number): void {
    this.cameraCtrl.focusOn(getTileWorldPos(tileId), 19);
  }

  private pixelRatio(quality: QualityLevel) {
    const limit=quality==='low'?1:quality==='high'?2:1.5
    return Math.min(window.devicePixelRatio||1,limit)
  }

  public setQuality(quality: QualityLevel, shadows: boolean): void {
    this.opts.quality = quality;
    if (!this.renderer) return;
    this.renderer.shadowMap.enabled = shadows;
    this.renderer.shadowMap.needsUpdate=true;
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
    if (this.diceRollFollowPos) {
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

    const fromId = m.stepIndex === 0 ? (this.playerPositions.get(m.playerId) ?? m.path[0]) : m.path[m.stepIndex - 1];
    const toId = m.path[m.stepIndex];
    const fromPos = getPawnAnchorPos(fromId);
    const toPos = getPawnAnchorPos(toId);

    m.stepT += dt;
    const distance = fromPos.distanceTo(toPos);
    const duration = this.reducedMotion ? m.stepDuration : Math.max(m.stepDuration, distance / 17);
    const u = Math.min(m.stepT / duration, 1);

    rig.group.position.lerpVectors(fromPos, toPos, u);
    rig.group.position.y = 0.2 + (this.reducedMotion ? 0 : Math.sin(u * Math.PI) * 0.62);

    const dx = toPos.x - fromPos.x;
    const dz = toPos.z - fromPos.z;
    if (Math.abs(dx) + Math.abs(dz) > 0.01) {
      rig.group.rotation.y = Math.atan2(dx, dz);
    }

    // Smoothly frame both active pawn and its destination card
    this.cameraCtrl.setFollowFraming(rig.group.position, toPos);

    if (u >= 1) {
      this.playerPositions.set(m.playerId, toId);
      if (toId === 0 && m.passedStart) {
        this.effects.spawnStartCelebration(getTileWorldPos(0), 24);
      }
      m.stepIndex += 1;
      m.stepT = 0;
      if (m.stepIndex >= m.path.length) {
        rig.setMood('idle');
        const cb = m.onDone;
        const finalPos = m.destPos;
        this.activeMove = null;
        this.destinationTileId = null;
        if (this.lastState) this.refreshTileTextures(this.lastState);
        this.cameraCtrl.setFollowFraming(finalPos, null);
        if(this.lastState) this.syncState(this.lastState,this.myPlayerId,this.selectedTileId);
        cb?.();
      }
    }
  }

  paused=false;
  private animate(now: number): void {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame((t) => this.animate(t));

    const frameTime = (now - this.lastTime) / 1000;
    // Keep the pawn and camera in step even when a frame is delayed.
    const dt = Math.min(frameTime, 0.2);
    this.lastTime = now;
    if(this.paused)return;
    this.elapsed += dt;

    const steps = Math.max(1, Math.ceil(dt / 0.04));
    for (let i = 0; i < steps; i++) {
      this.updateMoveAnimation(dt / steps);
      this.cameraCtrl.update(dt / steps);
    }
    this.village.update(dt, this.elapsed, this.reducedMotion);
    this.effects.update(dt, this.elapsed);

    for (const pv of this.propertyVisuals.values()) {
      pv.update(dt, this.reducedMotion);
    }
    for (const rig of this.playerRigs.values()) {
      rig.update(dt, this.elapsed, this.reducedMotion);
    }


    if(this.renderer && (this.activeMove || this.diceRollFollowPos))this.renderer.shadowMap.needsUpdate=true;
    this.renderer?.render(this.scene, this.cameraCtrl.camera);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.resizeObserver?.disconnect();
    (this.renderer?.domElement ?? this.container).removeEventListener('pointerup', this.onClickBound);
    this.cameraCtrl.dispose();
    this.village.dispose();
    this.effects.dispose();
    for (const pv of this.propertyVisuals.values()) pv.dispose();
    for (const t of this.tileTextures) t?.dispose();
    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const mat of materials) mat.dispose();
      }
    });
    this.sunLight.shadow.dispose();
    this.renderer?.dispose();
  }
}
