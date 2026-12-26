import * as THREE from 'three';
import { AVATARS, BOARD_SIZE, TILES } from '../../shared/board';
import type { GameState, MoneyEvent, Season, WeatherType } from '../../shared/types';
import { OrbitCameraController, type CameraMode } from './camera';
import { CharacterRig, type CharacterMood } from './characters';
import { DiceAndEffects } from './diceAndEffects';
import { PropertyVisualizer } from './propertyMeshes';
import { createTileTexture } from './textures';
import { VillageCenter } from './villagers';

export type QualityLevel = 'auto' | 'high' | 'medium' | 'low';

export interface RanchoWorldOptions {
  onTileClick?: (tileId: number) => void;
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
  onDone?: () => void;
}

export function getTileWorldPos(tileId: number): THREE.Vector3 {
  const i = ((tileId % BOARD_SIZE) + BOARD_SIZE) % BOARD_SIZE;
  if (i <= 10) {
    return new THREE.Vector3(10 - i * 2, 0, 10);
  }
  if (i <= 20) {
    return new THREE.Vector3(-10, 0, 10 - (i - 10) * 2);
  }
  if (i <= 30) {
    return new THREE.Vector3(-10 + (i - 20) * 2, 0, -10);
  }
  return new THREE.Vector3(10, 0, -10 + (i - 30) * 2);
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
  private propertyVisuals = new Map<number, PropertyVisualizer>();
  private playerRigs = new Map<string, CharacterRig>();
  private playerPositions = new Map<string, number>();

  private activeMove: MoveAnimTask | null = null;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private resizeObserver: ResizeObserver | null = null;
  private rafId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private disposed = false;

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
    this.scene.background = new THREE.Color('#F3CFA0');
    this.scene.fog = new THREE.FogExp2('#F3D6AE', 0.0036);

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    const isPortrait = width / height < 0.85;
    const camera = new THREE.PerspectiveCamera(isPortrait ? 52 : 42, width / height, 0.5, 240);

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: opts.quality !== 'low',
        alpha: false,
        powerPreference: 'high-performance',
      });
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.shadowMap.enabled = opts.shadows !== false;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(width, height);
      container.innerHTML = '';
      container.appendChild(this.renderer.domElement);
    } catch {
      this.renderer = null;
    }

    this.cameraCtrl = new OrbitCameraController(camera, this.renderer?.domElement ?? container);

    // Warm golden-hour sunlight & hemisphere bounce
    this.hemiLight = new THREE.HemisphereLight('#FFF6DE', '#5E8550', 1.05);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#FFE7BC', 1.38);
    this.sunLight.position.set(16, 28, 18);
    this.sunLight.castShadow = opts.shadows !== false;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 70;
    const d = 16;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.scene.add(this.sunLight);

    // Cozy hilltop meadow island surrounding the village board (lets golden sunset sky peek above)
    const meadowIsland = new THREE.Mesh(
      new THREE.CylinderGeometry(19.5, 22.5, 1.4, 24),
      new THREE.MeshStandardMaterial({ color: '#78A362', roughness: 0.96 }),
    );
    meadowIsland.position.y = -1.55;
    meadowIsland.receiveShadow = true;
    this.scene.add(meadowIsland);

    const earthBase = new THREE.Mesh(
      new THREE.CylinderGeometry(22.2, 18.5, 2.2, 24),
      new THREE.MeshStandardMaterial({ color: '#7B5030', roughness: 0.94 }),
    );
    earthBase.position.y = -3.3;
    this.scene.add(earthBase);

    // Subtle rolling corner knolls around the island rim
    const hillMat = new THREE.MeshStandardMaterial({ color: '#648E54', roughness: 0.95 });
    const outerHillSpots: [number, number, number, number][] = [
      [-15.5, -15.5, 5.2, 2.2],
      [15.8, -15.2, 5.6, 2.4],
      [-15.8, 15.2, 4.8, 1.8],
      [15.5, 15.5, 5.0, 2.0],
    ];
    for (const [hx, hz, hr, hh] of outerHillSpots) {
      const hill = new THREE.Mesh(new THREE.ConeGeometry(hr, hh, 8), hillMat);
      hill.position.set(hx, -0.9 + hh * 0.42, hz);
      this.scene.add(hill);
    }

    // Crafted wooden board frame & base skirt
    const outerFrame = new THREE.Mesh(
      new THREE.BoxGeometry(23.8, 0.85, 23.8),
      new THREE.MeshStandardMaterial({ color: '#5C351B', roughness: 0.88 }),
    );
    outerFrame.position.y = -0.58;
    outerFrame.receiveShadow = true;
    this.scene.add(outerFrame);

    const skirt = new THREE.Mesh(
      new THREE.BoxGeometry(23.1, 0.72, 23.1),
      new THREE.MeshStandardMaterial({ color: '#854F2B', roughness: 0.85 }),
    );
    skirt.position.y = -0.46;
    skirt.receiveShadow = true;
    this.scene.add(skirt);

    this.buildBoardTiles();

    this.village = new VillageCenter();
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
    const sideMat = new THREE.MeshStandardMaterial({ color: '#9C6B3B', roughness: 0.85 });

    for (const tile of TILES) {
      const isCorner = tile.id % 10 === 0;
      const w = isCorner ? 2.2 : 1.92;
      const d = isCorner ? 2.2 : 1.92;
      const h = isCorner ? 0.36 : 0.28;

      const tex = createTileTexture(tile, this.colorblind);
      this.tileTextures[tile.id] = tex;

      const topMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75 });
      const materials = [sideMat, sideMat, topMat, sideMat, sideMat, sideMat];

      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), materials);
      const pos = getTileWorldPos(tile.id);
      mesh.position.set(pos.x, -0.05 + (isCorner ? 0.04 : 0), pos.z);
      mesh.receiveShadow = true;
      mesh.userData.tileId = tile.id;
      this.scene.add(mesh);
      this.tileMeshes[tile.id] = mesh;

      // Property upgrade visualizer slot slightly behind/inside tile
      const pv = new PropertyVisualizer(this.colorblind);
      pv.group.position.set(pos.x, 0.1, pos.z);
      this.scene.add(pv.group);
      this.propertyVisuals.set(tile.id, pv);

      // Corner landmarks
      if (tile.id === 0) {
        // Plaza del Sol arch
        const gold = new THREE.MeshStandardMaterial({ color: '#D69E0E', roughness: 0.4, metalness: 0.3 });
        const arch = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.09, 6, 16, Math.PI), gold);
        arch.position.set(pos.x, 0.2, pos.z - 0.85);
        this.scene.add(arch);
      } else if (tile.id === 10) {
        // El Corral fence posts
        const wood = new THREE.MeshStandardMaterial({ color: '#7A5434', roughness: 0.9 });
        for (const [ox, oz] of [
          [-0.9, -0.9],
          [0.9, -0.9],
          [-0.9, 0.9],
          [0.9, 0.9],
        ]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 0.12), wood);
          post.position.set(pos.x + ox, 0.36, pos.z + oz);
          this.scene.add(post);
        }
      } else if (tile.id === 20) {
        // Festival banner poles
        const poleMat = new THREE.MeshStandardMaterial({ color: '#3A8F49', roughness: 0.7 });
        for (const ox of [-0.9, 0.9]) {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.05, 6), poleMat);
          pole.position.set(pos.x + ox, 0.62, pos.z - 0.9);
          this.scene.add(pole);
        }
      } else if (tile.id === 30) {
        // Warning sign
        const sign = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.24, 0),
          new THREE.MeshStandardMaterial({ color: '#C84747', roughness: 0.5 }),
        );
        sign.position.set(pos.x + 0.75, 0.85, pos.z - 0.75);
        this.scene.add(sign);
      }
    }
  }

  private onPointerUp(e: PointerEvent): void {
    if (!this.opts.onTileClick || !this.renderer) return;
    if (this.cameraCtrl.wasDragging()) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.cameraCtrl.camera);
    const hits = this.raycaster.intersectObjects(this.tileMeshes, false);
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
      this.scene.background = new THREE.Color('#EEA872');
      (this.scene.fog as THREE.FogExp2).color.set('#F2BC8D');
      this.sunLight.color.set('#FFC994');
      this.sunLight.intensity = 1.28;
    } else if (weather === 'lluvia') {
      this.scene.background = new THREE.Color('#9BB5C7');
      (this.scene.fog as THREE.FogExp2).color.set('#A5BCCC');
      this.sunLight.color.set('#D6E4F0');
      this.sunLight.intensity = 0.9;
    } else if (weather === 'niebla') {
      this.scene.background = new THREE.Color('#E3DCD0');
      (this.scene.fog as THREE.FogExp2).color.set('#E3DCD0');
      this.sunLight.color.set('#FFF8EA');
      this.sunLight.intensity = 1.0;
    } else {
      this.scene.background = new THREE.Color(season === 'invierno' ? '#D6E4EE' : '#F3CFA0');
      (this.scene.fog as THREE.FogExp2).color.set(season === 'invierno' ? '#DFEAEF' : '#F3D6AE');
      this.sunLight.color.set('#FFE7BC');
      this.sunLight.intensity = 1.38;
    }
  }

  public syncState(state: GameState): void {
    this.lastState = state;
    this.applyEnvironment(state.weather, state.season);

    // Sync properties
    const playerById = new Map(state.players.map((p) => [p.id, p]));
    for (const tile of TILES) {
      const prop = state.properties[tile.id];
      const pv = this.propertyVisuals.get(tile.id);
      if (!pv) continue;
      if (!prop || !prop.ownerId) {
        pv.updateState(null);
      } else {
        const owner = playerById.get(prop.ownerId);
        const avatarDef = AVATARS.find((a) => a.id === owner?.avatar);
        pv.updateState({
          ownerId: prop.ownerId,
          ownerColor: owner?.color ?? '#888888',
          ownerInitial: owner?.name ?? '?',
          ownerSymbol: avatarDef?.symbol ?? '●',
          level: prop.level,
          mortgaged: prop.mortgaged,
        });
      }
    }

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

      if (this.activeMove?.playerId === p.id) continue;

      const occupants = tileOccupants.get(p.position) ?? [p.id];
      const idx = occupants.indexOf(p.id);
      const offsetAngle = (idx / Math.max(1, occupants.length)) * Math.PI * 2;
      const spread = occupants.length > 1 ? 0.36 : 0;
      const base = getTileWorldPos(p.position);
      rig.group.position.set(
        base.x + Math.cos(offsetAngle) * spread,
        0.12,
        base.z + Math.sin(offsetAngle) * spread,
      );
      this.playerPositions.set(p.id, p.position);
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
    const startMove = () => {
      if (path.length === 0) {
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
        stepDuration: this.reducedMotion ? 0.08 : 0.24,
        passedStart,
        onDone,
      };
    };

    if (withDice && dice) {
      this.effects.rollDice(dice, this.reducedMotion, startMove);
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

  public celebratePlayer(playerId: string): void {
    this.setPlayerMood(playerId, 'celebrate');
    const pos = this.getPlayerWorldPos(playerId);
    if (pos) this.effects.spawnStartCelebration(pos, 18);
  }

  public setPlayerMood(playerId: string, mood: CharacterMood): void {
    const rig = this.playerRigs.get(playerId);
    rig?.setMood(mood, 2.0);
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraCtrl.setMode(mode);
  }

  public focusTile(tileId: number): void {
    this.cameraCtrl.focusOn(getTileWorldPos(tileId), 14);
  }

  public setQuality(quality: QualityLevel, shadows: boolean): void {
    this.opts.quality = quality;
    if (!this.renderer) return;
    this.renderer.shadowMap.enabled = shadows;
    this.sunLight.castShadow = shadows;
    const pr = quality === 'low' ? 1 : quality === 'medium' ? Math.min(window.devicePixelRatio || 1, 1.5) : Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(pr);
  }

  public setReducedMotion(val: boolean): void {
    this.reducedMotion = val;
  }

  public setColorblind(val: boolean): void {
    if (this.colorblind === val) return;
    this.colorblind = val;
    for (const tile of TILES) {
      const oldTex = this.tileTextures[tile.id];
      const newTex = createTileTexture(tile, val);
      this.tileTextures[tile.id] = newTex;
      const mats = this.tileMeshes[tile.id].material as THREE.MeshStandardMaterial[];
      mats[2].map = newTex;
      mats[2].needsUpdate = true;
      oldTex?.dispose();
      this.propertyVisuals.get(tile.id)?.setColorblind(val);
    }
    if (this.lastState) this.syncState(this.lastState);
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
    const m = this.activeMove;
    if (!m) return;
    const rig = this.playerRigs.get(m.playerId);
    if (!rig) {
      this.activeMove = null;
      m.onDone?.();
      return;
    }

    const fromId = m.stepIndex === 0 ? (this.playerPositions.get(m.playerId) ?? m.path[0]) : m.path[m.stepIndex - 1];
    const toId = m.path[m.stepIndex];
    const fromPos = getTileWorldPos(fromId);
    const toPos = getTileWorldPos(toId);

    m.stepT += dt;
    const u = Math.min(m.stepT / m.stepDuration, 1);

    rig.group.position.lerpVectors(fromPos, toPos, u);
    rig.group.position.y = 0.12 + (this.reducedMotion ? 0 : Math.sin(u * Math.PI) * 0.65);

    const dx = toPos.x - fromPos.x;
    const dz = toPos.z - fromPos.z;
    if (Math.abs(dx) + Math.abs(dz) > 0.01) {
      rig.group.rotation.y = Math.atan2(dx, dz);
    }

    this.cameraCtrl.setFollowTarget(rig.group.position);

    if (u >= 1) {
      this.playerPositions.set(m.playerId, toId);
      if (toId === 0 && m.passedStart) {
        this.effects.spawnStartCelebration(toPos, 24);
      }
      m.stepIndex += 1;
      m.stepT = 0;
      if (m.stepIndex >= m.path.length) {
        rig.setMood('idle');
        const cb = m.onDone;
        this.activeMove = null;
        cb?.();
      }
    }
  }

  private animate(now: number): void {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame((t) => this.animate(t));

    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;
    this.elapsed += dt;

    this.updateMoveAnimation(dt);
    this.village.update(dt, this.elapsed, this.reducedMotion);
    this.effects.update(dt, this.elapsed);

    for (const pv of this.propertyVisuals.values()) {
      pv.update(dt, this.elapsed, this.reducedMotion);
    }
    for (const rig of this.playerRigs.values()) {
      rig.update(dt, this.elapsed, this.reducedMotion);
    }

    this.cameraCtrl.update(dt);
    this.renderer?.render(this.scene, this.cameraCtrl.camera);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.resizeObserver?.disconnect();
    (this.renderer?.domElement ?? this.container).removeEventListener('pointerup', this.onClickBound);
    this.cameraCtrl.dispose();
    this.effects.dispose();
    for (const pv of this.propertyVisuals.values()) pv.dispose();
    for (const t of this.tileTextures) t?.dispose();
    this.renderer?.dispose();
  }
}
