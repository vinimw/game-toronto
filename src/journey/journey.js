// Spec 0126: the journey of this browser: its name, its code and how its save travels between the browser and the cloud.
// The browser's save always opens the game; the cloud is compared with it by `revision`, never by date.
import {clearSave,readSave,writeSave,LEGACY_MEMORY_KEY} from '../game-state.js';
import {savedCharacterChoice,saveCharacterChoice,clearCharacterChoice} from '../characters/selection-store.js';
import {DEFAULT_CHARACTER_ID} from '../characters/registry.js';
import {createCloud} from './cloud.js';
import {cloudConfig} from './firebase-config.js';
import {cleanName,createCode,parseCode} from './journey-code.js';
import {economySnapshot,hasProgress,mergeSaves} from './merge-saves.js';
import {playerStats} from './player-stats.js';
import {memories} from '../memories.js';

export const JOURNEY_KEY='toronto-live-journey-v1';
export const SAVE_GENERATION_KEY='toronto-live-save-generation-v1';
export function advanceSaveGeneration(storage){
  storage.setItem(SAVE_GENERATION_KEY,createCode());
}

function bindSaveStorage(storage){
  let generation=storage.getItem(SAVE_GENERATION_KEY);
  const current=()=>storage.getItem(SAVE_GENERATION_KEY)===generation;
  const requireCurrent=()=>{if(!current())throw new Error('This journey changed in another tab. Reload to continue.');};
  return {
    current,requireCurrent,volatile:storage.volatile,
    advance(){requireCurrent();advanceSaveGeneration(storage);generation=storage.getItem(SAVE_GENERATION_KEY);},
    getItem:key=>storage.getItem(key),
    setItem(key,value){requireCurrent();storage.setItem(key,value);},
    removeItem(key){requireCurrent();storage.removeItem?.(key);},
  };
}

// localStorage, or a stand-in for this visit when the browser blocks it (the cloud still works).
export function usableStorage(get=()=>localStorage){
  try{
    const storage=get(),probe='toronto-live-probe';
    storage.setItem(probe,'1');storage.removeItem(probe);
    return storage;
  }catch{
    const values=new Map();
    return {volatile:true,getItem:key=>values.get(key)??null,setItem:(key,value)=>{values.set(key,String(value));},removeItem:key=>{values.delete(key);}};
  }
}
function fingerprint(save,character){
  // The game clock (spec 0153) moves all the time; it leaves with the next real change, not on its own.
  const {savedAt,...content}=save??{};if(content.progress?.clock)content.progress={...content.progress,clock:undefined};
  const text=character+JSON.stringify(content);
  let a=2166136261,b=5381;
  for(let i=0;i<text.length;i++){const c=text.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b,33)^c;}
  return (a>>>0).toString(36)+'-'+(b>>>0).toString(36)+'-'+text.length;
}

