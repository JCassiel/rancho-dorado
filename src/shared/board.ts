import type { AvatarDef, AvatarId, Card, CharacterPerkId, ColorGroup, Tile } from './types';

export const BOARD_SIZE = 40;
export const STARTING_MONEY = 1500;
export const PASS_START_REWARD = 200;
export const JAIL_TILE_ID = 10;
export const REST_TILE_ID = 20;
export const GO_TO_JAIL_TILE_ID = 30;
export const JAIL_FINE = 50;
export const MAX_PLAYER_NAME_LENGTH = 32;
export const MAX_PLAYERS = 6;
export const MIN_PLAYERS = 2;
export const AUCTION_DURATION_MS = 15000;
export const BANK_HOUSES = 32;
export const BANK_HOTELS = 12;

export const UPGRADE_STAGE_NAMES = [
  'Semillas',
  'Cultivo',
  'Granero',
  'Granero + Silo',
  'Casa Rural',
  'Finca Completa',
] as const;

const FARMERS: AvatarDef[] = [
  {
    id: 'fox',
    name: 'Toño Milpas',
    title: 'Sembrador del Alba',
    emoji: '',
    color: '#D9642B',
    accentColor: '#FFE1CE',
    shape: 'diamond',
    symbol: '◆',
    personality: 'Trabajador y soñador',
    quote: 'Heredé tres semillas de mi abuelo. Hoy mis calabazas llenan la feria.',
  },
  {
    id: 'cow',
    name: 'Lola Cencerro',
    title: 'Pastora del Prado',
    emoji: '',
    color: '#4F6D7A',
    accentColor: '#DCEAF0',
    shape: 'circle',
    symbol: '●',
    personality: 'Amable y generosa',
    quote: 'Empecé con una oveja perdida y ahora el rebaño me sigue hasta la escuela.',
  },
  {
    id: 'chick',
    name: 'Sol Dalia',
    title: 'Florista del Valle',
    emoji: '',
    color: '#D69E0E',
    accentColor: '#FFF3C4',
    shape: 'star',
    symbol: '★',
    personality: 'Alegre y radiante',
    quote: 'Planté girasoles para marcar el camino de vuelta a casa.',
  },
  {
    id: 'bunny',
    name: 'Lía Acuarela',
    title: 'Pintora de la Ribera',
    emoji: '',
    color: '#C25B84',
    accentColor: '#FADBE7',
    shape: 'heart',
    symbol: '♥',
    personality: 'Creativa y cálida',
    quote: 'Llegué para pintar una colina y me quedé las cuatro estaciones.',
  },
  {
    id: 'pig',
    name: 'Beto Mezquite',
    title: 'Herrero del Yunque',
    emoji: '',
    color: '#A84E3E',
    accentColor: '#F7DFD9',
    shape: 'square',
    symbol: '■',
    personality: 'Fuerte y confiable',
    quote: 'Una buena herramienta forjada a mano dura toda la vida.',
  },
  {
    id: 'sheep',
    name: 'Clara Robledo',
    title: 'Carpintera del Pinar',
    emoji: '',
    color: '#528A78',
    accentColor: '#D6EFE7',
    shape: 'clover',
    symbol: '♣',
    personality: 'Práctica e ingeniosa',
    quote: 'Dame buena madera de pino y te levanto una finca entera.',
  },
  {
    id: 'frog',
    name: 'Tomás Ribera',
    title: 'Pescador del Arroyo',
    emoji: '',
    color: '#3A8F49',
    accentColor: '#D3F0D8',
    shape: 'leaf',
    symbol: '▲',
    personality: 'Tranquilo y paciente',
    quote: 'El muelle al amanecer es el rincón más sereno del pueblo.',
  },
  {
    id: 'bee',
    name: 'Mía Canela',
    title: 'Panadera del Horno',
    emoji: '',
    color: '#B57D00',
    accentColor: '#FFF0C2',
    shape: 'hex',
    symbol: '⬡',
    personality: 'Dulce y hospitalaria',
    quote: 'En la Fonda siempre huele a pan tibio y mermelada casera.',
  },
  {
    id: 'owl',
    name: 'Don Cirilo',
    title: 'Cronista del Mirador',
    emoji: '',
    color: '#5E5378',
    accentColor: '#E6E1F2',
    shape: 'moon',
    symbol: '☾',
    personality: 'Observador y prudente',
    quote: 'Las viejas crónicas del valle guardan secretos de cosecha.',
  },
  {
    id: 'cat',
    name: 'Nora Romero',
    title: 'Boticaria de la Plaza',
    emoji: '',
    color: '#C77A3C',
    accentColor: '#FBE6D1',
    shape: 'triangle',
    symbol: '△',
    personality: 'Atenta y serena',
    quote: 'Una taza de té de manzanilla cura cualquier jornada larga.',
  },
  {
    id: 'dog',
    name: 'Leo Cantera',
    title: 'Cantero de la Sierra',
    emoji: '',
    color: '#7A5434',
    accentColor: '#EEDCC9',
    shape: 'sun',
    symbol: '☀',
    personality: 'Valiente y curioso',
    quote: 'Entre las rocas de la sierra siempre brilla una veta nueva.',
  },
  {
    id: 'duck',
    name: 'Abril Vivero',
    title: 'Herbolaria del Vivero',
    emoji: '',
    color: '#2B83A6',
    accentColor: '#D2EEF8',
    shape: 'drop',
    symbol: '♦',
    personality: 'Optimista y sabia',
    quote: 'El vivero de cristal florece incluso en los inviernos fríos.',
  },
];

// High-contrast emblems shared by the printed board and the HTML panels.
export const GROUP_MARK: Record<ColorGroup, string> = {
  huertos:'♥', ribera:'◆', invernaderos:'✿', miel:'⬢',
  mercado:'★', bosque:'▲', lago:'●', hacienda:'♛',
};

export const GROUP_META: Record<ColorGroup, { name: string; color: string; bg: string; tiles: number[] }> = {
  huertos: { name: 'La Granja', color: '#8A5A32', bg: '#EAD9C7', tiles: [1, 3] },
  ribera: { name: 'Costa del Muelle', color: '#3F9BB5', bg: '#D2EEF6', tiles: [6, 8, 9] },
  invernaderos: { name: 'Plaza del Pueblo', color: '#C94E78', bg: '#F8D8E3', tiles: [11, 13, 14] },
  miel: { name: 'Barrio de Oficios', color: '#D68618', bg: '#FBEBC9', tiles: [16, 18, 19] },
  mercado: { name: 'Sendas del Valle', color: '#C84747', bg: '#F9D6D6', tiles: [21, 23, 24] },
  bosque: { name: 'Sierra y Bosques', color: '#387D3C', bg: '#D4EBD5', tiles: [26, 27, 29] },
  lago: { name: 'Alturas Mágicas', color: '#2F8A6B', bg: '#D1EFE4', tiles: [31, 32, 34] },
  hacienda: { name: 'Corazón del Pueblo', color: '#2C588C', bg: '#CFE2F5', tiles: [37, 39] },
};

FARMERS.push({
  ...FARMERS[0], id:'mielera', name:'Pepa Colmena', title:'Guardiana de colmenas', color:'#cc7520',
  personality:'Paciente y curiosa', quote:'Seguí a una abeja hasta un manzano y allí fundé mi primera colmena.'
});

