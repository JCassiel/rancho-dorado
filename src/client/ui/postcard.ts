import { GROUP_META } from '../../shared/board';
import type { Tile } from '../../shared/types';
import { getTileIconName, pxIcon } from './pixelArt';

// Handcrafted original cut-paper SVG illustrations — unique motif per group and special tile.
// No external or copyrighted assets are used.
export function postcard(tile: Tile, map: string | undefined, level: number): string {
  const town = map === 'mexico';
  const groupColor = tile.group ? GROUP_META[tile.group].color : '#865138';
  const motif = tile.group ?? tile.type;
  const sunX = tile.id % 2 ? 44 : 236;
  const blossoms = Array.from({ length: Math.min(5, Math.max(0, level)) }, (_, i) =>
    `<g transform="translate(${24 + 13 * i} 104)"><path d="M0 9V0" stroke="#2f5e36" stroke-width="2.5"/><circle r="5.5" fill="#ffd332" stroke="#5c351b" stroke-width="1"/><circle r="2" fill="#79341a"/></g>`,
  ).join('');

  const sky = (c1: string, c2: string) =>
    `<defs><linearGradient id="pcg-${tile.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="280" height="120" fill="url(#pcg-${tile.id})"/>`;

  const wrap = (inner: string, badgeBg = '#fff6d9') => `
    <svg class="postcard" data-motif="${motif}" aria-hidden="true" viewBox="0 0 280 120" preserveAspectRatio="xMidYMid slice">
      ${inner}
      <circle cx="246" cy="24" r="18" fill="${badgeBg}" stroke="#4e2e1b" stroke-width="2.5"/>
      <g transform="translate(232 10)">${pxIcon(getTileIconName(tile.id, tile.type, map), 28)}</g>
      ${blossoms}
    </svg>`;

  if (tile.group === 'huertos') {
    // Rows of sprouting crops, adobe silo, sunlit valley hills
    return wrap(`
      ${sky('#b9e4f5', '#f7efc8')}
      <circle cx="${sunX}" cy="28" r="18" fill="#ffe680"/>
      <path fill="#84b86a" d="M0 78Q70 48 150 74Q220 46 280 72V120H0Z"/>
      <path fill="#c48a4e" d="M0 84Q120 70 280 86V120H0Z"/>
      <g stroke="#6b4423" stroke-width="2">
        <path d="M18 112Q90 92 175 110" fill="none"/><path d="M36 98Q110 82 195 96" fill="none"/>
      </g>
      <g stroke="#326b36" stroke-width="2.5" fill="#52b14f">
        <circle cx="48" cy="99" r="6"/><circle cx="78" cy="93" r="6.5"/><circle cx="110" cy="90" r="6"/>
        <circle cx="144" cy="92" r="6.5"/><circle cx="174" cy="97" r="6"/>
      </g>
      <g stroke="#4e2e1b" stroke-width="2.5" stroke-linejoin="round">
        <rect x="192" y="44" width="38" height="52" rx="4" fill="#f7e2b8"/>
        <path d="M186 46L211 26L236 46Z" fill="${groupColor}"/>
        <rect x="205" y="68" width="12" height="28" fill="#7c4727"/>
      </g>
      <g fill="#f39c38" stroke="#613314" stroke-width="1.5">
        <ellipse cx="96" cy="108" rx="9" ry="7"/><ellipse cx="122" cy="109" rx="8" ry="6"/>
      </g>`);
  }

  if (tile.group === 'ribera') {
    // Sparkling river bend, wooden dock, cattails, arched stone bridge
    return wrap(`
      ${sky('#9bdcf2', '#e4f5f0')}
      <circle cx="${sunX}" cy="26" r="17" fill="#fff0a6"/>
      <path fill="#79b984" d="M0 70Q90 42 180 68Q230 50 280 66V120H0Z"/>
      <path fill="#3da4c9" d="M0 84Q75 68 145 86Q215 102 280 82V120H0Z"/>
      <path fill="none" stroke="#c8f2ff" stroke-width="3" stroke-linecap="round" d="M22 95Q52 88 80 96M156 102Q196 96 232 103"/>
      <g stroke="#4e2e1b" stroke-width="2.5" stroke-linejoin="round">
        <path fill="#d8b98a" d="M72 86Q122 40 172 86H152Q122 60 92 86Z"/>
        <rect x="192" y="76" width="52" height="10" rx="2" fill="#b37846"/>
        <path d="M198 86V104M236 86V104" stroke="#6e4123" stroke-width="4"/>
      </g>
      <g stroke="#3d6938" stroke-width="3" stroke-linecap="round">
        <path d="M36 92V66M44 96V72M52 94V68"/>
      </g>
      <g fill="#7d4a26"><ellipse cx="36" cy="68" rx="3" ry="6"/><ellipse cx="52" cy="70" rx="3" ry="6"/></g>`);
  }

  if (tile.group === 'invernaderos') {
    // Glass greenhouse arches, blooming flower pots, warm terrace
    return wrap(`
      ${sky('#c8ecf7', '#f9efd4')}
      <circle cx="${sunX}" cy="26" r="17" fill="#ffe98f"/>
      <path fill="#84b868" d="M0 78Q110 58 280 76V120H0Z"/>
      <g stroke="#4e2e1b" stroke-width="2.5" stroke-linejoin="round">
        <path fill="rgba(220,247,255,0.9)" d="M46 98V56Q108 12 170 56V98Z"/>
        <path fill="none" stroke="${groupColor}" stroke-width="4" d="M46 58Q108 14 170 58"/>
        <path fill="none" stroke="#5b8b96" stroke-width="2" d="M78 98V40M108 98V33M138 98V40M46 72H170"/>
        <rect x="92" y="72" width="32" height="26" fill="#fff4d6"/>
      </g>
      <g stroke="#52301b" stroke-width="1.8">
        <rect x="190" y="78" width="22" height="18" rx="3" fill="#c96b42"/>
        <rect x="218" y="82" width="20" height="15" rx="3" fill="#d9804e"/>
      </g>
      <g>
        <circle cx="201" cy="70" r="8" fill="#f06292"/><circle cx="201" cy="70" r="3" fill="#ffeb3b"/>
        <circle cx="228" cy="74" r="7" fill="#ffb74d"/><circle cx="228" cy="74" r="2.5" fill="#fff3c4"/>
      </g>`);
  }

  if (tile.group === 'miel') {
    // Golden honeycomb hexagons, stacked wooden hives, wildflowers
    return wrap(`
      ${sky('#ffefc2', '#ffd185')}
      <circle cx="${sunX}" cy="28" r="19" fill="#fff39e"/>
      <path fill="#a3bc4f" d="M0 78Q95 54 185 74Q240 60 280 72V120H0Z"/>
      <g fill="#f5b42a" stroke="#784212" stroke-width="2" opacity="0.9">
        <polygon points="44,44 58,36 72,44 72,60 58,68 44,60"/>
        <polygon points="72,44 86,36 100,44 100,60 86,68 72,60"/>
        <polygon points="58,68 72,60 86,68 86,84 72,92 58,84"/>
      </g>
      <g stroke="#4e2e1b" stroke-width="2.5" stroke-linejoin="round">
        <rect x="128" y="46" width="58" height="16" rx="4" fill="#ffd973"/>
        <rect x="128" y="62" width="58" height="16" rx="4" fill="#f5bf47"/>
        <rect x="128" y="78" width="58" height="18" rx="4" fill="#e0a32e"/>
        <path d="M122 46L157 32L192 46Z" fill="${groupColor}"/>
        <rect x="148" y="87" width="18" height="6" rx="3" fill="#4e2e1b"/>
      </g>
      <g fill="#2e2017"><circle cx="110" cy="40" r="4"/><circle cx="204" cy="52" r="3.5"/></g>
      <g fill="#ffe066"><ellipse cx="114" cy="40" rx="3" ry="2"/><ellipse cx="208" cy="52" rx="2.5" ry="1.8"/></g>`);
  }

  if (tile.group === 'mercado') {
    // Festive plaza tianguis awning, hanging papel picado, produce crates, warm lantern
    const stripes = Array.from({ length: 8 }, (_, i) =>
      `<path fill="${i % 2 ? '#fff8e0' : groupColor}" d="M${42 + i * 24} 38h24v26l-12 7-12-7Z"/>`,
    ).join('');
    return wrap(`
      ${sky('#ffe5be', '#f7c594')}
      <circle cx="${sunX}" cy="24" r="16" fill="#fff3b5"/>
      <path fill="#c89f6f" d="M0 86H280V120H0Z"/>
      <g stroke="#4e2e1b" stroke-width="2.5" stroke-linejoin="round">
        <rect x="52" y="54" width="176" height="48" fill="${town ? '#fce3be' : '#f8d7a6'}"/>
        <path d="M40 38L56 22H224L240 38Z" fill="${groupColor}"/>
        ${stripes}
        <rect x="64" y="76" width="44" height="26" fill="#a86839"/>
        <rect x="122" y="76" width="44" height="26" fill="#a86839"/>
        <rect x="180" y="76" width="38" height="26" fill="#a86839"/>
      </g>
      <g>
        <circle cx="76" cy="72" r="6" fill="#e53935"/><circle cx="88" cy="72" r="6" fill="#ff9800"/><circle cx="98" cy="72" r="5" fill="#e53935"/>
        <circle cx="134" cy="72" r="6" fill="#66bb6a"/><circle cx="146" cy="72" r="6" fill="#43a047"/><circle cx="157" cy="72" r="5" fill="#ffee50"/>
        <circle cx="192" cy="72" r="6" fill="#ab47bc"/><circle cx="204" cy="72" r="6" fill="#ffb74d"/>
      </g>`);
  }

  if (tile.group === 'bosque') {
    // Layered pine sierra peaks, timber cabin, crisp misty light
    return wrap(`
      ${sky('#a8cfe0', '#dfece2')}
      <circle cx="${sunX}" cy="26" r="17" fill="#fff9d6"/>
      <path fill="#5c8a72" d="M0 80L64 26L134 78L196 34L280 82V120H0Z"/>
      <path fill="#477355" d="M0 88Q110 68 280 90V120H0Z"/>
      <g fill="#2d593e" stroke="#1e3c28" stroke-width="2" stroke-linejoin="round">
        <polygon points="34,94 52,44 70,94"/><polygon points="28,74 52,28 76,74"/>
        <polygon points="184,96 202,48 220,96"/><polygon points="178,78 202,32 226,78"/>
      </g>
      <g stroke="#4e2e1b" stroke-width="2.5" stroke-linejoin="round">
        <rect x="94" y="64" width="68" height="36" rx="2" fill="#b57644"/>
        <path d="M84 66L128 38L172 66Z" fill="${groupColor}"/>
        <rect x="118" y="76" width="18" height="24" fill="#6b3e22"/>
        <rect x="102" y="74" width="11" height="11" fill="#ffe799"/>
      </g>`);
  }

  if (tile.group === 'lago') {
    // Twilight mountain lake, glowing lanterns, wooden rowboat, stars
    return wrap(`
      ${sky('#2d4a7d', '#86a5cc')}
      <circle cx="${sunX}" cy="26" r="16" fill="#fff2bf"/>
      <circle cx="96" cy="20" r="2" fill="#fff"/><circle cx="136" cy="30" r="1.8" fill="#fff"/><circle cx="182" cy="18" r="2.2" fill="#fff"/>
      <path fill="#385475" d="M0 72L68 38L142 74L204 42L280 72V120H0Z"/>
      <path fill="#2c7fa8" d="M0 76H280V120H0Z"/>
      <path fill="none" stroke="#9be3ff" stroke-width="2.5" stroke-linecap="round" d="M24 92H88M140 100H216M64 108H124"/>
      <g stroke="#2c1a10" stroke-width="2.2" stroke-linejoin="round">
        <path fill="#c47e45" d="M98 86H172L160 98H110Z"/>
        <path d="M135 86V56" stroke="#4e2e1b" stroke-width="3"/>
        <path fill="${groupColor}" d="M135 58L164 78H135Z"/>
      </g>
      <circle cx="52" cy="70" r="5" fill="#ffd966"/><circle cx="218" cy="68" r="5" fill="#ffd966"/>`, '#e6f0ff');
  }

  if (tile.group === 'hacienda') {
    // Grand colonial hacienda arches, terracotta dome, palm silhouettes, sunset gold
    return wrap(`
      ${sky('#5e3d75', '#e8a26d')}
      <circle cx="${sunX}" cy="30" r="19" fill="#ffe694"/>
      <path fill="#5d7e4a" d="M0 90H280V120H0Z"/>
      <g stroke="#3e2012" stroke-width="2.5" stroke-linejoin="round">
        <rect x="44" y="48" width="166" height="50" fill="#fce8c5"/>
        <path d="M38 48H216L208 38H46Z" fill="${groupColor}"/>
        <path d="M104 38Q127 8 150 38Z" fill="#d97b38"/>
        <path d="M127 12V20" stroke="#ffd54f" stroke-width="3"/>
        <path fill="#6d3f26" d="M62 98V70A14 14 0 0 1 90 70V98Z"/>
        <path fill="#6d3f26" d="M113 98V66A14 14 0 0 1 141 66V98Z"/>
        <path fill="#6d3f26" d="M164 98V70A14 14 0 0 1 192 70V98Z"/>
      </g>
      <path d="M32 98V58M226 98V60" stroke="#4f2d1b" stroke-width="4"/>
      <circle cx="32" cy="56" r="12" fill="#3a6b43"/><circle cx="226" cy="58" r="12" fill="#3a6b43"/>`);
  }

  if (tile.type === 'station') {
    // Scenic railway / route station arch
    return wrap(`
      ${sky('#b4dcf0', '#f5e8c8')}
      <path fill="#8cb068" d="M0 78H280V120H0Z"/>
      <path fill="#6e5c4e" d="M0 96H280V108H0Z"/>
      <g stroke="#3e2618" stroke-width="2.5" stroke-linejoin="round">
        <rect x="52" y="54" width="118" height="44" rx="4" fill="#c95b3c"/>
        <rect x="170" y="64" width="38" height="34" rx="3" fill="#e6a947"/>
        <rect x="70" y="62" width="22" height="16" fill="#d9f4ff"/>
        <rect x="102" y="62" width="22" height="16" fill="#d9f4ff"/>
        <rect x="134" y="62" width="22" height="16" fill="#d9f4ff"/>
        <circle cx="80" cy="100" r="8" fill="#463228"/><circle cx="144" cy="100" r="8" fill="#463228"/><circle cx="188" cy="100" r="7" fill="#463228"/>
      </g>
      <circle cx="72" cy="36" r="10" fill="#eef4f7" opacity="0.9"/><circle cx="90" cy="28" r="12" fill="#eef4f7" opacity="0.85"/>`);
  }

  if (tile.type === 'utility') {
    // Water cistern / solar lantern plaza
    return wrap(`
      ${sky('#c5e9f7', '#ebf2d5')}
      <path fill="#81b36b" d="M0 80H280V120H0Z"/>
      <g stroke="#3e2618" stroke-width="2.5" stroke-linejoin="round">
        <rect x="92" y="34" width="76" height="62" rx="8" fill="#5da9cc"/>
        <path d="M84 36L130 16L176 36Z" fill="#e09a36"/>
        <path fill="none" stroke="#fff3c4" stroke-width="3" d="M108 58Q130 46 152 58"/>
      </g>
      <circle cx="62" cy="40" r="16" fill="#ffe66d"/><path d="M62 18V24M62 56V62M40 40H46M78 40H84" stroke="#f0b429" stroke-width="3" stroke-linecap="round"/>`);
  }

  // Fallback for corners/special tiles
  return wrap(`
    ${sky('#fce4b8', '#f5c784')}
    <path fill="#8cb068" d="M0 84Q140 60 280 84V120H0Z"/>
    <g transform="translate(114 26)">${pxIcon(getTileIconName(tile.id, tile.type, map), 52)}</g>`);
}
