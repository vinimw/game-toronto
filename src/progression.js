// Spec 0106 (V17): the progression engine. Memories and achievements are data (id, trigger, prerequisites); a deterministic
// evaluator turns typed game events into one-time unlocks. No DOM, no renderer: the views (album, toasts) read the saved state.
//
// Events (from the economy, the map and the interactions):
//   {type:'arrival', id}                                  a place reached on foot (progress.arrivals)
//   {type:'interaction', objectId}                        a deliberate use of an object (a free action)
//   {type:'purchase', transactionId, locationId, productId, status:'committed'}   a committed payment (immediate consumption included)
//   {type:'item', action:'possess'|'consume', itemId}     an item gained, or a stored one used
//   {type:'memory', id}                                   another memory was unlocked (prerequisite chains)
// A trigger names exactly what it needs; a purchase trigger needs BOTH the establishment/location id and the product id.
export const TRIGGER_TYPES=Object.freeze(['arrival','interaction','purchase','item','memory']);
const REQUIRED={arrival:['id'],interaction:['objectId'],purchase:['locationId','productId'],item:['itemId','action'],memory:['id']};
const SEEN_LIMIT=120;

export function validateTrigger(trigger){
  if(!trigger||typeof trigger!=='object')return 'missing trigger';
  const need=REQUIRED[trigger.type];
  if(!need)return `unknown trigger type "${trigger.type}"`;
  for(const key of need)if(typeof trigger[key]!=='string'||!trigger[key])return `${trigger.type} trigger needs "${key}"`;
  if(trigger.type==='item'&&!['possess','consume'].includes(trigger.action))return 'item trigger action must be possess or consume';
  return null;
}
// Returns a list of problems (empty when the data is fine). Memories may have no trigger (the old proximity memory keeps its own flow).
export function validateDefinitions({memories=[],achievements=[]}){
  const problems=[],ids=new Set();
  for(const [kind,list] of [['memory',memories],['achievement',achievements]]){
    for(const def of list){
      if(!def.id||typeof def.id!=='string'){problems.push(`${kind} without an id`);continue;}
      if(ids.has(kind+':'+def.id))problems.push(`duplicate ${kind} id ${def.id}`);
      ids.add(kind+':'+def.id);
      if(kind==='achievement'){
        if(!def.name||!def.description)problems.push(`achievement ${def.id} needs an English name and description`);
        const bad=validateTrigger(def.trigger);if(bad)problems.push(`achievement ${def.id}: ${bad}`);
      }else if(def.trigger){const bad=validateTrigger(def.trigger);if(bad)problems.push(`memory ${def.id}: ${bad}`);}
    }
  }
  const memoryIds=new Set(memories.map(m=>m.id));
  for(const m of memories)for(const r of m.requires??[])if(!memoryIds.has(r))problems.push(`memory ${m.id} requires unknown memory ${r}`);
  return problems;
}

// Exact match of one trigger against one event.
export function matches(trigger,event){
  if(!trigger||!event)return false;
  switch(trigger.type){
    case 'arrival':return event.type==='arrival'&&event.id===trigger.id;
    case 'interaction':return event.type==='interaction'&&event.objectId===trigger.objectId;
    case 'purchase':return event.type==='purchase'&&event.status==='committed'&&event.locationId===trigger.locationId&&event.productId===trigger.productId;
    case 'item':return event.type==='item'&&event.itemId===trigger.itemId&&event.action===trigger.action;
    case 'memory':return event.type==='memory'&&event.id===trigger.id;
    default:return false;
  }
}

export function createProgression(gs,{memories=[],achievements=[],now=()=>new Date().toISOString()}={}){
  const state=gs.state;
  const unlocked=id=>state.unlockedMemories.includes(id);
  const seenList=()=>{const p=state.progress;if(!Array.isArray(p.seenEvents))p.seenEvents=[];return p.seenEvents;};
  const prerequisitesMet=def=>(def.requires??[]).every(unlocked);

  // Handles one event; returns what it newly unlocked. Safe to call again with the same event: nothing happens twice.
  function handle(event){
    const out={memories:[],achievements:[]};
    if(!event||typeof event!=='object')return out;
    // An uncommitted or failed purchase never unlocks anything.
    if(event.type==='purchase'&&event.status!=='committed')return out;
    const eventKey=event.transactionId&&event.type==='purchase'?event.transactionId:null;
    if(eventKey){
      const seen=seenList();
      if(seen.includes(eventKey))return out;
      seen.push(eventKey);while(seen.length>SEEN_LIMIT)seen.shift();
    }
    const queue=[event];
    for(let i=0;i<queue.length&&i<20;i++){
      const current=queue[i];
      for(const def of memories){
        if(!def.trigger||unlocked(def.id)||!matches(def.trigger,current)||!prerequisitesMet(def))continue;
        if(gs.unlockMemory(def.id)){out.memories.push(def);queue.push({type:'memory',id:def.id});}
      }
      for(const def of achievements){
        if(state.achievements[def.id]||!matches(def.trigger,current))continue;
        state.achievements[def.id]={at:now(),eventId:current.transactionId??null};
        out.achievements.push(def);
      }
    }
    if(out.memories.length||out.achievements.length||eventKey)gs.save();
    return out;
  }
  const hasAchievement=id=>Boolean(state.achievements[id]);
  return {handle,hasAchievement,unlocked};
}

const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// The achievements list under the album: locked ones keep their name hidden until unlocked.
export function achievementsMarkup(achievements,state){
  if(!achievements.length)return '<h3 class="album-section">Achievements</h3><p class="memory-copy album-empty">No achievements yet. They unlock from specific things you do in the world.</p>';
  const rows=achievements.map(a=>{
    const done=Boolean(state.achievements?.[a.id]);
    return `<li><div class="album-entry${done?'':' album-locked'}" data-achievement="${esc(a.id)}"><span class="album-entry-icon" aria-hidden="true">${done?'★':'☆'}</span>`+
      `<span><b>${done?esc(a.name):'Locked achievement'}</b><small>${done?esc(a.description):'Keep exploring to unlock it.'}${a.synthetic&&done?' · synthetic demo':''}</small></span></div></li>`;
  }).join('');
  return `<h3 class="album-section">Achievements</h3><ul class="memory-album">${rows}</ul>`;
}
