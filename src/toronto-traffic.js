import * as THREE from 'three';
import {nearSegment,seeded} from './geo.js';
import {Batch,place} from './toronto-batch.js';
import {groundY} from './toronto-ground.js';
import {crossingLights} from './crossing-signals.js';
import {signals,signalNow} from './traffic-signals.js';
import {roadChains,sectionAt,isCarRoad,roadHalf,measure,at,project,roadSection} from './toronto-street-art.js';

// Cars of the Toronto scene (docs/specs/0017, iteration 2). Behaviour, not geography,
// so the traffic is illustrative: moving cars follow the lane centres the OSM tags give
// (outermost through lane of each direction on Bloor St W and High Park Ave, plus the two
// right turns between them, which cross no other traffic), keep a gap to the car ahead and
// stop for the avatar. Parked cars stand only where OSM says parking:lane=parallel.

const STEP=.5;
const resample=points=>{
  const cum=measure(points),out=[];
  for(let s=0;s<=cum.at(-1);s+=STEP){const p=at(points,cum,s);out.push([p.x,p.z]);}
  return out;
};
// Centre of the outermost lane of one direction (+1 along the chain, -1 against it),
// following the tapered edges so the path never jumps where the lane count changes.
const CAR_HALF=1.0;
function lanePath(chain,direction){
  const points=[];
  for(let s=0;s<=chain.length;s+=1){
    const x=sectionAt(chain,s),count=direction>0?x.forward:x.backward;
    if(!count)return null;
    // Spec 0119: a lane narrower than a car (the six lanes of the Prince Edward Viaduct) is centred where the car's body stays inside the edge.
    const offset=direction>0?x.rightEdge-Math.max(x.laneWidth/2,CAR_HALF):x.leftEdge+Math.max(x.laneWidth/2,CAR_HALF);
    const p=at(chain.points,chain.cum,s,offset);points.push([p.x,p.z]);
  }
  return direction>0?points:points.reverse();
}
const distanceTo=(p,line)=>{let best=Infinity;for(let i=1;i<line.length;i++)best=Math.min(best,nearSegment(p,line[i-1],line[i]));return best;};
// Joins `into` (cut before the crossing road) to `out` (taken after it) with a cubic curve.
function turn(into,intoChain,out,outChain){
  const clearOut=intoChain.pieces[0].section.half+1.5,clearIn=outChain.pieces[0].section.half+1.5;
  // The junction: the end of either street that touches the other one.
  const ends=[[intoChain.points[0],outChain],[intoChain.points.at(-1),outChain],[outChain.points[0],intoChain],[outChain.points.at(-1),intoChain]];
  const [junction]=ends.reduce((best,e)=>distanceTo(e[0],e[1].points)<distanceTo(best[0],best[1].points)?e:best);
  const nearest=line=>line.reduce((k,p,i)=>Math.hypot(p[0]-junction[0],p[1]-junction[1])<Math.hypot(line[k][0]-junction[0],line[k][1]-junction[1])?i:k,0);
  let a=nearest(into);while(a>1&&distanceTo(into[a],outChain.points)<clearIn)a--;
  let b=nearest(out);while(b<out.length-2&&distanceTo(out[b],intoChain.points)<clearOut)b++;
  const p0=into[a],p3=out[b];
  const d0=[p0[0]-into[a-1][0],p0[1]-into[a-1][1]],d3=[out[b+1][0]-p3[0],out[b+1][1]-p3[1]];
  const n0=Math.hypot(...d0),n3=Math.hypot(...d3),reach=Math.hypot(p3[0]-p0[0],p3[1]-p0[1])*.55;
  const p1=[p0[0]+d0[0]/n0*reach,p0[1]+d0[1]/n0*reach],p2=[p3[0]-d3[0]/n3*reach,p3[1]-d3[1]/n3*reach];
  const curve=[];
  for(let i=1;i<12;i++){
    const t=i/12,u=1-t;
    curve.push([0,1].map(k=>u*u*u*p0[k]+3*u*u*t*p1[k]+3*u*t*t*p2[k]+t*t*t*p3[k]));
  }
  const start=measure(into.slice(0,a+1)).at(-1),curveLength=measure([p0,...curve,p3]).at(-1);
  return {points:[...into.slice(0,a+1),...curve,...out.slice(b)],slow:[start-6,start+curveLength+2],merge:start+curveLength,right:d0[0]*d3[1]-d0[1]*d3[0]};
}
const route=(id,points,{slow=null,merge=null,mergeInto=null,speed=11}={})=>{
  const sampled=resample(points),cum=measure(sampled);
  return {id,points:sampled,cum,length:cum.at(-1),slow,merge,mergeInto,speed};
};

// Spec 0115: Bloor St beyond the scene's own box, from the west edge of the map to its east edge (`bloorDrives` of the overview file, clipped by
// sector), joined to the stretch inside it. It is one street to the cars, so Bloor St E takes the same name.
const BLOOR='Bloor Street West';
const BLOOR_SPACING=200; // metres between two cars going the same way: fewer than on Eglinton (115 m) and on Yonge (65 m)
const BLOOR_EVERY=[14,9]; // seconds between two entering at an end: the same spacing at 11 m/s
function wholeBloor(world,drives){
  const own=world.features.filter(f=>isCarRoad(f)&&f.tags.name===BLOOR);
  const rest=drives.map(d=>({kind:'path',osmId:d.osmId,tags:{...d.tags,name:BLOOR},points:d.points}));
  return roadChains({features:[...own,...rest]}).reduce((a,b)=>b.length>a.length?b:a);
}
export function trafficPlan(world){
  const chains=roadChains(world),drives=world.city?.overview?.bloorDrives??[];
  const bloor=drives.length?wholeBloor(world,drives):chains.find(c=>c.name===BLOOR),avenue=chains.find(c=>c.name==='High Park Avenue');
  const routes=[],sources=[];
  if(bloor){
    const west=lanePath(bloor,1),east=lanePath(bloor,-1);
    routes.push(route('bloor-a',west),route('bloor-b',east));
    const flow=drives.length?{spacing:BLOOR_SPACING,every:BLOOR_EVERY}:{};
    sources.push({routes:['bloor-a'],weights:[1],...flow},{routes:['bloor-b'],weights:[1],...flow});
    if(avenue){
      const down=lanePath(avenue,1),up=lanePath(avenue,-1);
      // The avenue ends at Bloor: of its lanes, the one leaving Bloor and the one reaching it.
      const end=avenue.points.at(-1),startsAtBloor=distanceTo(avenue.points[0],bloor.points)<distanceTo(end,bloor.points);
      const toBloor=startsAtBloor?up:down,fromBloor=startsAtBloor?down:up;
      // Right turns only: they cross no other lane.
      const options=[[west,'bloor-a'],[east,'bloor-b']];
      for(const [lane,id] of options){
        const leave=turn(lane,bloor,fromBloor,avenue);
        if(leave.right>0){routes.push(route(id+'-avenue',leave.points,{slow:leave.slow,speed:9.5}));sources.find(s=>s.routes[0]===id).routes.push(id+'-avenue');sources.find(s=>s.routes[0]===id).weights.push(.3);}
        const join=turn(toBloor,avenue,lane,bloor);
        if(join.right>0){routes.push(route('avenue-'+id,join.points,{slow:join.slow,merge:join.merge,mergeInto:id,speed:8.5}));sources.push({routes:['avenue-'+id],weights:[1]});}
      }
    }
  }
  return {routes,sources,parked:parkedCars(world,chains)};
}

