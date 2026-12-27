// Real ground for the Toronto scene (docs/specs/0018, iteration "elevação e calçadas").
// The HRDEM bare-earth crop of the surroundings (8 m cells averaged from the 2 m DTM, same
// zero as the High Park terrain) drives everything that stands on the ground:
// - the ground itself: one mesh with the very triangles `at()` interpolates;
// - flat surfaces (asphalt, sidewalks, paint, lawns, trails): subdivided where long and
//   draped, so they follow the slope instead of cutting through it;
// - placed things (furniture, trees, cars, stations): lifted to the ground at their anchor;
// - buildings: level, standing on the highest ground under the footprint, with a plinth
//   down to the lowest (the park's Building Grounding rule, spec 0011).
import * as THREE from 'three';
import {createTerrain} from './high-park-terrain.js';
import {buildingGrade} from './building-grounding.js';
import {chunkRuns,cutRuns,editGround,trenchCapAt,underpassRuns} from './trenches.js';
import {createWater} from './waterfront-geo.js';
import {spanDecks} from './toronto-spans.js';
import {signedArea} from './building-shape.js';
import {FOOTPRINT,LEVEL_PLANE,toLocal} from './cne-midway.js'; // spec 0174
import {levelCrescent} from './spadina-crescent.js'; // spec 0206

const segmentDistance=([x,z],[ax,az],[bx,bz])=>{const vx=bx-ax,vz=bz-az,L2=vx*vx+vz*vz||1,t=Math.max(0,Math.min(1,((x-ax)*vx+(z-az)*vz)/L2));return Math.hypot(ax+vx*t-x,az+vz*t-z);};

export const TORONTO_TERRAIN_DATA='data/toronto-terrain.json';

// Spec 0078 (revisão 7): excavations the HRDEM caught open. A building site west of Redpath Ave (north of
// Roehampton, about 5575..5635 E, 6385..6434 N) is a 13 m deep pit in the 2016-18 lidar; the building built on it
// (and the streets around) sank with it. Each pit is filled to a plane through the ground around it: `plane`
// is [x0, z0, height at (x0, z0) in metres, slope per m in x, slope per m in z]; only lower vertices are raised.
export const GROUND_FILLS=[
  {name:'Redpath excavation',box:[5572,-6438,5640,-6366],plane:[5580,-6400,50.6,-.026,0]},
  // Spec 0082: the excavation northeast of Yonge/Soudan in the HRDEM.
  // Match the bordering sidewalks and leave higher ground in the block intact.
  {name:'Yonge and Soudan excavation',box:[5414,-5858,5485,-5797],plane:[5416,-5800,44.45,-.006,-.009]},
  // Spec 0085 (V15.02): 77 Clarendon Ave (OSM 1317779683) is a 7 m deep excavation in the HRDEM; the building sat in it,
  // its roof barely over the street. Filled to the plane fitted (least squares, residuals under 1.6 m) through the ground
  // 6 m around the footprint.
  {name:'77 Clarendon Ave excavation',box:[4716,-3362,4790,-3298],plane:[4750,-3330,34.51,.044,-.081]},
  // Spec 0127: the building site at the southeast corner of Yonge St and Gerrard St E (OSM landuse 737177265) is a 20 m deep pit in the HRDEM, and
  // O'Keefe Lane and the shops beside it broke over its rim. `heal`: only the cells `heal` metres or more under the plane (and the ones that touch
  // them) are redrawn, as a smooth skin stretched between the good ground around them, so nothing steps at the edge of the box.
  {name:'Yonge and Gerrard excavation',box:[6696,-768,6792,-620],plane:[6700,-690,-17.6,.02,-.0165],heal:.7},
];
// Spec 0085 (V15.02): bridges over land (not the rail cutting of spec 0072), drawn and walked like the waterfront spans.
// Spadina Rd crosses the Nordheimer Ravine on a bridge (OSM 774660127, `bridge=yes`, `layer=1`, ~107 m; its two
// sidewalks 1212388655 and 1212388656, both `bridge=yes`): the HRDEM is the ravine floor, ~14 m below the road, so
// without a deck Route A to Casa Loma dived into the ravine. The deck runs straight between its abutments.
export const LAND_SPANS=[{name:'Spadina Road bridge (Nordheimer Ravine)',under:true,ways:[
  {osmId:774660127,points:[[4432.19,-3291.06],[4400.86,-3393.96]],half:6},
  {osmId:1212388655,points:[[4406.26,-3395.3],[4436.81,-3293.54]],half:2.5},
  {osmId:1212388656,points:[[4426.23,-3289.91],[4395.47,-3392.35]],half:2.5}]},
  // Spec 0089: the bridges between Midtown and St Clair, same reason (the HRDEM is the floor 4 to 6 m below the road): Imperial St,
  // Lola Rd, Hillsdale Ave W and Chaplin Cres over the Kay Gardiner Beltline cutting, and Eglinton Ave W over the Allen Rd ravine.
  {name:'Imperial Street bridge',ways:[
  {osmId:13807811,points:[[5401.77,-5259.5],[5375.69,-5251.74]],half:6},
  {osmId:95758256,points:[[5374.15,-5257.18],[5400.3,-5264.72]],half:2.5},
  {osmId:95758257,points:[[5377.3,-5246.04],[5403.43,-5253.69]],half:2.5}]},
  {name:'Lola Road bridge',ways:[
  {osmId:13807813,points:[[5355.84,-5476.77],[5394.82,-5487.74]],half:6},
  {osmId:95758405,points:[[5357.29,-5470.83],[5395.85,-5481.91]],half:2.5},
  {osmId:95758407,points:[[5354.88,-5481.64],[5396.51,-5493.93]],half:2.5}]},
  {name:'Hillsdale Avenue West bridge',ways:[
  {osmId:13807817,points:[[5358.68,-5651.52],[5382.89,-5658.63]],half:6},
  {osmId:116916339,points:[[5359.01,-5646.3],[5384.78,-5653.58]],half:2.5},
  {osmId:116916341,points:[[5357.63,-5657.59],[5383.33,-5664.24]],half:2.5}]},
  {name:'Chaplin Crescent bridge',ways:[
  {osmId:29471695,points:[[5402.68,-5084.0],[5461.43,-5101.41]],half:6},
  {osmId:42704880,points:[[5399.28,-5090.74],[5459.07,-5107.63]],half:2.5},
  {osmId:42704890,points:[[5404.66,-5076.03],[5463.98,-5092.92]],half:2.5}]},
  {name:'Eglinton Avenue West bridge',ways:[
  {osmId:35565933,points:[[3776.77,-5590.41],[3746.38,-5582.01]],half:8},
  {osmId:42786669,points:[[3739.12,-5589.08],[3768.6,-5597.33]],half:2.5},
  {osmId:42786671,points:[[3786.19,-5582.8],[3754.74,-5573.83]],half:2.5}]},
  // Spec 0114: over the Don Valley: the Riverdale Park footbridge (the parkway, the river, the railway and Bayview Ave pass under it), the Lower
  // Don trail over the river, and Bloor St on the Prince Edward Viaduct.
  {name:'Riverdale Park footbridge',approach:.6,drop:.03,ways:[
  {osmId:14345428,points:[[8600.4,-1690.8],[8750.5,-1724.0]],half:2.2}]},
  {name:'Prince Edward Viaduct',ways:[
  {osmId:4282643,points:[[8370.7,-2609.4],[7917.5,-2485.8]],half:9},
  {osmId:43654690,points:[[8374.0,-2597.0],[7921.3,-2473.9]],half:2},
  {osmId:43654691,points:[[8368.0,-2619.0],[7915.2,-2496.5]],half:2}]}];
