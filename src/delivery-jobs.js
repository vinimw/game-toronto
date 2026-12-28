// Spec 0106 (V18): delivery jobs. Fixed job-giver points offer a parcel to a rotating receiver at most 1,000 m away on foot;
// one job at a time; delivering pays exactly once (+$10); cancelling pays nothing and gives the offers back at once.
// Pure state machine over a game state and the economy (economy.js): no DOM, no scene. Saved in `progress.jobs`:
//   {status:'idle'|'active', seed, counter, completed, cancelled, active:{id,giverId,receiverId,metres,reward,item,acceptedAt}|null,
//    offers:{[giverId]:{receiverId,metres}}, last:{[giverId]:receiverId}, receipts:{[jobId]:{...}}}
import {JOB_POINTS,MAX_JOB_METRES,MIN_JOB_METRES,pointById} from './job-points.js';
import {JOB_ROUTES} from './job-routes.js';
import {PRICES} from './economy.js';
import {DELIVERY_STORIES,storyById} from './delivery-stories.js';
import {PARCEL,canAdd,addItem,removeItem,countOf} from './inventory.js';

export const JOB_FAILURE=Object.freeze({
  active:{code:'job-active',message:'You already have a delivery job. Finish or cancel it in Objectives.'},
  noOffer:{code:'no-offer',message:'There is no work here right now.'},
  full:{code:'inventory-full',message:'Your bag is full. Free a slot to take this parcel.'},
  wrongPlace:{code:'wrong-receiver',message:'This is not where the parcel goes.'},
  noCargo:{code:'no-cargo',message:'You do not have the parcel.'},
  none:{code:'no-job',message:'You have no delivery job.'},
  stale:{code:'stale',message:'That did not work.'},
});
const fail=f=>({ok:false,...f});

function mulberry32(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};}
const hash=text=>{let h=2166136261;for(const c of text)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;};

