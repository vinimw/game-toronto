// Spec 0072: the waterfront's geometry rules, free of rendering: where the lake is, which decks
// and knolls are walked on, and how high they stand. Local metres (x east, z south).
import {nearSegment,pointInPolygon} from './geo.js';
import {dockPiers} from './centre-island.js';

export const WATERFRONT_DATA='data/toronto-waterfront.json';
export const ZERO_PIER_HALF=1.6;

const bounds=ring=>ring.reduce((b,[x,z])=>[Math.min(b[0],x),Math.min(b[1],z),Math.max(b[2],x),Math.max(b[3],z)],[Infinity,Infinity,-Infinity,-Infinity]);
const inside=(p,ring,b)=>p[0]>=b[0]&&p[0]<=b[2]&&p[1]>=b[1]&&p[1]<=b[3]&&pointInPolygon(p,ring);
export const edgeDistance=(p,ring)=>{let d=Infinity;for(let i=0;i<ring.length;i++)d=Math.min(d,nearSegment(p,ring[i],ring[(i+1)%ring.length]));return d;};

// Spec 0177: the west shore made the lake outline 1200 points long and the ground asks about every vertex of an 8 m grid, so the outline
// is indexed in bands of `BAND` metres along z: a point only meets the edges whose z range touches its band.
const BAND=32;
function bandIndex(ring){
  const bands=new Map(),n=ring.length;
  for(let i=0;i<n;i++){
    const a=ring[i],b=ring[(i+1)%n];
    for(let k=Math.floor(Math.min(a[1],b[1])/BAND);k<=Math.floor(Math.max(a[1],b[1])/BAND);k++){const list=bands.get(k);if(list)list.push(i);else bands.set(k,[i]);}
  }
  return (x,z)=>{
    const list=bands.get(Math.floor(z/BAND));if(!list)return false;
    let inside=false;
    for(const i of list){
      const a=ring[i],b=ring[(i+1)%n];
      if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;
    }
    return inside;
  };
}
// The line cut into runs of 24 segments, each with its box, so a far run is skipped whole.
function runsOf(line,closed=false){
  const runs=[],n=line.length+(closed?1:0);
  for(let i=1;i<n;i+=24){
    const pts=[];for(let k=i-1;k<=Math.min(i+24-1,n-1);k++)pts.push(line[k%line.length]);
    runs.push({pts,box:bounds(pts)});
  }
  return runs;
}

// The lake: `contains` is the water polygon; `shoreDistance` the distance to the mapped shore way.
export function createWater(data,zeroMeters){
  const ring=data.water,shore=data.shore,box=bounds(ring),north=Math.min(...shore.map(p=>p[1]));
  // Spec 0074 (V8): islands are holes in the lake; their outline is a shore too.
  const islands=(data.islands??[]).map(points=>({points,box:bounds(points),inside:bandIndex(points)}));
  const lake=bandIndex(ring);
  const runs=[...runsOf(shore),...islands.flatMap(i=>runsOf(i.points))];
  return {
    level:data.waterLevelMeters-zeroMeters,ring,shore,north,islands:islands.map(i=>i.points),
    // Spec 0177: the lake outline reaches the west shore (`westShore`, x from `x0` to `x1`); there the land is never under the lake level.
    westShore:data.westShore??null,
    contains:(x,z)=>z>north&&x>=box[0]&&x<=box[2]&&z>=box[1]&&z<=box[3]&&lake(x,z)&&!islands.some(i=>x>=i.box[0]&&x<=i.box[2]&&z>=i.box[1]&&z<=i.box[3]&&i.inside(x,z)),
    shoreDistance(x,z,limit=Infinity){
      let d=limit;
      for(const {pts,box:b} of runs){
        if(b[0]-d>x||b[2]+d<x||b[1]-d>z||b[3]+d<z)continue;
        for(let i=1;i<pts.length;i++){
          const a=pts[i-1],c=pts[i];
          if(Math.min(a[0],c[0])-d>x||Math.max(a[0],c[0])+d<x||Math.min(a[1],c[1])-d>z||Math.max(a[1],c[1])+d<z)continue;
          d=Math.min(d,nearSegment([x,z],a,c));
        }
      }
      return d;
    },
  };
}

// The frame of a waterside deck: s runs along its long side (0–1), t from land (0) to water (1).
export function deckFrame(ring,water){
  const pts=ring.length>1&&ring[0][0]===ring.at(-1)[0]&&ring[0][1]===ring.at(-1)[1]?ring.slice(0,-1):ring;
  let best=null;
  for(let i=0;i<pts.length;i++)for(let j=i+1;j<pts.length;j++){
    const d=Math.hypot(pts[j][0]-pts[i][0],pts[j][1]-pts[i][1]);if(!best||d>best.d)best={d,a:pts[i],b:pts[j]};
  }
  let u=[(best.b[0]-best.a[0])/best.d,(best.b[1]-best.a[1])/best.d];
  if(u[0]<0)u=[-u[0],-u[1]];
  let n=[-u[1],u[0]];if(n[1]<0)n=[-n[0],-n[1]]; // the lake is to the south
  const S=p=>p[0]*u[0]+p[1]*u[1],T=p=>p[0]*n[0]+p[1]*n[1];
  const s=pts.map(S),t=pts.map(T),s0=Math.min(...s),s1=Math.max(...s),t0=Math.min(...t),t1=Math.max(...t);
  return {u,n,length:s1-s0,width:t1-t0,st:(x,z)=>[(S([x,z])-s0)/(s1-s0||1),(T([x,z])-t0)/(t1-t0||1)]};
}

