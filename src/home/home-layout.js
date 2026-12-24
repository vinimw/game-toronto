// Spec 0118 (V20): the plan of the apartment at 6 Parkwood Ave, read from the owner's walkthrough video. Pure data and pure
// functions: the art (home-art.js), the collisions, the camera and the tests share these numbers. No unit number, no personal
// document and no frame of the video is in the repository.
//
// Plan metres (estimated by eye from the video): x east, z south; the front door is at the south end and the balcony at the north.
// The avatars stand 1.9 to 2 m tall, so the whole home is drawn HOME_SCALE times larger; `toWorld` converts.
export const HOME_ID='parkwood-home';
export const HOME_NAME='6 Parkwood Ave';
export const HOME_SCALE=1.2;
export const HOME_RADIUS=.28; // world metres: her collision radius indoors (doors and aisles are narrower than a sidewalk)
export const CEILING=2.75;

// Room to walk (spec 0118, revision 1). The plan below keeps the proportions read from the video; the free floor between the furniture is
// stretched where she walks: [from, to, metres added]. Furniture is never stretched: it keeps its size and moves with its spot.
const WIDER={x:[[.7,3.6,2.6]],z:[[.5,.61,.6],[3.36,4.99,1],[5.22,5.25,.5],[7.39,7.44,.5],[10.9,11.2,.25],[11.46,11.52,.4],[12.72,12.76,.7]]},BALCONY=[-.6,-.45,.7];
const spread=(bands,v)=>bands.reduce((sum,[a,b,add])=>sum+add*Math.min(1,Math.max(0,(v-a)/(b-a))),v);
export const spreadPoint=([x,z])=>[spread(WIDER.x,x),spread(WIDER.z,z)-BALCONY[2]*Math.min(1,Math.max(0,(BALCONY[1]-z)/(BALCONY[1]-BALCONY[0])))];
// The plan x that ends up `metres` east of where plan x `from` does.
export const eastOf=(from,metres)=>{let a=-10,b=20;const goal=spread(WIDER.x,from)+metres;for(let i=0;i<40;i++){const m=(a+b)/2;spread(WIDER.x,m)<goal?a=m:b=m;}return (a+b)/2;};
// Sets of pieces that move as one: every piece that fits inside `area` follows `by`.
const SETS=[
  {area:[1.9,.05,2.8,.7],by:[2.35,.1]}, // door mat
  {area:[3.6,2.47,4,2.86],by:[3.97,2.69]},{area:[3.2,2.52,3.6,2.86],by:[3.97,2.69]}, // lamp and the bags at its foot
  {id:'table',area:[2.05,.95,3.8,2.52],by:[2.95,1.75]},
  {area:[3,2.86,4,4.78],by:[3.97,4.1]},{area:[3.4,4.78,4,6.85],by:[3.97,5.8]}, // sofa; moving bags
  {area:[.77,4.4,1.8,5],by:[1.15,4.99]},{area:[1.78,7.3,2.6,7.95],by:[2.7,7.95]}, // the two televisions
  {area:[0,5.7,2.3,7.39],by:[.3,6.55]},
  {id:'front-door',area:[2.38,12.761,3.42,12.95],by:[2.9,12.85]},{area:[1.3,10.58,2.12,10.72],by:[2.1,10.62]}, // the front door and the bathroom's
  {area:[3.6,11.1,4,12.05],by:[3.97,11.6]}, // console
  {area:[.12,10.55,.38,11.35],by:[.25,10.9]},{area:[.42,11.2,1.08,12.15],by:[.73,12.1]},{area:[1.12,11.4,2.2,12.15],by:[2.15,12.1]}, // robe, toilet, vanity
  {area:[.1,-1.45,1,-.61],by:[.54,-.97]},{area:[1.1,-1.6,1.95,-.61],by:[1.5,-1.2]},{area:[2.9,-1.45,3.75,-.61],by:[3.32,-.97]}, // balcony
];
const SMALL=.7,EDGE=.1;
// How far a piece with this footprint moves, [dx,dz], or null when it stretches with the floor (walls, counters, the tub).
export function moveOf([x0,z0,x1,z1]){
  const w=x1-x0,d=z1-z0,x=(x0+x1)/2,z=(z0+z1)/2;
  const set=SETS.find(({area:[a,b,c,e]})=>x0>=a-EDGE&&x1<=c+EDGE&&z0>=b-EDGE&&z1<=e+EDGE),by=set?.by??(Math.max(w,d)<SMALL?[x,z]:null);
  if(!by)return null;
  const to=spreadPoint(by);return [to[0]-by[0],to[1]-by[1]];
}
export const placed=([x,z])=>{const [dx,dz]=moveOf([x,z,x,z]);return [x+dx,z+dz];};
export const toWorld=at=>placed(at).map(v=>v*HOME_SCALE);

