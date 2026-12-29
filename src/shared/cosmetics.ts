export interface OwnerFlagDef {
  id: string;
  name: string;
  accent: string;
  secondary: string;
  pattern: 'solid' | 'stripe' | 'talavera' | 'papel' | 'agave' | 'stars' | 'cempasuchil' | 'crown';
  shopSeeds: number;
  passTier?: number;
  howToEarn: string;
}

export interface CharacterSkinDef {
  id: string;
  name: string;
  accent: string;
  badge: string;
  shopSeeds: number;
  passTier?: number;
  howToEarn: string;
}

export interface EmoteDef {
  id: string;
  emoji: string;
  label: string;
  shopSeeds: number;
  passTier?: number;
  howToEarn: string;
}

export interface SeasonPassTier {
  level: number;
  xpRequired: number;
  freeLabel: string;
  freeSeeds?: number;
  freeCosmeticId?: string;
  freeCosmeticKind?: 'flag' | 'skin' | 'emote' | 'frame';
  premiumPreview: string;
}

export interface UpcomingPackDef {
  id: string;
  title: string;
  subtitle: string;
  items: string[];
  badge: string;
  priceNote: string;
}

export const OWNER_FLAGS: OwnerFlagDef[] = [
  {
    id: 'classic',
    name: 'Clásica',
    accent: '#FFFFFF',
    secondary: '#E6D6BC',
    pattern: 'solid',
    shopSeeds: 0,
    howToEarn: 'Disponible gratis desde el inicio.',
  },
  {
    id: 'gold_pennant',
    name: 'Gallardete Dorado',
    accent: '#F6C445',
    secondary: '#9E660B',
    pattern: 'stripe',
    shopSeeds: 20,
    howToEarn: 'Compra con 20 semillas en la tienda.',
  },
  {
    id: 'talavera',
    name: 'Talavera Azul',
    accent: '#2B6CB0',
    secondary: '#EBF4FF',
    pattern: 'talavera',
    shopSeeds: 35,
    howToEarn: 'Compra con 35 semillas en la tienda.',
  },
  {
    id: 'papel_picado',
    name: 'Papel Picado',
    accent: '#E04F82',
    secondary: '#FFD166',
    pattern: 'papel',
    shopSeeds: 45,
    howToEarn: 'Compra con 45 semillas en la tienda.',
  },
  {
    id: 'agave_royal',
    name: 'Agave Real',
    accent: '#2F855A',
    secondary: '#C6F6D5',
    pattern: 'agave',
    shopSeeds: 60,
    howToEarn: 'Compra con 60 semillas en la tienda.',
  },
  {
    id: 'starlight',
    name: 'Noche Estrellada',
    accent: '#2A3966',
    secondary: '#FFE066',
    pattern: 'stars',
    shopSeeds: 75,
    howToEarn: 'Compra con 75 semillas en la tienda.',
  },
  {
    id: 'cempasuchil',
    name: 'Cempasúchil',
    accent: '#E57A1A',
    secondary: '#5B2148',
    pattern: 'cempasuchil',
    shopSeeds: 90,
    passTier: 5,
    howToEarn: 'Pase Gratis Niv. 5 o 90 semillas.',
  },
  {
    id: 'crown_valley',
    name: 'Corona del Valle',
    accent: '#7D3A8C',
    secondary: '#F8CF5C',
    pattern: 'crown',
    shopSeeds: 140,
    passTier: 10,
    howToEarn: 'Pase Gratis Niv. 10 o 140 semillas.',
  },
];