// Spec 0072: cars on Queens Quay West. `drives` are its OSM ways: one-way carriageways keep their
// direction, two-way ways are driven both ways, on the right. One route per direction, the
// shortest way along them from one end of the street to the other.
export function quayTrafficPlan(drives,{lane=1.7}={}){
  const key=p=>Math.round(p[0])+','+Math.round(p[1]),edges=new Map(),nodes=new Map();
  const add=(points,offset)=>{
    const length=measure(points).at(-1),from=key(points[0]),to=key(points.at(-1));
    nodes.set(from,points[0]);nodes.set(to,points.at(-1));
    if(!edges.has(from))edges.set(from,[]);
    edges.get(from).push({to,length,offset,points});
  };
  for(const way of drives){
    add(way.points,way.oneway?0:lane);
    if(!way.oneway)add([...way.points].reverse(),lane);
  }
  const path=(from,to)=>{
    const best=new Map([[from,{length:0}]]),open=new Set([from]);
    while(open.size){
      const node=[...open].reduce((a,b)=>best.get(b).length<best.get(a).length?b:a);open.delete(node);
      for(const edge of edges.get(node)??[]){
        const length=best.get(node).length+edge.length;
        if(length<(best.get(edge.to)?.length??Infinity)){best.set(edge.to,{length,back:node,edge});open.add(edge.to);}
      }
    }
    const chain=[];for(let node=to;best.get(node)?.edge;node=best.get(node).back)chain.unshift(best.get(node).edge);
    return best.has(to)?chain:[];
  };
  // Offset to the right of travel (x east, z south: right of heading (dx, dz) is (-dz, dx)).
  const shifted=({points,offset})=>points.map((p,i)=>{
    const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
    return [p[0]-(b[1]-a[1])/l*offset,p[1]+(b[0]-a[0])/l*offset];
  });
  const byX=[...nodes.keys()].sort((a,b)=>nodes.get(a)[0]-nodes.get(b)[0]);
  const west=byX.filter(k=>nodes.get(k)[0]<nodes.get(byX[0])[0]+60),east=byX.at(-1);
  const routes=[];
  for(const [id,ends] of [['quay-east',west.map(k=>[k,east])],['quay-west',west.map(k=>[east,k])]]){
    const chain=ends.map(([a,b])=>path(a,b)).find(c=>c.length);
    if(!chain)continue;
    const points=chain.flatMap((edge,i)=>shifted(edge).slice(i?1:0));
    routes.push(route(id,points,{speed:9.5}));
  }
  return {routes,sources:routes.map(r=>({routes:[r.id],weights:[1]})),parked:[]};
}

// Spec 0096: a few cars on the finished avenues (Eglinton Ave W and E, src/street-tidy.js). `drives` are their two-way
// carriageways as the sectors clip them (overview file). The avenue runs west to east, so its pieces are put in order by x and
// joined (a short gap, such as a split carriageway, is bridged straight). Two routes each way, in the two through lanes of the
// painted 2+2 layout; the lateral offset is eased over 30 m where cycle tracks move the lanes. Cars do not stop at signals.
const SMOOTH=30;
export function avenueTrafficPlan(drives,{speed=11}={}){
  const routes=[],sources=[];
  const pieces=(drives??[]).filter(d=>d.points?.length>=2&&d.tags?.oneway!=='yes').map(d=>{
    const east=d.points.at(-1)[0]>=d.points[0][0],points=east?d.points:[...d.points].reverse(),x=roadSection({tags:d.tags});
    // Offsets right of eastbound and of westbound travel, for the inner (0) and outer (1) lane.
    const fwd=k=>x.centre+x.laneWidth*(k+.5),back=k=>x.centre-x.laneWidth*(k+.5);
    return {points,x0:points[0][0],east:k=>east?fwd(k):-back(k),west:k=>east?-back(k):fwd(k)};
  }).sort((a,b)=>a.x0-b.x0);
  if(!pieces.length)return {routes,sources,parked:[]};
  // `off(piece)` is the lane's offset right of eastbound travel (a westbound lane is on its left).
  const lane=(off,k)=>{
    const raw=[];
    for(const p of pieces){const o=off(p,k),cum=measure(p.points);
      for(let s=0;s<=cum.at(-1);s+=STEP){const q=at(p.points,cum,s);if(!raw.length||q.x>raw.at(-1).x+.05)raw.push({x:q.x,z:q.z,o});}}
    const n=Math.round(SMOOTH/STEP),m=Math.round(4/STEP);
    let sum=0,count=0;const win=(i,add)=>{if(i>=0&&i<raw.length){sum+=add*raw[i].o;count+=add;}};
    for(let i=-n;i<=n;i++)win(i,1);
    return raw.map((r,i)=>{
      if(i){win(i+n,1);win(i-n-1,-1);}
      const a=raw[Math.max(0,i-m)],b=raw[Math.min(raw.length-1,i+m)],l=Math.hypot(b.x-a.x,b.z-a.z)||1,o=sum/count;
      return [r.x-(b.z-a.z)/l*o,r.z+(b.x-a.x)/l*o];
    });
  };
  for(const k of [0,1]){
    routes.push(route(`avenue-east-${k}`,lane((p,k)=>p.east(k),k),{speed:speed-k*1.2}),
      route(`avenue-west-${k}`,lane((p,k)=>-p.west(k),k).reverse(),{speed:speed-k*1.2}));
  }
  sources.push({routes:['avenue-east-0','avenue-east-1'],weights:[1,1]},{routes:['avenue-west-0','avenue-west-1'],weights:[1,1]});
  return {routes,sources,parked:[],lanes:true};
}