const onSpan=(road,spans)=>spans.some(span=>road.points.every(p=>span.ways.some(w=>w.points.slice(1).some((q,i)=>segmentDistance(p,w.points[i],q)<3))));
// Spec 0174 (revisão 2): the lot of the CNE midway (the parking lot east of BMO Field) is levelled to one gently falling plane, so the booths, the paths
// and the benches stand level; over `margin` metres around it the ground blends back into what the HRDEM says, and the streets around are regraded to it.
export function levelMidway(terrain,data,{margin=12}={}){
  const {width,height,xAt,zAt}=terrain,zero=data.zeroMeters??0,[x0,z0,h0,sx,sz]=LEVEL_PLANE,{u0,u1,v0,v1}=FOOTPRINT;
  for(let row=0;row<height;row++){
    const z=zAt(row);if(z<1850||z>2300)continue;
    for(let col=0;col<width;col++){
      const x=xAt(col);if(x<3700||x>4100)continue;
      const [u,v]=toLocal(x,z),d=Math.max(u0-u,u-u1,v0-v,v-v1,0);if(d>=margin)continue;
      const t=d/margin,w=1-t*t*(3-2*t),k=row*width+col,target=(h0+sx*(x-x0)+sz*(z-z0)+zero)*100;
      data.heightsCm[k]=Math.round(data.heightsCm[k]+(target-data.heightsCm[k])*w);
    }
  }
}
// Spec 0193 (revisão 5): the forecourt of Gate 14 of the Rogers Centre. The HRDEM climbs 4 m along it (from Blue Jays Way's bridge to the south end), so a flat plaza and the door
// floated over one end and sank into the other. The lot is levelled to the ground at the memory's spot (the street side), after the streets are regraded; over `margin` metres the ground blends back, and the streets are regraded after.
export const GATE14_LEVEL={box:[5971,1150,5992,1172],margin:4,at:[5973.3,1161.8]};
export function levelGate14(terrain,data,{box:[bx0,bz0,bx1,bz1],margin,at}=GATE14_LEVEL){
  const {width,height,xAt,zAt}=terrain,zero=data.zeroMeters??0,h0=terrain.at(...at); // the level of the memory's spot, on the street side
  for(let row=0;row<height;row++){
    const z=zAt(row);if(z<bz0-margin||z>bz1+margin)continue;
    for(let col=0;col<width;col++){
      const x=xAt(col);if(x<bx0-margin||x>bx1+margin)continue;
      const d=Math.hypot(Math.max(bx0-x,x-bx1,0),Math.max(bz0-z,z-bz1,0));if(d>=margin)continue;
      const t=d/margin,w=1-t*t*(3-2*t),k=row*width+col,target=(h0+zero)*100;
      data.heightsCm[k]=Math.round(data.heightsCm[k]+(target-data.heightsCm[k])*w);
    }
  }
}
export function fillPits(terrain,data,fills=GROUND_FILLS){
  const {width,height,xAt,zAt}=terrain,zero=data.zeroMeters??0;
  for(const {box:[w,n,e,s],plane:[x0,z0,h0,sx,sz],heal=0} of fills){
    const sunk=new Set();
    const col0=Math.max(0,Math.floor((w-xAt(0))/(xAt(1)-xAt(0)))),col1=Math.min(width-1,Math.ceil((e-xAt(0))/(xAt(1)-xAt(0))));
    const row0=Math.max(0,Math.floor((n-zAt(0))/(zAt(1)-zAt(0)))),row1=Math.min(height-1,Math.ceil((s-zAt(0))/(zAt(1)-zAt(0))));
    for(let row=row0;row<=row1;row++)for(let col=col0;col<=col1;col++){
      const x=xAt(col),z=zAt(row);if(x<w||x>e||z<n||z>s)continue;
      const k=row*width+col,target=Math.round((h0+sx*(x-x0)+sz*(z-z0)+zero)*100);
      if(heal){if(data.heightsCm[k]<target-heal*100)for(const n of [0,-1,1,-width,width,-width-1,-width+1,width-1,width+1])sunk.add(k+n);}
      else if(data.heightsCm[k]<target)data.heightsCm[k]=target;
    }
    if(sunk.size){
      const skin=new Map([...sunk].map(k=>[k,(h0+zero)*100])),read=k=>skin.get(k)??data.heightsCm[k];
      for(let turn=0;turn<240;turn++)for(const k of skin.keys())skin.set(k,(read(k-1)+read(k+1)+read(k-width)+read(k+width))/4);
      for(const [k,h] of skin)data.heightsCm[k]=Math.round(h);
    }
  }
}

