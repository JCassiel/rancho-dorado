import { Diorama } from './propertyMeshes';
import * as THREE from 'three';
import { tilesFor } from '../../shared/board';
import { SEASON_META } from '../../shared/content';
import { getPropertyBuyPrice } from '../../shared/engine';
import type { GameState, Season } from '../../shared/types';
import { createCenterEventTexture, type CenterEventDisplay } from './textures';

/**
 * Calm, low-profile board center with ONLY a small compact event plaque
 * showing the current event or immediate turn action.
 */
export class VillageCenter {
  public readonly group = new THREE.Group();

  private groundMat: THREE.MeshStandardMaterial;
  private plaqueFaceMat: THREE.MeshStandardMaterial;
  private plaqueTex: THREE.CanvasTexture | null = null;
  private millBlades: THREE.Group | null = null;
  private chibis: Array<{
    group: THREE.Group;
    waypoints: Array<[number, number]>;
    speed: number;
    progress: number;
    phase: number;
    isCritter?: boolean;
  }> = [];
  private balloons: THREE.Group[] = [];
  private butterflies: Array<{ mesh: THREE.Mesh; center: [number, number]; phase: number; speed: number }> = [];
  private smokePuffs: Array<{ mesh: THREE.Mesh; base: [number, number, number]; phase: number }> = [];
  private fountainCrests: THREE.Mesh[] = [];
  private lastPlaqueKey = '';
  private maxAnisotropy = 8;
  private isCosta = false;
  private isCity = false;

