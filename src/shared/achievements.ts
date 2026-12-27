import { GROUP_META } from './board';
import { RANCH_DISCOVERIES } from './content';
import { hashSeed, mulberry32 } from './rng';
import type { GameState, PlayerStats } from './types';

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  icon: string;
  xp: number;
  condition: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id:'ranch_event',title:'Día de fiesta',description:'Participa en un evento del rancho.',icon:'festival',xp:75,condition:'Juega una ronda con un evento activo' },
  { id:'secret_scout',title:'Ojo de lince',description:'Encuentra un secreto del rancho.',icon:'telescope',xp:90,condition:'1 descubrimiento' },
  { id:'secret_keeper',title:'Guardián de los secretos',description:'Encuentra 2 secretos del rancho.',icon:'gem',xp:150,condition:'2 descubrimientos' },
  { id:'secret_master',title:'Leyenda de los Secretos',description:'Encuentra los 4 secretos del rancho.',icon:'gem',xp:220,condition:'4 descubrimientos' },
  { id:'flash',title:'Rayo de oro',description:'Gana en Relámpago.',icon:'star',xp:125,condition:'Victoria en Relámpago' },
  { id:'harvest',title:'Doble oficio',description:'Construye y cobra renta en una partida.',icon:'barn',xp:85,condition:'1 mejora y 1 renta' },
  { id: 'first_buy', title: 'Primera Parcela', description: 'Compra tu primera propiedad en el valle.', icon: 'seed', xp: 50, condition: '1 propiedad comprada' },
  { id: 'land_baron', title: 'Dueño del Valle', description: 'Compra 5 propiedades en una partida.', icon: 'house', xp: 100, condition: '5 propiedades compradas' },
  { id: 'property_mogul', title: 'Cacique del Valle', description: 'Compra 8 propiedades en una partida.', icon: 'crown', xp: 180, condition: '8 propiedades compradas' },
  { id: 'full_group', title: 'Color Completo', description: 'Consigue todas las fincas de un mismo grupo.', icon: 'star', xp: 120, condition: '1 grupo completo' },
  { id: 'first_build', title: 'Primer Granero', description: 'Construye tu primera mejora agrícola.', icon: 'barn', xp: 60, condition: '1 mejora construida' },
  { id: 'master_builder', title: 'Arquitecto Rural', description: 'Construye 5 mejoras en una partida.', icon: 'hammer', xp: 150, condition: '5 mejoras construidas' },
  { id: 'finca_completa', title: 'Hacienda Dorada', description: 'Lleva una propiedad al nivel máximo (5).', icon: 'crown', xp: 200, condition: 'Propiedad nivel 5' },
  { id: 'rent_collector', title: 'Buena Cosecha', description: 'Cobra $500 en rentas en una partida.', icon: 'coin', xp: 110, condition: '$500 en rentas' },
  { id: 'rent_tycoon', title: 'Tesoro del Rancho', description: 'Cobra $1,500 en rentas en una partida.', icon: 'gem', xp: 220, condition: '$1,500 en rentas' },
  { id: 'big_spender', title: 'Mano Abierta', description: 'Paga $600 en rentas y sigue en pie.', icon: 'coin', xp: 110, condition: '$600 pagados sin quebrar' },
  { id: 'handshake', title: 'Trato de palabra', description: 'Termina con una zona completa tras hacer un trueque.', icon: 'trade', xp: 110, condition: '1 trueque y 1 zona completa al cierre' },
  { id: 'first_trade', title: 'Buen Trato', description: 'Completa un trueque con otro jugador.', icon: 'trade', xp: 80, condition: '1 trueque completado' },
  { id: 'trade_broker', title: 'Padrino del Trueque', description: 'Completa 2 trueques en una partida.', icon: 'trade', xp: 140, condition: '2 trueques completados' },
  { id: 'auction_winner', title: 'Martillo de Oro', description: 'Gana una subasta de propiedad.', icon: 'hammer', xp: 90, condition: '1 subasta ganada' },
  { id: 'lucky_doubles', title: 'Doble Suerte', description: 'Saca dobles 3 veces en una partida.', icon: 'dice', xp: 75, condition: '3 dobles sacados' },
  { id: 'plaza_regular', title: 'Viajero del Sol', description: 'Pasa por Plaza del Gallo 4 veces.', icon: 'sun', xp: 90, condition: '4 vueltas completas' },
  { id: 'rich_farmer', title: 'Alcancía Llena', description: 'Acumula $2,500 en efectivo.', icon: 'coin', xp: 140, condition: '$2,500 en efectivo' },
  { id: 'barrio_bonus', title: 'Pilón del Comal', description: 'Compra 3 locales en Barrio del Comal.', icon: 'festival', xp: 100, condition: '3 compras en el Barrio' },
  { id: 'coop_hero', title: 'Espíritu de Pueblo', description: 'Gana una partida en modo Cooperativo.', icon: 'wheat', xp: 180, condition: 'Victoria cooperativa' },
  { id: 'first_win', title: 'Campeón del Rancho', description: 'Gana tu primera partida de Rancho Bravío.', icon: 'trophy', xp: 200, condition: '1 victoria' },
  { id: 'veteran_turn', title: 'Granjero Constante', description: 'Juega al menos 10 turnos en una partida.', icon: 'clock', xp: 60, condition: '10 turnos jugados' },
];

