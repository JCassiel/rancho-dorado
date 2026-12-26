import { decideBotAction } from '../shared/bots';
import {
  addBotPlayer,
  addOrReconnectPlayer,
  buildImprovement,
  buyProperty,
  cancelTrade,
  createInitialState,
  declareBankruptcy,
  declineProperty,
  endTurn,
  handleTurnTimeout,
  mortgageProperty,
  passAuction,
  payJailFine,
  placeBid,
  proposeTrade,
  acceptTrade,
  rejectTrade,
  removeBotPlayer,
  resetToLobby,
  resolveAuction,
  resolveDebt,
  rollDice,
  sellImprovement,
  sendChat,
  startGame,
  unmortgageProperty,
  updateConfig,
  useJailCard,
} from '../shared/engine';
import { getDailySeedString, hashSeed, mulberry32 } from '../shared/rng';
import type { AvatarId, BotDifficulty, ClientMessage, GameConfig, GameState } from '../shared/types';

export class LocalController {
  private state: GameState;
  private myPlayerId: string;
  private onState: (state: GameState) => void;
  private onError: (msg: string) => void;
  private botTimer: number | null = null;
  private auctionTimer: number | null = null;
  private rng: () => number;

  constructor(opts: {
    name: string;
    avatar: AvatarId;
    config: Partial<GameConfig>;
    botCount: number;
    botDifficulty: BotDifficulty;
    onState: (state: GameState) => void;
    onError: (msg: string) => void;
  }) {
    this.onState = opts.onState;
    this.onError = opts.onError;

    const isDaily = opts.config.mode === 'daily';
    const seed = isDaily ? (opts.config.seed || getDailySeedString()) : undefined;
    this.rng = seed ? mulberry32(hashSeed(seed)) : Math.random;

    let s = createInitialState(isDaily ? 'DIARIO' : 'LOCAL', this.rng, {
      ...opts.config,
      seed,
      botDifficulty: opts.botDifficulty,
    });

    const host = addOrReconnectPlayer(s, { name: opts.name || 'Granjero', avatar: opts.avatar });
    s = host.state;
    this.myPlayerId = host.session!.playerId;

    const count = Math.max(1, Math.min(5, opts.botCount));
    for (let i = 0; i < count; i++) {
      const b = addBotPlayer(s, this.myPlayerId, opts.botDifficulty);
      if (!b.error) s = b.state;
    }

    const started = startGame(s, this.myPlayerId, this.rng);
    this.state = started.state;
    this.emit();
    this.scheduleTimers();
  }

  getPlayerId(): string {
    return this.myPlayerId;
  }

  getState(): GameState {
    return this.state;
  }

  private emit(): void {
    this.onState(this.state);
  }

  private clearTimers(): void {
    if (this.botTimer !== null) {
      clearTimeout(this.botTimer);
      this.botTimer = null;
    }
    if (this.auctionTimer !== null) {
      clearTimeout(this.auctionTimer);
      this.auctionTimer = null;
    }
  }

  private scheduleTimers(): void {
    this.clearTimers();
    if (this.state.phase === 'finished' || this.state.phase === 'lobby') return;

    if (this.state.phase === 'auction' && this.state.auction) {
      const waitMs = Math.max(500, this.state.auction.endsAt - Date.now());
      this.auctionTimer = window.setTimeout(() => {
        if (this.state.phase === 'auction') {
          this.state = resolveAuction(this.state).state;
          this.emit();
          this.scheduleTimers();
        }
      }, waitMs);

      const waitingBot = this.state.players.find(
        (p) =>
          p.isBot &&
          !p.bankrupt &&
          !this.state.auction!.passedIds.includes(p.id) &&
          this.state.auction!.highestBidderId !== p.id,
      );
      if (waitingBot) {
        this.botTimer = window.setTimeout(() => {
          const action = decideBotAction(this.state, waitingBot.id, this.rng);
          if (action) this.dispatch(action, waitingBot.id);
        }, 700);
      }
      return;
    }

    if (this.state.pendingTrade) {
      const target = this.state.players.find((p) => p.id === this.state.pendingTrade!.toId);
      if (target?.isBot) {
        this.botTimer = window.setTimeout(() => {
          const action = decideBotAction(this.state, target.id, this.rng);
          if (action) this.dispatch(action, target.id);
        }, 850);
        return;
      }
    }

    const currentId = this.state.turnOrder[this.state.currentTurnIndex];
    const current = this.state.players.find((p) => p.id === currentId);
    if (current?.isBot && !current.bankrupt) {
      this.botTimer = window.setTimeout(() => {
        const action = decideBotAction(this.state, current.id, this.rng);
        if (action) this.dispatch(action, current.id);
      }, 850);
    } else if (this.state.turnDeadlineAt && this.state.turnDeadlineAt <= Date.now()) {
      this.state = handleTurnTimeout(this.state, Date.now()).state;
      this.emit();
      this.scheduleTimers();
    }
  }