export const NEIGHBORS: AvatarDef[] = ([
  ['luna','Luna Farol','Farolera del barrio','#4546a9','De niña dibujaba estrellas. Ahora las enciendo cada noche en la plaza.'],
  ['doctor','Dra. Nopal','Botarga de genéricos','#00867e','Aprendí a curar el miedo a las vacunas bailando en la banqueta.'],
  ['pregon','Chispa Pregón','Pregonero del centro','#e25f34','A los siete años ya anunciaba los partidos del barrio con un cucurucho.'],
  ['skater','Rulo Banqueta','Patinador de la plaza','#5945ac','Arreglé una tabla olvidada y ahora enseño a patinar en la plaza.'],
  ['tendera','Lucha Pilón','Tenderita de la esquina','#ce4370','Mi mamá abrió la tienda con dos cajas de fruta. De ella aprendí a dar pilón.'],
  ['tacos','Goyo Trompo','Taquero del trompo','#bc3929','Crecí junto al trompo de mi tío y soñé con inventar una salsa de mango.'],
  ['bici','Kika Pedal','Repartidora en bici','#2672c6','Aprendí todas las calles llevando el pan de la mañana.'],
  ['abuela','Doña Tita','Abuela del mandado','#834185','Llevo medio siglo comprando aquí. Aún guardo mi primera lista.'],
  ['musico','Son Cuerdas','Músico callejero','#ae6712','Cambié mi primer sueldo por una guitarra y estrené canción en la plaza.'],
] as const).map(([id,name,title,color,quote],i)=>({
  ...FARMERS[i],id,name,title,color,quote,personality:['Imaginativa y noctámbula','Atenta y bromista','Incansable','Audaz','Generosa','Sociable','Aventurera','Previsora','Romántico'][i],unlockLevel:0
}));
FARMERS.push({...FARMERS[0],id:'brisa',name:'Brisa Papalote',title:'Pilota de papalotes',color:'#078d99',
  personality:'Inquieta y alegre',quote:'Con dos varitas y un hilo le hago cosquillas al cielo.'});
FARMERS.push({
  ...FARMERS[1],
  id: 'nina_nimbo',
  name: 'Nina Nimbo',
  title: 'Cuidadora de nubes',
  color: '#628CB8',
  accentColor: '#E5F4FF',
  shape: 'drop',
  symbol: '◌',
  personality: 'Serena y observadora',
  quote: 'Cuando el cielo se nubla, el rancho también tiene algo que contar.',
  perk: 'Paga 10% menos de renta (mínimo $1).',
});
NEIGHBORS.push({...NEIGHBORS[0],id:'chile',name:'Chuy Habanero',title:'Rey del chile',color:'#da4132',
  personality:'Bailarín y valiente',quote:'¡Mi salsa hace bailar hasta a las piedras!'});
NEIGHBORS.push({
  ...NEIGHBORS[2],
  id: 'pico_picoso',
  name: 'Pico Picoso',
  title: 'Rey de la salsa',
  color: '#D94A32',
  accentColor: '#FFE1B1',
  shape: 'triangle',
  symbol: '▲',
  personality: 'Valiente y chispeante',
  quote: 'Una pizca de chile y hasta las malas rachas se vuelven fiesta.',
  perk: 'Cobra $20 extra al pasar por Plaza del Gallo.',
});
FARMERS.push({
  ...FARMERS[4],
  id: 'comisario',
  name: 'Comisario Bravo',
  title: 'Jefe de la Plaza',
  color: '#3A506B',
  accentColor: '#DCE8F5',
  shape: 'star',
  symbol: '★',
  personality: 'Firme y justo',
  quote: 'Con orden y buena fe, todo el valle prospera en paz.',
  perk: 'Paga 50% menos de fianza en la Cárcel.',
  unlockSeeds: 20,
  unlockHint: 'Reúne 20 semillas o escapa de la Cárcel.',
});
NEIGHBORS.push({
  ...NEIGHBORS[0],
  id: 'catrina',
  name: 'Doña Caléndula',
  title: 'Dama de la Feria',
  color: '#8E3B7B',
  accentColor: '#F8DDF2',
  shape: 'heart',
  symbol: '❖',
  personality: 'Elegante y generosa',
  quote: 'Cada carta del correo guarda una buena nueva para la feria.',
  perk: 'Cobra $15 extra en cartas de suerte y correo.',
  unlockSeeds: 35,
  unlockHint: 'Reúne 35 semillas o gana 3 partidas.',
});

FARMERS.push(
  {
    id: 'valeria',
    name: 'Valeria Astral',
    title: 'Astrónoma del Cerro',
    gender: 'mujer',
    emoji: '',
    color: '#3F4B8C',
    accentColor: '#DCE2FF',
    shape: 'star',
    symbol: '✧',
    personality: 'Curiosa y precisa',
    quote: 'Las constelaciones me dicen cuándo sembrar y cuándo celebrar.',
    unlockLevel: 0,
  },
  {
    id: 'mateo_brasa',
    name: 'Mateo Brasa',
    title: 'Alfarero del Horno',
    gender: 'hombre',
    emoji: '',
    color: '#B85A34',
    accentColor: '#FBE0D2',
    shape: 'square',
    symbol: '■',
    personality: 'Sereno y constante',
    quote: 'El barro bueno pide calma, calor parejo y manos firmes.',
    unlockLevel: 0,
  },
  {
    id: 'ximena_luz',
    name: 'Ximena Sol',
    title: 'Tejedora del Valle',
    gender: 'mujer',
    emoji: '',
    color: '#B83B6D',
    accentColor: '#FADAE7',
    shape: 'diamond',
    symbol: '◇',
    personality: 'Ingeniosa y vibrante',
    quote: 'Cada hilo de color guarda una historia de la plaza.',
    unlockLevel: 0,
  },
);

NEIGHBORS.push(
  {
    id: 'diego_rueda',
    name: 'Diego Rueda',
    title: 'Mecánico de Bici',
    gender: 'hombre',
    emoji: '',
    color: '#1E6E73',
    accentColor: '#CFEFF1',
    shape: 'hex',
    symbol: '⬡',
    personality: 'Rápido y servicial',
    quote: 'Con aceite nuevo y buena llave, ninguna subida me detiene.',
    unlockLevel: 0,
  },
  {
    id: 'camila_son',
    name: 'Camila Son',
    title: 'Trompetista de Plaza',
    gender: 'mujer',
    emoji: '',
    color: '#C77A12',
    accentColor: '#FFF0CC',
    shape: 'sun',
    symbol: '♪',
    personality: 'Alegre y audaz',
    quote: 'Cuando suena el kiosco en domingo, todo el barrio sonríe.',
    unlockLevel: 0,
  },
  {
    id: 'hector_cafe',
    name: 'Héctor Grano',
    title: 'Tostador del Portal',
    gender: 'hombre',
    emoji: '',
    color: '#63402A',
    accentColor: '#EADAD0',
    shape: 'clover',
    symbol: '♣',
    personality: 'Amable y astuto',
    quote: 'Un buen café recién tostado abre cualquier trato justo.',
    unlockLevel: 0,
  },
);

const GENDER_BY_AVATAR: Record<string, 'hombre' | 'mujer'> = {
  fox: 'hombre',
  cow: 'mujer',
  chick: 'mujer',
  bunny: 'mujer',
  pig: 'hombre',
  sheep: 'mujer',
  frog: 'hombre',
  bee: 'mujer',
  owl: 'hombre',
  cat: 'mujer',
  dog: 'hombre',
  duck: 'mujer',
  mielera: 'mujer',
  brisa: 'mujer',
  nina_nimbo: 'mujer',
  comisario: 'hombre',
  valeria: 'mujer',
  mateo_brasa: 'hombre',
  ximena_luz: 'mujer',
  luna: 'mujer',
  doctor: 'mujer',
  pregon: 'hombre',
  skater: 'hombre',
  tendera: 'mujer',
  tacos: 'hombre',
  bici: 'mujer',
  abuela: 'mujer',
  musico: 'hombre',
  chile: 'hombre',
  pico_picoso: 'hombre',
  catrina: 'mujer',
  diego_rueda: 'hombre',
  camila_son: 'mujer',
  hector_cafe: 'hombre',
};

