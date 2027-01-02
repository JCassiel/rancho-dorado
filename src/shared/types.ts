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
  | 'huertos'
  | 'ribera'
  | 'invernaderos'
  | 'miel'
  | 'mercado'
  | 'bosque'
  | 'lago'
  | 'hacienda';

export type AvatarGender = 'hombre' | 'mujer';

export type AvatarId =
  | 'fox'
  | 'cow'
  | 'chick'
  | 'bunny'
  | 'pig'
  | 'sheep'
  | 'frog'
  | 'bee'
  | 'owl'
  | 'cat'
  | 'dog'
  | 'duck'
  | 'luna' | 'brisa' | 'chile' | 'mielera' | 'doctor' | 'pregon' | 'skater' | 'tendera' | 'tacos' | 'bici' | 'abuela' | 'musico'
  | 'pico_picoso' | 'nina_nimbo' | 'comisario' | 'catrina'
  | 'valeria' | 'mateo_brasa' | 'ximena_luz' | 'diego_rueda' | 'camila_son' | 'hector_cafe';

export type AccessibleShape =
  | 'circle'
  | 'diamond'
  | 'star'
  | 'triangle'
  | 'square'
  | 'hex'
  | 'heart'
  | 'clover'
  | 'sun'
  | 'moon'
  | 'leaf'
  | 'drop';

export type LuckyDieFace =
  | 'steps_1'
  | 'steps_2'
  | 'steps_3'
  | 'next_free'
  | 'bonus'
  | 'market';

export type DealCardId =
  | 'descuento_25'
  | 'escudo_renta'
  | 'bono_plaza'
  | 'trueque_rapido';

export type CharacterPerkId =
  | 'start_bonus'
  | 'rent_discount'
  | 'card_bonus'
  | 'build_discount'
  | 'transport_bonus'
  | 'jail_discount';

export type SecretMissionId =
  | 'complete_group'
  | 'collect_rent_250'
  | 'own_4_props'
  | 'build_3_works'
  | 'jail_escape'
  | 'transport_pair';

export interface SecretMissionState {
  id: SecretMissionId;
  title: string;
  description: string;
  target: number;
  progress: number;
  reward: number;
  completed: boolean;
  hidden?: boolean;
}

export interface MatchMoments {
  biggestPurchase?: { playerName: string; tileName: string; amount: number; kind: 'buy' | 'auction' };
  biggestRent?: { payerName: string; ownerName: string; tileName: string; amount: number };
  biggestComeback?: { playerName: string; lowMoney: number; finalWorth: number; recovery: number };
}

export interface AvatarDef {
  id: AvatarId;
  name: string;
  title: string;
  gender?: AvatarGender;
  emoji: string;
  color: string;
  accentColor: string;
  shape: AccessibleShape;
  symbol: string;
  personality: string;
  quote: string;
  perk?: string;
  perkId?: CharacterPerkId;
  unlockLevel?: number;
  unlockSeeds?: number;
  unlockHint?: string;
}

export type GameMode =
  | 'classic'
  | 'quick'
  | 'duel' | 'boom' | 'sprint'
  | 'coop'
  | 'teams'
  | 'solo_bots'
  | 'online'
  | 'fiesta'
  | 'daily'
  | 'monopoly_race'
  | 'auction_blitz';

export type BotDifficulty = 'easy' | 'medium' | 'hard';

export type Season = 'primavera' | 'verano' | 'otono' | 'invierno';

export type WeatherType = 'sol' | 'lluvia' | 'atardecer' | 'niebla';

export type TeamId = 'sol' | 'rio';

export type MapId = 'valle' | 'mexico' | 'costa' | 'sierra' | 'desierto';

export interface HouseRules {
  freeParkingPot?: boolean;
  doubleOnStart?: boolean;
  noRentInJail?: boolean;
  buildingScarcity?: boolean;
  valleyEvents?: boolean;
  jailFine?: number;
  luckyDie?: boolean;
  dealCards?: boolean;
  secretMissions?: boolean;
  characterPerks?: boolean;
  groupUpgrades?: boolean;
  modernBank?: boolean;
}

