const BLOCKED_WORDS = [
  'puta',
  'puto',
  'pendejo',
  'pendeja',
  'cabron',
  'cabrón',
  'verga',
  'chinga',
  'chingar',
  'chingada',
  'mierda',
  'idiota',
  'imbecil',
  'imbécil',
  'estupido',
  'estúpido',
  'estupida',
  'estúpida',
  'zorra',
  'culero',
  'culera',
  'pinche',
  'jodete',
  'jódete',
  'maricon',
  'maricón',
  'nigger',
  'faggot',
  'bitch',
  'fuck',
  'fucking',
  'shit',
  'asshole',
  'retard',
];

const URL_REGEX = /https?:\/\/\S+|www\.\S+/gi;
const REPEAT_CHAR_REGEX = /(.)\1{5,}/g;
const BLOCKED_WORD_REGEX = new RegExp(`\\b(${BLOCKED_WORDS.join('|')})\\b`, 'gi');

export function sanitizePublicName(raw: string): string {
  return String(raw ?? '')
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 24);
}

export function filterChatText(raw: string): { text: string; flagged: boolean } {
  const normalized = String(raw ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);

  if (!normalized) return { text: '', flagged: false };

  let flagged = false;
  let cleaned = normalized;

  if (URL_REGEX.test(cleaned)) {
    cleaned = cleaned.replace(URL_REGEX, '[enlace]');
    flagged = true;
  }
  URL_REGEX.lastIndex = 0;

  if (REPEAT_CHAR_REGEX.test(cleaned)) {
    cleaned = cleaned.replace(REPEAT_CHAR_REGEX, '$1$1$1');
    flagged = true;
  }
  REPEAT_CHAR_REGEX.lastIndex = 0;

  if (BLOCKED_WORD_REGEX.test(cleaned)) {
    cleaned = cleaned.replace(BLOCKED_WORD_REGEX, '***');
    flagged = true;
  }
  BLOCKED_WORD_REGEX.lastIndex = 0;

  return { text: cleaned, flagged };
}