const PERK_BY_AVATAR: Record<string, { perkId: CharacterPerkId; perk: string }> = {
  fox: { perkId: 'start_bonus', perk: 'Cobra $20 extra al pasar por Salida.' },
  cow: { perkId: 'rent_discount', perk: 'Paga 10% menos de renta (mínimo $1).' },
  chick: { perkId: 'card_bonus', perk: 'Cobra $15 extra en cartas de suerte y correo.' },
  bunny: { perkId: 'build_discount', perk: '10% de descuento al construir mejoras.' },
  pig: { perkId: 'build_discount', perk: '10% de descuento al construir mejoras.' },
  sheep: { perkId: 'build_discount', perk: '10% de descuento al construir mejoras.' },
  frog: { perkId: 'transport_bonus', perk: 'Cobra $15 extra en tus rutas de transporte.' },
  bee: { perkId: 'card_bonus', perk: 'Cobra $15 extra en cartas de suerte y correo.' },
  owl: { perkId: 'jail_discount', perk: '50% menos fianza y +$15 en Feria/Kiosco.' },
  cat: { perkId: 'rent_discount', perk: 'Paga 10% menos de renta (mínimo $1).' },
  dog: { perkId: 'transport_bonus', perk: 'Cobra $15 extra en tus rutas de transporte.' },
  duck: { perkId: 'start_bonus', perk: 'Cobra $20 extra al pasar por Salida.' },
  mielera: { perkId: 'card_bonus', perk: 'Cobra $15 extra en cartas de suerte y correo.' },
  brisa: { perkId: 'transport_bonus', perk: 'Cobra $15 extra en tus rutas de transporte.' },
  nina_nimbo: { perkId: 'rent_discount', perk: 'Paga 10% menos de renta (mínimo $1).' },
  comisario: { perkId: 'jail_discount', perk: 'Paga 50% menos de fianza en la Cárcel.' },
  valeria: { perkId: 'card_bonus', perk: 'Cobra $15 extra en cartas de suerte y correo.' },
  mateo_brasa: { perkId: 'build_discount', perk: '10% de descuento al construir mejoras.' },
  ximena_luz: { perkId: 'rent_discount', perk: 'Paga 10% menos de renta (mínimo $1).' },
  luna: { perkId: 'card_bonus', perk: 'Cobra $15 extra en cartas de suerte y correo.' },
  doctor: { perkId: 'rent_discount', perk: 'Paga 10% menos de renta (mínimo $1).' },
  pregon: { perkId: 'start_bonus', perk: 'Cobra $20 extra al pasar por Salida.' },
  skater: { perkId: 'transport_bonus', perk: 'Cobra $15 extra en tus rutas de transporte.' },
  tendera: { perkId: 'build_discount', perk: '10% de descuento al construir mejoras.' },
  tacos: { perkId: 'start_bonus', perk: 'Cobra $20 extra al pasar por Salida.' },
  bici: { perkId: 'transport_bonus', perk: 'Cobra $15 extra en tus rutas de transporte.' },
  abuela: { perkId: 'jail_discount', perk: '50% menos fianza y +$15 en Feria/Kiosco.' },
  musico: { perkId: 'card_bonus', perk: 'Cobra $15 extra en cartas de suerte y correo.' },
  chile: { perkId: 'build_discount', perk: '10% de descuento al construir mejoras.' },
  pico_picoso: { perkId: 'start_bonus', perk: 'Cobra $20 extra al pasar por Plaza del Gallo.' },
  catrina: { perkId: 'card_bonus', perk: 'Cobra $15 extra en cartas de suerte y correo.' },
  diego_rueda: { perkId: 'transport_bonus', perk: 'Cobra $15 extra en tus rutas de transporte.' },
  camila_son: { perkId: 'start_bonus', perk: 'Cobra $20 extra al pasar por Salida.' },
  hector_cafe: { perkId: 'jail_discount', perk: '50% menos fianza y +$15 en Feria/Kiosco.' },
};

export function getAvatarPerkId(avatarId: AvatarId): CharacterPerkId {
  return PERK_BY_AVATAR[avatarId]?.perkId ?? 'start_bonus';
}

export function getAvatarGender(avatar: AvatarDef | AvatarId): 'hombre' | 'mujer' {
  if (typeof avatar === 'string') return GENDER_BY_AVATAR[avatar] ?? 'hombre';
  return avatar.gender ?? GENDER_BY_AVATAR[avatar.id] ?? 'hombre';
}

for (const a of FARMERS) {
  a.gender = a.gender ?? GENDER_BY_AVATAR[a.id] ?? 'hombre';
  a.perkId = a.perkId ?? PERK_BY_AVATAR[a.id]?.perkId ?? 'start_bonus';
  a.perk = a.perk ?? PERK_BY_AVATAR[a.id]?.perk;
}
for (const a of NEIGHBORS) {
  a.gender = a.gender ?? GENDER_BY_AVATAR[a.id] ?? 'hombre';
  a.perkId = a.perkId ?? PERK_BY_AVATAR[a.id]?.perkId ?? 'start_bonus';
  a.perk = a.perk ?? PERK_BY_AVATAR[a.id]?.perk;
}

export const AVATARS: AvatarDef[] = [...FARMERS, ...NEIGHBORS];
export const roster = (map?: string) => (map === 'mexico' ? NEIGHBORS : FARMERS);

