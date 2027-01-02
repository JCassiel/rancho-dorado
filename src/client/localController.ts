import { decideBotAction, getBotPersonality } from '../shared/bots';
import { pickBotEmoteReaction } from '../shared/emotes';
import { dispatchAction, findPendingBotId } from '../shared/actions';
import { addBotPlayer, addOrReconnectPlayer, createInitialState, handleTurnTimeout,
  normalizeState, rematchGame, resolveAuction, startGame } from '../shared/engine';
import { getDailySeedString, hashSeed, mulberry32 } from '../shared/rng';
import type { AvatarId, BotDifficulty, ClientMessage, GameConfig, GameState } from '../shared/types';

import { MAX_PLAYERS, roster } from '../shared/board';

const SLOT = 'rancho.local.v1';
export interface LocalSave {
  state: GameState;
  rngState: number;
  shared: boolean;
  savedAt: number;
}

export function readLocalSave(): LocalSave | undefined {
  try {
    const data: LocalSave = JSON.parse(localStorage.getItem(SLOT) ?? 'null');
    if (data?.state?.players?.length && data.state.turnOrder?.length && Number.isFinite(data.rngState))
      return data;
  } catch {
    /* Storage may be unavailable in private windows. */
  }
}

export class LocalController {
  private state: GameState;
  private myPlayerId: string;
  private onState: (state: GameState) => void;
  private onError: (msg: string) => void;
  private botTimer: number | null = null;
  private botReactTimer: number | null = null;
  private lastBotReactAt = 0;
  private deadlineTimer: number | null = null;
  private rngState: number;
  private rng = () => {
    const value = mulberry32(this.rngState)();
    this.rngState = (this.rngState + 0x6d2b79f5) >>> 0;
    return value;
  };
  private pausedAt = 0;
  private fastMode = false;
  readonly shared: boolean;

  setFastMode(fast: boolean): void {
    this.fastMode = fast;
  }