export const FARMER_TITLES: { minLevel: number; title: string }[] = [
  { minLevel: 1, title: 'Semillero Novato' },
  { minLevel: 3, title: 'Hortelano Alegre' },
  { minLevel: 5, title: 'Granjero del Valle' },
  { minLevel: 8, title: 'Maestro de Graneros' },
  { minLevel: 12, title: 'Guardián de la Cosecha' },
  { minLevel: 16, title: 'Hacendado Dorado' },
  { minLevel: 20, title: 'Leyenda de Rancho Bravío' },
];

export function getLevelFromXp(xp: number): {
  level: number;
  title: string;
  currentXp: number;
  nextLevelXp: number;
  progressPct: number;
} {
  const safeXp = Math.max(0, Math.floor(xp));
  const perLevel = 250;
  const level = Math.floor(safeXp / perLevel) + 1;
  const currentXp = safeXp % perLevel;
  const nextLevelXp = perLevel;
  const progressPct = Math.round((currentXp / nextLevelXp) * 100);

  let title = FARMER_TITLES[0].title;
  for (const t of FARMER_TITLES) {
    if (level >= t.minLevel) title = t.title;
  }

  return { level, title, currentXp, nextLevelXp, progressPct };
}

export interface DailyMissionDef {
  id: string;
  title: string;
  description: string;
  icon: string;
  target: number;
  metric: 'propertiesBought' | 'buildsDone' | 'rentCollected' | 'turnsTaken' | 'tradesCompleted';
  rewardXp: number;
}

const MISSION_POOL: DailyMissionDef[] = [
  { id: 'm_buy_2', title: 'Comprador Madrugador', description: 'Compra 2 propiedades hoy.', icon: 'house', target: 2, metric: 'propertiesBought', rewardXp: 80 },
  { id: 'm_buy_4', title: 'Terrateniente del Día', description: 'Compra 4 propiedades hoy.', icon: 'crown', target: 4, metric: 'propertiesBought', rewardXp: 130 },
  { id: 'm_build_2', title: 'Obra en el Rancho', description: 'Construye 2 mejoras hoy.', icon: 'barn', target: 2, metric: 'buildsDone', rewardXp: 90 },
  { id: 'm_rent_300', title: 'Cosecha Activa', description: 'Cobra $300 en rentas hoy.', icon: 'coin', target: 300, metric: 'rentCollected', rewardXp: 100 },
  { id: 'm_rent_600', title: 'Recaudador Dorado', description: 'Cobra $600 en rentas hoy.', icon: 'gem', target: 600, metric: 'rentCollected', rewardXp: 140 },
  { id: 'm_turns_8', title: 'Vuelta Completa', description: 'Juega 8 turnos en el valle.', icon: 'dice', target: 8, metric: 'turnsTaken', rewardXp: 60 },
  { id: 'm_turns_12', title: 'Jornada Completa', description: 'Juega 12 turnos en el valle.', icon: 'clock', target: 12, metric: 'turnsTaken', rewardXp: 95 },
  { id: 'm_trade_1', title: 'Vecino Amigable', description: 'Completa 1 trueque hoy.', icon: 'trade', target: 1, metric: 'tradesCompleted', rewardXp: 95 },
];

export function getDailyMissions(dateStr: string): DailyMissionDef[] {
  const rng = mulberry32(hashSeed(`missions:${dateStr}`));
  const pool = [...MISSION_POOL];
  const out: DailyMissionDef[] = [];
  for (let i = 0; i < 3 && pool.length > 0; i++) {
    const idx = Math.floor(rng() * pool.length);
    out.push(pool.splice(idx, 1)[0]);
  }
  return out;
}