export const TILES: Tile[] = [
  {
    id: 0,
    name: 'Salida',
    type: 'start',
    icon: 'sun',
    zone: 'Plaza',
    description: 'Cobra $200 cada vez que pases o caigas en la Plaza del Gallo.',
  },
  {
    id: 1,
    name: 'Corral Kikirikí Ronco',
    type: 'property',
    icon: 'barn',
    zone: 'La Granja',
    group: 'huertos',
    price: 60,
    rents: [6, 22, 54, 120, 195, 290],
    upgradeCost: 50,
  },
  {
    id: 2,
    name: 'Buzón del Ministerio',
    shortName: 'Ministerio',
    type: 'community',
    icon: 'mailbox',
    zone: 'Plaza',
    description: 'Saca una carta del Buzón del Ministerio.',
  },
  {
    id: 3,
    name: 'Corral Marrano Feliz',
    type: 'property',
    icon: 'leaf',
    zone: 'La Granja',
    group: 'huertos',
    price: 80,
    rents: [8, 28, 66, 140, 220, 340],
    upgradeCost: 50,
  },
  {
    id: 4,
    name: 'Semilla',
    type: 'tax',
    icon: 'coin',
    zone: 'Plaza',
    taxAmount: 100,
    description: 'Aporta $100 para el banco de semillas del pueblo.',
  },
  {
    id: 5,
    name: 'Estación El Guajolotero',
    type: 'station',
    icon: 'cart',
    zone: 'Caminos',
    price: 200,
    description: 'Renta: $30 (1), $60 (2), $120 (3) o $220 (4).',
  },
  {
    id: 6,
    name: 'Huerto El Aguacatón',
    type: 'property',
    icon: 'shell',
    zone: 'Costa del Muelle',
    group: 'ribera',
    price: 100,
    rents: [10, 30, 75, 165, 260, 390],
    upgradeCost: 50,
  },
  {
    id: 7,
    name: 'Pregón de la Suerte',
    shortName: 'Suerte',
    type: 'chance',
    icon: 'board',
    zone: 'Plaza',
    description: 'Saca una carta del Pregón de la Suerte.',
  },
  {
    id: 8,
    name: 'Huerto Chile Tatemado',
    type: 'property',
    icon: 'anchor',
    zone: 'Costa del Muelle',
    group: 'ribera',
    price: 100,
    rents: [10, 32, 78, 170, 270, 400],
    upgradeCost: 50,
  },
  {
    id: 9,
    name: 'Huerto El Espantapájaros',
    type: 'property',
    icon: 'fish',
    zone: 'Costa del Muelle',
    group: 'ribera',
    price: 120,
    rents: [12, 36, 90, 195, 300, 450],
    upgradeCost: 50,
  },
  {
    id: 10,
    name: 'Cárcel',
    type: 'jail',
    icon: 'jail',
    zone: 'Cárcel',
    description: 'Solo de visita al pasar. Si estás preso: sal sacando dobles, pagando fianza ($50) o usando una Carta de Libertad.',
  },
  {
    id: 11,
    name: 'Panadería Concha Inflada',
    type: 'property',
    icon: 'clinic',
    zone: 'Plaza del Pueblo',
    group: 'invernaderos',
    price: 140,
    rents: [14, 42, 105, 220, 340, 500],
    upgradeCost: 100,
  },
  {
    id: 12,
    name: 'Cooperativa Pozo Hondo',
    type: 'utility',
    icon: 'windmill',
    zone: 'Servicios',
    price: 150,
    description: 'Renta: dados × 5 (1 servicio) o dados × 12 (los 2).',
  },
  {
    id: 13,
    name: 'Panadería Polvorón Seco',
    type: 'property',
    icon: 'store',
    zone: 'Plaza del Pueblo',
    group: 'invernaderos',
    price: 140,
    rents: [14, 44, 110, 225, 350, 520],
    upgradeCost: 100,
  },
  {
    id: 14,
    name: 'Panadería Puerquito Tibio',
    type: 'property',
    icon: 'inn',
    zone: 'Plaza del Pueblo',
    group: 'invernaderos',
    price: 160,
    rents: [16, 48, 120, 250, 380, 560],
    upgradeCost: 100,
  },
  {
    id: 15,
    name: 'Estación Burro Express',
    type: 'station',
    icon: 'train',
    zone: 'Caminos',
    price: 200,
    description: 'Renta: $30 (1), $60 (2), $120 (3) o $220 (4).',
  },
  {
    id: 16,
    name: 'Quesería Hebra Larga',
    type: 'property',
    icon: 'anvil',
    zone: 'Barrio de Oficios',
    group: 'miel',
    price: 180,
    rents: [18, 54, 135, 280, 420, 620],
    upgradeCost: 100,
  },
  {
    id: 17,
    name: 'Buzón del Ministerio',
    shortName: 'Ministerio',
    type: 'community',
    icon: 'mailbox',
    zone: 'Barrio de Oficios',
    description: 'Saca una carta del Buzón del Ministerio.',
  },
  {
    id: 18,
    name: 'Quesería Vaca Consentida',
    type: 'property',
    icon: 'cow',
    zone: 'Barrio de Oficios',
    group: 'miel',
    price: 180,
    rents: [18, 56, 140, 290, 435, 640],
    upgradeCost: 100,
  },
  {
    id: 19,
    name: 'Quesería El Quesote',
    type: 'property',
    icon: 'saw',
    zone: 'Barrio de Oficios',
    group: 'miel',
    price: 200,
    rents: [20, 60, 150, 310, 460, 680],
    upgradeCost: 100,
  },
  {
    id: 20,
    name: 'Feria',
    type: 'rest',
    icon: 'festival',
    zone: 'Feria',
    description: 'Descansa en la Pradera de Feria. En modo Fiesta otorga un bono de cosecha.',
  },
  {
    id: 21,
    name: 'Rancho Burro Terco',
    type: 'property',
    icon: 'lamp',
    zone: 'Sendas del Valle',
    group: 'mercado',
    price: 220,
    rents: [22, 66, 165, 340, 500, 740],
    upgradeCost: 150,
  },
  {
    id: 22,
    name: 'Pregón de la Suerte',
    shortName: 'Suerte',
    type: 'chance',
    icon: 'board',
    zone: 'Sendas del Valle',
    description: 'Saca una carta del Pregón de la Suerte.',
  },
  {
    id: 23,
    name: 'Rancho Espuela Cantora',
    type: 'property',
    icon: 'book',
    zone: 'Sendas del Valle',
    group: 'mercado',
    price: 220,
    rents: [22, 68, 170, 350, 520, 760],
    upgradeCost: 150,
  },
  {
    id: 24,
    name: 'Rancho Toro Manso',
    type: 'property',
    icon: 'market',
    zone: 'Sendas del Valle',
    group: 'mercado',
    price: 240,
    rents: [24, 72, 185, 380, 560, 820],
    upgradeCost: 150,
  },
  {
    id: 25,
    name: 'Estación El Tractorazo',
    type: 'station',
    icon: 'ferry',
    zone: 'Caminos',
    price: 200,
    description: 'Renta: $30 (1), $60 (2), $120 (3) o $220 (4).',
  },
  {
    id: 26,
    name: 'Palenque Gusano Valiente',
    type: 'property',
    icon: 'water',
    zone: 'Sierra y Bosques',
    group: 'bosque',
    price: 260,
    rents: [26, 78, 200, 410, 600, 880],
    upgradeCost: 150,
  },
  {
    id: 27,
    name: 'Palenque El Alambique',
    type: 'property',
    icon: 'lake',
    zone: 'Sierra y Bosques',
    group: 'bosque',
    price: 260,
    rents: [26, 80, 205, 420, 615, 900],
    upgradeCost: 150,
  },
  {
    id: 28,
    name: 'Cooperativa El Molino',
    type: 'utility',
    icon: 'well',
    zone: 'Servicios',
    price: 150,
    description: 'Renta: dados × 5 (1 servicio) o dados × 12 (los 2).',
  },
  {
    id: 29,
    name: 'Palenque Cruda Moral',
    type: 'property',
    icon: 'pickaxe',
    zone: 'Sierra y Bosques',
    group: 'bosque',
    price: 280,
    rents: [28, 84, 215, 440, 650, 950],
    upgradeCost: 150,
  },
  {
    id: 30,
    name: 'Ve a la Cárcel',
    shortName: 'A la Cárcel',
    type: 'go_to_jail',
    icon: 'handcuffs',
    zone: 'Cárcel',
    description: '¡Directo a la Cárcel! Vas sin pasar por Salida ni cobrar $200.',
  },
  {
    id: 31,
    name: 'Posada Gallo Madrugador',
    type: 'property',
    icon: 'tower',
    zone: 'Alturas Mágicas',
    group: 'lago',
    price: 300,
    rents: [30, 90, 230, 470, 690, 1000],
    upgradeCost: 200,
  },
  {
    id: 32,
    name: 'Posada Adobe Chic',
    type: 'property',
    icon: 'telescope',
    zone: 'Alturas Mágicas',
    group: 'lago',
    price: 300,
    rents: [32, 95, 240, 490, 720, 1040],
    upgradeCost: 200,
  },
  {
    id: 33,
    name: 'Buzón del Ministerio',
    shortName: 'Ministerio',
    type: 'community',
    icon: 'mailbox',
    zone: 'Alturas Mágicas',
    description: 'Saca una carta del Buzón del Ministerio.',
  },
  {
    id: 34,
    name: 'Posada El Temazcalazo',
    type: 'property',
    icon: 'gem',
    zone: 'Alturas Mágicas',
    group: 'lago',
    price: 320,
    rents: [34, 102, 255, 520, 760, 1100],
    upgradeCost: 200,
  },
  {
    id: 35,
    name: 'Estación Tren Lento',
    type: 'station',
    icon: 'train',
    zone: 'Caminos',
    price: 200,
    description: 'Renta: $30 (1), $60 (2), $120 (3) o $220 (4).',
  },
  {
    id: 36,
    name: 'Pregón de la Suerte',
    shortName: 'Suerte',
    type: 'chance',
    icon: 'board',
    zone: 'Corazón del Pueblo',
    description: 'Saca una carta del Pregón de la Suerte.',
  },
  {
    id: 37,
    name: 'Hacienda Virrey Cansado',
    type: 'property',
    icon: 'townhall',
    zone: 'Corazón del Pueblo',
    group: 'hacienda',
    price: 350,
    rents: [38, 115, 285, 570, 840, 1220],
    upgradeCost: 200,
  },
  {
    id: 38,
    name: 'Tributo',
    type: 'tax',
    icon: 'ribbon',
    zone: 'Corazón del Pueblo',
    taxAmount: 150,
    description: 'Aporta $150 para adornar y preparar la feria anual del pueblo.',
  },
  {
    id: 39,
    name: 'Hacienda Agave Real',
    type: 'property',
    icon: 'estate',
    zone: 'Corazón del Pueblo',
    group: 'hacienda',
    price: 400,
    rents: [50, 140, 340, 680, 980, 1400],
    upgradeCost: 200,
  },
];

