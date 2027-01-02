import type {
  ActiveEvent,
  CharacterPerkId,
  ColorGroup,
  DealCardId,
  GameConfig,
  GameMode,
  HouseRules,
  LuckyDieFace,
  Season,
  SecretMissionId,
  WeatherType,
  WeeklySeasonEventId,
} from './types';

export interface VillagerDef {
  id: string;
  name: string;
  role: string;
  color: string;
  hatColor: string;
  activity: 'walk' | 'fish' | 'water' | 'market' | 'wave' | 'garden';
  pos: [number, number];
  greetings: string[];
  onBuy: string[];
  onStart: string[];
}

export const VILLAGERS: VillagerDef[] = [
  {
    id: 'ernesto',
    name: 'Alcalde Ernesto',
    role: 'Alcalde del Valle',
    color: '#6C4A2F',
    hatColor: '#E5A024',
    activity: 'walk',
    pos: [0, 3.2],
    greetings: ['Buen día en la Plaza del Gallo.', 'El Ayuntamiento y el Centro Comunitario lucen cada vez mejor.'],
    onBuy: ['Excelente inversión para nuestro pueblo.', 'Así se levanta una buena comunidad.'],
    onStart: ['Bienvenido de vuelta a la Plaza del Gallo.'],
  },
  {
    id: 'mia',
    name: 'Mía Canela',
    role: 'Dueña de la Taberna',
    color: '#C75C5C',
    hatColor: '#FFF3DC',
    activity: 'market',
    pos: [-2.8, -1.2],
    greetings: ['Hay pan de elote y tarta recién horneados.', 'Pasa a la Taberna Estrella Dorada por un café tibio.'],
    onBuy: ['Hoy celebramos en la Taberna Estrella Dorada.'],
    onStart: ['Lleva un panecillo para la siguiente vuelta.'],
  },
  {
    id: 'tomas',
    name: 'Tomás Ribera',
    role: 'Pescador del Muelle',
    color: '#2E7DA3',
    hatColor: '#8B6D4B',
    activity: 'fish',
    pos: [2.8, -2.5],
    greetings: ['El mar está manso y claro hoy.', 'Dicen que hoy pican truchas doradas junto al muelle.'],
    onBuy: ['Buen viento y buena pesca, vecino.'],
    onStart: ['Que la corriente te traiga fortuna.'],
  },
  {
    id: 'marisol',
    name: 'Sol Dalia',
    role: 'Florista del Invernadero',
    color: '#D46E93',
    hatColor: '#F7E08A',
    activity: 'water',
    pos: [-3.4, 2.6],
    greetings: ['Los girasoles se abrieron al amanecer.', 'Regar el invernadero alegra toda la mañana.'],
    onBuy: ['Ese terreno va a quedar precioso.'],
    onStart: ['Que florezcan tus cosechas.'],
  },
  {
    id: 'bruno',
    name: 'Beto Mezquite',
    role: 'Herrero del Yunque',
    color: '#A84E3E',
    hatColor: '#4A4340',
    activity: 'wave',
    pos: [3.6, 1.8],
    greetings: ['¿Trajiste cristales de la Mina de la Sierra?', 'La fragua está lista para trabajar.'],
    onBuy: ['Buen trato. A construir con firmeza.'],
    onStart: ['A forjar otra gran ronda.'],
  },
  {
    id: 'clara',
    name: 'Clara Robledo',
    role: 'Carpintera del Bosque',
    color: '#528A78',
    hatColor: '#D9C09A',
    activity: 'garden',
    pos: [0.4, -3.6],
    greetings: ['Construyo gallineros, establos e invernaderos.', 'El pino del bosque huele de maravilla.'],
    onBuy: ['Avísame cuando quieras ampliar tu finca.'],
    onStart: ['A seguir construyendo sueños.'],
  },
  {
    id: 'nora',
    name: 'Nora Romero',
    role: 'Doctora de la Clínica',
    color: '#4F7BA6',
    hatColor: '#FFFFFF',
    activity: 'walk',
    pos: [-1.4, 1.4],
    greetings: ['Recuerda visitar los Baños Termales del Spa entre ronda y ronda.', 'Un té de manzanilla siempre reconforta.'],
    onBuy: ['Cuida tus fuerzas mientras creces.'],
    onStart: ['Se te ve con excelente ánimo hoy.'],
  },
  {
    id: 'albus',
    name: 'Don Cirilo',
    role: 'Guardián de la Torre',
    color: '#5E5378',
    hatColor: '#3E335C',
    activity: 'wave',
    pos: [2.2, 3.3],
    greetings: ['Las estrellas sobre la Torre “El Sombrero Azul” anuncian buena cosecha.', 'El valle guarda grandes historias hoy.'],
    onBuy: ['Una elección digna de las crónicas del valle.'],
    onStart: ['Un nuevo ciclo comienza en el pueblo.'],
  },
];

