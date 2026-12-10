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
    reached:'Você chegou à Dundas West Station, na Dundas St W. Daqui o bonde 505 segue pela Dundas; a Bloor continua para o leste.'},
  // Spec 0019: the corridor's stations are discoveries on the way (a short note, no objective of
  // their own); the objective is Union Station, reached on foot.
  ...[['lansdowne-station','Lansdowne','na Lansdowne Ave'],['dufferin-station','Dufferin','na Dufferin St'],['ossington-station','Ossington','na Ossington Ave'],
    ['christie-station','Christie','em frente ao Christie Pits'],['bathurst-station','Bathurst','na Bathurst St'],['spadina-station','Spadina','na Spadina Rd'],
    ['st-george-station','St George','na St George St · conexão das Linhas 1 e 2'],['museum-station','Museum','na Queen\'s Park, junto ao ROM'],
    ['queens-park-station',"Queen's Park",'na University Ave'],['st-patrick-station','St Patrick','na University Ave'],
    ['osgoode-station','Osgoode','na Queen St W'],['st-andrew-station','St Andrew','na King St W']]
    .map(([id,name,where])=>({id,name,full:name+' Station',discovery:true,reached:`Estação ${name} descoberta, ${where}. Agora ela está disponível no metrô.`})),
  {id:'union-station',name:'Union',full:'Union Station',objective:'Chegar à Union Station',
    reached:'Você chegou à Union Station, na Front St W. A estação de metrô fica pela escada da TTC; o terminal ferroviário é o prédio de pedra. A CN Tower fica a sudoeste, em um próximo passeio.'},
];

// The arrivals with their places in this world, in order; those without a place are left out.
export function torontoArrivals(city){
  if(!city)return [];
  const places={'high-park-station':city.station,...Object.fromEntries((city.ttcStations??[]).map(s=>[s.id,s])),
    ...Object.fromEntries((city.corridorStations??[]).map(s=>[s.id,{...s,entrance:s.entrances.find(e=>e.main)?.position,arrivalRadius:4}]))};
  return TORONTO_ARRIVALS.filter(a=>places[a.id]?.destination).map(a=>{
    const place=places[a.id];
    return {...a,destination:place.destination,arrivalRadius:place.arrivalRadius??4,entrance:place.entrance?.position??place.entrance};
  });
}
// The objective: the first arrival not reached in walking order, skipping the corridor's discoveries.
export const nextArrival=(arrivals,hasArrived)=>arrivals.find(a=>!a.discovery&&!hasArrived(a.id))??null;
// Arrivals within reach of a point that are not recorded yet (any order).
export const reachedArrivals=(arrivals,[x,z],hasArrived)=>arrivals.filter(a=>!hasArrived(a.id)&&Math.hypot(a.destination[0]-x,a.destination[1]-z)<=a.arrivalRadius);
