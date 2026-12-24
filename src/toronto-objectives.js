import {schoolArrival} from './bishop-strachan.js';
import {broadwayAnchors} from './broadway-campus.js';
import {parkerEntrance} from './the-parker.js';
import {line5Entrance} from './line-5-condos.js';
import {parkwoodEntrance} from './parkwood.js';
import {ecEntrance,kushiEntrance} from './eglinton-west.js';
import {chinatownArrival} from './chinatown.js';
import {streetGrillEntrance} from './street-grill-bar.js';
import {casaLomaEntrance} from './casa-loma.js';
import {plazaArrival} from './tower-hill-plaza.js';
import {spadinaEntrance} from './spadina-house.js';
import {izakayaEntrance} from './baldwin-23.js';
import {LOOKOUT} from './riverdale-park.js';
import {sankofaArrival} from './downtown-east.js';
import {EXHIBITION_PLACES,exhibitionArrivals} from './exhibition-place.js';
import {villageShopAnchors} from './village-shops.js';
// Arrival points of the Toronto scene in walking order (docs/specs/0018): High Park Station
// (spec 0015), then east along Bloor St W to Keele and Dundas West. Reaching any of them records a
// discovery in `progress.arrivals` (never in the album); the objective points at the first one
// not yet reached. No memories, photos or stories are attached to them.
export const TORONTO_ARRIVALS=[
  {id:'high-park-station',name:'High Park',full:'High Park Station',
    reached:'You reached High Park Station (TTC Line 2). The door is as far as this walk goes; Bloor runs east to Keele.'},
  {id:'keele-station',name:'Keele',full:'Keele Station',
    reached:'You reached Keele Station, on Keele St. The platforms cross above the street; Dundas West is further along Bloor.'},
  {id:'dundas-west-station',name:'Dundas West',full:'Dundas West Station',
    reached:'You reached Dundas West Station, on Dundas St W. From here the 505 streetcar runs along Dundas; Bloor carries on east.'},
  // Spec 0019: the corridor's stations are discoveries on the way (a short note, no objective of
  // their own); the objective is Union Station, reached on foot.
  ...[['lansdowne-station','Lansdowne','on Lansdowne Ave'],['dufferin-station','Dufferin','on Dufferin St'],['ossington-station','Ossington','on Ossington Ave'],
    ['christie-station','Christie','across from Christie Pits'],['bathurst-station','Bathurst','on Bathurst St'],['spadina-station','Spadina','on Spadina Rd'],
    ['st-george-station','St George','on St George St · transfer between Lines 1 and 2'],['museum-station','Museum','at Queen\'s Park, next to the ROM'],
    ['queens-park-station',"Queen's Park",'on University Ave'],['st-patrick-station','St Patrick','on University Ave'],
    ['osgoode-station','Osgoode','on Queen St W'],['st-andrew-station','St Andrew','on King St W']]
    .map(([id,name,where])=>({id,name,full:name+' Station',discovery:true,reached:`${name} station discovered, ${where}. It is now available on the subway.`})),
  // Spec 0077 (V11): the Midtown stations, reached by subway (discoveries, never objectives).
  {id:'eglinton-station',name:'Eglinton',full:'Eglinton Station',discovery:true,
    reached:'Eglinton station discovered, at Yonge and Eglinton. Redpath Ave and Broadway Ave are to the northeast; 124 Eglinton Ave W is a short walk west.'},
  {id:'st-clair-west-station',name:'St Clair West',full:'St Clair West Station',discovery:true,
    reached:'St Clair West station discovered, on St Clair Ave W. Parkwood Ave is east along St Clair, past Spadina Rd.'},
  // Spec 0109: North York Centre, reached by subway like Midtown.
  {id:'sheppard-yonge-station',name:'Sheppard–Yonge',full:'Sheppard–Yonge Station',discovery:true,
    reached:'Sheppard–Yonge station discovered, at Yonge St and Sheppard Ave. The restaurants of Yonge St run north from here, past Mel Lastman Square; Emerald Park is just south.'},
  {id:'north-york-centre-station',name:'North York Centre',full:'North York Centre Station',discovery:true,
    reached:'North York Centre station discovered, at Empress Walk. Mel Lastman Square is across Yonge St, and more restaurants line the street north to Church Ave.'},
  // Spec 0134: Line 2 east of Broadview, along Danforth Ave.
  ...[['chester-station','Chester','on Danforth Ave at Chester Ave. Broadview Station is a short walk west; Pape Station is east.'],
    ['pape-station','Pape','at Danforth Ave and Pape Ave. Restaurants and bakeries fill both sides of Danforth.'],
    ['donlands-station','Donlands','on Danforth Ave at Donlands Ave. Greenwood Station is a few blocks east.'],
    ['greenwood-station','Greenwood','on Danforth Ave at Greenwood Ave, beside the old Greenwood yards.'],
    ['coxwell-station','Coxwell','at Danforth Ave and Coxwell Ave. Woodbine Station is three blocks east.'],
    ['woodbine-station','Woodbine','at Danforth Ave and Woodbine Ave. Walk south down Woodbine Ave, past Woodbine Park, to Woodbine Beach.']]
    .map(([id,name,where])=>({id,name,full:name+' Station',discovery:true,reached:`${name} station discovered, ${where} It is now available on the subway.`})),
  // Spec 0119: downtown east of University Ave, on foot or by subway (discoveries, never objectives).
  ...[['king-station','King','at Yonge St and King St. Union Station is south along Yonge St; the Financial District towers stand to the west.'],
    ['queen-station','Queen','at Yonge St and Queen St. The Eaton Centre is just to the north; Queen St runs east and west.'],
    ['dundas-station','Dundas','at Yonge St and Dundas St, beside Sankofa Square. Walk a block north to College Park and Carlton St.'],
    ['college-station','College','at Yonge St and Carlton St. College Park is at the doors; Wellesley Station is a short walk north.'],
    ['wellesley-station','Wellesley','on Yonge St at Wellesley St. Bloor St is a short walk north; Church St is a block east.'],
    ['bloor-yonge-station','Bloor–Yonge','at Yonge St and Bloor St, where Lines 1 and 2 meet. Yorkville is west along Bloor; Bloor St E leads east to Sherbourne.'],
    ['rosedale-station','Rosedale','on Crescent Rd, north of Bloor St. The Rosedale Valley ravine runs just to the south-east.'],
    ['bay-station','Bay','at Bay St and Bloor St. Yorkville and the shops of Bloor St W are around the corner.'],
    ['sherbourne-station','Sherbourne','at Sherbourne St and Bloor St E. Cabbagetown is south-east; the viaduct over the Don Valley is east along Bloor.'],
    ['castle-frank-station','Castle Frank','at Bloor St E, at the edge of the Don Valley. The Prince Edward Viaduct is just east; Broadview Station is one stop on.']]
    .map(([id,name,where])=>({id,name,full:name+' Station',discovery:true,reached:`${name} station discovered, ${where} It is now available on the subway.`})),
  {id:'sankofa-square',name:'Sankofa Square',full:'Sankofa Square · Yonge-Dundas',discovery:true,place:true,address:'1 Dundas St E',
    reached:'Sankofa Square discovered, at Yonge St and Dundas St: the square of screens and billboards, with the Eaton Centre beside it.'},
  // Spec 0133: Exhibition Place and the airport's mainland terminal (discoveries on the way, never objectives).
  ...EXHIBITION_PLACES.map(p=>({id:p.id,name:p.name,full:p.full,place:true,discovery:true,address:p.address,reached:p.reached})),
  // Spec 0127: Kream, a memory place (its memory is written later): a discovery at its door.
  {id:'kream',name:'Kream',full:'Kream · Yonge St',discovery:true,place:true,address:'526 Yonge St',
    reached:'You found Kream, at 526 Yonge St, just south of Breadalbane St. They sell Ddujjonku, the chewy pistachio sweet. Wellesley Station is a short walk north.'},
  // Spec 0114: Riverdale, reached by subway: Broadview Station, and the lookout of the park (a place discovery).
  {id:'broadview-station',name:'Broadview',full:'Broadview Station',discovery:true,
    reached:'Broadview station discovered. Riverdale Park is a ten-minute walk south on Broadview Ave; Danforth Ave and its restaurants start at the corner.'},
  {id:'riverdale-park',name:'Riverdale Park',full:'Riverdale Park · Sunset view',discovery:true,place:true,address:'Broadview Ave at Riverdale Park East',
    reached:'You reached the top of Riverdale Park. Downtown and the CN Tower stand across the Don Valley, right where the sun goes down.'},
  // Spec 0078 (V12): The Parker, a landmark discovery at its lobby on Redpath Ave (exterior only).
  {id:'the-parker',name:'The Parker',full:'The Parker',discovery:true,landmark:'the-parker',address:'200 Redpath Ave',
    reached:'You reached The Parker, at 200 Redpath Ave: 39 storeys of pale precast and glass, finished in 2022. Redpath Avenue Parkette is north along Redpath Ave, at Erskine Ave.'},
  // Spec 0079 (V13): Line 5 Condos, a landmark discovery at its lobby on Broadway Ave (exterior only).
  {id:'line-5-condos',name:'Line 5 Condos',full:'Line 5 Condos',discovery:true,landmark:'line-5-condos',address:'117 Broadway Ave',
    reached:'You reached Line 5 Condos, at 117 Broadway Ave: two glass towers of 38 and 39 storeys with zigzag balconies. The Parker is a short walk west along Broadway Ave, at Redpath Ave.'},
  // Spec 0081 (V14): 6 Parkwood Ave, a landmark discovery at its front door on Parkwood Ave (exterior only).
  {id:'parkwood-6',name:'6 Parkwood Ave',full:'6 Parkwood Ave',discovery:true,landmark:'parkwood-6',address:'6 Parkwood Ave',
    reached:'You reached 6 Parkwood Ave: a nine-storey condominium of grey panels and copper-toned columns that steps down toward St Clair Ave W. The front door is on Parkwood Ave; the street runs north between the houses.'},
  // Spec 0080 (V13.1): the Eglinton West corridor, landmark discoveries at their doors (exterior only).
  {id:'ec-toronto',name:'EC Toronto',full:'EC Toronto',discovery:true,landmark:'ec-toronto',address:'124 Eglinton Ave W',
    reached:'You reached EC Toronto, on the second floor of 124 Eglinton Ave W, west of Yonge St. Eglinton Station is back east along Eglinton Ave W.'},
  {id:'northern-district-library',name:'Northern District Library',full:'Toronto Public Library · Northern District',discovery:true,landmark:'northern-district-library',address:'40 Orchard View Blvd',
    reached:'You reached the Northern District Library, at 40 Orchard View Blvd: a concrete library from 1975 under a residential tower, a block north of Eglinton Ave W.'},
  {id:'sake-bar-kushi',name:'Sake Bar Kushi',full:'Sake Bar Kushi',discovery:true,landmark:'sake-bar-kushi',address:'257 Eglinton Ave W',
    reached:'You reached Sake Bar Kushi, at 257 Eglinton Ave W, just west of Oriole Pkwy. EC Toronto is back east along Eglinton Ave W.'},
  {id:'north-toronto-community-centre',name:'North Toronto Memorial Community Centre',full:'North Toronto Memorial Community Centre',discovery:true,landmark:'north-toronto-community-centre',address:'200 Eglinton Ave W',
    reached:'You reached the North Toronto Memorial Community Centre, at 200 Eglinton Ave W: the City gym, with a pool on its roof and Eglinton Park behind it.'},
  // Spec 0083 (V15): Chinatown at Spadina Ave & Dundas St W (a place discovery), and Street Grill Bar on Baldwin St
  // (a landmark discovery at its door, exterior only; its menu and any memory wait for the owner's content).
  {id:'chinatown',name:'Chinatown',full:'Chinatown · Spadina Ave & Dundas St W',discovery:true,place:true,address:'Spadina Ave & Dundas St W',
    reached:'Chinatown discovered, at Spadina Ave and Dundas St W. Shops and restaurants line both avenues; Baldwin St is a short walk north and east, past Beverley St.'},
  {id:'street-grill-bar',name:'Street Grill Bar',full:'Street Grill Bar',discovery:true,landmark:'street-grill-bar',address:'20 Baldwin St',
    reached:'You reached Street Grill Bar, at 20 Baldwin St in Baldwin Village. McCaul St is just east; Dundas St W and St Patrick Station are a few minutes south.'},
  {id:'japanese-yakitori-izakaya',name:'Japanese Yakitori Izakaya',full:'Japanese Yakitori Izakaya',discovery:true,landmark:'japanese-yakitori-izakaya',address:'23 Baldwin St',
    reached:'You reached 23 Baldwin St, across the street from Street Grill Bar: Japanese Yakitori Izakaya and Light café share the front.'},
  // Spec 0085 (V15.02): Casa Loma (a landmark discovery in front of its porte-cochère, from outside; no rooms, tours or tickets).
  {id:'casa-loma',name:'Casa Loma',full:'Casa Loma',discovery:true,landmark:'casa-loma',address:'1 Austin Terrace',
    reached:'You reached Casa Loma, at 1 Austin Terrace. Spadina Rd leads back north to St Clair Ave W and Parkwood Ave; the Baldwin Steps go down to Davenport Rd.'},
  // Spec 0088: Tower Hill Plaza, the lawn between St Clair Ave W and the Tower Hill towers (a landmark discovery on its trail).
  {id:'tower-hill-plaza',name:'Tower Hill Plaza',full:'Tower Hill Plaza',discovery:true,landmark:'tower-hill-plaza',address:'St Clair Ave W at Walmer Rd',
    reached:'Tower Hill Plaza discovered: the lawn between St Clair Ave W and the Tower Hill towers, with its stone wall, rocks and young trees. Spadina Rd is a short walk east.'},
  // Revisão 1: Spadina House (Spadina Museum), across Spadina Rd from Casa Loma (outside only).
  {id:'spadina-museum',name:'Spadina Museum',full:'Spadina Museum',discovery:true,landmark:'spadina-house',address:'285 Spadina Rd',
    reached:'You reached Spadina Museum, the Austin family house at 285 Spadina Rd. Casa Loma stands across Spadina Rd; the Baldwin Steps start just south of the gate.'},
  {id:'union-station',name:'Union',full:'Union Station',objective:'Get to Union Station',
    reached:'You reached Union Station, on Front St W. The subway is down the TTC stairs; the rail terminal is the stone building. The CN Tower is to the southwest: follow Lower Simcoe St down to Bremner Blvd.'},
  // Spec 0043: the CN Tower is a landmark discovery (its entrance at 290 Bremner Blvd, OSM node
  // 768961090), the objective after Union. Exterior only: no elevator, no observation deck.
  {id:'cn-tower',name:'CN Tower',full:'CN Tower',objective:'Get to the CN Tower',landmark:'cn-tower',address:'290 Bremner Blvd',
    reached:'You reached the CN Tower, at 290 Bremner Blvd: 553.33 m of concrete since 1976. Ripley\'s Aquarium is next door, the Rogers Centre is to the west and the Roundhouse to the south.'},
  // Spec 0072: the waterfront's places, discoveries on the way (never an objective of their own).
  {id:'harbourfront-centre',name:'Harbourfront Centre',full:'Harbourfront Centre',discovery:true,place:true,address:'235 Queens Quay W',
    reached:'Harbourfront Centre discovered, at 235 Queens Quay W. The Power Plant gallery and the WaveDecks are along the water.'},
  {id:'hto-park',name:'HTO Park',full:'HTO Park',discovery:true,place:true,address:'339 Queens Quay W',
    reached:'HTO Park discovered: the city beach with the yellow umbrellas, at 339 Queens Quay W.'},
  {id:'toronto-music-garden',name:'Music Garden',full:'Toronto Music Garden',discovery:true,place:true,address:'479 Queens Quay W',
    reached:'Toronto Music Garden discovered, at 479 Queens Quay W: six gardens after the movements of Bach\'s first cello suite.'},
  // Spec 0073 (V7): the harbour east of York St.
  {id:'love-park',name:'Love Park',full:'Love Park',discovery:true,place:true,address:'96 Queens Quay W',
    reached:'Love Park discovered, at 96 Queens Quay W: the heart-shaped walk and pond, on the site of an old Gardiner ramp.'},
  {id:'harbour-square',name:'Harbour Square',full:'Harbour Square Park',discovery:true,place:true,address:'1 Harbour Square',
    reached:'Harbour Square discovered: the park and promenade between Bay St and the ferry docks.'},
  {id:'jack-layton-ferry-terminal',name:'Ferry Terminal',full:'Jack Layton Ferry Terminal',discovery:true,place:true,address:'9 Queens Quay W',
    reached:'Jack Layton Ferry Terminal discovered, at 9 Queens Quay W. Buy a ticket at the counter, pass the gate and take one of the three boats: Hanlan\'s Point, Centre Island or Ward\'s Island.'},
  // Spec 0075 (V9): Centre Island, reached by ferry. Discoveries on the way, never objectives.
  {id:'centre-island-dock',name:'Centre Island Dock',full:'Centre Island Ferry Dock',discovery:true,place:true,address:'Centre Island, Toronto Islands',
    reached:'Centre Island Ferry Dock discovered. Centreville is to the east and the beach is to the south, over the lagoon bridge.'},
  {id:'centreville-ferris-wheel',name:'Ferris Wheel',full:'Centreville Ferris Wheel',discovery:true,place:true,address:'Centreville Amusement Park',
    reached:'The Centreville Ferris Wheel discovered, at the heart of the amusement park.'},
  {id:'centreville-carousel',name:'Antique Carousel',full:'Antique Carousel',discovery:true,place:true,address:'Centreville Amusement Park',
    reached:'The Antique Carousel discovered, with its painted horses under a red roof.'},
  {id:'centreville-coaster',name:'Mine Coaster',full:'Toronto Island Mine Coaster',discovery:true,place:true,address:'Centreville Amusement Park',
    reached:'The Toronto Island Mine Coaster discovered, a red track winding over the park.'},
  {id:'centreville-maze',name:'Hedge Maze',full:'William Meany Maze',discovery:true,place:true,address:'Centre Island',
    reached:'The William Meany Maze discovered: green hedges and a single way in.'},
  {id:'far-enough-farm',name:'Far Enough Farm',full:'Far Enough Farm',discovery:true,place:true,address:'Centreville Amusement Park',
    reached:'Far Enough Farm discovered, the barnyard at the east end of Centreville.'},
  {id:'franklin-garden',name:'Franklin Garden',full:"Franklin Children's Garden",discovery:true,place:true,address:'Centre Island',
    reached:"Franklin Children's Garden discovered, a children's garden between the lagoon and the beach."},
  // Spec 0076 (V10): Hanlan's Point and Ward's Island, discoveries on the way (never objectives).
  {id:'hanlans-point-dock',name:"Hanlan's Point Dock",full:"Hanlan's Point Ferry Dock",discovery:true,place:true,address:"Hanlan's Point, Toronto Islands",
    reached:"Hanlan's Point Ferry Dock discovered. The path leads south along the lake to the beach and Gibraltar Point."},
  {id:'hanlans-point-statue',name:'Ned Hanlan',full:'Ned Hanlan Statue',discovery:true,place:true,address:"Hanlan's Point",
    reached:"The Ned Hanlan statue discovered: the champion oarsman the point is named after."},
  {id:'hanlans-point-beach',name:"Hanlan's Beach",full:"Hanlan's Point Beach",discovery:true,place:true,address:"Hanlan's Point, Toronto Islands",
    reached:"Hanlan's Point Beach discovered: the long sand along Lake Ontario."},
  {id:'gibraltar-point-lighthouse',name:'Gibraltar Lighthouse',full:'Gibraltar Point Lighthouse',discovery:true,place:true,address:'Gibraltar Point, Toronto Islands',
    reached:'Gibraltar Point Lighthouse discovered, built in 1808: the oldest standing lighthouse on the Great Lakes.'},
  {id:'wards-island-dock',name:"Ward's Island Dock",full:"Ward's Island Ferry Dock",discovery:true,place:true,address:"Ward's Island, Toronto Islands",
    reached:"Ward's Island Ferry Dock discovered. The cottages and the boardwalk start right here."},
  {id:'wards-island-community',name:"Ward's Community",full:"Ward's Island Community",discovery:true,place:true,address:"Ward's Island",
    reached:"Ward's Island Community discovered: small cottages on car-free lanes, with Algonquin Island across the bridge."},
  {id:'wards-island-beach',name:"Ward's Beach",full:"Ward's Island Beach",discovery:true,place:true,address:"Ward's Island, Toronto Islands",
    reached:"Ward's Island Beach discovered: a quiet beach looking out to the lake."},
  {id:'centre-island-beach',name:'Centre Island Beach',full:'Centre Island Beach',discovery:true,place:true,address:'Centre Island, Toronto Islands',
    reached:'Centre Island Beach discovered: sand, umbrellas and Lake Ontario to the horizon.'},
  {id:'north-toronto-collegiate',name:'North Toronto CI',full:'North Toronto Collegiate Institute',place:true,discovery:true,address:'17 Broadway Ave',reached:'North Toronto Collegiate Institute discovered.'},
  {id:'ntci-athletics',name:'North Toronto Field',full:'North Toronto Collegiate Field',place:true,discovery:true,address:'Broadway Ave',reached:'North Toronto Collegiate Field discovered.'},
  {id:'st-monicas-church',name:"St. Monica's Church",full:"St. Monica's Catholic Church",place:true,discovery:true,address:'44 Broadway Ave',reached:"St. Monica's Catholic Church discovered."},
  // Spec 0104: a discovery on the way, never an objective.
  {id:'bishop-strachan',name:'Bishop Strachan',full:'The Bishop Strachan School',place:true,discovery:true,address:'298 Lonsdale Rd',reached:'The Bishop Strachan School discovered, a grand stone school around its forecourt garden.'},
];