export interface FestivalDef {
  id: string;
  title: string;
  description: string;
  icon: string;
  rentMultiplier: number;
  marketMultiplier: number;
  bonusGroup?: ColorGroup;
  weather: WeatherType;
}

export interface RanchDiscoveryDef {
  id: string;
  title: string;
  description: string;
  tileId: number;
  weather?: WeatherType[];
}

export const RANCH_DISCOVERIES: RanchDiscoveryDef[] = [
  {
    id: 'arroyo_cantor',
    title: 'El arroyo cantor',
    description: 'Una melodía escondida en la ribera te deja una moneda de la suerte.',
    tileId: 7,
  },
  {
    id: 'luciernagas_del_mirador',
    title: 'Luciérnagas del mirador',
    description: 'La bruma revela luciérnagas doradas cerca de las Cumbres Altas.',
    tileId: 32,
    weather: ['niebla', 'atardecer'],
  },
  {
    id: 'campana_fonda',
    title: 'Campana del alero',
    description: 'Un repique antiguo bajo el tejado de la Fonda te regala una moneda dorada.',
    tileId: 14,
    weather: ['sol'],
  },
  {
    id: 'eco_del_pinar',
    title: 'Eco del Pinar',
    description: 'Entre los robles húmedos resuena un silbido que revela un tesoro oculto.',
    tileId: 26,
    weather: ['lluvia', 'niebla'],
  },
];

export const FESTIVAL_EVENTS: FestivalDef[] = [
  {
    id: 'danza_flores',
    title: 'Danza de Flores',
    description: 'Las rentas de Llanos de Oro suben por las visitas de primavera.',
    icon: 'flower',
    rentMultiplier: 1.1,
    marketMultiplier: 1.1,
    bonusGroup: 'mercado',
    weather: 'sol',
  },
  {
    id: 'fiesta_playa',
    title: 'Tarde en la Ribera',
    description: 'Música junto al muelle. La Ribera del Balsas recibe un 25 % extra.',
    icon: 'shell',
    rentMultiplier: 1.15,
    marketMultiplier: 1.2,
    bonusGroup: 'ribera',
    weather: 'sol',
  },
  {
    id: 'feria_valle',
    title: 'Feria del Valle',
    description: 'Gran exhibición agrícola en la Plaza del Pueblo (+25 % extra).',
    icon: 'festival',
    rentMultiplier: 1.2,
    marketMultiplier: 1.2,
    bonusGroup: 'invernaderos',
    weather: 'atardecer',
  },
  {
    id: 'noche_luciernagas',
    title: 'Noche de Luciérnagas',
    description: 'Farolillos dorados sobre Cumbres Altas y el Mirador.',
    icon: 'star',
    rentMultiplier: 1.1,
    marketMultiplier: 1.15,
    bonusGroup: 'lago',
    weather: 'atardecer',
  },
  {
    id: 'festival_cosecha',
    title: 'Feria de la Cosecha',
    description: 'Temporada dorada para la Calle de Oficios.',
    icon: 'pumpkin',
    rentMultiplier: 1.15,
    marketMultiplier: 1.25,
    bonusGroup: 'miel',
    weather: 'atardecer',
  },
  {
    id: 'palenque',
    title: 'Noche de palenque',
    description: 'Llegan las cuadrillas. El mercado cobra un 25 % extra.',
    icon: 'festival',
    rentMultiplier: 1,
    marketMultiplier: 1,
    bonusGroup: 'mercado',
    weather: 'atardecer',
  },
  {
    id: 'vendimia',
    title: 'Vendimia al amanecer',
    description: 'Las bodegas abren temprano. Rentas al 90 % y un 25 % adicional en huertos.',
    icon: 'sun',
    rentMultiplier: .9,
    marketMultiplier: 1,
    bonusGroup: 'huertos',
    weather: 'sol',
  },
  {
    id: 'mercado_nocturno',
    title: 'Mercado de Faroles',
    description: 'Bruma suave y buenos precios en Sierra de Pinos.',
    icon: 'lamp',
    rentMultiplier: 0.9,
    marketMultiplier: 1.0,
    bonusGroup: 'bosque',
    weather: 'niebla',
  },
  {
    id: 'lluvia_fertil',
    title: 'Lluvia Fértil',
    description: 'Los cultivos se riegan solos hoy. Rentas más tranquilas.',
    icon: 'rain',
    rentMultiplier: 0.95,
    marketMultiplier: 1.05,
    bonusGroup: 'huertos',
    weather: 'lluvia',
  },
  {
    id: 'fiesta_comunitario',
    title: 'Fiesta de la Casa del Cabildo',
    description: 'Reunión vecinal en el Casco Real (+25%).',
    icon: 'townhall',
    rentMultiplier: 1.15,
    marketMultiplier: 1.2,
    bonusGroup: 'hacienda',
    weather: 'sol',
  },
  {
    id: 'lluvia_de_semillas',
    title: 'Lluvia de Semillas',
    description: 'El vivero comparte semillas: las fincas de Milpas del Sur rinden más.',
    icon: 'seed',
    rentMultiplier: 1.12,
    marketMultiplier: 1.08,
    bonusGroup: 'huertos',
    weather: 'lluvia',
  },
  {
    id: 'trueque_de_faroles',
    title: 'Trueque de Faroles',
    description: 'La plaza se llena de puestos; el mercado y sus vecinos celebran.',
    icon: 'lamp',
    rentMultiplier: 1.08,
    marketMultiplier: 1.15,
    bonusGroup: 'mercado',
    weather: 'atardecer',
  },
  {
    id: 'brisa_de_la_sierra',
    title: 'Brisa de la Sierra',
    description: 'Un aire fresco anima los paseos entre el Pinar y las Cumbres.',
    icon: 'windmill',
    rentMultiplier: 1.1,
    marketMultiplier: 1.05,
    bonusGroup: 'bosque',
    weather: 'niebla',
  },
  {
    id: 'serenata_dorada',
    title: 'Serenata Dorada',
    description: 'Guitarra y faroles iluminan la Plaza del Pueblo (+25 % extra).',
    icon: 'star',
    rentMultiplier: 1.12,
    marketMultiplier: 1.12,
    bonusGroup: 'invernaderos',
    weather: 'atardecer',
  },
  {
    id: 'cosecha_agave',
    title: 'Cosecha de Agave',
    description: 'Las jimadoras traen prosperidad a Cumbres Altas (+25 % extra).',
    icon: 'sunflower',
    rentMultiplier: 1.15,
    marketMultiplier: 1.18,
    bonusGroup: 'lago',
    weather: 'sol',
  },
  {
    id: 'chubasco_sierra',
    title: 'Chubasco de la Sierra',
    description: 'Lluvia fresca calma las rentas al 90 % y premia el Casco Real (+25 %).',
    icon: 'rain',
    rentMultiplier: 0.9,
    marketMultiplier: 1.05,
    bonusGroup: 'hacienda',
    weather: 'lluvia',
  },
  {
    id: 'caravana_viajeros',
    title: 'Caravana de Viajeros',
    description: 'Mercaderes y familias cruzan el valle. La Ribera recibe +25 % extra.',
    icon: 'shell',
    rentMultiplier: 1.15,
    marketMultiplier: 1.15,
    bonusGroup: 'ribera',
    weather: 'sol',
  },
  {
    id: 'tormenta_temporal',
    title: 'Tormenta de Temporal',
    description: 'Aguacero pasajero: rentas al 85 % y empuje a Sierra de Pinos (+25 %).',
    icon: 'rain',
    rentMultiplier: 0.85,
    marketMultiplier: 0.95,
    bonusGroup: 'bosque',
    weather: 'lluvia',
  },
  {
    id: 'tianguis_dominical',
    title: 'Tianguis Dominical',
    description: 'Puestos llenos de color en la Plaza del Pueblo (+25 % extra).',
    icon: 'festival',
    rentMultiplier: 1.12,
    marketMultiplier: 1.2,
    bonusGroup: 'invernaderos',
    weather: 'sol',
  },
];