// Walls as centre lines. `camera:false`: glass and railings, which the camera sees through.
export const WALLS=[
  {id:'east',a:[4,0],b:[4,12.9]},
  {id:'entry-south',a:[2.2,12.9],b:[4,12.9]},
  {id:'entry-west',a:[2.2,11.4],b:[2.2,12.9]},
  {id:'entry-west-jamb',a:[2.2,10.5],b:[2.2,10.6]},
  {id:'entry-jog',a:[2.2,10.5],b:[2.75,10.5]},
  {id:'hall-west',a:[2.75,8.1],b:[2.75,10.5]},
  {id:'bedroom-south',a:[0,8.1],b:[2.75,8.1]},
  {id:'west',a:[0,0],b:[0,8.1]},
  {id:'bedroom-north',a:[0,5.05],b:[2.7,5.05]},
  {id:'bedroom-panel',a:[2.7,7.1],b:[2.7,8.1]},
  // The bathroom runs west from its door: vanity and toilet along the left (south) wall, the tub across the far end.
  {id:'bath-west',a:[-.5,10.55],b:[-.5,12.1]},
  {id:'bath-south',a:[-.5,12.1],b:[2.2,12.1]},
  {id:'bath-north',a:[-.5,10.55],b:[2.2,10.55]},
  {id:'window-west',a:[0,0],b:[1.9,0],camera:false},
  {id:'window-east',a:[2.8,0],b:[4,0],camera:false},
  {id:'balcony-west',a:[0,-1.7],b:[0,0]},
  {id:'balcony-east',a:[4,-1.7],b:[4,0],camera:false},
  {id:'balcony-rail',a:[0,-1.7],b:[4,-1.7],camera:false},
];
// Solid furniture: [x0,z0,x1,z1].
export const FURNITURE={
  kitchen:[0,.62,.62,5],
  table:[2.6,1.4,3.3,2.1],
  'chair-nw':[2.2,1.06,2.6,1.46],'chair-ne':[3.32,1.06,3.72,1.46],'chair-sw':[2.2,2.06,2.6,2.46],'chair-se':[3.32,2.04,3.72,2.44],
  lamp:[3.62,2.58,3.84,2.8],
  sofa:[3.15,2.9,3.97,4.6],
  bags:[3.6,4.8,3.97,6.7],
  bed:[.05,5.8,2.12,7.3],
  'nightstand-north':[.06,5.22,.5,5.66],'nightstand-south':[.06,7.44,.5,7.88],
  console:[3.62,11.2,3.97,12],
  shoes:[2.22,11.55,2.48,12.75],
  tub:[-.5,10.55,.27,12.1],
  toilet:[.51,11.38,.95,12.08],
  vanity:[1.15,11.52,2.15,12.1],
  'balcony-chair-west':[.22,-1.32,.86,-.62],'balcony-chair-east':[3,-1.32,3.64,-.62],
  'balcony-table':[1.25,-1.5,1.75,-1],
};
// Where each thing is used from (plan metres; radius in world metres).
export const ANCHORS={
  door:{at:[2.9,12.72],radius:1.1,label:'Leave the apartment'},
  coffee:{at:[.92,.84],radius:.95,label:'Make coffee'},
  stove:{at:[.92,1.55],radius:.95,label:'Cook something'},
  table:{at:[2.95,1.75],radius:1.5,label:'Order Uber Eats'},
  // Spec 0129: the phone on the console by the door. Only offered once the farewell ride is open (home-actions.js).
  phone:{at:[3.8,11.55],radius:1.1,label:'Call an Uber to the airport'},
};
// Where `?spawn=home-phone` stands: in the hall, facing the console.
export const PHONE_SPAWN={position:[toWorld(ANCHORS.phone.at)[0]-.8,toWorld(ANCHORS.phone.at)[1]],yaw:Math.PI/2};
export const MEMORY_SPOTS={
  bathtub:{at:[.8,11],radius:.95},
  bed:{at:[2.31,6.5],radius:.95},
  balcony:{at:[2.35,-.95],radius:.95},
};
// Where a test link (`?spawn=home-<id>`) can start her: next to a memory, or where she makes or orders what opens one.
export const START_SPOTS={...MEMORY_SPOTS,kitchen:ANCHORS.stove,coffee:ANCHORS.coffee,delivery:{at:[2.1,1.75]}};
export const HOME_SPAWN={position:toWorld([3.1,11]),yaw:0}; // just inside, facing the hall and the balcony

