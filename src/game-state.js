export {MEMORY_ID} from './memories.js';
import {MEMORY_ID} from './memories.js';
import {addItem as bagAdd,removeItem as bagRemove,countOf} from './inventory.js';

export const SAVE_KEY='toronto-live-progress-v1';
const SAVE_VERSION=3;
// Spec 0106 (V16): the wallet is whole CAD dollars. A save without one (every save before V16) starts with the new-game $10 once.
export const START_WALLET=10;
const cleanWallet=v=>v===undefined||v===null?START_WALLET:Number.isFinite(Number(v))?Math.max(0,Math.min(Number.MAX_SAFE_INTEGER,Math.floor(Number(v)))):START_WALLET;
// Keys from before the project was renamed. They are only read, never written,
// so progress saved under the previous name survives. See docs/specs/0003.
export const LEGACY_SAVE_KEY='game-love-progress-v1';
export const LEGACY_MEMORY_KEY='game-love-memory-001';
// Spec 0125: when each memory was unlocked. Saves from before it have no dates, and none is made up for them.
const cleanDates=value=>value&&typeof value==='object'&&!Array.isArray(value)?
  Object.fromEntries(Object.entries(value).filter(([,at])=>typeof at==='string'&&!Number.isNaN(Date.parse(at)))):{};
const cleanIds=value=>Array.isArray(value)?[...new Set(value.filter(item=>typeof item==='string'&&item))]:[];

export function readSave(storage) {
  for(const key of [SAVE_KEY,LEGACY_SAVE_KEY]){
    try {
      const raw=storage?.getItem(key),parsed=JSON.parse(raw||'null');
      if(parsed&&typeof parsed==='object')return {saved:parsed,serialized:key===SAVE_KEY?raw:undefined};
    }catch{}
  }
  return {saved:undefined,serialized:undefined};
}

// Spec 0126: a whole save from another device, stored as it came; createGameState cleans it when it is opened.
export function writeSave(storage,save){
  try{storage?.setItem(SAVE_KEY,JSON.stringify(save));return true;}catch{return false;}
}
// An empty save, for a new journey on a browser that had another one.
export function clearSave(storage){
  if(!writeSave(storage,{version:SAVE_VERSION}))return false;
  try{storage?.removeItem?.(LEGACY_MEMORY_KEY);}catch{}
  return true;
}
const contentOf=raw=>{try{const {savedAt,...content}=JSON.parse(raw);return JSON.stringify(content);}catch{return undefined;}};

function cleanState(saved){
  return {
    discoveredMemories:cleanIds(saved?.discoveredMemories),
    unlockedMemories:cleanIds(saved?.unlockedMemories),
    memoryDates:cleanDates(saved?.memoryDates),
    inventory:Array.isArray(saved?.inventory)?saved.inventory.filter(v=>typeof v==='string'&&v):[],
    wallet:cleanWallet(saved?.wallet),
    achievements:saved?.achievements&&typeof saved.achievements==='object'&&!Array.isArray(saved.achievements)?{...saved.achievements}:{},
    progress:saved?.progress && typeof saved.progress==='object' && !Array.isArray(saved.progress)?saved.progress:{},
  };
}

export function createGameState(storage,{now=()=>Date.now()}={}) {
  const {saved,serialized:loaded}=readSave(storage);
  // Spec 0126: `savedAt` says when the content last changed; it is not content itself, so it never causes a write.
  let serialized=contentOf(loaded),savedAt=Number.isFinite(saved?.savedAt)?saved.savedAt:null;
  const state=cleanState(saved);
  try {
    if(storage?.getItem(LEGACY_MEMORY_KEY)==='unlocked' && !state.unlockedMemories.includes(MEMORY_ID))
      state.unlockedMemories.push(MEMORY_ID);
  }catch{}
  state.discoveredMemories=cleanIds([...state.discoveredMemories,...state.unlockedMemories]);

  function save(){
    try{
      const next=JSON.stringify({version:SAVE_VERSION,...state});
      if(next===serialized)return true;
      const writtenAt=now();
      storage.setItem(SAVE_KEY,JSON.stringify({version:SAVE_VERSION,savedAt:writtenAt,...state}));
      savedAt=writtenAt;serialized=next;
      return true;
    }catch{return false;}
  }
  // Spec 0126: the whole save, as it travels to another device, and a save that came from one, put in place of the current state.
  function snapshot(){save();return structuredClone({version:SAVE_VERSION,savedAt,...state});}
  function replace(next){
    const {inventory,...rest}=cleanState(structuredClone(next));
    state.inventory.splice(0,state.inventory.length,...inventory);
    Object.assign(state,rest);save();
  }
  function discoverMemory(id){
    if(state.discoveredMemories.includes(id))return false;
    state.discoveredMemories.push(id);
    save();
    return true;
  }
  function unlockMemory(id,at=new Date().toISOString()){
    if(state.unlockedMemories.includes(id)){save();return false;}
    if(!state.discoveredMemories.includes(id))state.discoveredMemories.push(id);
    state.unlockedMemories.push(id);
    state.memoryDates[id]=at;
    save();
    return true;
  }
  // Spec 0224 (admin mode): a memory goes back to locked and undiscovered, with no date.
  function lockMemory(id){
    if(!state.unlockedMemories.includes(id))return false;
    state.unlockedMemories=state.unlockedMemories.filter(m=>m!==id);
    state.discoveredMemories=state.discoveredMemories.filter(m=>m!==id);
    delete state.memoryDates[id];
    save();
    return true;
  }
  // Places reached on foot (docs/specs/0015). Stored inside `progress`, apart
  // from memories, so the album and the memory mission never change.
  function markArrival(id,at=new Date().toISOString()){
    const arrivals=state.progress.arrivals&&typeof state.progress.arrivals==='object'?state.progress.arrivals:{};
    if(arrivals[id])return false;
    state.progress.arrivals={...arrivals,[id]:{firstArrivedAt:at}};
    save();
    return true;
  }
  const hasArrived=id=>Boolean(state.progress.arrivals?.[id]);
  // Spec 0180: a subway station counts as visited when she walked to it (an arrival) or stood at its exit after a trip or at its portal.
  // Kept apart from `arrivals` so the objectives and the arrival toasts do not change.
  function markStationVisited(id){
    const visited=state.progress.stationsVisited&&typeof state.progress.stationsVisited==='object'?state.progress.stationsVisited:{};
    if(visited[id])return false;
    state.progress.stationsVisited={...visited,[id]:true};
    save();
    return true;
  }
  const hasVisitedStation=id=>Boolean(state.progress.stationsVisited?.[id])||hasArrived(id);
  // The bag (spec 0074): one id per piece; every change is saved.
  const addItem=(id,n=1)=>{const ok=bagAdd(state.inventory,id,n);if(ok)save();return ok;};
  const removeItem=(id,n=1)=>{const ok=bagRemove(state.inventory,id,n);if(ok)save();return ok;};
  const itemCount=id=>countOf(state.inventory,id);
  return {state,save,snapshot,replace,discoverMemory,unlockMemory,lockMemory,markArrival,hasArrived,markStationVisited,hasVisitedStation,addItem,removeItem,itemCount};
}