// Spec 0077 (V11): the rows north of the V10 grid (Midtown) are stored compactly in `northRows` (unsigned 16-bit centimetres,
// little-endian, base64, row-major from the north edge); they go in front of `heightsCm`. `height` and `bboxWgs84` already
// describe the whole grid. Returns the data unchanged when there is nothing to expand.
export function expandTerrain(data){
  const extra=data?.northRows;
  if(!extra||data.heightsCm?.length===data.width*data.height)return data;
  if(extra.encoding!=='uint16-le-base64')throw new Error('Terrain: unknown northRows encoding.');
  const bin=typeof atob==='function'?atob(extra.data):Buffer.from(extra.data,'base64').toString('binary');
  const n=bin.length>>1,north=new Array(n);
  for(let i=0;i<n;i++)north[i]=bin.charCodeAt(2*i)|bin.charCodeAt(2*i+1)<<8;
  const {northRows,...rest}=data;
  return {...rest,heightsCm:north.concat(data.heightsCm),northRowsExpanded:extra.rows};
}

// Spec 0109: a detached area north of the grid (Yonge & Sheppard, 4 km past its edge) is a patch on the same 8 m lattice (`col0`, `row0`:
// lattice indices of its north-west vertex), so the grid does not grow by a million cells nobody walks on. Each patch is a small
// terrain of its own ({xAt, zAt, get, at, width, height, bounds}) with its streets regraded like the rest.
export function terrainPatches(data,terrain,roads=[]){
  const zero=data.zeroMeters??0,x0=terrain.xAt(0),z0=terrain.zAt(0),dx=terrain.xAt(1)-x0,dz=terrain.zAt(1)-z0;
  return (data.patches??[]).map(p=>{
    if(p.encoding!=='uint16-le-base64')throw new Error('Terrain: unknown patch encoding.');
    const bin=typeof atob==='function'?atob(p.data):Buffer.from(p.data,'base64').toString('binary'),{width,height}=p;
    if(bin.length!==width*height*2)throw new Error('Terrain: patch size mismatch.');
    const heightsCm=new Uint16Array(width*height);
    for(let i=0;i<heightsCm.length;i++)heightsCm[i]=bin.charCodeAt(2*i)|bin.charCodeAt(2*i+1)<<8;
    const west=x0+p.col0*dx,north=z0+p.row0*dz,xAt=c=>west+c*dx,zAt=r=>north+r*dz,get=(c,r)=>heightsCm[r*width+c]/100-zero;
    const at=(x,z)=>{
      const col=Math.min(width-1,Math.max(0,(x-west)/dx)),row=Math.min(height-1,Math.max(0,(z-north)/dz));
      const i=Math.min(width-2,Math.floor(col)),j=Math.min(height-2,Math.floor(row)),u=col-i,v=row-j;
      const a=get(i,j),b=get(i+1,j),c=get(i,j+1),d=get(i+1,j+1);
      return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);
    };
    const patch={name:p.name,width,height,xAt,zAt,get,at,bounds:[west,north,xAt(width-1),zAt(height-1)]};
    const inside=roads.filter(r=>r.points?.some(q=>inPatch(patch,q[0],q[1])));
    if(inside.length)regradeStreets(patch,{heightsCm,zeroMeters:zero},inside);
    return patch;
  });
}
const inPatch=(p,x,z)=>x>=p.bounds[0]&&x<=p.bounds[2]&&z>=p.bounds[1]&&z<=p.bounds[3];

// Spec 0134: `landSpans`: the mapped bridges over land of public/data/toronto-land-spans.json (tools/build_land_spans.mjs), decks like LAND_SPANS.
export function torontoGround(data,context,{underpasses=[],cutWalls=[],water=null,roads=[],landSpans=[]}={}){
  if(!data||!context?.bbox||!context?.bboxWgs84)return null;
  data=expandTerrain(data);
  if(underpasses.length||cutWalls.length||water||roads.length||GROUND_FILLS.length)data={...data,heightsCm:Array.from(data.heightsCm)}; // edited on a copy
  const terrain=createTerrain(data,context.bbox,context.bboxWgs84,{maxCells:2300000});
  // Spec 0043 (revisão 10): retaining walls squared into vertical cuts, then the underpasses
  // carved (their walls are trenches too); the retaining walls next to an underpass are its own.
  const near=(x,z)=>underpasses.some(w=>w.points.some((q,i)=>i&&segmentDistance([x,z],w.points[i-1],q)<(w.half??4)+14));
  const lake=water?createWater(water,data.zeroMeters??0):null;
  if(lake)shoreGround(terrain,data,lake);
  fillPits(terrain,data); // spec 0078 (revisão 7)
  levelMidway(terrain,data); // spec 0174
  // Spec 0072: streets lie on the ground, not on its cross slope (see regradeStreets).
  const patches=terrainPatches(data,terrain,roads),patchAt=(x,z)=>patches.find(p=>inPatch(p,x,z)); // spec 0109
  if(roads.length)regradeStreets(terrain,data,roads.filter(r=>!onSpan(r,LAND_SPANS)&&!onSpan(r,landSpans)&&!(patches.length&&r.points?.length&&patchAt(...r.points[0]))),lake); // spec 0085: a bridge way is the deck's
  levelGate14(terrain,data); // spec 0193 (revisão 5): after the streets are regraded, which is what slopes the ground there
  levelCrescent(terrain,data); // spec 0206: after the regrade, so the plane is fitted to the street that now rings the island
  // Spec 0193: a retaining wall does not cross a street on a deck (Blue Jays Way over the rail corridor): its parapet stood through the road. Only that street: along the Spadina bridge the walls are the passage of spec 0187.
  const decked=(x,z)=>roads.some(r=>r.elevated&&r.name==='Blue Jays Way'&&r.points.some((q,i)=>i&&segmentDistance([x,z],r.points[i-1],q)<(r.half??5)+7));
  const cuts=cutWalls.flatMap(w=>cutRuns(w.points,terrain.at,{exclude:(x,z)=>near(x,z)||decked(x,z)}));
  editGround(terrain,data,cuts);
  const under=underpassRuns(underpasses);under.prepare(terrain.at);
  if(underpasses.length)carveUnderpasses(terrain,data,underpasses);
  const trenches=chunkRuns([...cuts,...under.finish(terrain.at)]);
  // Revisão 11: the caps behind the trench walls are ground. at() includes them, so walks,
  // furniture, buildings and she follow them (the tiles keep the 8 m grid, under the caps).
  const land=trenches.length?(x,z)=>Math.max(terrain.at(x,z),trenchCapAt(trenches,x,z)):terrain.at;
  // Spec 0072: bridge decks are ground too; `land` is what lies under them.
  const spans=spanDecks([...(water?.spans??[]),...LAND_SPANS,...landSpans],land); // spec 0085: the land bridges too
  const main=spans.decks.length?(x,z)=>Math.max(land(x,z),spans.at(x,z)):land;
  // Spec 0109: only points north of the grid look for a patch.
  const north=terrain.zAt(0),at=patches.length?(x,z)=>{const p=z<north?patchAt(x,z):null;return p?p.at(x,z):main(x,z);}:main;
  // Spec 0187: where she stands. Under a deck with room beneath it (`under`) that is the land; everywhere else, `at`. The deck's own walker lifts her onto it.
  const standOn=spans.overhead?(x,z)=>spans.overhead(x,z)?land(x,z):at(x,z):at;
  const surface={...terrain,at};
  // Spec 0134: is (x, z) on a vehicular street's carriageway? (the trench caps leave the asphalt alone)
  const carRoads=roads.filter(r=>!r.walk&&STREET_CLASSES[r.highway]&&r.points?.length>1);
  const onStreet=(x,z)=>carRoads.some(r=>{const h=STREET_CLASSES[r.highway]*.8;for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i];if(Math.min(a[0],b[0])-h>x||Math.max(a[0],b[0])+h<x||Math.min(a[1],b[1])-h>z||Math.max(a[1],b[1])+h<z)continue;if(segmentDistance([x,z],a,b)<h)return true;}return false;});
  return {
    ...terrain,at,standOn,land,spans,trenches,onStreet,water:lake,patches,patchAt,bbox:context.bbox,source:{url:data.source,license:data.license,datum:data.datum,sha256:data.sourceSha256,zeroMeters:data.zeroMeters},
    // Highest and lowest ground under a footprint (exact for the triangulated surface).
    grade(points){const {high,low}=buildingGrade(patchAt(...points[0])??surface,points);return {high,low};},
  };
}

