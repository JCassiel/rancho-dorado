import type { AvatarId, GameMode, Season, TileType, WeatherType } from '../../shared/types';

export type PixelIconName =
  | 'sunflower'
  | 'sun'
  | 'moon'
  | 'coin'
  | 'dice'
  | 'card'
  | 'mailbox'
  | 'board'
  | 'chat'
  | 'barn'
  | 'house'
  | 'wheat'
  | 'trade'
  | 'trophy'
  | 'scroll'
  | 'book'
  | 'gear'
  | 'soundOn'
  | 'soundOff'
  | 'door'
  | 'camera'
  | 'cameraOverview'
  | 'cameraTop'
  | 'crown'
  | 'bot'
  | 'copy'
  | 'share'
  | 'plus'
  | 'check'
  | 'cross'
  | 'hammer'
  | 'clock'
  | 'warning'
  | 'bed'
  | 'star'
  | 'gift'
  | 'lamp'
  | 'help'
  | 'leaf'
  | 'water'
  | 'rain'
  | 'sunset'
  | 'fog'
  | 'snow'
  | 'flower'
  | 'autumn'
  | 'flag'
  | 'lightning'
  | 'calendar'
  | 'globe'
  | 'gamepad'
  | 'seed'
  | 'silo'
  | 'gem'
  | 'fish'
  | 'anvil'
  | 'saw'
  | 'cart'
  | 'ferry'
  | 'train'
  | 'windmill'
  | 'well'
  | 'forest'
  | 'lake'
  | 'market'
  | 'tea'
  | 'users'
  | 'arrowUp'
  | 'arrowLeft'
  | 'arrowRight'
  | 'refresh'
  | 'pumpkin'
  | 'shell'
  | 'anchor'
  | 'clinic'
  | 'store'
  | 'inn'
  | 'cow'
  | 'festival'
  | 'telescope'
  | 'tower'
  | 'pickaxe'
  | 'townhall'
  | 'ribbon'
  | 'estate'
  | 'bell'
  | 'menu'
  | 'jail'
  | 'handcuffs'
  | 'key'
  | 'sparkle'
  | 'eye'
  | 'shield';

/**
 * Pixel-art 16x16 SVG icon renderer (crispEdges, zero system emojis).
 */