export const SEASON_ORDER: Season[] = ['primavera', 'verano', 'otono', 'invierno'];

export const SEASON_META: Record<Season, { label: string; icon: string }> = {
  primavera: { label: 'Primavera', icon: 'flower' },
  verano: { label: 'Verano', icon: 'sun' },
  otono: { label: 'Otoño', icon: 'autumn' },
  invierno: { label: 'Invierno', icon: 'snow' },
};

export const WEATHER_META: Record<WeatherType, { label: string; icon: string }> = {
  sol: { label: 'Soleado', icon: 'sun' },
  lluvia: { label: 'Lluvia suave', icon: 'rain' },
  atardecer: { label: 'Atardecer', icon: 'sunset' },
  niebla: { label: 'Niebla matinal', icon: 'fog' },
};

export function createActiveEvent(def: FestivalDef, currentRound: number): ActiveEvent {
  return {
    id: def.id,
    title: def.title,
    description: def.description,
    icon: def.icon,
    rentMultiplier: def.rentMultiplier,
    marketMultiplier: def.marketMultiplier,
    bonusGroup: def.bonusGroup,
    expiresRound: currentRound + 3,
  };
}

export type ModePace = 'tranquilo' | 'equilibrado' | 'rapido' | 'caotico';
export type ModeGroupId = 'start' | 'fast' | 'friends' | 'special';

export const MODE_GROUPS: { id: ModeGroupId; label: string }[] = [
  { id: 'start', label: 'Para empezar' },
  { id: 'fast', label: 'Partidas rápidas' },
  { id: 'friends', label: 'Con amigos' },
  { id: 'special', label: 'Especiales' },
];