// Spec 0072: the lake's edge. The 8 m grid averages quay and water into a slope, so the land
// within 10 m of the shore stands at least `freeboard` over the lake and the water vertices next to
// it take the nearest land height; the tiles are cut at the shore and a quay wall closes the step.
// Farther out the vertices are the lake bed, never drawn.
export const FREEBOARD=.8;
export const WEST_FREEBOARD=1.2,WEST_REACH=500;
export function shoreGround(terrain,data,water){
  const {width,height,xAt,zAt}=terrain,zero=data.zeroMeters??0,dx=xAt(1)-xAt(0),dz=zAt(1)-zAt(0);
  const floor=Math.round((water.level+FREEBOARD+zero)*100),bed=Math.round((water.level-2+zero)*100);
  const first=Math.max(0,Math.floor((water.north-20-zAt(0))/dz));
  // Spec 0177: the HRDEM holds no land for the artificial shore of the west waterfront (Ontario Place, the Humber Bay parks): its cells sit at the
  // lake's own level. Within WEST_REACH of the lake's west shore the land stands at least WEST_FREEBOARD over the lake, so nothing drawn there is under water.
  const west=water.westShore,land=Math.round((water.level+WEST_FREEBOARD+zero)*100),wet=new Map();
  for(let row=first;row<height;row++)for(let col=0;col<width;col++){
    const x=xAt(col),z=zAt(row),k=row*width+col;
    if(water.contains(x,z))wet.set(k,water.shoreDistance(x,z,40));
    else if(west&&x>=west.x0&&x<west.x1&&data.heightsCm[k]<land&&water.shoreDistance(x,z,WEST_REACH)<WEST_REACH)data.heightsCm[k]=land;
    else if(water.shoreDistance(x,z,10)<10)data.heightsCm[k]=Math.max(data.heightsCm[k],floor);
  }
  const reach=6,values=new Map();
  for(const [k,distance] of wet){
    if(distance>=40){values.set(k,bed);continue;}
    const col=k%width,row=(k-col)/width;let best=null;
    for(let j=-reach;j<=reach;j++)for(let i=-reach;i<=reach;i++){
      const c=col+i,r=row+j,n=r*width+c;
      if(c<0||r<0||c>=width||r>=height||wet.has(n))continue;
      const d=Math.hypot(i*dx,j*dz);if(!best||d<best.d)best={d,n};
    }
    values.set(k,best?Math.max(data.heightsCm[best.n],floor):bed);
  }
  for(const [k,v] of values)data.heightsCm[k]=v;
}

// Spec 0072: street regrade. The 8 m grid cannot hold a street's profile: its vertices sit on
// the carriageway, the median and the verge at once, and the HRDEM's small cross relief (1 to
// 2 m, trees' and walls' leftovers included) turned medians into mounds and lanes into
// trenches. Along each vehicular street the ground within the road, its walks and a short
// verge takes the street's own profile, the terrain under the centreline smoothed over
// `window` metres, so a street has no cross slope and no bump; the verge fades back into the
// terrain. Two streets side by side (a median) each level their own half. The lake's edge
// (shore walls) and everything under 12 m from it is left to `shoreGround`.
export const STREET_CLASSES={primary:9,trunk:9,secondary:8,tertiary:7,residential:5.5,unclassified:5.5,living_street:5};
// Spec 0080 (V13.1): on the Eglinton West corridor (Yonge St to Avenue Rd, a band along Eglinton Ave only, so
// The Parker and Broadway keep their ground) the 8 m grid showed as facets and kerb-high steps: Eglinton's sidewalks and cycle tracks are
// wider than the 4 m band, and its rolling grade wants a longer window. There the flat band takes in sidewalks and
// cycle tracks (8 m) and the verge fades over 16 m. Revisão 2: OSM splits Eglinton into 50 m ways, and smoothing each
// way on its own left a plateau per way with a 2 m drop at every join (a staircase). In a zone the centreline samples
// of every street are smoothed together (Gaussian over `window` metres, whatever way they belong to) and a cell takes a
// distance-weighted blend of the nearby samples, so the grade runs on through joins and junctions. Elsewhere nothing changes.
// Spec 0109: and the streets around Yonge & Sheppard, whose wide sidewalks and short OSM ways showed the same steps.
// Spec 0114: and Broadview Ave with the streets east of it, along the rim of the valley.
export const SMOOTH_ZONES=[{box:[4470,-6110,5400,-5780],window:64,verge:16,walks:8},{box:[3400,-13800,5600,-11400],window:48,verge:12,walks:6},
  {box:[8860,-3000,9200,-1600],window:48,verge:10,walks:6},
  {box:[6380,-1700,6960,-60],window:48,verge:10,walks:6}]; // spec 0127: downtown Yonge St, whose two carriageways at College St sat at two heights