  send(msg: ClientMessage): void {
    this.dispatch(msg, this.myPlayerId);
  }

  private dispatch(msg: ClientMessage, actorId: string): void {
    let res;
    switch (msg.type) {
      case 'UPDATE_CONFIG':
        res = updateConfig(this.state, actorId, msg.config);
        break;
      case 'ADD_BOT':
        res = addBotPlayer(this.state, actorId, msg.difficulty);
        break;
      case 'REMOVE_BOT':
        res = removeBotPlayer(this.state, actorId, msg.botId);
        break;
      case 'START_GAME':
        res = startGame(this.state, actorId, this.rng);
        break;
      case 'ROLL_DICE':
        res = rollDice(this.state, actorId, this.rng);
        break;
      case 'BUY_PROPERTY':
        res = buyProperty(this.state, actorId);
        break;
      case 'DECLINE_PROPERTY':
        res = declineProperty(this.state, actorId);
        break;
      case 'PLACE_BID':
        res = placeBid(this.state, actorId, msg.amount);
        break;
      case 'PASS_AUCTION':
        res = passAuction(this.state, actorId);
        break;
      case 'BUILD':
        res = buildImprovement(this.state, actorId, msg.tileId);
        break;
      case 'SELL_IMPROVEMENT':
        res = sellImprovement(this.state, actorId, msg.tileId);
        break;
      case 'MORTGAGE':
        res = mortgageProperty(this.state, actorId, msg.tileId);
        break;
      case 'UNMORTGAGE':
        res = unmortgageProperty(this.state, actorId, msg.tileId);
        break;
      case 'PAY_JAIL_FINE':
        res = payJailFine(this.state, actorId);
        break;
      case 'USE_JAIL_CARD':
        res = useJailCard(this.state, actorId);
        break;
      case 'PROPOSE_TRADE':
        res = proposeTrade(this.state, actorId, msg.offer);
        break;
      case 'ACCEPT_TRADE':
        res = acceptTrade(this.state, actorId, msg.tradeId);
        break;
      case 'REJECT_TRADE':
        res = rejectTrade(this.state, actorId, msg.tradeId);
        break;
      case 'CANCEL_TRADE':
        res = cancelTrade(this.state, actorId, msg.tradeId);
        break;
      case 'RESOLVE_DEBT':
        res = resolveDebt(this.state, actorId);
        break;
      case 'DECLARE_BANKRUPTCY':
        res = declareBankruptcy(this.state, actorId);
        break;
      case 'END_TURN':
        res = endTurn(this.state, actorId);
        break;
      case 'CHAT':
        res = sendChat(this.state, actorId, msg.text);
        break;
      case 'RESET_LOBBY':
        res = resetToLobby(this.state, actorId);
        break;
      default:
        return;
    }

    if (res.error) {
      if (actorId === this.myPlayerId) this.onError(res.error);
      return;
    }
    this.state = res.state;
    this.emit();
    this.scheduleTimers();
  }

  dispose(): void {
    this.clearTimers();
  }
}