export const CHARACTER_SKINS: CharacterSkinDef[] = [
  {
    id: 'classic',
    name: 'Clásico',
    accent: '#D9BB86',
    badge: '🌾',
    shopSeeds: 0,
    howToEarn: 'Disponible gratis desde el inicio.',
  },
  {
    id: 'gala_hat',
    name: 'Sombrero de Gala',
    accent: '#E8A328',
    badge: '🤠',
    shopSeeds: 25,
    howToEarn: 'Compra con 25 semillas en la tienda.',
  },
  {
    id: 'feria_poncho',
    name: 'Poncho de Feria',
    accent: '#CC593D',
    badge: '🪅',
    shopSeeds: 40,
    howToEarn: 'Compra con 40 semillas en la tienda.',
  },
  {
    id: 'rain_coat',
    name: 'Traje de Lluvia',
    accent: '#3E738F',
    badge: '🌧️',
    shopSeeds: 55,
    howToEarn: 'Compra con 55 semillas en la tienda.',
  },
  {
    id: 'golden_suit',
    name: 'Traje Dorado',
    accent: '#D49B2A',
    badge: '✨',
    shopSeeds: 70,
    howToEarn: 'Compra con 70 semillas en la tienda.',
  },
  {
    id: 'alebrije',
    name: 'Alebrije Neón',
    accent: '#C77DFF',
    badge: '🦋',
    shopSeeds: 95,
    howToEarn: 'Compra con 95 semillas en la tienda.',
  },
  {
    id: 'marigold_fest',
    name: 'Cempasúchil Festivo',
    accent: '#FF7B00',
    badge: '🌼',
    shopSeeds: 0,
    passTier: 7,
    howToEarn: 'Desbloquea en Pase Gratis Niv. 7.',
  },
  {
    id: 'royal_rancher',
    name: 'Hacendado Real',
    accent: '#7D3A8C',
    badge: '👑',
    shopSeeds: 150,
    howToEarn: 'Compra con 150 semillas en la tienda.',
  },
];

export const EMOTES: EmoteDef[] = [
  { id: 'wave', emoji: '👋', label: '¡Hola!', shopSeeds: 0, howToEarn: 'Gratis desde el inicio.' },
  { id: 'clap', emoji: '👏', label: '¡Bien!', shopSeeds: 0, howToEarn: 'Gratis desde el inicio.' },
  { id: 'deal', emoji: '🤝', label: 'Trato', shopSeeds: 0, howToEarn: 'Gratis desde el inicio.' },
  { id: 'luck', emoji: '🍀', label: '¡Suerte!', shopSeeds: 0, howToEarn: 'Gratis desde el inicio.' },
  { id: 'gg', emoji: '🏆', label: 'GG', shopSeeds: 15, passTier: 2, howToEarn: 'Pase Niv. 2 o 15 semillas.' },
  { id: 'fiesta', emoji: '🎉', label: '¡Fiesta!', shopSeeds: 25, howToEarn: 'Compra con 25 semillas.' },
  { id: 'pinata', emoji: '🪅', label: 'Piñata', shopSeeds: 35, passTier: 3, howToEarn: 'Pase Niv. 3 o 35 semillas.' },
  { id: 'bolt', emoji: '⚡', label: 'Rayo', shopSeeds: 40, howToEarn: 'Compra con 40 semillas.' },
  { id: 'heart', emoji: '❤️', label: 'Gracias', shopSeeds: 0, passTier: 6, howToEarn: 'Desbloquea en Pase Gratis Niv. 6.' },
  { id: 'crown', emoji: '👑', label: 'Rey', shopSeeds: 50, howToEarn: 'Compra con 50 semillas.' },
];

export const SEASON_INFO = {
  id: 's1_cosecha_oro',
  title: 'Temporada 1 · Cosecha de Oro',
  subtitle: 'Sube niveles jugando partidas, misiones y eventos semanales.',
};

export const SEASON_PASS_TIERS: SeasonPassTier[] = [
  { level: 1, xpRequired: 150, freeLabel: '+20 semillas', freeSeeds: 20, premiumPreview: 'Dado Ámbar (Próx.)' },
  { level: 2, xpRequired: 350, freeLabel: 'Emote 🏆 GG (+20 sem. si ya lo tienes)', freeCosmeticId: 'emote:gg', freeCosmeticKind: 'emote', freeSeeds: 10, premiumPreview: 'Marco Espiga Fina (Próx.)' },
  { level: 3, xpRequired: 600, freeLabel: 'Emote 🪅 Piñata', freeCosmeticId: 'emote:pinata', freeCosmeticKind: 'emote', premiumPreview: 'Bandera Feria Nocturna (Próx.)' },
  { level: 4, xpRequired: 900, freeLabel: '+35 semillas', freeSeeds: 35, premiumPreview: 'Efecto Confeti Dorado (Próx.)' },
  { level: 5, xpRequired: 1250, freeLabel: 'Bandera Cempasúchil', freeCosmeticId: 'flag:cempasuchil', freeCosmeticKind: 'flag', premiumPreview: 'Skin Sombrero Charro (Próx.)' },
  { level: 6, xpRequired: 1650, freeLabel: 'Emote ❤️ Gracias + 25 sem.', freeCosmeticId: 'emote:heart', freeCosmeticKind: 'emote', freeSeeds: 25, premiumPreview: 'Dado Cristal (Próx.)' },
  { level: 7, xpRequired: 2100, freeLabel: 'Skin Cempasúchil Festivo', freeCosmeticId: 'skin:marigold_fest', freeCosmeticKind: 'skin', premiumPreview: 'Marco Luna Azul (Próx.)' },
  { level: 8, xpRequired: 2600, freeLabel: '+50 semillas', freeSeeds: 50, premiumPreview: 'Tema Atardecer Real (Próx.)' },
  { level: 9, xpRequired: 3150, freeLabel: 'Marco Sol Dorado (+40 sem.)', freeCosmeticId: 'frame:sol_dorado', freeCosmeticKind: 'frame', freeSeeds: 40, premiumPreview: 'Emote Cohete (Próx.)' },
  { level: 10, xpRequired: 3800, freeLabel: 'Bandera Corona del Valle + 80 sem.', freeCosmeticId: 'flag:crown_valley', freeCosmeticKind: 'flag', freeSeeds: 80, premiumPreview: 'Efecto Lluvia de Oro (Próx.)' },
];

