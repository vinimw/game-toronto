// Spec 0196: the traffic lights of the whole map. Pure (no three.js), tested in Node.
// One OSM `highway=traffic_signals` node (or a few of them, one per crosswalk) is one crossing. A crossing has two groups of approaches: group 0 runs
// along its main street (the `axis`), group 1 across it. They share one cycle, group 0 first:
//   group 0 green · amber · all red · group 1 green · amber · all red
// Each crossing has its own cycle length and its own offset, so a street of lights is never in step. Cars (src/ambient-sim.js, src/toronto-traffic.js),
// the signal heads of the streets (src/signal-lenses.js) and later the buses all read the same clock and the same answer: `lightAt`.
// ILLUSTRATIVE timing: OSM says where a signal is, not how it is timed.
export const AMBER=3,CLEAR=2;
export const GREEN_A=[14,24],GREEN_B=[9,16]; // seconds: the main street gets the longer green; nobody waits more than ~35 s at a red (spec 0203, rev. 2)
const CLUSTER=26,NEAR_CELL=64;

// Where the crossings are in the world clock, one for the whole game. `signalTime.value` is shared with the shader of the heads (src/signal-lenses.js).
export const signalTime={value:0};
export const signalNow=()=>signalTime.value;
export const tickSignals=dt=>{if(dt>0)signalTime.value+=dt;};

const hash=(x,z,k)=>{
  let h=(Math.imul(Math.round(x*.5),374761393)+Math.imul(Math.round(z*.5),668265263)+Math.imul(k+1,2246822519))|0;
  h=Math.imul(h^(h>>>13),1274126177);h^=h>>>16;
  return (h>>>0)/4294967296;
};
const RANK={primary:4,secondary:3,tertiary:2,residential:1,unclassified:1};

// A crossing with fixed timing: the cycle starts with group 0's green at `offset` seconds before the clock's zero.
export function timingOf(x,z,rank=1){
  const bonus=rank>=3?4:rank===2?2:0;
  const gA=Math.round(GREEN_A[0]+hash(x,z,0)*(GREEN_A[1]-GREEN_A[0])+bonus),gB=Math.round(GREEN_B[0]+hash(x,z,1)*(GREEN_B[1]-GREEN_B[0]));
  const period=gA+gB+2*(AMBER+CLEAR);
  return {gA,gB,amber:AMBER,clear:CLEAR,period,offset:Math.round(hash(x,z,2)*period*10)/10};
}
// Crossings whose timing is fixed by an earlier spec: Yonge St and Sheppard Ave (spec 0109), where the scripted cars of both streets read the same cycle.
const FIXED=[{x:4355,z:-12152,reach:42,axis:[0,1],timing:{gA:18,gB:18,amber:3,clear:3,period:48,offset:0}}];

// State of one group of a crossing at time `t`: 'green' | 'amber' | 'red', and the seconds left until it changes.
export function groupState(timing,group,t=signalTime.value){
  const {gA,gB,amber,clear,period,offset}=timing,half=gA+amber+clear;
  const s=(((t+offset)%period)+period)%period;
  const [green,start]=group===0?[gA,0]:[gB,half],k=s-start;
  if(k>=0&&k<green)return {light:'green',left:green-k};
  if(k>=green&&k<green+amber)return {light:'amber',left:green+amber-k};
  // red: until the group's green comes round again
  const toGreen=((start-s)%period+period)%period;
  return {light:'red',left:toGreen||period};
}
// Both groups at once: ['green', 'red'] in the order of the groups.
export const lightsAt=(timing,t=signalTime.value)=>[groupState(timing,0,t).light,groupState(timing,1,t).light];

