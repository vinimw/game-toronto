// Spec 0073 (V7): the ferry foundation. Mainland terminal, its geographic anchors and the island
// destinations, kept apart from the terminal's geometry (toronto-harbour.js), its collision
// (obstacles registered by the waterfront module) and, later, the trips themselves.
//
// Same shape as the subway (metro.js): a registry built from the world, an interaction anchor on
// the ground, destinations that are `available` only when the world holds them. For V7 no
// destination is available: the islands are not built, so nobody is ever moved there. A future
// version turns a destination on by giving it a `region` that is loaded, never by editing the
// terminal's geometry or position.

export const FERRY_TERMINAL_ID='jack-layton-ferry-terminal';
// Stable ids of the island destinations (OSM route relations "Toronto - Centre Island" and the like).
export const FERRY_DESTINATIONS=Object.freeze({
  'centre-island':{id:'centre-island',name:'Centre Island'},
  'wards-island':{id:'wards-island',name:"Ward's Island"},
  'hanlans-point':{id:'hanlans-point',name:"Hanlan's Point"},
});
// Regions that exist in this world. None of the islands does yet.
export const FERRY_REGIONS=Object.freeze([]);
export const INTERACTION_RADIUS=4.5;

const unavailable='Ferries to the Toronto Islands are not running yet.';

// One terminal per mapped terminal of the waterfront layer; none when the layer is missing.
export function ferryRegistry(city,{regions=FERRY_REGIONS}={}){
  const ferry=city?.waterfront?.harbour?.ferry;
  if(!ferry||ferry.id!==FERRY_TERMINAL_ID||!ferry.ticket)return [];
  const routes=(ferry.routes??[]).map(r=>{
    const destination=FERRY_DESTINATIONS[r.id];
    const ready=Boolean(destination)&&regions.includes(r.id);
    return {id:r.id,name:destination?.name??r.name,from:FERRY_TERMINAL_ID,durationMin:r.durationMin,season:r.season,osmRoute:r.osmRoute,
      region:regions.includes(r.id)?r.id:null,enabled:ready,reason:ready?'':unavailable};
  });
  return [{id:ferry.id,name:ferry.name,address:ferry.address,
    // Where the interaction prompt appears, and the boarding and arrival points of each berth.
    anchor:ferry.ticket,radius:INTERACTION_RADIUS,
    berths:(ferry.berths??[]).map(b=>({id:b.id,ref:b.ref,stop:b.stop,gate:b.gate,queue:b.queue})),
    routes,ready:routes.some(r=>r.enabled)}];
}

export const ferryTerminalAt=(terminals,[x,z])=>terminals.find(t=>Math.hypot(t.anchor[0]-x,t.anchor[1]-z)<=t.radius)??null;

// A trip may only start toward a destination whose region is loaded: this never moves her into the
// unloaded or the non-existent. V7 has none, so every answer is a refusal.
export function ferryTrip(terminal,destinationId,{loaded=()=>false}={}){
  const route=terminal?.routes.find(r=>r.id===destinationId);
  if(!route)return {ok:false,reason:'Unknown destination.'};
  if(!route.enabled)return {ok:false,reason:route.reason||unavailable};
  if(!loaded(route.region))return {ok:false,reason:'That place is still loading.'};
  return {ok:true,route};
}

export function ferryMarkup(terminal){
  const rows=terminal.routes.map(r=>`<li class="metro-stop${r.enabled?' available':''}"><button type="button" disabled><span class="metro-dot"></span>`+
    `<span class="metro-name">${r.name}</span><small>${r.enabled?`${r.durationMin} min`:'not running yet'}</small></button></li>`).join('');
  return `<p class="eyebrow">TORONTO ISLAND FERRY</p><h2 id="modal-title" class="memory-title">${terminal.name}</h2>`+
    `<p class="memory-copy">${unavailable} The terminal is here, at ${terminal.address}; the boats are coming in a later version.</p>`+
    `<div class="metro-map"><section><ol>${rows}</ol></section></div>`+
    `<p class="map-note">Routes: OpenStreetMap route relations of the City of Toronto's island ferries.</p>`;
}