const ICON_SHAPES: Record<PixelIconName, string> = {
  sunflower:
    '<rect x="6" y="1" width="4" height="2" fill="#F6C851"/><rect x="6" y="11" width="4" height="2" fill="#F6C851"/>' +
    '<rect x="1" y="5" width="2" height="4" fill="#F6C851"/><rect x="13" y="5" width="2" height="4" fill="#F6C851"/>' +
    '<rect x="3" y="2" width="3" height="3" fill="#E8A328"/><rect x="10" y="2" width="3" height="3" fill="#E8A328"/>' +
    '<rect x="3" y="9" width="3" height="3" fill="#E8A328"/><rect x="10" y="9" width="3" height="3" fill="#E8A328"/>' +
    '<rect x="5" y="4" width="6" height="6" fill="#6B3E22"/><rect x="6" y="5" width="4" height="4" fill="#8C522B"/>' +
    '<rect x="6" y="5" width="1" height="1" fill="#D4954A"/><rect x="9" y="7" width="1" height="1" fill="#D4954A"/>' +
    '<rect x="7" y="12" width="2" height="4" fill="#3F8B4F"/><rect x="9" y="13" width="3" height="2" fill="#5CA96A"/>',
  sun:
    '<rect x="7" y="1" width="2" height="2" fill="#F6C851"/><rect x="7" y="13" width="2" height="2" fill="#F6C851"/>' +
    '<rect x="1" y="7" width="2" height="2" fill="#F6C851"/><rect x="13" y="7" width="2" height="2" fill="#F6C851"/>' +
    '<rect x="3" y="3" width="2" height="2" fill="#E8A328"/><rect x="11" y="3" width="2" height="2" fill="#E8A328"/>' +
    '<rect x="3" y="11" width="2" height="2" fill="#E8A328"/><rect x="11" y="11" width="2" height="2" fill="#E8A328"/>' +
    '<rect x="5" y="5" width="6" height="6" fill="#F6C851"/><rect x="6" y="6" width="4" height="4" fill="#FFF1B0"/>',
  moon:
    '<rect x="5" y="2" width="5" height="2" fill="#F6D87B"/><rect x="3" y="4" width="4" height="8" fill="#F6D87B"/>' +
    '<rect x="5" y="12" width="6" height="2" fill="#F6D87B"/><rect x="9" y="10" width="3" height="2" fill="#E5B94E"/>' +
    '<rect x="5" y="4" width="2" height="6" fill="#FFF2B8"/><rect x="11" y="3" width="2" height="2" fill="#FFF2B8"/>',
  coin:
    '<rect x="5" y="2" width="6" height="12" fill="#B57512"/><rect x="3" y="4" width="10" height="8" fill="#B57512"/>' +
    '<rect x="5" y="3" width="6" height="10" fill="#F6C851"/><rect x="4" y="4" width="8" height="8" fill="#F6C851"/>' +
    '<rect x="5" y="4" width="4" height="2" fill="#FFF3B8"/><rect x="7" y="5" width="2" height="6" fill="#C28118"/>' +
    '<rect x="6" y="6" width="4" height="1" fill="#C28118"/><rect x="6" y="9" width="4" height="1" fill="#C28118"/>',
  dice:
    '<rect x="2" y="2" width="12" height="12" fill="#4D2C16"/><rect x="3" y="3" width="10" height="10" fill="#FFF8E7"/>' +
    '<rect x="3" y="11" width="10" height="2" fill="#E2CCA0"/>' +
    '<rect x="5" y="5" width="2" height="2" fill="#4D2C16"/><rect x="9" y="5" width="2" height="2" fill="#4D2C16"/>' +
    '<rect x="7" y="7" width="2" height="2" fill="#CC593D"/>' +
    '<rect x="5" y="9" width="2" height="2" fill="#4D2C16"/><rect x="9" y="9" width="2" height="2" fill="#4D2C16"/>',
  card:
    '<rect x="3" y="1" width="10" height="14" fill="#5C351B"/><rect x="4" y="2" width="8" height="12" fill="#FAF0D7"/>' +
    '<rect x="5" y="3" width="6" height="3" fill="#E8A328"/><rect x="7" y="7" width="2" height="2" fill="#CC593D"/>' +
    '<rect x="6" y="8" width="4" height="2" fill="#CC593D"/><rect x="5" y="11" width="6" height="1" fill="#8C6239"/>',
  mailbox:
    '<rect x="7" y="9" width="2" height="6" fill="#6B3E22"/><rect x="3" y="4" width="10" height="6" fill="#3B6E8C"/>' +
    '<rect x="4" y="3" width="8" height="2" fill="#5690B2"/><rect x="4" y="5" width="3" height="4" fill="#2A4E66"/>' +
    '<rect x="11" y="3" width="2" height="4" fill="#CC593D"/><rect x="12" y="3" width="2" height="2" fill="#E06D50"/>',
  board:
    '<rect x="2" y="3" width="12" height="10" fill="#5C351B"/><rect x="3" y="4" width="10" height="8" fill="#D49A5E"/>' +
    '<rect x="4" y="5" width="4" height="4" fill="#FAF0D7"/><rect x="9" y="5" width="3" height="3" fill="#FFF3C2"/>' +
    '<rect x="5" y="4" width="1" height="1" fill="#CC593D"/><rect x="10" y="4" width="1" height="1" fill="#3F8B4F"/>' +
    '<rect x="6" y="13" width="4" height="2" fill="#5C351B"/>',
  chat:
    '<rect x="2" y="3" width="12" height="8" fill="#5C351B"/><rect x="3" y="4" width="10" height="6" fill="#FAF0D7"/>' +
    '<rect x="4" y="11" width="3" height="2" fill="#5C351B"/><rect x="5" y="10" width="2" height="2" fill="#FAF0D7"/>' +
    '<rect x="5" y="6" width="6" height="1" fill="#7A4E2D"/><rect x="5" y="8" width="4" height="1" fill="#9A6D48"/>',
  barn:
    '<rect x="6" y="2" width="4" height="2" fill="#9E3824"/><rect x="4" y="4" width="8" height="2" fill="#B8442C"/>' +
    '<rect x="2" y="6" width="12" height="2" fill="#CC593D"/><rect x="3" y="8" width="10" height="6" fill="#B8442C"/>' +
    '<rect x="6" y="9" width="4" height="5" fill="#5C351B"/><rect x="7" y="10" width="2" height="4" fill="#8C5A34"/>' +
    '<rect x="7" y="5" width="2" height="2" fill="#FAF0D7"/>',
  house:
    '<rect x="7" y="2" width="2" height="1" fill="#9E3824"/><rect x="5" y="3" width="6" height="2" fill="#CC593D"/>' +
    '<rect x="3" y="5" width="10" height="2" fill="#B8442C"/><rect x="4" y="7" width="8" height="7" fill="#F3E2BA"/>' +
    '<rect x="4" y="7" width="1" height="7" fill="#D4B483"/><rect x="11" y="7" width="1" height="7" fill="#D4B483"/>' +
    '<rect x="6" y="10" width="3" height="4" fill="#6B3E22"/><rect x="9" y="8" width="2" height="2" fill="#F6C851"/>',
  wheat:
    '<rect x="7" y="2" width="2" height="12" fill="#C98A1C"/><rect x="5" y="3" width="2" height="2" fill="#F6C851"/>' +
    '<rect x="9" y="4" width="2" height="2" fill="#F6C851"/><rect x="5" y="6" width="2" height="2" fill="#E8A328"/>' +
    '<rect x="9" y="7" width="2" height="2" fill="#E8A328"/><rect x="5" y="9" width="2" height="2" fill="#F6C851"/>' +
    '<rect x="9" y="10" width="2" height="2" fill="#F6C851"/>',
  trade:
    '<rect x="2" y="4" width="7" height="2" fill="#3F8B4F"/><rect x="7" y="2" width="2" height="2" fill="#3F8B4F"/>' +
    '<rect x="9" y="4" width="2" height="2" fill="#3F8B4F"/><rect x="7" y="6" width="2" height="2" fill="#3F8B4F"/>' +
    '<rect x="7" y="10" width="7" height="2" fill="#E8A328"/><rect x="7" y="8" width="2" height="2" fill="#E8A328"/>' +
    '<rect x="5" y="10" width="2" height="2" fill="#E8A328"/><rect x="7" y="12" width="2" height="2" fill="#E8A328"/>',
  trophy:
    '<rect x="4" y="2" width="8" height="6" fill="#E8A328"/><rect x="5" y="3" width="6" height="4" fill="#F6C851"/>' +
    '<rect x="2" y="3" width="2" height="3" fill="#C28118"/><rect x="12" y="3" width="2" height="3" fill="#C28118"/>' +
    '<rect x="6" y="8" width="4" height="2" fill="#C28118"/><rect x="7" y="10" width="2" height="2" fill="#B57512"/>' +
    '<rect x="4" y="12" width="8" height="2" fill="#5C351B"/><rect x="5" y="12" width="6" height="1" fill="#8C5A34"/>',
  scroll:
    '<rect x="3" y="2" width="10" height="3" fill="#D9B67C"/><rect x="4" y="5" width="8" height="7" fill="#FAF0D7"/>' +
    '<rect x="3" y="11" width="10" height="3" fill="#D9B67C"/><rect x="5" y="6" width="6" height="1" fill="#7A4E2D"/>' +
    '<rect x="5" y="8" width="5" height="1" fill="#7A4E2D"/><rect x="5" y="10" width="4" height="1" fill="#9A6D48"/>',
  book:
    '<rect x="2" y="3" width="12" height="11" fill="#5C351B"/><rect x="3" y="4" width="5" height="9" fill="#FAF0D7"/>' +
    '<rect x="8" y="4" width="5" height="9" fill="#F3E2BA"/><rect x="7" y="4" width="2" height="9" fill="#C9A26B"/>' +
    '<rect x="4" y="6" width="3" height="1" fill="#7A4E2D"/><rect x="9" y="6" width="3" height="1" fill="#7A4E2D"/>' +
    '<rect x="4" y="8" width="3" height="1" fill="#7A4E2D"/><rect x="9" y="8" width="3" height="1" fill="#7A4E2D"/>',
  gear:
    '<rect x="7" y="1" width="2" height="3" fill="#FAF0D7"/><rect x="7" y="12" width="2" height="3" fill="#FAF0D7"/>' +
    '<rect x="1" y="7" width="3" height="2" fill="#FAF0D7"/><rect x="12" y="7" width="3" height="2" fill="#FAF0D7"/>' +
    '<rect x="3" y="3" width="2" height="2" fill="#F6C851"/><rect x="11" y="3" width="2" height="2" fill="#F6C851"/>' +
    '<rect x="3" y="11" width="2" height="2" fill="#F6C851"/><rect x="11" y="11" width="2" height="2" fill="#F6C851"/>' +
    '<rect x="4" y="4" width="8" height="8" fill="#FAF0D7"/><rect x="6" y="6" width="4" height="4" fill="#5C351B"/>',
  soundOn:
    '<rect x="2" y="6" width="3" height="4" fill="#FAF0D7"/><rect x="5" y="4" width="2" height="8" fill="#FAF0D7"/>' +
    '<rect x="7" y="3" width="2" height="10" fill="#F6C851"/><rect x="11" y="6" width="1" height="4" fill="#FAF0D7"/>' +
    '<rect x="13" y="4" width="1" height="8" fill="#F6C851"/>',
  soundOff:
    '<rect x="2" y="6" width="3" height="4" fill="#D9B67C"/><rect x="5" y="4" width="2" height="8" fill="#D9B67C"/>' +
    '<rect x="7" y="3" width="2" height="10" fill="#B5915B"/>' +
    '<rect x="10" y="5" width="2" height="2" fill="#CC593D"/><rect x="12" y="7" width="2" height="2" fill="#CC593D"/>' +
    '<rect x="12" y="5" width="2" height="2" fill="#CC593D"/><rect x="10" y="9" width="2" height="2" fill="#CC593D"/>' +
    '<rect x="10" y="7" width="2" height="2" fill="#CC593D"/><rect x="12" y="9" width="2" height="2" fill="#CC593D"/>',
  door:
    '<rect x="3" y="2" width="10" height="13" fill="#4D2C16"/><rect x="4" y="3" width="8" height="11" fill="#8C5A34"/>' +
    '<rect x="5" y="4" width="6" height="4" fill="#6B3E22"/><rect x="10" y="8" width="2" height="2" fill="#F6C851"/>',
  camera:
    '<rect x="2" y="4" width="12" height="9" fill="#5C351B"/><rect x="3" y="5" width="10" height="7" fill="#FAF0D7"/>' +
    '<rect x="5" y="3" width="4" height="2" fill="#5C351B"/><rect x="6" y="6" width="4" height="4" fill="#4A89AA"/>' +
    '<rect x="7" y="7" width="2" height="2" fill="#B5E3F7"/>',
  cameraOverview:
    '<rect x="2" y="3" width="12" height="10" fill="#5C351B"/><rect x="3" y="4" width="10" height="8" fill="#5CA96A"/>' +
    '<rect x="4" y="5" width="8" height="6" fill="#FAF0D7"/><rect x="6" y="6" width="4" height="4" fill="#73B870"/>',
  cameraTop:
    '<rect x="3" y="3" width="10" height="10" fill="#5C351B"/><rect x="4" y="4" width="8" height="8" fill="#FAF0D7"/>' +
    '<rect x="6" y="6" width="4" height="4" fill="#E8A328"/><rect x="7" y="7" width="2" height="2" fill="#5C351B"/>',
  crown:
    '<rect x="2" y="5" width="2" height="6" fill="#E8A328"/><rect x="7" y="3" width="2" height="8" fill="#F6C851"/>' +
    '<rect x="12" y="5" width="2" height="6" fill="#E8A328"/><rect x="4" y="7" width="8" height="4" fill="#F6C851"/>' +
    '<rect x="2" y="11" width="12" height="2" fill="#B57512"/><rect x="7" y="8" width="2" height="2" fill="#CC593D"/>',
  bot:
    '<rect x="7" y="1" width="2" height="2" fill="#E8A328"/><rect x="3" y="3" width="10" height="9" fill="#5C351B"/>' +
    '<rect x="4" y="4" width="8" height="7" fill="#9BB5C7"/><rect x="5" y="6" width="2" height="2" fill="#FFF8E7"/>' +
    '<rect x="9" y="6" width="2" height="2" fill="#FFF8E7"/><rect x="6" y="9" width="4" height="1" fill="#4D2C16"/>' +
    '<rect x="5" y="12" width="6" height="2" fill="#7A5234"/>',
  copy:
    '<rect x="5" y="2" width="8" height="10" fill="#5C351B"/><rect x="6" y="3" width="6" height="8" fill="#FAF0D7"/>' +
    '<rect x="3" y="5" width="8" height="10" fill="#5C351B"/><rect x="4" y="6" width="6" height="8" fill="#FFF8E7"/>' +
    '<rect x="5" y="8" width="4" height="1" fill="#8C6239"/><rect x="5" y="10" width="4" height="1" fill="#8C6239"/>',
  share:
    '<rect x="10" y="2" width="4" height="4" fill="#3F8B4F"/><rect x="2" y="6" width="4" height="4" fill="#E8A328"/>' +
    '<rect x="10" y="10" width="4" height="4" fill="#3F8B4F"/><rect x="6" y="5" width="4" height="2" fill="#5C351B"/>' +
    '<rect x="6" y="9" width="4" height="2" fill="#5C351B"/>',
  plus:
    '<rect x="7" y="3" width="2" height="10" fill="currentColor"/><rect x="3" y="7" width="10" height="2" fill="currentColor"/>',
  check:
    '<rect x="3" y="8" width="2" height="2" fill="currentColor"/><rect x="5" y="10" width="2" height="2" fill="currentColor"/>' +
    '<rect x="7" y="8" width="2" height="2" fill="currentColor"/><rect x="9" y="6" width="2" height="2" fill="currentColor"/>' +
    '<rect x="11" y="4" width="2" height="2" fill="currentColor"/>',
  cross:
    '<rect x="3" y="3" width="2" height="2" fill="currentColor"/><rect x="5" y="5" width="2" height="2" fill="currentColor"/>' +
    '<rect x="7" y="7" width="2" height="2" fill="currentColor"/><rect x="9" y="9" width="2" height="2" fill="currentColor"/>' +
    '<rect x="11" y="11" width="2" height="2" fill="currentColor"/><rect x="11" y="3" width="2" height="2" fill="currentColor"/>' +
    '<rect x="9" y="5" width="2" height="2" fill="currentColor"/><rect x="5" y="9" width="2" height="2" fill="currentColor"/>' +
    '<rect x="3" y="11" width="2" height="2" fill="currentColor"/>',
  hammer:
    '<rect x="4" y="2" width="8" height="4" fill="#5C351B"/><rect x="5" y="3" width="6" height="2" fill="#E8A328"/>' +
    '<rect x="7" y="6" width="2" height="8" fill="#8C5A34"/><rect x="3" y="13" width="10" height="2" fill="#5C351B"/>',
  clock:
    '<rect x="4" y="2" width="8" height="12" fill="#5C351B"/><rect x="2" y="4" width="12" height="8" fill="#5C351B"/>' +
    '<rect x="4" y="3" width="8" height="10" fill="#FAF0D7"/><rect x="3" y="4" width="10" height="8" fill="#FAF0D7"/>' +
    '<rect x="7" y="4" width="2" height="5" fill="#CC593D"/><rect x="7" y="8" width="4" height="2" fill="#4D2C16"/>',
  warning:
    '<rect x="7" y="2" width="2" height="2" fill="#CC593D"/><rect x="5" y="4" width="6" height="3" fill="#CC593D"/>' +
    '<rect x="3" y="7" width="10" height="4" fill="#CC593D"/><rect x="2" y="11" width="12" height="3" fill="#A63A24"/>' +
    '<rect x="7" y="5" width="2" height="5" fill="#FFF8E7"/><rect x="7" y="11" width="2" height="2" fill="#FFF8E7"/>',
  bed:
    '<rect x="2" y="5" width="2" height="9" fill="#6B3E22"/><rect x="12" y="8" width="2" height="6" fill="#6B3E22"/>' +
    '<rect x="4" y="9" width="8" height="3" fill="#CC593D"/><rect x="4" y="7" width="3" height="2" fill="#FFF8E7"/>' +
    '<rect x="4" y="12" width="8" height="1" fill="#6B3E22"/>',
  star:
    '<rect x="7" y="1" width="2" height="4" fill="#F6C851"/><rect x="2" y="5" width="12" height="3" fill="#F6C851"/>' +
    '<rect x="4" y="8" width="8" height="3" fill="#E8A328"/><rect x="3" y="11" width="3" height="3" fill="#E8A328"/>' +
    '<rect x="10" y="11" width="3" height="3" fill="#E8A328"/>',
  gift:
    '<rect x="3" y="6" width="10" height="8" fill="#CC593D"/><rect x="2" y="4" width="12" height="3" fill="#E06D50"/>' +
    '<rect x="7" y="4" width="2" height="10" fill="#F6C851"/><rect x="4" y="2" width="3" height="2" fill="#F6C851"/>' +
    '<rect x="9" y="2" width="3" height="2" fill="#F6C851"/>',
  lamp:
    '<rect x="6" y="2" width="4" height="2" fill="#5C351B"/><rect x="5" y="4" width="6" height="6" fill="#F6C851"/>' +
    '<rect x="6" y="5" width="4" height="4" fill="#FFF6C4"/><rect x="5" y="10" width="6" height="2" fill="#7A5234"/>' +
    '<rect x="6" y="12" width="4" height="2" fill="#5C351B"/>',
  help:
    '<rect x="5" y="2" width="6" height="2" fill="#5C351B"/><rect x="10" y="4" width="2" height="3" fill="#5C351B"/>' +
    '<rect x="7" y="7" width="4" height="2" fill="#5C351B"/><rect x="7" y="9" width="2" height="2" fill="#5C351B"/>' +
    '<rect x="7" y="12" width="2" height="2" fill="#CC593D"/>',
  leaf:
    '<rect x="8" y="2" width="5" height="3" fill="#3F8B4F"/><rect x="5" y="4" width="7" height="5" fill="#5CA96A"/>' +
    '<rect x="4" y="8" width="5" height="3" fill="#3F8B4F"/><rect x="3" y="11" width="2" height="3" fill="#6B3E22"/>',
  water:
    '<rect x="7" y="2" width="2" height="3" fill="#4A90B8"/><rect x="5" y="5" width="6" height="4" fill="#4A90B8"/>' +
    '<rect x="4" y="9" width="8" height="4" fill="#367194"/><rect x="6" y="7" width="2" height="3" fill="#B5E3F7"/>',
  rain:
    '<rect x="4" y="3" width="8" height="4" fill="#8FA8B8"/><rect x="2" y="5" width="12" height="3" fill="#B2C7D4"/>' +
    '<rect x="4" y="10" width="2" height="3" fill="#4A90B8"/><rect x="8" y="11" width="2" height="3" fill="#4A90B8"/>' +
    '<rect x="11" y="9" width="2" height="3" fill="#4A90B8"/>',
  sunset:
    '<rect x="1" y="9" width="14" height="2" fill="#CC593D"/><rect x="1" y="11" width="14" height="3" fill="#7A4E2D"/>' +
    '<rect x="5" y="4" width="6" height="5" fill="#F6C851"/><rect x="6" y="5" width="4" height="4" fill="#FFF2B8"/>',
  fog:
    '<rect x="2" y="4" width="10" height="2" fill="#B8C8CE"/><rect x="4" y="8" width="10" height="2" fill="#9FB4BC"/>' +
    '<rect x="2" y="12" width="9" height="2" fill="#B8C8CE"/>',
  snow:
    '<rect x="7" y="2" width="2" height="12" fill="#6BAED6"/><rect x="2" y="7" width="12" height="2" fill="#6BAED6"/>' +
    '<rect x="4" y="4" width="2" height="2" fill="#B5E3F7"/><rect x="10" y="4" width="2" height="2" fill="#B5E3F7"/>' +
    '<rect x="4" y="10" width="2" height="2" fill="#B5E3F7"/><rect x="10" y="10" width="2" height="2" fill="#B5E3F7"/>',
  flower:
    '<rect x="6" y="2" width="4" height="3" fill="#E88AA4"/><rect x="6" y="9" width="4" height="3" fill="#E88AA4"/>' +
    '<rect x="2" y="5" width="4" height="4" fill="#E88AA4"/><rect x="10" y="5" width="4" height="4" fill="#E88AA4"/>' +
    '<rect x="6" y="5" width="4" height="4" fill="#F6C851"/><rect x="7" y="12" width="2" height="3" fill="#3F8B4F"/>',
  autumn:
    '<rect x="7" y="2" width="2" height="3" fill="#CC593D"/><rect x="4" y="4" width="8" height="5" fill="#D97236"/>' +
    '<rect x="5" y="9" width="6" height="2" fill="#E8A328"/><rect x="7" y="11" width="2" height="3" fill="#6B3E22"/>',
  flag:
    '<rect x="3" y="2" width="2" height="13" fill="#5C351B"/><rect x="5" y="3" width="8" height="5" fill="#CC593D"/>' +
    '<rect x="7" y="4" width="3" height="3" fill="#F6C851"/>',
  lightning:
    '<rect x="8" y="1" width="4" height="3" fill="#F6C851"/><rect x="5" y="4" width="6" height="3" fill="#F6C851"/>' +
    '<rect x="4" y="7" width="8" height="2" fill="#E8A328"/><rect x="6" y="9" width="4" height="3" fill="#E8A328"/>' +
    '<rect x="5" y="12" width="3" height="3" fill="#C28118"/>',
  calendar:
    '<rect x="2" y="3" width="12" height="11" fill="#5C351B"/><rect x="3" y="4" width="10" height="3" fill="#CC593D"/>' +
    '<rect x="3" y="7" width="10" height="6" fill="#FAF0D7"/><rect x="5" y="9" width="2" height="2" fill="#3F8B4F"/>' +
    '<rect x="9" y="9" width="2" height="2" fill="#E8A328"/>',
  globe:
    '<rect x="4" y="2" width="8" height="12" fill="#3B6E8C"/><rect x="2" y="4" width="12" height="8" fill="#4A90B8"/>' +
    '<rect x="5" y="4" width="3" height="4" fill="#5CA96A"/><rect x="9" y="7" width="3" height="4" fill="#5CA96A"/>' +
    '<rect x="7" y="2" width="2" height="12" fill="rgba(255,255,255,0.2)"/>',
  gamepad:
    '<rect x="2" y="5" width="12" height="7" fill="#5C351B"/><rect x="3" y="6" width="10" height="5" fill="#8C5A34"/>' +
    '<rect x="5" y="7" width="1" height="3" fill="#FAF0D7"/><rect x="4" y="8" width="3" height="1" fill="#FAF0D7"/>' +
    '<rect x="10" y="7" width="1" height="1" fill="#F6C851"/><rect x="11" y="9" width="1" height="1" fill="#CC593D"/>',
  seed:
    '<rect x="7" y="6" width="2" height="6" fill="#3F8B4F"/><rect x="4" y="5" width="3" height="3" fill="#5CA96A"/>' +
    '<rect x="9" y="4" width="3" height="3" fill="#5CA96A"/><rect x="3" y="12" width="10" height="2" fill="#6B3E22"/>',
  silo:
    '<rect x="5" y="2" width="6" height="3" fill="#9E3824"/><rect x="4" y="5" width="8" height="9" fill="#D9C7AE"/>' +
    '<rect x="4" y="8" width="8" height="1" fill="#9A8368"/><rect x="4" y="11" width="8" height="1" fill="#9A8368"/>',
  gem:
    '<rect x="5" y="2" width="6" height="3" fill="#7AC7E8"/><rect x="3" y="5" width="10" height="4" fill="#4A90B8"/>' +
    '<rect x="5" y="9" width="6" height="3" fill="#367194"/><rect x="7" y="12" width="2" height="2" fill="#285570"/>' +
    '<rect x="6" y="5" width="3" height="2" fill="#D6F4FF"/>',
  fish:
    '<rect x="5" y="5" width="7" height="6" fill="#4A90B8"/><rect x="3" y="6" width="2" height="4" fill="#367194"/>' +
    '<rect x="2" y="5" width="2" height="2" fill="#367194"/><rect x="2" y="9" width="2" height="2" fill="#367194"/>' +
    '<rect x="10" y="6" width="1" height="1" fill="#FFF8E7"/><rect x="7" y="7" width="2" height="2" fill="#8CC5E3"/>',
  anvil:
    '<rect x="2" y="5" width="12" height="3" fill="#5A524C"/><rect x="4" y="8" width="8" height="2" fill="#423C38"/>' +
    '<rect x="5" y="10" width="6" height="2" fill="#5A524C"/><rect x="3" y="12" width="10" height="2" fill="#3A3430"/>',
  saw:
    '<rect x="2" y="6" width="4" height="5" fill="#8C5A34"/><rect x="6" y="7" width="8" height="3" fill="#B8C4CC"/>' +
    '<rect x="7" y="10" width="1" height="1" fill="#8A98A0"/><rect x="9" y="10" width="1" height="1" fill="#8A98A0"/>' +
    '<rect x="11" y="10" width="1" height="1" fill="#8A98A0"/>',
  cart:
    '<rect x="3" y="4" width="10" height="6" fill="#D98B2B"/><rect x="4" y="5" width="8" height="3" fill="#FAF0D7"/>' +
    '<rect x="2" y="10" width="12" height="2" fill="#5C351B"/><rect x="4" y="11" width="3" height="3" fill="#3A2618"/>' +
    '<rect x="9" y="11" width="3" height="3" fill="#3A2618"/>',
  ferry:
    '<rect x="6" y="3" width="4" height="4" fill="#FAF0D7"/><rect x="7" y="4" width="2" height="2" fill="#4A90B8"/>' +
    '<rect x="3" y="7" width="10" height="4" fill="#CC593D"/><rect x="2" y="11" width="12" height="2" fill="#4A90B8"/>',
  train:
    '<rect x="4" y="3" width="8" height="8" fill="#3F8B4F"/><rect x="5" y="4" width="6" height="3" fill="#FFF3B8"/>' +
    '<rect x="3" y="11" width="10" height="2" fill="#5C351B"/><rect x="4" y="12" width="2" height="2" fill="#2A1D12"/>' +
    '<rect x="10" y="12" width="2" height="2" fill="#2A1D12"/>',
  windmill:
    '<rect x="6" y="6" width="4" height="8" fill="#D9C7AE"/><rect x="7" y="10" width="2" height="4" fill="#5C351B"/>' +
    '<rect x="2" y="2" width="4" height="2" fill="#8C5A34"/><rect x="10" y="2" width="4" height="2" fill="#8C5A34"/>' +
    '<rect x="2" y="8" width="4" height="2" fill="#8C5A34"/><rect x="10" y="8" width="4" height="2" fill="#8C5A34"/>' +
    '<rect x="6" y="4" width="4" height="4" fill="#CC593D"/>',
  well:
    '<rect x="3" y="3" width="10" height="2" fill="#CC593D"/><rect x="4" y="5" width="1" height="4" fill="#6B3E22"/>' +
    '<rect x="11" y="5" width="1" height="4" fill="#6B3E22"/><rect x="3" y="9" width="10" height="5" fill="#9A8E80"/>' +
    '<rect x="5" y="9" width="6" height="2" fill="#4A90B8"/>',
  forest:
    '<rect x="7" y="1" width="2" height="2" fill="#2D6E3D"/><rect x="5" y="3" width="6" height="3" fill="#3F8B4F"/>' +
    '<rect x="3" y="6" width="10" height="4" fill="#2D6E3D"/><rect x="6" y="10" width="4" height="4" fill="#6B3E22"/>',
  lake:
    '<rect x="2" y="4" width="5" height="4" fill="#5CA96A"/><rect x="8" y="3" width="6" height="5" fill="#3F8B4F"/>' +
    '<rect x="2" y="8" width="12" height="5" fill="#4A90B8"/><rect x="4" y="10" width="4" height="1" fill="#B5E3F7"/>',
  market:
    '<rect x="2" y="3" width="12" height="4" fill="#CC593D"/><rect x="4" y="3" width="2" height="4" fill="#FAF0D7"/>' +
    '<rect x="10" y="3" width="2" height="4" fill="#FAF0D7"/><rect x="3" y="7" width="10" height="6" fill="#8C5A34"/>' +
    '<rect x="4" y="8" width="8" height="3" fill="#F6C851"/>',
  tea:
    '<rect x="3" y="6" width="8" height="6" fill="#FAF0D7"/><rect x="4" y="7" width="6" height="2" fill="#5CA96A"/>' +
    '<rect x="11" y="7" width="2" height="4" fill="#D9B67C"/><rect x="5" y="3" width="1" height="2" fill="#B8C8CE"/>' +
    '<rect x="8" y="2" width="1" height="3" fill="#B8C8CE"/>',
  users:
    '<rect x="4" y="3" width="4" height="4" fill="#E8A328"/><rect x="2" y="8" width="8" height="5" fill="#3F8B4F"/>' +
    '<rect x="9" y="4" width="4" height="4" fill="#D97236"/><rect x="9" y="9" width="5" height="4" fill="#4A90B8"/>',
  arrowUp:
    '<rect x="7" y="2" width="2" height="11" fill="currentColor"/><rect x="5" y="4" width="2" height="2" fill="currentColor"/>' +
    '<rect x="9" y="4" width="2" height="2" fill="currentColor"/><rect x="3" y="6" width="2" height="2" fill="currentColor"/>' +
    '<rect x="11" y="6" width="2" height="2" fill="currentColor"/>',
  arrowLeft:
    '<rect x="3" y="7" width="10" height="2" fill="currentColor"/><rect x="5" y="5" width="2" height="2" fill="currentColor"/>' +
    '<rect x="5" y="9" width="2" height="2" fill="currentColor"/>',
  arrowRight:
    '<rect x="3" y="7" width="10" height="2" fill="currentColor"/><rect x="9" y="5" width="2" height="2" fill="currentColor"/>' +
    '<rect x="9" y="9" width="2" height="2" fill="currentColor"/>',
  refresh:
    '<rect x="4" y="3" width="8" height="2" fill="currentColor"/><rect x="10" y="5" width="2" height="5" fill="currentColor"/>' +
    '<rect x="4" y="11" width="8" height="2" fill="currentColor"/><rect x="4" y="6" width="2" height="5" fill="currentColor"/>' +
    '<rect x="11" y="2" width="2" height="3" fill="currentColor"/>',
  pumpkin:
    '<rect x="7" y="2" width="2" height="3" fill="#3F8B4F"/><rect x="3" y="5" width="10" height="8" fill="#D97226"/>' +
    '<rect x="5" y="4" width="6" height="10" fill="#E88B28"/><rect x="7" y="5" width="2" height="8" fill="#C45D18"/>',
  shell:
    '<rect x="5" y="4" width="6" height="8" fill="#F2D4C2"/><rect x="3" y="6" width="10" height="5" fill="#E8B8A2"/>' +
    '<rect x="7" y="5" width="2" height="6" fill="#FAF0D7"/>',
  anchor:
    '<rect x="7" y="2" width="2" height="11" fill="#4A5D6B"/><rect x="4" y="5" width="8" height="2" fill="#4A5D6B"/>' +
    '<rect x="3" y="10" width="10" height="2" fill="#4A5D6B"/><rect x="3" y="8" width="2" height="2" fill="#4A5D6B"/>' +
    '<rect x="11" y="8" width="2" height="2" fill="#4A5D6B"/>',
  clinic:
    '<rect x="3" y="4" width="10" height="10" fill="#FAF0D7"/><rect x="2" y="3" width="12" height="2" fill="#4A90B8"/>' +
    '<rect x="7" y="6" width="2" height="6" fill="#CC593D"/><rect x="5" y="8" width="6" height="2" fill="#CC593D"/>',
  store:
    '<rect x="2" y="4" width="12" height="3" fill="#3F8B4F"/><rect x="3" y="7" width="10" height="7" fill="#F3E2BA"/>' +
    '<rect x="5" y="9" width="6" height="5" fill="#6B3E22"/><rect x="6" y="10" width="4" height="2" fill="#B5E3F7"/>',
  inn:
    '<rect x="3" y="3" width="10" height="4" fill="#9E3824"/><rect x="4" y="7" width="8" height="7" fill="#D49A5E"/>' +
    '<rect x="6" y="9" width="4" height="5" fill="#5C351B"/><rect x="9" y="8" width="2" height="2" fill="#F6C851"/>',
  cow:
    '<rect x="3" y="5" width="10" height="7" fill="#FAF0D7"/><rect x="4" y="6" width="3" height="3" fill="#4D2C16"/>' +
    '<rect x="9" y="8" width="3" height="3" fill="#4D2C16"/><rect x="5" y="10" width="6" height="3" fill="#F2B8B5"/>',
  festival:
    '<rect x="7" y="2" width="2" height="2" fill="#F6C851"/><rect x="4" y="4" width="8" height="4" fill="#CC593D"/>' +
    '<rect x="6" y="4" width="4" height="4" fill="#FAF0D7"/><rect x="3" y="8" width="10" height="6" fill="#E8A328"/>' +
    '<rect x="6" y="10" width="4" height="4" fill="#5C351B"/>',
  telescope:
    '<rect x="3" y="4" width="10" height="3" fill="#5E5378"/><rect x="11" y="3" width="3" height="4" fill="#F6C851"/>' +
    '<rect x="7" y="7" width="2" height="7" fill="#6B3E22"/><rect x="4" y="12" width="2" height="2" fill="#6B3E22"/>' +
    '<rect x="10" y="12" width="2" height="2" fill="#6B3E22"/>',
  tower:
    '<rect x="6" y="2" width="4" height="3" fill="#5E5378"/><rect x="5" y="5" width="6" height="9" fill="#9A8E80"/>' +
    '<rect x="7" y="7" width="2" height="2" fill="#F6C851"/><rect x="7" y="11" width="2" height="3" fill="#5C351B"/>',
  pickaxe:
    '<rect x="3" y="3" width="10" height="3" fill="#6A7880"/><rect x="7" y="6" width="2" height="8" fill="#8C5A34"/>' +
    '<rect x="2" y="5" width="2" height="2" fill="#9EB0BA"/><rect x="12" y="5" width="2" height="2" fill="#9EB0BA"/>',
  townhall:
    '<rect x="3" y="4" width="10" height="2" fill="#6B3E22"/><rect x="5" y="2" width="6" height="2" fill="#8C5A34"/>' +
    '<rect x="4" y="6" width="8" height="7" fill="#FAF0D7"/><rect x="5" y="7" width="1" height="5" fill="#C9A26B"/>' +
    '<rect x="10" y="7" width="1" height="5" fill="#C9A26B"/><rect x="7" y="9" width="2" height="4" fill="#5C351B"/>',
  ribbon:
    '<rect x="4" y="3" width="8" height="6" fill="#E8A328"/><rect x="6" y="5" width="4" height="2" fill="#FFF3B8"/>' +
    '<rect x="5" y="9" width="2" height="5" fill="#CC593D"/><rect x="9" y="9" width="2" height="5" fill="#CC593D"/>',
  estate:
    '<rect x="3" y="5" width="10" height="9" fill="#F3E2BA"/><rect x="2" y="3" width="4" height="3" fill="#CC593D"/>' +
    '<rect x="10" y="3" width="4" height="3" fill="#CC593D"/><rect x="6" y="4" width="4" height="2" fill="#E8A328"/>' +
    '<rect x="6" y="10" width="4" height="4" fill="#6B3E22"/><rect x="4" y="7" width="2" height="2" fill="#F6C851"/>' +
    '<rect x="10" y="7" width="2" height="2" fill="#F6C851"/>',
  bell:
    '<rect x="6" y="2" width="4" height="2" fill="#E8A328"/><rect x="4" y="4" width="8" height="6" fill="#F6C851"/>' +
    '<rect x="3" y="10" width="10" height="2" fill="#C28118"/><rect x="7" y="12" width="2" height="2" fill="#5C351B"/>',
  menu:
    '<rect x="3" y="4" width="10" height="2" fill="currentColor"/><rect x="3" y="7" width="10" height="2" fill="currentColor"/>' +
    '<rect x="3" y="10" width="10" height="2" fill="currentColor"/>',
  jail:
    '<rect x="1" y="2" width="14" height="2" fill="#374151"/><rect x="1" y="12" width="14" height="2" fill="#374151"/>' +
    '<rect x="2" y="4" width="2" height="8" fill="#64748B"/><rect x="6" y="4" width="2" height="8" fill="#64748B"/>' +
    '<rect x="10" y="4" width="2" height="8" fill="#64748B"/><rect x="13" y="4" width="2" height="8" fill="#475569"/>' +
    '<rect x="1" y="7" width="14" height="2" fill="#94A3B8"/>',
  handcuffs:
    '<rect x="2" y="6" width="5" height="5" fill="#475569"/><rect x="3" y="7" width="3" height="3" fill="#CBD5E1"/>' +
    '<rect x="9" y="6" width="5" height="5" fill="#475569"/><rect x="10" y="7" width="3" height="3" fill="#CBD5E1"/>' +
    '<rect x="6" y="8" width="4" height="1" fill="#334155"/><rect x="7" y="3" width="2" height="3" fill="#E4432F"/>',
  key:
    '<rect x="2" y="5" width="5" height="5" fill="#F59E0B"/><rect x="3" y="6" width="3" height="3" fill="#FEF3C7"/>' +
    '<rect x="7" y="7" width="7" height="2" fill="#F59E0B"/><rect x="11" y="9" width="2" height="3" fill="#D97706"/>' +
    '<rect x="13" y="9" width="1" height="2" fill="#D97706"/>',
  sparkle:
    '<rect x="7" y="1" width="2" height="14" fill="#FBBF24"/><rect x="1" y="7" width="14" height="2" fill="#FBBF24"/>' +
    '<rect x="5" y="5" width="6" height="6" fill="#FEF08A"/><rect x="7" y="7" width="2" height="2" fill="#FFFFFF"/>',
  eye:
    '<rect x="2" y="7" width="12" height="3" fill="#1E293B"/><rect x="4" y="5" width="8" height="7" fill="#F8FAFC"/>' +
    '<rect x="6" y="6" width="4" height="5" fill="#0EA5E9"/><rect x="7" y="7" width="2" height="3" fill="#0F172A"/>',
  shield:
    '<rect x="3" y="2" width="10" height="8" fill="#2563EB"/><rect x="4" y="10" width="8" height="3" fill="#1D4ED8"/>' +
    '<rect x="6" y="13" width="4" height="2" fill="#1E3A8A"/><rect x="4" y="3" width="8" height="2" fill="#93C5FD"/>' +
    '<rect x="7" y="5" width="2" height="6" fill="#FDE047"/>',
};

