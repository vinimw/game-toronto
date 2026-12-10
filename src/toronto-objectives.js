// Arrival points of the Toronto scene in walking order (docs/specs/0018): High Park Station
// (spec 0015), then east along Bloor St W to Keele and Dundas West. Reaching any of them records a
// discovery in `progress.arrivals` (never in the album); the objective points at the first one
// not yet reached. No memories, photos or stories are attached to them.
export const TORONTO_ARRIVALS=[
  {id:'high-park-station',name:'High Park',full:'High Park Station',
    reached:'Você chegou à High Park Station (TTC Linha 2). A porta é o limite deste passeio; a Bloor segue para o leste até Keele.'},
  {id:'keele-station',name:'Keele',full:'Keele Station',
    reached:'Você chegou à Keele Station, na Keele St. As plataformas passam por cima da rua; a Dundas West fica mais adiante na Bloor.'},
  {id:'dundas-west-station',name:'Dundas West',full:'Dundas West Station',
    reached:'Você chegou à Dundas West Station, na Dundas St W. Daqui o bonde 505 segue pela Dundas; o passeio pela Bloor termina aqui.'},
];

// The arrivals with their places in this world, in order; those without a place are left out.
export function torontoArrivals(city){
  if(!city)return [];
  const places={'high-park-station':city.station,...Object.fromEntries((city.ttcStations??[]).map(s=>[s.id,s]))};
  return TORONTO_ARRIVALS.filter(a=>places[a.id]?.destination).map(a=>{
    const place=places[a.id];
    return {...a,destination:place.destination,arrivalRadius:place.arrivalRadius??4,entrance:place.entrance?.position??place.entrance};
  });
}
export const nextArrival=(arrivals,hasArrived)=>arrivals.find(a=>!hasArrived(a.id))??null;
// Arrivals within reach of a point that are not recorded yet (any order).
export const reachedArrivals=(arrivals,[x,z],hasArrived)=>arrivals.filter(a=>!hasArrived(a.id)&&Math.hypot(a.destination[0]-x,a.destination[1]-z)<=a.arrivalRadius);