export interface ModeDescription {
  id: GameMode;
  name: string;
  icon: string;
  short: string;
  duration: string;
  playersLabel: string;
  winCondition: string;
  twist: string;
  pace: ModePace;
  paceLabel: string;
  color: string;
  group: ModeGroupId;
  badge?: string;
  preset: Partial<GameConfig>;
  isOnlineOnly?: boolean;
  objective: string;
  startingMoneyLabel: string;
  roundsLabel: string;
  specialRules: string[];
  recommendedPlayers: string;
  difficultyLabel: string;
}

export const MODE_DESCRIPTIONS: ModeDescription[] = [
  {
    id: 'solo_bots',
    name: 'Solo vs Vecinos IA',
    icon: 'bot',
    short: 'Juega al instante contra aldeanos del pueblo.',
    duration: '~20 min',
    playersLabel: '1 vs 1–5 IA',
    winCondition: 'Último vecino en pie',
    twist: 'Partida instantánea contra bots con personalidad',
    pace: 'equilibrado',
    paceLabel: 'Equilibrado',
    color: '#3F8B4F',
    group: 'start',
    badge: 'Recomendado',
    preset: { mode: 'solo_bots', startingMoney: 1500, maxRounds: null, weatherEvents: true, auctionEnabled: true },
    objective: "Construye tu patrimonio venciendo a vecinos IA con personalidad propia.",
    startingMoneyLabel: "$1,500",
    roundsLabel: "Sin límite de rondas (~20 min)",
    specialRules: ["Bots con 4 personalidades distintas (Ahorrador, Inversionista, Constructor, Negociador)", "Subastas activas si decides no comprar una propiedad", "Clima y eventos del valle activos"],
    recommendedPlayers: "1 jugador + 1–5 IA",
    difficultyLabel: "Fácil · Ideal para empezar",
  },
  {
    id: 'classic',
    name: 'Clásico',
    icon: 'sunflower',
    short: 'Reglas completas sin límite de rondas.',
    duration: '~30 min',
    playersLabel: '2–6 jug.',
    winCondition: 'Último vecino en pie',
    twist: 'Reglas completas sin límite de rondas',
    pace: 'tranquilo',
    paceLabel: 'Tranquilo',
    color: '#D48A1E',
    group: 'start',
    preset: { mode: 'classic', startingMoney: 1500, maxRounds: null, weatherEvents: true, auctionEnabled: true },
    objective: "Experiencia tradicional de compra, construcción, trueque y rentas.",
    startingMoneyLabel: "$1,500",
    roundsLabel: "Sin límite de rondas (~30 min)",
    specialRules: ["Todas las reglas completas del tablero", "Subastas activas cuando una propiedad queda sin comprar", "Eventos de clima y modificadores de ronda activos"],
    recommendedPlayers: "2–6 jugadores",
    difficultyLabel: "Media · Estrategia clásica",
  },
  {
    id: 'quick',
    name: 'Rápido',
    icon: 'lightning',
    short: '2 propiedades iniciales, 20 rondas y rentas +15%.',
    duration: '~15 min',
    playersLabel: '2–6 jug.',
    winCondition: 'Mayor patrimonio en R20',
    twist: '2 fincas iniciales, $1,200 y rentas +15%',
    pace: 'rapido',
    paceLabel: 'Rápido',
    color: '#E06D2B',
    group: 'fast',
    preset: { mode: 'quick', startingMoney: 1200, maxRounds: 20, weatherEvents: true, auctionEnabled: true },
    objective: "Partida ágil con ventaja inicial y rentas aceleradas.",
    startingMoneyLabel: "$1,200",
    roundsLabel: "20 rondas (~15 min)",
    specialRules: ["Cada jugador empieza con 2 propiedades gratis asignadas", "Todas las rentas valen +15%", "Subastas activas"],
    recommendedPlayers: "2–6 jugadores",
    difficultyLabel: "Media · Ritmo ágil",
  },
  {
    id: 'duel',
    name: 'Relámpago',
    icon: 'sparkle',
    short: '5 rondas, $800 y rentas dobles. Sin subastas.',
    duration: '~5 min',
    playersLabel: '2–6 jug.',
    winCondition: 'Mayor patrimonio en R5',
    twist: '5 rondas, $800, rentas ×2 y sin subastas',
    pace: 'caotico',
    paceLabel: 'Caótico',
    color: '#C9443A',
    group: 'fast',
    preset: { mode: 'duel', startingMoney: 800, maxRounds: 5, weatherEvents: false, auctionEnabled: false },
    objective: "Duelo corto y explosivo donde cada renta pesa el doble.",
    startingMoneyLabel: "$800",
    roundsLabel: "5 rondas (~5 min)",
    specialRules: ["Rentas ×2 desde la ronda 1", "Sin subastas al pasar de una propiedad", "Sin eventos de clima"],
    recommendedPlayers: "2–6 jugadores",
    difficultyLabel: "Alta · Muy intenso",
  },
  {
    id: 'boom',
    name: 'Bonanza',
    icon: 'coin',
    short: '12 rondas con $2000. La renta sube 10% por ronda.',
    duration: '~10 min',
    playersLabel: '2–6 jug.',
    winCondition: 'Mayor patrimonio en R12',
    twist: '$2,000 iniciales y renta +10% cada ronda',
    pace: 'rapido',
    paceLabel: 'Rápido',
    color: '#B87A14',
    group: 'fast',
    preset: { mode: 'boom', startingMoney: 2000, maxRounds: 12, weatherEvents: true, auctionEnabled: true },
    objective: "Economía en alza donde las rentas crecen sin parar cada ronda.",
    startingMoneyLabel: "$2,000",
    roundsLabel: "12 rondas (~10 min)",
    specialRules: ["Las rentas suben +10% por cada ronda (R2 +10%, R12 +110%)", "Subastas activas", "Mayor efectivo inicial para construir pronto"],
    recommendedPlayers: "2–6 jugadores",
    difficultyLabel: "Media · Economía creciente",
  },
  {
    id: 'sprint',
    name: 'Hora pico',
    icon: 'clock',
    short: '8 rondas sin subastas. Renta doble desde la ronda 5.',
    duration: '~8 min',
    playersLabel: '2–6 jug.',
    winCondition: 'Mayor patrimonio en R8',
    twist: '8 rondas sin subastas; renta ×2 desde R5',
    pace: 'caotico',
    paceLabel: 'Caótico',
    color: '#B3477B',
    group: 'fast',
    preset: { mode: 'sprint', startingMoney: 1000, maxRounds: 8, weatherEvents: true, auctionEnabled: false },
    objective: "Inicio rápido que se vuelve doble de intenso a mitad de partida.",
    startingMoneyLabel: "$1,000",
    roundsLabel: "8 rondas (~8 min)",
    specialRules: ["Sin subastas", "Rentas ×2 a partir de la ronda 5", "Clima y eventos activos"],
    recommendedPlayers: "2–6 jugadores",
    difficultyLabel: "Alta · Remate explosivo",
  },
  {
    id: 'coop',
    name: 'Cooperativo',
    icon: 'townhall',
    short: 'Unidos para restaurar el Centro Comunitario.',
    duration: '~18 min',
    playersLabel: '2–6 juntos',
    winCondition: 'Juntar $2,500 en 25 rondas',
    twist: 'Unidos para restaurar el Centro Comunitario',
    pace: 'tranquilo',
    paceLabel: 'Tranquilo',
    color: '#2E7C99',
    group: 'friends',
    preset: { mode: 'coop', startingMoney: 1500, maxRounds: 25, weatherEvents: true, auctionEnabled: false, coopTarget: 2500 },
    objective: "Todos colaboran para restaurar el Centro Comunitario antes del límite.",
    startingMoneyLabel: "$1,500",
    roundsLabel: "25 rondas (~18 min)",
    specialRules: ["Sin subastas", "Rentas e impuestos aportan al Fondo Comunitario", "Victoria grupal al juntar $2,500 en el fondo o levantar 8 hoteles"],
    recommendedPlayers: "2–6 jugadores juntos",
    difficultyLabel: "Fácil · Colaborativo",
  },
  {
    id: 'teams',
    name: 'Por Equipos',
    icon: 'flag',
    short: 'Equipo Sol vs Equipo Río. Rentas $0 entre aliados.',
    duration: '~20 min',
    playersLabel: '4 o 6 · 2 eq.',
    winCondition: 'Equipo Sol o Río líder en R25',
    twist: 'Rentas $0 entre aliados del mismo equipo',
    pace: 'equilibrado',
    paceLabel: 'Equilibrado',
    color: '#3B65B0',
    group: 'friends',
    preset: { mode: 'teams', startingMoney: 1500, maxRounds: 25, weatherEvents: true, auctionEnabled: true },
    objective: "Dos equipos (Sol vs Río) compiten por el mayor patrimonio combinado.",
    startingMoneyLabel: "$1,500",
    roundsLabel: "25 rondas (~20 min)",
    specialRules: ["Rentas de $0 al caer en propiedades de tu propio equipo", "Subastas activas", "Gana el equipo con más patrimonio total en R25"],
    recommendedPlayers: "4 o 6 jugadores (2 equipos)",
    difficultyLabel: "Media · Táctico en equipo",
  },
  {
    id: 'fiesta',
    name: 'Fiesta del Valle',
    icon: 'festival',
    short: 'Estaciones, clima y ferias agrícolas.',
    duration: '~20 min',
    playersLabel: '2–6 jug.',
    winCondition: 'Mayor patrimonio en R24',
    twist: 'Ferias, estaciones y eventos del clima',
    pace: 'caotico',
    paceLabel: 'Caótico',
    color: '#7B4FA3',
    group: 'special',
    preset: { mode: 'fiesta', startingMoney: 1600, maxRounds: 24, weatherEvents: true, auctionEnabled: true },
    objective: "Partida llena de ferias, clima cambiante y bonos en Descanso.",
    startingMoneyLabel: "$1,600",
    roundsLabel: "24 rondas (~20 min)",
    specialRules: ["Evento de feria/clima garantizado cada 3 rondas", "+$100 extra al caer en la casilla Descanso (casilla 20)", "Subastas activas"],
    recommendedPlayers: "2–6 jugadores",
    difficultyLabel: "Media · Sorpresas constantes",
  },
  {
    id: 'daily',
    name: 'Desafío Diario',
    icon: 'calendar',
    short: 'Semilla única del día para superar tu récord.',
    duration: '~15 min',
    playersLabel: '1 vs IA · Hoy',
    winCondition: 'Supera tu récord diario en R18',
    twist: 'Misma semilla y cartas del día para todos',
    pace: 'equilibrado',
    paceLabel: 'Equilibrado',
    color: '#2A7B6F',
    group: 'special',
    preset: { mode: 'daily', startingMoney: 1500, maxRounds: 18, weatherEvents: true, auctionEnabled: true },
    objective: "Reto diario con la misma semilla y orden de cartas para todos.",
    startingMoneyLabel: "$1,500",
    roundsLabel: "18 rondas (~15 min)",
    specialRules: ["Semilla única del día (misma baraja y tiradas iniciales)", "Subastas activas", "Compara y supera tu récord de patrimonio en R18"],
    recommendedPlayers: "1 jugador + IA (semilla diaria)",
    difficultyLabel: "Media · Reto competitivo",
  },
  {
    id: 'monopoly_race',
    name: 'Carrera de Regiones',
    icon: 'crown',
    short: 'Completa 2 regiones antes que nadie para ganar.',
    duration: '~12 min',
    playersLabel: '2–6 jug.',
    winCondition: '2 regiones completas',
    twist: 'El primero en completar 2 regiones gana al instante',
    pace: 'rapido',
    paceLabel: 'Rápido',
    color: '#D48806',
    group: 'special',
    badge: 'Nuevo',
    preset: { mode: 'monopoly_race', startingMoney: 1600, maxRounds: 25, weatherEvents: true, auctionEnabled: true },
    objective: "Carrera directa por completar 2 regiones antes que los demás.",
    startingMoneyLabel: "$1,600",
    roundsLabel: "25 rondas (~12 min)",
    specialRules: ["Gana AL INSTANTE quien complete 2 regiones completas (compra, subasta o trueque)", "Subastas activas", "Si nadie completa 2 en R25, gana el mayor patrimonio"],
    recommendedPlayers: "2–6 jugadores",
    difficultyLabel: "Media · Carrera táctica",
  },
  {
    id: 'auction_blitz',
    name: 'Subasta Bravía',
    icon: 'hammer',
    short: 'Toda propiedad libre va directo a subasta al caer.',
    duration: '~14 min',
    playersLabel: '2–6 jug.',
    winCondition: 'Mayor patrimonio en R18',
    twist: 'Sin compra directa: ¡todo se pelea al martillo!',
    pace: 'caotico',
    paceLabel: 'Caótico',
    color: '#C2410C',
    group: 'special',
    badge: 'Nuevo',
    preset: { mode: 'auction_blitz', startingMoney: 1800, maxRounds: 18, weatherEvents: true, auctionEnabled: true },
    objective: "Nada se compra directo: cada terreno libre se pelea al martillo.",
    startingMoneyLabel: "$1,800",
    roundsLabel: "18 rondas (~14 min)",
    specialRules: ["Sin compra directa: toda propiedad libre inicia subasta al caer (mín. $10)", "Pujas rápidas +$10 / +$50 con cuenta regresiva", "Mayor efectivo inicial para sostener las pujas"],
    recommendedPlayers: "2–6 jugadores",
    difficultyLabel: "Alta · Pujas constantes",
  },
  {
    id: 'online',
    name: 'Multijugador',
    icon: 'globe',
    short: 'Crea o únete a una sala privada con código.',
    duration: '12–30 rondas',
    playersLabel: '2–6 online',
    winCondition: 'Según rondas o último en pie',
    twist: 'Sala privada con código, enlace y espectadores',
    pace: 'equilibrado',
    paceLabel: 'A tu ritmo',
    color: '#2B6E8C',
    group: 'friends',
    badge: 'Para jugar con amigos',
    preset: { mode: 'online', startingMoney: 1500, maxRounds: null, weatherEvents: true, auctionEnabled: true },
    isOnlineOnly: true,
    objective: "Crea o únete a una sala privada o pública con amigos por internet.",
    startingMoneyLabel: "$1,500",
    roundsLabel: "Configurable (sin límite por defecto)",
    specialRules: ["Sala privada con código/enlace o pública en la Plaza", "Modo espectador y reconexión segura", "Permite elegir cualquiera de los modos de reglas al crear la sala"],
    recommendedPlayers: "2–6 jugadores online",
    difficultyLabel: "Variable · Según sala",
  },
];

