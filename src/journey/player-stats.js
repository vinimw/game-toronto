// Spec 0126: what a journey amounts to, in plain numbers: shown to the player and stored beside the save, where a dashboard can read
// them without knowing the save. Everything comes from the save itself, so there is nothing else to keep in step. Pure.
export const ACTIVITY_LIMIT=20;

const plain=value=>value&&typeof value==='object'&&!Array.isArray(value)?value:{};
const count=value=>Number.isSafeInteger(value)&&value>0?value:0;
const time=value=>{const at=typeof value==='string'?Date.parse(value):Number(value);return Number.isFinite(at)&&at>0?at:null;};

export function memoryProgress(save,memories){
  const found=memories.filter(memory=>save?.unlockedMemories?.includes(memory.id)).length,total=memories.length;
  return {found,total,percent:total?Math.floor(found/total*100):0};
}
// The latest things done, newest first: {type,id,at,amount?}. `id` is the memory, place, achievement, product or receiver.
export function recentActivities(save,limit=ACTIVITY_LIMIT){
  const progress=plain(save?.progress),list=[];
  const add=(type,id,at,amount)=>{at=time(at);if(at!==null&&id)list.push({type,id:String(id),at,...(amount===undefined?{}:{amount})});};
  for(const [id,at] of Object.entries(plain(save?.memoryDates)))add('memory',id,at);
  for(const [id,entry] of Object.entries(plain(save?.achievements)))add('achievement',id,entry?.at);
  for(const [id,entry] of Object.entries(plain(progress.arrivals)))add('place',id,entry?.firstArrivedAt);
  for(const entry of Object.values(plain(plain(progress.jobs).receipts)))add('job',entry?.receiverId,entry?.at,count(entry?.amount));
  for(const entry of Object.values(plain(plain(progress.economy).receipts)))
    if(entry?.kind==='purchase')add('purchase',entry.productId,entry.at,count(entry.amount));
  return list.sort((a,b)=>b.at-a.at).slice(0,limit);
}
export function playerStats(save,memories){
  const progress=plain(save?.progress),memory=memoryProgress(save,memories);
  return {memoriesFound:memory.found,memoriesTotal:memory.total,memoriesPercent:memory.percent,
    placesFound:Object.keys(plain(progress.arrivals)).length,jobsDone:count(plain(progress.jobs).completed),money:count(save?.wallet),
    playSeconds:count(progress.playSeconds),lastPlayedAt:time(save?.savedAt),activities:recentActivities(save)};
}
