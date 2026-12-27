// Spec 0106 (V18): the authored points of the delivery jobs. A point is a public pedestrian spot that already exists in the game:
// an interaction anchor of a landmark (`anchor`, the safe standing point of spawn-link.js), a TTC station arrival (`station`)
// or a sidewalk spot on the mapped walk network (`xz`, snapped to a footway node by tools/build-job-routes.mjs).
// Nothing here is a private building, a person or a relationship: a giver is a fixed spot with a "?", a receiver is a spot
// that takes a parcel. `giver:true` marks the fixed job-givers; every point can receive.
// Walking distances between points live in job-routes.js, generated from the game's own walk network (never straight lines).
export const MAX_JOB_METRES=1000;       // approved: at most 1 km along a reachable walking route
export const MIN_JOB_METRES=120;        // tunable default: a delivery is never next door
export const JOB_REWARD_REF='delivery'; // the amount lives in economy.js PRICES.delivery

export const JOB_POINTS=Object.freeze([
  // Bloor St W, where the game starts
  {id:'bloor-west-start',name:'Bloor St W at the High Park gate',district:'Bloor West',xz:[-29.2,-121.2],giver:true}, // the game's start (regions.js TORONTO_MAIN_GATE)
  {id:'high-park-station',name:'High Park Station',district:'Bloor West',xz:[-106,-185],giver:true},
  {id:'keele-station',name:'Keele Station',district:'Bloor West',xz:[410,-337],giver:true},
  {id:'dundas-west-station',name:'Dundas West Station',district:'Bloor West',xz:[963,-505]},
  // Chinatown and Baldwin Village
  {id:'chinatown-spadina-dundas',name:'Spadina Ave & Dundas St W',district:'Chinatown',anchor:'chinatown:spadina-dundas'},
  {id:'chinatown-spadina-baldwin',name:'Spadina Ave & Baldwin St',district:'Chinatown',anchor:'chinatown:spadina-baldwin',giver:true},
  {id:'chinatown-baldwin-village',name:'Baldwin Village',district:'Chinatown',anchor:'chinatown:baldwin-village'},
  {id:'chinatown-dundas-mccaul',name:'Dundas St W & McCaul St',district:'Chinatown',anchor:'chinatown:dundas-mccaul'},
  {id:'st-patrick-station',name:'St Patrick Station',district:'Chinatown',anchor:'chinatown:st-patrick'},
  // Downtown
  {id:'osgoode-station',name:'Osgoode Station',district:'Downtown',station:'osgoode-station',giver:true},
  {id:'st-andrew-station',name:'St Andrew Station',district:'Downtown',station:'st-andrew-station'},
  {id:'union-station',name:'Union Station',district:'Downtown',station:'union-station'},
  // Spec 0183: Yonge Street from Dundas to Bloor, around Kream (526 Yonge St), so a player short of money always has a pickup close by.
  {id:'queen-station',name:'Queen Station',district:'Downtown',station:'queen-station',giver:true},
  {id:'dundas-station',name:'Dundas Station',district:'Downtown',station:'dundas-station'},
  {id:'college-station',name:'College Station',district:'Yonge St',station:'college-station',giver:true},
  {id:'wellesley-station',name:'Wellesley Station',district:'Yonge St',station:'wellesley-station',giver:true},
  {id:'bloor-yonge-station',name:'Bloor-Yonge Station',district:'Yonge St',station:'bloor-yonge-station',giver:true},
  {id:'yonge-carlton',name:'Yonge St at Carlton St',district:'Yonge St',xz:[6522,-1110],giver:true},
  {id:'yonge-irwin',name:'Yonge St at Irwin Ave',district:'Yonge St',xz:[6524,-1385],giver:true},
  {id:'yonge-st-joseph',name:'Yonge St at St Joseph St',district:'Yonge St',xz:[6520,-1490]},
  // Spec 0183: more of the subway line across the middle of the map.
  {id:'queens-park-station',name:"Queen's Park Station",district:'University',station:'queens-park-station',giver:true},
  {id:'museum-station',name:'Museum Station',district:'University',station:'museum-station'},
  {id:'st-george-station',name:'St George Station',district:'University',station:'st-george-station',giver:true},
  {id:'spadina-station',name:'Spadina Station',district:'Annex',station:'spadina-station'},
  {id:'bay-station',name:'Bay Station',district:'Yorkville',station:'bay-station',giver:true},
  // St Clair West, Forest Hill and Casa Loma
  {id:'tower-hill-plaza',name:'Tower Hill Plaza',district:'St Clair West',anchor:'tower-hill-plaza:entrance',giver:true},
  {id:'parkwood-6',name:'6 Parkwood Ave',district:'St Clair West',anchor:'parkwood-6:entrance'},
  {id:'montclair-parkette',name:'Montclair Parkette',district:'St Clair West',anchor:'montclair-parkette:planters'},
  {id:'st-clair-west-station',name:'St Clair West Station',district:'St Clair West',station:'st-clair-west-station'},
  {id:'wychwood-library',name:'Wychwood Library',district:'Wychwood',anchor:'wychwood-library:entrance',giver:true},
  {id:'loblaws-st-clair',name:'St Clair Ave W at Loblaws',district:'Wychwood',anchor:'loblaws-st-clair:street-view'},
  {id:'casa-loma-front',name:'Casa Loma, front lawn',district:'Casa Loma',anchor:'casa-loma:front-view'},
  {id:'casa-loma-west',name:'Casa Loma, west side',district:'Casa Loma',anchor:'casa-loma:west-view',giver:true},
  {id:'casa-loma-baldwin-steps',name:'Baldwin Steps',district:'Casa Loma',anchor:'casa-loma:baldwin-steps'},
  {id:'casa-loma-spadina-austin',name:'Spadina Rd & Austin Terrace',district:'Casa Loma',anchor:'casa-loma:spadina-austin'},
  // Eglinton West and Broadway
  {id:'eglinton-station',name:'Eglinton Station',district:'Midtown',station:'eglinton-station',giver:true},
  {id:'ec-toronto',name:'124 Eglinton Ave W',district:'Midtown',anchor:'ec-toronto:entrance'},
  {id:'north-toronto-community-centre',name:'North Toronto Memorial Community Centre',district:'Midtown',anchor:'north-toronto-community-centre:entrance'},
  {id:'northern-district-library',name:'Northern District Library',district:'Midtown',anchor:'northern-district-library:entrance'},
  {id:'the-parker',name:'The Parker, Redpath Ave',district:'Midtown',anchor:'the-parker:lobby',giver:true},
  {id:'line-5-condos',name:'Line 5 Condos, Broadway Ave',district:'Midtown',anchor:'line-5-condos:entrance'},
  {id:'redpath-parkette',name:'Redpath Avenue Parkette',district:'Midtown',anchor:'redpath-parkette:entrance'},
  {id:'north-toronto-collegiate',name:'North Toronto Collegiate Institute',district:'Midtown',anchor:'north-toronto-collegiate:entrance'},
]);
export const JOB_GIVERS=JOB_POINTS.filter(p=>p.giver);

// Position of a point from the live data. `anchors`: spawn-link.js anchors; `stations`: {id, destination} (corridor stations).
export function resolvePoint(point,{anchors=[],stations=[]}={}){
  if(point.xz)return [...point.xz];
  if(point.anchor)return anchors.find(a=>a.id===point.anchor)?.position?.slice()??null;
  if(point.station){const s=stations.find(x=>x.id===point.station);return s?.destination?.slice()??null;}
  return null;
}
export const pointById=id=>JOB_POINTS.find(p=>p.id===id)??null;
