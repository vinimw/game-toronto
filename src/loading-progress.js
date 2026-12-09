// Real loading progress. Phases advance only when work is measured: bytes read
// from the network or cache, sectors mounted, programs compiled. Nothing here
// animates on a timer.
export const LOADING_PHASES=[
  {id:'download',label:'Baixando arquivos',weight:.46},
  {id:'build',label:'Montando o mundo',weight:.14},
  {id:'arrival',label:'Preparando os arredores',weight:.2},
  {id:'compile',label:'Compilando gráficos',weight:.12},
  {id:'frame',label:'Primeiro quadro',weight:.08},
];

const SLOW_BYTES_PER_SECOND=150*1024;
const SPEED_WINDOW_MS=4000;

export function formatBytes(bytes){
  if(!Number.isFinite(bytes)||bytes<=0)return '0 KiB';
  if(bytes<1024*1024)return Math.max(1,Math.round(bytes/1024)).toLocaleString('pt-BR')+' KiB';
  return (bytes/1024/1024).toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})+' MiB';
}

export function formatEta(seconds){
  if(!Number.isFinite(seconds)||seconds<0)return '';
  if(seconds<1.5)return 'quase pronto';
  if(seconds<60)return 'cerca de '+Math.round(seconds)+' s';
  const minutes=Math.floor(seconds/60),rest=Math.round(seconds%60);
  return 'cerca de '+minutes+' min'+(rest?' '+rest+' s':'');
}

// `navigator.connection` is not available everywhere; absent means "unknown".
export function connectionHint(connection=globalThis.navigator?.connection){
  const type=connection?.effectiveType;
  return {
    saveData:Boolean(connection?.saveData),
    slow:['slow-2g','2g','3g'].includes(type),
    verySlow:['slow-2g','2g'].includes(type),
    type:type??null,
  };
}

export class LoadingProgress{
  constructor({phases=LOADING_PHASES,now=()=>performance.now(),minEtaMs=2000,slowAfterMs=3000,hint=connectionHint}={}){
    Object.assign(this,{definitions:phases,now,minEtaMs,slowAfterMs,hint});
    this.listeners=new Set();
    this.reset();
  }

  reset(){
    this.phases=new Map(this.definitions.map(definition=>[definition.id,
      {...definition,total:0,done:0,started:false,complete:false,detail:'',startedAt:null,completedAt:null}]));
    this.maxFraction=0;
    this.finished=false;
    this.error=null;
    this.samples=[];
    this.networkBytes=0;
    this.startedAt=this.now();
    this.emit();
  }

  phase(id){
    const phase=this.phases.get(id);
    if(!phase)throw new Error('Fase de carregamento desconhecida: '+id);
    return phase;
  }

  begin(id,{total,detail}={}){
    const phase=this.phase(id);
    phase.startedAt??=this.now()-this.startedAt;
    phase.started=true;phase.complete=false;
    if(Number.isFinite(total))phase.total=Math.max(phase.total,total);
    if(detail!==undefined)phase.detail=detail;
    this.error=null;
    this.emit();
  }

  addTotal(id,units){
    const phase=this.phase(id);
    phase.started=true;
    phase.complete=false;
    phase.total+=units;
    this.emit();
  }

  // `units` may be negative to undo bytes counted by a failed attempt.
  advance(id,units,{network=false,detail}={}){
    const phase=this.phase(id);
    phase.started=true;
    phase.done=Math.max(0,phase.done+units);
    if(phase.total<phase.done)phase.total=phase.done;
    if(detail!==undefined)phase.detail=detail;
    if(network&&units>0){
      this.networkBytes+=units;
      const now=this.now();
      this.samples.push([now,units]);
      while(this.samples.length&&now-this.samples[0][0]>SPEED_WINDOW_MS)this.samples.shift();
    }
    this.emit();
  }

  complete(id){
    const phase=this.phase(id);
    phase.startedAt??=this.now()-this.startedAt;
    phase.completedAt=this.now()-this.startedAt;
    phase.started=true;phase.complete=true;
    phase.done=phase.total=Math.max(phase.total,phase.done);
    this.emit();
  }

  // Milliseconds since reset, for diagnostics and the review/export tooling.
  timings(){
    return Object.fromEntries([...this.phases.values()].map(({id,startedAt,completedAt})=>
      [id,{startMs:startedAt===null?null:Math.round(startedAt),endMs:completedAt===null?null:Math.round(completedAt)}]));
  }

  fail(error){
    this.error=error;
    this.emit();
  }

  finish(){
    for(const phase of this.phases.values()){phase.started=true;phase.complete=true;phase.done=phase.total=Math.max(phase.total,phase.done);}
    this.finished=true;
    this.emit();
  }

  subscribe(listener){
    this.listeners.add(listener);
    return ()=>this.listeners.delete(listener);
  }

  emit(){
    if(!this.listeners.size)return;
    const snapshot=this.snapshot();
    for(const listener of this.listeners)listener(snapshot);
  }

  speed(){
    const now=this.now();
    const recent=this.samples.filter(([time])=>now-time<=SPEED_WINDOW_MS);
    if(recent.length<2)return 0;
    const span=Math.max(now-recent[0][0],250);
    // The first sample only marks the start of the window.
    return recent.slice(1).reduce((sum,[,bytes])=>sum+bytes,0)/(span/1000);
  }

  snapshot(){
    const phases=[...this.phases.values()];
    let weighted=0,weights=0;
    for(const phase of phases){
      weights+=phase.weight;
      weighted+=phase.weight*(phase.complete?1:phase.total>0?Math.min(1,phase.done/phase.total):0);
    }
    const raw=weights?weighted/weights:0;
    // Totals can grow while loading (a sector discovers more work); the bar must not go back.
    this.maxFraction=this.finished?1:Math.min(.995,Math.max(this.maxFraction,raw));
    const current=phases.find(phase=>phase.started&&!phase.complete)??phases.find(phase=>!phase.complete)??phases.at(-1);
    const download=this.phases.get('download')??{total:0,done:0};
    const elapsed=this.now()-this.startedAt;
    const speed=this.speed();
    const remainingBytes=Math.max(0,download.total-download.done);
    const hint=this.hint();
    return {
      fraction:this.maxFraction,
      percent:Math.floor(this.maxFraction*100),
      phaseId:current.id,
      label:current.label,
      detail:current.detail,
      bytesDone:download.done,
      bytesTotal:download.total,
      networkBytes:this.networkBytes,
      speed,
      etaSeconds:remainingBytes>0&&speed>0&&elapsed>=this.minEtaMs?remainingBytes/speed:null,
      slow:Boolean(hint.slow||(remainingBytes>1024*1024&&elapsed>=this.slowAfterMs&&speed>0&&speed<SLOW_BYTES_PER_SECOND)),
      saveData:hint.saveData,
      finished:this.finished,
      error:this.error,
    };
  }
}
