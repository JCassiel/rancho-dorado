import type { GameState, MoneyEvent } from '../../shared/types';

// A transfer has two consecutive ledger entries, one per account.
export function transactions(events: MoneyEvent[]) {
  return events.filter((e,i) => {
    const previous=events[i-1];
    return !previous || !e.otherPlayerId || e.otherPlayerId!==previous.playerId ||
      previous.otherPlayerId!==e.playerId || e.delta!==-previous.delta || e.kind!==previous.kind;
  });
}

export function receipt(state: GameState, event: MoneyEvent) {
  const name = (id?: string) => state.players.find(p => p.id === id)?.name ?? 'Banco';
  const {delta, reason, playerId, otherPlayerId, kind} = event;
  if (kind === 'coop') return 'Fondo común +$' + delta + ' · ' + reason;
  const amount = '$' + Math.abs(delta);
  if (otherPlayerId) {
    const [from,to] = delta<0 ? [playerId,otherPlayerId] : [otherPlayerId,playerId];
    const split = kind==='rent' && state.config.mode==='coop' && delta<0;
    return name(from)+' → '+name(to)+(split?' y fondo común':'')+' · '+amount+' · '+reason;
  }
  return name(playerId) + (delta<0?' −': ' +') + amount + ' · ' + reason;
}

export function showRoll(layer: HTMLElement, dice: [number,number]) {
  layer.querySelector('.roll-result')?.remove();
  layer.querySelector('.receipt')?.remove();
  const result = document.createElement('div');
  const [a,b] = dice;
  result.className = 'roll-result' + (a===b?' pair':'');
  result.role = 'status';
  result.innerHTML = `<span>${a}</span> + <span>${b}</span> <strong>= ${a+b}</strong>
    ${a===b?'<b>✦ ¡Dobles! ✦</b>':''}`;
  if(a===b) {
    for(let i=0;i<12;i++){
      const star=document.createElement('i');
      star.setAttribute('aria-hidden','true');
      star.style.setProperty('--ray',i*30+'deg');
      star.textContent='✦';
      result.appendChild(star);
    }
  }
  layer.appendChild(result);
  window.setTimeout(()=>result.remove(),2200);
}