  constructor(maxAnisotropy = 8, mapOrCity: boolean | 'valle' | 'mexico' | 'costa' | 'sierra' | 'desierto' = false) {
    this.maxAnisotropy = maxAnisotropy;
    const city = mapOrCity === true || mapOrCity === 'mexico';
    const costa = mapOrCity === 'costa';
    this.isCosta = costa;
    this.isCity = city;

    // Soft flat felt inner surface spanning between the 4 property card rows
    this.groundMat = new THREE.MeshStandardMaterial({
      color: costa ? '#eed8a8' : mapOrCity === 'sierra' ? '#7b9f82' : mapOrCity === 'desierto' ? '#e7c27c' : city ? '#d8cab8' : '#a5ce67',
      roughness: 0.96,
    });
    const ground = new THREE.Mesh(new THREE.BoxGeometry(22.1, 0.34, 22.1), this.groundMat);
    ground.position.y = -0.17;
    ground.receiveShadow = true;
    this.group.add(ground);

    // A worn path, tiny daisies and hedges along the four inner edges.
    const border=new Diorama()
    for(const k of [-1,1]){
      border.box(costa?'#1d7f96':mapOrCity==='sierra'?'#3b594e':mapOrCity==='desierto'?'#c07f34':city?'#4f5468':'#e6bb79',0,.045,k*9.65,21.68,.04,2.31)
      border.box(costa?'#1d7f96':mapOrCity==='sierra'?'#3b594e':mapOrCity==='desierto'?'#c07f34':city?'#4f5468':'#e6bb79',k*9.65,.055,0,2.31,.04,17)
      for(let i=-8;i<=8;i++){
        const t=i*1.23
        border.box(costa?'#f6e2b8':city?'#ffdd88':'#f6d399',t,.09,k*9.65,.75,.02,.43,0,Math.sin(i)*.21)
        if(Math.abs(i)<7)border.box(costa?'#f6e2b8':city?'#ffdd88':'#f6d399',k*9.65,.09,t,.43,.02,.75,0,Math.sin(i)*.21)
      }
      if (city) {
        // White urban crosswalk zebra bars on inner asphalt ring
        for (let z = -0.8; z <= 0.8; z += 0.52) {
          border.box('#fffdf7', -2.4, .095, k * 9.65 + z, 1.15, .025, .28);
          border.box('#fffdf7', k * 9.65 + z, .095, 2.4, .28, .025, 1.15);
        }
      }
      if (!city) {
        for(let j=-17;j<=17;j++){
          const t=j*.45
          for(const [x,z] of [[t,k*8.05],[k*8.05,t]]){
            const r=.24+.11*Math.cos(j*1.4)
            border.ball(j%2?'#48883a':'#669e34',x,.11,z,r)
            if(j%3===0){
              for(let n=0;n<5;n++)border.ball(j%2?'#fffbe0':'#ff9b74',x+.1*Math.cos(n*1.257),.21+r,z+.1*Math.sin(n*1.257),.083)
              border.ball('#ffbd1f',x,.25+r,z,.078)
            }
          }
        }
      } else {
        // Low urban stone curb with Talavera accents
        border.box('#a89b8c', 0, .14, k * 8.15, 16.2, .22, .34);
        border.box('#a89b8c', k * 8.15, .14, 0, .34, .22, 16.2);
      }
      for(const n of [-1,1]){
        if (city) {
          // Urban Talavera planters instead of country apple trees
          for (const [x, z] of [[7, 6.82], [5.85, 7.05]]) {
            border.box('#285D96', x * k, 0.28, z * n, 0.72, 0.52, 0.72);
            border.box('#FFF5DE', x * k, 0.54, z * n, 0.8, 0.08, 0.8);
            border.ball('#3C9454', x * k, 0.82, z * n, 0.36);
            border.ball(n > 0 ? '#E94E77' : '#F6B93B', x * k + 0.14, 1.04, z * n, 0.14);
          }
        } else {
          for(const [x,z,h] of [[7,6.82,1.02],[5.92,7.12,.61],[7.25,5.8,.68]]){
            border.box('#805039',x*k,h*.5,z*n,.26,h,.26)
            border.ball('#45883d',x*k,h,z*n,h*.78)
            border.ball('#86b93e',x*k,h*1.34,z*n,h*.62)
            for(let i=-1;i<=1;i++) border.ball('#f74e31',x*k+i*h*.48,h*1.25+Math.sin(i)*.19,z*n+h*.59,.125)
          }
        }
      }
    }
    if(city) for(const side of [-1,1]) for(let i=-3;i<=3;i++) {
      const x=i*2.9;
      for(const [a,b] of [[x,8.48*side],[8.48*side,x]]) {
        border.box('#303455',a,.55,b,.08,1.1,.08);
        border.box('#ffcd51',a,1.12,b,.19,.28,.19);
        border.add(new THREE.ConeGeometry(.2,.18,4),'#273051',a,1.34,b);
      }
      for(let n=0;n<5;n++) {
        const c=['#fa5481','#ffaf17','#00bda9','#9b5ede','#ff6c41'][n];
        border.box(c,x+n*.48-1,.95+.03*(n-2)**2,side*8.48,.38,.28,.03);
      }
    }
    // Crossed cobbled walks (quarry stone in Barrio del Comal), twin reflecting pools and striped market stalls.
    for (const k of [-1,1]) {
      border.box(city?'#cfc3b3':'#f1d094',0,.045,k*5,3.8,.06,7);
      border.box(city?'#cfc3b3':'#f1d094',k*5,.047,0,7,.06,3.8);
      if (city) {
        // Talavera blue-white planters along plaza walks
        for (const p of [-1, 1]) {
          border.box('#285D96', p * 2.2, 0.24, k * 6.8, 0.62, 0.42, 0.62);
          border.box('#FFF5DE', p * 2.2, 0.42, k * 6.8, 0.68, 0.08, 0.68);
          border.ball('#3C9454', p * 2.2, 0.68, k * 6.8, 0.3);
          border.ball(k > 0 ? '#E94E77' : '#F6B93B', p * 2.2 + 0.12, 0.86, k * 6.8, 0.12);
        }
      }
      for (const [r,y,c] of [[2.45,.14,city?'#336699':'#b47953'],[2.22,.25,city?'#e8eef2':'#ffdfab'],[1.92,.32,'#42cbd4'],[.68,.5,'#fff2ca']] as const)
        border.add(new THREE.CylinderGeometry(r,r,.24,12),c,0,y,k*5.1);
      border.ball('#83f7fa',0,.94,k*5.1,.52);
      const crest = new THREE.Mesh(
        new THREE.RingGeometry(0.75, 0.92, 20),
        new THREE.MeshBasicMaterial({ color: '#e6ffff', transparent: true, opacity: 0.65, side: THREE.DoubleSide }),
      );
      crest.rotation.x = -Math.PI / 2;
      crest.position.set(0, 0.47, k * 5.1);
      this.fountainCrests.push(crest);
      this.group.add(crest);
      for (const j of [-1,1]) {
        if (costa) continue;
        const x=4.72*k, z=4.5*j;
        if (j < 0 && !city) {
          ranchYard(border,x,z,k<0);
          if (k < 0) {
            this.millBlades = createMillBlades(x - 1.32, 2.74, z + 0.94);
            this.group.add(this.millBlades);
          }
          continue;
        }
        border.box(city?'#b8583c':'#88472f',x,.54,z,3.7,1.1,2.7);
        for(let i=-3;i<=3;i++){
          const color=i%2?'#fff0c8':j*k>0?(city?'#e8436d':'#de5641'):(city?'#209e94':'#149f94');
          border.box(color,x+i*.57,1.86,z,.58,.32,3.4);
          border.ball(color,x+i*.57,1.66,z+1.6,.32);
        }
        for(let i=0;i<4;i++) border.ball(i%2?'#f49027':'#ce3022',x-1+i*.64,1.12,z+1.46,.32);
        if (city) {
          // Tianguis café umbrella beside Barrio del Comal stalls
          border.box('#5C341B', x - 1.8 * k, 0.72, z - 1.2 * j, 0.08, 1.45, 0.08);
          border.add(new THREE.ConeGeometry(0.85, 0.36, 8), k * j > 0 ? '#F29F05' : '#D93D7A', x - 1.8 * k, 1.52, z - 1.2 * j);
        }
      }
    }
    this.group.add(border.bake());
    const grass=document.createElement('canvas')
    grass.width=grass.height=512
    const ctx=grass.getContext('2d')!
    ctx.fillStyle='#fff'
    ctx.fillRect(0,0,512,512)
    ctx.fillStyle='#36552225'
    for(let i=0;i<490;i++)ctx.fillRect((i*71)%512,(i*183+i*i)%512,3,1.6)
    this.groundMat.map=new THREE.CanvasTexture(grass)


    // Subtle warm path ring inside the felt to visually separate the tiny plaque from property cards
    const ringMat = new THREE.MeshStandardMaterial({ color: '#D6C49D', roughness: 0.95 });
    const pad = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.04, 5.4), ringMat);
    pad.position.set(0, 0.015, 0);
    pad.receiveShadow = true;
    this.group.add(pad);

    // ONE small compact Center Event Plaque (~4% of board area)
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(8.8, 0.16, 4.6),
      new THREE.MeshStandardMaterial({ color: '#5C351B', roughness: 0.86 }),
    );
    plinth.position.set(0, 0.08, 0);
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    this.group.add(plinth);

    this.plaqueTex = createCenterEventTexture(
      {
        tag: 'Monopolio Bravío',
        title: 'Listo para empezar',
        detail: 'Toca una finca para ver su detalle',
        accentColor: '#8A5A32',
        badgeColor: '#5C351B',
      },
      this.maxAnisotropy,
    );
    this.plaqueFaceMat = new THREE.MeshStandardMaterial({
      map: this.plaqueTex,
      roughness: 0.72,
    });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 4.25), this.plaqueFaceMat);
    face.rotation.x = -Math.PI / 2;
    face.position.set(0, 0.168, 0);
    face.receiveShadow = true;
    this.group.add(face);
    for(const part of [face,pad,plinth])part.scale.set(.94,part===face?.94:1,.94);
  }

  private buildEventDisplay(state: GameState, myPlayerId: string | null): CenterEventDisplay {
    const currentId = state.turnOrder[state.currentTurnIndex];
    const current = state.players.find((p) => p.id === currentId);
    const isMyTurn = Boolean(myPlayerId && currentId === myPlayerId);
    const seasonLabel = SEASON_META[state.season].label;
    const diceDetail = state.lastDice
      ? `Dados: ${state.lastDice[0]} + ${state.lastDice[1]} = ${state.lastDice[0] + state.lastDice[1]}`
      : `${seasonLabel} · Ronda ${state.roundNumber}`;

    if (state.phase === 'finished') {
      const winner = state.players.find((p) => p.id === state.winnerId);
      return {
        tag: 'Partida terminada',
        title: state.coopWon
          ? '¡Centro Comunitario restaurado!'
          : winner
            ? `Gana ${winner.name}`
            : 'Fin de partida',
        detail: `Ronda ${state.roundNumber} · ${seasonLabel}`,
        accentColor: '#D69412',
        badgeColor: '#E8A328',
        badgeTextColor: '#3E210F',
      };
    }

    if (state.phase === 'auction' && state.auction) {
      const tile = tilesFor(state.config.map)[state.auction.tileId];
      const leader = state.players.find((p) => p.id === state.auction!.highestBidderId);
      return {
        tag: 'Subasta',
        title: tile?.name ?? 'Propiedad',
        detail: leader
          ? `Mejor puja: $${state.auction.highestBid} (${leader.name})`
          : `Sin pujas · Base $${state.auction.highestBid}`,
        accentColor: '#D68618',
        badgeColor: '#E8A328',
        badgeTextColor: '#3E210F',
      };
    }

    if (state.phase === 'resolving_debt' && state.pendingDebt) {
      const debtor = state.players.find((p) => p.id === state.pendingDebt!.debtorId);
      return {
        tag: 'Pago pendiente',
        title: `${debtor?.name ?? 'Vecino'}: $${state.pendingDebt.amount}`,
        detail: state.pendingDebt.reason,
        accentColor: '#B8442C',
        badgeColor: '#CC593D',
      };
    }

    if (state.activeEvent) {
      return {
        tag: 'Evento actual',
        title: state.activeEvent.title,
        detail: state.activeEvent.description || diceDetail,
        accentColor: '#3F8B4F',
        badgeColor: '#2F7A3E',
      };
    }

    if (state.phase === 'awaiting_buy' && state.pendingTileId !== null) {
      const tile = tilesFor(state.config.map)[state.pendingTileId];
      const basePrice = tile.price ?? 0;
      const buyPrice = getPropertyBuyPrice(state, tile);
      const priceLabel = buyPrice < basePrice ? `$${buyPrice} (antes $${basePrice})` : `$${buyPrice}`;
      return {
        tag: isMyTurn ? 'Tu decisión' : `Turno: ${current?.name ?? '...'}`,
        title: `¿Comprar ${tile.name}?`,
        detail: `Precio: ${priceLabel} · ${diceDetail}`,
        accentColor: '#3F8B4F',
        badgeColor: '#2F7A3E',
      };
    }

    const potSuffix = (state.freeParkingPot ?? 0) > 0 && state.config.houseRules?.freeParkingPot
      ? ` · Bote $${state.freeParkingPot}`
      : '';

    if (state.phase === 'rolling') {
      return {
        tag: isMyTurn ? 'Tu turno' : 'Turno actual',
        title: isMyTurn ? 'Tira los dados' : `Turno de ${current?.name ?? '...'}`,
        detail: current?.inJail ? `En la Cárcel · Dobles, fianza o carta` : `${diceDetail}${potSuffix}`,
        accentColor: current?.inJail ? '#4B5563' : isMyTurn ? '#D69412' : '#7A4E2D',
        badgeColor: current?.inJail ? '#374151' : isMyTurn ? '#E8A328' : '#6B3E22',
        badgeTextColor: current?.inJail ? '#FFFDF5' : isMyTurn ? '#3E210F' : '#FFFDF5',
      };
    }

    if (state.phase === 'turn_end') {
      const extra = state.rolledDoubles && !current?.inJail;
      return {
        tag: extra ? 'Dobles' : isMyTurn ? 'Tu turno' : 'Turno actual',
        title: extra ? '¡Vuelve a tirar!' : isMyTurn ? 'Terminar turno' : `${current?.name ?? '...'} termina`,
        detail: `${diceDetail}${potSuffix}`,
        accentColor: extra ? '#D69412' : '#5C351B',
        badgeColor: extra ? '#E8A328' : '#5C351B',
        badgeTextColor: extra ? '#3E210F' : '#FFFDF5',
      };
    }

    return {
      tag: 'Turno actual',
      title: current ? current.name : 'Monopolio Bravío',
      detail: `${diceDetail}${potSuffix}`,
      accentColor: '#8A5A32',
      badgeColor: '#5C351B',
    };
  }

  public updateCenterEvent(state: GameState, myPlayerId: string | null): void {
    const display = this.buildEventDisplay(state, myPlayerId);
    const key = `${display.tag}|${display.title}|${display.detail}|${display.accentColor}|${display.badgeColor}`;
    if (key === this.lastPlaqueKey) return;
    this.lastPlaqueKey = key;

    const oldTex = this.plaqueTex;
    this.plaqueTex = createCenterEventTexture(display, this.maxAnisotropy);
    this.plaqueFaceMat.map = this.plaqueTex;
    this.plaqueFaceMat.needsUpdate = true;
    oldTex?.dispose();
  }

  public setSeason(season: Season): void {
    if (season === 'primavera') {
      this.groundMat.color.set('#a5ce67');
    } else if (season === 'verano') {
      this.groundMat.color.set('#7EB068');
    } else if (season === 'otono') {
      this.groundMat.color.set('#B8A366');
    } else {
      this.groundMat.color.set('#D9E4EC');
    }
  }

  public update(dt: number, elapsed: number, reducedMotion: boolean, activePlayerPos?: THREE.Vector3): void {
    if (this.chibis.length === 0) {
      const specs: Array<{
        palette: { body: string; head: string; hat?: string; accent: string };
        waypoints: Array<[number, number]>;
        speed: number;
        scale: number;
        isCritter?: boolean;
        isCart?: boolean;
      }> = this.isCosta
        ? [
            // 6 sailor / fisherman chibis patrolling the coastal boardwalk ring (±9.55)
            { palette: { body: '#1e3a5f', head: '#f5cfa3', hat: '#fffdf7', accent: '#ffffff' }, waypoints: [[-7.2, 9.55], [7.2, 9.55], [7.2, 9.15], [-7.2, 9.15]], speed: 0.14, scale: 1.45 },
            { palette: { body: '#f4b400', head: '#e8bc8c', hat: '#1e3a5f', accent: '#fff4d6' }, waypoints: [[7.2, -9.55], [-7.2, -9.55], [-7.2, -9.15], [7.2, -9.15]], speed: 0.13, scale: 1.45 },
            { palette: { body: '#e05a47', head: '#f7d6b0', hat: '#fffdf7', accent: '#ffe66d' }, waypoints: [[9.55, -6.5], [9.55, 6.5], [9.15, 6.5], [9.15, -6.5]], speed: 0.12, scale: 1.45 },
            { palette: { body: '#0e8aa3', head: '#f2c89b', hat: '#f2c14e', accent: '#ffffff' }, waypoints: [[-9.55, 6.5], [-9.55, -6.5], [-9.15, -6.5], [-9.15, 6.5]], speed: 0.13, scale: 1.45 },
            { palette: { body: '#2ec4b6', head: '#f3cfa0', hat: '#1e3a5f', accent: '#fffdf7' }, waypoints: [[-3.5, 9.55], [3.5, 9.55], [3.5, -9.55], [-3.5, -9.55]], speed: 0.11, scale: 1.4 },
            { palette: { body: '#fffdf7', head: '#ecc49b', hat: '#e05a47', accent: '#1e3a5f' }, waypoints: [[9.55, 2.5], [9.55, -2.5], [-9.55, -2.5], [-9.55, 2.5]], speed: 0.1, scale: 1.4 },
            // Coastal paleta/ice-cream cart
            { palette: { body: '#0e8aa3', head: '#ff6b6b', accent: '#fffdf7' }, waypoints: [[-5.5, 9.55], [5.5, 9.55], [9.55, 5.5], [9.55, -5.5]], speed: 0.08, scale: 1.25, isCart: true },
            // 2 coastal seagulls/crabs trotting
            { palette: { body: '#fffdf7', head: '#fffdf7', accent: '#ff9f1c' }, waypoints: [[-6.5, 9.4], [0, 9.4], [0, 9.8], [-6.5, 9.8]], speed: 0.2, scale: 1.3, isCritter: true },
            { palette: { body: '#e05a47', head: '#e05a47', accent: '#ffd166' }, waypoints: [[9.4, -4.5], [9.4, 2.5], [9.8, 2.5], [9.8, -4.5]], speed: 0.18, scale: 1.25, isCritter: true },
          ]
        : [
            // 6 chibi villagers patrolling all 4 sides of the visible inner ring (±9.55)
            { palette: { body: '#e05a47', head: '#f5cfa3', hat: '#f2c14e', accent: '#fff4d6' }, waypoints: [[-7.2, 9.55], [7.2, 9.55], [7.2, 9.15], [-7.2, 9.15]], speed: 0.14, scale: 1.45 },
            { palette: { body: '#3b82a6', head: '#e8bc8c', hat: '#8c5a32', accent: '#ffd166' }, waypoints: [[7.2, -9.55], [-7.2, -9.55], [-7.2, -9.15], [7.2, -9.15]], speed: 0.13, scale: 1.45 },
            { palette: { body: '#d977a6', head: '#f7d6b0', accent: '#fffae5' }, waypoints: [[9.55, -6.5], [9.55, 6.5], [9.15, 6.5], [9.15, -6.5]], speed: 0.12, scale: 1.45 },
            { palette: { body: '#4ea86a', head: '#f2c89b', hat: '#d9534f', accent: '#ffe680' }, waypoints: [[-9.55, 6.5], [-9.55, -6.5], [-9.15, -6.5], [-9.15, 6.5]], speed: 0.13, scale: 1.45 },
            { palette: { body: '#f08a24', head: '#f3cfa0', hat: '#5c3b1e', accent: '#fff3d1' }, waypoints: [[-3.5, 9.55], [3.5, 9.55], [3.5, -9.55], [-3.5, -9.55]], speed: 0.11, scale: 1.4 },
            { palette: { body: '#7c5cbf', head: '#ecc49b', hat: '#f6d55c', accent: '#ffffff' }, waypoints: [[9.55, 2.5], [9.55, -2.5], [-9.55, -2.5], [-9.55, 2.5]], speed: 0.1, scale: 1.4 },
            // Street vendor cart rolling along the visible south/east inner ring
            { palette: { body: '#c44536', head: '#ffdd67', accent: '#fff8e7' }, waypoints: [[-5.5, 9.55], [5.5, 9.55], [9.55, 5.5], [9.55, -5.5]], speed: 0.08, scale: 1.25, isCart: true },
            // 2 critters trotting along the visible inner ring
            { palette: { body: '#e3b35c', head: '#e3b35c', accent: '#5a3b22' }, waypoints: [[-6.5, 9.4], [0, 9.4], [0, 9.8], [-6.5, 9.8]], speed: 0.2, scale: 1.35, isCritter: true },
            { palette: { body: '#fffaf0', head: '#fffaf0', accent: '#e05a3a' }, waypoints: [[9.4, -4.5], [9.4, 2.5], [9.8, 2.5], [9.8, -4.5]], speed: 0.18, scale: 1.3, isCritter: true },
          ];
      if (this.isCosta) {
        // Dedicated coastal center landmarks: red-and-white Lighthouse, sailboats, and palm trees
        const coast = new Diorama();
        // Striped Lighthouse (faro)
        coast.add(new THREE.CylinderGeometry(0.45, 0.72, 0.9, 12), '#e04f3e', 0, 0.5, -5.1);
        coast.add(new THREE.CylinderGeometry(0.4, 0.45, 0.85, 12), '#fffdf7', 0, 1.35, -5.1);
        coast.add(new THREE.CylinderGeometry(0.35, 0.4, 0.8, 12), '#e04f3e', 0, 2.15, -5.1);
        coast.add(new THREE.CylinderGeometry(0.32, 0.32, 0.42, 10), '#ffe66d', 0, 2.74, -5.1);
        coast.add(new THREE.ConeGeometry(0.46, 0.52, 12), '#c43e2f', 0, 3.18, -5.1);
        // Tiny sailboats in the cove
        for (const [sx, sz] of [[-1.1, 5.1], [1.1, 4.9]] as const) {
          coast.box('#7f4f24', sx, 0.42, sz, 0.72, 0.18, 0.32);
          coast.box('#fffdf7', sx, 0.78, sz, 0.06, 0.65, 0.06);
          coast.add(new THREE.ConeGeometry(0.28, 0.58, 3), '#fffdf7', sx + 0.14, 0.82, sz);
        }
        // Corner palm trees
        for (const [px, pz] of [[-7.2, -7.2], [7.2, -7.2], [7.2, 7.2], [-7.2, 7.2]] as const) {
          coast.box('#8d5b34', px, 0.75, pz, 0.18, 1.4, 0.18);
          for (let f = 0; f < 5; f++) {
            const ang = (f * Math.PI * 2) / 5;
            coast.box('#2e9e5b', px + Math.cos(ang) * 0.42, 1.5, pz + Math.sin(ang) * 0.42, 0.72, 0.09, 0.24, 0, ang);
          }
        }
        this.group.add(coast.bake());
      }
      // Farm animals strolling along the visible inner dirt ring in Valle del Agave
      if (!this.isCosta && !this.isCity) {
        const animalSpecs: Array<{ kind: 'cow' | 'pig' | 'sheep' | 'hen'; waypoints: Array<[number, number]>; speed: number; scale: number }> = [
          { kind: 'cow', waypoints: [[-6.8, 9.55], [6.8, 9.55], [6.8, 9.15], [-6.8, 9.15]], speed: 0.11, scale: 1.55 },
          { kind: 'pig', waypoints: [[6.8, -9.55], [-6.8, -9.55], [-6.8, -9.15], [6.8, -9.15]], speed: 0.15, scale: 1.4 },
          { kind: 'sheep', waypoints: [[9.55, -6.2], [9.55, 6.2], [9.15, 6.2], [9.15, -6.2]], speed: 0.13, scale: 1.4 },
          { kind: 'hen', waypoints: [[-9.55, 5.8], [-9.55, -5.8], [-9.15, -5.8], [-9.15, 5.8]], speed: 0.22, scale: 1.3 },
        ];
        animalSpecs.forEach((a, i) => {
          const g = createFarmAnimal(a.kind);
          g.scale.setScalar(a.scale);
          g.position.set(a.waypoints[0][0], 0.08, a.waypoints[0][1]);
          this.group.add(g);
          this.chibis.push({
            group: g,
            waypoints: a.waypoints,
            speed: a.speed,
            progress: i * 0.72,
            phase: i * 1.9,
            isCritter: true,
          });
        });
      }

      specs.forEach((s, i) => {
        const g = s.isCart ? createVendorCart(s.palette) : createChibiNpc(s.palette, s.isCritter);
        g.scale.setScalar(s.scale);
        g.position.set(s.waypoints[0][0], 0.08, s.waypoints[0][1]);
        this.group.add(g);
        this.chibis.push({
          group: g,
          waypoints: s.waypoints,
          speed: s.speed,
          progress: i * 0.55,
          phase: i * 1.3,
          isCritter: s.isCritter || s.isCart,
        });
      });

      // 4 colorful balloon clusters near the 4 inner corners
      const balloonColors = ['#ff5e7e', '#ffbe0b', '#3a86ff', '#2ec4b6'];
      for (const [bx, bz] of [[-8.2, -8.2], [8.2, -8.2], [8.2, 8.2], [-8.2, 8.2]] as const) {
        const bg = new THREE.Group();
        const bd = new Diorama();
        bd.box('#6b4f35', 0, 0.55, 0, 0.04, 1.1, 0.04);
        for (let b = 0; b < 3; b++) {
          const ang = (b * Math.PI * 2) / 3;
          bd.ball(balloonColors[(b + (bx > 0 ? 1 : 0)) % balloonColors.length], Math.cos(ang) * 0.22, 1.32 + b * 0.12, Math.sin(ang) * 0.22, 0.2);
        }
        bg.add(bd.bake());
        bg.position.set(bx, 0.05, bz);
        this.balloons.push(bg);
        this.group.add(bg);
      }

      // 4 fluttering butterflies (or white seagulls in Puerto Brisa) gliding over the inner ring
      const bfColors = this.isCosta
        ? ['#fffdf7', '#f7fafc', '#fffdf7', '#f0f4f8']
        : ['#ffde59', '#ff85a1', '#72efdd', '#ff9f1c'];
      const bfGeo = new THREE.OctahedronGeometry(this.isCosta ? 0.16 : 0.11, 0);
      for (let i = 0; i < 4; i++) {
        const mat = new THREE.MeshBasicMaterial({ color: bfColors[i] });
        const mesh = new THREE.Mesh(bfGeo, mat);
        if (this.isCosta) mesh.scale.set(1.6, 0.35, 0.9);
        const cx = i % 2 === 0 ? -5 : 5;
        const cz = i < 2 ? 9.4 : -9.4;
        mesh.position.set(cx, this.isCosta ? 2.45 : 1.65, cz);
        this.butterflies.push({ mesh, center: [cx, cz], phase: i * 1.57, speed: 1.4 + i * 0.15 });
        this.group.add(mesh);
      }

      // 6 soft chimney smoke puffs rising above the ranch yards
      const smokeGeo = new THREE.SphereGeometry(0.18, 6, 6);
      for (let i = 0; i < 6; i++) {
        const mat = new THREE.MeshBasicMaterial({ color: '#f7f5f0', transparent: true, opacity: 0.4 });
        const mesh = new THREE.Mesh(smokeGeo, mat);
        const base: [number, number, number] = i < 3 ? [-4.72, 2.7, -4.9] : [4.72, 2.7, -4.9];
        mesh.position.set(base[0], base[1], base[2]);
        this.smokePuffs.push({ mesh, base, phase: (i % 3) / 3 });
        this.group.add(mesh);
      }
    }
    if (this.millBlades && !reducedMotion) {
      this.millBlades.rotation.z -= dt * 0.65;
    }
    if (!reducedMotion) {
      for (let i = 0; i < this.fountainCrests.length; i++) {
        const crest = this.fountainCrests[i];
        const t = (elapsed * 0.65 + i * 0.5) % 1;
        crest.scale.setScalar(0.85 + t * 0.95);
        (crest.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.55;
      }
      for (const c of this.chibis) {
        c.progress = (c.progress + dt * c.speed) % c.waypoints.length;
        const idx = Math.floor(c.progress);
        const next = (idx + 1) % c.waypoints.length;
        const frac = c.progress - idx;
        const [x0, z0] = c.waypoints[idx];
        const [x1, z1] = c.waypoints[next];
        const px = x0 + (x1 - x0) * frac;
        const pz = z0 + (z1 - z0) * frac;
        c.group.position.x = px;
        c.group.position.z = pz;

        // Wave / double-hop greeting when the active player passes nearby
        const nearPlayer =
          !c.isCritter &&
          activePlayerPos &&
          Math.hypot(activePlayerPos.x - px, activePlayerPos.z - pz) < 3.6;
        if (nearPlayer && activePlayerPos) {
          c.group.position.y = 0.08 + Math.abs(Math.sin(elapsed * 14 + c.phase)) * 0.22;
          c.group.rotation.y = Math.atan2(activePlayerPos.x - px, activePlayerPos.z - pz);
        } else {
          c.group.position.y = 0.08 + Math.abs(Math.sin(elapsed * 7 + c.phase)) * (c.isCritter ? 0.04 : 0.08);
          c.group.rotation.y = Math.atan2(x1 - x0, z1 - z0);
        }
      }
      for (let i = 0; i < this.balloons.length; i++) {
        this.balloons[i].position.y = 0.05 + Math.sin(elapsed * 2.1 + i * 1.4) * 0.1;
      }
      for (const bf of this.butterflies) {
        const a = elapsed * bf.speed + bf.phase;
        bf.mesh.position.x = bf.center[0] + Math.sin(a) * 1.6;
        bf.mesh.position.z = bf.center[1] + Math.sin(a * 2) * 0.65;
        bf.mesh.position.y = 1.65 + Math.cos(a * 3) * 0.22;
        bf.mesh.scale.x = 0.6 + Math.abs(Math.sin(elapsed * 18 + bf.phase)) * 0.8;
      }
      for (const puff of this.smokePuffs) {
        const t = (elapsed * 0.35 + puff.phase) % 1;
        puff.mesh.position.x = puff.base[0] + Math.sin(t * 4 + puff.phase * 6) * 0.22;
        puff.mesh.position.y = puff.base[1] + t * 1.5;
        puff.mesh.position.z = puff.base[2];
        puff.mesh.scale.setScalar(0.6 + t * 1.2);
        (puff.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.38;
      }
    }
  }

  public dispose(): void {
    this.plaqueTex?.dispose();
    this.plaqueTex = null;
    this.groundMat.map?.dispose();
    this.plaqueFaceMat.dispose();
    if (this.millBlades) {
      this.millBlades.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          (obj.material as THREE.Material).dispose();
        }
      });
    }
    for (const c of this.chibis) {
      c.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          (obj.material as THREE.Material).dispose();
        }
      });
    }
    this.chibis = [];
    for (const bg of this.balloons) {
      bg.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          (obj.material as THREE.Material).dispose();
        }
      });
    }
    this.balloons = [];
    for (const bf of this.butterflies) {
      bf.mesh.geometry.dispose();
      (bf.mesh.material as THREE.Material).dispose();
    }
    this.butterflies = [];
    for (const puff of this.smokePuffs) {
      puff.mesh.geometry.dispose();
      (puff.mesh.material as THREE.Material).dispose();
    }
    this.smokePuffs = [];
    for (const crest of this.fountainCrests) {
      crest.geometry.dispose();
      (crest.material as THREE.Material).dispose();
    }
    this.fountainCrests = [];
  }
}