// Spec 0099: cars on St Clair Ave, two lanes on each one-way carriageway beside the streetcar (`carriageways` of toronto-streetcar.json,
// both listed from west to east). They never share the track, so they need not know the streetcars.
export function splitAvenuePlan({east,west},{speed=11,lane=1.4}={}){
  const side=(points,offset)=>points.map((p,i)=>{const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
    return [p[0]-(b[1]-a[1])/l*offset,p[1]+(b[0]-a[0])/l*offset];});
  const routes=[['east',east],['west',[...(west??[])].reverse()]].filter(([,points])=>points?.length>1).flatMap(([id,points])=>[-1,1].map((k,i)=>route(`stclair-${id}-${i}`,side(points,k*lane),{speed:speed-i*1.2})));
  return {routes,sources:[...new Set(routes.map(r=>r.id.slice(0,-2)))].map(id=>({routes:[id+'-0',id+'-1'],weights:[1,1]})),parked:[],lanes:true};
}

// Spec 0109 (revisão 2): Yonge St and Sheppard Ave around their crossing. `drives` (overview file) mixes two-way ways and one-way carriageways, so
// each direction of each street is the shortest way along them, end to end; two lanes per direction, counted from the kerb (the turn lanes are on
// the other side). The lateral offset is eased over 30 m where the number of lanes changes. The two streets meet at one signalled crossing.
const CROSS_STREETS=[{id:'yonge',axis:1,names:['Yonge Street']},{id:'sheppard',axis:0,names:['Sheppard Avenue West','Sheppard Avenue East']}];
export function crossingTrafficPlan(drives,{speed=11,streets=CROSS_STREETS}={}){
  const routes=[],sources=[],key=p=>p.map(v=>Math.round(v*10)).join(',');
  for(const [phase,street] of streets.entries()){
    const edges=new Map(),nodes=new Map();
    for(const way of drives??[]){
      if(!street.names.includes(way.tags?.name))continue;
      const x=roadSection({tags:way.tags}),length=measure(way.points).at(-1);
      const add=(points,offset)=>{const from=key(points[0]),to=key(points.at(-1));nodes.set(from,points[0]);nodes.set(to,points.at(-1));
        if(!edges.has(from))edges.set(from,[]);edges.get(from).push({to,length,points,offset});};
      // OSM counts up to seven lanes in ten metres of asphalt: the cars keep two lanes they fit in, on their own side of the painted centre line.
      const wide=room=>Math.min(room/2,Math.max(CAR_LANE,Math.min(x.laneWidth,3.4))),oneway=way.tags.oneway==='yes';
      // Spec 0203: a carriageway mapped with two lanes has them side by side across its whole width, each car in the middle of its own (lane
      // 3.4 m wide from the kerb left the inner car on the line between the two).
      const own=oneway&&Number(way.tags.lanes)===2,fwd=own?(x.rightEdge-x.leftEdge)/2:wide(x.rightEdge-(oneway?x.leftEdge:x.centre)),back=wide(x.centre-x.leftEdge);
      add(way.points,k=>x.rightEdge-fwd*(k+.5));
      if(!oneway)add([...way.points].reverse(),k=>-x.leftEdge-back*(k+.5));
    }
    // The few metres between the two carriageways of the other street belong to no way of this one: straight across.
    for(const [node,p] of nodes){
      if(edges.has(node))continue;
      const last=[...edges.values()].flat().find(e=>e.to===node),q=last.points.at(-2),d=[p[0]-q[0],p[1]-q[1]];
      const next=[...edges.keys()].filter(k=>{const v=[nodes.get(k)[0]-p[0],nodes.get(k)[1]-p[1]],l=Math.hypot(...v);return l<22&&(v[0]*d[0]+v[1]*d[1])>.8*l*Math.hypot(...d);})
        .sort((a,b)=>Math.hypot(nodes.get(a)[0]-p[0],nodes.get(a)[1]-p[1])-Math.hypot(nodes.get(b)[0]-p[0],nodes.get(b)[1]-p[1]))[0];
      if(next)edges.set(node,[{to:next,length:Math.hypot(nodes.get(next)[0]-p[0],nodes.get(next)[1]-p[1]),points:[p,nodes.get(next)],offset:last.offset}]);
    }
    const byAxis=[...nodes.keys()].sort((a,b)=>nodes.get(a)[street.axis]-nodes.get(b)[street.axis]);if(!byAxis.length)continue;
    const near=(list,end)=>list.filter(k=>Math.abs(nodes.get(k)[street.axis]-nodes.get(end)[street.axis])<80);
    const low=near(byAxis,byAxis[0]),high=near([...byAxis].reverse(),byAxis.at(-1));
    const reach=from=>{ // Dijkstra over a few dozen nodes
      const best=new Map([[from,{length:0}]]),open=new Set([from]);
      while(open.size){const node=[...open].reduce((a,b)=>best.get(b).length<best.get(a).length?b:a);open.delete(node);
        for(const edge of edges.get(node)??[]){const length=best.get(node).length+edge.length;
          if(length<(best.get(edge.to)?.length??Infinity)){best.set(edge.to,{length,back:node,edge});open.add(edge.to);}}}
      return best;
    };
    for(const [name,starts,ends] of [['up',low,high],['down',high,low]]){
      const found=starts.flatMap(a=>{const best=reach(a),b=ends.find(k=>best.get(k)?.edge);return b?[{best,b}]:[];})[0];if(!found)continue;
      const chain=[];for(let n=found.b;found.best.get(n).edge;n=found.best.get(n).back)chain.unshift(found.best.get(n).edge);
      for(const k of [0,1]){
        const raw=chain.flatMap((edge,i)=>{const cum=measure(edge.points),out=[];for(let s=i?STEP:0;s<=cum.at(-1);s+=STEP){const q=at(edge.points,cum,s);out.push({x:q.x,z:q.z,o:edge.offset(k)});}return out;});
        const n=Math.round(SMOOTH/2/STEP),m=Math.round(4/STEP);
        const mean=(i,f)=>{let sum=0,c=0;for(let j=Math.max(0,i-n);j<=Math.min(raw.length-1,i+n);j+=4){sum+=f(raw[j]);c++;}return sum/c;};
        const line=raw.map((r,i)=>{const a=raw[Math.max(0,i-m)],b=raw[Math.min(raw.length-1,i+m)],l=Math.hypot(b.x-a.x,b.z-a.z)||1,o=mean(i,q=>q.o);return [r.x-(b.z-a.z)/l*o,r.z+(b.x-a.x)/l*o];});
        const points=line.map((p,i)=>{const j=Math.min(6,i,line.length-1-i),w=line.slice(i-j,i+j+1);return [0,1].map(c=>w.reduce((sum,q)=>sum+q[c],0)/w.length);}); // no kinks where two ways meet
        routes.push({...route(`${street.id}-${name}-${k}`,points,{speed:speed-k*1.2}),phase});
      }
      sources.push({routes:[`${street.id}-${name}-0`,`${street.id}-${name}-1`],weights:[1,1]});
    }
  }
  // Where each lane stops for the light: short of the crosswalk before the first lane of the other street it meets.
  for(const r of routes){
    const others=routes.filter(o=>o.phase!==r.phase).map(o=>o.points.filter((_,i)=>i%6===0));
    const hit=r.points.findIndex((p,i)=>i%2===0&&others.some(line=>line.some(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<2.5)));
    if(hit>0)r.stop=r.cum[hit]-STOP_BACK;
  }
  return {routes,sources,parked:[],lanes:true,signals:true,every:[2,5]};
}
// Spec 0127: Yonge St downtown, from Bloor St to Front St, two lanes each way on its own carriageways at College St. No other street with cars crosses
// it, so its lights stay green, like Bloor St's. A car every 70 m or so each way, close to Yonge St at Sheppard Ave. South of King St the cars that
// turn onto Front St (src/front-street.js) already come down the southbound side, so these leave it to them there (z over `SOUTHBOUND_END`).
export const YONGE_SPACING=70,SOUTHBOUND_END=-12;
export function yongeTrafficPlan(drives,{speed=10}={}){
  const plan=crossingTrafficPlan(drives,{speed,streets:[CROSS_STREETS[0]]});if(!plan.routes.length)return plan;
  const routes=plan.routes.map(({phase,stop,...r})=>{
    if(!r.id.startsWith('yonge-up'))return r;
    const end=r.points.findIndex(p=>p[1]>SOUTHBOUND_END);
    return end>2?{...route(r.id,r.points.slice(0,end),{speed:r.speed})}:r;
  });
  routes.sort((a,b)=>b.length-a.length); // the first route is the one that tells how near the street is: the whole of it
  return {routes,sources:plan.sources.map(s=>({...s,spacing:YONGE_SPACING,every:[4,6]})),parked:[],lanes:true};
}
// Spec 0138: Spadina Ave from Bloor St to the Gardiner, two lanes each way on the carriageways either side of the 510 streetcar's tracks (`drives` and
// `route` of toronto-spadina.json). As on Yonge St its lights stay green. Round the west side of Spadina Crescent the asphalt leaves room for one
// lane beside the track: the inner lane joins the outer one there, so the cars look at every car ahead, whatever its lane.
export const SPADINA_SPACING=80;
const TRAM_CLEAR=2.4,TRACK_ROOM=2.8,MERGE=36;
export function spadinaTrafficPlan({drives,route:track}={},{speed=11}={}){
  const plan=crossingTrafficPlan(drives,{speed,streets:[{id:'spadina',axis:1,names:['Spadina Avenue','Spadina Crescent']}]});if(!plan.routes.length)return plan;
  const crescent=track.filter(p=>p[1]>-920&&p[1]<-700),smooth=t=>t*t*(3-2*t);
  const routes=plan.routes.map(({phase,stop,...r})=>{
    const tight=r.points.flatMap((p,i)=>p[1]>-930&&p[1]<-690&&distanceTo(p,crescent)<TRACK_ROOM?[i]:[]);if(!tight.length||!r.id.endsWith('-1'))return r;
    const outer=plan.routes.find(o=>o.id===r.id.replace(/1$/,'0')),reach=MERGE/STEP,from=tight[0],to=tight.at(-1);
    return route(r.id,r.points.map((p,i)=>{
      const away=Math.max(0,from-i,i-to);if(away>=reach)return p;
      const q=outer.points.reduce((a,b)=>Math.hypot(b[0]-p[0],b[1]-p[1])<Math.hypot(a[0]-p[0],a[1]-p[1])?b:a),k=smooth(1-away/reach);
      return [p[0]+(q[0]-p[0])*k,p[1]+(q[1]-p[1])*k];
    }),{speed:r.speed});
  });
  return {routes,sources:plan.sources.map(s=>({...s,spacing:SPADINA_SPACING,every:[5,6]})),parked:[]};
}
const STOP_BACK=11,CAR_LANE=2.5;