export type ProFeatureKey = Extract<
  keyof HouseRules,
  'luckyDie' | 'dealCards' | 'secretMissions' | 'characterPerks' | 'groupUpgrades' | 'modernBank' | 'valleyEvents'
>;

export const PRO_FEATURE_TOGGLES: Array<{ key: ProFeatureKey; label: string; short: string }> = [
  { key: 'luckyDie', label: 'Dado de la suerte', short: 'Tercer dado ocasional: +pasos, negocio libre o bono.' },
  { key: 'dealCards', label: 'Cartas de trato', short: 'Mano de hasta 3 cartas: descuento, escudo o bono.' },
  { key: 'secretMissions', label: 'Misiones secretas', short: 'Objetivo oculto por jugador con premio de +$150.' },
  { key: 'characterPerks', label: 'Habilidades', short: 'Ventaja pequeña y equilibrada según tu personaje.' },
  { key: 'groupUpgrades', label: 'Mejoras 3D', short: 'Letrero, terraza o taller por grupo completo (+20% renta).' },
  { key: 'modernBank', label: 'Banca moderna', short: 'Préstamo transparente (10%), seguro y rescate guiado.' },
  { key: 'valleyEvents', label: 'Eventos', short: 'Ferias, lluvia y cosecha que cambian rentas 3 rondas.' },
];