export const CHANCE_CARDS: Card[] = [
  { id: 'ch1', deck: 'chance', title: 'Listón de la milpa', text: 'Tu cosecha ganó el listón dorado en la feria. Cobra $150.', icon: 'trophy', effect: { kind: 'cash', amount: 150 } },
  { id: 'ch2', deck: 'chance', title: 'Canto del gallo', text: 'Avanza a Salida (Plaza del Gallo) y cobra $200.', icon: 'sun', effect: { kind: 'move_to', tileId: 0, collectStart: true } },
  { id: 'ch3', deck: 'chance', title: 'Carta de Libertad', text: 'Guarda esta carta para salir gratis de la Cárcel cuando lo necesites.', icon: 'key', effect: { kind: 'jail_card' } },
  { id: 'ch4', deck: 'chance', title: 'Carreta Expresa', text: 'Avanza hasta el camino de transporte más cercano.', icon: 'cart', effect: { kind: 'nearest_station' } },
  { id: 'ch5', deck: 'chance', title: 'Chubasco de Verano', text: 'Repara cercas y techos: paga $25 por mejora y $80 por finca completa.', icon: 'rain', effect: { kind: 'repairs', perGranero: 25, perHacienda: 80 } },
  { id: 'ch6', deck: 'chance', title: 'Regadera Olvidada', text: 'Regresa 3 casillas para recoger tu regadera de latón.', icon: 'water', effect: { kind: 'move_relative', delta: -3 } },
  { id: 'ch7', deck: 'chance', title: '¡Directo a la Cárcel!', text: 'Te sorprendieron cerrando el camino sin permiso. Ve directo a la Cárcel sin cobrar $200.', icon: 'handcuffs', effect: { kind: 'go_to_jail' } },
  { id: 'ch8', deck: 'chance', title: 'Encargo de la Taberna', text: 'Mía Canela compró tus fresas y queso fresco. Cobra $100.', icon: 'inn', effect: { kind: 'cash', amount: 100 } },
  { id: 'ch9', deck: 'chance', title: 'Abono del Invernadero', text: 'Invertiste en semillas de otoño. Paga $50.', icon: 'seed', effect: { kind: 'cash', amount: -50 } },
  { id: 'ch10', deck: 'chance', title: 'Visita a la Quesería', text: 'Avanza a Quesería Hebra Larga. Si pasas Salida, cobra $200.', icon: 'anvil', effect: { kind: 'move_to', tileId: 16, collectStart: true } },
  { id: 'ch11', deck: 'chance', title: 'Mermelada Artesanal', text: 'Todos los vecinos te compraron frascos. Cobra $20 de cada jugador.', icon: 'gift', effect: { kind: 'from_each_player', amount: 20 } },
  { id: 'ch12', deck: 'chance', title: 'Vale de Panadería', text: 'Te devuelven un saldo a favor en Panadería Polvorón Seco. Cobra $75.', icon: 'store', effect: { kind: 'cash', amount: 75 } },
  { id: 'ch13', deck: 'chance', title: 'Noche en la Posada', text: 'Avanza a Posada Gallo Madrugador. Si pasas Salida, cobra $200.', icon: 'tower', effect: { kind: 'move_to', tileId: 31, collectStart: true } },
  { id: 'ch14', deck: 'chance', title: 'Tesorillo del Bosque', text: 'Encontraste una bolsa antigua junto al sendero. Cobra $120.', icon: 'coin', effect: { kind: 'cash', amount: 120 } },
  { id: 'ch15', deck: 'chance', title: 'Cerca del Huerto', text: 'Aporta madera para arreglar Huerto Chile Tatemado. Paga $40.', icon: 'saw', effect: { kind: 'cash', amount: -40 } },
  { id: 'ch16', deck: 'chance', title: 'Jaripeo de domingo', text: 'Ve directo a la Feria.', icon: 'festival', effect: { kind: 'move_to', tileId: 20, collectStart: true } },
  { id: 'ch17', deck: 'chance', title: 'Brindis en el Palenque', text: 'Tu receta ganó premio en Palenque Cruda Moral. Cobra $180.', icon: 'gem', effect: { kind: 'cash', amount: 180 } },
  { id: 'ch18', deck: 'chance', title: 'Café de Olla', text: 'Avanza 4 casillas con energía renovada.', icon: 'sun', effect: { kind: 'move_relative', delta: 4 } },
  { id: 'ch19', deck: 'chance', title: 'Viento de Sierra', text: 'El aire fresco empuja tu carreta 2 casillas adelante.', icon: 'windmill', effect: { kind: 'move_relative', delta: 2 } },
  { id: 'ch20', deck: 'chance', title: 'Rifa de la Plaza', text: 'Tu boleto dorado salió premiado. Cobra $140.', icon: 'star', effect: { kind: 'cash', amount: 140 } },
  { id: 'ch21', deck: 'chance', title: 'Cerca Caída', text: 'Contrata tablas nuevas para el potrero. Paga $55.', icon: 'hammer', effect: { kind: 'cash', amount: -55 } },
  { id: 'ch22', deck: 'chance', title: 'Camino a la Posada', text: 'Avanza a Posada Adobe Chic. Si pasas por la Salida, cobra $200.', icon: 'telescope', effect: { kind: 'move_to', tileId: 32, collectStart: true } },
];

