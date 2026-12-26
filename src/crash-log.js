// Spec 0149: a trace that survives the page being killed. When iOS Safari ends a page for memory, no JavaScript error fires, so each step
// is written to localStorage as it happens. On the next open, if the last run ended while loading, the trace is offered for copying.
// Only step names, ids, sizes and counters go in: no memory texts, no access code, nothing leaves the device.
const KEY='toronto-live-trace-v1',PREVIOUS='toronto-live-trace-previous-v1',MAX=120;
const store=()=>{try{return globalThis.localStorage??null;}catch{return null;}};
const read=key=>{try{return JSON.parse(store()?.getItem(key)||'null');}catch{return null;}};
const write=(key,value)=>{try{store()?.setItem(key,JSON.stringify(value));}catch{/* full or private mode: the trace stays in memory */}};
const now=()=>Math.round(globalThis.performance?.now?.()??0);

let probe=()=>null;
const run={
  at:new Date().toISOString(),loading:false,
  device:globalThis.navigator?`${navigator.userAgent} · ${globalThis.screen?.width}x${globalThis.screen?.height}@${globalThis.devicePixelRatio}`:'headless',
  entries:[],
};

// What the previous visit left behind, taken before this one overwrites it.
const before=read(KEY);
if(before?.loading)write(PREVIOUS,before);

export const setProbe=fn=>{probe=fn;};
export function mark(step,detail=''){
  if(step.startsWith('sector:')&&!run.loading)return; // streaming while playing would only churn the storage
  const stats=(()=>{try{return probe();}catch{return null;}})();
  const heap=globalThis.performance?.memory?.usedJSHeapSize;
  run.entries.push([now(),step,String(detail).slice(0,160),stats,heap?Math.round(heap/1048576):undefined]);
  if(run.entries.length>MAX)run.entries.splice(0,run.entries.length-MAX);
  write(KEY,run);
}
// `loading` is true from the moment a loading screen opens until it closes; a run that ends with it true was cut short.
export function setLoading(on,label=''){run.loading=on;mark(on?'loading:start':'loading:end',label);}

const format=trace=>{
  const rows=trace.entries.map(([ms,step,detail,stats,heap])=>
    `${String(ms).padStart(7)} ms  ${step}${detail?' · '+detail:''}${stats?'  [geo '+stats.geometries+' tex '+stats.textures+' prog '+stats.programs+' tri '+stats.triangles+']':''}${heap?' heap '+heap+'MB':''}`);
  return `Toronto Live trace · ${trace.at}\n${trace.device}\nEnded while loading: ${trace.loading?'yes':'no'}\n\n${rows.join('\n')}`;
};
export const traceText=(trace=run)=>format(trace);

if(globalThis.addEventListener){
  addEventListener('error',event=>mark('error',event.message));
  addEventListener('unhandledrejection',event=>mark('rejection',event.reason?.message??event.reason));
  document.addEventListener?.('visibilitychange',()=>mark(document.hidden?'page:hidden':'page:visible'));
  // A reload, a closed tab or another link is the page leaving on purpose (`persisted` false): not a crash. A phone sending the page to
  // the background keeps it (`persisted` true) or sends no event at all, and a memory kill sends none, so those still count.
  addEventListener('pagehide',event=>{if(!event.persisted)run.loading=false;mark(event.persisted?'page:hide':'page:unload');});
  addEventListener('pageshow',event=>{if(event.persisted)mark('page:restored');});
}

// A small overlay with the previous trace, selectable and copyable. Shown after a cut-short run, or always with ?log=1.
export function showPreviousTrace(){
  const wanted=new URLSearchParams(location.search).get('log')==='1';
  const trace=read(PREVIOUS)??(wanted?before:null);
  if(!trace)return;
  const box=document.createElement('div');
  box.setAttribute('role','dialog');box.setAttribute('aria-label','Diagnostic log');
  box.style.cssText='position:fixed;inset:0;z-index:99999;background:#10151cf2;color:#e8eef5;display:flex;flex-direction:column;gap:8px;padding:12px;font:13px system-ui';
  const title=document.createElement('strong');title.textContent='The game stopped last time while loading. Copy this log and send it so it can be fixed.';
  const area=document.createElement('textarea');
  area.readOnly=true;area.value=format(trace);area.style.cssText='flex:1;font:11px/1.35 ui-monospace,monospace;background:#0b0f14;color:#cfe3ff;border:1px solid #345;border-radius:6px;padding:8px';
  area.addEventListener('focus',()=>area.select());
  const row=document.createElement('div');row.style.cssText='display:flex;gap:8px';
  const button=(text,run)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.style.cssText='flex:1;padding:12px;font:inherit;border-radius:8px;border:0;background:#3b82f6;color:#fff';b.addEventListener('click',run);return b;};
  const copy=button('Copy log',async()=>{
    try{await navigator.clipboard.writeText(area.value);copy.textContent='Copied';}
    catch{area.focus();area.select();copy.textContent='Select and copy the text';}
  });
  const close=button('Close',()=>{try{store()?.removeItem(PREVIOUS);}catch{/* ignore */}box.remove();});
  close.style.background='#445';
  row.append(copy,close);box.append(title,area,row);document.body.append(box);
}
