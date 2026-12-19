// Spec 0074 (V8): the ferry's transportation state, apart from the route (ferry-route.js), the
// vessel's drawing (ferry-vessel.js) and the camera/player (main.js, through `effects`).
//
// idle → selecting → boarding → travelling → arriving → disembarking → completed → idle
//                 ↘ error (recovered to a valid terminal position, then idle)
//
// One controller serves every route: a route is data ({id, path, seconds, from, to}); adding a
// destination never touches this file. Every effect is injected, so the machine is tested alone.
import {easeTravel,pathLength,samplePath} from './ferry-route.js';

export const FERRY_STATES=Object.freeze({idle:'idle',selecting:'selecting',boarding:'boarding',travelling:'travelling',
  arriving:'arriving',disembarking:'disembarking',completed:'completed',error:'error'});
const S=FERRY_STATES;
export const PRELOAD_AT=.55;      // progress at which the destination starts loading
export const MAX_STEP=.1;         // a long frame never makes the boat jump

export function createFerryTransport({effects,seconds=45}={}){
  let state=S.idle,route=null,terminal=null,progress=0,elapsed=0,hidden=false,preload=null,skipping=false,error=null,length=0;
  const listeners=new Set();
  const set=next=>{if(next===state)return;state=next;for(const l of listeners)l(state,snapshot());};
  const snapshot=()=>({state,routeId:route?.id??null,terminalId:terminal?.id??null,progress,skipping,hidden,error:error?.message??null});
  const busy=()=>state!==S.idle&&state!==S.selecting&&state!==S.completed;

  async function recover(reason){
    error=reason instanceof Error?reason:new Error(String(reason));
    set(S.error);
    try{await effects.recover?.({route,terminal,error});}catch(e){console.error('Ferry recovery failed:',e);}
    route=null;progress=0;preload=null;skipping=false;
    set(S.idle);
  }
  const pose=()=>{
    const t=easeTravel(progress),sample=samplePath(route.path,t*length);
    effects.pose?.({...sample,progress,route});
    return sample;
  };
  async function arrive(){
    if(state!==S.travelling)return;
    set(S.arriving);
    try{
      progress=1;pose();
      await (preload??=Promise.resolve(effects.preload?.(route)));
      await effects.dock?.(route);
      set(S.disembarking);
      await effects.disembark?.(route);
      set(S.completed);
      effects.done?.(route);
    }catch(e){await recover(e);}
  }

  return {
    get state(){return state;},get progress(){return progress;},get route(){return route;},snapshot,
    subscribe(l){listeners.add(l);return()=>listeners.delete(l);},
    isBusy:busy,
    open(from){
      if(busy())return false;
      terminal=from;route=null;error=null;set(S.selecting);return true;
    },
    close(){if(state!==S.selecting&&state!==S.completed)return false;terminal=null;set(S.idle);return true;},
    // Boards and starts the crossing. Refused while anything else is running (duplicate interaction).
    async start(next){
      if(state!==S.selecting&&state!==S.idle&&state!==S.completed)return {ok:false,reason:'busy'};
      if(!next?.path||next.path.length<2||next.enabled===false)return {ok:false,reason:next?.reason||'unavailable'};
      route=next;length=pathLength(next.path);progress=0;elapsed=0;preload=null;skipping=false;error=null;
      set(S.boarding);
      try{
        await effects.board?.(route);
        if(state!==S.boarding)return {ok:false,reason:'interrupted'};
        set(S.travelling);pose();
        return {ok:true};
      }catch(e){await recover(e);return {ok:false,reason:'error'};}
    },
    // Called every frame; the boat only moves while the page is visible.
    tick(dt){
      if(state!==S.travelling||hidden||!route)return;
      dt=Math.min(Math.max(dt,0),MAX_STEP);elapsed+=dt;
      const total=route.seconds??seconds;
      progress=Math.min(1,progress+dt/total*(skipping?8:1));
      if(progress>=PRELOAD_AT&&!preload)preload=Promise.resolve(effects.preload?.(route)).catch(e=>{throw e;});
      pose();
      if(progress>=1)void arrive();
    },
    // Skip: finish the crossing safely — the destination is still loaded before anyone steps off.
    skip(){
      if(state!==S.travelling)return false;
      skipping=true;preload??=Promise.resolve(effects.preload?.(route));
      return true;
    },
    setHidden(value){hidden=Boolean(value);effects.visibility?.(hidden);},
    recover,
    acknowledge(){if(state===S.completed){route=null;terminal=null;progress=0;set(S.idle);}},
  };
}
