export type TileType =
  | 'start'
  | 'property'
  | 'station'
  | 'utility'
  | 'tax'
  | 'chance'
  | 'community'
  | 'jail'
  | 'go_to_jail'
  | 'rest';

export type ColorGroup =
  | 'huerta'
  | 'prado'
  | 'frutal'
  | 'miel'
  | 'bosque'
  | 'hacienda';

export type AvatarId =
  | 'fox'
  | 'cow'
  | 'chick'
  | 'bunny'
  | 'pig'
  | 'sheep'
  | 'frog'
  | 'bee';

export interface AvatarDef {
  id: AvatarId;
  name: string;
  emoji: string;
  color: string;
}

export interface Tile {
  id: number;
  name: string;
  shortName: string;
  type: TileType;
  icon: string;
  group?: ColorGroup;
  price?: number;
  /** Rents: [base, 1 granero, 2 graneros, 3 graneros, 4 graneros, hacienda] */
  rents?: [number, number, number, number, number, number];
  upgradeCost?: number;
  taxAmount?: number;
  description?: string;
}

export type CardDeckType = 'chance' | 'community';

export type CardEffect =
  | { kind: 'cash'; amount: number }
  | { kind: 'move_to'; tileId: number; collectStart?: boolean }
  | { kind: 'move_relative'; delta: number }
  | { kind: 'nearest_station' }
  | { kind: 'go_to_jail' }
  | { kind: 'jail_card' }
  | { kind: 'from_each_player'; amount: number }
  | { kind: 'to_each_player'; amount: number }
  | { kind: 'repairs'; perGranero: number; perHacienda: number };

export interface Card {
  id: string;
  deck: CardDeckType;
  title: string;
  text: string;
  icon: string;
  effect: CardEffect;
}

export interface Player {
  id: string;
  sessionToken?: string;
  name: string;
  avatar: AvatarId;
  color: string;
  emoji: string;
  money: number;
  position: number;
  inJail: boolean;
  jailTurns: number;
  jailCards: number;
  doublesStreak: number;
  bankrupt: boolean;
  connected: boolean;
  isHost: boolean;
  joinedAt: number;
}

export interface PropertyState {
  ownerId: string | null;
  level: number; // 0 = base, 1-4 = graneros, 5 = hacienda
  mortgaged: boolean;
}

export interface AuctionState {
  tileId: number;
  highestBid: number;
  highestBidderId: string | null;
  passedIds: string[];
  endsAt: number;
}

export interface PendingDebt {
  debtorId: string;
  creditorId: string | null; // null = bank
  amount: number;
  reason: string;
}

export interface MoveAnimation {
  seq: number;
  playerId: string;
  from: number;
  to: number;
  path: number[];
  passedStart: boolean;
  reason: 'dice' | 'card' | 'jail';
}

export interface LastCardDrawn {
  seq: number;
  card: Card;
  playerId: string;
  playerName: string;
}

export interface LogEntry {
  id: string;
  ts: number;
  text: string;
  tone: 'info' | 'good' | 'warn' | 'bad' | 'card' | 'dice';
}

export interface ChatMessage {
  id: string;
  ts: number;
  playerId: string;
  playerName: string;
  emoji: string;
  text: string;
}

export type GamePhase =
  | 'lobby'
  | 'rolling'
  | 'awaiting_buy'
  | 'auction'
  | 'resolving_debt'
  | 'turn_end'
  | 'finished';

export interface GameState {
  roomCode: string;
  phase: GamePhase;
  players: Player[];
  turnOrder: string[];
  currentTurnIndex: number;
  properties: Record<number, PropertyState>;
  lastDice: [number, number] | null;
  rolledDoubles: boolean;
  pendingTileId: number | null;
  auction: AuctionState | null;
  pendingDebt: PendingDebt | null;
  lastMove: MoveAnimation | null;
  lastCard: LastCardDrawn | null;
  chanceDeck: string[];
  communityDeck: string[];
  log: LogEntry[];
  chat: ChatMessage[];
  winnerId: string | null;
  turnNumber: number;
  seq: number;
  updatedAt: number;
}

export type ClientMessage =
  | { type: 'JOIN'; name: string; avatar: AvatarId; playerId?: string; sessionToken?: string }
  | { type: 'RECONNECT'; playerId: string; sessionToken: string }
  | { type: 'START_GAME' }
  | { type: 'ROLL_DICE' }
  | { type: 'BUY_PROPERTY' }
  | { type: 'DECLINE_PROPERTY' }
  | { type: 'PLACE_BID'; amount: number }
  | { type: 'PASS_AUCTION' }
  | { type: 'BUILD'; tileId: number }
  | { type: 'SELL_IMPROVEMENT'; tileId: number }
  | { type: 'MORTGAGE'; tileId: number }
  | { type: 'UNMORTGAGE'; tileId: number }
  | { type: 'PAY_JAIL_FINE' }
  | { type: 'USE_JAIL_CARD' }
  | { type: 'RESOLVE_DEBT' }
  | { type: 'DECLARE_BANKRUPTCY' }
  | { type: 'END_TURN' }
  | { type: 'CHAT'; text: string }
  | { type: 'RESET_LOBBY' }
  | { type: 'PING' };

export type ServerMessage =
  | { type: 'SESSION'; playerId: string; sessionToken: string; roomCode: string }
  | { type: 'STATE'; state: GameState }
  | { type: 'ERROR'; message: string }
  | { type: 'PONG' };