export const UPCOMING_SUPPORTER_PACKS: UpcomingPackDef[] = [
  {
    id: 'pack_fundador',
    title: 'Paquete Fundador del Valle',
    subtitle: 'Apoya el desarrollo con cosméticos conmemorativos.',
    items: ['Bandera Fundador', 'Marco Bronce Cálido', 'Dado Semilla Real'],
    badge: 'Próximamente',
    priceNote: 'Sin cobro real · Solo cosmético',
  },
  {
    id: 'pack_feria_nocturna',
    title: 'Colección Feria Nocturna',
    subtitle: 'Estética festiva para tus partidas y la plaza.',
    items: ['Tema Luces de Feria', 'Efecto Fuegos Suaves', '3 emotes de fiesta'],
    badge: 'Próximamente',
    priceNote: 'Sin cobro real · Solo cosmético',
  },
  {
    id: 'pack_pase_premium',
    title: 'Pase Premium de Temporada',
    subtitle: 'Ruta cosmética paralela opcional; nunca da ventajas.',
    items: ['10 recompensas cosméticas extra', 'Mismo progreso que el pase gratis', 'Sin cajas de azar pagadas'],
    badge: 'Próximamente',
    priceNote: 'Sin cobro real · Cero pay-to-win',
  },
];

export function getSeasonLevel(seasonXp: number): {
  level: number;
  currentXp: number;
  nextXp: number;
  progressPct: number;
  maxLevel: number;
} {
  const safe = Math.max(0, Math.floor(Number(seasonXp) || 0));
  const maxLevel = SEASON_PASS_TIERS.length;
  let level = 0;
  let prevReq = 0;
  for (const tier of SEASON_PASS_TIERS) {
    if (safe >= tier.xpRequired) {
      level = tier.level;
      prevReq = tier.xpRequired;
    } else {
      const span = Math.max(1, tier.xpRequired - prevReq);
      return {
        level,
        currentXp: safe - prevReq,
        nextXp: span,
        progressPct: Math.min(100, Math.round(((safe - prevReq) / span) * 100)),
        maxLevel,
      };
    }
  }
  const last = SEASON_PASS_TIERS[maxLevel - 1]?.xpRequired ?? 3800;
  return { level: maxLevel, currentXp: last, nextXp: last, progressPct: 100, maxLevel };
}

export function isCosmeticOwned(
  cosmeticId: string,
  ownedCosmetics: string[] = [],
  basePriceSeeds = 0,
  profileSeeds = 0,
): boolean {
  if (basePriceSeeds <= 0) return true;
  if (ownedCosmetics.includes(cosmeticId)) return true;
  // Backward compatibility: free/threshold items without prefix can be checked directly
  if (!cosmeticId.includes(':') && profileSeeds >= basePriceSeeds) return true;
  return false;
}

export function getFlagDef(flagId?: string): OwnerFlagDef {
  return OWNER_FLAGS.find((f) => f.id === flagId) ?? OWNER_FLAGS[0];
}

export function getSkinDef(skinId?: string): CharacterSkinDef {
  return CHARACTER_SKINS.find((s) => s.id === skinId) ?? CHARACTER_SKINS[0];
}
