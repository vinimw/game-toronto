export {MEMORY_ID} from './memories.js';
import {MEMORY_ID} from './memories.js';
import {addItem as bagAdd,removeItem as bagRemove,countOf} from './inventory.js';

const SAVE_KEY='toronto-live-progress-v1';
const SAVE_VERSION=3;
// Spec 0106 (V16): the wallet is whole CAD dollars. A save without one (every save before V16) starts with the new-game $10 once.
export const START_WALLET=10;
const cleanWallet=v=>v===undefined||v===null?START_WALLET:Number.isFinite(Number(v))?Math.max(0,Math.min(Number.MAX_SAFE_INTEGER,Math.floor(Number(v)))):START_WALLET;
// Keys from before the project was renamed. They are only read, never written,
// so progress saved under the previous name survives. See docs/specs/0003.
const LEGACY_SAVE_KEY='game-love-progress-v1';
const LEGACY_MEMORY_KEY='game-love-memory-001';
// Spec 0125: when each memory was unlocked. Saves from before it have no dates, and none is made up for them.
const cleanDates=value=>value&&typeof value==='object'&&!Array.isArray(value)?
  Object.fromEntries(Object.entries(value).filter(([,at])=>typeof at==='string'&&!Number.isNaN(Date.parse(at)))):{};
const cleanIds=value=>Array.isArray(value)?[...new Set(value.filter(item=>typeof item==='string'&&item))]:[];

function readSave(storage) {
  for(const key of [SAVE_KEY,LEGACY_SAVE_KEY]){
    try {
      const raw=storage?.getItem(key),parsed=JSON.parse(raw||'null');
      if(parsed&&typeof parsed==='object')return {saved:parsed,serialized:key===SAVE_KEY?raw:undefined};
    }catch{}
  }
  return {saved:undefined,serialized:undefined};
}

export function createGameState(storage) {
  const {saved,serialized:loaded}=readSave(storage);
  let serialized=loaded;
  const state={
    discoveredMemories:cleanIds(saved?.discoveredMemories),
    unlockedMemories:cleanIds(saved?.unlockedMemories),
    memoryDates:cleanDates(saved?.memoryDates),
    inventory:Array.isArray(saved?.inventory)?saved.inventory.filter(v=>typeof v==='string'&&v):[],
    wallet:cleanWallet(saved?.wallet),
    achievements:saved?.achievements&&typeof saved.achievements==='object'&&!Array.isArray(saved.achievements)?{...saved.achievements}:{},
    progress:saved?.progress && typeof saved.progress==='object' && !Array.isArray(saved.progress)?saved.progress:{},
  };
  try {
    if(storage?.getItem(LEGACY_MEMORY_KEY)==='unlocked' && !state.unlockedMemories.includes(MEMORY_ID))
      state.unlockedMemories.push(MEMORY_ID);
  }catch{}
  state.discoveredMemories=cleanIds([...state.discoveredMemories,...state.unlockedMemories]);

  function save(){
    try{
      const next=JSON.stringify({version:SAVE_VERSION,...state});
      if(next!==serialized){storage?.setItem(SAVE_KEY,next);serialized=next;}
    }catch{}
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
  // The bag (spec 0074): one id per piece; every change is saved.
  const addItem=(id,n=1)=>{const ok=bagAdd(state.inventory,id,n);if(ok)save();return ok;};
  const removeItem=(id,n=1)=>{const ok=bagRemove(state.inventory,id,n);if(ok)save();return ok;};
  const itemCount=id=>countOf(state.inventory,id);
  return {state,save,discoverMemory,unlockMemory,markArrival,hasArrived,addItem,removeItem,itemCount};
}