export function pxIcon(name: PixelIconName, size = 18, extraClass = ''): string {
  const shapes = ICON_SHAPES[name] ?? ICON_SHAPES.sunflower;
  return `<svg class="px-ico ${extraClass}" width="${size}" height="${size}" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">${shapes}</svg>`;
}

/**
 * 12 handcrafted cozy 16x16 pixel-art villager portraits (zero emojis).
 */
interface PortraitPalette {
  bg: string;
  bgDark: string;
  skin: string;
  hair: string;
  hat?: string;
  hatTrim?: string;
  shirt: string;
  accent: string;
  glasses?: boolean;
  mustache?: boolean;
  beard?: boolean;
  earrings?: string;
  braids?: boolean;
  afro?: boolean;
  style: 'strawHat' | 'sunHat' | 'flowerCrown' | 'beret' | 'forgeCap' | 'bandana' | 'bucketHat' | 'bakerHat' | 'wizardHat' | 'kerchief' | 'minerHat' | 'leafBonnet' | 'chileHat' | 'cloudHat';
}

const PORTRAITS: Record<AvatarId, PortraitPalette> = {
  valeria: {bg:'#DCE2FF',bgDark:'#8A96D6',skin:'#ECC2A0',hair:'#2A1E3F',hat:'#3F4B8C',hatTrim:'#FFD447',shirt:'#3F4B8C',accent:'#FFE082',glasses:true,earrings:'#FFD447',style:'wizardHat'},
  mateo_brasa: {bg:'#FBE0D2',bgDark:'#D99A7B',skin:'#BA7D52',hair:'#342117',hat:'#8C4023',hatTrim:'#F6C851',shirt:'#B85A34',accent:'#FBE0D2',mustache:true,style:'bandana'},
  ximena_luz: {bg:'#FADAE7',bgDark:'#D88EA9',skin:'#D99C72',hair:'#26181A',hat:'#B83B6D',hatTrim:'#FFD166',shirt:'#B83B6D',accent:'#FFF0C2',braids:true,earrings:'#FFD166',style:'flowerCrown'},
  diego_rueda: {bg:'#CFEFF1',bgDark:'#74B8BD',skin:'#C4875E',hair:'#211B18',hat:'#1E6E73',hatTrim:'#FACC15',shirt:'#1E6E73',accent:'#FACC15',glasses:true,style:'forgeCap'},
  camila_son: {bg:'#FFF0CC',bgDark:'#E8B75D',skin:'#8C5638',hair:'#1F1412',shirt:'#C77A12',accent:'#FFF6D6',afro:true,earrings:'#FFD447',style:'bandana',hat:'#D94A32',hatTrim:'#FFD447'},
  hector_cafe: {bg:'#EADAD0',bgDark:'#B89680',skin:'#D9A27A',hair:'#432F23',hat:'#4F3222',hatTrim:'#E6C29F',shirt:'#63402A',accent:'#FFF4E6',beard:true,style:'beret'},
  luna: {bg:'#ddd6ff',bgDark:'#9899dd',skin:'#ab6841',hair:'#352646',hat:'#4546a9',hatTrim:'#ffd26b',shirt:'#4546a9',accent:'#ffcf56',style:'leafBonnet'},
  nina_nimbo: {bg:'#d9efff',bgDark:'#85b7d6',skin:'#d99565',hair:'#554a61',hat:'#effaff',hatTrim:'#9ed8ef',shirt:'#628cb8',accent:'#effaff',style:'cloudHat'},
  pico_picoso: {bg:'#ffe396',bgDark:'#e24137',skin:'#b76f43',hair:'#31231a',hat:'#e54024',hatTrim:'#299449',shirt:'#be3936',accent:'#fff3cd',style:'chileHat'},
  comisario: {bg:'#DCE8F5',bgDark:'#9AB6D6',skin:'#D9A17A',hair:'#3B2A20',hat:'#27384D',hatTrim:'#F4C430',shirt:'#3A506B',accent:'#F4C430',mustache:true,style:'strawHat'},
  catrina: {bg:'#F8DDF2',bgDark:'#D9A3CE',skin:'#F3DFC8',hair:'#2E1E2B',hat:'#6F2A62',hatTrim:'#FF8C1A',shirt:'#8E3B7B',accent:'#FFD166',earrings:'#FF8C1A',style:'flowerCrown'},
  brisa: {bg:'#a1ffff',bgDark:'#148faa',skin:'#da9565',hair:'#502719',hat:'#0aa1af',hatTrim:'#ffd552',shirt:'#078d99',accent:'#fff',style:'strawHat'},
  chile: {bg:'#ffe396',bgDark:'#e24137',skin:'#b76f43',hair:'#31231a',hat:'#e54024',hatTrim:'#299449',shirt:'#be3936',accent:'#fff',style:'strawHat'},
  mielera: {bg:'#ffeb89',bgDark:'#ec9932',skin:'#d99565',hair:'#663320',hat:'#ffd15d',hatTrim:'#512d26',shirt:'#cc7520',accent:'#fff',style:'strawHat'},
  doctor: {bg:'#79e7c4',bgDark:'#37b89e',skin:'#bf8057',hair:'#392b42',hat:'#00867e',hatTrim:'#eeff90',shirt:'#fff',accent:'#00867e',glasses:true,style:'leafBonnet'},
  pregon: {bg:'#ffe8a7',bgDark:'#ffa661',skin:'#cd875c',hair:'#372624',hat:'#ec622a',hatTrim:'#ffcb22',shirt:'#e25f34',accent:'#fff',style:'beret'},
  skater: {bg:'#cdcfff',bgDark:'#a79afa',skin:'#eca272',hair:'#282132',hat:'#5945ac',hatTrim:'#fff',shirt:'#5945ac',accent:'#ffe080',style:'bandana'},
  tendera: {bg:'#ffcbdb',bgDark:'#f7829d',skin:'#ad6646',hair:'#3b2733',hat:'#ed4679',hatTrim:'#ffe1a2',shirt:'#ce4370',accent:'#fff',style:'flowerCrown'},
  tacos: {bg:'#ffb891',bgDark:'#ed7162',skin:'#ce8555',hair:'#392419',hat:'#fff',hatTrim:'#d64c2a',shirt:'#bc3929',accent:'#fff',mustache:true,style:'bakerHat'},
  bici: {bg:'#acecff',bgDark:'#7abeec',skin:'#ab6440',hair:'#312038',hat:'#2672c6',hatTrim:'#fadc43',shirt:'#2672c6',accent:'#fff',style:'minerHat'},
  abuela: {bg:'#f4d1ff',bgDark:'#df9ae5',skin:'#da935d',hair:'#f4e8dd',hat:'#953f87',hatTrim:'#ffc193',shirt:'#834185',accent:'#ffb050',glasses:true,style:'kerchief'},
  musico: {bg:'#ffe5a3',bgDark:'#f7ab50',skin:'#ad623a',hair:'#302035',hat:'#4b2c26',hatTrim:'#ffc531',shirt:'#ae6712',accent:'#fff',style:'strawHat'},
  fox: {
    bg: '#FDE4C8',
    bgDark: '#E8B88A',
    skin: '#F3C59B',
    hair: '#6B3E22',
    hat: '#E8B44A',
    hatTrim: '#CC593D',
    shirt: '#4A7394',
    accent: '#CC593D',
    style: 'strawHat',
  },
  cow: {
    bg: '#D9EDF2',
    bgDark: '#9EC2CC',
    skin: '#F0BC96',
    hair: '#4A2B18',
    hat: '#D9A760',
    hatTrim: '#4F6D7A',
    shirt: '#4F6D7A',
    accent: '#FAF0D7',
    style: 'sunHat',
  },
  chick: {
    bg: '#FFF2C2',
    bgDark: '#E6C25A',
    skin: '#F5CBA4',
    hair: '#9C5C24',
    hat: '#F6C851',
    hatTrim: '#5CA96A',
    shirt: '#D69E0E',
    accent: '#FFF8E7',
    style: 'flowerCrown',
  },
  bunny: {
    bg: '#F8DAE6',
    bgDark: '#D9A0B6',
    skin: '#F7D0B0',
    hair: '#5A3248',
    hat: '#C25B84',
    hatTrim: '#FAF0D7',
    shirt: '#8C4E68',
    accent: '#F6C851',
    style: 'beret',
  },
  pig: {
    bg: '#F5DCD4',
    bgDark: '#CE9B8D',
    skin: '#E6AE84',
    hair: '#3A2A24',
    hat: '#4D4542',
    hatTrim: '#CC593D',
    shirt: '#A84E3E',
    accent: '#7A6B64',
    style: 'forgeCap',
  },
  sheep: {
    bg: '#D8EFE7',
    bgDark: '#9AC7B8',
    skin: '#F2C49E',
    hair: '#784A28',
    hat: '#528A78',
    hatTrim: '#F6C851',
    shirt: '#528A78',
    accent: '#D9B67C',
    style: 'bandana',
  },
  frog: {
    bg: '#D5EED9',
    bgDark: '#95C79D',
    skin: '#E3B088',
    hair: '#4E3724',
    hat: '#3A8F49',
    hatTrim: '#D9B67C',
    shirt: '#2E6E3B',
    accent: '#4A90B8',
    style: 'bucketHat',
  },
  bee: {
    bg: '#FFF0C6',
    bgDark: '#E2BA64',
    skin: '#F4C6A0',
    hair: '#6E3B22',
    hat: '#FFF8E7',
    hatTrim: '#D9A760',
    shirt: '#B57D00',
    accent: '#FFF8E7',
    style: 'bakerHat',
  },
  owl: {
    bg: '#E6E1F2',
    bgDark: '#B3A7CC',
    skin: '#EBC29E',
    hair: '#D8D4DE',
    hat: '#5E5378',
    hatTrim: '#F6C851',
    shirt: '#4A4063',
    accent: '#F6C851',
    style: 'wizardHat',
  },
  cat: {
    bg: '#FBE5CF',
    bgDark: '#D9AF88',
    skin: '#F3C7A2',
    hair: '#8A4826',
    hat: '#FAF0D7',
    hatTrim: '#CC593D',
    shirt: '#C77A3C',
    accent: '#FAF0D7',
    style: 'kerchief',
  },
  dog: {
    bg: '#EEDCC9',
    bgDark: '#C4A484',
    skin: '#E2AB82',
    hair: '#4A2C1A',
    hat: '#7A5434',
    hatTrim: '#F6C851',
    shirt: '#5C3A21',
    accent: '#F6C851',
    style: 'minerHat',
  },
  duck: {
    bg: '#D4EEF7',
    bgDark: '#96C5D6',
    skin: '#F4CAA6',
    hair: '#5A3A24',
    hat: '#3F8B4F',
    hatTrim: '#F6C851',
    shirt: '#2B83A6',
    accent: '#9ED6A0',
    style: 'leafBonnet',
  },
};

