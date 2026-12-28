import type { GameState, MoneyEvent, MoneyEventKind } from '../../shared/types';
import { tilesFor } from '../../shared/board';

export interface Receipt {
  seq: number;
  title: string;
  concept: string;
  amount: number;
  route: string;
  balances: string;
  debit: boolean;
}

const labels: Record<MoneyEventKind,string> = {
  buy:'Compra', auction:'Subasta', rent:'Renta', card:'Carta', trade:'Trueque',
  sell:'Venta', build:'Mejora', mortgage:'Hipoteca', coop:'Fondo común',
  festival:'Bono', tax:'Pago', start:'Vuelta completa',
};

// Replay backwards from the authoritative balances. This also works for old
// local saves, and separates the purchase price from a bonus in the same turn.
export function receipts(state: GameState): Receipt[] {
  const players = new Map(state.players.map(p => [p.id,p]));
  const name = (id: string) => players.get(id)?.name ?? 'Vecino';
  const cash = new Map(state.players.map(p => [p.id,p.money]));
  let fund = state.coopFund;
  const entries = state.recentMoneyEvents.slice().reverse().map(event => {
    const balance = event.kind==='coop' ? fund : cash.get(event.playerId) ?? 0;
    if (event.kind==='coop') fund -= event.delta;
    else cash.set(event.playerId, balance-event.delta);
    return {event,balance};
  }).reverse();
  const list: Receipt[] = [];
  for (let i=0; i<entries.length; i++) {
    const {event:e,balance} = entries[i];
    const {kind,delta,playerId:id,otherPlayerId:other,reason} = e;
    const next = entries[i+1];
    const amount = Math.abs(delta);
    const debit = delta < 0;
    const title = kind==='mortgage' && debit ? 'Fin de hipoteca'
      : reason==='Liquidación' ? reason : kind==='festival' && reason.includes('Cosecha') ? 'Cosecha' : labels[kind];
    const tile = e.tileId != null ? tilesFor(state.config.map)[e.tileId] : null;
    const concept = tile && ['buy','rent','auction','build','sell','mortgage'].includes(kind) ? tile.name : reason;
    const party = other ? name(other) : kind==='card' && state.players.some(p =>
      p.id!==id && entries.some(({event}) => event.otherPlayerId===id && event.playerId===p.id &&
      event.kind==='card' && event.reason===reason)) ? 'Vecinos' : 'Banco';
    let route = debit ? name(id)+' → '+party : party+' → '+name(id);
    const balances = [name(id)+' $'+balance];
    if (other && next && next.event.playerId===other && next.event.otherPlayerId===id &&
        next.event.kind===kind && (next.event.delta===-delta || kind==='rent')) {
      balances.push(name(other)+' $'+next.balance);
      i++;
    }
    const contribution = entries[i+1];
    if (kind==='coop') {
      route = name(id)+' → Fondo común';
      balances[0]='Fondo $'+balance;
    } else if (debit && contribution?.event.kind==='coop' && contribution.event.playerId===id) {
      const share = contribution.event.delta;
      route = name(id)+' → '+(other ? name(other)+' $'+(amount-share)+' + ' : '')+'Fondo común $'+share;
      balances.push('Fondo $'+contribution.balance);
      i++;
    }
    list.push({seq:e.seq,title,concept,amount,route,balances:balances.join(' · '),debit});
  }
  return list;
}

// Keep the same live region through HUD redraws. Dice and modal navigation
// suspend the queue instead of discarding a transaction.
export class ReceiptQueue {
  private pending: Receipt[] = [];
  private active?: HTMLElement;
  private timer?: number;
  private host?: HTMLElement;

  get busy() { return this.pending.length > 0; }

  add(items: Receipt[]) {
    this.pending.push(...items);
  }