// WaveDeck humps. Simcoe's 2.6 m crest is documented; the others and every profile are ESTIMATED.
export const WAVES={simcoe:{heights:[2.6,1.5,2]},spadina:{heights:[1,1.2,.8]},rees:{heights:[.9,.6]}};
export function waveLift(id,s,t){
  const wave=WAVES[id];if(!wave||s<=0||s>=1)return 0;
  const k=wave.heights.length,i=Math.min(k-1,Math.floor(s*k)),across=Math.max(0,Math.min(1,t));
  return wave.heights[i]*Math.sin(Math.PI*(s*k-i))**2*across**1.3;
}
// The Rees deck is mapped as its footway: the deck spans `REES_WIDTH` toward the slip (10.7 m in
// Waterfront Toronto's fact sheet).
export const REES_WIDTH=10.7;
export const deckRing=deck=>deck.line?[...deck.points,...[...deck.points].reverse().map(([x,z])=>[x,z+REES_WIDTH])]:deck.points;

// A public pier mapped as a line (or a thin outline).
function pierRing(pier){
  if(pier.closed)return pier.points;
  const left=[],right=[];
  pier.points.forEach((p,i)=>{
    const a=pier.points[Math.max(0,i-1)],b=pier.points[Math.min(pier.points.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
    const n=[-(b[1]-a[1])/l*ZERO_PIER_HALF,(b[0]-a[0])/l*ZERO_PIER_HALF];
    left.push([p[0]+n[0],p[1]+n[1]]);right.push([p[0]-n[0],p[1]-n[1]]);
  });
  return [...left,...right.reverse()];
}

// A mapped footbridge over a slip (OSM bridge=yes), 1.8 m to each side of its line and reaching
// 1.5 m onto each bank, straight from one bank's height to the other's.
export const BRIDGE_HALF=1.8;
const overWater=(points,water)=>points.some((b,i)=>{if(!i)return false;const a=points[i-1];
  return [0,.25,.5,.75,1].some(t=>water.contains(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t));});
function bridge(path,ground){
  const points=path.points.map(p=>[...p]);
  for(const [end,next] of [[0,1],[points.length-1,points.length-2]]){
    const a=points[end],b=points[next],l=Math.hypot(a[0]-b[0],a[1]-b[1])||1;
    points[end]=[a[0]+(a[0]-b[0])/l*1.5,a[1]+(a[1]-b[1])/l*1.5];
  }
  const side=sign=>points.map((p,i)=>{const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
    return [p[0]-(b[1]-a[1])/l*BRIDGE_HALF*sign,p[1]+(b[0]-a[0])/l*BRIDGE_HALF*sign];});
  const left=side(1),right=side(-1);
  const first=points[0],last=points.at(-1),y0=ground(...first)+.06,y1=ground(...last)+.06;
  const dx=last[0]-first[0],dz=last[1]-first[1],square=dx*dx+dz*dz||1;
  return {kind:'bridge',id:'bridge:'+path.osmId,left,right,ring:[...left,...[...right].reverse()],
    height:(x,z)=>y0+(y1-y0)*Math.max(0,Math.min(1,((x-first[0])*dx+(z-first[1])*dz)/square))};
}

// HTO's knolls: the mapped lawns rise from their edges. Height and slope are ESTIMATED.
export const KNOLL_HEIGHT=.8;
export const knollLift=(distance)=>KNOLL_HEIGHT*Math.sin(Math.min(1,distance/5)*Math.PI/2);

// Every surface that stands above the ground: `height(x,z)` is where the feet go, or null.
export function createSurfaces(data,ground,water){
  const list=[];
  for(const deck of data.decks??[]){
    const ring=deckRing(deck),frame=deckFrame(ring,water);
    list.push({kind:'deck',id:deck.id,name:deck.name,ring,frame,height:(x,z)=>{const [s,t]=frame.st(x,z);return ground(x,z)+.04+waveLift(deck.id,s,t);}});
  }
  // Spec 0074: the ferry docks' piers (the island's and the mainland berth's) are public piers too.
  for(const pier of [...(data.piers??[]),...dockPiers(data,(x,z)=>water.contains(x,z))]){
    if(!pier.walkable)continue;
    const ring=pierRing(pier);
    // Level with the quay at its landward end (a dock's pier names its root).
    const land=pier.root??ring.reduce((a,b)=>b[1]<a[1]?b:a),top=ground(...land)+.05;
    list.push({kind:'pier',id:'pier:'+pier.osmId,name:pier.name,ring,top,height:()=>top});
  }
  for(const path of [...data.paths??[],...data.cycleways??[],...data.island?.bridges??[],...Object.values(data.destinations??{}).flatMap(d=>d.bridges??[])]) // spec 0075/0076: the islands' footbridges too
    if(path.bridge&&overWater(path.points,water))list.push(bridge(path,ground));
  for(const lawn of data.lawns??[]){
    const ring=lawn.points.slice(0,-1);
    list.push({kind:'knoll',id:'knoll:'+lawn.osmId,ring,height:(x,z)=>ground(x,z)+knollLift(edgeDistance([x,z],ring))});
  }
  for(const s of list)s.bounds=bounds(s.ring);
  const at=(x,z)=>{for(const s of list)if(inside([x,z],s.ring,s.bounds))return s;return null;};
  return {
    list,at,
    height(x,z){const s=at(x,z);return s?s.height(x,z):null;},
    // Over the lake she may stand only on a deck or a public pier.
    blocked(x,z){if(!water.contains(x,z))return false;const s=at(x,z);return !s||s.kind==='knoll';},
  };
}
