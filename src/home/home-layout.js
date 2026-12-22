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
export const toWorld=([x,z])=>[x*HOME_SCALE,z*HOME_SCALE];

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
  {id:'bath-west',a:[.1,8.85],b:[.1,11.5]},
  {id:'bath-south',a:[.1,11.5],b:[2.2,11.5]},
  {id:'bath-north',a:[.1,8.85],b:[2.2,8.85]},
  {id:'bath-east',a:[2.15,8.85],b:[2.15,10.6]},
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
  tub:[.1,8.85,1.8,9.62],'tub-stub':[1.8,8.85,2.15,9.62],
  toilet:[.12,9.86,.82,10.3],
  vanity:[.1,10.5,.68,11.5],
  'balcony-chair-west':[.22,-1.32,.86,-.62],'balcony-chair-east':[3,-1.32,3.64,-.62],
  'balcony-table':[1.25,-1.5,1.75,-1],
};
// Where each thing is used from (plan metres; radius in world metres).
export const ANCHORS={
  door:{at:[2.85,12.35],radius:1,label:'Leave the apartment'},
  coffee:{at:[.98,.84],radius:.95,label:'Make coffee'},
  stove:{at:[.98,1.55],radius:.95,label:'Cook something'},
  table:{at:[2.95,1.75],radius:1.5,label:'Order Uber Eats'},
};
export const MEMORY_SPOTS={
  bathtub:{at:[1.3,10],radius:.95},
  bed:{at:[2.42,6.5],radius:.9},
  balcony:{at:[2.35,-.95],radius:.95},
};
export const HOME_SPAWN={position:toWorld([3.3,11]),yaw:0}; // just inside, facing the hall and the balcony

const rect=([x0,z0,x1,z1])=>[[x0,z0],[x1,z0],[x1,z1],[x0,z1]].map(toWorld);
function band({a,b},half){
  const [x0,x1]=[Math.min(a[0],b[0]),Math.max(a[0],b[0])],[z0,z1]=[Math.min(a[1],b[1]),Math.max(a[1],b[1])];
  return rect([x0-half,z0-half,x1+half,z1+half]);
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
export const HANGING=[{id:'chandelier',at:[2.95,1.75],y:2,radii:[.3,.3,.3]},{id:'robe',at:[1.5,9.6],y:1.5,radii:[.36,.65,.12]}];
export const HOME_BBOX=[-.5,-2.6,5.3,16];

// The thing in reach, nearest first by share of its own radius.
export function nearestAnchor([x,z],anchors=ANCHORS){
  let best=null,score=1;
  for(const [id,a] of Object.entries(anchors)){
    const [ax,az]=toWorld(a.at),d=Math.hypot(ax-x,az-z)/a.radius;
    if(d<score){score=d;best={id,...a};}
  }
  return best;
}