// Parallel parking only along ways tagged parking:lane=parallel, clear of junctions,
// crosswalks, driveways and the scene edge.
export function parkedCars(world,chains=roadChains(world)){
  const roads=world.features.filter(isCarRoad);
  const crossings=world.features.filter(f=>f.kind==='path'&&f.tags?.footway==='crossing');
  const [w,n,e,s]=world.bbox,random=seeded(0x17ca5);
  const cars=[];
  for(const chain of chains)for(const piece of chain.pieces){
    const t=piece.way.tags,both=t['parking:lane:both'];
    const sides=[['left',t['parking:lane:left']??both],['right',t['parking:lane:right']??both]].filter(([,v])=>v==='parallel');
    if(!sides.length)continue;
    const half=piece.section.half,others=roads.filter(r=>!chain.ways.includes(r));
    for(const [name,] of sides){
      const sign=(name==='right')!==piece.reversed?1:-1;
      for(let d=piece.start+4;d<piece.end-3;d+=6.6){
        const p=at(chain.points,chain.cum,d,sign*(half-1.05));
        const ends=[at(chain.points,chain.cum,d-2.4,sign*(half-1.05)),at(chain.points,chain.cum,d+2.4,sign*(half-1.05))];
        const clear=q=>q.x>w+3&&q.x<e-3&&q.z>n+3&&q.z<s-3&&
          !others.some(o=>distanceTo([q.x,q.z],o.points)<roadHalf(o)+4)&&!crossings.some(c=>distanceTo([q.x,q.z],c.points)<4);
        if(!ends.every(clear)||!clear(p)||random()<.22)continue;
        const dx=p.dx*sign,dz=p.dz*sign; // parked facing the direction of travel on that side
        cars.push({id:'toronto-parked:'+piece.way.osmId+':'+cars.length,osmId:piece.way.osmId,x:p.x,z:p.z,heading:Math.atan2(dx,dz),yaw:Math.atan2(-dz,dx)});
      }
    }
  }
  return cars;
}
// Moving cars are solid too: the avatar cannot walk through them (iteration 2).
export const carObstacle=car=>({id:'toronto-car:'+car.id,sector:'toronto-traffic',kind:'car',x:car.x,z:car.z,yaw:Math.atan2(-car.dz,car.dx),halfX:2.3,halfZ:.95,height:1.5});
export const parkedObstacles=parked=>parked.map(car=>({id:car.id,sector:'toronto-traffic',kind:'car',x:car.x,z:car.z,yaw:car.yaw,halfX:2.3,halfZ:.95,height:1.5}));

