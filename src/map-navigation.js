import {walkGraph,stitchWalks} from './toronto-walk-graph.js';
import {TTC_LINES,TTC_INTERCHANGES,TTC_NAMES,stationLines} from './ttc-network.js';
import {BLOCKED_OVERVIEW,BLOCKED_WAYS,BLOCKED_ISLAND} from './nav-blocked.js';
import {ROUTE_TUNING} from './route-tuning.js';
import {ROUTE_LINKS} from './route-links.js';

// Route only through the built pedestrian network. Station joins are short
// sidewalk approaches, never jumps between disconnected districts.
// Spec 0199 and 0216: the quickest way in game time. A place that is not close is reached by the fastest mix of walking, subway, bus and streetcar
// (walk to a stop, ride, maybe change, walk on); the whole walk is for places that are close or where transport does not save time (`ROUTE_TUNING`).
// `services`: the buses and streetcars (src/route-transit.js). `plan(position,target,{money})` leaves a bus out when she cannot pay its fare.
// The places on the Toronto Islands (arrival ids) and the island each is on.
export const ISLAND_PLACES=Object.freeze({
  'centre-island-dock':'Centre Island','centreville-ferris-wheel':'Centre Island','centreville-carousel':'Centre Island','centreville-coaster':'Centre Island',
  'centreville-maze':'Centre Island','far-enough-farm':'Centre Island','franklin-garden':'Centre Island','centre-island-beach':'Centre Island',
  'hanlans-point-dock':"Hanlan's Point",'hanlans-point-statue':"Hanlan's Point",'hanlans-point-beach':"Hanlan's Point",'gibraltar-point-lighthouse':"Hanlan's Point",
  'wards-island-dock':"Ward's Island",'wards-island-community':"Ward's Island",'wards-island-beach':"Ward's Island",
});
// The Toronto Islands are reached by ferry from the Jack Layton Ferry Terminal: `ferry` is {terminal:{name,destination},islands:{placeId:'Centre Island'},
// docks:[{name,destination}]} (the islands' docks, where the boat back leaves).
// Spec 0246: counter and gates come from the scene registry; plan's ferryTicket selects purchase vs boarding.
export function createMapNavigation(world,stations,tuning=ROUTE_TUNING,ferry=null,services=[]){
  const sectors=world.city?.sectors??[];
  const playable=(x,z)=>world.bbox[0]<=x&&x<=world.bbox[2]&&world.bbox[1]<=z&&z<=world.bbox[3]||
    sectors.some(s=>s.status==='playable'&&x>=s.bounds[0]&&x<=s.bounds[2]&&z>=s.bounds[1]&&z<=s.bounds[3]);
  // Spec 0183: segments of walks that run through a building (tools/build-nav-blocked.mjs) are never part of a route: the buildings are solid.
  const KEY=4096,ISLAND_NEAR=40;
  const roads=[...world.features.filter(f=>f.kind==='path').map(f=>f.island?{...f,blocked:BLOCKED_ISLAND,id:f.islandId}:{...f,blocked:BLOCKED_WAYS,id:f.osmId}),
    ...(world.city?.overview?.roads??[]).flatMap((r,i)=>r.walk?[{kind:'path',tags:{highway:r.highway,layer:r.layer},points:r.points,blocked:BLOCKED_OVERVIEW,id:i}]:[])];
  const features=roads.flatMap(road=>road.points.slice(1).flatMap((b,i)=>{
    const a=road.points[i];
    if(road.id!==undefined&&road.blocked.has(road.id*KEY+i))return [];
    return playable((a[0]+b[0])/2,(a[1]+b[1])/2)?[{...road,points:[a,b]}]:[];
  }));
  // Spec 0232: a place is on an island when an island walk passes close to it (the memories there are not arrivals, so no id says so).
  const islandPoints=roads.filter(r=>r.island).flatMap(r=>r.points);
  const onIsland=p=>islandPoints.some(q=>Math.abs(q[0]-p[0])<ISLAND_NEAR&&Math.abs(q[1]-p[1])<ISLAND_NEAR&&Math.hypot(q[0]-p[0],q[1]-p[1])<ISLAND_NEAR);
  const islandOf=(target)=>{
    if(ferry?.islands?.[target.id])return ferry.islands[target.id];
    if(!onIsland(target.destination))return null;
    const d=(ferry?.docks??[]).map(k=>({k,m:dist(k.destination,target.destination)})).sort((a,b)=>a.m-b.m)[0];
    return d?d.k.name.replace(/ Ferry Dock$/,''):'the island';
  };
  const links=ROUTE_LINKS.map(link=>({kind:'path',tags:{highway:'footway'},points:link.points,osmId:'link:'+link.id}));
  const graph=walkGraph({features:[...features,...links,...stitchWalks([...features,...links])]});
  const walk=(from,to)=>graph.nodes?graph.route(from,to,{maxJoin:tuning.maxJoinMetres}):null;
  const distance=route=>Math.round(route.length);
  const seconds=route=>route.length/tuning.walkSpeed;
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const minutes=s=>Math.max(1,Math.round(s/60));
  // ---- The stops: every place she can step into transport. A ground node `g` is the stop on foot; ride states `r` are on a line. ----
  const stops=new Map(); // key -> {key,name,destination,mode,service}
  const ready=stations.filter(s=>s.ready&&s.destination);
  for(const s of ready)stops.set('metro:'+s.id,{key:'metro:'+s.id,name:s.name+' station',destination:s.destination,mode:'metro',station:s});
  for(const service of services)for(const stop of service.stops)stops.set(stop.id,{key:stop.id,name:stop.name,destination:stop.destination,mode:service.mode,service});
  const stopList=[...stops.values()];
  // The ride edges out of a state: [{to, seconds}].
  const serviceStop=new Map(); // stop key -> {service, index}
  for(const service of services)service.stops.forEach((stop,index)=>serviceStop.set(stop.id,{service,index}));
  const rideEdges=state=>{
    const [kind,id,line]=state.split('|');
    if(kind==='m'){
      const order=TTC_LINES[line].stations,i=order.indexOf(id),out=[];
      for(const j of [i-1,i+1])if(order[j])out.push({to:`m|${order[j]}|${line}`,seconds:tuning.metroStopSeconds,ride:true});
      if(TTC_INTERCHANGES[id]?.active)for(const other of TTC_INTERCHANGES[id].lines)if(String(other)!==String(line))out.push({to:`m|${id}|${other}`,seconds:tuning.metroChangeSeconds,change:true});
      return out;
    }
    const at=serviceStop.get(id),next=at.service.stops[at.index+1];
    return next?[{to:'s|'+next.id,seconds:next.t-at.service.stops[at.index].t,ride:true}]:[];
  };
  // The ride state on boarding at a stop (a station has one per line) and the seconds that takes.
  const boardings=stop=>stop.mode==='metro'
    ?stationLines(stop.station.id).map(line=>({to:`m|${stop.station.id}|${line}`,seconds:tuning.metroBoardSeconds}))
    :[{to:'s|'+stop.key,seconds:stop.service.wait}];
  // The stop an alighted state is at, or null (a station the game has no way out of).
  const stopOf=state=>{const [kind,id]=state.split('|');return kind==='m'?stops.get('metro:'+id)??null:stops.get(id)??null;};
  const exitSeconds=stop=>stop.mode==='metro'?tuning.metroExitSeconds:0;
  const walkCache=new Map();
  const walkBetween=(a,b)=>{const k=a.key+'>'+b.key;if(!walkCache.has(k))walkCache.set(k,walk(a.destination,b.destination));return walkCache.get(k);};
  // The nearest stops of each kind to a point within reach: a few of the subway, of the bus and of each streetcar line.
  const nearbyStops=point=>{
    const byGroup=new Map();
    for(const stop of stopList){
      const d=dist(stop.destination,point);if(d>tuning.accessMetres)continue;
      const group=stop.mode==='metro'?'metro':stop.service.id;
      if(!byGroup.has(group))byGroup.set(group,[]);byGroup.get(group).push({stop,d});
    }
    return [...byGroup.values()].flatMap(list=>list.sort((a,b)=>a.d-b.d).slice(0,tuning.stopChoices).map(i=>i.stop));
  };
  // The quickest trip with at least one ride, from `position` to `destination` (Dijkstra over a small state graph; the walks are cached).
  // Nodes: `g|stop` on foot at a stop, `r|state` aboard, `a|stop` just got off, `end`.
  function transitTrip(position,destination,{money=Infinity}={}){
    const usable=stop=>stop.mode==='metro'||!(stop.service.fare>money);
    const starts=nearbyStops(position).filter(usable).map(stop=>({stop,walk:walk(position,stop.destination)})).filter(s=>s.walk);
    const ends=new Map(nearbyStops(destination).filter(usable).map(stop=>[stop.key,{stop,walk:walk(stop.destination,destination)}]).filter(([,e])=>e.walk));
    if(!starts.length||!ends.size)return null;
    const best=new Map(),prev=new Map(),open=[];
    const push=(node,cost,from,via)=>{if(cost<(best.get(node)??Infinity)){best.set(node,cost);prev.set(node,{from,via});open.push([cost,node]);}};
    for(const s of starts)push('g|'+s.stop.key,seconds(s.walk),'start',{walk:s.walk,to:s.stop});
    const done=new Set();let goal=null;
    while(open.length){
      let k=0;for(let i=1;i<open.length;i++)if(open[i][0]<open[k][0])k=i;
      const [cost,node]=open.splice(k,1)[0];
      if(done.has(node))continue;done.add(node);
      if(node==='end'){goal=cost;break;}
      const bar=node.indexOf('|'),kind=node.slice(0,bar),rest=node.slice(bar+1);
      if(kind==='g'){
        const stop=stops.get(rest);
        for(const b of boardings(stop))push('r|'+b.to,cost+b.seconds,node,{board:stop,state:b.to});
      }else if(kind==='r'){
        for(const e of rideEdges(rest))push('r|'+e.to,cost+e.seconds,node,{state:e.to,change:Boolean(e.change)});
        const stop=stopOf(rest);
        if(stop&&usable(stop))push('a|'+stop.key,cost+exitSeconds(stop),node,{alight:stop});
      }else{
        const stop=stops.get(rest),e=ends.get(stop.key);
        if(e)push('end',cost+seconds(e.walk),node,{walk:e.walk,to:null});
        for(const other of stopList){
          if(other===stop||!usable(other)||dist(other.destination,stop.destination)>tuning.transferMetres)continue;
          if(other.mode===stop.mode&&(stop.mode==='metro'||other.service===stop.service))continue;
          const w=walkBetween(stop,other);if(w)push('g|'+other.key,cost+seconds(w),node,{walk:w,to:other});
        }
      }
    }
    if(goal===null)return null;
    const chain=[];for(let node='end';node!=='start';node=prev.get(node).from)chain.unshift(prev.get(node).via);
    const legs=[];let ride=null;
    for(const via of chain){
      if(via.walk)legs.push({mode:'walk',points:via.walk.points,metres:distance(via.walk),to:via.to});
      else if(via.board)ride={mode:via.board.mode,from:via.board,states:[via.state]};
      else if(via.state)ride.states.push(via.state);
      else if(via.alight){legs.push({...ride,to:via.alight});ride=null;}
    }
    return {seconds:goal,legs};
  }
  // One sentence for each step of a trip: the walks and, for a ride, where to board, where to get off and for how long.
  const rideSteps=leg=>{
    if(leg.mode==='metro'){
      const segments=[];
      for(const state of leg.states){
        const [,id,line]=state.split('|'),last=segments.at(-1);
        if(last&&last.line===line){if(last.to!==id){last.to=id;last.stops++;}}else segments.push({line,from:last?.to??id,to:id,stops:0});
      }
      const out=segments.filter(g=>g.stops>0).map((g,i)=>`${i?'Transfer to':'Take'} Line ${g.line} from ${TTC_NAMES[g.from]} to ${TTC_NAMES[g.to]} (${g.stops} ${g.stops===1?'stop':'stops'}).`);
      return [...out,`Exit at ${leg.to.name}.`];
    }
    const service=leg.from.service,a=service.stops.findIndex(s=>s.id===leg.from.key),b=service.stops.findIndex(s=>s.id===leg.to.key);
    const name=leg.mode==='bus'?'the bus':`the ${service.name}`,fare=service.fare?` ($${service.fare})`:'',bare=n=>n.replace(/ bus stop$/,'');
    return [`Take ${name} from ${bare(leg.from.name)} to ${bare(leg.to.name)}${fare}, about ${minutes(service.stops[b].t-service.stops[a].t+service.wait)} min.`];
  };
  const describe=(trip,target)=>{
    const steps=[],walks=trip.legs.filter(l=>l.mode==='walk');
    trip.legs.forEach((leg,i)=>{
      if(leg.mode==='walk'){steps.push(`Walk ${leg.metres} m to ${leg.to?(leg.to.mode==='bus'?'the '+leg.to.name:leg.to.name):target.name}.`);return;}
      steps.push(...rideSteps(leg));
    });
    return {points:walks[0].points,after:walks.at(-1).points,mode:'transit',legs:trip.legs,seconds:Math.round(trip.seconds),steps};
  };
  const planner={
    // `walkOnly`: the route is on foot whatever its length (to a station, for example). `money`: what she can pay (a bus is left out without it).
    plan(position,target,{money=Infinity,ferryTicket='none'}={}){
      const direct=walk(position,target.destination);
      const onFoot=()=>({points:direct.points,mode:'walk',seconds:Math.round(seconds(direct)),steps:[`Walk ${distance(direct)} m to ${target.name}.`]});
      if(direct&&(target.walkOnly||direct.length<=tuning.walkOnlyMetres))return onFoot();
      const trip=transitTrip(position,target.destination,{money});
      if(trip&&(!direct||trip.seconds<=seconds(direct)*tuning.transitMustBe))return describe(trip,target);
      if(direct)return onFoot();
      // An island place: on foot or by transport to the ferry terminal, then the ferry, then the island walk (`via`: where the route leads now,
      // `tail`: how many of its last steps are about what comes after).
      const island=islandOf(target);
      if(island){
        const gate=ferryTicket==='valid'?(ferry.gates??[]).find(g=>g.island===island):null;
        const via=gate??ferry.counter??ferry.terminal;
        const there=planner.plan(position,{name:via.name,destination:via.destination},{money});
        const instruction=gate?`Board the ferry to ${island} with your ticket.`:
          ferryTicket==='valid'?`Take your ticket to the boarding gate for ${island}.`:
          `Buy a ticket and take the ferry to ${island}.`;
        if(there.points)return {...there,island:true,via,tail:2,steps:[...there.steps,instruction,`Then walk to ${target.name}.`]};
      }
      // On an island and the place is not (a boat takes her to the mainland): on foot to the nearest ferry dock, the boat back, then the route from the terminal.
      const dock=(ferry?.docks??[]).map(d=>({d,walk:walk(position,d.destination)})).filter(x=>x.walk).sort((a,b)=>a.walk.length-b.walk.length)[0];
      if(dock&&!island){
        const back=planner.plan(ferry.terminal.destination,target,{money});
        if(back.points){
          const steps=[`Walk ${distance(dock.walk)} m to the ${dock.d.name}.`,`Take the ferry back to the ${ferry.terminal.name} (your ticket brings you back).`,...back.steps];
          return {points:dock.walk.points,mode:'walk',island:true,via:dock.d,tail:steps.length-1,steps};
        }
      }
      return {points:null,steps:['A connected walking or subway route is not available for this destination.']};
    },
    // The station with the shortest walk from `position` (the ones nearest in a straight line are tried).
    nearestStation(position){
      const found=ready.map(station=>({station,gap:dist(station.destination,position)})).sort((a,b)=>a.gap-b.gap).slice(0,tuning.stopChoices*2)
        .map(({station})=>({station,walk:walk(position,station.destination)})).filter(s=>s.walk).sort((a,b)=>a.walk.length-b.walk.length)[0];
      return found?{station:found.station,distance:distance(found.walk)}:null;
    },
  };
  return planner;
}