const rect=r=>{
  const move=moveOf(r),[x0,z0,x1,z1]=r;
  return [[x0,z0],[x1,z0],[x1,z1],[x0,z1]].map(p=>(move?[p[0]+move[0],p[1]+move[1]]:spreadPoint(p)).map(v=>v*HOME_SCALE));
};
function band({a,b},half){
  const [x0,x1]=[Math.min(a[0],b[0]),Math.max(a[0],b[0])],[z0,z1]=[Math.min(a[1],b[1]),Math.max(a[1],b[1])];
  const [w,n]=spreadPoint([x0,z0]),[e,s]=spreadPoint([x1,z1]);
  return [[w-half,n-half],[e+half,n-half],[e+half,s+half],[w-half,s+half]].map(p=>p.map(v=>v*HOME_SCALE));
}
// What she cannot walk through, in the format of createWalkTest.
export const homeSolids=()=>[
  ...WALLS.map(w=>({id:'home:'+w.id,kind:'building',points:band(w,.05)})),
  ...Object.entries(FURNITURE).map(([id,r])=>({id:'home:'+id,kind:'building',points:rect(r)})),
];
// What stops the camera: opaque walls only, as thin blades (a sofa in the way would make it jump).
export const homeCameraWalls=()=>WALLS.filter(w=>w.camera!==false)
  .map(w=>({id:'home:'+w.id,kind:'building',points:band(w,.01),minHeight:0,height:CEILING*HOME_SCALE}))
  .concat(CABINETS.map(({id,r,from})=>({id:'home:'+id,kind:'building',points:rect(r),minHeight:from*HOME_SCALE,height:CEILING*HOME_SCALE})));
// Kitchen fronts that would swallow the camera: the wall cabinets (she still stands below them) and the tall block of the fridge.
const CABINETS=[{id:'uppers',r:[0,.66,.42,3.35],from:1.42},{id:'tall-block',r:[0,3.35,.62,5],from:0}];
// Things that hang in the air: hidden while they are between the camera and her. `at` and `radii` in plan metres.
export const HANGING=[{id:'chandelier',at:[2.95,1.75],y:2,radii:[.3,.3,.3]},{id:'robe',at:[.25,10.92],y:1.5,radii:[.12,.65,.36]}];
export const HOME_BBOX=[-.5,-3.6,8.8,21];

// The thing in reach, nearest first by share of its own radius.
export function nearestAnchor([x,z],anchors=ANCHORS){
  let best=null,score=1;
  for(const [id,a] of Object.entries(anchors)){
    const [ax,az]=toWorld(a.at),d=Math.hypot(ax-x,az-z)/a.radius;
    if(d<score){score=d;best={id,...a};}
  }
  return best;
}