const zoneOf=(road,zones)=>{const p=road.points[Math.floor(road.points.length/2)];return zones.find(({box:[w,n,e,s]})=>p[0]>=w&&p[0]<=e&&p[1]>=n&&p[1]<=s);};
const resample=(points,step)=>{
  const pts=[];let carried=0;
  for(let i=1;i<points.length;i++){
    const [ax,az]=points[i-1],[bx,bz]=points[i],len=Math.hypot(bx-ax,bz-az);
    for(let d=carried;d<len;d+=step)pts.push([ax+(bx-ax)*d/len,az+(bz-az)*d/len]);
    carried=((carried-len)%step+step)%step;
  }
  pts.push(points.at(-1));
  return pts;
};
export function regradeStreets(terrain,data,roads,water=null,{step=4,window:baseWindow=48,verge:baseVerge=7,walks:baseWalks=4,zones=SMOOTH_ZONES}={}){
  const {width,height,xAt,zAt}=terrain,zero=data.zeroMeters??0,dx=xAt(1)-xAt(0),dz=zAt(1)-zAt(0);
  const best=new Float32Array(width*height).fill(Infinity),target=new Float32Array(width*height),reach=new Float32Array(width*height),fades=new Float32Array(width*height);
  const x0=xAt(0),z0=zAt(0);
  const cells=(x,z,outer,visit)=>{
    const c0=Math.max(0,Math.ceil((x-outer-x0)/dx)),c1=Math.min(width-1,Math.floor((x+outer-x0)/dx));
    const r0=Math.max(0,Math.ceil((z-outer-z0)/dz)),r1=Math.min(height-1,Math.floor((z+outer-z0)/dz));
    for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++){const d=Math.hypot(xAt(c)-x,zAt(r)-z);if(d<=outer)visit(r*width+c,d);}
  };
  const everywhere={window:baseWindow,verge:baseVerge,walks:baseWalks};
  const zoned=new Map(zones.map(zone=>[zone,[]]));
  for(const road of roads){
    const half=STREET_CLASSES[road.highway];if(!half||road.tunnel||road.bridge||road.points?.length<2)continue;
    // Spec 0134: every street is smoothed together with the streets it joins (a zone of its own where no zone is listed):
    // smoothing each OSM way alone left a plateau per way and a step at every join (Mount Pleasant Rd, Bathurst St...).
    const zone=zoneOf(road,zones)??everywhere;
    const pts=resample(road.points,step);
    if(pts.length<2)continue;
    if(!zoned.has(zone))zoned.set(zone,[]);
    for(const [x,z] of pts)zoned.get(zone).push({x,z,raw:terrain.at(x,z),flat:half+zone.walks});
  }
  for(const [zone,samples] of zoned){
    if(!samples.length)continue;
    const sigma=zone.window/2,cut=zone.window,bucket=new Map(),key=(i,j)=>i*100003+j;
    for(const s of samples){const k=key(Math.floor(s.x/cut),Math.floor(s.z/cut));if(!bucket.has(k))bucket.set(k,[]);bucket.get(k).push(s);}
    const around=(x,z,visit)=>{const i=Math.floor(x/cut),j=Math.floor(z/cut);for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++)for(const s of bucket.get(key(a,b))??[])visit(s);};
    for(const s of samples){
      let sum=0,n=0;
      around(s.x,s.z,o=>{const d=Math.hypot(o.x-s.x,o.z-s.z);if(d>cut||Math.abs(o.raw-s.raw)>.15*d+5)return;const w=Math.exp(-(d*d)/(2*sigma*sigma));sum+=o.raw*w;n+=w;});
      s.smooth=sum/n;
    }
    // Per cell: nearest distance for the fade, inverse-distance blend of the samples for the height.
    const near=new Map();
    for(const s of samples){
      const outer=s.flat+zone.verge;
      cells(s.x,s.z,outer,(k,d)=>{
        const w=1/(d*d+4);let e=near.get(k);
        if(!e){e={d:Infinity,sum:0,n:0,flat:s.flat};near.set(k,e);}
        e.sum+=s.smooth*w;e.n+=w;if(d<e.d){e.d=d;e.flat=s.flat;}
      });
    }
    for(const [k,e] of near){if(e.d>=best[k])continue;best[k]=e.d;target[k]=e.sum/e.n;reach[k]=e.flat;fades[k]=zone.verge;}
  }
  const changed=[];
  for(let k=0;k<best.length;k++){
    if(best[k]===Infinity)continue;
    const c=k%width,r=(k-c)/width,x=xAt(c),z=zAt(r);
    if(water&&(water.contains(x,z)||water.shoreDistance(x,z,12)<12))continue;
    const fade=best[k]<=reach[k]?1:Math.max(0,1-(best[k]-reach[k])/fades[k]);
    const now=data.heightsCm[k]/100-zero;
    changed.push([k,Math.round((now+(target[k]-now)*fade+zero)*100)]);
  }
  for(const [k,v] of changed)data.heightsCm[k]=Math.max(0,Math.min(40000,v));
}

