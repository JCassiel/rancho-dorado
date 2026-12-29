import type { GameState, MoneyEvent, MoneyEventKind } from '../../shared/types';
import { tilesFor } from '../../shared/board';

export interface Receipt {
  seq: number;
  kind: MoneyEventKind;
  who: string;
  title: string;
  concept: string;
  amount: number;
  route: string;
  balances: string;
  debit: boolean;
  prevBalance?: number;
  finalBalance?: number;
}

const labels: Record<MoneyEventKind,string> = {
  buy:'Compra', auction:'Subasta', rent:'Renta', card:'Carta', trade:'Trueque',
  sell:'Venta', build:'Mejora', mortgage:'Hipoteca', coop:'Fondo común',
  festival:'Bono', tax:'Pago', start:'Vuelta completa',
};

const kindIcons: Record<MoneyEventKind, string> = {
  buy: '🏠', auction: '🔨', rent: '🔑', card: '🎴', trade: '🤝',
  sell: '💸', build: '🧱', mortgage: '🏦', coop: '🏛️',
  festival: '🎉', tax: '🧾', start: '⭐',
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
    list.push({
      seq: e.seq,
      kind,
      who: kind === 'coop' ? 'Fondo' : name(id),
      title,
      concept,
      amount,
      route,
      balances: balances.join(' · '),
      debit,
      prevBalance: balance - delta,
      finalBalance: balance,
    });
  }
  return list;
}

function isReducedMotion(): boolean {
  return (
    document.documentElement.dataset.reducedMotion === 'true' ||
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  );
}

// Keep the same live region through HUD redraws. Dice and modal navigation
// suspend the queue instead of discarding a transaction.
export class ReceiptQueue {
  private pending: Receipt[] = [];
  private active?: HTMLElement;
  private timer?: number;
  private leaveTimer?: number;
  private leaving = false;
  private host?: HTMLElement;

  get busy() { return this.pending.length > 0; }

  add(items: Receipt[]) {
    this.pending.push(...items);
  }

