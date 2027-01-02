import { BOARD_SIZE } from '../shared/board';
import { MODE_DESCRIPTIONS } from '../shared/content';
import type { ClientMessage, GameConfig } from '../shared/types';

const difficulty = (v: unknown) => v === 'easy' || v === 'medium' || v === 'hard';
const integer = (v: unknown, max: number) =>
  typeof v === 'number' && Number.isSafeInteger(v) && v > 0 && v <= max;

function validHouseRules(value: unknown): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.entries(value).every(([key, v]) => {
    switch (key) {
      case 'freeParkingPot':
      case 'doubleOnStart':
      case 'noRentInJail':
      case 'buildingScarcity':
      case 'valleyEvents':
      case 'luckyDie':
      case 'dealCards':
      case 'secretMissions':
      case 'characterPerks':
      case 'groupUpgrades':
      case 'modernBank':
        return v === undefined || typeof v === 'boolean';
      case 'jailFine':
        return v === undefined || (typeof v === 'number' && Number.isSafeInteger(v) && v >= 10 && v <= 500);
      default:
        return false;
    }
  });
}

export function validConfig(value: unknown): value is Partial<GameConfig> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.entries(value).every(([key, v]) => {
    switch (key) {
      case 'mode': return MODE_DESCRIPTIONS.some(mode => mode.id === v);
      case 'map': return v === 'valle' || v === 'mexico' || v === 'costa' || v === 'sierra' || v === 'desierto';
      case 'botDifficulty': return difficulty(v);
      case 'auctionEnabled':
      case 'weatherEvents': return typeof v === 'boolean';
      case 'startingMoney':
      case 'coopTarget': return integer(v, 1_000_000);
      case 'maxRounds': return v === null || integer(v, 10000);
      case 'maxPlayers': return typeof v === 'number' && Number.isSafeInteger(v) && v >= 2 && v <= 6;
      case 'turnTimerSec': return v === null || integer(v, 86400);
      case 'seed': return typeof v === 'string' && v.length <= 128;
      case 'weeklyEventId': return v === undefined || v === 'feria' || v === 'lluvia' || v === 'cosecha' || v === 'dia_plaza';
      case 'houseRules': return validHouseRules(v);
      default: return false;
    }
  });
}

// Trade terms are validated by the engine, including on acceptance of persisted offers.
export function parseMessage(raw: string): ClientMessage | null {
  if (raw.length > 8192) return null;
  let m: ClientMessage;
  try { m = JSON.parse(raw); } catch { return null; }
  if (!m) return null;
  switch (m.type) {
    case 'JOIN': return typeof m.name === 'string' && typeof m.avatar === 'string' &&
      ((m.playerId === undefined && m.sessionToken === undefined) ||
       (typeof m.playerId === 'string' && typeof m.sessionToken === 'string')) ? m : null;
    case 'RECONNECT': return typeof m.playerId === 'string' && typeof m.sessionToken === 'string' ? m : null;
    case 'SPECTATE': return m.name === undefined || (typeof m.name === 'string' && m.name.length <= 32) ? m : null;
    case 'UPDATE_CONFIG': return validConfig(m.config) ? m : null;
    case 'ADD_BOT': return m.difficulty === undefined || difficulty(m.difficulty) ? m : null;
    case 'REMOVE_BOT': return typeof m.botId === 'string' ? m : null;
    case 'CHAT': return typeof m.text === 'string' ? m : null;
    case 'REACTION': return typeof m.emoji === 'string' ? m : null;
    case 'PLACE_BID': return Number.isSafeInteger(m.amount) ? m : null;
    case 'BUILD': case 'BUILD_SPECIALTY': case 'SELL_IMPROVEMENT': case 'MORTGAGE': case 'UNMORTGAGE':
      return integer(m.tileId, BOARD_SIZE - 1) ? m : null;
    case 'PLAY_DEAL_CARD':
      return ['descuento_25', 'escudo_renta', 'bono_plaza', 'trueque_rapido'].includes(m.cardId) ? m : null;
    case 'TAKE_LOAN': case 'REPAY_LOAN': case 'BUY_INSURANCE':
      return m;
    case 'ACCEPT_TRADE': case 'REJECT_TRADE': case 'CANCEL_TRADE': case 'COUNTER_TRADE':
      return typeof m.tradeId === 'string' ? m : null;
    case 'PROPOSE_TRADE': case 'START_GAME': case 'REMATCH': case 'ROLL_DICE': case 'BUY_PROPERTY':
    case 'DECLINE_PROPERTY': case 'PASS_AUCTION': case 'PAY_JAIL_FINE': case 'USE_JAIL_CARD':
    case 'RESOLVE_DEBT': case 'DECLARE_BANKRUPTCY': case 'END_TURN': case 'RESET_LOBBY':
    case 'PING': return m;
    default: return null;
  }
}