export const LUCKY_DIE_META: Record<LuckyDieFace, { label: string; short: string; badge: string }> = {
  steps_1: { label: '+1', short: 'Avanzas 1 casilla extra', badge: '+1' },
  steps_2: { label: '+2', short: 'Avanzas 2 casillas extra', badge: '+2' },
  steps_3: { label: '+3', short: 'Avanzas 3 casillas extra', badge: '+3' },
  next_free: { label: 'Libre', short: 'Salta al próximo negocio libre', badge: '→' },
  bonus: { label: '+$45', short: 'Cobras bono de $45', badge: '$' },
  market: { label: 'Feria', short: 'Cobra $25 y activa evento', badge: '★' },
};

export const DEAL_CARDS_META: Record<DealCardId, { id: DealCardId; title: string; short: string; icon: string }> = {
  descuento_25: {
    id: 'descuento_25',
    title: 'Cupón 25%',
    short: 'Compra la propiedad actual con 25% de descuento.',
    icon: 'coin',
  },
  escudo_renta: {
    id: 'escudo_renta',
    title: 'Escudo Vecinal',
    short: 'Reduce 50% la próxima renta que pagues.',
    icon: 'shield',
  },
  bono_plaza: {
    id: 'bono_plaza',
    title: 'Bono de Feria',
    short: 'Cobra +$60 al instante de La Banca.',
    icon: 'gift',
  },
  trueque_rapido: {
    id: 'trueque_rapido',
    title: 'Trato Relámpago',
    short: 'Cambia una propiedad sin obras por una rival similar (o +$50).',
    icon: 'trade',
  },
};