function buildHatSvg(p: PortraitPalette): string {
  switch (p.style) {
    case 'chileHat':
      return `<rect x="7" y="0" width="3" height="2" fill="${p.hatTrim}"/><rect x="6" y="2" width="5" height="2" fill="${p.hat}"/><rect x="5" y="4" width="7" height="2" fill="${p.hat}"/><rect x="7" y="3" width="2" height="2" fill="${p.hatTrim}"/>`;
    case 'cloudHat':
      return `<rect x="5" y="2" width="6" height="2" fill="${p.hat}"/><rect x="3" y="3" width="10" height="2" fill="${p.hat}"/><rect x="4" y="4" width="8" height="1" fill="${p.hatTrim}"/>`;
    case 'strawHat':
      return `<rect x="4" y="2" width="8" height="3" fill="${p.hat}"/><rect x="2" y="4" width="12" height="2" fill="${p.hat}"/><rect x="4" y="4" width="8" height="1" fill="${p.hatTrim}"/>`;
    case 'sunHat':
      return `<rect x="4" y="2" width="8" height="2" fill="${p.hat}"/><rect x="1" y="4" width="14" height="2" fill="${p.hat}"/><rect x="5" y="3" width="6" height="1" fill="${p.hatTrim}"/>`;
    case 'flowerCrown':
      return `<rect x="4" y="3" width="8" height="2" fill="${p.hatTrim}"/><rect x="4" y="2" width="2" height="2" fill="${p.hat}"/><rect x="7" y="2" width="2" height="2" fill="${p.hat}"/><rect x="10" y="2" width="2" height="2" fill="${p.hat}"/>`;
    case 'beret':
      return `<rect x="3" y="2" width="9" height="3" fill="${p.hat}"/><rect x="11" y="3" width="2" height="2" fill="${p.hat}"/><rect x="7" y="1" width="2" height="1" fill="${p.hat}"/>`;
    case 'forgeCap':
      return `<rect x="4" y="2" width="8" height="3" fill="${p.hat}"/><rect x="3" y="4" width="10" height="1" fill="${p.hatTrim}"/>`;
    case 'bandana':
      return `<rect x="4" y="3" width="8" height="2" fill="${p.hat}"/><rect x="12" y="4" width="2" height="2" fill="${p.hat}"/><rect x="6" y="3" width="4" height="1" fill="${p.hatTrim}"/>`;
    case 'bucketHat':
      return `<rect x="4" y="2" width="8" height="2" fill="${p.hat}"/><rect x="3" y="4" width="10" height="2" fill="${p.hat}"/><rect x="4" y="4" width="8" height="1" fill="${p.hatTrim}"/>`;
    case 'bakerHat':
      return `<rect x="5" y="1" width="6" height="2" fill="${p.hat}"/><rect x="3" y="2" width="10" height="3" fill="${p.hat}"/><rect x="4" y="4" width="8" height="1" fill="${p.hatTrim}"/>`;
    case 'wizardHat':
      return `<rect x="7" y="1" width="2" height="2" fill="${p.hat}"/><rect x="5" y="2" width="6" height="2" fill="${p.hat}"/><rect x="2" y="4" width="12" height="2" fill="${p.hat}"/><rect x="6" y="4" width="4" height="1" fill="${p.hatTrim}"/>`;
    case 'kerchief':
      return `<rect x="4" y="2" width="8" height="3" fill="${p.hat}"/><rect x="7" y="2" width="2" height="2" fill="${p.hatTrim}"/>`;
    case 'minerHat':
      return `<rect x="4" y="2" width="8" height="3" fill="${p.hat}"/><rect x="3" y="4" width="10" height="1" fill="${p.hat}"/><rect x="7" y="2" width="2" height="2" fill="${p.hatTrim}"/>`;
    case 'leafBonnet':
      return `<rect x="4" y="2" width="8" height="3" fill="${p.hat}"/><rect x="3" y="4" width="2" height="3" fill="${p.hat}"/><rect x="11" y="4" width="2" height="3" fill="${p.hat}"/><rect x="7" y="2" width="2" height="2" fill="${p.hatTrim}"/>`;
  }
}