function createVendorCart(palette: { body: string; head: string; accent: string }): THREE.Group {
  const g = new THREE.Group();
  const d = new Diorama();
  d.box(palette.body, 0, 0.24, 0, 0.56, 0.32, 0.36);
  d.box(palette.accent, 0, 0.42, 0, 0.58, 0.06, 0.38);
  d.box('#6b4f35', 0, 0.65, 0, 0.05, 0.55, 0.05);
  d.add(new THREE.ConeGeometry(0.42, 0.18, 6), palette.head, 0, 0.96, 0);
  for (const wx of [-0.24, 0.24]) d.add(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 8), '#3b2b20', wx, 0.11, 0.18);
  g.add(d.bake());
  return g;
}

function createFarmAnimal(kind: 'cow' | 'pig' | 'sheep' | 'hen'): THREE.Group {
  const g = new THREE.Group();
  const d = new Diorama();
  if (kind === 'cow') {
    d.box('#fffaf0', 0, 0.28, 0, 0.34, 0.26, 0.52);
    d.box('#2b2623', 0.08, 0.32, -0.06, 0.2, 0.2, 0.22);
    d.box('#2b2623', -0.1, 0.26, 0.14, 0.18, 0.16, 0.18);
    d.box('#fffaf0', 0, 0.38, 0.32, 0.26, 0.24, 0.24);
    d.box('#f2b6b6', 0, 0.32, 0.45, 0.22, 0.12, 0.08);
    for (const lx of [-0.11, 0.11]) {
      for (const lz of [-0.18, 0.18]) d.box('#3b332f', lx, 0.1, lz, 0.08, 0.2, 0.08);
    }
  } else if (kind === 'pig') {
    d.box('#f7a8b8', 0, 0.2, 0, 0.28, 0.22, 0.4);
    d.ball('#f7a8b8', 0, 0.24, 0.22, 0.13);
    d.box('#e57a92', 0, 0.21, 0.34, 0.14, 0.1, 0.06);
    for (const lx of [-0.09, 0.09]) {
      for (const lz of [-0.13, 0.13]) d.box('#e57a92', lx, 0.08, lz, 0.07, 0.14, 0.07);
    }
  } else if (kind === 'sheep') {
    d.ball('#fffdf7', 0, 0.26, 0, 0.22);
    d.ball('#f5efe0', -0.1, 0.25, -0.1, 0.16);
    d.ball('#3b332f', 0, 0.3, 0.24, 0.12);
    for (const lx of [-0.09, 0.09]) {
      for (const lz of [-0.12, 0.12]) d.box('#3b332f', lx, 0.09, lz, 0.06, 0.18, 0.06);
    }
  } else {
    d.ball('#fffaf0', 0, 0.18, 0, 0.15);
    d.ball('#fffaf0', 0, 0.3, 0.1, 0.1);
    d.box('#e03e36', 0, 0.39, 0.1, 0.06, 0.08, 0.12);
    d.box('#f4a226', 0, 0.29, 0.2, 0.06, 0.05, 0.09);
  }
  g.add(d.bake());
  return g;
}