export const COMMUNITY_CARDS: Card[] = [
  { id: 'co1', deck: 'community', title: 'Noche de antojitos', text: 'Vendiste pasteles de zarzamora. Cobra $120.', icon: 'inn', effect: { kind: 'cash', amount: 120 } },
  { id: 'co2', deck: 'community', title: 'Ronda de Sidra', text: 'Invitas sidra tibia de manzana a todos. Paga $20 a cada jugador.', icon: 'gift', effect: { kind: 'to_each_player', amount: 20 } },
  { id: 'co3', deck: 'community', title: 'Indulto del Palacio', text: 'Carta de Libertad: sal gratis de la Cárcel cuando lo necesites.', icon: 'key', effect: { kind: 'jail_card' } },
  { id: 'co4', deck: 'community', title: 'Cuidado de la Quesería', text: 'Revisión anual en Quesería Vaca Consentida. Paga $60.', icon: 'cow', effect: { kind: 'cash', amount: -60 } },
  { id: 'co5', deck: 'community', title: 'Queso de Rancho', text: 'Se vendió todo en la plaza dominical. Cobra $90.', icon: 'market', effect: { kind: 'cash', amount: 90 } },
  { id: 'co6', deck: 'community', title: 'Obra en Carpintería', text: 'Paga $20 por mejora y $65 por finca completa.', icon: 'hammer', effect: { kind: 'repairs', perGranero: 20, perHacienda: 65 } },
  { id: 'co7', deck: 'community', title: 'Canasta de Cumpleaños', text: 'Los vecinos te prepararon una sorpresa. Cobra $150.', icon: 'gift', effect: { kind: 'cash', amount: 150 } },
  { id: 'co8', deck: 'community', title: 'Guirnaldas de Flores', text: 'Compraste listones y ramos para la plaza. Paga $40.', icon: 'flower', effect: { kind: 'cash', amount: -40 } },
  { id: 'co9', deck: 'community', title: 'Orden del Comisario', text: 'Ve directo a la Cárcel sin pasar por Salida ni cobrar $200.', icon: 'handcuffs', effect: { kind: 'go_to_jail' } },
  { id: 'co10', deck: 'community', title: 'Amanecer en el Valle', text: 'Regresa a Salida (Plaza del Gallo) y cobra $200.', icon: 'sun', effect: { kind: 'move_to', tileId: 0, collectStart: true } },
  { id: 'co11', deck: 'community', title: 'Premio Vecinal', text: 'Completaste un paquete en Hacienda Agave Real. Cobra $200.', icon: 'townhall', effect: { kind: 'cash', amount: 200 } },
  { id: 'co12', deck: 'community', title: 'Mano en la Cosecha', text: 'Todos agradecen tu ayuda en el trigo. Cobra $25 de cada jugador.', icon: 'wheat', effect: { kind: 'from_each_player', amount: 25 } },
  { id: 'co13', deck: 'community', title: 'Miel del Pinar', text: 'Tus colmenas ganaron medalla dorada. Cobra $130.', icon: 'star', effect: { kind: 'cash', amount: 130 } },
  { id: 'co14', deck: 'community', title: 'Conservas de Otoño', text: 'Compartiste frascos de fruta en el pueblo. Cobra $80.', icon: 'autumn', effect: { kind: 'cash', amount: 80 } },
  { id: 'co15', deck: 'community', title: 'Ajuste en la Quesería', text: 'Prensa nueva en Quesería Hebra Larga. Paga $45.', icon: 'anvil', effect: { kind: 'cash', amount: -45 } },
  { id: 'co16', deck: 'community', title: 'Cosecha del Huerto', text: 'Vendiste chiles frescos en Huerto Chile Tatemado. Cobra $95.', icon: 'fish', effect: { kind: 'cash', amount: 95 } },
  { id: 'co17', deck: 'community', title: 'Apoyo del Concejo', text: 'Estímulo local a pequeños productores. Cobra $60.', icon: 'scroll', effect: { kind: 'cash', amount: 60 } },
  { id: 'co18', deck: 'community', title: 'Reunión del Pueblo', text: 'Avanza hasta Hacienda Virrey Cansado.', icon: 'townhall', effect: { kind: 'move_to', tileId: 37, collectStart: true } },
  { id: 'co19', deck: 'community', title: 'Tanda de Atole', text: 'Cada vecino te paga su taza de atole caliente. Cobra $15 de cada uno.', icon: 'tea', effect: { kind: 'from_each_player', amount: 15 } },
  { id: 'co20', deck: 'community', title: 'Siembra Compartida', text: 'Reparten ganancias de la parcela vecinal. Cobra $110.', icon: 'seed', effect: { kind: 'cash', amount: 110 } },
  { id: 'co21', deck: 'community', title: 'Tejado de Barro', text: 'Arreglaste unas tejas tras la tormenta. Paga $50.', icon: 'barn', effect: { kind: 'cash', amount: -50 } },
  { id: 'co22', deck: 'community', title: 'Banda de la Feria', text: 'Apoyaste a los músicos de la plaza y te devolvieron la alegría. Cobra $85.', icon: 'festival', effect: { kind: 'cash', amount: 85 } },
];

export const CARD_BY_ID: Record<string, Card> = Object.fromEntries(
  [...CHANCE_CARDS, ...COMMUNITY_CARDS].map((c) => [c.id, c]),
);

export const STATION_IDS = TILES.filter((t) => t.type === 'station').map((t) => t.id);
export const UTILITY_IDS = TILES.filter((t) => t.type === 'utility').map((t) => t.id);
export const BUYABLE_TYPES = new Set(['property', 'station', 'utility']);

export function getMortgageValue(tile: Tile): number {
  return Math.floor((tile.price ?? 0) / 2);
}

export function getUnmortgageCost(tile: Tile): number {
  const raw = Math.ceil(getMortgageValue(tile) * 1.1);
  return Math.ceil(raw / 5) * 5;
}

// Both maps share the economic curve, group membership and transport routes.
// Resolve the theme per room so concurrent Durable Objects never share state.
const streets: Array<string | [string, string]> = [
  'Salida',
  'Garnachas Doña Manteca',
  ['Buzón del Ministerio', 'Ministerio'],
  'Garnachas El Refrito',
  'Predial',
  'Ruta El Frenón',
  'Papelería El Acordeón',
  ['Pregón de la Suerte', 'Suerte'],
  'Papelería Sin Cambio',
  'Papelería Domingo Noche',
  'Cárcel',
  'Abarrotes El Fiado',
  'Central El Diablito',
  'Abarrotes Cambio Chicle',
  'Abarrotes Mañana Pago',
  'Ruta Hay Lugares',
  'Tacos El Perro Fiel',
  ['Buzón del Ministerio', 'Ministerio'],
  'Tacos Trompo Infinito',
  'Tacos Revive Muertos',
  'Kiosco',
  'Taller El Ruidito',
  ['Pregón de la Suerte', 'Suerte'],
  'Taller Mañana Queda',
  'Taller Sobró Tornillo',
  'Ruta El Bacheo',
  'Farmacia Sana Sana',
  'Farmacia Doctor Baila',
  'Central Tinaco Seco',
  'Farmacia El Chochito',
  ['Ve a la Cárcel', 'A la Cárcel'],
  'Salón El Chambelán',
  'Salón El Sonidero',
  ['Buzón del Ministerio', 'Ministerio'],
  'Salón El Recalentado',
  'Ruta El Claxonazo',
  ['Pregón de la Suerte', 'Suerte'],
  'Arena El Sillazo',
  'Cuota',
  'Arena Tercera Caída',
];
export const CITY_TILES: Tile[] = TILES.map((tile, id) => {
  const entry = streets[id];
  const name = Array.isArray(entry) ? entry[0] : entry;
  const shortName = Array.isArray(entry) ? entry[1] : undefined;
  return {
    ...tile,
    name,
    shortName,
    zone: tile.group ? ({
      huertos:'La Esquina',ribera:'Callejón del Pan',invernaderos:'Los Portales',miel:'Avenida Taller',
      mercado:'El Jardín',bosque:'La Alameda',lago:'Distrito Central',hacienda:'Plaza Mayor'
    })[tile.group] : tile.type === 'jail' || tile.type === 'go_to_jail' ? 'Cárcel' : 'Barrio',
    description: tile.type === 'chance'
      ? 'Saca una carta del Pregón de la Suerte.'
      : tile.type === 'community'
        ? 'Saca una carta del Buzón del Ministerio.'
        : tile.type === 'tax' ? 'Paga $'+tile.taxAmount : tile.type === 'rest' ? 'Descansa en el kiosco.' : tile.description
  };
});
export interface MapCatalogItem {
  id: 'valle' | 'mexico' | 'costa' | 'sierra' | 'desierto';
  name: string;
  shortName: string;
  synopsis: string;
  vibe: string;
  pace: string;
  players: string;
  accent: string;
  bgFrom: string;
  bgTo: string;
  badge: string;
  funName: string;
  gimmick: string;
}