// Spec 0043 (revisão 8): street underpasses. The HRDEM keeps the rail corridor's surface over an
// underpass (Lower Simcoe St under the Union Station rail corridor), so the street climbed over the
// tracks. Along each underpass way the ground is lowered to a straight grade between the ground at
// its two portals, over the road's half width plus `margin` (the 8 m grid needs a band wide enough
// to hold two vertices across); the tracks then cross on a deck (toronto-corridor.js).
export function carveUnderpasses(terrain,data,underpasses,margin=7){
  const {width,height,xAt,zAt}=terrain,zero=data.zeroMeters??0;
  const dx=xAt(1)-xAt(0),dz=zAt(1)-zAt(0);
  for(const u of underpasses){
    const pts=u.points;if(!pts||pts.length<2)continue;
    const lengths=[0];for(let i=1;i<pts.length;i++)lengths.push(lengths[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
    const total=lengths.at(-1)||1,y0=terrain.at(...pts[0]),y1=terrain.at(...pts.at(-1)),band=(u.half??4)+margin;
    const xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1]);
    const c0=Math.max(0,Math.floor((Math.min(...xs)-band-xAt(0))/dx)),c1=Math.min(width-1,Math.ceil((Math.max(...xs)+band-xAt(0))/dx));
    const r0=Math.max(0,Math.floor((Math.min(...zs)-band-zAt(0))/dz)),r1=Math.min(height-1,Math.ceil((Math.max(...zs)+band-zAt(0))/dz));
    for(let row=r0;row<=r1;row++)for(let col=c0;col<=c1;col++){
      const x=xAt(col),z=zAt(row);let best=null;
      for(let i=1;i<pts.length;i++){
        const [ax,az]=pts[i-1],[bx,bz]=pts[i],vx=bx-ax,vz=bz-az,L2=vx*vx+vz*vz||1,t=Math.max(0,Math.min(1,((x-ax)*vx+(z-az)*vz)/L2));
        const d=Math.hypot(ax+vx*t-x,az+vz*t-z);if(!best||d<best.d)best={d,s:lengths[i-1]+t*Math.sqrt(L2)};
      }
      if(!best||best.d>band)continue;
      const y=y0+(y1-y0)*best.s/total,k=row*width+col;
      if(data.heightsCm[k]/100-zero>y)data.heightsCm[k]=Math.round((y+zero)*100);
    }
  }
}

// The ground mesh: same vertices and the same diagonal as createTerrain().at.
export function groundGeometry(ground){
  const {width,height}=ground,positions=new Float32Array(width*height*3),uvs=new Float32Array(width*height*2);
  for(let row=0;row<height;row++)for(let col=0;col<width;col++){
    const k=row*width+col,x=ground.xAt(col),z=ground.zAt(row);
    positions.set([x,ground.get(col,row),z],k*3);uvs.set([x/6,-z/6],k*2);
  }
  const index=[];
  for(let row=0;row<height-1;row++)for(let col=0;col<width-1;col++){
    const a=row*width+col,b=a+1,c=a+width,d=c+1;
    index.push(a,c,b,d,b,c);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.BufferAttribute(uvs,2));
  geometry.setIndex(index);geometry.computeVertexNormals();
  geometry.computeBoundingBox();geometry.computeBoundingSphere();
  return geometry;
}

// Spec 0019: the ground of one sector, the same vertices and diagonal as `at()` (the crop
// is too big for one mesh). The tile covers the sector's cells plus one, so neighbours meet.
export function groundTile(ground,[w,n,e,s]){
  ground=ground.patchAt?.((w+e)/2,(n+s)/2)??ground; // spec 0109
  const dx=ground.xAt(1)-ground.xAt(0),dz=ground.zAt(1)-ground.zAt(0);
  const c0=Math.max(0,Math.floor((w-ground.xAt(0))/dx)),c1=Math.min(ground.width-1,Math.ceil((e-ground.xAt(0))/dx));
  const r0=Math.max(0,Math.floor((n-ground.zAt(0))/dz)),r1=Math.min(ground.height-1,Math.ceil((s-ground.zAt(0))/dz));
  if(c1<=c0||r1<=r0)return null;
  const cols=c1-c0+1,rows=r1-r0+1,positions=new Float32Array(cols*rows*3),uvs=new Float32Array(cols*rows*2);
  for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
    const k=row*cols+col,x=ground.xAt(c0+col),z=ground.zAt(r0+row);
    positions.set([x,ground.get(c0+col,r0+row),z],k*3);uvs.set([x/6,-z/6],k*2);
  }
  const index=[];
  const water=ground.water,extra=[];
  const vertex=(x,z)=>{const at=positions.length/3+extra.length/3;extra.push(x,ground.at(x,z),z);return at;};
  for(let row=0;row<rows-1;row++)for(let col=0;col<cols-1;col++){
    const a=row*cols+col,b=a+1,c=a+cols,d=c+1;
    const x0=ground.xAt(c0+col),z0=ground.zAt(r0+row);
    // Spec 0072: cells on the shore are cut into 1 m pieces and only the land ones are drawn.
    const near=water&&z0+dz>water.north&&water.shoreDistance(x0+dx/2,z0+dz/2,8)<8;
    if(!near){if(!water?.contains(x0+dx/2,z0+dz/2))index.push(a,c,b,d,b,c);continue;}
    const n=8,ids=[];
    for(let j=0;j<=n;j++)for(let i=0;i<=n;i++)ids.push(vertex(x0+dx*i/n,z0+dz*j/n));
    const keep=(x,z)=>!water.contains(x,z);
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const p=j*(n+1)+i,q=p+1,r=p+n+1,t=r+1;
      if(keep(x0+dx*(i+1/3)/n,z0+dz*(j+1/3)/n))index.push(ids[p],ids[r],ids[q]);
      if(keep(x0+dx*(i+2/3)/n,z0+dz*(j+2/3)/n))index.push(ids[t],ids[q],ids[r]);
    }
  }
  const all=new Float32Array(positions.length+extra.length),uv=new Float32Array(all.length/3*2);
  all.set(positions);all.set(extra,positions.length);uv.set(uvs);
  for(let k=positions.length;k<all.length;k+=3){uv[k/3*2]=all[k]/6;uv[k/3*2+1]=-all[k+2]/6;}
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(all,3));
  geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  geometry.setIndex(index);geometry.computeVertexNormals();
  geometry.computeBoundingBox();geometry.computeBoundingSphere();
  return geometry;
}

