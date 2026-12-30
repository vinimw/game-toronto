// Spec 0126: joins two saves of the same journey that grew apart on two devices. Nothing earned on either side is lost:
// discoveries add up and the current situation comes from the save being played.
// Wallet and bag are reconciled together against their last acknowledged cloud state.
import {PARCEL} from '../inventory.js';

const plain=value=>value&&typeof value==='object'&&!Array.isArray(value)?value:{};
const union=(a,b)=>[...new Set([...(Array.isArray(a)?a:[]),...(Array.isArray(b)?b:[])])];
const most=(a,b)=>Math.max(Number(a)||0,Number(b)||0);
const RECEIPT_LIMIT=200,SEEN_LIMIT=120; // as economy.js and progression.js

// Two records by id where the first date is the true one.
function earliest(a,b,dateOf){
  const out={...a};
  for(const [id,entry] of Object.entries(b))if(!(id in out)||String(dateOf(entry)??'~')<String(dateOf(out[id])??'~'))out[id]=entry;
  return out;
}
function joinEconomy(newest,other){
  const receipts={...plain(other.receipts),...plain(newest.receipts)};
  const order=union(other.order,newest.order).filter(id=>receipts[id]).sort((a,b)=>(receipts[a].at??0)-(receipts[b].at??0)).slice(-RECEIPT_LIMIT);
  return {...other,...newest,receipts:Object.fromEntries(order.map(id=>[id,receipts[id]])),order,seq:most(newest.seq,other.seq)};
}
function joinJobs(newest,other,paid){
  const jobs={...other,...newest,receipts:{...plain(other.receipts),...plain(newest.receipts)},last:{...plain(other.last),...plain(newest.last)}};
  for(const key of ['counter','completed','cancelled'])jobs[key]=most(newest[key],other[key]);
  // Both devices number their jobs, so the open one may carry the number of a job already paid on the other: it gets a new one.
  if(jobs.active&&(jobs.receipts[jobs.active.id]||paid[jobs.active.id+':reward'])){
    jobs.counter+=1;jobs.active={...jobs.active,id:'job-'+jobs.counter};
  }
  return jobs;
}

// Spec 0240: a city introduction never moves backwards when two devices synchronize.
function joinCityIntro(a,b){
  const valid=p=>p&&p.version===1&&['pending','active','completed'].includes(p.status);
  if(!valid(a))return valid(b)?b:undefined;if(!valid(b))return a;
  const score=p=>(p.status==='completed'?100:p.status==='active'?10:0)+(Number(p.step)||0)+({travel:.3,offer:.2,'ec-success':.1,outro:.2,finished:.3}[p.phase]??0);
  const best=score(a)>=score(b)?a:b;
  return {...best,giftGiven:Boolean(a.giftGiven||b.giftGiven),unlockedThrough:Math.max(a.unlockedThrough??0,b.unlockedThrough??0)};
}

export function economySnapshot(save){
  return {
    wallet:save?.wallet??10,
    inventory:(save?.inventory??[]).filter(id=>id!==PARCEL).toSorted(),
    ferryTicket:save?.progress?.ferryTicket??null,
  };
}

// If both devices changed the economy, retain the server's accepted wallet and bag as one unit.
// Older saves without a common baseline use the same rule until the first acknowledged sync.
function economySource(local,remote,base){
  const value=save=>JSON.stringify(economySnapshot(save));
  return base&&value(remote)===JSON.stringify(base)?local:remote;
}

// `prefer:'local'` keeps the situation of the game being played right now, whatever the clocks say.
export function mergeSaves(local,remote,{prefer,economyBase=null}={}){
  if(!local||!remote)return structuredClone(local??remote);
  const localWins=prefer==='local'||(local.savedAt??0)>=(remote.savedAt??0);
  const [newest,other]=(localWins?[local,remote]:[remote,local]).map(save=>structuredClone(save));
  const now=plain(newest.progress),before=plain(other.progress);
  const economy=economySource(local,remote,economyBase);
  const out={...other,...newest,
    discoveredMemories:union(newest.discoveredMemories,other.discoveredMemories),
    unlockedMemories:union(newest.unlockedMemories,other.unlockedMemories),
    achievements:earliest(plain(newest.achievements),plain(other.achievements),entry=>entry?.at),
    wallet:economySnapshot(economy).wallet,
    inventory:[...(economy.inventory??[]).filter(id=>id!==PARCEL),...(newest.inventory??[]).filter(id=>id===PARCEL)],
    progress:{...before,...now},
  };
  if(newest.memoryDates||other.memoryDates)out.memoryDates=earliest(plain(newest.memoryDates),plain(other.memoryDates),at=>at);
  for(const key of ['location','effects'])if(!(key in now))delete out.progress[key];
  // The ferry ticket status must describe the inventory chosen above.
  if(economy.progress?.ferryTicket)out.progress.ferryTicket=structuredClone(economy.progress.ferryTicket);
  else delete out.progress.ferryTicket;
  if(now.arrivals||before.arrivals)out.progress.arrivals=earliest(plain(now.arrivals),plain(before.arrivals),entry=>entry?.firstArrivedAt);
  if(now.playSeconds||before.playSeconds)out.progress.playSeconds=most(now.playSeconds,before.playSeconds);
  if(now.seenEvents||before.seenEvents)out.progress.seenEvents=union(before.seenEvents,now.seenEvents).slice(-SEEN_LIMIT);
  if(now.economy||before.economy)out.progress.economy=joinEconomy(plain(now.economy),plain(before.economy));
  if(now.jobs||before.jobs)out.progress.jobs=joinJobs(plain(now.jobs),plain(before.jobs),plain(out.progress.economy?.receipts));
  const cityIntro=joinCityIntro(now.cityIntro,before.cityIntro);if(cityIntro)out.progress.cityIntro=cityIntro;
  out.savedAt=most(newest.savedAt,other.savedAt);
  return out;
}

// Whether a save holds anything worth keeping (a first visit has only the starting wallet).
export const hasProgress=save=>Boolean(save&&(save.discoveredMemories?.length||save.unlockedMemories?.length||save.inventory?.length||
  Object.keys(plain(save.achievements)).length||Object.keys(plain(save.progress?.arrivals)).length||save.progress?.economy?.order?.length));
