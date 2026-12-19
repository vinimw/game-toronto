// V9 ferry ticket contract (docs/specs/0075): one ticket is one round trip, at most one held, spent on return.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createGameState} from '../src/game-state.js';
import {FERRY_TICKET} from '../src/inventory.js';
import {ticketStatus,canBuyTicket,canBoard,buyTicket,board,undoBoard,completeReturn,reconcileOnLoad} from '../src/ferry-ticket.js';

const memory=()=>{const store=new Map();return {getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};};

test('buy once: a second purchase is refused while one is held (also on repeated clicks)',()=>{
  const gs=createGameState(memory());
  assert.equal(ticketStatus(gs),'none');assert.equal(buyTicket(gs),true);
  assert.equal(buyTicket(gs),false);assert.equal(buyTicket(gs),false);assert.equal(gs.itemCount(FERRY_TICKET),1);assert.equal(canBuyTicket(gs),false);
});

test('a round trip: boarding keeps the ticket, returning spends it, the next trip needs a new purchase',()=>{
  const gs=createGameState(memory());
  assert.equal(canBoard(gs),false,'no ticket, no passage');assert.equal(board(gs),false);
  buyTicket(gs);assert.equal(canBoard(gs),true);
  assert.equal(board(gs),true);assert.equal(gs.itemCount(FERRY_TICKET),1,'kept as the way back');assert.equal(ticketStatus(gs),'outbound');
  assert.equal(canBoard(gs),false,'no second outbound trip on the same ticket');assert.equal(board(gs),false);assert.equal(buyTicket(gs),false,'none while it is in use');
  assert.equal(completeReturn(gs),true);assert.equal(gs.itemCount(FERRY_TICKET),0);assert.equal(ticketStatus(gs),'none');
  assert.equal(completeReturn(gs),false,'idempotent');assert.equal(board(gs),false,'denied without a new ticket');
  assert.equal(buyTicket(gs),true);assert.equal(canBoard(gs),true,'a fresh purchase works');
});

test('a trip that did not happen leaves the ticket as it was (no loss, no double charge)',()=>{
  const gs=createGameState(memory());buyTicket(gs);board(gs);
  assert.equal(undoBoard(gs),true);assert.equal(ticketStatus(gs),'valid');assert.equal(gs.itemCount(FERRY_TICKET),1);
  assert.equal(undoBoard(gs),false);assert.equal(board(gs),true);
});

test('the ticket and its status survive a reload; a new session starts on the mainland',()=>{
  const storage=memory();
  const a=createGameState(storage);buyTicket(a);
  const b=createGameState(storage);assert.equal(ticketStatus(b),'valid');board(b);
  const c=createGameState(storage);assert.equal(ticketStatus(c),'outbound','saved while away');
  reconcileOnLoad(c);assert.equal(ticketStatus(c),'none','a fresh session is back on the mainland: the used ticket expired');
  const d=createGameState(storage);assert.equal(d.itemCount(FERRY_TICKET),0);
});

test('other inventory items are untouched by the ticket flow',()=>{
  const gs=createGameState(memory());
  buyTicket(gs);board(gs);completeReturn(gs);
  assert.deepEqual(gs.state.inventory,[]);
});