// ---------- Simulation (pure; tested in Node) ----------
const LENGTH=4.6,HALF_W=.95,AVATAR=.35;
// Distance from a point to a car's body (oriented box), negative inside.
export function carDistance(car,[x,z]){
  const rx=x-car.x,rz=z-car.z,along=Math.abs(rx*car.dx+rz*car.dz)-LENGTH/2,side=Math.abs(rx*car.dz-rz*car.dx)-HALF_W;
  return Math.hypot(Math.max(0,along),Math.max(0,side))+Math.min(0,Math.max(along,side));
}
// Spec 0196: `lights` = {covering(x, z, slack) → crossing | null, at(crossing, dx, dz) → {light}}: with it every route stops at the line of each signalised
// crossing it drives through, when its light is red (or amber and it can still stop). Routes of the Yonge St and Sheppard Ave crossing keep their own stop.
const STOP_LEAD=10;
export function createTraffic(plan,{maxCars=14,seed=0x7aff1c,scatter=false,clock:gameClock=null,lights:crossings=null}={}){
  const random=seeded(seed),routes=new Map(plan.routes.map(r=>[r.id,r]));
  const every=plan.every??[4,9]; // seconds between two cars entering from one end
  // Spec 0115: a source may set its own `every`, and a `spacing` in metres; both stretch when `maxCars` is too few for it (Low quality).
  const wanted=plan.sources.reduce((n,s)=>n+(s.spacing?routes.get(s.routes[0]).length/s.spacing:0),0),thin=Math.max(1,wanted/(maxCars*.9));
  const cars=[];let nextId=0,clock=0,lights=crossingLights(0);
  const timers=plan.sources.map(()=>random()*3);
  let trams=null; // spec 0138: () => points of the streetcars that cross this street, {x, z, ahead}
  let clear=null; // spec 0129: where no car may be (the farewell car's lane); a car that is there is taken off the road
  // The stop lines of a route: for each crossing that covers its lane (the carriageways of a divided avenue lie up to 20 m from its centre), the place of closest approach, STOP_LEAD metres back.
  const stopsOf=r=>{
    if(r.signalStops)return r.signalStops;
    const best=new Map();r.signalStops=[];
    if(!crossings||r.stop!==undefined)return r.signalStops;
    for(let s=0;s<=r.length;s+=3){
      const p=at(r.points,r.cum,s),c=crossings.covering(p.x,p.z,6);
      if(!c)continue;
      const d=Math.hypot(c.x-p.x,c.z-p.z),hit=best.get(c.id);
      if(!hit||d<hit.d)best.set(c.id,{c,d,s,dx:p.dx,dz:p.dz});
    }
    for(const {c,s,dx,dz} of best.values())if(s-STOP_LEAD>2)r.signalStops.push({c,s:s-STOP_LEAD,dx,dz});
    return r.signalStops;
  };
  const pose=(car)=>{
    const r=routes.get(car.route),p=at(r.points,r.cum,car.s);
    car.x=p.x;car.z=p.z;car.dx=p.dx;car.dz=p.dz;
  };
  const choose=source=>{
    let pick=random()*source.weights.reduce((a,b)=>a+b,0),index=0;
    while(pick>source.weights[index]&&index<source.weights.length-1){pick-=source.weights[index];index++;}
    return routes.get(source.routes[index]);
  };
  const spawn=(source,avatar)=>{
    const r=choose(source);
    const start=r.points[0];
    if(cars.some(c=>Math.hypot(c.x-start[0],c.z-start[1])<LENGTH*3))return false;
    if(avatar&&Math.hypot(avatar[0]-start[0],avatar[1]-start[1])<12)return false;
    const car={id:nextId++,route:r.id,s:0,v:r.speed*.8,model:Math.floor(random()*4),tone:Math.floor(random()*PAINTS.length)};
    pose(car);cars.push(car);return true;
  };
  // Gap to the nearest thing in the car's lane ahead: another car or the avatar.
  const gapAhead=(car,avatar,crossing)=>{
    let gap=Infinity;
    if(crossing.length){
      const r=routes.get(car.route),hits=d=>{const p=at(r.points,r.cum,Math.max(0,Math.min(r.length,car.s+d)));return crossing.filter(t=>Math.hypot(p.x-t.x,p.z-t.z)<TRAM_CLEAR);};
      // Already over the track when a streetcar comes: it drives on, and the streetcar waits for it.
      const over=[-LENGTH/2,-LENGTH/4,0,LENGTH/4,LENGTH/2].some(d=>hits(d).length);
      for(let d=LENGTH/2;d<26;d+=.8)if(hits(d).some(t=>!over||!t.ahead)){gap=Math.min(gap,d-LENGTH/2-.8);break;}
    }
    for(const other of cars){
      if(other===car)continue;
      // Spec 0096: an avenue's lanes never cross: a car of another lane counts only where it is in this car's own path (spec 0203: where two lanes join).
      const crossStreet=plan.signals&&other.route!==car.route&&routes.get(other.route).phase!==routes.get(car.route).phase;
      const rx=other.x-car.x,rz=other.z-car.z,along=rx*car.dx+rz*car.dz,side=Math.abs(rx*car.dz-rz*car.dx);
      if(crossStreet){if(along>0&&along<14&&side<3)gap=Math.min(gap,along-LENGTH/2-2);continue;} // spec 0109: a car of the other street still in the crossing
      // A car of another lane is looked at from a little further aside: lanes that join squeeze together within a few metres.
      if(along>0&&along<40&&side<(other.route===car.route?1.8:2.7)&&other.dx*car.dx+other.dz*car.dz>-.2)gap=Math.min(gap,along-LENGTH);
    }
    if(avatar&&Math.abs(avatar[0]-car.x)<32&&Math.abs(avatar[1]-car.z)<32){
      // She is in the way when she stands near the car's own route over the next 25 m (curves
      // included) and in front of its bumper. Beside the body she is not in the way: waiting
      // there would deadlock (the car blocks her, she blocks the car).
      const r=routes.get(car.route);
      for(let d=LENGTH/2-.2;d<25&&car.s+d<r.length;d+=.5){
        const p=at(r.points,r.cum,car.s+d);
        if(Math.hypot(p.x-avatar[0],p.z-avatar[1])<2.2){gap=Math.min(gap,d-LENGTH/2-1.2);break;}
      }
    }
    // A car turning onto Bloor waits at the merge while traffic there is close.
    const r=routes.get(car.route);
    // Spec 0109: the light. A car too close to brake at a comfortable rate when it turns amber goes on through.
    if(r.stop&&lights[r.phase]!=='green'){const left=r.stop-car.s-LENGTH/2;
      if(left>-1&&left<60&&(car.v*car.v/(2*4.5)<left+1.5||lights[r.phase]==='red'&&left>=0))gap=Math.min(gap,left+1.5);}
    if(crossings)for(const stop of stopsOf(r)){
      const left=stop.s-car.s-LENGTH/2;
      if(left<=-1||left>=60)continue;
      const state=crossings.at(stop.c,stop.dx,stop.dz).light;
      if(state!=='green'&&(car.v*car.v/(2*4.5)<left+1.5||state==='red'&&left>=0))gap=Math.min(gap,left+1.5);
    }
    if(r.merge!==null&&car.s<r.slow[0]+4){ // committed once it reaches the wait point
      const m=at(r.points,r.cum,r.merge);
      const busy=cars.some(o=>o!==car&&o.route!==car.route&&o.dx*m.dx+o.dz*m.dz>.5&&(m.x-o.x)*m.dx+(m.z-o.z)*m.dz>-6&&(m.x-o.x)*m.dx+(m.z-o.z)*m.dz<45&&Math.abs((o.x-m.x)*m.dz-(o.z-m.z)*m.dx)<3);
      if(busy)gap=Math.min(gap,r.slow[0]+4-car.s);
    }
    return gap;
  };
  // Spec 0096: a long avenue starts with its cars spread along every route (a warm-up would take minutes of traffic).
  // Spec 0115: routes that share a lane are filled together, by source, so no two cars start in one place.
  const spaced=plan.sources.filter(s=>s.spacing);
  if(scatter)for(const source of spaced){
    const gap=source.spacing*thin,end=routes.get(source.routes[0]).length;
    for(let s=gap*random();s<end-LENGTH;s+=gap*(.6+random()*.8)){
      const r=choose(source);if(s>=r.length-LENGTH)continue;
      const car={id:nextId++,route:r.id,s,v:r.speed,model:Math.floor(random()*4),tone:Math.floor(random()*PAINTS.length)};
      pose(car);cars.push(car);}
  }
  if(scatter&&!spaced.length){const each=Math.floor(maxCars/plan.routes.length);
    for(const r of plan.routes)for(let k=0;k<each;k++){
      const car={id:nextId++,route:r.id,s:(k+.2+random()*.6)*r.length/each,v:r.speed,model:Math.floor(random()*4),tone:Math.floor(random()*PAINTS.length)};
      pose(car);cars.push(car);}}
  return {
    cars,
    setClear(fn){clear=fn;},
    setTrams(fn){trams=fn;},
    get lights(){return lights;},
    step(dt,avatar=null){
      if(plan.signals){clock+=dt;lights=crossingLights(gameClock?gameClock():clock);} // spec 0196: in the game, the clock the heads and the other cars read
      plan.sources.forEach((source,i)=>{
        timers[i]-=dt;
        if(timers[i]<=0&&cars.length<maxCars){if(spawn(source,avatar)){const [least,more]=source.every??every;timers[i]=(least+random()*more)*(source.spacing?thin:1);}else timers[i]=1;}
      });
      const crossing=trams?.()??[];
      for(const car of cars){
        const r=routes.get(car.route),gap=gapAhead(car,avatar,crossing);
        let target=r.speed;
        if(r.slow&&car.s>r.slow[0]-8&&car.s<r.slow[1])target=Math.min(target,4.5);
        target=Math.min(target,Math.sqrt(Math.max(0,2*4*(gap-1.5))));
        const accel=target>car.v?2.2:-7;
        car.v=target>car.v?Math.min(target,car.v+accel*dt):Math.max(target,car.v+accel*dt);
        car.v=Math.max(0,car.v);
        // Hard stop: never advance into the avatar, even when braking cannot make it in time
        // (she can run in front of a car at several times walking speed).
        if(avatar&&car.v>0){
          const before={x:car.x,z:car.z,dx:car.dx,dz:car.dz,s:car.s};
          car.s+=car.v*dt;
          if(car.s<r.length)pose(car);
          if(carDistance(car,avatar)<AVATAR+.1&&carDistance(car,avatar)<carDistance(before,avatar)-1e-4){Object.assign(car,before);car.v=0;}
        }else{car.s+=car.v*dt;if(car.s<r.length)pose(car);}
      }
      for(let i=cars.length-1;i>=0;i--)if(cars[i].s>=routes.get(cars[i].route).length||clear?.(cars[i].x,cars[i].z))cars.splice(i,1);
    },
  };
}

