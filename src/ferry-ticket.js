// Spec 0075 (V9): the ferry ticket is one item in the general inventory (`ferry-ticket`, at most one) plus a
// status in the save's `progress.ferryTicket`: 'valid' (bought, not used yet) or 'outbound' (she boarded; the
// same ticket is her way back). One ticket is exactly one round trip: bought at the counter, spent when she is
// back on the mainland. Pure functions over a game state (see game-state.js): no DOM, no scene.
import {FERRY_TICKET} from './inventory.js';

export const TICKET_STATUS=Object.freeze({none:'none',valid:'valid',outbound:'outbound'});
const key='ferryTicket';

export function ticketStatus(gs){
  const held=gs.itemCount(FERRY_TICKET)>0,saved=gs.state.progress[key]?.status;
  // The item and the status always agree: a ticket without a status is a fresh one; a status without the item is nothing.
  if(!held)return TICKET_STATUS.none;
  return saved===TICKET_STATUS.outbound?TICKET_STATUS.outbound:TICKET_STATUS.valid;
}
const set=(gs,status)=>{
  if(status===TICKET_STATUS.none||status===TICKET_STATUS.valid)delete gs.state.progress[key];
  else gs.state.progress[key]={status};
  gs.save();
};

// The counter: one at a time (a held ticket, outbound or not, blocks another purchase).
export const canBuyTicket=gs=>ticketStatus(gs)===TICKET_STATUS.none;
export function buyTicket(gs){
  if(!canBuyTicket(gs))return false;
  const ok=gs.addItem(FERRY_TICKET);if(ok)set(gs,TICKET_STATUS.valid);return ok;
}
// The gate: only a ticket that has not been used outbound lets her board; boarding keeps the ticket as the way back.
export const canBoard=gs=>ticketStatus(gs)===TICKET_STATUS.valid;
export function board(gs){if(!canBoard(gs))return false;set(gs,TICKET_STATUS.outbound);return true;}
// A trip that did not happen (a load failure, a cancel): the ticket is as it was.
export function undoBoard(gs){if(ticketStatus(gs)!==TICKET_STATUS.outbound)return false;set(gs,TICKET_STATUS.valid);return true;}
// She is back on the mainland: the ticket and its return entitlement expire together. Idempotent.
export function completeReturn(gs){
  if(ticketStatus(gs)===TICKET_STATUS.none)return false;
  while(gs.itemCount(FERRY_TICKET)>0)gs.removeItem(FERRY_TICKET);
  set(gs,TICKET_STATUS.none);return true;
}
// A new session always starts on the mainland: a ticket that was already used outbound is spent (she is back).
export function reconcileOnLoad(gs){
  const status=ticketStatus(gs);
  if(status===TICKET_STATUS.outbound)completeReturn(gs);
  else if(status===TICKET_STATUS.valid&&gs.itemCount(FERRY_TICKET)>1)while(gs.itemCount(FERRY_TICKET)>1)gs.removeItem(FERRY_TICKET);
}
