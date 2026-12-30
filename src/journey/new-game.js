// Spec 0244: confirmation authorizes one reset on the next document, before any autosave exists.
import {SAVE_KEY,LEGACY_SAVE_KEY,LEGACY_MEMORY_KEY} from '../game-state.js';
import {CHARACTER_KEY} from '../characters/selection-store.js';
import {advanceSaveGeneration,JOURNEY_KEY,SAVE_GENERATION_KEY} from './journey.js';
import {formatCode} from './journey-code.js';
export const NEW_GAME_REQUEST='toronto-live-new-game-request-v1';
const GAME_KEYS=[SAVE_KEY,LEGACY_SAVE_KEY,LEGACY_MEMORY_KEY,CHARACTER_KEY,JOURNEY_KEY];
const sessionStore=()=>{try{return globalThis.sessionStorage;}catch{return null;}};
const read=(storage,key)=>{try{return storage?.getItem(key)??null;}catch{return null;}};
export function requestNewGame(storage,{session=sessionStore()}={}){
 if(storage.current&&!storage.current())return false;
 const request=JSON.stringify({generation:read(storage,SAVE_GENERATION_KEY)});
 for(const store of [session,storage])try{store?.setItem(NEW_GAME_REQUEST,request);if(read(store,NEW_GAME_REQUEST)===request)return true;}catch{}
 return false;
}
export function consumeNewGameRequest(storage,{session=sessionStore()}={}){
 const stores=[session,storage].filter(store=>read(store,NEW_GAME_REQUEST)!==null);
 const generation=read(storage,SAVE_GENERATION_KEY);
 const matches=store=>{
  const raw=read(store,NEW_GAME_REQUEST);
  if(raw==='confirmed')return generation===null; // reset queued by the previous version
  try{return JSON.parse(raw)?.generation===generation;}catch{return false;}
 };
 if(!stores.some(matches)){
  for(const store of stores)store.removeItem(NEW_GAME_REQUEST);
  return false;
 }
 // Do not create a new journey if removal fails: retain the request so a retry can finish clearing.
 try{
  advanceSaveGeneration(storage);
  // If cleanup is interrupted, the same request can finish in this generation.
  const retry=JSON.stringify({generation:read(storage,SAVE_GENERATION_KEY)});
  for(const store of stores)store.setItem(NEW_GAME_REQUEST,retry);
  for(const key of GAME_KEYS)storage.removeItem(key);
  if(GAME_KEYS.some(key=>read(storage,key)!==null))throw Error('Incomplete reset');
  for(const store of [session,storage])if(read(store,NEW_GAME_REQUEST)!==null)store.removeItem(NEW_GAME_REQUEST);
  if([session,storage].some(store=>read(store,NEW_GAME_REQUEST)!==null))throw Error('Reset request was not cleared');
 }catch{throw Error('Could not clear this browser’s game data. Please check browser storage access and retry.');}
 return true;
}
export function newGameUrl(href){const url=new URL(href);url.search='';url.hash='';return url.href;}
export function newGameMarkup(journey){
 const code=journey.online&&journey.code;
 return `<section class="new-game-confirm"><p class="eyebrow">START OVER</p><h2 id="modal-title" class="memory-title">New game?</h2>
  <p class="memory-copy">This clears your current journey from this browser and takes you back to enter a name and start from the beginning.</p>
  ${code?`<p class="memory-copy"><strong>Save your current journey code first.</strong> Without it, you may lose access to this journey. Changes not saved online may also be lost.</p>
   <div class="bag-actions new-game-code"><output>${formatCode(code)}</output><button type="button" data-new-game-copy>Copy code</button></div>`:
   '<p class="memory-copy"><strong>This journey is only saved in this browser.</strong> Starting over will erase its progress, and there is no journey code to restore it.</p>'}
  <div class="confirm-row"><button type="button" data-new-game-cancel>Cancel</button><button type="button" class="danger" data-new-game-confirm>Yes, start a new game</button></div>
  <p class="shop-message" role="status" data-new-game-error></p></section>`;
}