// `positions`: {[pointId]:[x,z]} of the points that exist and can be walked to right now; a point missing from it is out of play
// (never offered, never a receiver), so no job is impossible. `random`: seed source for the first run (inject in tests).
export function createJobs(gs,economy,{positions={},points=JOB_POINTS,routes=JOB_ROUTES,random=Math.random,now=()=>new Date().toISOString(),
  maxMetres=MAX_JOB_METRES,minMetres=MIN_JOB_METRES}={}){
  const state=gs.state;
  const jobs=()=>{
    const p=state.progress;
    if(!p.jobs||typeof p.jobs!=='object'||Array.isArray(p.jobs))p.jobs={};
    const j=p.jobs;
    j.status=j.status==='active'&&j.active?'active':'idle';
    if(!Number.isSafeInteger(j.seed))j.seed=Math.floor(random()*2**31);
    for(const key of ['counter','completed','cancelled'])if(!Number.isSafeInteger(j[key])||j[key]<0)j[key]=0;
    for(const key of ['offers','last','receipts'])if(!j[key]||typeof j[key]!=='object'||Array.isArray(j[key]))j[key]={};
    if(!j.active)j.active=null;
    return j;
  };
  const point=id=>points.find(p=>p.id===id)??null;
  const available=id=>Boolean(point(id)&&positions[id]);
  const active=()=>jobs().active;

  // Receivers a giver may send a parcel to: in play, another point, a real walking route within [min, max] metres.
  function eligible(giverId){
    if(!available(giverId))return [];
    const row=routes[giverId]??{};
    return points.filter(p=>p.id!==giverId&&available(p.id)&&Number.isFinite(row[p.id])&&row[p.id]<=maxMetres&&row[p.id]>=minMetres)
      .map(p=>({receiverId:p.id,metres:row[p.id]})).sort((a,b)=>a.receiverId<b.receiverId?-1:1);
  }
  // The offer of a giver: saved once chosen, so a reload never rerolls it; it rotates when a job ends.
  function offerFor(giverId){
    const j=jobs();
    if(j.active||!point(giverId)?.giver)return null;
    const saved=j.offers[giverId];
    if(saved&&available(saved.receiverId)&&eligible(giverId).some(e=>e.receiverId===saved.receiverId)){
      if(!storyById(saved.storyId)){saved.storyId=pickStory(giverId);gs.save();} // an offer saved before the stories existed
      return describe(giverId,saved);
    }
    delete j.offers[giverId];
    const list=eligible(giverId);if(!list.length)return null;
    const pool=list.length>1?list.filter(e=>e.receiverId!==j.last[giverId]):list; // no immediate identical repeat when there is a choice
    const pick=pool[Math.floor(mulberry32(j.seed^hash(giverId)^Math.imul(j.counter,2654435761))()*pool.length)];
    j.offers[giverId]={receiverId:pick.receiverId,metres:pick.metres,storyId:pickStory(giverId)};
    gs.save();
    return describe(giverId,j.offers[giverId]);
  }
  // The story is chosen like the receiver: from the save's seed, so a reload never rerolls it, and never the one just done at this giver.
  function pickStory(giverId){
    const j=jobs(),lastStory=j.lastStory?.[giverId];
    const pool=DELIVERY_STORIES.length>1?DELIVERY_STORIES.filter(x=>x.id!==lastStory):DELIVERY_STORIES;
    return pool[Math.floor(mulberry32(j.seed^hash('story:'+giverId)^Math.imul(j.counter,2246822519))()*pool.length)].id;
  }
  function describe(giverId,{receiverId,metres,storyId}){
    const story=storyById(storyId);
    const to=point(receiverId);
    return {giverId,receiverId,metres,reward:story?.reward??PRICES.delivery,item:PARCEL,itemName:story?.item??'Parcel',storyId,receiverName:to.name,district:to.district,
      title:story?.title??`Parcel for ${to.name}`,request:story?.request??`Take this small parcel to ${to.name} in ${to.district}. It is about ${Math.round(metres/10)*10} m on foot.`};
  }
  // Markers: while a job is active no other offer shows anywhere; the receiver does. Idle: every giver that has work.
  function markers(){
    const job=active();
    if(job)return available(job.receiverId)?[{kind:'receiver',pointId:job.receiverId,at:positions[job.receiverId],name:point(job.receiverId).name}]:[];
    return points.filter(p=>p.giver&&offerFor(p.id)).map(p=>({kind:'giver',pointId:p.id,at:positions[p.id],name:p.name}));
  }

  const snapshot=()=>structuredClone({wallet:state.wallet,inventory:state.inventory,progress:state.progress});
  function restore(before){state.wallet=before.wallet;state.inventory.splice(0,state.inventory.length,...before.inventory);state.progress=before.progress;}

  function accept(giverId){
    const j=jobs();
    if(j.active)return fail(JOB_FAILURE.active);
    const offer=offerFor(giverId);
    if(!offer)return fail(JOB_FAILURE.noOffer);
    if(!canAdd(state.inventory,PARCEL))return fail(JOB_FAILURE.full);
    const before=snapshot();
    try{
      j.counter+=1;
      const job={id:`job-${j.counter}`,giverId,receiverId:offer.receiverId,metres:offer.metres,reward:offer.reward,item:PARCEL,storyId:offer.storyId,acceptedAt:now()};
      if(!addItem(state.inventory,PARCEL))throw new Error('no room for the parcel');
      j.active=job;j.status='active';j.offers={};
      gs.save();
      return {ok:true,job,message:`Job accepted: ${offer.title}`};
    }catch(error){restore(before);console.error('Job acceptance rolled back:',error);return fail(JOB_FAILURE.stale);}
  }
  // Delivering: the right receiver, the matching parcel, one payment. A replay, a stale event or a wrong place never pays.
  function deliver(pointId){
    const j=jobs(),job=j.active;
    if(!job)return fail(JOB_FAILURE.none);
    if(pointId!==job.receiverId)return fail(JOB_FAILURE.wrongPlace);
    if(countOf(state.inventory,PARCEL)<1)return fail(JOB_FAILURE.noCargo);
    if(j.receipts[job.id])return fail(JOB_FAILURE.stale);
    const before=snapshot();
    try{
      removeItem(state.inventory,PARCEL,1);
      const paid=economy.credit(job.reward,{eventId:`${job.id}:reward`,reason:'delivery'});
      if(!paid.ok)throw new Error('payment refused: '+paid.code);
      j.receipts[job.id]={transaction:`${job.id}:reward`,amount:job.reward,receiverId:job.receiverId,at:now()};
      j.last[job.giverId]=job.receiverId;
      if(!j.lastStory||typeof j.lastStory!=='object')j.lastStory={};
      if(job.storyId)j.lastStory[job.giverId]=job.storyId;
      j.completed+=1;j.active=null;j.status='idle';j.offers={};
      gs.save();
      return {ok:true,job,message:`Delivery completed. +$${job.reward}`,response:storyById(job.storyId)?.response??null,balance:state.wallet};
    }catch(error){restore(before);console.error('Delivery rolled back:',error);return fail(JOB_FAILURE.stale);}
  }
  // Cancelling (after the player confirms): only this job's parcel goes, nothing is paid, no fee, no cooldown.
  function cancel(){
    const j=jobs(),job=j.active;
    if(!job)return fail(JOB_FAILURE.none);
    removeItem(state.inventory,PARCEL,countOf(state.inventory,PARCEL));
    j.last[job.giverId]=job.receiverId;
    j.cancelled+=1;j.active=null;j.status='idle';j.offers={};
    gs.save();
    return {ok:true,job,message:'Job cancelled. No payment, no penalty.'};
  }
  // On load and on every scene: make the saved job, the parcel and the points agree, never paying or duplicating anything.
  function reconcile(){
    const j=jobs(),job=j.active;let notice=null;
    if(job&&!(point(job.giverId)&&point(job.receiverId))){ // an anchor that no longer exists: end it quietly
      removeItem(state.inventory,PARCEL,countOf(state.inventory,PARCEL));j.active=null;j.status='idle';j.offers={};notice='Your delivery job is no longer available.';
    }else if(job){
      const have=countOf(state.inventory,PARCEL);
      if(have>1)removeItem(state.inventory,PARCEL,have-1);
      else if(have===0){
        if(addItem(state.inventory,PARCEL))notice='Your parcel was restored.';
        else{j.active=null;j.status='idle';j.offers={};notice='Your delivery job ended: there was no room for the parcel.';}
      }
    }else if(countOf(state.inventory,PARCEL)>0){ // a parcel without a job is not worth anything
      removeItem(state.inventory,PARCEL,countOf(state.inventory,PARCEL));
    }
    gs.save();return notice;
  }
  // Where the job points on the map: the receiver as a navigation target of the existing map and route planner.
  function target(){
    const job=active();if(!job||!available(job.receiverId))return null;
    const to=point(job.receiverId),at=positions[job.receiverId];
    return {id:'job:'+job.id,name:`${to.name} (delivery)`,full:to.name,destination:at,entrance:at,job:true};
  }
  const summary=()=>{
    const job=active();if(!job)return null;
    const to=point(job.receiverId);
    const story=storyById(job.storyId);
    return {...job,title:story?.title??`Parcel for ${to?.name??job.receiverId}`,itemName:story?.item??'Parcel',receiverName:to?.name??job.receiverId,district:to?.district??'',
      request:story?.request??`Take this small parcel to ${to?.name??job.receiverId}${to?.district?' in '+to.district:''}.`};
  };
  return {active,summary,offerFor,eligible,markers,accept,deliver,cancel,reconcile,target,positions};
}