export type WeeklySeasonEventId = 'feria' | 'lluvia' | 'cosecha' | 'dia_plaza';

export interface GameConfig {
  map?: MapId;
  mode: GameMode;
  startingMoney: number;
  maxRounds: number | null;
  maxPlayers?: number;
  turnTimerSec: number | null;
  botDifficulty: BotDifficulty;
  auctionEnabled: boolean;
  weatherEvents: boolean;
  seed?: string;
  coopTarget?: number;
  houseRules?: HouseRules;
  weeklyEventId?: WeeklySeasonEventId;
}

export interface Tile {
  id: number;
  name: string;
  /** Short 2-4 word label drawn on the 3D board tile without clipping. */
  shortName?: string;
  type: TileType;
  icon: string;
  zone: string;
  group?: ColorGroup;
  price?: number;
  /** Rents: [base, cultivo, granero, granero+silo, casa rural, finca completa] */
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

export interface PlayerStats {
  turnsTaken: number;
  propertiesBought: number;
  rentCollected: number;
  rentPaid: number;
  timesPassedStart: number;
  doublesRolled: number;
  tradesCompleted: number;
  auctionsWon: number;
  buildsDone: number;
  jailVisits?: number;
  jailEscapes?: number;
  jailDoublesEscapes?: number;
  jailBailPaid?: number;
  jailCardsUsed?: number;
  jackpotsWon?: number;
  mortgagesDone?: number;
  unmortgagesDone?: number;
  debtsSurvived?: number;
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
  isBot: boolean;
  botDifficulty?: BotDifficulty;
  team?: TeamId;
  title?: string;
  farmerLevel?: number;
  joinedAt: number;
  stats: PlayerStats;
  dealCards?: DealCardId[];
  rentShield?: boolean;
  rentInsurance?: boolean;
  bankLoan?: number;
  secretMission?: SecretMissionState;
  minMoney?: number;
}

export interface PropertyState {
  ownerId: string | null;
  level: number; // 0 = parcela/semillas, 1 = cultivo, 2 = granero, 3 = granero+silo, 4 = casa rural, 5 = finca completa
  mortgaged: boolean;
  specialty?: boolean;
}

export interface AuctionState {
  tileId: number;
  highestBid: number;
  highestBidderId: string | null;
  passedIds: string[];
  endsAt: number;
}

export interface PendingDebt {
  kind?: MoneyEventKind;
  tileId?: number;
  splitAmongNeighbors?: boolean;
  debtorId: string;
  creditorId: string | null; // null = bank
  amount: number;
  reason: string;
}

export interface TradeOffer {
  id: string;
  fromId: string;
  toId: string;
  offerMoney: number;
  requestMoney: number;
  offerTiles: number[];
  requestTiles: number[];
  offerJailCards: number;
  requestJailCards: number;
  createdAt: number;
}

export type MoneyEventKind =
  | 'start'
  | 'rent'
  | 'buy'
  | 'tax'
  | 'card'
  | 'build'
  | 'sell'
  | 'mortgage'
  | 'auction'
  | 'trade'
  | 'festival'
  | 'coop';

export interface MoneyEvent {
  seq: number;
  ts: number;
  playerId: string;
  otherPlayerId?: string;
  delta: number;
  reason: string;
  kind: MoneyEventKind;
  tileId?: number;
}

export type RoundModifierId = 'rent_plus_20' | 'rent_minus_20' | 'build_minus_20' | 'start_double' | 'doubles_bonus';
export interface RoundModifier {
  id: RoundModifierId;
  title: string;
  short: string;
  round: number;
}
export interface ActiveEvent {
  id: string;
  title: string;
  description: string;
  icon: string;
  rentMultiplier: number;
  marketMultiplier: number;
  bonusGroup?: ColorGroup;
  expiresRound: number;
}

export interface MoveAnimation {
  seq: number;
  playerId: string;
  from: number;
  to: number;
  path: number[];
  passedStart: boolean;
  reason: 'dice' | 'card' | 'jail';
  secondLeg?: {
    splitIndex: number;
    reason: 'jail' | 'card';
    title: string;
    detail: string;
    icon: string;
  };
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
  config: GameConfig;
  players: Player[];
  turnOrder: string[];
  currentTurnIndex: number;
  properties: Record<number, PropertyState>;
  lastDice: [number, number] | null;
  rolledDoubles: boolean;
  pendingTileId: number | null;
  auction: AuctionState | null;
  pendingDebt: PendingDebt | null;
  pendingTrade: TradeOffer | null;
  lastMove: MoveAnimation | null;
  lastCard: LastCardDrawn | null;
  recentMoneyEvents: MoneyEvent[];
  chanceDeck: string[];
  communityDeck: string[];
  log: LogEntry[];
  chat: ChatMessage[];
  winnerId: string | null;
  winnerTeam: TeamId | null;
  coopFund: number;
  coopTarget: number;
  coopWon: boolean;
  turnNumber: number;
  roundNumber: number;
  season: Season;
  weather: WeatherType;
  marketMultiplier: number;
  activeEvent: ActiveEvent | null;
  roundModifier?: RoundModifier | null;
  discoveries: Record<string, string[]>;
  turnDeadlineAt: number | null;
  freeParkingPot?: number;
  spectatorCount?: number;
  rngState?: number;
  lastLuckyDie?: { seq: number; face: LuckyDieFace; label: string; playerId: string } | null;
  moments?: MatchMoments;
  seq: number;
  updatedAt: number;
}

export type ClientMessage =
  | { type: 'JOIN'; name: string; avatar: AvatarId; playerId?: string; sessionToken?: string }
  | { type: 'RECONNECT'; playerId: string; sessionToken: string }
  | { type: 'SPECTATE'; name?: string }
  | { type: 'UPDATE_CONFIG'; config: Partial<GameConfig> }
  | { type: 'ADD_BOT'; difficulty?: BotDifficulty }
  | { type: 'REMOVE_BOT'; botId: string }
  | { type: 'START_GAME' }
  | { type: 'REMATCH' }
  | { type: 'ROLL_DICE' }
  | { type: 'BUY_PROPERTY' }
  | { type: 'DECLINE_PROPERTY' }
  | { type: 'PLACE_BID'; amount: number }
  | { type: 'PASS_AUCTION' }
  | { type: 'BUILD'; tileId: number }
  | { type: 'BUILD_SPECIALTY'; tileId: number }
  | { type: 'SELL_IMPROVEMENT'; tileId: number }
  | { type: 'MORTGAGE'; tileId: number }
  | { type: 'UNMORTGAGE'; tileId: number }
  | { type: 'PAY_JAIL_FINE' }
  | { type: 'USE_JAIL_CARD' }
  | { type: 'PLAY_DEAL_CARD'; cardId: DealCardId; giveTileId?: number; takeTileId?: number }
  | { type: 'TAKE_LOAN' }
  | { type: 'REPAY_LOAN' }
  | { type: 'BUY_INSURANCE' }
  | { type: 'PROPOSE_TRADE'; offer: Omit<TradeOffer, 'id' | 'fromId' | 'createdAt'> }
  | { type: 'COUNTER_TRADE'; tradeId: string; offer: Omit<TradeOffer, 'id' | 'fromId' | 'createdAt'> }
  | { type: 'ACCEPT_TRADE'; tradeId: string }
  | { type: 'REJECT_TRADE'; tradeId: string }
  | { type: 'CANCEL_TRADE'; tradeId: string }
  | { type: 'RESOLVE_DEBT' }
  | { type: 'DECLARE_BANKRUPTCY' }
  | { type: 'END_TURN' }
  | { type: 'CHAT'; text: string }
  | { type: 'REACTION'; emoji: string }
  | { type: 'RESET_LOBBY' }
  | { type: 'PING' };

export type ServerMessage =
  | { type: 'SESSION'; playerId: string; sessionToken: string; roomCode: string }
  | { type: 'SPECTATOR'; roomCode: string; spectatorCount: number }
  | { type: 'STATE'; state: GameState }
  | { type: 'ERROR'; message: string }
  | { type: 'PONG' };