// ---------- Meshes ----------
// Low-poly cars in four shapes, each a side profile extruded across the width with
// rounded edges: painted lower body with wheel arches, a glass greenhouse with painted
// roof and pillars, tyres with hubs, lamps, grille, mirrors and plates. Vertices flagged
// `paint` take the instance's body colour; the rest keep their own.
// Profiles in metres from the car's centre: z forward, y up.
export const SHAPES=[
  {name:'sedan',L:4.72,W:1.84,deck:.95,hood:.92,cowl:.95,shield:.15,roof:1.45,roofEnd:-1.0,rear:-1.55,tail:.98,wheels:[1.42,-1.36]},
  {name:'hatchback',L:4.18,W:1.78,deck:.98,hood:.94,cowl:.85,shield:.05,roof:1.5,roofEnd:-1.55,rear:-2.0,tail:1.05,wheels:[1.3,-1.25]},
  {name:'suv',L:4.78,W:1.92,deck:1.12,hood:1.1,cowl:1.0,shield:.25,roof:1.76,roofEnd:-2.1,rear:-2.3,tail:1.2,wheels:[1.45,-1.4],tall:true},
  {name:'taxi',L:4.72,W:1.84,deck:.95,hood:.92,cowl:.95,shield:.15,roof:1.45,roofEnd:-1.0,rear:-1.55,tail:.98,wheels:[1.42,-1.36],sign:true},
];
export const PAINTS=[0xe9e7e2,0x1d1f22,0x9ba1a6,0x5f6468,0x8b1e24,0x23344f,0xc8c3b6,0x2f4a3a,0x6b1d2a,0xd9d6cf,0x3d5f82,0x7d7466];
export const TAXI=0xe6a417;
const GLASS=0x3f4f5c,TRIM=0x232528,TYRE=0x161718,HUB=0xa9adb1;
// Extrudes a profile (points [z,y]) across `width`, centred, with a rounded bevel.
function slab(profile,width,bevel,holes=[]){
  const shape=new THREE.Shape(profile.map(([z,y])=>new THREE.Vector2(z,y)));
  for(const hole of holes)shape.holes.push(hole);
  const g=new THREE.ExtrudeGeometry(shape,{depth:Math.max(.01,width-2*bevel),bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2,curveSegments:6});
  g.translate(0,0,-(width-2*bevel)/2);g.rotateY(-Math.PI/2); // shape x → car +z, extrusion → car x
  return g;
}
function lowerProfile(c){
  const h=c.L/2,sill=.3,[fw,rw]=c.wheels,r=.4,pts=[];
  // Bottom edge from front to back, with an arch over each wheel.
  pts.push([h-.06,sill],[h,.42],[h,c.hood-.2],[h-.12,c.hood],[c.cowl,c.hood+.04],[c.rear,c.deck],[-h+.08,c.deck-.04],[-h,c.deck-.24],[-h,.42],[-h+.06,sill]);
  const bottom=[];
  for(const w of [rw,fw]){
    bottom.push([w-r-.02,sill]);
    for(let i=0;i<=8;i++){const t=Math.PI-i*Math.PI/8;bottom.push([w+Math.cos(t)*r,.34+Math.sin(t)*r]);}
    bottom.push([w+r+.02,sill]);
  }
  return [...pts,...bottom]; // front → roofline → rear → underside with arches → front
}
export function carGeometry(c){
  const paint=new Batch(),fixed=new Batch(),box=new THREE.BoxGeometry(1,1,1);
  const h=c.L/2,W=c.W;
  // Painted lower body.
  const lower=slab(lowerProfile(c),W,.07);
  paint.add(lower,new THREE.Matrix4(),0xffffff);lower.dispose();
  // Greenhouse: glass, a little narrower than the body.
  const cabinW=W-.2,topF=c.shield,topR=c.roofEnd+.12;
  const cabin=slab([[c.cowl,c.hood+.03],[topF,c.roof],[topR,c.roof],[c.rear,c.deck+.01]],cabinW,.05);
  fixed.add(cabin,new THREE.Matrix4(),GLASS);cabin.dispose();
  // Painted roof skin and pillars over the glass.
  const roof=slab([[topF+.04,c.roof-.04],[topF-.02,c.roof+.03],[topR+.02,c.roof+.03],[topR-.04,c.roof-.04]],cabinW+.02,.03);
  paint.add(roof,new THREE.Matrix4(),0xffffff);roof.dispose();
  const pillar=(z0,y0,z1,y1)=>{
    const len=Math.hypot(z1-z0,y1-y0),pitch=-Math.atan2(y1-y0,z1-z0);
    for(const side of [-1,1])paint.add(box,place(side*(cabinW/2+.035),(y0+y1)/2,(z0+z1)/2,0,[.05,.09,len],pitch),0xffffff);
  };
  pillar(c.cowl,c.hood+.03,topF,c.roof);                     // A pillars
  pillar(c.rear,c.deck+.01,topR,c.roof);                     // C pillars
  pillar((topF+topR)/2+.15,c.hood+.05,(topF+topR)/2+.1,c.roof); // B pillars
  if(c.tall)pillar((topF+topR)/2-.75,c.deck+.03,(topF+topR)/2-.8,c.roof);
  // Wheels: tyre, hub and the dark wheel well behind them.
  const tyre=new THREE.CylinderGeometry(.33,.33,.22,14),hub=new THREE.CylinderGeometry(.2,.2,.04,10);
  for(const z of c.wheels)for(const side of [-1,1]){
    fixed.add(tyre,place(side*(W/2-.13),.33,z,0,[1,1,1],0,Math.PI/2),TYRE);
    fixed.add(hub,place(side*(W/2-.01),.33,z,0,[1,1,1],0,Math.PI/2),HUB);
    fixed.add(box,place(side*(W/2-.3),.5,z,0,[.5,.5,.86]),0x0d0e0f);
  }
  tyre.dispose();hub.dispose();
  // Front: grille, headlamps, plate. Rear: tail lamps across the boot, plate.
  fixed.add(box,place(0,c.hood-.42,h+.005,0,[W*.42,.16,.04]),TRIM);
  for(const side of [-1,1]){
    fixed.add(box,place(side*(W/2-.3),c.hood-.27,h-.04,0,[.42,.12,.1],0,0,side*.08),0xeef0ec);
    fixed.add(box,place(side*(W/2-.26),c.deck-.17,-h+.03,0,[.46,.13,.08]),0xa31f1b);
    paint.add(box,place(side*(W/2+.05),c.hood+.12,c.cowl-.12,0,[.12,.1,.18]),0xffffff); // mirrors
  }
  fixed.add(box,place(0,.5,h+.02,0,[.5,.12,.02]),0xf1efe6);
  fixed.add(box,place(0,c.deck-.42,-h-.02,0,[.5,.12,.02]),0xf1efe6);
  fixed.add(box,place(0,.38,h-.02,0,[W*.95,.12,.08]),TRIM);
  fixed.add(box,place(0,.38,-h+.02,0,[W*.95,.12,.08]),TRIM);
  if(c.sign){
    fixed.add(box,place(0,c.roof+.15,(topF+topR)/2,0,[.62,.22,.22]),0xf4f1e6);
    fixed.add(box,place(0,c.roof+.06,(topF+topR)/2,0,[.7,.04,.28]),TRIM);
  }
  box.dispose();
  const pa=paint.geometry(),fb=fixed.geometry(),g=new THREE.BufferGeometry();
  for(const name of ['position','normal','color','uv']){
    const x=pa.attributes[name],y=fb.attributes[name];
    const merged=new Float32Array(x.array.length+y.array.length);merged.set(x.array);merged.set(y.array,x.array.length);
    g.setAttribute(name,new THREE.BufferAttribute(merged,x.itemSize));
  }
  const flag=new Float32Array(pa.attributes.position.count+fb.attributes.position.count);flag.fill(1,0,pa.attributes.position.count);
  g.setAttribute('paint',new THREE.BufferAttribute(flag,1));
  pa.dispose();fb.dispose();g.computeBoundingSphere();
  return g;
}