export function getAchievementProgress(
  id: string,
  profile: {
    stats: {
      propertiesBought: number;
      buildsDone: number;
      rentCollected: number;
      tradesCompleted: number;
      auctionsWon: number;
      timesPassedStart: number;
    };
    wins: number;
    discoveredSecrets: string[];
  },
): { current: number; target: number } | null {
  const s = profile.stats;
  switch (id) {
    case 'secret_scout': return { current: Math.min(1, profile.discoveredSecrets.length), target: 1 };
    case 'secret_keeper': return { current: Math.min(2, profile.discoveredSecrets.length), target: 2 };
    case 'secret_master': return { current: Math.min(RANCH_DISCOVERIES.length, profile.discoveredSecrets.length), target: RANCH_DISCOVERIES.length };
    case 'first_buy': return { current: Math.min(1, s.propertiesBought), target: 1 };
    case 'land_baron': return { current: Math.min(5, s.propertiesBought), target: 5 };
    case 'property_mogul': return { current: Math.min(8, s.propertiesBought), target: 8 };
    case 'first_build': return { current: Math.min(1, s.buildsDone), target: 1 };
    case 'master_builder': return { current: Math.min(5, s.buildsDone), target: 5 };
    case 'rent_collector': return { current: Math.min(500, s.rentCollected), target: 500 };
    case 'rent_tycoon': return { current: Math.min(1500, s.rentCollected), target: 1500 };
    case 'first_trade': return { current: Math.min(1, s.tradesCompleted), target: 1 };
    case 'trade_broker': return { current: Math.min(2, s.tradesCompleted), target: 2 };
    case 'auction_winner': return { current: Math.min(1, s.auctionsWon), target: 1 };
    case 'plaza_regular': return { current: Math.min(4, s.timesPassedStart), target: 4 };
    case 'first_win': return { current: Math.min(1, profile.wins), target: 1 };
    default: return null;
  }
}

export function evaluateAchievements(
  stats: PlayerStats,
  gameState: GameState,
  myPlayerId: string,
  prevUnlockedIds: string[],
  prevDiscoveredIds: string[] = [],
): { newlyUnlocked: AchievementDef[]; xpEarned: number } {
  const unlocked = new Set(prevUnlockedIds);
  const newlyUnlocked: AchievementDef[] = [];
  const me = gameState.players.find((p) => p.id === myPlayerId);

  const hasFullGroup = me
    ? Object.values(GROUP_META).some((g) =>
        g.tiles.every((tid) => gameState.properties[tid]?.ownerId === me.id),
      )
    : false;
  const hasMaxLevel = me
    ? Object.values(gameState.properties).some((p) => p.ownerId === me.id && p.level >= 5)
    : false;
  const discovered = new Set([
    ...prevDiscoveredIds,
    ...(gameState.discoveries?.[myPlayerId] ?? []),
  ]);

  const checks: Record<string, boolean> = {
    ranch_event: Boolean(gameState.activeEvent && gameState.phase !== 'lobby'),
    secret_scout: discovered.size >= 1,
    secret_keeper: discovered.size >= 2,
    secret_master: discovered.size >= RANCH_DISCOVERIES.length,
    flash: gameState.config.mode==='duel' && gameState.phase==='finished' && gameState.winnerId===myPlayerId,
    harvest: stats.buildsDone>0 && stats.rentCollected>0,
    first_buy: stats.propertiesBought >= 1,
    land_baron: stats.propertiesBought >= 5,
    property_mogul: stats.propertiesBought >= 8,
    full_group: hasFullGroup,
    first_build: stats.buildsDone >= 1,
    master_builder: stats.buildsDone >= 5,
    finca_completa: hasMaxLevel,
    rent_collector: stats.rentCollected >= 500,
    rent_tycoon: stats.rentCollected >= 1500,
    big_spender: stats.rentPaid >= 600 && !me?.bankrupt,
    handshake: gameState.phase === 'finished' && stats.tradesCompleted >= 1 && hasFullGroup,
    first_trade: stats.tradesCompleted >= 1,
    trade_broker: stats.tradesCompleted >= 2,
    auction_winner: stats.auctionsWon >= 1,
    lucky_doubles: stats.doublesRolled >= 3,
    plaza_regular: stats.timesPassedStart >= 4,
    rich_farmer: Boolean(me && me.money >= 2500),
    barrio_bonus: gameState.config.map === 'mexico' && stats.propertiesBought >= 3,
    coop_hero: Boolean(gameState.coopWon),
    first_win: gameState.phase === 'finished' && (gameState.config.mode === 'coop' ? gameState.coopWon : gameState.winnerId === myPlayerId || Boolean(me?.team && gameState.winnerTeam === me.team)),
    veteran_turn: stats.turnsTaken >= 10,
  };

  let xpEarned = 0;
  for (const def of ACHIEVEMENTS) {
    if (!unlocked.has(def.id) && checks[def.id]) {
      newlyUnlocked.push(def);
      xpEarned += def.xp;
    }
  }

  return { newlyUnlocked, xpEarned };
}