export function pxPortrait(avatarId: AvatarId, size = 40, extraClass = ''): string {
  const p = PORTRAITS[avatarId] ?? PORTRAITS.fox;
  const hat = buildHatSvg(p);
  const hairBack = p.afro
    ? `<rect x="2" y="3" width="12" height="8" fill="${p.hair}"/><rect x="3" y="2" width="10" height="2" fill="${p.hair}"/>`
    : `<rect x="4" y="5" width="8" height="6" fill="${p.hair}"/>`;
  const braidsSvg = p.braids
    ? `<rect x="3" y="9" width="2" height="4" fill="${p.hair}"/><rect x="11" y="9" width="2" height="4" fill="${p.hair}"/><rect x="3" y="12" width="2" height="1" fill="${p.hatTrim ?? '#FFD166'}"/><rect x="11" y="12" width="2" height="1" fill="${p.hatTrim ?? '#FFD166'}"/>`
    : '';
  const glassesSvg = p.glasses
    ? `<rect x="5" y="7" width="3" height="2" fill="none" stroke="#2E1A0E" stroke-width="0.7"/><rect x="8" y="7" width="3" height="2" fill="none" stroke="#2E1A0E" stroke-width="0.7"/>`
    : '';
  const mustacheSvg = p.mustache
    ? `<rect x="6" y="10" width="4" height="1" fill="${p.hair}"/>`
    : '';
  const beardSvg = p.beard
    ? `<rect x="5" y="10" width="6" height="2" fill="${p.hair}"/><rect x="6" y="12" width="4" height="1" fill="${p.hair}"/>`
    : '';
  const earringsSvg = p.earrings
    ? `<rect x="4" y="9" width="1" height="1" fill="${p.earrings}"/><rect x="11" y="9" width="1" height="1" fill="${p.earrings}"/>`
    : '';
  return `<svg class="px-portrait ${extraClass}" width="${size}" height="${size}" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">` +
    `<rect width="16" height="16" fill="${p.bg}"/>` +
    `<rect x="0" y="13" width="16" height="3" fill="${p.bgDark}"/>` +
    // Shoulders & shirt
    `<rect x="3" y="12" width="10" height="4" fill="${p.shirt}"/>` +
    `<rect x="6" y="12" width="4" height="2" fill="${p.accent}"/>` +
    // Hair
    hairBack +
    braidsSvg +
    // Face
    `<rect x="5" y="6" width="6" height="5" fill="${p.skin}"/>` +
    `<rect x="6" y="11" width="4" height="1" fill="${p.skin}"/>` +
    // Eyes & cozy blush
    `<rect x="6" y="8" width="1" height="1" fill="#2E1A0E"/>` +
    `<rect x="9" y="8" width="1" height="1" fill="#2E1A0E"/>` +
    `<rect x="5" y="9" width="1" height="1" fill="#E88A78"/>` +
    `<rect x="10" y="9" width="1" height="1" fill="#E88A78"/>` +
    `<rect x="7" y="10" width="2" height="1" fill="#B86B54"/>` +
    glassesSvg +
    mustacheSvg +
    beardSvg +
    earringsSvg +
    // Hat
    hat +
    `</svg>`;
}