export function carMaterial(){
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.15});
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float paint;')
      .replace('#include <color_vertex>','vColor=vec4(1.0);\n#ifdef USE_COLOR\nvColor.rgb*=color;\n#endif\n#ifdef USE_INSTANCING_COLOR\nvColor.rgb*=mix(vec3(1.0),instanceColor.rgb,paint);\n#endif');
  };
  material.customProgramCacheKey=()=>'toronto-car';
  return material;
}
// Spec 0078 (revisão 5): a static group of parked cars ({x, z, heading, model, tone}) for a landmark's
// parking lot: one instanced mesh per car shape, the instance colour on the painted vertices.
export function parkedCarGroup(cars,{ground=groundY,name='toronto:parked-cars'}={}){
  const root=new THREE.Group();root.name=name;const material=carMaterial(),colour=new THREE.Color();
  SHAPES.forEach((shape,k)=>{
    const list=cars.filter(c=>c.model===k);if(!list.length)return;
    const mesh=new THREE.InstancedMesh(carGeometry(shape),material,list.length);mesh.name=name+':'+shape.name;mesh.castShadow=true;mesh.receiveShadow=true;
    list.forEach((car,i)=>{mesh.setMatrixAt(i,place(car.x,.05+ground(car.x,car.z),car.z,car.heading));mesh.setColorAt(i,colour.setHex(PAINTS[car.tone%PAINTS.length]));});
    mesh.computeBoundingSphere();root.add(mesh);
  });
  root.userData.dispose=()=>{root.traverse(o=>{if(o.isMesh)o.geometry.dispose();});material.dispose();};
  return root;
}

