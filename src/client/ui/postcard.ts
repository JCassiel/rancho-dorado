import { GROUP_META } from '../../shared/board';
import type { Tile } from '../../shared/types';
import { getTileIconName, pxIcon } from './pixelArt';

// A little cut-paper shopfront. The awning always matches the deed and board.
export function postcard(tile: Tile, map: string | undefined, level: number) {
  if (!tile.group) return pxIcon(getTileIconName(tile.id,tile.type,map),52);
  const color=GROUP_META[tile.group].color;
  const town=map==='mexico';
  const wall=['#ffd289','#f8a688','#ffe7ae','#95d6c8'][tile.id%4];
  const sun=tile.id%2?46:230;
  const trim=Array.from({length:9},(_,i)=>
    `<path transform="translate(${68+i*16} 40)" fill="${i%2?'#fff9e1':color}" d="M0 0h16v12a8 8 0 0 1-16 0Z"/>`).join('');
  const blossoms=Array.from({length:level},(_,i)=>
    `<g transform="translate(${34+14*i} 99)"><path d="M0 10V0" stroke="#37683b" stroke-width="3"/><circle r="7" fill="#ffd332"/><circle r="3" fill="#79341a"/></g>`).join('');
  return `<svg class="postcard" aria-hidden="true" viewBox="0 0 280 120">
    <circle cx="${sun}" cy="26" r="20" fill="#fff2a0"/>
    <path fill="#7fb8a0" d="M0 81Q60 8 147 75Q198 14 280 69V120H0Z"/>
    <path fill="#88af50" d="M0 79Q104 55 280 85V120H0Z"/>
    <ellipse cx="140" cy="107" rx="116" ry="9" fill="#567638"/>
    <g stroke="#583527" stroke-width="3" stroke-linejoin="round">
      <path fill="${wall}" d="M74 105V38H206V105Z"/>
      <path fill="${color}" d="${town?'M68 40L80 18H200L212 40Z':'M62 41L140 5L218 41Z'}"/>
      <path fill="#744432" d="M95 105V63H127V105ZM142 65H195V94H142Z"/>
      <path fill="#a4d9db" d="M101 70H121V86H101ZM148 71H189V88H148Z"/>
      <path d="M169 71V88" stroke="#fff8da"/>
    </g>
    ${town?trim:''}
    <circle cx="140" cy="33" r="24" fill="#fff6d9" stroke="#543221" stroke-width="3"/>
    <g transform="translate(124 17)">${pxIcon(getTileIconName(tile.id,tile.type,map),32)}</g>
    <path d="M233 103V63" stroke="#823f27" stroke-width="7"/>
    <circle cx="233" cy="63" r="21" fill="#357853"/><circle cx="225" cy="56" r="15" fill="#54a466"/>
    <circle cx="219" cy="59" r="4" fill="#ff9464"/><circle cx="239" cy="64" r="4" fill="#ffcc52"/>
    ${blossoms}</svg>`;
}