export function getTileIconName(tileId: number, tileType: TileType,map?:string): PixelIconName {
  if(map==='mexico'){
    if(tileType==='station')return tileId===15||tileId===35?'train':'cart';
    if(tileType==='utility')return tileId===12?'coin':'lightning';
    if(tileType==='property') {
      const storefronts:Record<number,PixelIconName>={
        1:'store', 3:'wheat', 6:'book', 8:'inn', 9:'inn',
        11:'clinic', 13:'hammer', 14:'market', 16:'anvil',
        18:'trophy', 19:'market', 21:'gift', 23:'tea',
        24:'inn', 26:'star', 27:'house', 29:'festival',
        31:'crown', 32:'coin', 34:'clinic', 37:'estate', 39:'townhall',
      };
      return storefronts[tileId]??'store';
    }
  }
  const byId: Record<number, PixelIconName> = {
    0: 'sun',
    1: 'barn',
    2: 'mailbox',
    3: 'leaf',
    4: 'coin',
    5: 'cart',
    6: 'shell',
    7: 'board',
    8: 'anchor',
    9: 'fish',
    10: 'jail',
    11: 'clinic',
    12: 'windmill',
    13: 'store',
    14: 'inn',
    15: 'train',
    16: 'anvil',
    17: 'mailbox',
    18: 'cow',
    19: 'saw',
    20: 'festival',
    21: 'lamp',
    22: 'board',
    23: 'book',
    24: 'market',
    25: 'ferry',
    26: 'water',
    27: 'lake',
    28: 'well',
    29: 'pickaxe',
    30: 'handcuffs',
    31: 'tower',
    32: 'telescope',
    33: 'mailbox',
    34: 'gem',
    35: 'train',
    36: 'board',
    37: 'townhall',
    38: 'ribbon',
    39: 'estate',
  };
  if (byId[tileId]) return byId[tileId];
  switch (tileType) {
    case 'start':
      return 'sun';
    case 'chance':
      return 'board';
    case 'community':
      return 'mailbox';
    case 'tax':
      return 'coin';
    case 'station':
      return 'cart';
    case 'utility':
      return 'windmill';
    case 'jail':
      return 'jail';
    case 'go_to_jail':
      return 'handcuffs';
    case 'rest':
      return 'festival';
    default:
      return 'barn';
  }
}