export function buildTraffic(world,quality='high',{plan=trafficPlan(world),cars:most=14,warm=30,prefix='toronto-car:',name='toronto:traffic',scatter=false,drawRadius=Infinity}={}){
  const maxCars=quality==='low'?Math.ceil(most/2):most;
  const traffic=createTraffic(plan,{maxCars,scatter,clock:signalNow,lights:{covering:(x,z,slack)=>signals().covering(x,z,slack),at:(c,dx,dz)=>signals().lightAt(c,dx,dz,signalNow())}});
  let viewer=null; // spec 0096: only the cars within `drawRadius` of her are drawn
  const material=carMaterial();
  const root=new THREE.Group();root.name=name;
  const capacity=maxCars+plan.parked.length;
  const meshes=SHAPES.map(shape=>{
    const mesh=new THREE.InstancedMesh(carGeometry(shape),material,capacity);mesh.receiveShadow=true;
    mesh.name='toronto:cars:'+shape.name;mesh.castShadow=quality!=='low';mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0,new THREE.Color());mesh.count=0;root.add(mesh);
    return mesh;
  });
  const colour=new THREE.Color(),matrix=new THREE.Matrix4();
  const parkedRandom=seeded(0x9a4c);
  const parked=plan.parked.map(car=>({...car,model:Math.floor(parkedRandom()*3),tone:Math.floor(parkedRandom()*PAINTS.length)}));
  const draw=()=>{
    const counts=meshes.map(()=>0);
    const put=(car,heading)=>{
      const mesh=meshes[car.model],i=counts[car.model]++;
      // Spec 0134: the car lies on the road under its wheels (axles 1.3 m either side of its middle), nose up on a climb.
      const fx=Math.sin(heading)*1.3,fz=Math.cos(heading)*1.3,yf=groundY(car.x+fx,car.z+fz),yb=groundY(car.x-fx,car.z-fz);
      mesh.setMatrixAt(i,matrix.copy(place(car.x,.04+(yf+yb)/2,car.z,heading,[1,1,1],-Math.atan2(yf-yb,2.6))));
      colour.setHex(car.model===3?TAXI:PAINTS[car.tone%PAINTS.length]);mesh.setColorAt(i,colour);
    };
    for(const car of parked)put(car,car.heading);
    for(const car of traffic.cars)if(!viewer||Math.abs(car.x-viewer[0])<drawRadius&&Math.abs(car.z-viewer[1])<drawRadius)put(car,Math.atan2(car.dx,car.dz));
    meshes.forEach((mesh,k)=>{mesh.count=counts[k];mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;});
  };
  let solid=new Set();
  // A short warm-up so the street is already busy on arrival.
  for(let i=0;i<warm*10;i++)traffic.step(.1);
  draw();
  return {
    root,plan,traffic,
    setClear(fn){traffic.setClear(fn);},
    setTrams(fn){traffic.setTrams(fn);},
    obstacles:parkedObstacles(plan.parked),
    update(dt,avatar){if(drawRadius<Infinity)viewer=avatar;traffic.step(Math.min(dt,.1),avatar);draw();},
    // Keeps one obstacle per moving car in the scene's obstacle grid.
    syncObstacles(grid,avatar=null){
      const live=new Set();
      for(const car of traffic.cars){
        // A car already touching the avatar is not solid until she steps away, so she can never be trapped.
        if(avatar&&carDistance(car,avatar)<AVATAR-.05)continue;
        if(avatar&&drawRadius<Infinity&&(Math.abs(car.x-avatar[0])>60||Math.abs(car.z-avatar[1])>60))continue; // spec 0096: only the cars around her are solid
        const o={...carObstacle(car),id:prefix+car.id};live.add(o.id);grid.add(o);
      }
      for(const id of solid)if(!live.has(id))grid.remove(id);
      solid=live;
    },
    clearObstacles(grid){for(const id of solid)grid.remove(id);solid=new Set();},
    get stats(){return {routes:plan.routes.length,moving:traffic.cars.length,parked:parked.length,drawCalls:meshes.filter(m=>m.count).length};},
    dispose(){root.removeFromParent();for(const mesh of meshes){mesh.geometry.dispose();mesh.dispose?.();}material.dispose();},
  };
}
