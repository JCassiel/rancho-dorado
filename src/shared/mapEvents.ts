import type { MapId } from './types';

export interface MapSurpriseEvent {
  id: string;
  map: MapId;
  emoji: string;
  title: string;
  subtitle: string;
  accent: string;
}

export const MAP_SURPRISE_EVENTS: Record<MapId, MapSurpriseEvent> = {
  costa: {
    id: 'costa_lluvia',
    map: 'costa',
    emoji: '🌧️',
    title: 'Lluvia en Puerto Brisa',
    subtitle: 'Brisa fresca en el muelle · ¡Ronda con encanto marino!',
    accent: '#0e8aa3',
  },
  mexico: {
    id: 'mexico_feria',
    map: 'mexico',
    emoji: '🎪',
    title: 'Feria en Barrio del Comal',
    subtitle: 'Banderines y alegría en la plaza · ¡Sube el ambiente!',
    accent: '#d96b27',
  },
  valle: {
    id: 'valle_cosecha',
    map: 'valle',
    emoji: '🌾',
    title: 'Cosecha en Valle del Agave',
    subtitle: 'Campos dorados al sol · ¡Buen ánimo en el rancho!',
    accent: '#8a6b24',
  },
  sierra: {
    id: 'sierra_neblina',
    map: 'sierra',
    emoji: '🌲',
    title: 'Neblina en Sierra del Pinar',
    subtitle: 'Aire fresco de montaña · ¡Bono de Cumbre en Salida!',
    accent: '#2f6f5e',
  },
  desierto: {
    id: 'desierto_oasis',
    map: 'desierto',
    emoji: '🏜️',
    title: 'Espejismo en Dunas de Ópalo',
    subtitle: 'Brisa dorada del oasis · ¡Suerte en dobles y Oasis Libre!',
    accent: '#c87d28',
  },
};

export function getMapSurpriseEvent(map: MapId, roundNumber: number): MapSurpriseEvent | null {
  if (roundNumber < 2) return null;
  return MAP_SURPRISE_EVENTS[map] ?? MAP_SURPRISE_EVENTS.valle;
}

export function getQuickOfferPrice(tilePrice: number, mortgaged = false): number {
  const safePrice = Math.max(20, Math.round(tilePrice));
  const pct = mortgaged ? 90 : 115;
  const raw = Math.round((safePrice * pct) / 100);
  return Math.max(20, Math.round(raw / 10) * 10);
}