// Spec 0019: the far ground, every `step` cells at the lowest of each block and 0.4 m lower,
// so it stays under the sector tiles drawn over it (it is seen only beyond them).
export function coarseGroundGeometry(ground,step=4){
  const cols=Math.ceil((ground.width-1)/step)+1,rows=Math.ceil((ground.height-1)/step)+1;
  const positions=new Float32Array(cols*rows*3),uvs=new Float32Array(cols*rows*2);
  for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
    const c=Math.min(ground.width-1,col*step),r=Math.min(ground.height-1,row*step);
    let low=Infinity;
    for(let i=Math.max(0,c-step);i<=Math.min(ground.width-1,c+step);i++)for(let j=Math.max(0,r-step);j<=Math.min(ground.height-1,r+step);j++)low=Math.min(low,ground.get(i,j));
    const k=row*cols+col,x=ground.xAt(c),z=ground.zAt(r);
    // Spec 0072: the far shore stays just over the lake, the far lake bed under it.
    let y=low-.4;const water=ground.water;
    if(water&&z>water.north-80){
      if(water.contains(x,z))y=water.level-1.5;
      else if(water.shoreDistance(x,z,90)<90)y=water.level+.15;
    }
    positions.set([x,y,z],k*3);uvs.set([x/6,-z/6],k*2);
  }
  const index=[];
  for(let row=0;row<rows-1;row++)for(let col=0;col<cols-1;col++){
    const a=row*cols+col,b=a+1,c=a+cols,d=c+1;
    index.push(a,c,b,d,b,c);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.BufferAttribute(uvs,2));
  geometry.setIndex(index);geometry.computeVertexNormals();
  return geometry;
}

// Spec 0109: a patch stands far above the flat far plane, so its edge would read as a cliff. An apron carries the border heights on
// for `reach` metres (the fog hides the rest). Same shape rule as the coarse ground: one vertex every `step` cells, 0.5 m lower.
export function patchApron(patch,step=4,reach=3200){
  const {width,height}=patch,ring=[],positions=[],uvs=[],index=[];
  const push=(c,r,ox,oz)=>ring.push([patch.xAt(c),patch.get(c,r)-.5,patch.zAt(r),ox,oz]);
  const along=(n,visit)=>{for(let i=0;i<n;i+=step)visit(Math.min(i,n));};
  push(0,0,-1,-1);along(width-1,c=>push(c,0,0,-1));push(width-1,0,0,-1);push(width-1,0,1,-1);
  along(height-1,r=>push(width-1,r,1,0));push(width-1,height-1,1,0);push(width-1,height-1,1,1);
  along(width-1,c=>push(width-1-c,height-1,0,1));push(0,height-1,0,1);push(0,height-1,-1,1);
  along(height-1,r=>push(0,height-1-r,-1,0));push(0,0,-1,0);push(0,0,-1,-1);
  const mean=ring.reduce((t,v)=>t+v[1],0)/ring.length;
  // It starts 24 m inside the border and 2 m lower, so no sky shows through the seam.
  for(const [x,y,z,ox,oz] of ring){positions.push(x-ox*24,y-2,z-oz*24,x+ox*reach,mean,z+oz*reach);uvs.push(x/6,-z/6,(x+ox*reach)/6,-(z+oz*reach)/6);}
  for(let i=0;i<ring.length-1;i++){const a=i*2;index.push(a,a+2,a+1,a+2,a+3,a+1);}
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  geometry.setIndex(index);geometry.computeVertexNormals();
  return geometry;
}

// Lowest ground on the crop's border: the flat far plane sits just under it.
export function borderLevel(ground){
  let low=Infinity;
  for(let col=0;col<ground.width;col++)low=Math.min(low,ground.get(col,0),ground.get(col,ground.height-1));
  for(let row=0;row<ground.height;row++)low=Math.min(low,ground.get(0,row),ground.get(ground.width-1,row));
  return low;
}

// Drapes a flat surface: every vertex y becomes ground + its own y (the small layer offset).
// Edges longer than `maxEdge` are halved, decided per edge, so two triangles sharing an edge
// always split it the same way (no T-junction cracks). Every attribute is interpolated.
export function drapeGeometry(geometry,ground,maxEdge=3){
  if(!ground)return geometry;
  const source=geometry.index?geometry.toNonIndexed():geometry;
  const names=Object.keys(source.attributes),attributes=names.map(n=>source.attributes[n]);
  const out=names.map(()=>[]);
  const vertex=i=>attributes.map(a=>{const v=[];for(let k=0;k<a.itemSize;k++)v.push(a.array[i*a.itemSize+k]);return v;});
  const position=names.indexOf('position');
  const mid=(p,q)=>p.map((values,k)=>values.map((v,j)=>(v+q[k][j])/2));
  const long=(p,q)=>Math.hypot(p[position][0]-q[position][0],p[position][2]-q[position][2])>maxEdge;
  const emit=(a,b,c,depth=0)=>{
    const ab=long(a,b),bc=long(b,c),ca=long(c,a);
    if(depth<8&&(ab||bc||ca)){
      // Split the flagged edges; 1, 2 or 3 of them give 2, 3 or 4 children.
      const mab=ab&&mid(a,b),mbc=bc&&mid(b,c),mca=ca&&mid(c,a);
      if(ab&&bc&&ca){emit(a,mab,mca,depth+1);emit(mab,b,mbc,depth+1);emit(mca,mbc,c,depth+1);emit(mab,mbc,mca,depth+1);return;}
      if(ab&&bc){emit(a,mab,c,depth+1);emit(mab,mbc,c,depth+1);emit(mab,b,mbc,depth+1);return;}
      if(bc&&ca){emit(a,b,mca,depth+1);emit(b,mbc,mca,depth+1);emit(mbc,c,mca,depth+1);return;}
      if(ca&&ab){emit(a,mab,mca,depth+1);emit(mab,b,c,depth+1);emit(mab,c,mca,depth+1);return;}
      if(ab){emit(a,mab,c,depth+1);emit(mab,b,c,depth+1);return;}
      if(bc){emit(a,b,mbc,depth+1);emit(a,mbc,c,depth+1);return;}
      emit(a,b,mca,depth+1);emit(mca,b,c,depth+1);return;
    }
    for(const p of [a,b,c])p.forEach((values,k)=>{
      if(k===position)out[k].push(values[0],values[1]+ground.at(values[0],values[2]),values[2]);
      else out[k].push(...values);
    });
  };
  for(let i=0;i<source.attributes.position.count;i+=3)emit(vertex(i),vertex(i+1),vertex(i+2));
  const result=new THREE.BufferGeometry();
  names.forEach((name,k)=>result.setAttribute(name,new THREE.Float32BufferAttribute(out[k],attributes[k].itemSize)));
  result.computeBoundingBox();result.computeBoundingSphere();
  if(source!==geometry)source.dispose();
  return result;
}