export function createJourney({storage:browserStorage,cloud=null,newCode=createCode}){
  const storage=bindSaveStorage(browserStorage);
  let meta=load(),running=null,again=null,savedAt=null,pendingWrite=null;
  // While the game runs, its live state is the save (attach); before that, what the browser stored.
  let live=null;

  function load(){
    let saved=null;
    try{saved=JSON.parse(storage.getItem(JOURNEY_KEY)||'null');}catch{}
    const name=cleanName(saved?.name);
    return name?{name,code:parseCode(saved.code),revision:Number.isSafeInteger(saved.revision)&&saved.revision>0?saved.revision:0,
      economyBase:saved.economyBase??null,synced:typeof saved.synced==='string'?saved.synced:null,...(saved.fresh?{fresh:true}:{})}:null;
  }
  const keep=next=>{storage.setItem(JOURNEY_KEY,JSON.stringify(next));meta=next;};
  const local=()=>live?live.read():readSave(storage).saved??null;
  const character=()=>savedCharacterChoice(storage)??DEFAULT_CHARACTER_ID;
  function take(save,from){
    if(live)live.replace(save);else if(!writeSave(storage,save))throw Error('Could not save in this browser.');
    if(from)saveCharacterChoice(storage,from);
  }

  // One conversation with the cloud: send what changed here, or bring what changed there. Returns 'saved', 'updated' (this device
  // now holds progress made on another one), 'same' or 'off'; throws when the cloud cannot be reached.
  async function exchange({pull=false,keepalive=false,acceptPull=()=>true}){
    storage.requireCurrent();
    if(!cloud||!meta?.code)return 'off';
    let updated=false;
    for(let attempt=0;attempt<4;attempt++){
      const save=local()??{version:3},print=fingerprint(save,character()),dirty=print!==meta.synced;
      if(!pull&&!dirty)return updated?'updated':'same';
      if(!pull){
        const revision=meta.revision+1;
        const sent={code:meta.code,revision,print,economyBase:economySnapshot(save)};
        let written;
        try{written=await cloud.write(meta.code,{name:meta.name,character:character(),save,stats:playerStats(save,memories),revision},{keepalive});}
        catch(error){pendingWrite=sent;throw error;}
        if(written){
          pendingWrite=null;
          keep({...meta,revision,synced:print,economyBase:economySnapshot(save)});savedAt=Date.now();
          return updated?'updated':'saved';
        }
      }
      const remote=await cloud.read(meta.code);
      storage.requireCurrent();
      if(pull&&!acceptPull())return 'same';
      if(!remote){
        if(!pull&&meta.revision===0)throw new Error('Journey write refused.');
        keep({...meta,revision:0,synced:null}); // no longer there: this device writes it again
      }else if(remote.revision!==meta.revision){
        const mine=local(),changed=mine&&fingerprint(mine,character())!==meta.synced;
        const alreadySaved=changed&&fingerprint(remote.save,remote.character)===fingerprint(mine,character());
        const acknowledged=pendingWrite?.code===meta.code&&pendingWrite.revision===remote.revision&&
          pendingWrite.print===fingerprint(remote.save,remote.character);
        const economyBase=acknowledged?pendingWrite.economyBase:meta.economyBase;
        pendingWrite=null;
        const joined=changed&&!alreadySaved?mergeSaves(mine,remote.save,{prefer:live?'local':undefined,economyBase}):remote.save;
        take(joined,!changed||(!live&&(remote.save.savedAt??0)>(mine.savedAt??0))?remote.character:null);
        // Only what the cloud really holds counts as synced; a joined save goes out on the next turn of the loop.
        keep({...meta,name:cleanName(remote.name)||meta.name,revision:remote.revision,economyBase:economySnapshot(remote.save),synced:changed&&!alreadySaved?null:fingerprint(local(),character())});
        updated=true;
      }else if(!pull)throw new Error('Journey write refused.'); // same revision and still refused: not a conflict
      pull=false;
    }
    throw new Error('Journey is busy on another device.');
  }
  // One at a time; a request made meanwhile runs right after.
  function sync(options={}){
    if(running)return again??=running.catch(()=>{}).then(()=>{again=null;return sync(options);});
    running=exchange(options).finally(()=>{running=null;});
    return running;
  }

  return {
    get name(){return meta?.name??null;},
    get code(){return meta?.code??null;},
    get fresh(){return Boolean(meta?.fresh);},
    markStarted(){if(meta?.fresh){const {fresh,...rest}=meta;keep(rest);}},
    get savedAt(){return savedAt;}, // the last time the cloud took a save, in this visit
    online:Boolean(cloud),storage,sync,isCurrent:storage.current,
    hasProgress:()=>hasProgress(local()),
    stats:()=>playerStats(local(),memories),
    attach(state){live=state;},
    // A named journey made before the cloud existed gets its code here.
    ensureCode(){if(cloud&&meta&&!meta.code)keep({...meta,code:newCode(),revision:0,synced:null});return meta?.code??null;},
    // Spec 0243: a new name always begins clean; a named predecessor stays under its own code.
    async start(text){
      const name=cleanName(text);
      // A code typed in the name field continues its journey instead of starting an empty one called "3452-NJ94-N4P5".
      if(cloud&&parseCode(name)){
        const opened=await this.adopt(name);
        if(opened.ok||/[\d-]/.test(name))return {...opened,continued:opened.ok}; // twelve plain letters may still be a name
      }
      if(!name)return {ok:false,message:'Write a name to begin.'};
      if(meta){
        const left=await leave();if(!left.ok)return left;
      }
      storage.advance();
      if(!clearSave(storage))return {ok:false,message:'Could not reset the save in this browser.'};
      if(live)live.replace(readSave(storage).saved);clearCharacterChoice(storage);
      keep({name,code:cloud?newCode():null,revision:0,synced:null,fresh:true});
      return {ok:true};
    },
    // Opens on this device the journey of a code.
    async adopt(text){
      const code=parseCode(text);
      if(!code)return {ok:false,message:'That code is not complete. It has 12 letters and numbers.'};
      if(!cloud)return {ok:false,message:'Codes are not available here.'};
      if(code===meta?.code){
        try{await sync({pull:true});return {ok:true};}catch{return {ok:false,message:'Could not reach your journey. Check your connection and try again.'};}
      }
      let remote;
      try{remote=await cloud.read(code);}catch{return {ok:false,message:'Could not reach your journey. Check your connection and try again.'};}
      if(!remote)return {ok:false,message:'No journey has this code. Check each letter and number.'};
      if(meta){const left=await leave();if(!left.ok)return left;}
      storage.advance();
      take(remote.save,null);storage.removeItem(LEGACY_MEMORY_KEY);clearCharacterChoice(storage);
      if(remote.character)saveCharacterChoice(storage,remote.character);
      keep({name:cleanName(remote.name)||'Traveller',code,revision:remote.revision,economyBase:economySnapshot(remote.save),synced:fingerprint(local(),character())});
      return {ok:true};
    },
  };
  // Before another journey takes this browser, the current one must be complete in the cloud.
  async function leave(){
    if(!cloud)return {ok:false,message:'This journey is saved only in this browser, so it cannot be replaced here.'};
    if(!meta.code)keep({...meta,code:newCode(),revision:0,synced:null});
    try{await sync();return {ok:true};}
    catch{return {ok:false,message:'Your current journey is not saved online yet. Check your connection and try again.'};}
  }
}

let shared=null;
// The one journey of the page, shared by the entry screen and the game.
export function pageJourney(){
  if(!shared){
    const config=cloudConfig(import.meta.env,location.hostname);
    shared=createJourney({storage:usableStorage(),cloud:config&&createCloud(config)});
    shared.ensureCode();
  }
  return shared;
}
