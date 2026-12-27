import { GROUP_META, tilesFor } from '../../shared/board';
import type { GameState } from '../../shared/types';

// Keep buttons alive across socket updates so scrolling and keyboard focus survive.
export function mountRoute(container: HTMLElement, map: GameState['config']['map'], inspect: (id:number)=>void) {
  const tiles = tilesFor(map);
  const stops = tiles.map(tile => {
    const button = document.createElement('button');
    button.style.setProperty('--zone', tile.group ? GROUP_META[tile.group].color : '#ae7736');
    const title = document.createElement('strong');
    title.textContent = tile.id + ' · ' + tile.shortName;
    const details = document.createElement('span');
    button.appendChild(title); button.appendChild(details);
    button.tabIndex = -1;
    button.onkeydown = event => {
      const delta = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
      if (!delta) return;
      event.preventDefault();
      const next = stops[(tile.id + delta + tiles.length) % tiles.length].button;
      button.tabIndex = -1;
      next.tabIndex = 0;
      next.focus();
    };
    button.onclick = () => inspect(tile.id);
    container.appendChild(button);
    return {button, details, tile};
  });
  let last = -1;
  return (state:GameState, position:number) => {
    for (const {button, details, tile} of stops) {
      const prop = state.properties[tile.id];
      const owner = state.players.find(p=>p.id===prop?.ownerId);
      const info = owner ? '$' + tile.price + ' · ' + (prop.mortgaged ? 'Hip. ' : prop.level ? 'N'+prop.level+' ' : '') + owner.name
        : tile.price ? '$'+tile.price+' libre' : tile.zone;
      if (details.textContent !== info) {
        details.textContent = info;
        button.setAttribute('aria-label', tile.name + ', ' + info);
      }
      button.classList.toggle('is-owned', Boolean(owner));
      button.classList.toggle('is-mortgaged', Boolean(owner && prop.mortgaged));
      if (owner) button.style.setProperty('--owner', owner.color);
      else button.style.removeProperty('--owner');
    }
    if (position === last || !stops[position]) return;
    stops[last]?.button.removeAttribute('aria-current');
    const current = stops[position].button;
    for (const stop of stops) stop.button.tabIndex = stop.button === current ? 0 : -1;
    current.setAttribute('aria-current','step');
    // Order the circuit from the active pawn, wrapping past the start.
    for (let i=0;i<tiles.length;i++) container.appendChild(stops[(position+i)%tiles.length].button);
    container.scrollLeft = 0;
    last = position;
  };
}
