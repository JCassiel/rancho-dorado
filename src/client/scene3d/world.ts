import { BOARD_LAYOUT, footprint } from './layout';
import * as THREE from 'three';
import { AVATARS, BOARD_SIZE, tilesFor } from '../../shared/board';
import type { GameState, MoneyEvent, Season, WeatherType } from '../../shared/types';
import { OrbitCameraController, type CameraMode } from './camera';
import { CharacterRig, type CharacterMood } from './characters';
import { DiceAndEffects } from './diceAndEffects';
import { PropertyVisualizer } from './propertyMeshes';
import { createTileTexture, type TileCardOrientation, type TileHighlightKind } from './textures';
import { VillageCenter } from './villagers';

export type QualityLevel = 'auto' | 'high' | 'medium' | 'low';

export interface RanchoWorldOptions {
  map?: GameState['config']['map'];
  onStep?: () => void;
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
  const offset = ((index % firstRow) - (n - 1) / 2) * (count === 2 ? 0.96 : 0.66);
  const depth = count <= 3 ? 0 : ((second ? firstRow : -(count - firstRow)) * 0.72) / count;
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
      this.renderer.shadowMap.autoUpdate = false;
      this.renderer.shadowMap.needsUpdate = true;
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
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

    // Warm crisp lighting optimized for readable printed card surfaces
    this.hemiLight = new THREE.HemisphereLight('#FFFDF5', '#acc67f', 1.76);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff3df', 1.36);
    this.sunLight.position.set(14, 34, 18);
    this.sunLight.castShadow = opts.shadows !== false;
    const resolution = opts.quality === 'high' ? 1024 : 512;
    this.sunLight.shadow.mapSize.set(resolution, resolution);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 80;
    const d = 20;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.scene.add(this.sunLight);

    const skirt = new THREE.Mesh(
      new THREE.BoxGeometry(BOARD_LAYOUT.span, 0.72, BOARD_LAYOUT.span),
      new THREE.MeshStandardMaterial({ color: '#7E4C2A', roughness: 0.85 }),
    );
    skirt.position.y = -0.46;
    skirt.receiveShadow = true;
    this.scene.add(skirt);

