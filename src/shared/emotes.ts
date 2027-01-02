import type { CharacterMood } from '../client/scene3d/characters';

export interface GameEmote {
  id: string;
  emoji: string;
  label: string;
  mood: Exclude<CharacterMood, 'idle' | 'walk'>;
}

export interface QuickPhrase {
  id: string;
  text: string;
  emoji: string;
  mood: Exclude<CharacterMood, 'idle' | 'walk'>;
}

export const GAME_EMOTES: readonly GameEmote[] = [
  { id: 'like', emoji: '👍', label: '¡Bien!', mood: 'wave' },
  { id: 'smile', emoji: '😄', label: 'Jaja', mood: 'celebrate' },
  { id: 'party', emoji: '🎉', label: '¡Fiesta!', mood: 'celebrate' },
  { id: 'sweat', emoji: '😅', label: '¡Uf!', mood: 'nervous' },
  { id: 'deal', emoji: '🤝', label: 'Trato', mood: 'wave' },
  { id: 'wow', emoji: '😮', label: '¡Órale!', mood: 'nervous' },
  { id: 'money', emoji: '💰', label: '¡Cobrando!', mood: 'celebrate' },
  { id: 'cry', emoji: '😭', label: '¡Ay, no!', mood: 'sad' },
  { id: 'fire', emoji: '🔥', label: '¡Fuego!', mood: 'celebrate' },
  { id: 'clover', emoji: '🍀', label: '¡Suerte!', mood: 'wave' },
  { id: 'clap', emoji: '👏', label: '¡Bravo!', mood: 'celebrate' },
  { id: 'crown', emoji: '👑', label: '¡Líder!', mood: 'celebrate' },
] as const;

export const QUICK_EMOTES: readonly string[] = GAME_EMOTES.map((e) => e.emoji);

export const QUICK_PHRASES: readonly QuickPhrase[] = [
  { id: 'good_play', text: '¡Buena jugada!', emoji: '👏', mood: 'celebrate' },
  { id: 'oh_no', text: '¡Ay, no!', emoji: '😭', mood: 'sad' },
  { id: 'pay_up', text: 'A pagar', emoji: '💰', mood: 'celebrate' },
  { id: 'luck', text: '¡Suerte!', emoji: '🍀', mood: 'wave' },
  { id: 'trade', text: 'Negociemos', emoji: '🤝', mood: 'wave' },
  { id: 'winning', text: '¡Ganando!', emoji: '👑', mood: 'celebrate' },
  { id: 'close', text: '¡Casi!', emoji: '😅', mood: 'nervous' },
  { id: 'rematch', text: '¡Revancha!', emoji: '🔥', mood: 'celebrate' },
] as const;

export interface ResolvedReaction {
  display: string;
  mood: Exclude<CharacterMood, 'idle' | 'walk'>;
  isPhrase: boolean;
}

export function resolveReaction(rawText: string): ResolvedReaction | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;
  const emote = GAME_EMOTES.find((e) => e.emoji === trimmed);
  if (emote) {
    return { display: emote.emoji, mood: emote.mood, isPhrase: false };
  }
  const lower = trimmed.toLowerCase();
  const phrase = QUICK_PHRASES.find((p) => p.text.toLowerCase() === lower);
  if (phrase) {
    return { display: `${phrase.emoji} ${phrase.text}`, mood: phrase.mood, isPhrase: true };
  }
  return null;
}

/**
 * v3.38 · Umbral de renta "cara" para los emotes automáticos de peligro.
 * Una renta es cara si es >= $150 absolutos, o >= 35% del dinero que tenía el jugador (mínimo $50).
 */
export const EXPENSIVE_RENT_ABS = 150;
export const EXPENSIVE_RENT_MONEY_RATIO = 0.35;
export const EXPENSIVE_RENT_FLOOR = 50;
export function isExpensiveRent(rent: number, money: number): boolean {
  return rent >= EXPENSIVE_RENT_ABS || rent >= Math.max(EXPENSIVE_RENT_FLOOR, Math.max(0, money) * EXPENSIVE_RENT_MONEY_RATIO);
}

/** v3.39 · Radar de peligro: casillas alcanzables con 2-12 dados antes de tirar. */
export interface RadarTile {
  tileId: number;
  danger: boolean;
  rent: number;
}
export function computeDangerRadar(
  fromPos: number,
  tileCount: number,
  getRivalRent: (tileId: number) => number,
  playerMoney: number,
): RadarTile[] {
  const out: RadarTile[] = [];
  for (let steps = 2; steps <= 12; steps++) {
    const tileId = (fromPos + steps) % tileCount;
    const rent = getRivalRent(tileId);
    out.push({ tileId, danger: rent > 0 && isExpensiveRent(rent, playerMoney), rent });
  }
  return out;
}

/** v3.47.0 · Anti-spam para emotes/chat rápido (2.5 s entre envíos) */
export const EMOTE_COOLDOWN_MS = 2500;
export function canSendEmote(lastSentAt: number, now: number, cooldownMs = EMOTE_COOLDOWN_MS): boolean {
  return now - lastSentAt >= cooldownMs;
}

export interface BotEmoteReaction {
  emoji: string;
  phrase: string;
  mood: Exclude<CharacterMood, 'idle' | 'walk'>;
}

export function pickBotEmoteReaction(
  triggerText: string,
  personality: 'ahorrador' | 'inversionista' | 'constructor' | 'negociador' = 'negociador',
  rng: () => number = Math.random,
): BotEmoteReaction | null {
  const t = triggerText.trim().toLowerCase();
  if (!t) return null;
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length) % arr.length];

  if (t.includes('🤝') || t.includes('negoci') || t.includes('trato')) {
    if (personality === 'negociador') return { emoji: '🤝', phrase: '¡Trato! Manda oferta', mood: 'wave' };
    if (personality === 'ahorrador') return { emoji: '😅', phrase: 'Solo si conviene', mood: 'nervous' };
    return pick([
      { emoji: '🤝', phrase: 'Veamos números', mood: 'wave' },
      { emoji: '💰', phrase: '¿Qué ofreces?', mood: 'wave' },
    ]);
  }
  if (t.includes('😭') || t.includes('ay, no') || t.includes('casi')) {
    return pick([
      { emoji: '😄', phrase: '¡Ánimo vecino!', mood: 'wave' },
      { emoji: '🍀', phrase: '¡Suerte la próxima!', mood: 'wave' },
    ]);
  }
  if (t.includes('💰') || t.includes('pagar') || t.includes('cobrando')) {
    if (personality === 'ahorrador') return { emoji: '😅', phrase: 'Cuidando la cartera', mood: 'nervous' };
    return pick([
      { emoji: '💰', phrase: '¡Que siga el negocio!', mood: 'celebrate' },
      { emoji: '🔥', phrase: '¡A construir se ha dicho!', mood: 'celebrate' },
    ]);
  }
  if (t.includes('🔥') || t.includes('revancha') || t.includes('líder') || t.includes('ganando')) {
    return pick([
      { emoji: '🔥', phrase: '¡Esto se pone bueno!', mood: 'celebrate' },
      { emoji: '👏', phrase: '¡Buena racha!', mood: 'celebrate' },
    ]);
  }
  if (t.includes('👏') || t.includes('👍') || t.includes('😄') || t.includes('🎉') || t.includes('🍀')) {
    return pick([
      { emoji: '👍', phrase: '¡Igualmente!', mood: 'wave' },
      { emoji: '👏', phrase: '¡Buena jugada!', mood: 'celebrate' },
      { emoji: '🍀', phrase: '¡Suerte!', mood: 'wave' },
    ]);
  }
  return null;
}