// The arrivals with their places in this world, in order; those without a place are left out.
const kreamArrival=landmarks=>{const a=villageShopAnchors((landmarks??[]).filter(l=>l.id==='shop-156529595')).find(a=>a.id==='shop:kream');return a?{kream:{destination:a.position,entrance:a.position,arrivalRadius:4}}:{};};
export function torontoArrivals(city){
  if(!city)return [];
  const places={...Object.fromEntries(broadwayAnchors(city.landmarks?.landmarks).map(a=>[a.landmark,{entrance:a.position,destination:a.position,arrivalRadius:7}])),
    ...(schoolArrival(city.landmarks?.landmarks)?{'bishop-strachan':schoolArrival(city.landmarks.landmarks)}:{}),
    'high-park-station':city.station,...Object.fromEntries((city.ttcStations??[]).map(s=>[s.id,s])),
    ...Object.fromEntries((city.corridorStations??[]).map(s=>[s.id,{...s,entrance:s.entrances.find(e=>e.main)?.position,arrivalRadius:4}])),
    // Spec 0043: a landmark's arrival is its mapped entrance (reached within 7 m, from outside).
    // Spec 0078: The Parker has no mapped entrance node: its lobby door comes from its outline (the-parker.js).
    ...Object.fromEntries((city.landmarks?.landmarks??[]).filter(l=>l.id==='the-parker').map(l=>{const e=parkerEntrance(l);return [l.id,{destination:e.point,entrance:e.point,arrivalRadius:7}];})),
    // Spec 0079: Line 5 Condos has no mapped entrance node either: its lobby door comes from its outline (line-5-condos.js).
    ...Object.fromEntries((city.landmarks?.landmarks??[]).filter(l=>l.id==='line-5-condos').map(l=>{const e=line5Entrance(l);return [l.id,{destination:e.point,entrance:e.point,arrivalRadius:7}];})),
    // Spec 0081: 6 Parkwood Ave's front door comes from its outline too (parkwood.js).
    ...Object.fromEntries((city.landmarks?.landmarks??[]).filter(l=>l.id==='parkwood-6').map(l=>{const e=parkwoodEntrance(l);return [l.id,{destination:e.point,entrance:e.point,arrivalRadius:7}];})),
    // Spec 0080: EC Toronto and Sake Bar Kushi have no mapped entrance nodes: their doors come from their outlines (eglinton-west.js).
    ...Object.fromEntries((city.landmarks?.landmarks??[]).filter(l=>l.id==='ec-toronto'||l.id==='sake-bar-kushi').map(l=>{const e=(l.id==='ec-toronto'?ecEntrance:kushiEntrance)(l);return [l.id,{destination:e.point,entrance:e.point,arrivalRadius:7}];})),
    // Spec 0083: Street Grill Bar's door comes from its outline (street-grill-bar.js); Chinatown is its corner.
    ...Object.fromEntries((city.landmarks?.landmarks??[]).filter(l=>l.id==='japanese-yakitori-izakaya').map(l=>{const e=izakayaEntrance(l);return [l.id,{destination:e.point,entrance:e.point,arrivalRadius:7}];})),
    ...Object.fromEntries((city.landmarks?.landmarks??[]).filter(l=>l.id==='street-grill-bar').map(l=>{const e=streetGrillEntrance(l);return [l.id,{destination:e.point,entrance:e.point,arrivalRadius:7}];})),
    ...Object.fromEntries((city.landmarks?.landmarks??[]).filter(l=>l.id==='casa-loma').map(l=>{const e=casaLomaEntrance(l);return [l.id,{destination:e.point,entrance:e.point,arrivalRadius:7}];})), // spec 0085
    ...Object.fromEntries((city.landmarks?.landmarks??[]).filter(l=>l.id==='spadina-house').map(l=>{const e=spadinaEntrance(l);return [l.id,{destination:e.point,entrance:e.point,arrivalRadius:7}];})), // revisão 1
    ...(city.landmarks?.landmarks?.some(l=>l.id==='tower-hill-plaza')?{'tower-hill-plaza':{...plazaArrival(),entrance:plazaArrival().destination}}:{}), // spec 0088
    ...(city.landmarks?.landmarks?.length?{chinatown:{...chinatownArrival(),entrance:chinatownArrival().destination}}:{}),
    ...Object.fromEntries((city.landmarks?.landmarks??[]).filter(l=>l.entrances?.[0]).map(l=>{const e=l.id==='cn-tower'?l.entrances.find(e=>e.osmId===768961090)??l.entrances[0]:l.entrances[0];
      return [l.id,{destination:e.point,entrance:e.point,arrivalRadius:7}];})),
    ...kreamArrival(city.landmarks?.landmarks), // spec 0127
    ...(city.corridorStations?.length?{'sankofa-square':sankofaArrival()}:{}), // Spec 0119
    ...exhibitionArrivals(), // Spec 0133
    ...(city.riverdale?{'riverdale-park':{destination:[LOOKOUT.x,LOOKOUT.z],entrance:[LOOKOUT.x,LOOKOUT.z],arrivalRadius:14}}:{}), // spec 0114
    ...Object.fromEntries(Object.entries(city.waterfront?.places??{}).map(([id,point])=>[id,{destination:point,entrance:point,arrivalRadius:12}]))};
  return TORONTO_ARRIVALS.filter(a=>places[a.landmark??a.id]?.destination).map(a=>{
    const place=places[a.landmark??a.id];
    return {...a,destination:place.destination,arrivalRadius:place.arrivalRadius??4,entrance:place.entrance?.position??place.entrance};
  });
}
// The objective: the first arrival not reached in walking order, skipping the corridor's discoveries.
// Spec 0043: `first` puts some objectives ahead of the walking order (the game now starts at the
// CN Tower: the tower, then Union, then the Bloor stations).
// Where she can go next from where she stands: the closest place not reached yet (she starts at home, spec 0123, not at the gate).
export const closestArrival=(arrivals,hasArrived,[x,z])=>arrivals.filter(a=>!hasArrived(a.id))
  .reduce((best,a)=>{const metres=Math.hypot(a.destination[0]-x,a.destination[1]-z);return !best||metres<best.metres?{a,metres}:best;},null)?.a??null;
export const nextArrival=(arrivals,hasArrived,first=[])=>first.map(id=>arrivals.find(a=>a.id===id)).find(a=>a&&!hasArrived(a.id))??
  arrivals.find(a=>!a.discovery&&!hasArrived(a.id))??null;
// Arrivals within reach of a point that are not recorded yet (any order).
export const reachedArrivals=(arrivals,[x,z],hasArrived)=>arrivals.filter(a=>!hasArrived(a.id)&&Math.hypot(a.destination[0]-x,a.destination[1]-z)<=a.arrivalRadius);