export function getModeIconName(mode: GameMode): PixelIconName {
  switch (mode) {
    case 'solo_bots':
      return 'bot';
    case 'classic':
      return 'sunflower';
    case 'duel':
      return 'sparkle';
    case 'boom':
      return 'coin';
    case 'sprint':
      return 'clock';
    case 'quick':
      return 'lightning';
    case 'coop':
      return 'townhall';
    case 'teams':
      return 'flag';
    case 'fiesta':
      return 'festival';
    case 'monopoly_race':
      return 'crown';
    case 'auction_blitz':
      return 'hammer';
    case 'daily':
      return 'calendar';
    case 'online':
      return 'globe';
  }
}

export function getSeasonIconName(season: Season): PixelIconName {
  switch (season) {
    case 'primavera':
      return 'flower';
    case 'verano':
      return 'sun';
    case 'otono':
      return 'autumn';
    case 'invierno':
      return 'snow';
  }
}

export function getWeatherIconName(weather: WeatherType): PixelIconName {
  switch (weather) {
    case 'sol':
      return 'sun';
    case 'lluvia':
      return 'rain';
    case 'atardecer':
      return 'sunset';
    case 'niebla':
      return 'fog';
  }
}

export function getAchievementIconName(id: string): PixelIconName {
  const map: Record<string, PixelIconName> = {
    first_buy: 'seed',
    land_baron: 'house',
    full_group: 'star',
    first_build: 'barn',
    master_builder: 'hammer',
    finca_completa: 'crown',
    rent_collector: 'coin',
    rent_tycoon: 'gem',
    handshake: 'trade',
    first_trade: 'trade',
    auction_winner: 'hammer',
    lucky_doubles: 'dice',
    plaza_regular: 'sun',
    rich_farmer: 'coin',
    coop_hero: 'wheat',
    first_win: 'trophy',
    veteran_turn: 'clock',
    jail_bird: 'jail',
    jail_doubles: 'dice',
    jail_bail: 'coin',
    jail_card_use: 'key',
    free_parking_jackpot: 'gift',
    mortgage_pro: 'shield',
    debt_survivor: 'warning',
    win_streak_3: 'crown',
    monopoly_emperor: 'crown',
    m_buy_2: 'house',
    m_buy_4: 'crown',
    m_build_2: 'barn',
    m_rent_300: 'coin',
    m_rent_600: 'gem',
    m_turns_8: 'dice',
    m_turns_12: 'clock',
    m_trade_1: 'trade',
    w_buy_10: 'house',
    w_build_8: 'barn',
    w_rent_1800: 'gem',
    w_wins_2: 'trophy',
    w_jail_2: 'key',
  };
  return map[id] ?? 'trophy';
}