  attach(host?: HTMLElement) {
    this.host = host;
    if (!host) {
      window.clearTimeout(this.timer);
      window.clearTimeout(this.leaveTimer);
      this.timer = undefined;
      this.leaveTimer = undefined;
      this.leaving = false;
      this.active?.remove();
      return;
    }
    if (!this.active && this.pending.length) {
      const item = this.pending[0];
      const panel = document.createElement('section');
      panel.className = 'receipt ' + (item.debit ? 'debit' : 'credit');
      panel.role = 'status';
      panel.setAttribute('aria-live', 'polite');

      const ico = document.createElement('span');
      ico.className = 'receipt-ico';
      ico.setAttribute('aria-hidden', 'true');
      ico.textContent = kindIcons[item.kind] ?? (item.debit ? '💸' : '💰');
      panel.appendChild(ico);

      const line = (tag: string, value: string, cls = '') => {
        const el = document.createElement(tag);
        if (cls) el.className = cls;
        el.textContent = value;
        panel.appendChild(el);
        return el;
      };
      line('b', `${item.who} · ${item.title}`);
      line('strong', (item.debit ? '−$' : '+$') + item.amount, 'tabular');
      line('h3', item.concept);
      const balEl = line('small', 'Saldo · ' + item.balances, 'tabular');
      if (
        !isReducedMotion() &&
        item.prevBalance != null &&
        item.finalBalance != null &&
        item.prevBalance !== item.finalBalance
      ) {
        const from = item.prevBalance;
        const to = item.finalBalance;
        const finalStr = String(to);
        const fullPrefix = 'Saldo · ' + item.balances;
        const idx = fullPrefix.lastIndexOf('$' + finalStr);
        if (idx >= 0) {
          const head = fullPrefix.slice(0, idx + 1);
          const tail = fullPrefix.slice(idx + 1 + finalStr.length);
          const start = performance.now();
          const tick = (now: number) => {
            if (!balEl.isConnected) return;
            const t = Math.min(1, Math.max(0, (now - start) / 280));
            const eased = 1 - Math.pow(1 - t, 3);
            balEl.textContent = head + Math.round(from + (to - from) * eased) + tail;
            if (t < 1) requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        }
      }
      const close = line('button', '×');
      close.setAttribute('aria-label', 'Cerrar recibo');
      close.addEventListener('click', (e) => { e.stopPropagation(); this.advance(); });
      panel.addEventListener('click', this.advance);
      this.active = panel;
    }
    if (this.active) {
      host.insertBefore(this.active, host.firstChild);
      if (this.timer === undefined && !this.leaving) {
        const delay = this.pending.length > 1 ? 1250 : 1750;
        this.timer = window.setTimeout(this.advance, delay);
      }
    }
  }

  private advance = () => {
    if (this.leaving) return;
    window.clearTimeout(this.timer);
    this.timer = undefined;
    const finish = () => {
      this.leaving = false;
      this.leaveTimer = undefined;
      this.active?.remove();
      this.active = undefined;
      this.pending.shift();
      this.attach(this.host);
    };
    if (!this.active || isReducedMotion()) {
      finish();
      return;
    }
    this.leaving = true;
    this.active.classList.add('is-leaving');
    this.leaveTimer = window.setTimeout(finish, 160);
  };

  clear() {
    this.attach();
    this.active = undefined;
    this.pending = [];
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
  opts: {
    playerName?: string;
    persist?: boolean;
    fast?: boolean;
    luckyDie?: { face: string; label: string; badge?: string } | null;
  } = {},
) {
  clearRollTimers(layer);
  layer.querySelector('.roll-result')?.remove();
  const result = document.createElement('div');
  const [a, b] = dice;
  const total = a + b;
  const isDoubles = a === b;
  const name = opts.playerName?.trim() || '';
  result.className = 'roll-result' + (isDoubles ? ' pair' : '') + (opts.luckyDie ? ' has-lucky' : '');
  result.role = 'status';
  result.setAttribute('aria-label', `${name ? `${name} sacó ` : 'Dados: '}${a} y ${b}, total ${total}${isDoubles ? ', dobles' : ''}${opts.luckyDie ? `, dado suerte: ${opts.luckyDie.label}` : ''}`);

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

  if (opts.luckyDie) {
    const plus2 = document.createElement('span');
    plus2.className = 'rr-plus';
    plus2.setAttribute('aria-hidden', 'true');
    plus2.textContent = '·';
    const d3 = document.createElement('span');
    d3.className = 'die-face is-lucky';
    d3.title = opts.luckyDie.label;
    d3.textContent = opts.luckyDie.badge || '★';
    diceGroup.appendChild(plus2);
    diceGroup.appendChild(d3);
  }

  const label = document.createElement('span');
  label.className = 'rr-label';
  const who = document.createElement('span');
  who.className = 'rr-who';
  who.textContent = opts.luckyDie ? opts.luckyDie.label : (name ? `${name} sacó` : 'Total');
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

export function showEventCue(
  layer: HTMLElement | null,
  opts: {
    title: string;
    detail?: string;
    icon?: string;
    tone?: 'info' | 'good' | 'warn' | 'bad';
    durationMs?: number;
  },
): Promise<void> {
  if (!layer || typeof document === 'undefined') return Promise.resolve();
  const reduced = isReducedMotion();
  const duration = reduced ? Math.min(opts.durationMs ?? 700, 650) : (opts.durationMs ?? 1100);
  layer.querySelector('.event-cue-banner')?.remove();
  const banner = document.createElement('div');
  banner.className = `event-cue-banner tone-${opts.tone ?? 'info'}${reduced ? ' is-reduced' : ''}`;
  banner.role = 'alert';
  banner.setAttribute('aria-live', 'assertive');
  if (opts.icon) {
    const ico = document.createElement('span');
    ico.className = 'ecb-icon';
    ico.setAttribute('aria-hidden', 'true');
    ico.textContent = opts.icon;
    banner.appendChild(ico);
  }
  const copy = document.createElement('div');
  copy.className = 'ecb-copy';
  const title = document.createElement('strong');
  title.textContent = opts.title;
  copy.appendChild(title);
  if (opts.detail) {
    const detail = document.createElement('small');
    detail.textContent = opts.detail;
    copy.appendChild(detail);
  }
  banner.appendChild(copy);
  layer.appendChild(banner);
  return new Promise((resolve) => {
    window.setTimeout(() => {
      banner.classList.add('is-leaving');
      window.setTimeout(() => {
        banner.remove();
        resolve();
      }, reduced ? 40 : 180);
    }, duration);
  });
}
