// Spec 0073 (V7) and 0074 (V8): the ferry. Terminals, their geographic anchors and the routes,
// kept apart from the terminals' geometry (toronto-harbour.js, centre-island.js), their collision
// (obstacles registered by the waterfront module), the trip's state (ferry-transport.js) and the
// vessel (ferry-vessel.js).
//
// Same shape as the subway (metro.js): a registry built from the world, an interaction anchor on the
// ground, destinations that are `enabled` only when the world holds them. A destination is turned
// on by giving it a `region` that exists (V8: Centre Island); never by editing a terminal.
import {OPEN_ROUTES} from './ferry-counter.js';
export {OPEN_ROUTES};
import {mainlandDock,planIsland} from './centre-island.js';
import {reversePath} from './ferry-route.js';
import {portalGates,ticketCounter} from './ferry-counter.js';

export const FERRY_TERMINAL_ID='jack-layton-ferry-terminal';
export const ISLAND_DOCK_ID='centre-island-ferry-dock';
// Spec 0076 (V10): one dock per island. Centre Island keeps its V8 id; the others are '<destination>-ferry-dock'.
export const dockIdFor=destination=>destination==='centre-island'?ISLAND_DOCK_ID:destination+'-ferry-dock';
export const ISLAND_DESTINATIONS=Object.freeze(['centre-island','wards-island','hanlans-point']);
export const isIslandDock=id=>ISLAND_DESTINATIONS.some(d=>dockIdFor(d)===id);
export const destinationOfDock=id=>ISLAND_DESTINATIONS.find(d=>dockIdFor(d)===id)??null;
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

// Regions this world holds: Centre Island when the waterfront file carries it, and (V10) Hanlan's Point and Ward's Island.
export const ferryRegions=city=>{
  const w=city?.waterfront;if(!w?.island?.id)return [];
  return [w.island.id,...ISLAND_DESTINATIONS.filter(id=>id!==w.island.id&&w.destinations?.[id])];
};
const planCache=new WeakMap();
export const islandPlan=(city,id='centre-island')=>{
  const w=city?.waterfront;
  if(!w?.island||!w.islands?.[0])return null;
  const contains=(x,z)=>city.ground?.water?.contains(x,z)??false;
  if(id==='centre-island')return planIsland(w.island,w.islands[0],{contains});
  const dest=w.destinations?.[id];if(!dest||!w.islands[1])return null;
  const key=city.ground?.water??w;let plans=planCache.get(key);if(!plans)planCache.set(key,plans={});
  return plans[id]??=planIsland(dest,w.islands[1],{contains});
};
export const islandPlans=city=>Object.fromEntries(ferryRegions(city).map(id=>[id,islandPlan(city,id)]).filter(([,p])=>p));

// The docks: the mainland berth where the boat lies at the terminal, and each island's berth. `island` is Centre Island's (V8),
// `islands` has all of them by destination id. Null when the island is not loaded.
export function ferryDocks(city,plan=islandPlan(city)){
  const route=city?.waterfront?.island?.route?.points;
  if(!plan||!route||route.length<2)return null;
  const contains=(x,z)=>city.ground?.water?.contains(x,z)??false;
  const islands={'centre-island':plan};
  for(const id of ferryRegions(city))if(id!=='centre-island'){const p=islandPlan(city,id);if(p)islands[id]=p;}
  return {mainland:mainlandDock(route,contains),island:plan,islands};
}
// The crossing as the boat sails it: out of the mainland berth, the mapped route, into the island berth.
const farFrom=(p,points,d)=>points.every(q=>Math.hypot(p[0]-q[0],p[1]-q[1])>d);
export function crossingPath(route,docks,destination='centre-island'){
  const a=docks.mainland.berth,b=(docks.islands?.[destination]??docks.island).berth;
  const core=route.filter(p=>farFrom(p,[a.centre,a.approach,b.centre,b.approach],110));
  return [a.centre,a.approach,...core,b.approach,b.centre];
}