export const DEAL_CARD_IDS: DealCardId[] = ['descuento_25', 'escudo_renta', 'bono_plaza', 'trueque_rapido'];

export interface SecretMissionDef {
  id: SecretMissionId;
  title: string;
  description: string;
  target: number;
  reward: number;
}

export const SECRET_MISSIONS_POOL: SecretMissionDef[] = [
  {
    id: 'complete_group',
    title: 'Dueño de barrio',
    description: 'Completa cualquier grupo de color completo.',
    target: 1,
    reward: 150,
  },
  {
    id: 'collect_rent_250',
    title: 'Buen cobrador',
    description: 'Cobra $250 acumulados en rentas.',
    target: 250,
    reward: 150,
  },
  {
    id: 'own_4_props',
    title: 'Cartera firme',
    description: 'Posee 4 propiedades o rutas al mismo tiempo.',
    target: 4,
    reward: 150,
  },
  {
    id: 'build_3_works',
    title: 'Obra maestra',
    description: 'Construye 3 mejoras en tus propiedades.',
    target: 3,
    reward: 150,
  },
  {
    id: 'jail_escape',
    title: 'Libre como el viento',
    description: 'Visita la Cárcel y logra salir una vez.',
    target: 1,
    reward: 150,
  },
  {
    id: 'transport_pair',
    title: 'Socio de rutas',
    description: 'Controla 2 rutas de transporte al mismo tiempo.',
    target: 2,
    reward: 150,
  },
];

