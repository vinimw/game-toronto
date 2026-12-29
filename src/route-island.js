// Spec 0230: the walks of the Toronto Islands, for the GPS. The islands are not in the city's own walk network: Centre Island's paths, Hanlan's Point's
// and Ward's Island's lanes live in the waterfront file (`island`, `destinations`), where the island scenes read them. The planner walks them as paths:
// the lanes OSM maps as service roads are the islands' own footpaths (there are no cars), so every kind counts.
const kinds=['walks','bridges'];
export function islandWalks(waterfront){
  const parts=[waterfront?.island,...Object.values(waterfront?.destinations??{})].filter(Boolean);
  const out=[];
  for(const part of parts)for(const key of kinds)for(const w of part[key]??[]){
    if(!(w.points?.length>=2)||w.tunnel)continue;
    out.push({kind:'path',island:true,islandId:w.osmId,osmId:'island:'+w.osmId,tags:{highway:'footway'},points:w.points});
  }
  return out;
}

// Spec 0246: the GPS uses exactly the counter and boarding portals used by scene interactions.
export function ferryNavigationStops(terminals){
  const counter=terminals.find(t=>t.kind==='counter');
  return {counter:counter?{name:counter.name,destination:counter.anchor}:null,
    gates:terminals.filter(t=>t.kind==='gate'&&t.ready).map(t=>({name:t.name+' boarding gate',island:t.name,destination:t.anchor}))};
}