function createChibiNpc(
  palette: { body: string; head: string; hat?: string; accent: string },
  isCritter = false,
): THREE.Group {
  const g = new THREE.Group();
  const d = new Diorama();
  if (isCritter) {
    d.ball(palette.body, 0, 0.14, 0, 0.14);
    d.ball(palette.head, 0, 0.22, 0.13, 0.09);
    d.box(palette.accent, 0, 0.26, 0.16, 0.06, 0.05, 0.06);
  } else {
    d.box(palette.body, 0, 0.16, 0, 0.22, 0.24, 0.18);
    d.box(palette.accent, 0, 0.22, 0.02, 0.24, 0.07, 0.2);
    d.ball(palette.head, 0, 0.39, 0, 0.15);
    if (palette.hat) {
      d.add(new THREE.CylinderGeometry(0.11, 0.23, 0.05, 10), palette.hat, 0, 0.51, 0);
      d.add(new THREE.CylinderGeometry(0.08, 0.1, 0.09, 8), palette.hat, 0, 0.56, 0);
    }
  }
  g.add(d.bake());
  return g;
}

function createMillBlades(x: number, y: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const art = new Diorama();
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    art.box(i % 2 ? '#ffce58' : '#369886', 0.65 * Math.cos(angle), 0.65 * Math.sin(angle), 0, 1.12, 0.25, 0.08, angle);
  }
  art.ball('#85412d', 0, 0, 0.08, 0.22);
  g.add(art.bake());
  return g;
}