export const MAP_CATALOG: MapCatalogItem[] = [
  {
    id: 'valle',
    name: 'Valle del Agave',
    funName: 'Rancho Relajo',
    shortName: 'Valle',
    synopsis: 'Cultivos, granero, molino y animales de granja en el corazón del valle.',
    gimmick: 'Cosecha de Salida: cobras +$10 extra por cada mejora en tus fincas al pasar por Salida.',
    vibe: 'Granja soleada',
    pace: 'Equilibrado',
    players: '2–6 jug.',
    accent: '#2e8b57',
    bgFrom: '#4d9b58',
    bgTo: '#d9c074',
    badge: 'Clásico',
  },
  {
    id: 'mexico',
    name: 'Barrio del Comal',
    funName: 'Avenida del Antojo',
    shortName: 'Barrio',
    synopsis: 'Calles con semáforos, toldos, papel picado, puestos y coches rodando.',
    gimmick: 'Bono de Esquina: cada 3 locales que compres te da +$75 de pilón al instante.',
    vibe: 'Ciudad festiva',
    pace: 'Ágil',
    players: '2–6 jug.',
    accent: '#d95d39',
    bgFrom: '#d95d39',
    bgTo: '#f4b942',
    badge: 'Popular',
  },
  {
    id: 'costa',
    name: 'Puerto Brisa',
    funName: 'Bahía Chiringuito',
    shortName: 'Puerto',
    synopsis: 'Palapas, faro, veleros y muelles sobre el mar turquesa.',
    gimmick: 'Brisa de Ferry: cobras +$25 extra por cada Ferry propio al pasar por Malecón Salida.',
    vibe: 'Costa tropical',
    pace: 'Estratégico',
    players: '2–6 jug.',
    accent: '#0e8aa3',
    bgFrom: '#0e8aa3',
    bgTo: '#58c9b9',
    badge: 'Nuevo',
  },
  {
    id: 'sierra',
    name: 'Sierra del Pinar',
    funName: 'Pueblo Neblina',
    shortName: 'Sierra',
    synopsis: 'Cabañas de cedro, teleféricos, arroyos fríos y bosque de pinos.',
    gimmick: 'Bono de Cumbre: cobras +$35 extra por cada región completa al pasar por Mirador Salida.',
    vibe: 'Bosque alpino',
    pace: 'Estratégico',
    players: '2–6 jug.',
    accent: '#2f6f5e',
    bgFrom: '#2f6f5e',
    bgTo: '#94c0b1',
    badge: 'Nuevo',
  },
  {
    id: 'desierto',
    name: 'Dunas de Ópalo',
    funName: 'Oasis Dorado',
    shortName: 'Oasis',
    synopsis: 'Bazares de adobe, caravanas, dunas doradas y manantial turquesa.',
    gimmick: 'Tesoro del Oasis: cobras +$40 al sacar dobles o descansar en Oasis Libre.',
    vibe: 'Oasis dorado',
    pace: 'Ágil',
    players: '2–6 jug.',
    accent: '#c87d28',
    bgFrom: '#c87d28',
    bgTo: '#f3d189',
    badge: 'Nuevo',
  },
];

const COSTA_NAMES: Record<number, string> = {
  0: 'Malecón Salida',
  1: 'Muelle Chico El Ancla',
  2: 'Botella al Mar',
  3: 'Muelle Chico La Red',
  4: 'Impuesto Portuario',
  5: 'Ferry La Gaviota',
  6: 'Palapa El Coco Loco',
  7: 'Brisa de Suerte',
  8: 'Palapa La Hamaca',
  9: 'Palapa Brisa Salada',
  10: 'Capitanía (Visita)',
  11: 'Malecón La Cevichería',
  12: 'Planta Desalinizadora',
  13: 'Malecón El Coral',
  14: 'Malecón Las Conchas',
  15: 'Muelle de Cruceros',
  16: 'Caleta El Delfín',
  17: 'Botella al Mar',
  18: 'Caleta La Tortuga',
  19: 'Caleta Arena Blanca',
  20: 'Playa Libre',
  21: 'Mirador El Pelícano',
  22: 'Brisa de Suerte',
  23: 'Mirador La Puesta',
  24: 'Mirador Del Faro',
  25: 'Lancha Express',
  26: 'Bahía Las Velas',
  27: 'Bahía El Timón',
  28: 'Faro y Capitanía',
  29: 'Bahía La Sirena',
  30: '¡A Capitanía!',
  31: 'Isla Del Coral',
  32: 'Isla De Las Aves',
  33: 'Botella al Mar',
  34: 'Isla La Perla',
  35: 'Terminal Marítima',
  36: 'Brisa de Suerte',
  37: 'Gran Puerto La Marina',
  38: 'Aduana del Puerto',
  39: 'Gran Puerto El Faro Real',
};

const COSTA_ZONES: Record<string, string> = {
  huertos: 'Muelle Chico',
  ribera: 'Palapas',
  invernaderos: 'Malecón',
  miel: 'Caleta',
  mercado: 'Mirador',
  bosque: 'Bahía',
  lago: 'Isla',
  hacienda: 'Gran Puerto',
};

export const COSTA_TILES: Tile[] = TILES.map((tile) => ({
  ...tile,
  name: COSTA_NAMES[tile.id] ?? tile.name,
  zone: tile.group
    ? COSTA_ZONES[tile.group] ?? tile.zone
    : tile.type === 'station'
      ? 'Rutas Marítimas'
      : tile.type === 'utility'
        ? 'Servicios del Puerto'
        : tile.type === 'jail' || tile.type === 'go_to_jail'
          ? 'Capitanía'
          : 'Puerto',
  description:
    tile.type === 'chance'
      ? 'Saca una carta de Brisa de Suerte.'
      : tile.type === 'community'
        ? 'Abre una Botella al Mar.'
        : tile.type === 'tax'
          ? `Paga $${tile.taxAmount} en la Aduana.`
          : tile.type === 'rest'
            ? 'Descansa frente al mar.'
            : tile.description,
}));


const SIERRA_NAMES: Record<number, string> = {
  0: 'Mirador Salida',
  1: 'Cabaña El Roble',
  2: 'Correo Alpino',
  3: 'Cabaña Musgo Verde',
  4: 'Peaje de Montaña',
  5: 'Teleférico Norte',
  6: 'Pinar Alto',
  7: 'Suerte de Cumbre',
  8: 'Loma del Ciervo',
  9: 'Risco de Niebla',
  10: 'Refugio (Visita)',
  11: 'Arroyo Helado',
  12: 'Turbina Hidro',
  13: 'Cascada Azul',
  14: 'Puente de Cedro',
  15: 'Tren del Bosque',
  16: 'Posada La Chimenea',
  17: 'Correo Alpino',
  18: 'Panadería de Leña',
  19: 'Chocolatería Alta',
  20: 'Claro Libre',
  21: 'Mirador del Águila',
  22: 'Suerte de Cumbre',
  23: 'Sendero del Oso',
  24: 'Cima Nevada',
  25: 'Teleférico Sur',
  26: 'Villa de Piedra',
  27: 'Taller de Esquí',
  28: 'Molino de Viento',
  29: 'Plaza de los Pinos',
  30: 'Ve al Refugio',
  31: 'Lago Espejo',
  32: 'Cabaña del Lago',
  33: 'Correo Alpino',
  34: 'Muelle de Trucha',
  35: 'Estación Cumbre',
  36: 'Suerte de Cumbre',
  37: 'Torre del Mirador',
  38: 'Cuota Forestal',
  39: 'Gran Lodge Dorado',
};

const SIERRA_ZONES: Record<string, string> = {
  corral: 'Cedros', huertos: 'Pinares', ribera: 'Arroyos', invernaderos: 'Posadas',
  miel: 'Cumbres', molinos: 'Villa Alta', panaderia: 'Lago Espejo', haciendas: 'Gran Lodge',
};

export const SIERRA_TILES: Tile[] = TILES.map((tile) => ({
  ...tile,
  name: SIERRA_NAMES[tile.id] ?? tile.name,
  zone: tile.group ? (SIERRA_ZONES[tile.group] ?? tile.zone) : tile.zone,
  price: tile.price != null ? Math.round((tile.price * (tile.id >= 20 ? 1.05 : 1)) / 10) * 10 : undefined,
  description:
    tile.type === 'chance'
      ? 'Saca una carta de Suerte de Cumbre.'
      : tile.type === 'community'
        ? 'Abre el Correo Alpino.'
        : tile.type === 'tax'
          ? `Paga $${tile.taxAmount} de peaje alpino.`
          : tile.type === 'rest'
            ? 'Descansa en el Claro Libre.'
            : tile.description,
}));