export const GROUP_SPECIALTY_COST = 80;
export const GROUP_SPECIALTY_META: Record<ColorGroup, { name: string; cost: number; short: string }> = {
  huertos: { name: 'Letrero Luminoso', cost: GROUP_SPECIALTY_COST, short: '+20% renta visible en 3D' },
  ribera: { name: 'Terraza con Vista', cost: GROUP_SPECIALTY_COST, short: '+20% renta visible en 3D' },
  invernaderos: { name: 'Pérgola de Flores', cost: GROUP_SPECIALTY_COST, short: '+20% renta visible en 3D' },
  miel: { name: 'Taller Artesanal', cost: GROUP_SPECIALTY_COST, short: '+20% renta visible en 3D' },
  mercado: { name: 'Toldo de Feria', cost: GROUP_SPECIALTY_COST, short: '+20% renta visible en 3D' },
  bosque: { name: 'Mirador de Madera', cost: GROUP_SPECIALTY_COST, short: '+20% renta visible en 3D' },
  lago: { name: 'Faro de Cristales', cost: GROUP_SPECIALTY_COST, short: '+20% renta visible en 3D' },
  hacienda: { name: 'Arco del Cabildo', cost: GROUP_SPECIALTY_COST, short: '+20% renta visible en 3D' },
};

export const CHARACTER_PERKS_META: Record<CharacterPerkId, { label: string; short: string }> = {
  start_bonus: { label: 'Salida +$20', short: 'Cobra $20 extra al pasar por Salida.' },
  rent_discount: { label: 'Renta −10%', short: 'Paga 10% menos de renta (mínimo $1).' },
  card_bonus: { label: 'Suerte +$15', short: 'Cobra $15 extra en cartas de suerte y correo.' },
  build_discount: { label: 'Obra −10%', short: 'Descuento de 10% al mejorar propiedades.' },
  transport_bonus: { label: 'Rutas +$15', short: 'Cobra $15 extra en tus casillas de transporte.' },
  jail_discount: { label: 'Fianza −50%', short: 'Paga 50% menos de fianza y +$15 en Feria/Kiosco.' },
};

export interface WeeklySeasonEventDef {
  id: WeeklySeasonEventId;
  title: string;
  icon: string;
  ruleShort: string;
  weather: WeatherType;
  rentMultiplier: number;
  upgradeDiscount: number;
  buyDiscount: number;
  startBonus: number;
  bonusStartPot: number;
}

export const WEEKLY_SEASON_EVENTS: WeeklySeasonEventDef[] = [
  {
    id: 'feria',
    title: 'Semana de Feria',
    icon: 'festival',
    ruleShort: 'Rentas +10% y bote inicial +$100 en Feria/Kiosco.',
    weather: 'atardecer',
    rentMultiplier: 1.1,
    upgradeDiscount: 0,
    buyDiscount: 0,
    startBonus: 0,
    bonusStartPot: 100,
  },
  {
    id: 'lluvia',
    title: 'Semana de Lluvia',
    icon: 'drop',
    ruleShort: 'Construir mejoras cuesta 15% menos en todo el mapa.',
    weather: 'lluvia',
    rentMultiplier: 1,
    upgradeDiscount: 0.15,
    buyDiscount: 0,
    startBonus: 0,
    bonusStartPot: 0,
  },
  {
    id: 'cosecha',
    title: 'Semana de Cosecha',
    icon: 'wheat',
    ruleShort: 'Cada vuelta por Salida paga +$40 extra.',
    weather: 'sol',
    rentMultiplier: 1,
    upgradeDiscount: 0,
    buyDiscount: 0,
    startBonus: 40,
    bonusStartPot: 0,
  },
  {
    id: 'dia_plaza',
    title: 'Día de Plaza',
    icon: 'coin',
    ruleShort: 'Las propiedades libres cuestan 10% menos al comprarlas.',
    weather: 'sol',
    rentMultiplier: 1,
    upgradeDiscount: 0,
    buyDiscount: 0.1,
    startBonus: 0,
    bonusStartPot: 0,
  },
];

function isoWeekNumber(date = new Date()): number {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
}

export function getWeeklySeasonEvent(weekKey?: string): WeeklySeasonEventDef {
  let weekNum = 0;
  if (weekKey) {
    const m = /^(\d{4})-W(\d{2})$/.exec(weekKey);
    if (m) weekNum = Number(m[1]) * 53 + Number(m[2]);
  }
  if (!weekNum) {
    const now = new Date();
    weekNum = now.getUTCFullYear() * 53 + isoWeekNumber(now);
  }
  const idx = ((weekNum % WEEKLY_SEASON_EVENTS.length) + WEEKLY_SEASON_EVENTS.length) % WEEKLY_SEASON_EVENTS.length;
  return WEEKLY_SEASON_EVENTS[idx];
}