// Static architecture shares the garden's draw call.
function ranchYard(d: Diorama, x:number, z:number, mill:boolean) {
  const cream='#ffedbc', cedar='#85412d', clay='#c74428';
  d.box('#d7aa61',x,.06,z,4.2,.09,3.7);
  for (const side of [-1,1]) {
    for(let n=-2;n<=2;n++) d.box(cream,x+side*2,.42,z+n*.83,.13,.81,.13);
    for(const y of [.32,.62]) d.box(cedar,x+side*2,y,z,.1,.1,3.4);
  }
  d.box(cream,x,.86,z-.4,2.8,1.6,1.85);
  d.box(cedar,x,.71,z+.55,.83,1.32,.09);
  for(const side of [-1,1]) {
    d.box('#175359',x+side*.91,1,z+.55,.53,.69,.1);
    d.box(cedar,x+side*.91,.61,z+.62,.69,.1,.19);
    d.box(cream,x+side*.91,1,z+.62,.06,.67,.05);
    d.box(clay,x+side*.79,1.99,z-.4,1.84,.19,2.36,-side*.45);
    for(let j=-5;j<=5;j++)
      d.box('#ef7241',x+side*.79,2.09,z-.4+j*.218,1.83,.07,.07,-side*.45);
    for(let i=0;i<3;i++){
      const a=x+side*(.73+i*.37);
      for(let k=-2;k<=2;k++) d.box(k%2?'#167561':'#419981',a+k*.059,.29,z+1.36,.08,.49,.11,k*.46);
    }
  }
  d.box('#ffb851',x,2.49,z-.4,.19,.16,2.48);
  // Charming sheep / hens in the central ranch yard
  for (const [ox, oz] of [[1.15, 1.05], [-0.95, 1.2]] as const) {
    d.ball('#fff8e6', x + ox, 0.34, z + oz, 0.24);
    d.ball('#fff8e6', x + ox - 0.14, 0.32, z + oz + 0.08, 0.19);
    d.ball('#43302b', x + ox + 0.18, 0.38, z + oz + 0.06, 0.12);
    for (const lx of [-0.08, 0.08]) d.box('#43302b', x + ox + lx, 0.14, z + oz, 0.06, 0.2, 0.06);
  }
  if (mill) {
    d.add(new THREE.CylinderGeometry(.44,.67,2.8,12),cream,x-1.32,1.5,z+.32);
    d.add(new THREE.ConeGeometry(.68,.79,12),clay,x-1.32,3.27,z+.32);
  }
}
