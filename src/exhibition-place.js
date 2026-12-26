// Spec 0133: Exhibition Place (the CNE grounds), Fort York and Bathurst Quay, with the mainland terminal of Billy Bishop Toronto City Airport.
// Test points, discoveries and the airport drop-off. Positions are in the scene's local metres (x east, z south); `yaw` 0 faces north.
// SOURCE: OSM (ODbL). ESTIMATED: the heights and the colours of the models (tools/landmarks/exhibition-place.mjs).
import {localToLatLon} from './geo.js';
import {midwayPoint,MIDWAY_MAIN} from './cne-midway.js'; // Spec 0174

export const BILLY_BISHOP_REGION='billy-bishop';
export const DROP_OFF_ENTRY='drop-off';
// Where the car stops: on the loop road at the foot of Eireann Quay, in front of 2 Eireann Quay (the airport's mainland terminal, whose
// pedestrian tunnel and ferry lead to the island terminal). The farewell ride (spec 0129) arrives here.
export const DROP_OFF={position:[5452,2020],yaw:3.14};
// The memory of the airport (the last one, released only after nearly all the others) is not written yet: this is its prepared spot, a few
// steps from the drop-off and in front of the terminal door, with nothing in it.
export const AIRPORT_MEMORY_SPOT={id:'billy-bishop:memory',label:'Billy Bishop Toronto City Airport · the last memory',position:[5443,2036],yaw:3.14,content:'pending'};

export const CNE_POINTS=Object.freeze({
  'billy-bishop:drop-off':{label:'Billy Bishop Toronto City Airport · drop-off',position:DROP_OFF.position,yaw:DROP_OFF.yaw,landmark:'billy-bishop-terminal'},
  'billy-bishop:memory':{label:AIRPORT_MEMORY_SPOT.label,position:AIRPORT_MEMORY_SPOT.position,yaw:AIRPORT_MEMORY_SPOT.yaw,landmark:'billy-bishop-terminal'},
  'bmo-field':{label:'BMO Field',position:[3700,2032],yaw:-2.77,landmark:'bmo-field'},
  'coca-cola-coliseum':{label:'Coca-Cola Coliseum',position:[4010,1767],yaw:-2.83,landmark:'coca-cola-coliseum'},
  'princes-gates':{label:"Princes' Gates",position:[4461,1959],yaw:-1.15,landmark:'princes-gates'},
  'enercare-centre':{label:'Enercare Centre',position:[4299,1785],yaw:-2.77,landmark:'enercare-centre'},
  'fort-york':{label:'Fort York',position:[4948,1462],yaw:-1.67,landmark:'fort-york'},
  [MIDWAY_MAIN]:(({label,position,yaw,landmark})=>({label,position,yaw,landmark}))(midwayPoint(MIDWAY_MAIN)), // Spec 0174: the CNE midway, west gateway
});
export const exhibitionAnchors=()=>Object.entries(CNE_POINTS).map(([id,p])=>({id,landmark:p.landmark??id,label:p.label,position:p.position,yaw:p.yaw}));
// Discoveries on the way (never objectives): reached within `radius` m of their point.
export const EXHIBITION_PLACES=Object.freeze([
  {id:'bmo-field',name:'BMO Field',full:'BMO Field',address:"170 Princes' Blvd",reached:'BMO Field discovered: the home of Toronto FC, on the CNE grounds.'},
  {id:'coca-cola-coliseum',name:'Coca-Cola Coliseum',full:'Coca-Cola Coliseum',address:'45 Manitoba Dr',reached:'Coca-Cola Coliseum discovered, the arena of Exhibition Place.'},
  {id:'princes-gates',name:"Princes' Gates",full:"Princes' Gates",address:"Princes' Blvd",reached:"Princes' Gates discovered: the 1927 stone gateway to the Canadian National Exhibition."},
  {id:'cne-midway',name:'CNE Midway',full:'CNE Midway',address:'Exhibition Place',reached:'The CNE Midway discovered: the Superwheel, the games of skill and the food row of the Canadian National Exhibition.'},
  {id:'billy-bishop:drop-off',name:'Billy Bishop Airport',full:'Billy Bishop Toronto City Airport',address:'2 Eireann Quay',reached:'Billy Bishop Toronto City Airport: the island terminal is across the Western Gap, through the tunnel or by the ferry.'},
]);
export const exhibitionArrivals=()=>Object.fromEntries(EXHIBITION_PLACES.map(p=>{const at=CNE_POINTS[p.id].position;return [p.id,{destination:at,entrance:at,arrivalRadius:16}];}));
// The region's entry in `regionManifest`: the same city data, entered at the drop-off (the farewell ride's arrival, spec 0129).
export const billyBishopRegion=origin=>({
  id:BILLY_BISHOP_REGION,name:'Billy Bishop Toronto City Airport',loader:'toronto-city',origin,
  entries:{[DROP_OFF_ENTRY]:{geo:localToLatLon(DROP_OFF.position,{lat:43.65235,lon:-79.465}),yaw:DROP_OFF.yaw}},
  portals:[],
});

// The smallest oriented box around a ring: centre, unit axes (U along the longer side) and half sizes. Works in any frame (global or a landmark's own).
export function orientedBox(ring){
  let best=null;
  for(let a=0;a<180;a+=1){
    const t=a*Math.PI/180,c=Math.cos(t),s=Math.sin(t),u=ring.map(p=>p[0]*c+p[1]*s),v=ring.map(p=>-p[0]*s+p[1]*c),
      w=Math.max(...u)-Math.min(...u),h=Math.max(...v)-Math.min(...v);
    if(!best||w*h<best.area)best={area:w*h,t,u0:Math.min(...u),u1:Math.max(...u),v0:Math.min(...v),v1:Math.max(...v),w,h};
  }
  let {t,u0,u1,v0,v1,w,h}=best;
  // Turned a quarter: the new u is the old v, and the new v is minus the old u.
  if(h>w){t+=Math.PI/2;[u0,u1,v0,v1,w,h]=[v0,v1,-u1,-u0,h,w];}
  const c=Math.cos(t),s=Math.sin(t),U=[c,s],V=[-s,c],mu=(u0+u1)/2,mv=(v0+v1)/2;
  return {c:[mu*U[0]+mv*V[0],mu*U[1]+mv*V[1]],U,V,hu:w/2,hv:h/2,yaw:-t};
}

// The Princes' Gates' walls: the two piers of the arch, the colonnades and the end pavilions, as rectangles in the gate's own frame.
// The outline as a whole is not solid: the road and the people walk through the arch.
export const princesGatesRects=half=>[[-7.2,6,5],[7.2,6,5],...[-1,1].flatMap(s=>[[s*28,29,2.2],[s*(half-5),8,5.4]])];
export function princesGatesRings(ring){
  const o=orientedBox(ring);
  return princesGatesRects(o.hu).map(([u,w,d])=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[o.c[0]+(u+a*w/2)*o.U[0]+b*d/2*o.V[0],o.c[1]+(u+a*w/2)*o.U[1]+b*d/2*o.V[1]]));
}
