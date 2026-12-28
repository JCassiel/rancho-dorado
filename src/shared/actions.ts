import {
  acceptTrade,
  addBotPlayer,
  buildGroupSpecialty,
  buildImprovement,
  buyProperty,
  buyRentInsurance,
  cancelTrade,
  declareBankruptcy,
  declineProperty,
  endTurn,
  mortgageProperty,
  passAuction,
  payJailFine,
  placeBid,
  playDealCard,
  proposeTrade,
  rejectTrade,
  rematchGame,
  removeBotPlayer,
  repayBankLoan,
  resetToLobby,
  resolveDebt,
  rollDice,
  sellImprovement,
  sendChat,
  startGame,
  takeBankLoan,
  unmortgageProperty,
  updateConfig,
  useJailCard,
  type EngineResult, type RngFn,
} from './engine';
import type { ClientMessage, GameState } from './types';


export function findPendingBotId(state: GameState): string | null {
  if (state.phase === 'lobby' || state.phase === 'finished') return null;

  if (state.pendingTrade) {
    const target = state.players.find((p) => p.id === state.pendingTrade!.toId);
    if (target?.isBot && !target.bankrupt) return target.id;
  }

  if (state.phase === 'auction' && state.auction) {
    for (const p of state.players) {
      if (!p.isBot || p.bankrupt) continue;
      if (state.auction.passedIds.includes(p.id)) continue;
      if (state.auction.highestBidderId === p.id) continue;
      return p.id;
    }
    return null;
  }

  if (state.phase === 'resolving_debt' && state.pendingDebt) {
    const debtor = state.players.find((p) => p.id === state.pendingDebt!.debtorId);
    if (debtor?.isBot && !debtor.bankrupt) return debtor.id;
    return null;
  }

  const currentId = state.turnOrder[state.currentTurnIndex];
  const current = state.players.find((p) => p.id === currentId);
  if (current?.isBot && !current.bankrupt) return current.id;
  return null;
}

function applyAction(state: GameState, playerId: string, parsed: ClientMessage, rng: RngFn): EngineResult | null {
  switch (parsed.type) {
    case 'UPDATE_CONFIG':
      return updateConfig(state, playerId, parsed.config);
    case 'ADD_BOT':
      return addBotPlayer(state, playerId, parsed.difficulty);
    case 'REMOVE_BOT':
      return removeBotPlayer(state, playerId, parsed.botId);
    case 'START_GAME':
      return startGame(state, playerId, rng);
    case 'ROLL_DICE':
      return rollDice(state, playerId, rng);
    case 'BUY_PROPERTY':
      return buyProperty(state, playerId);
    case 'DECLINE_PROPERTY':
      return declineProperty(state, playerId);
    case 'PLACE_BID':
      return placeBid(state, playerId, parsed.amount);
    case 'PASS_AUCTION':
      return passAuction(state, playerId);
    case 'BUILD':
      return buildImprovement(state, playerId, parsed.tileId);
    case 'BUILD_SPECIALTY':
      return buildGroupSpecialty(state, playerId, parsed.tileId);
    case 'SELL_IMPROVEMENT':
      return sellImprovement(state, playerId, parsed.tileId);
    case 'MORTGAGE':
      return mortgageProperty(state, playerId, parsed.tileId);
    case 'UNMORTGAGE':
      return unmortgageProperty(state, playerId, parsed.tileId);
    case 'PAY_JAIL_FINE':
      return payJailFine(state, playerId);
    case 'USE_JAIL_CARD':
      return useJailCard(state, playerId);
    case 'PLAY_DEAL_CARD':
      return playDealCard(state, playerId, parsed.cardId, {
        giveTileId: parsed.giveTileId,
        takeTileId: parsed.takeTileId,
      });
    case 'TAKE_LOAN':
      return takeBankLoan(state, playerId);
    case 'REPAY_LOAN':
      return repayBankLoan(state, playerId);
    case 'BUY_INSURANCE':
      return buyRentInsurance(state, playerId);
    case 'PROPOSE_TRADE':
      return proposeTrade(state, playerId, parsed.offer);
    case 'COUNTER_TRADE': {
      const previous = state.pendingTrade;
      if (!previous || previous.id !== parsed.tradeId || previous.toId !== playerId ||
          previous.fromId !== parsed.offer?.toId) {
        return { state, error: 'La oferta original ya no está disponible.' };
      }
      const result = proposeTrade({ ...state, pendingTrade: null }, playerId, parsed.offer, true);
      return result.error ? { state, error: result.error } : result;
    }
    case 'ACCEPT_TRADE':
      return acceptTrade(state, playerId, parsed.tradeId);
    case 'REJECT_TRADE':
      return rejectTrade(state, playerId, parsed.tradeId);
    case 'CANCEL_TRADE':
      return cancelTrade(state, playerId, parsed.tradeId);
    case 'RESOLVE_DEBT':
      return resolveDebt(state, playerId);
    case 'DECLARE_BANKRUPTCY':
      return declareBankruptcy(state, playerId);
    case 'END_TURN':
      return endTurn(state, playerId);
    case 'CHAT':
      return sendChat(state, playerId, parsed.text);
    case 'REACTION':
      return sendChat(state, playerId, parsed.emoji.slice(0, 8));
    case 'RESET_LOBBY':
      return resetToLobby(state, playerId);
    case 'REMATCH':
      return rematchGame(state, playerId, rng);
    default:
      return null;
  }
}

// Only conversation and presence can change without invalidating the quoted terms.
export function dispatchAction(state: GameState, playerId: string, message: ClientMessage,
  rng: RngFn = Math.random): EngineResult | null {
  const result = applyAction(state, playerId, message, rng);
  if (result && !result.error && state.pendingTrade && message.type !== 'CHAT' &&
      message.type !== 'REACTION' && result.state.pendingTrade?.id === state.pendingTrade.id) {
    return { state: { ...result.state, pendingTrade: null } };
  }
  return result;
}