// Bakes a mesh's own transform, then drapes it (lawns are built as rotated shapes).
export function drapeMesh(mesh,ground,maxEdge=4){
  if(!ground)return mesh;
  mesh.updateMatrix();
  const baked=mesh.geometry.clone().applyMatrix4(mesh.matrix);
  const draped=drapeGeometry(baked,ground,maxEdge);baked.dispose();
  mesh.geometry.dispose();mesh.geometry=draped;
  mesh.position.set(0,0,0);mesh.rotation.set(0,0,0);mesh.scale.set(1,1,1);mesh.updateMatrix();
  return mesh;
}

// Lifts every instance of the instanced meshes under `root` to the ground at its position.
const matrix=new THREE.Matrix4();
export function groundInstances(root,ground){
  if(!ground)return;
  root.traverse(object=>{
    if(!object.isInstancedMesh||object.userData.grounded)return;
    for(let i=0;i<object.count;i++){
      object.getMatrixAt(i,matrix);
      matrix.elements[13]+=ground.at(matrix.elements[12],matrix.elements[14]);
      object.setMatrixAt(i,matrix);
    }
    object.instanceMatrix.needsUpdate=true;object.computeBoundingSphere?.();object.computeBoundingBox?.();
    object.userData.grounded=true;
  });
}

// A plinth under a level building: wall faces from its floor (local 0) down past the lowest
// ground under it. `quad(a,b,c,d,color,hint)` is the batch's own quad.
export function addPlinth(quad,ring,depth,color){
  if(depth<=.05)return;
  // Spec 0095 (revisão 2): the outward side comes from the ring's winding, as for the walls. The old test (away from the centroid)
  // turned the plinth inside out along the inner walls of an L or U-shaped building, and the wall above looked cut open.
  const sign=signedArea(ring)<0?-1:1;
  for(let i=0;i<ring.length;i++){
    const [x,z]=ring[i],[u,v]=ring[(i+1)%ring.length];
    if(x===u&&z===v)continue;
    const nx=(v-z)*sign,nz=-(u-x)*sign;
    quad([x,.02,z],[u,.02,v],[u,-depth,v],[x,-depth,z],color,[nx,0,nz]);
  }
}

// The ground the Toronto builders stand on. The scene sets it once (toronto-scene.js) so the
// shared builders (also used for the surroundings, which pass no world) need no new argument;
// without it every helper is the old flat ground.
let active=null;
export function setActiveGround(ground){active=ground??null;}
export function activeGround(){return active;}
export const groundY=(x,z)=>active?active.at(x,z):0;
export const groundGrade=points=>active?active.grade(points):{high:0,low:0};
// Spec 0043: an exact drape. Every triangle is cut along the ground's own cell edges and cell
// diagonals (u = k, v = k, u + v = k in cell units, the diagonal `at()` uses), so each piece lies
// inside one ground triangle and follows it exactly. The 3 m drape crosses those creases and, on a
// steep 8 m cell (the 8 m drop beside Bremner Blvd), the ground mesh poked through the asphalt.
export function drapeExact(geometry,ground){
  if(!ground)return geometry;
  const source=geometry.index?geometry.toNonIndexed():geometry;
  const names=Object.keys(source.attributes),attributes=names.map(n=>source.attributes[n]),P=names.indexOf('position');
  const west=ground.xAt(0),north=ground.zAt(0),dx=ground.xAt(1)-west,dz=ground.zAt(1)-north;
  const vertex=i=>attributes.map(a=>{const v=[];for(let k=0;k<a.itemSize;k++)v.push(a.array[i*a.itemSize+k]);return v;});
  const U=v=>(v[P][0]-west)/dx,V=v=>(v[P][2]-north)/dz;
  const families=[U,V,v=>U(v)+V(v)];
  const lerp=(p,q,t)=>p.map((values,k)=>values.map((x,j)=>x+(q[k][j]-x)*t));
  const cut=(poly,f,k)=>{
    const below=[],above=[];
    for(let i=0;i<poly.length;i++){
      const p=poly[i],q=poly[(i+1)%poly.length],fp=f(p)-k,fq=f(q)-k;
      if(fp<=0)below.push(p);if(fp>=0)above.push(p);
      if(fp*fq<0){const m=lerp(p,q,fp/(fp-fq));below.push(m);above.push(m);}
    }
    return [below,above];
  };
  const out=names.map(()=>[]);
  for(let i=0;i<source.attributes.position.count;i+=3){
    let pieces=[[vertex(i),vertex(i+1),vertex(i+2)]];
    for(const f of families){
      const next=[];
      for(const piece of pieces){
        const values=piece.map(f),lo=Math.floor(Math.min(...values)),hi=Math.ceil(Math.max(...values));
        let parts=[piece];
        for(let k=lo+1;k<hi;k++){
          const keep=[];
          for(const part of parts){const [b,a]=cut(part,f,k);if(b.length>=3)keep.push(b);if(a.length>=3)keep.push(a);}
          parts=keep;
        }
        next.push(...parts);
      }
      pieces=next;
    }
    for(const poly of pieces)for(let j=1;j<poly.length-1;j++)for(const v of [poly[0],poly[j],poly[j+1]])
      v.forEach((values,k)=>{
        if(k===P)out[k].push(values[0],values[1]+ground.at(values[0],values[2]),values[2]);
        else out[k].push(...values);
      });
  }
  const result=new THREE.BufferGeometry();
  names.forEach((name,k)=>result.setAttribute(name,new THREE.Float32BufferAttribute(out[k],attributes[k].itemSize)));
  result.computeBoundingBox();result.computeBoundingSphere();
  if(source!==geometry)source.dispose();
  return result;
}

// A flat surface built by a batch: draped on the active ground (the input is disposed). `exact`
// (the CN Tower district, spec 0043) follows the ground's triangles exactly.
// `land` (spec 0114): on the land itself, never lifted onto a bridge deck, for a lawn that runs on under a bridge.
export function drapeOnGround(geometry,maxEdge=3,{exact=false,land=false}={}){
  if(!active)return geometry;
  const surface=land?{...active,at:active.land}:active;
  const draped=exact?drapeExact(geometry,surface):drapeGeometry(geometry,surface,maxEdge);
  if(draped!==geometry)geometry.dispose();
  return draped;
}