const DESIERTO_NAMES: Record<number, string> = {
  0: 'Puerta del Oasis',
  1: 'Carpa del Té',
  2: 'Cofre de Arena',
  3: 'Bazar de Telas',
  4: 'Impuesto de Duna',
  5: 'Caravana del Sol',
  6: 'Duna Ámbar',
  7: 'Brisa del Desierto',
  8: 'Cañón Terracota',
  9: 'Arco de Piedra',
  10: 'Fortaleza (Visita)',
  11: 'Puesto de Dátiles',
  12: 'Pozo Artesiano',
  13: 'Taller de Barro',
  14: 'Mercado de Especias',
  15: 'Caravana de la Luna',
  16: 'Adobe del Alba',
  17: 'Cofre de Arena',
  18: 'Fuente de Ópalo',
  19: 'Patio de Palmeras',
  20: 'Oasis Libre',
  21: 'Terrado Dorado',
  22: 'Brisa del Desierto',
  23: 'Mirador del Halcón',
  24: 'Colina del Cobre',
  25: 'Caravana de Plata',
  26: 'Galería de Alfombras',
  27: 'Horno de Pan Plano',
  28: 'Molino Solar',
  29: 'Plaza de los Arcos',
  30: 'Ve a la Fortaleza',
  31: 'Jardín de Cuarzo',
  32: 'Palacio de Adobe',
  33: 'Cofre de Arena',
  34: 'Espejo de Agua',
  35: 'Caravana Real',
  36: 'Brisa del Desierto',
  37: 'Torre de Ópalo',
  38: 'Tributo del Bazar',
  39: 'Ciudadela Dorada',
};

const DESIERTO_ZONES: Record<string, string> = {
  corral: 'Bazar', huertos: 'Dunas', ribera: 'Mercado', invernaderos: 'Oasis',
  miel: 'Terrados', molinos: 'Arcos', panaderia: 'Jardines', haciendas: 'Ciudadela',
};

export const DESIERTO_TILES: Tile[] = TILES.map((tile) => ({
  ...tile,
  name: DESIERTO_NAMES[tile.id] ?? tile.name,
  zone: tile.group ? (DESIERTO_ZONES[tile.group] ?? tile.zone) : tile.zone,
  description:
    tile.type === 'chance'
      ? 'Saca una carta de Brisa del Desierto.'
      : tile.type === 'community'
        ? 'Abre el Cofre de Arena.'
        : tile.type === 'tax'
          ? `Paga $${tile.taxAmount} de tributo.`
          : tile.type === 'rest'
            ? 'Descansa y cobra en el Oasis Libre.'
            : tile.description,
}));

export const tilesFor = (map?: string) =>
  map === 'mexico'
    ? CITY_TILES
    : map === 'costa'
      ? COSTA_TILES
      : map === 'sierra'
        ? SIERRA_TILES
        : map === 'desierto'
          ? DESIERTO_TILES
          : TILES;
export const stagesFor = (map?: string) =>
  map === 'mexico'
    ? ['Local', 'Mostrador', 'Vitrina', 'Terraza', 'Sucursal', 'Plaza comercial']
    : map === 'costa'
      ? ['Palapa', 'Muelle', 'Posada', 'Mirador', 'Hotel Costero', 'Gran Faro']
      : map === 'sierra'
        ? ['Cabaña', 'Pórtico', 'Chimenea', 'Mirador', 'Refugio', 'Gran Lodge']
        : map === 'desierto'
          ? ['Carpa', 'Puesto', 'Adobe', 'Patio', 'Posada', 'Palacio de Ópalo']
          : UPGRADE_STAGE_NAMES;

const barrioEvents: Record<string,[string,string,Card['effect']]> = {
  ch1:['¡Se acabó la salsa!','La fila dio la vuelta a la cuadra. Cobra $135.',{kind:'cash',amount:135}],
  ch2:['Desfile de faroles','Avanza a Salida y cobra $200.',{kind:'move_to',tileId:0,collectStart:true}],
  ch4:['Última ruta','Viaja a la siguiente ruta.',{kind:'nearest_station'}],
  ch5:['Aguacero','Cambia toldos por $15 cada mejora o $60 por plaza comercial.',{kind:'repairs',perGranero:15,perHacienda:60}],
  ch6:['¡El cambio!','Regresa tres casillas por tus monedas.',{kind:'move_relative',delta:-3}],
  ch7:['¡Directo a la Cárcel!','Multa de tránsito en la avenida. Ve directo a la Cárcel sin cobrar $200.',{kind:'go_to_jail'}],
  ch9:['Papel picado','Aporta $35 para adornar la calle.',{kind:'cash',amount:-35}],
  ch10:['Antojo nocturno','Ve a Tacos El Perro Fiel. Cobra $200 si pasas por la Salida.',{kind:'move_to',tileId:16,collectStart:true}],
  ch12:['Envases retornables','Recuperas $65 de depósitos.',{kind:'cash',amount:65}],
  ch13:['Copias urgentes','Ve a Papelería Sin Cambio. Cobra $200 si pasas por la Salida.',{kind:'move_to',tileId:8,collectStart:true}],
  ch14:['El último bolillo','El barrio te premia por compartir. Cobra $90.',{kind:'cash',amount:90}],
  ch15:['Orden extra','Paga $40 en Tacos El Perro Fiel.',{kind:'cash',amount:-40}],
  ch16:['Baile del kiosco','Avanza al Kiosco.',{kind:'move_to',tileId:20,collectStart:true}],
  ch17:['Festival de la tarea','Tu receta gana $180 en Papelería Domingo Noche.',{kind:'cash',amount:180}],
  co2:['Ronda de horchata','Invita $15 a cada vecino.',{kind:'to_each_player',amount:15}],
  co4:['Cortina atorada','Paga $55 de reparación.',{kind:'cash',amount:-55}],
  co6:['Pintura nueva','Paga $20 por mejora o $65 por plaza comercial.',{kind:'repairs',perGranero:20,perHacienda:65}],
  co11:['Entrega urgente','Llegaste antes de que se enfriaran los tacos. Cobra $100.',{kind:'cash',amount:100}],
  co12:['Kermés','Cada vecino te compra $25 en boletos.',{kind:'from_each_player',amount:25}],
  co13:['Concurso de piñatas','Ganas $130 por tu estrella de siete picos.',{kind:'cash',amount:130}],
  co15:['Corte de estreno','Paga $45 por un nuevo peinado.',{kind:'cash',amount:-45}],
  co16:['Tianguis nocturno','Vendiste toda la mercancía. Cobra $95.',{kind:'cash',amount:95}],
  co18:['Receta mágica','Avanza a Farmacia El Chochito.',{kind:'move_to',tileId:29,collectStart:true}],
  ch19:['Atajo en bici','Pedaleas con viento a favor y avanzas 2 casillas.',{kind:'move_relative',delta:2}],
  ch20:['Lotería de la cuadra','¡Cantaste buenas con la chalupa! Cobra $140.',{kind:'cash',amount:140}],
  ch21:['Toldo rasgado','Paga $55 por reforzar el toldo del puesto.',{kind:'cash',amount:-55}],
  ch22:['Noche de cumbia','Avanza a Salón El Sonidero. Si pasas por la Salida, cobra $200.',{kind:'move_to',tileId:32,collectStart:true}],
  co19:['Ronda de champurrado','Cada vecino te paga $15 por su jarrito caliente.',{kind:'from_each_player',amount:15}],
  co20:['Tanda vecinal','Te tocó el turno de la tanda. Cobra $110.',{kind:'cash',amount:110}],
  co21:['Foco fundido','Paga $50 para cambiar el foco de la esquina.',{kind:'cash',amount:-50}],
  co22:['Organillero del kiosco','Tu propina alegró la tarde y los vecinos te cooperan $85.',{kind:'cash',amount:85}],
};
export function cardFor(id:string,map?:string): Card {
  const event = map === 'mexico' && barrioEvents[id];
  if(!event) return CARD_BY_ID[id];
  const [title,text,effect] = event;
  return {...CARD_BY_ID[id],title,text,effect,icon:CARD_BY_ID[id].icon || 'festival'};
}