    {
      // Woven tablecloth. A single repeating texture keeps the apron inexpensive.
      const cloth = document.createElement('canvas');
      cloth.width = cloth.height = 256;
      const ctx = cloth.getContext('2d')!;
      ctx.fillStyle = '#14565e';
      ctx.fillRect(0, 0, 256, 256);
      ctx.translate(128, 128);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        for (const [y, w, c] of [
          [122, 6, '#217177'],
          [111, 3, '#448d87'],
          [99, 7, '#21676c'],
        ] as const) {
          ctx.fillStyle = c;
          ctx.fillRect(-128, y, 256, w);
        }
        for (let i = 0; i < 4; i++) {
          ctx.fillStyle = i === 0 ? '#559b8a' : '#286e71';
          ctx.fillRect(9 + i * 15, -9, 13, 18);
        }
      }
      const map = new THREE.CanvasTexture(cloth);
      map.colorSpace = THREE.SRGBColorSpace;
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(56, 56);
      const mat = new THREE.Mesh(new THREE.PlaneGeometry(168, 168), new THREE.MeshBasicMaterial({ map }));
      mat.rotation.x = -Math.PI / 2;
      mat.position.y = -1.04;
      mat.receiveShadow = true;
      this.scene.add(mat);
    }
    this.buildBoardTiles();

    this.village = new VillageCenter(this.maxAnisotropy, this.opts.map === 'mexico');
    this.village.group.scale.setScalar(BOARD_LAYOUT.plaza / 22.1);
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


    for (const tile of tilesFor(this.opts.map)) {
      const orientation = getTileOrientation(tile.id);

      const isHoriz = orientation === 'horizontal-left' || orientation === 'horizontal-right';
      const { w, d } = footprint(tile.id);
      const h = BOARD_LAYOUT.thickness;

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
      mesh.position.set(pos.x, getPawnAnchorPos(tile.id).y - h / 2, pos.z);
      mesh.receiveShadow = true;
      mesh.userData.tileId = tile.id;
      this.scene.add(mesh);
      this.tileMeshes[tile.id] = mesh;

      if (tile.price != null) {
        const pv = new PropertyVisualizer(tile.id, this.opts.map === 'mexico' ? tile.shortName : undefined);
        // Keep the centre lane free even while walking through unoccupied lots.
        pv.group.position.set(isHoriz ? w * .31 : 0, h / 2, -d * .28);
        pv.group.scale.setScalar(isHoriz ? .51 : .63);
        mesh.add(pv.group);
        this.propertyVisuals.set(tile.id, pv);
      }

      // Subtle corner accents kept well away from card text
      if (tile.id === 0) {
        const gold = new THREE.MeshStandardMaterial({ color: '#D69E0E', roughness: 0.4, metalness: 0.3 });
        const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), gold);
        marker.position.set(pos.x + 1.18, 0.48, pos.z - 1.18);
        this.scene.add(marker);
      } else if (tile.id === 30) {
        const sign = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.24, 0),
          new THREE.MeshStandardMaterial({ color: '#C84747', roughness: 0.5 }),
        );
        sign.position.set(pos.x - 1.18, 0.48, pos.z + 1.18);
        this.scene.add(sign);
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
      const key = `${occupied}|${ownerName ?? ''}|${ownerColor ?? ''}|${ownerSymbol ?? ''}|${level}|${mortgaged}|${this.colorblind}|${orientation}|${highlighted}`;
      if (key !== this.tileVisualKeys[tile.id]) {
        this.tileVisualKeys[tile.id] = key;
        if (this.renderer) this.renderer.shadowMap.needsUpdate = true;
        const oldTex = this.tileTextures[tile.id];
        const newTex = createTileTexture(
          tile,
          {

            occupied,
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
        // Replacing an existing map leaves the shader defines unchanged.
        oldTex?.dispose();
      }

      const building = this.propertyVisuals.get(tile.id);
      if (building) {
        building.updateState(level, mortgaged);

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
        const rig = new CharacterRig(p.avatar, p.color);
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
    const destTileId = path.length > 0 ? path[path.length - 1] : startTileId;
    const startPos = getTileWorldPos(startTileId);
    const destPos = getTileWorldPos(destTileId);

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
        origin: rig?.group.position.clone() ?? getPawnAnchorPos(startTileId),
        stepIndex: 0,
        stepT: 0,
        stepDuration: this.reducedMotion ? 0.015 : 0.26,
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
      this.effects.rollDice(dice, this.reducedMotion, startMove, diceOrigin, Math.atan2(direction.x, direction.z));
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

  public effectsColor(color: string) {
    this.effects.setDiceColor(color);
  }

  public setBoardTheme(bgHex: string, sunHex: string): void {
    this.scene.background = new THREE.Color(bgHex);
    this.sunLight.color.set(sunHex);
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
    if (!this.reducedMotion) this.setCameraMode('trail');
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
    const duration = this.reducedMotion ? m.stepDuration : Math.max(m.stepDuration, distance / 17);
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
      if (!this.reducedMotion) this.effects.spawnDust(toPos);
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
    this.elapsed += dt;

    const steps = Math.max(1, Math.ceil(dt / 0.04));
    for (let i = 0; i < steps; i++) {
      this.updateMoveAnimation(dt / steps);
      if(this.onTrail) this.followTrail();
      this.cameraCtrl.update(dt / steps, this.reducedMotion);
    }
    this.village.update(dt, this.elapsed, this.reducedMotion);
    this.effects.update(dt, this.elapsed, this.reducedMotion);

    for (const pv of this.propertyVisuals.values()) {
      pv.update(dt, this.reducedMotion);
    }
    for (const rig of this.playerRigs.values()) {
      rig.update(dt, this.elapsed, this.reducedMotion);
    }

    if (this.renderer && (this.activeMove || this.diceRollFollowPos))
      this.renderer.shadowMap.needsUpdate = true;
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
    this.village.dispose();
    this.effects.dispose();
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