  attach(host?: HTMLElement) {
    this.host = host;
    if (!host) {
      window.clearTimeout(this.timer);
      this.timer=undefined;
      this.active?.remove();
      return;
    }
    if (!this.active && this.pending.length) {
      const item = this.pending[0];
      const panel = document.createElement('section');
      panel.className = 'receipt '+(item.debit?'debit':'credit');
      panel.role='status';
      const line = (tag:string, value:string) => {
        const el=document.createElement(tag);
        el.textContent=value;
        panel.appendChild(el);
        return el;
      };
      line('b',item.title);
      line('strong','$'+item.amount);
      line('h3',item.concept);
      line('p',item.route);
      line('small','Saldo · '+item.balances);
      const close=line('button','×');
      close.setAttribute('aria-label','Cerrar recibo');
      close.addEventListener('click', (e) => { e.stopPropagation(); this.advance(); });
      panel.addEventListener('click', this.advance);
      this.active=panel;
    }
    if (this.active) {
      host.insertBefore(this.active,host.firstChild);
      if (this.timer===undefined) this.timer=window.setTimeout(this.advance,3200);
    }
  }

  private advance = () => {
    this.active?.remove();
    this.active=undefined;
    this.pending.shift();
    window.clearTimeout(this.timer);
    this.timer=undefined;
    this.attach(this.host);
  };

  clear() {
    this.attach();
    this.active=undefined;
    this.pending=[];
  }
}

const rollTimers = new WeakMap<HTMLElement, number[]>();

function clearRollTimers(layer: HTMLElement) {
  const prev = rollTimers.get(layer);
  if (prev) prev.forEach((id) => window.clearTimeout(id));
  rollTimers.set(layer, []);
}

export function dismissRoll(layer: HTMLElement | null, delayMs = 1200) {
  if (!layer) return;
  const result = layer.querySelector('.roll-result');
  if (!result) return;
  clearRollTimers(layer);
  const fadeAt = Math.max(0, delayMs - 260);
  const t1 = window.setTimeout(() => result.classList.add('is-fading'), fadeAt);
  const t2 = window.setTimeout(() => result.remove(), delayMs);
  rollTimers.set(layer, [t1, t2]);
}

export function showRoll(
  layer: HTMLElement,
  dice: [number, number],
  opts: { playerName?: string; persist?: boolean; fast?: boolean } = {},
) {
  clearRollTimers(layer);
  layer.querySelector('.roll-result')?.remove();
  const result = document.createElement('div');
  const [a, b] = dice;
  const total = a + b;
  const isDoubles = a === b;
  const name = opts.playerName?.trim() || '';
  result.className = 'roll-result' + (isDoubles ? ' pair' : '');
  result.role = 'status';
  result.setAttribute('aria-label', `${name ? `${name} sacó ` : 'Dados: '}${a} y ${b}, total ${total}${isDoubles ? ', dobles' : ''}`);

  const diceGroup = document.createElement('span');
  diceGroup.className = 'rr-dice';
  const d1 = document.createElement('span');
  d1.className = 'die-face';
  d1.textContent = String(a);
  const plus = document.createElement('span');
  plus.className = 'rr-plus';
  plus.setAttribute('aria-hidden', 'true');
  plus.textContent = '+';
  const d2 = document.createElement('span');
  d2.className = 'die-face';
  d2.textContent = String(b);
  diceGroup.appendChild(d1);
  diceGroup.appendChild(plus);
  diceGroup.appendChild(d2);

  const label = document.createElement('span');
  label.className = 'rr-label';
  const who = document.createElement('span');
  who.className = 'rr-who';
  who.textContent = name ? `${name} sacó` : 'Total';
  const strong = document.createElement('strong');
  strong.className = 'rr-total';
  strong.textContent = String(total);
  label.appendChild(who);
  label.appendChild(strong);
  result.appendChild(diceGroup);
  result.appendChild(label);

  if (isDoubles) {
    const badge = document.createElement('b');
    badge.textContent = '¡Dobles!';
    result.appendChild(badge);
    for (let i = 0; i < 8; i++) {
      const star = document.createElement('i');
      star.setAttribute('aria-hidden', 'true');
      star.style.setProperty('--ray', i * 45 + 'deg');
      star.textContent = '✦';
      result.appendChild(star);
    }
  }
  layer.appendChild(result);
  if (!opts.persist) {
    dismissRoll(layer, opts.fast ? 980 : 1480);
  }
}