// The mainland terminal is several things in the world: one carrier (id FERRY_TERMINAL_ID: the berth, the
// routes and the boat's home; nobody interacts with it), the ticket counter, and three gates, each a blue
// portal to one island. The island dock is the way back (no ticket: the return is part of the ticket).
export const COUNTER_ID='jack-layton-ticket-counter';
export const gateId=destination=>'jack-layton-gate-'+destination;
const KIND_LABEL={counter:'Tickets',gate:'Gate',dock:'Ferry'};
export const interactionLabel=t=>`${KIND_LABEL[t.kind]??'Ferry'} · ${t.name}`;

// Where she stands on arrival for each destination: Centre Island at its dock, the other two in the far
// west and east corners of the playable island (the real Hanlan's Point and Ward's Island lie beyond it).
// V9: only Centre Island exists as a place; Ward's Island and Hanlan's Point keep their gate and portal but cannot
// be boarded until V10 builds them (OPEN_ROUTES is the one switch).
function arrivalFor(id,plan){
  if(!plan)return null;
  return {candidates:plan.arrival.candidates,yaw:plan.arrival.yaw,spawn:plan.arrival.candidates[0]};
}

export function ferryRegistry(city,{regions=ferryRegions(city),plan=islandPlan(city)}={}){
  const ferry=city?.waterfront?.harbour?.ferry;
  if(!ferry||ferry.id!==FERRY_TERMINAL_ID||!ferry.ticket)return [];
  const island=city.waterfront.island,journey=island?.route?.points;
  const stand=terminalStandpoint(ferry.ticket);
  const docks=regions.includes('centre-island')?ferryDocks(city,plan):null,onward=Boolean(docks);
  // The mapped sailing line of each island (OSM route ways), mainland first.
  const lineOf=id=>id==='centre-island'?journey:city.waterfront.destinations?.[id]?.route?.points;
  const sails={};
  if(onward)for(const id of regions){const line=lineOf(id),dock=docks.islands[id];if(line&&dock)sails[id]=crossingPath(line,docks,id);}
  const routes=(ferry.routes??[]).map(r=>{
    const destination=FERRY_DESTINATIONS[r.id],sail=sails[r.id],arrival=onward&&destination&&sail?arrivalFor(r.id,docks.islands[r.id]):null;
    const ready=Boolean(destination)&&onward&&Boolean(arrival)&&OPEN_ROUTES.includes(r.id);
    return {id:r.id,name:destination?.name??r.name,from:FERRY_TERMINAL_ID,to:ready?dockIdFor(r.id):null,durationMin:r.durationMin,season:r.season,osmRoute:r.osmRoute,
      region:ready?r.id:null,enabled:ready,reason:ready?'':unavailable,needsTicket:true,
      path:ready?sail:null,seconds:FERRY_TRAVEL_SECONDS,arrival:ready?arrival:null};
  });
  const mainland={id:ferry.id,name:ferry.name,address:ferry.address,side:'mainland',kind:'carrier',interact:false,
    anchor:stand,radius:INTERACTION_RADIUS,aura:null,docks,
    berths:(ferry.berths??[]).map(b=>({id:b.id,ref:b.ref,stop:b.stop,gate:b.gate,queue:b.queue})),
    routes,ready:routes.some(r=>r.enabled)};
  const out=[mainland];
  const counter=ticketCounter(ferry);
  if(counter&&onward)out.push({id:COUNTER_ID,name:'Ferry ticket counter',kind:'counter',side:'mainland',carrier:ferry.id,anchor:counter.stand,radius:2.6,aura:counter.aura,routes:[],ready:true});
  if(onward)for(const g of portalGates(ferry)){
    const route=routes.find(r=>r.id===g.destination);if(!route)continue;
    // The gate (a barrier) is in the fence line; the blue portal is on the boarding side, beyond it.
    out.push({id:gateId(g.destination),name:route.name,kind:'gate',side:'mainland',carrier:ferry.id,destination:g.destination,
      anchor:g.portal,radius:1.9,aura:{...g.aura,center:g.portal},barrier:g.barrier,gatePoint:[g.x,g.z],routes:[route],ready:route.enabled,available:route.enabled});
  }
  if(!onward)return out;
  const [mx,mz]=stand,[tx,tz]=ferry.stops?.[0]?.point??[mx,mz];
  // Back on the mainland: on the open deck by the gates, facing the terminal.
  const home={candidates:[[mx+2,mz+2],[mx+3,mz-1],[mx+4,mz+4],[mx+2,mz+6],[mx+6,mz+1],[mx+1,mz+8],[mx+8,mz-2]],yaw:Math.atan2(-(tx-mx),-(tz-mz)),spawn:[mx+2,mz+2]};
  // One dock per island; each is the way back (no ticket: the return is part of the ticket), by that island's own sailing line.
  for(const id of regions){
    const dp=docks.islands[id],sail=sails[id];if(!dp||!sail)continue;
    const dest=id==='centre-island'?island:city.waterfront.destinations[id];
    const back={id:'toronto',name:FERRY_DESTINATIONS.toronto.name,from:dockIdFor(id),to:FERRY_TERMINAL_ID,durationMin:dest.route?.durationMin??island.route.durationMin,
      osmRoute:dest.route?.osmWay??island.route.osmWay,region:'toronto',enabled:true,reason:'',needsTicket:false,path:reversePath(sail),seconds:FERRY_TRAVEL_SECONDS,arrival:home};
    out.push({id:dockIdFor(id),name:dest.dock.name??FERRY_DESTINATIONS[id].name+' Ferry Dock',address:FERRY_DESTINATIONS[id].name+', Toronto Islands',side:'island',destination:id,kind:'dock',
      anchor:dp.anchor,radius:INTERACTION_RADIUS,aura:dp.aura,docks,berths:[{id:dp.berth.id,centre:dp.berth.centre,heading:dp.berth.heading}],routes:[back],ready:true});
  }
  return out;
}