// `points`: [[x, z]] of the signal nodes. `roadsNear(x, z, r)`: the car roads of the map around a point ({highway, points}), to find the main street.
export function createSignals(points,{roadsNear=()=>[]}={}){
  // Single-link clustering on a grid: signal nodes closer than CLUSTER metres are the same crossing.
  const sorted=[...points].sort((a,b)=>a[0]-b[0]||a[1]-b[1]),cells=new Map(),crossings=[];
  const cellOf=(x,z)=>Math.floor(x/NEAR_CELL)+','+Math.floor(z/NEAR_CELL);
  const owner=new Map();
  const join=(a,b)=>{while(owner.get(a)!==a)a=owner.get(a);while(owner.get(b)!==b)b=owner.get(b);if(a!==b)owner.set(b,a);};
  sorted.forEach((p,i)=>{
    owner.set(i,i);
    const cx=Math.floor(p[0]/NEAR_CELL),cz=Math.floor(p[1]/NEAR_CELL);
    for(let i2=-1;i2<=1;i2++)for(let j=-1;j<=1;j++)for(const k of cells.get((cx+i2)+','+(cz+j))??[])
      if(Math.hypot(sorted[k][0]-p[0],sorted[k][1]-p[1])<CLUSTER)join(k,i);
    const key=cellOf(p[0],p[1]);if(!cells.has(key))cells.set(key,[]);cells.get(key).push(i);
  });
  const groups=new Map();
  sorted.forEach((p,i)=>{let r=i;while(owner.get(r)!==r)r=owner.get(r);if(!groups.has(r))groups.set(r,[]);groups.get(r).push(p);});
  for(const members of groups.values()){
    const x=members.reduce((s,p)=>s+p[0],0)/members.length,z=members.reduce((s,p)=>s+p[1],0)/members.length;
    // `reach`: how far from its centre a street still belongs to it. A crossing of two divided avenues is 40 m across: the carriageways lie 10 to 20 m from the middle.
    const reach=Math.max(20,Math.max(...members.map(p=>Math.hypot(p[0]-x,p[1]-z)))+12);
    crossings.push({id:crossings.length,x,z,nodes:members.length,reach,axis:null,rank:0,timing:null});
  }
  const grid=new Map();
  for(const c of crossings){const k=cellOf(c.x,c.z);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(c);}
  // The main street of a crossing (its axis) is the biggest street that passes within 30 m of its centre; worked out the first time it is needed.
  const resolve=c=>{
    if(c.timing)return c;
    let axis=null,rank=0,best=Infinity;
    for(const road of roadsNear(c.x,c.z,40)){
      const r=RANK[road.highway]??0;
      if(!r)continue;
      for(let i=1;i<road.points.length;i++){
        const a=road.points[i-1],b=road.points[i],vx=b[0]-a[0],vz=b[1]-a[1],l2=vx*vx+vz*vz;if(l2<.01)continue;
        const t=Math.max(0,Math.min(1,((c.x-a[0])*vx+(c.z-a[1])*vz)/l2)),d=Math.hypot(a[0]+vx*t-c.x,a[1]+vz*t-c.z);
        if(d>30)continue;
        if(r>rank||r===rank&&d<best){rank=r;best=d;const l=Math.sqrt(l2);axis=[vx/l,vz/l];}
      }
    }
    const fixed=FIXED.find(f=>Math.hypot(f.x-c.x,f.z-c.z)<f.reach);
    c.axis=fixed?.axis??axis??[0,1];c.rank=rank;c.timing=fixed?.timing??timingOf(c.x,c.z,rank);
    return c;
  };
  const near=(x,z,radius)=>{
    const r=Math.ceil(radius/NEAR_CELL),cx=Math.floor(x/NEAR_CELL),cz=Math.floor(z/NEAR_CELL);let best=null,bestD=radius;
    for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)for(const c of grid.get((cx+i)+','+(cz+j))??[]){
      const d=Math.hypot(c.x-x,c.z-z);if(d<bestD){bestD=d;best=c;}
    }
    return best?resolve(best):null;
  };
  // The crossing a point on a street belongs to: the one whose `reach` (plus `slack`) covers it, the nearest centre first.
  const covering=(x,z,slack=0)=>{
    const r=Math.ceil((40+slack)/NEAR_CELL),cx=Math.floor(x/NEAR_CELL),cz=Math.floor(z/NEAR_CELL);let best=null,bestD=Infinity;
    for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)for(const c of grid.get((cx+i)+','+(cz+j))??[]){
      const d=Math.hypot(c.x-x,c.z-z);if(d<c.reach+slack&&d<bestD){bestD=d;best=c;}
    }
    return best?resolve(best):null;
  };
  return {
    crossings,
    near,
    covering,
    // Group of an approach that runs along (dx, dz): 0 along the main street, 1 across it.
    groupOf(c,dx,dz){resolve(c);const l=Math.hypot(dx,dz)||1;return Math.abs(dx*c.axis[0]+dz*c.axis[1])/l>=.7071?0:1;},
    // The light a driver sees at crossing `c` coming along (dx, dz), at time `t` (default: the game clock).
    lightAt(c,dx,dz,t=signalTime.value){resolve(c);return groupState(c.timing,this.groupOf(c,dx,dz),t);},
    resolve,
  };
}

// The crossings of the loaded game: one registry for the cars, the heads and whoever needs a light (a bus), installed when the map is loaded.
let registry=createSignals([]);
export const installSignals=(points,options)=>{registry=createSignals(points,options);return registry;};
export const signals=()=>registry;
// The light at a place for a vehicle heading (dx, dz): {light, left, crossing} of the nearest crossing within `radius` m, or null when there is none.
// This is the call for a vehicle that is not part of the ambient flow: it takes the crossing's own light and says how long it lasts.
export function lightNear(x,z,dx,dz,{radius=30,t=signalTime.value}={}){
  const c=registry.near(x,z,radius);
  return c?{...registry.lightAt(c,dx,dz,t),crossing:c}:null;
}