  constructor(opts: {
    shared?: boolean;
    sharedPlayers?: Array<{ name: string; avatar: AvatarId }>;
    sharedBotCount?: number;
    resume?: LocalSave;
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
    const seed = isDaily ? opts.config.seed || getDailySeedString() : undefined;
    this.rngState =
      opts.resume?.rngState ?? (seed ? hashSeed(seed) : crypto.getRandomValues(new Uint32Array(1))[0]);
    this.shared = opts.resume?.shared ?? !!opts.shared;
    if (opts.resume) {
      this.state = normalizeState(structuredClone(opts.resume.state));
      this.myPlayerId = this.state.players[0].id;
      this.shiftDeadlines(Date.now() - opts.resume.savedAt);
      this.scheduleTimers();
      return;
    }

    let s = createInitialState(isDaily ? 'DIARIO' : 'LOCAL', this.rng, {
      ...opts.config,
      auctionEnabled: this.shared ? false : opts.config.auctionEnabled,
      seed,
      botDifficulty: opts.botDifficulty,
    });

    const firstShared = this.shared ? opts.sharedPlayers?.[0] : undefined;
    const hostName = (firstShared?.name || opts.name || 'Granjero').trim() || 'Granjero';
    const hostAvatar = firstShared?.avatar || opts.avatar;
    const host = addOrReconnectPlayer(s, { name: hostName, avatar: hostAvatar });
    s = host.state;
    this.myPlayerId = host.session!.playerId;

    const usedAvatars = new Set<AvatarId>([hostAvatar]);
    const choices = roster(s.config.map).filter((a) => !usedAvatars.has(a.id) && a.name !== hostName);
    if (this.shared) {
      const requestedHumans = opts.sharedPlayers?.length
        ? opts.sharedPlayers.length
        : Math.max(2, opts.botCount + 1);
      const totalHumans = Math.max(2, Math.min(MAX_PLAYERS, requestedHumans));
      for (let i = 1; i < totalHumans; i++) {
        const custom = opts.sharedPlayers?.[i];
        const fallback = choices.find((c) => !usedAvatars.has(c.id)) ?? roster(s.config.map)[i] ?? roster(s.config.map)[0];
        const chosenAvatar = custom?.avatar && !usedAvatars.has(custom.avatar) ? custom.avatar : fallback.id;
        usedAvatars.add(chosenAvatar);
        const chosenName = (custom?.name || '').trim() || `Jugador ${i + 1}`;
        const b = addOrReconnectPlayer(s, { name: chosenName, avatar: chosenAvatar });
        if (!b.error) s = b.state;
      }
      const extraBots = Math.max(0, Math.min(opts.sharedBotCount ?? 0, MAX_PLAYERS - s.players.length));
      for (let i = 0; i < extraBots; i++) {
        const b = addBotPlayer(s, this.myPlayerId, opts.botDifficulty);
        if (!b.error) s = b.state;
      }
    } else {
      const count = Math.max(opts.config.mode === 'teams' ? 3 : 1, Math.min(5, opts.botCount));
      for (let i = 0; i < count; i++) {
        const b = addBotPlayer(s, this.myPlayerId, opts.botDifficulty);
        if (!b.error) s = b.state;
      }
    }

    const started = startGame(s, this.myPlayerId, this.rng);
    this.state = started.state;
    this.save();
    this.scheduleTimers();
  }

  private shiftDeadlines(ms: number) {
    if (this.state.auction) this.state.auction.endsAt += ms;
    if (this.state.turnDeadlineAt) this.state.turnDeadlineAt += ms;
  }

  pause(paused: boolean) {
    if (paused === !!this.pausedAt) return;
    if (paused) {
      this.clearTimers();
      this.pausedAt = Date.now();
      this.save();
    } else {
      this.shiftDeadlines(Date.now() - this.pausedAt);
      this.pausedAt = 0;
      this.scheduleTimers();
    }
  }

  private save() {
    try {
      if (this.state.phase === 'finished') localStorage.removeItem(SLOT);
      else
        localStorage.setItem(
          SLOT,
          JSON.stringify({
            state: this.state,
            shared: this.shared,
            rngState: this.rngState,
            savedAt: this.pausedAt || Date.now(),
          } satisfies LocalSave),
        );
    } catch {
      this.onError('No hay espacio para guardar la partida.');
    }
  }

  getPlayerId(): string {
    if (this.shared)
      return (
        this.state.pendingTrade?.toId ??
        this.state.pendingDebt?.debtorId ??
        this.state.turnOrder[this.state.currentTurnIndex]
      );
    return this.myPlayerId;
  }

  getState(): GameState {
    return this.state;
  }

  private emit(): void {
    this.save();
    this.onState(this.state);
  }

  private clearTimers(): void {
    if (this.botTimer !== null) {
      clearTimeout(this.botTimer);
      this.botTimer = null;
    }
    if (this.botReactTimer !== null) {
      clearTimeout(this.botReactTimer);
      this.botReactTimer = null;
    }
    if (this.deadlineTimer !== null) {
      clearTimeout(this.deadlineTimer);
      this.deadlineTimer = null;
    }
  }

  private scheduleTimers(): void {
    this.clearTimers();
    if (this.pausedAt || this.state.phase === 'finished' || this.state.phase === 'lobby') return;

    const auction = this.state.auction;
    const deadline = auction?.endsAt ?? this.state.turnDeadlineAt;
    if (deadline != null) {
      this.deadlineTimer = window.setTimeout(() => {
        this.state = auction ? resolveAuction(this.state).state
          : handleTurnTimeout(this.state, Date.now(), this.rng).state;
        this.emit();
        this.scheduleTimers();
      }, Math.max(0, deadline - Date.now()));
    }

    const botId = findPendingBotId(this.state);
    if (botId) {
      const delay = this.fastMode ? (auction ? 160 : 200) : (auction ? 420 : 520);
      this.botTimer = window.setTimeout(() => {
        const action = decideBotAction(this.state, botId, this.rng);
        if (action) this.dispatch(action, botId);
      }, delay);
    }
  }

  send(msg: ClientMessage): void {
    this.dispatch(msg, this.getPlayerId());
  }

  private dispatch(msg: ClientMessage, actorId: string): void {
    const res = dispatchAction(this.state, actorId, msg, this.rng);
    if (!res) return;
    if (res.error) {
      const actor = this.state.players.find((p) => p.id === actorId);
      if (actor?.isBot) {
        const fallback: ClientMessage | null =
          this.state.phase === 'auction' ? { type: 'PASS_AUCTION' } :
          this.state.phase === 'awaiting_buy' ? { type: 'DECLINE_PROPERTY' } :
          this.state.phase === 'turn_end' ? { type: 'END_TURN' } :
          this.state.phase === 'resolving_debt' ? { type: 'DECLARE_BANKRUPTCY' } :
          null;
        if (fallback && fallback.type !== msg.type) {
          const fbRes = dispatchAction(this.state, actorId, fallback, this.rng);
          if (fbRes && !fbRes.error) {
            this.state = fbRes.state;
            this.emit();
            this.scheduleTimers();
            return;
          }
        }
      }
      if (actorId === this.getPlayerId()) this.onError(res.error);
      return;
    }
    this.state = res.state;
    this.emit();
    this.scheduleTimers();

    // v3.47.0 · Contextual bot emote reply when a human sends a quick emote/phrase (4s cooldown)
    if (!this.shared && (msg.type === 'REACTION' || msg.type === 'CHAT')) {
      const actor = this.state.players.find((p) => p.id === actorId);
      const now = Date.now();
      if (actor && !actor.isBot && now - this.lastBotReactAt >= 4000) {
        const bots = this.state.players.filter((p) => p.isBot && !p.bankrupt);
        if (bots.length) {
          const bot = bots[Math.floor(this.rng() * bots.length) % bots.length];
          const text = msg.type === 'REACTION' ? msg.emoji : msg.text;
          const reply = pickBotEmoteReaction(text, getBotPersonality(bot), this.rng);
          if (reply) {
            this.lastBotReactAt = now;
            if (this.botReactTimer !== null) clearTimeout(this.botReactTimer);
            this.botReactTimer = window.setTimeout(() => {
              this.botReactTimer = null;
              if (this.pausedAt || this.state.phase === 'finished') return;
              const usePhrase = this.rng() > 0.45;
              const r = dispatchAction(
                this.state,
                bot.id,
                usePhrase ? { type: 'CHAT', text: reply.phrase } : { type: 'REACTION', emoji: reply.emoji },
                this.rng,
              );
              if (r && !r.error) {
                this.state = r.state;
                this.emit();
              }
            }, this.fastMode ? 450 : 1050);
          }
        }
      }
    }
  }

  rematch(): void {
    const hostId = this.state.players.find((p) => p.isHost)?.id ?? this.state.players[0]?.id;
    if (!hostId) return;
    const res = rematchGame(this.state, hostId, this.rng);
    if (res.error) {
      this.onError(res.error);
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
