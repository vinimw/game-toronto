// Spec 0073 (V7) and 0074 (V8): the ferry. Terminals, their geographic anchors and the routes,
// kept apart from the terminals' geometry (toronto-harbour.js, centre-island.js), their collision
// (obstacles registered by the waterfront module), the trip's state (ferry-transport.js) and the
// vessel (ferry-vessel.js).
//
// Same shape as the subway (metro.js): a registry built from the world, an interaction anchor on the
// ground, destinations that are `enabled` only when the world holds them. A destination is turned
// on by giving it a `region` that exists (V8: Centre Island); never by editing a terminal.
import {mainlandDock,planIsland} from './centre-island.js';
import {reversePath} from './ferry-route.js';

export const FERRY_TERMINAL_ID='jack-layton-ferry-terminal';
export const ISLAND_DOCK_ID='centre-island-ferry-dock';
// Stable ids of the destinations (OSM route relations "Toronto - Centre Island" and the like).
export const FERRY_DESTINATIONS=Object.freeze({
  'centre-island':{id:'centre-island',name:'Centre Island'},
  'wards-island':{id:'wards-island',name:"Ward's Island"},
  'hanlans-point':{id:'hanlans-point',name:"Hanlan's Point"},
  'toronto':{id:'toronto',name:'Jack Layton Ferry Terminal'},
});
export const INTERACTION_RADIUS=4.5;
// The OSM ticket point sits against the terminal's wall, under its canopy: the camera has no room there
// (the boom collapses onto her, the roof hides her). The interaction point is the open deck beside it,
// found with the camera probe (distance 7 m, pitch .23, every yaw tried) and kept within reach of the ticket.
export const TICKET_STANDOFF=Object.freeze([5.5,3.5]);
export const terminalStandpoint=ticket=>[ticket[0]+TICKET_STANDOFF[0],ticket[1]+TICKET_STANDOFF[1]];
// Gameplay crossing time (the real one is 15 minutes): configurable, not tied to the clock.
export const FERRY_TRAVEL_SECONDS=60;

const unavailable='Ferries to this island are not running yet.';

// Regions this world holds: Centre Island when the waterfront file carries it.
export const ferryRegions=city=>city?.waterfront?.island?.id?[city.waterfront.island.id]:[];
export const islandPlan=city=>{
  const w=city?.waterfront;
  if(!w?.island||!w.islands?.[0])return null;
  return planIsland(w.island,w.islands[0],{contains:(x,z)=>city.ground?.water?.contains(x,z)??false});
};

// The two docks of the one route: where the boat lies at each end. Null when the island is not loaded.
export function ferryDocks(city,plan=islandPlan(city)){
  const route=city?.waterfront?.island?.route?.points;
  if(!plan||!route||route.length<2)return null;
  const contains=(x,z)=>city.ground?.water?.contains(x,z)??false;
  return {mainland:mainlandDock(route,contains),island:plan};
}
// The crossing as the boat sails it: out of the mainland berth, the mapped route, into the island berth.
const farFrom=(p,points,d)=>points.every(q=>Math.hypot(p[0]-q[0],p[1]-q[1])>d);
export function crossingPath(route,docks){
  const a=docks.mainland.berth,b=docks.island.berth;
  const core=route.filter(p=>farFrom(p,[a.centre,a.approach,b.centre,b.approach],110));
  return [a.centre,a.approach,...core,b.approach,b.centre];
}