export const ferryTerminalAt=(terminals,[x,z])=>terminals.find(t=>t.interact!==false&&Math.hypot(t.anchor[0]-x,t.anchor[1]-z)<=t.radius)??null;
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

// The ticket counter: free in this prototype (there is no money in the game yet). One ticket is one round trip
// and she holds at most one: no second purchase while one is held, outbound or not.
export function counterMarkup(status){
  const none=status==='none';
  const note=none?'You have no ferry ticket.':status==='valid'?'You hold a ferry ticket: take it to a boarding gate.':'Your ticket is in use: it brings you back from the islands.';
  return `<p class="eyebrow">TORONTO ISLAND FERRY</p><h2 id="modal-title" class="memory-title">Ferry ticket counter</h2>`+
    `<p class="memory-copy">One ticket is one round trip to the Toronto Islands: you board at a gate, and the same ticket brings you back. You can hold one at a time.</p>`+
    `<div class="metro-map"><section><ol><li class="metro-stop${none?' available':''}"><button type="button" ${none?'data-ticket-buy="ferry-ticket"':'disabled'}><span class="metro-dot"></span>`+
    `<span class="metro-name">Island ferry ticket</span><small>${none?'free':status==='valid'?'already in your bag':'in use'}</small></button></li></ol></section></div>`+
    `<p class="map-note">${note} Press B to open the bag.</p>`;
}
// A route's portal, beyond its gate: the confirmation for this one island.
export function gateMarkup(gate){
  const route=gate.routes[0];
  return `<p class="eyebrow">BOARDING</p><h2 id="modal-title" class="memory-title">${route.name}</h2>`+
    `<p class="memory-copy">The crossing takes about a minute here (fifteen in real life). Your ticket stays with you: it is the way back.</p>`+
    `<div class="metro-map"><section><ol><li class="metro-stop available"><button type="button" data-ferry-go="${route.id}"><span class="metro-dot"></span>`+
    `<span class="metro-name">Board the ferry</span><small>${route.durationMin} min</small></button></li></ol></section></div>`;
}
export const GATE_CLOSED_NO_TICKET='The gate is closed. You need a ferry ticket: get one at the ticket counter.';
export const GATE_ROUTE_CLOSED=route=>`${route} ferries are not running yet.`;
