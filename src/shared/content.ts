import type { ActiveEvent, ColorGroup, GameConfig, GameMode, Season, WeatherType } from './types';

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
    greetings: ['¡Buen día en la Plaza!', 'El Centro Comunitario luce cada vez mejor.'],
    onBuy: ['¡Excelente inversión para el pueblo!', '¡Así se construye una comunidad!'],
    onStart: ['¡Bienvenido de vuelta a la Plaza del Valle!'],
  },
  {
    id: 'mia',
    name: 'Mía',
    role: 'Dueña del Salón',
    color: '#C75C5C',
    hatColor: '#FFF3DC',
    activity: 'market',
    pos: [-2.8, -1.2],
    greetings: ['¡Hay pastel de moras recién horneado!', 'Pasa al Salón por una bebida tibia.'],
    onBuy: ['¡Hoy celebramos en el Salón!'],
    onStart: ['¡Toma un café para la siguiente vuelta!'],
  },
  {
    id: 'tomas',
    name: 'Tomás',
    role: 'Pescador del Muelle',
    color: '#2E7DA3',
    hatColor: '#8B6D4B',
    activity: 'fish',
    pos: [2.8, -2.5],
    greetings: ['El mar está tranquilo hoy.', 'Dicen que hoy pican peces dorados.'],
    onBuy: ['¡Buen viento y buena pesca, amigo!'],
    onStart: ['¡Que la marea te traiga buena suerte!'],
  },
  {
    id: 'marisol',
    name: 'Marisol',
    role: 'Florista',
    color: '#D46E93',
    hatColor: '#F7E08A',
    activity: 'water',
    pos: [-3.4, 2.6],
    greetings: ['Los girasoles se abrieron esta mañana.', 'Regar el jardín calma el corazón.'],
    onBuy: ['¡Ese lugar quedará hermoso!'],
    onStart: ['¡Que florezcan tus monedas!'],
  },
  {
    id: 'bruno',
    name: 'Bruno',
    role: 'Herrero',
    color: '#A84E3E',
    hatColor: '#4A4340',
    activity: 'wave',
    pos: [3.6, 1.8],
    greetings: ['¿Trajiste geodas de las minas?', 'El horno está bien caliente hoy.'],
    onBuy: ['¡Gran trato! A construir fuerte.'],
    onStart: ['¡A forjar otra gran ronda!'],
  },
  {
    id: 'clara',
    name: 'Clara',
    role: 'Carpintera',
    color: '#528A78',
    hatColor: '#D9C09A',
    activity: 'garden',
    pos: [0.4, -3.6],
    greetings: ['¡Construyo graneros e invernaderos!', 'La madera de la montaña es la mejor.'],
    onBuy: ['¡Llámame cuando quieras ampliar tu finca!'],
    onStart: ['¡A seguir construyendo sueños!'],
  },
  {
    id: 'nora',
    name: 'Doctora Nora',
    role: 'Clínica del Pueblo',
    color: '#4F7BA6',
    hatColor: '#FFFFFF',
    activity: 'walk',
    pos: [-1.4, 1.4],
    greetings: ['Recuerda descansar antes de las 2:00 AM.', 'Un té tibio siempre ayuda.'],
    onBuy: ['¡Cuida tu energía mientras creces!'],
    onStart: ['¡Te ves con excelente energía!'],
  },
  {
    id: 'albus',
    name: 'Sabio Albus',
    role: 'Torre del Sabio',
    color: '#5E5378',
    hatColor: '#3E335C',
    activity: 'wave',
    pos: [2.2, 3.3],
    greetings: ['Las estrellas anuncian prosperidad.', 'Los espíritus del Centro sonríen hoy.'],
    onBuy: ['¡Los astros aprueban tu elección!'],
    onStart: ['¡Un nuevo ciclo comienza en el valle!'],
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

export const FESTIVAL_EVENTS: FestivalDef[] = [
  {
    id: 'danza_flores',
    title: 'Danza de Flores',
    description: 'Las rentas de Cultivos y Plaza suben +20% por visitantes.',
    icon: '🌸',
    rentMultiplier: 1.1,
    marketMultiplier: 1.1,
    bonusGroup: 'mercado',
    weather: 'sol',
  },
  {
    id: 'fiesta_playa',
    title: 'Fiesta en la Playa',
    description: '¡Música junto al mar! Playa y Muelle rinden +25%.',
    icon: '🏖️',
    rentMultiplier: 1.15,
    marketMultiplier: 1.2,
    bonusGroup: 'ribera',
    weather: 'sol',
  },
  {
    id: 'feria_valle',
    title: 'Feria del Valle',
    description: 'Gran exhibición agrícola en el Pueblo (+20% en todo).',
    icon: '🎡',
    rentMultiplier: 1.2,
    marketMultiplier: 1.2,
    bonusGroup: 'invernaderos',
    weather: 'atardecer',
  },
  {
    id: 'noche_luciernagas',
    title: 'Noche de Luciérnagas',
    description: 'Luces mágicas sobre el Lago y la Torre del Sabio.',
    icon: '✨',
    rentMultiplier: 1.1,
    marketMultiplier: 1.15,
    bonusGroup: 'lago',
    weather: 'atardecer',
  },
  {
    id: 'festival_cosecha',
    title: 'Festival de la Cosecha',
    description: 'Temporada dorada para la Granja y los Oficios.',
    icon: '🎃',
    rentMultiplier: 1.15,
    marketMultiplier: 1.25,
    bonusGroup: 'miel',
    weather: 'atardecer',
  },
  {
    id: 'mercado_nocturno',
    title: 'Mercado Nocturno',
    description: 'Bruma suave y descuentos en el Bosque Secreto.',
    icon: '🏮',
    rentMultiplier: 0.9,
    marketMultiplier: 1.0,
    bonusGroup: 'bosque',
    weather: 'niebla',
  },
  {
    id: 'lluvia_fertil',
    title: 'Lluvia de Primavera',
    description: 'Tus cultivos se riegan solos hoy. Rentas calmadas.',
    icon: '🌧️',
    rentMultiplier: 0.95,
    marketMultiplier: 1.05,
    bonusGroup: 'huertos',
    weather: 'lluvia',
  },
  {
    id: 'fiesta_comunitario',
    title: 'Fiesta Comunitaria',
    description: '¡El Centro Comunitario celebra! Centro del Valle +25%.',
    icon: '🏛️',
    rentMultiplier: 1.15,
    marketMultiplier: 1.2,
    bonusGroup: 'hacienda',
    weather: 'sol',
  },
];

export const SEASON_ORDER: Season[] = ['primavera', 'verano', 'otono', 'invierno'];

export const SEASON_META: Record<Season, { label: string; icon: string }> = {
  primavera: { label: 'Primavera', icon: '🌸' },
  verano: { label: 'Verano', icon: '☀️' },
  otono: { label: 'Otoño', icon: '🍂' },
  invierno: { label: 'Invierno', icon: '❄️' },
};

export const WEATHER_META: Record<WeatherType, { label: string; icon: string }> = {
  sol: { label: 'Soleado', icon: '☀️' },
  lluvia: { label: 'Lluvia suave', icon: '🌧️' },
  atardecer: { label: 'Atardecer', icon: '🌇' },
  niebla: { label: 'Niebla matinal', icon: '🌫️' },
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

export interface ModeDescription {
  id: GameMode;
  name: string;
  icon: string;
  short: string;
  preset: Partial<GameConfig>;
  isOnlineOnly?: boolean;
}

export const MODE_DESCRIPTIONS: ModeDescription[] = [
  {
    id: 'solo_bots',
    name: 'Solo vs Bots',
    icon: '🤖',
    short: 'Juega al instante contra aldeanos IA.',
    preset: { mode: 'solo_bots', startingMoney: 1500, maxRounds: null, weatherEvents: true, auctionEnabled: true },
  },
  {
    id: 'classic',
    name: 'Clásico',
    icon: '🌻',
    short: 'Reglas completas sin límite de rondas.',
    preset: { mode: 'classic', startingMoney: 1500, maxRounds: null, weatherEvents: true, auctionEnabled: true },
  },
  {
    id: 'quick',
    name: 'Rápido',
    icon: '⚡',
    short: '2 propiedades iniciales, 20 rondas y rentas +15%.',
    preset: { mode: 'quick', startingMoney: 1200, maxRounds: 20, weatherEvents: true, auctionEnabled: true },
  },
  {
    id: 'coop',
    name: 'Cooperativo',
    icon: '🤝',
    short: 'Todos juntos para restaurar el Centro Comunitario.',
    preset: { mode: 'coop', startingMoney: 1500, maxRounds: 25, weatherEvents: true, auctionEnabled: false, coopTarget: 2500 },
  },
  {
    id: 'teams',
    name: 'Por Equipos',
    icon: '🚩',
    short: 'Equipo Sol vs Equipo Río. Rentas $0 entre aliados.',
    preset: { mode: 'teams', startingMoney: 1500, maxRounds: 25, weatherEvents: true, auctionEnabled: true },
  },
  {
    id: 'fiesta',
    name: 'Fiesta',
    icon: '🎪',
    short: 'Estaciones, clima y festivales del valle.',
    preset: { mode: 'fiesta', startingMoney: 1600, maxRounds: 24, weatherEvents: true, auctionEnabled: true },
  },
  {
    id: 'daily',
    name: 'Desafío Diario',
    icon: '📅',
    short: 'Semilla única del día para competir por récord.',
    preset: { mode: 'daily', startingMoney: 1500, maxRounds: 18, weatherEvents: true, auctionEnabled: true },
  },
  {
    id: 'online',
    name: 'Multijugador',
    icon: '🌐',
    short: 'Crea o únete a una sala con código en línea.',
    preset: { mode: 'online', startingMoney: 1500, maxRounds: null, weatherEvents: true, auctionEnabled: true },
    isOnlineOnly: true,
  },
];