// Terminals of this world: the mainland one and, with the island loaded, the island dock.
export function ferryRegistry(city,{regions=ferryRegions(city),plan=islandPlan(city)}={}){
  const ferry=city?.waterfront?.harbour?.ferry;
  if(!ferry||ferry.id!==FERRY_TERMINAL_ID||!ferry.ticket)return [];
  const island=city.waterfront.island,journey=island?.route?.points;
  const stand=terminalStandpoint(ferry.ticket);
  const docks=regions.includes('centre-island')?ferryDocks(city,plan):null,onward=Boolean(docks);
  const sail=docks?crossingPath(journey,docks):null;
  const routes=(ferry.routes??[]).map(r=>{
    const destination=FERRY_DESTINATIONS[r.id],ready=Boolean(destination)&&regions.includes(r.id)&&r.id==='centre-island'&&Boolean(onward);
    return {id:r.id,name:destination?.name??r.name,from:FERRY_TERMINAL_ID,to:ready?ISLAND_DOCK_ID:null,durationMin:r.durationMin,season:r.season,osmRoute:r.osmRoute,
      region:ready?r.id:null,enabled:ready,reason:ready?'':unavailable,
      path:ready?sail:null,seconds:FERRY_TRAVEL_SECONDS,
      // Where she stands on arrival (candidates, validated against the ground) and which way she faces.
      arrival:ready?{candidates:plan.arrival.candidates,yaw:plan.arrival.yaw,spawn:plan.arrival.candidates[0]}:null};
  });
  const mainland={id:ferry.id,name:ferry.name,address:ferry.address,side:'mainland',
    anchor:stand,radius:INTERACTION_RADIUS,
    aura:{center:stand,yaw:0,halfAlong:1.5,halfAcross:1,height:2.6},docks,
    berths:(ferry.berths??[]).map(b=>({id:b.id,ref:b.ref,stop:b.stop,gate:b.gate,queue:b.queue})),
    routes,ready:routes.some(r=>r.enabled)};
  if(!onward)return [mainland];
  const [mx,mz]=stand,[tx,tz]=ferry.stops?.[0]?.point??[mx,mz];
  const back={id:'toronto',name:FERRY_DESTINATIONS.toronto.name,from:ISLAND_DOCK_ID,to:FERRY_TERMINAL_ID,durationMin:island.route.durationMin,
    osmRoute:island.route.osmWay,region:'toronto',enabled:true,reason:'',path:reversePath(sail),seconds:FERRY_TRAVEL_SECONDS,
    // Back on the mainland: beside the ticket machine, facing the terminal's gates.
    arrival:{candidates:[[mx+2,mz+2],[mx+3,mz-1],[mx+4,mz+4],[mx+2,mz+6],[mx+6,mz+1],[mx+1,mz+8],[mx+8,mz-2]],yaw:Math.atan2(-(tx-mx),-(tz-mz)),spawn:[mx+2,mz+2]}};
  const dock={id:ISLAND_DOCK_ID,name:island.dock.name,address:'Centre Island, Toronto Islands',side:'island',anchor:plan.anchor,radius:INTERACTION_RADIUS,
    aura:plan.aura,docks,berths:[{id:plan.berth.id,centre:plan.berth.centre,heading:plan.berth.heading}],routes:[back],ready:true};
  return [mainland,dock];
}

export const ferryTerminalAt=(terminals,[x,z])=>terminals.find(t=>Math.hypot(t.anchor[0]-x,t.anchor[1]-z)<=t.radius)??null;
export const ferryTerminalById=(terminals,id)=>terminals.find(t=>t.id===id)??null;

// A trip may only start toward a destination whose region is loaded: this never moves her into the
// unloaded or the non-existent.
export function ferryTrip(terminal,destinationId,{loaded=()=>false}={}){
  const route=terminal?.routes.find(r=>r.id===destinationId);
  if(!route)return {ok:false,reason:'Unknown destination.'};
  if(!route.enabled)return {ok:false,reason:route.reason||unavailable};
  if(!loaded(route.region))return {ok:false,reason:'That place is still loading.'};
  return {ok:true,route};
}

export function ferryMarkup(terminal){
  const rows=terminal.routes.map(r=>`<li class="metro-stop${r.enabled?' available':''}"><button type="button" ${r.enabled?`data-ferry-go="${r.id}"`:'disabled'}><span class="metro-dot"></span>`+
    `<span class="metro-name">${r.name}</span><small>${r.enabled?`${r.durationMin} min`:'not running yet'}</small></button></li>`).join('');
  const lead=terminal.ready?'Pick a destination. The crossing takes about a minute here (fifteen in real life).':'The boats on this route are not running yet.';
  return `<p class="eyebrow">TORONTO ISLAND FERRY</p><h2 id="modal-title" class="memory-title">${terminal.name}</h2>`+
    `<p class="memory-copy">${lead}</p>`+
    `<div class="metro-map"><section><ol>${rows}</ol></section></div>`+
    `<p class="map-note">Routes: OpenStreetMap route relations of the City of Toronto's island ferries.</p>`;
}
