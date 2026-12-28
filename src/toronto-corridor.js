import {buildStreetResidents} from './street-resident.js';
import {buildTimHortonsStores} from './tim-hortons.js';
import {athleticsInside} from './broadway-campus.js';
import {addGrassDetail} from './park-surfaces.js';
import * as THREE from 'three';
import {frontedWalls} from './village-shops.js';
import {buildStreets,streetObstacles,streetPlan} from './city-streets.js';
import {portalZones,zoneHit,slideOut} from './portal-zones.js';
import {metroRegistry} from './metro.js';
import {streetFootprint,buildStreetSurfaces,buildStreetFurniture,furniturePlan,furnitureObstacles,isCarRoad,roadHalf,walkHalf} from './toronto-street-art.js';
import {buildTorontoBuildings,planBuilding,insideShare} from './toronto-buildings.js';
import {houseBatch,treeObstacles} from './toronto-context.js';
import {inventorySidewalks} from './toronto-sidewalks.js';
import {conformSidewalk,wallStrips} from './street-edges.js';
import {buildSpeciesTrees,thinTrees} from './toronto-tree-models.js';
import {woodlandTrees,isWood,clearOfWoods} from './corridor-woods.js';
import {sportsPieces} from './corridor-sports.js';
import {tidyAvenue,widenSidewalks,tidyContext,tidyItems} from './street-tidy.js';
import {Batch,place} from './toronto-batch.js';
import {drapeOnGround,groundTile,groundY,activeGround} from './toronto-ground.js';
import {polygonObstacle} from './world-obstacles.js';
import {normalizeRing} from './building-shape.js';
import {nearSegment} from './geo.js';
import {buildTtcEntrances} from './ttc-entrances.js';
import {buildUnionStation} from './union-station.js';
import {buildCnDistrictDetails} from './cn-district-details.js';
import {buildCneMidway} from './cne-midway-build.js'; // Spec 0174
import {buildNightMarket} from './night-market-build.js'; // Spec 0215
import {buildBeaverTailsStand} from './beavertails-stand.js'; // Spec 0223
import {inPlaza as inNightMarket} from './night-market.js'; // Spec 0215
import {buildYongeStreetLife} from './yonge-street-life.js';
import {buildCouchMonster} from './couch-monster.js';
import {buildParkBench} from './park-bench.js';
import {buildIslandBikes} from './island-bikes.js'; // Spec 0226
import {buildSherwoodDressing} from './sherwood-dressing.js';
import {underBridge} from './landmark-crossings.js';
import {buildChinatownDressing,onV15Walk} from './chinatown.js';
import {buildSankofaBillboards} from './sankofa-billboards.js';
import {buildTeahousePodium} from './teahouse-podium.js';
import {atSunset} from './sunset.js'; // spec 0116
import {facingEdges,setbackObstacles,insetFacades,setbackLawns} from './facade-setback.js';
import {dressingTrees} from './park-dressing.js';
import {buildStreetcarStops} from './streetcar-stops.js';
import {buildTunnel,rampOpening,trackClear,openingTouches,cutOpening} from './streetcar-tunnel.js';
import {tramWays,trackRoadIds,trackIndex,buildTracks,carriagewayHalf,portals,KERB_CLEAR} from './streetcar.js';

// Playable sectors of the V4 corridor (docs/specs/0019), Dundas West to Union Station. Each
// sector file holds that sector's OSM buildings (with City 3D Massing heights), streets, walks,
// mapped points, greens, rail and trees; this builds all of it with the 0017/0018 builders and
// returns the solid things for the shared obstacle grid, registered while the sector is loaded.

const ROADS=new Set(['primary','secondary','tertiary','residential','unclassified']);
const asPath=(item,edge=false)=>({kind:'path',osmId:item.osmId,edge,tags:{...item,points:undefined},points:item.points});

const ringBox=points=>points.reduce((b,[x,z])=>[Math.min(b[0],x),Math.min(b[1],z),Math.max(b[2],x),Math.max(b[3],z)],[Infinity,Infinity,-Infinity,-Infinity]);
const boxesApart=(a,b)=>a[2]<=b[0]||b[2]<=a[0]||a[3]<=b[1]||b[3]<=a[1];
// The outlines, parts and building extras of every landmark with their boxes, worked out once per landmark list.
const ringsOf=new WeakMap();
function landmarkRings(list){
  if(!list)return [];
  if(!ringsOf.has(list))ringsOf.set(list,list.flatMap(l=>[l.points,...(l.parts??[]).map(p=>p.points),...(l.extras??[]).filter(e=>e.tags?.building||e.tags?.['building:part']).map(e=>e.points)]).map(points=>({points,box:ringBox(points)})));
  return ringsOf.get(list);
}

// The sector as a small world for the street and building builders.
// Spec 0144: OSM outlines a raised connector between two wings of one building as part of the ground-level outline (Nestle Canada on Sterling Rd), which put a brick wall
// across the street under it. The connector's own building:part keeps its raised level; the outline splits into the two wings.
const WING_CUTS=new Map([[67741496,{connector:[[1681.68,-73.4],[1682.82,-69.74],[1659.41,-62.7],[1658.44,-66.27]]}]]);
export function splitConnector(b){
  const cut=WING_CUTS.get(b.osmId);if(!cut)return [b];
  const ring=b.points.slice(0,-1),near=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])<.05,at=q=>ring.findIndex(p=>near(p,q));
  const [a,c,d,e]=cut.connector.map(at);if([a,c,d,e].some(i=>i<0))return [b];
  // ring runs e(1658,-66) -> a(1681,-73) ... c(1682,-69) -> d(1659,-62) ...; wing 1 is a..c, wing 2 is d..e
  const span=(i,j)=>{const out=[];for(let k=i;;k=(k+1)%ring.length){out.push(ring[k]);if(k===j)break;}out.push(out[0]);return out;};
  // The connector itself becomes a raised building of its own (its building:part, 3 levels from level 2, would otherwise belong to neither wing).
  const tags={building:'yes','building:levels':'3','building:min_level':'2',...(b.tags.name?{name:b.tags.name}:{})};
  return [{...b,points:span(a,c)},{...b,osmId:b.osmId+'b',points:span(d,e)},{...b,osmId:b.osmId+'c',tags,points:[...cut.connector,cut.connector[0]]}];
}
export function corridorWorld(world,data){
  // Spec 0086: the private service ways OSM draws on top of the streetcar tracks are not streets.
  const trams=tramWays(data.rails),trackRoads=trackRoadIds(data.roads,trams);
  // Spec 0086: a one-way carriageway beside the right of way is drawn only as wide as the room the tracks leave it.
  const fitRow=r=>{const as=asPath(r);if(!isCarRoad(as))return r;const next=carriagewayHalf(r,roadHalf(as),trams);return next?{...r,width:String(Math.round(next*200)/100)}:r;};
  const roads=data.roads.filter(r=>!trackRoads.has(r.osmId)).map(r=>asPath(fitRow(r))),edge=(data.edge??[]).map(r=>asPath(fitRow(r),true));
  // Spec 0095 (revisão 2): the finished avenue's sidewalks are wide enough for furniture beside the walking band.
  const avenues=[...roads,...edge].filter(r=>isCarRoad(r)&&tidyAvenue(r.tags));
  // Spec 0205: the sidewalks beside a street are brought flush against its kerb (OSM's two ways drift apart by up to a metre).
  const kerbed=[...roads,...edge].filter(r=>isCarRoad(r)&&r.tags?.highway!=='service').map(r=>({points:r.points,half:roadHalf(r)}));
  const walks=widenSidewalks(data.walks.map(r=>asPath(r)),avenues).map(w=>w.tags?.footway==='sidewalk'&&!w.tags.bridge&&!w.tags.tunnel?{...w,points:conformSidewalk(w.points,walkHalf(w),kerbed)}:w);
  // Spec 0043: in the CN Tower district a generic volume mostly inside a landmark's outline, part or
  // extra is the landmark's own (the SkyWalk's glass segments): the landmark model draws it.
  // Spec 0113: the city now has thousands of these outlines, so only those whose box overlaps are sampled.
  const rings=data.district==='cn-tower'?landmarkRings(world.city?.landmarks?.landmarks):[];
  const own=b=>{if(!rings.length)return false;const box=ringBox(b.points);return rings.some(r=>!boxesApart(box,r.box)&&insideShare(b.points,r.points)>=.4);};
  const buildings=data.buildings.filter(b=>!own(b)).flatMap(b=>splitConnector(b)).map(b=>({kind:'building',osmType:'way',osmId:b.osmId,tags:b.tags,points:b.points,massingHeight:b.massingHeight}));
  const features=[...roads,...walks,...edge,...buildings];
  // Sidewalks a street should have and OSM does not draw (spec 0018 precedence), inside the sector.
  const extra=inventorySidewalks({features:[...roads,...walks,...buildings],bbox:data.bounds,tracks:trackIndex(trams)}).features;
  features.push(...extra);
  // Spec 0083 (revisões 3–4): the street-facing facades stand FACADE_GAP behind the sidewalk, on a lawn, and keep her
  // FACADE_CLEARANCE off the wall (src/facade-setback.js). Station buildings and buildings with a station door keep their
  // OSM outline.
  const carRoads=roads.filter(r=>isCarRoad(r)&&r.tags?.highway!=='service').map(r=>({points:r.points,half:roadHalf(r)}));
  const sidewalks=features.filter(f=>f.kind==='path'&&!f.edge&&f.tags?.footway==='sidewalk');
  const doors=(data.points??[]).filter(p=>p.type==='subway_entrance').map(p=>[p.x,p.z]);
  // Spec 0043: buildings of other sectors this sector's buildings stand within (not drawn here).
  const containers=(data.containers??[]).map(b=>({kind:'building',osmType:'way',osmId:b.osmId,tags:b.tags,points:b.points,massingHeight:b.massingHeight}));
  // Spec 0134/0144: a building raised above the street (a bridge: `min_height` of 2.5 m or more, or `building:min_level` 1 or more) is not moved back and has no wall to stand off from.
  const raised=b=>Number.parseFloat(b.tags?.min_height)>=2.5||Number.parseFloat(b.tags?.['building:min_level'])>=1;
  const movable=[...buildings,...containers].filter(b=>!['train_station','roof'].includes(b.tags?.building)&&!raised(b));
  const alleys=roads.filter(r=>r.tags?.highway==='service').map(r=>({points:r.points,half:roadHalf(r)}));
  const lawns=setbackLawns(insetFacades(movable,sidewalks,carRoads,walkHalf,{exempt:doors,alleys}));
  // Spec 0127: a canopy has no wall to stand back from (the stage roof of Sankofa Square had an invisible strip along its edge).
  // Spec 0134: nor does a building raised above the street (a bridge): the way under it stays open.
  const facing=facingEdges([...buildings,...containers].filter(b=>b.tags?.building!=='roof'&&!raised(b)).map(b=>b.points),carRoads);
  return {features,containers,facing,lawns,trams,tracks:trackIndex(trams),bbox:data.bounds,cornerArea:data.bounds,clips:[world.bbox],chinatown:Boolean(data.chinatown),v15:onV15Walk(data), // spec 0083 (v15: the St Patrick–Baldwin walk, revisão 2)
    city:{points:data.points??[],buildingParts:(data.parts??[]).filter(p=>!own(p)&&!WING_CUTS.has(p.osmId)&&p.osmId!==1563400794)},terrain:activeGround()??{at:()=>0}};
}

// Spec 0113: the Financial District and Union Station (Simcoe St to Yonge St, down to the rail corridor). Its open ground is
// paving, not grass; mapped lawns are still drawn over it.
const DOWNTOWN=[6400,0,7200,1000];
const inYongeDowntown=([w,n,e,s])=>w>=6200&&e<=7000&&n>=-1800&&s<=400; // spec 0127
const inDowntown=([w,n,e,s])=>w>=DOWNTOWN[0]&&n>=DOWNTOWN[1]&&e<=DOWNTOWN[2]&&s<=DOWNTOWN[3];

const pointIn=([x,z],ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;};

// Illustrative street lamps where OSM maps none: both kerbs of the main streets every 36 m
// (Toronto's arterials are lit on both sides; the spacing is an estimate, not a survey).
function lampPoints(sector,existing){
  if(existing.some(p=>p.type==='street_lamp'))return [];
  const out=[],rings=sector.features.filter(f=>f.kind==='building').map(f=>f.points);
  for(const road of sector.features.filter(f=>isCarRoad(f)&&!f.edge&&['primary','secondary','tertiary'].includes(f.tags?.highway))){
    const half=roadHalf(road)+.7;
    let next=18,done=0;
    for(let i=1;i<road.points.length;i++){
      const a=road.points[i-1],b=road.points[i],length=Math.hypot(b[0]-a[0],b[1]-a[1]);if(length<.1)continue;
      const u=[(b[0]-a[0])/length,(b[1]-a[1])/length],n=[-u[1],u[0]];
      for(;next<=done+length;next+=36){
        const s=next-done;
        for(const side of [-1,1]){const x=a[0]+u[0]*s+n[0]*half*side,z=a[1]+u[1]*s+n[1]*half*side;if(!rings.some(r=>pointIn([x,z],r)))out.push({osmId:`lamp:${road.osmId}:${i}:${Math.round(s)}:${side}`,type:'street_lamp',
          x,z,tags:{},illustrative:true});}
      }
      done+=length;
    }
  }
  return out;
}

export function kerbsOffTracks(kerbs,tracks,clear=2.2){
  const on=p=>tracks.some(t=>t.points.some((q,i)=>i&&nearSegment([p.x,p.z],t.points[i-1],q)<clear));
  return kerbs.flatMap(run=>{
    // Sampled every metre, so a long straight piece cannot step over a track unseen.
    const points=run.points.flatMap((b,i)=>{
      if(!i)return [b];
      const a=run.points[i-1],n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)));
      return Array.from({length:n},(_,k)=>({...b,x:a.x+(b.x-a.x)*(k+1)/n,z:a.z+(b.z-a.z)*(k+1)/n}));
    });
    if(!points.some(on))return [run];
    if(run.side===0)return [];
    const pieces=[[]];
    for(const p of points)if(on(p))pieces.push([]);else pieces.at(-1).push(p);
    return pieces.filter(piece=>piece.length>1).map(piece=>({...run,points:piece}));
  });
}

// Spec 0134: the ground is a height field, so whatever passes under a bridge deck (Rosedale Valley Rd under Mount Pleasant Rd) would be draped
// up onto it. Pieces of streets and walks that are not the bridge's own are dropped under the deck, as spec 0072 does for rail tracks.
export function clearUnderDecks(features,spans,land=null){
  if(!spans?.decks?.length)return features;
  const deckOf=(x,z)=>spans.decks.find(k=>{const s=(x-k.p[0])*k.u[0]+(z-k.p[1])*k.u[1],o=(x-k.p[0])*k.n[0]+(z-k.p[1])*k.n[1];return s>=k.s0-1&&s<=k.s1+1&&o>=k.o0-1&&o<=k.o1+1;});
  // 0: free. 1: under a deck (on its footprint and more than UNDER m below it; the approaches, where the street meets the land, are not): dropped.
  // 2 (Spec 0187): under a deck flagged `under`, which she walks beneath: kept, lying on the land.
  // A street that runs along the deck (the bridge's own approach ways, whose ground the deck line lifts) is not under it; only what crosses it is.
  const state=(x,z,dx,dz)=>{
    if(!spans.contains(x,z,1)||land&&!(spans.at(x,z)-land(x,z)>UNDER))return 0;
    const d=deckOf(x,z);
    if(d&&dx!==null&&Math.abs(dx*d.u[0]+dz*d.u[1])>=.6)return 0; // within about 53 degrees of the deck's own direction: the street goes along it
    return d?.under?2:1;
  };
  const out=[];
  for(const f of features){
    const bridge=f.tags?.bridge&&f.tags.bridge!=='no';
    if(f.kind!=='path'||bridge||!f.points||f.points.length<2){out.push(f);continue;}
    const first=f.points[0],second=f.points[1],l0=Math.hypot(second[0]-first[0],second[1]-first[1])||1;
    const samples=[{p:first,s:state(first[0],first[1],(second[0]-first[0])/l0,(second[1]-first[1])/l0)}];
    for(let i=1;i<f.points.length;i++){
      const a=f.points[i-1],b=f.points[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(l/2));
      for(let j=1;j<=n;j++){const q=j===n?b:[a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n];samples.push({p:q,s:state(q[0],q[1],(b[0]-a[0])/(l||1),(b[1]-a[1])/(l||1))});}
    }
    if(samples.every(m=>m.s===0)){out.push(f);continue;}
    const runs=[];
    for(const [i,m] of samples.entries()){
      const run=runs.at(-1);
      if(run&&run.s===m.s){run.points.push(m.p);continue;}
      // Between two kept stretches (open ground and the land under a deck) the path stays in one piece; a dropped stretch leaves a gap.
      if(run&&run.s!==1&&m.s!==1)run.points.push(m.p);
      runs.push({s:m.s,points:[...(run&&run.s!==1&&m.s!==1?[samples[i-1].p]:[]),m.p]});
    }
    let k=0;
    for(const run of runs){
      if(run.s===1||run.points.length<2)continue;
      out.push({...f,points:run.points,...(run.s===2?{ground:'land'}:{}),...(k++?{pieceOf:f.osmId}:{})});
    }
  }
  return out;
}
const UNDER=3;
// Spec 0134: a bridge's sidewalk that crosses a street at grade (the Bloor St E viaduct over Mount Pleasant Rd) is not drawn: the ground has one height there,
// so it lay as a strip across the asphalt below. The street under the bridge keeps its asphalt.
const cross=(a,b,c,d)=>{const o=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);return o(a,b,c)*o(a,b,d)<0&&o(c,d,a)*o(c,d,b)<0;};
const crossesLine=(p,q)=>p.some((a,i)=>i&&q.some((c,j)=>j&&cross(p[i-1],a,q[j-1],c)));
export function dropWalksOverStreets(features){
  const under=features.filter(f=>f.kind==='path'&&isCarRoad(f)&&!(f.tags?.bridge&&f.tags.bridge!=='no')&&f.points?.length>1);
  return features.filter(f=>!(f.kind==='path'&&!isCarRoad(f)&&f.tags?.bridge&&f.tags.bridge!=='no'&&f.points?.length>1&&under.some(r=>crossesLine(f.points,r.points))));
}

// Spec 0096: the build runs in steps (streets, ground, stations, buildings, trees) so the scene can hand the frame back between
// them while she runs: one sector at a time no longer stalls the frame for the whole build. Tests and tools run it in one go.
export function buildCorridorSector(...args){const steps=corridorSectorSteps(...args);let r;while(!(r=steps.next()).done);return r.value;}
export async function buildCorridorSectorStepped(pause,...args){const steps=corridorSectorSteps(...args);let r;while(!(r=steps.next()).done)await pause();return r.value;}
function* corridorSectorSteps(world,data,quality='high',{material=null,stations=[],unionBuilding=null,overhead=new Set(),residentModel=null}={}){
  const root=new THREE.Group();root.name='toronto:corridor:'+data.sector;
  const disposers=[],timing={};let mark=performance.now();
  const lap=name=>{const now=performance.now();timing[name]=Math.round(now-mark);mark=now;};
  const sector=corridorWorld(world,data);
  const id=data.sector,obstacles=[],cameraObstacles=[];
  const ground=activeGround();
  sector.features=dropWalksOverStreets(clearUnderDecks(sector.features,ground?.spans,ground?.land)); // spec 0134
  const downtown=inDowntown(data.bounds); // spec 0113
  // Ground tile with the very triangles of `at()`.
  if(ground&&material){
    const geometry=groundTile(ground,data.bounds);
    const paved=downtown?new THREE.MeshStandardMaterial({color:0xb8b4ab,roughness:.95}):null;if(paved)disposers.push(()=>paved.dispose());
    if(geometry){const mesh=new THREE.Mesh(geometry,paved??material);mesh.position.y=-.1;mesh.receiveShadow=true;mesh.name='toronto:ground-tile';root.add(mesh);disposers.push(()=>geometry.dispose());}
  }
  // Streets: kerbs and crosswalks, surfaces and paint, then furniture at mapped nodes.
  sector.city.points=[...sector.city.points,...lampPoints(sector,sector.city.points)];
  const plan=streetPlan(sector,data.bounds);
  // Spec 0095 (revisão 2): on the finished avenue, lamps and signal poles stand in the sidewalk's furniture band, never on the
  // carriageway, a cycle track, a crosswalk or the walking band.
  const tidy=tidyContext(sector.features,{isCar:isCarRoad,carHalf:roadHalf,walkHalf});
  if(tidy){plan.lamps=tidyItems(plan.lamps,tidy).kept;plan.poles=tidyItems(plan.poles,tidy,{crossingClear:1.2}).kept;}
  // Spec 0138: on Spadina Ave nothing stands in the way of the 510 nor in its ramp.
  const running=(world.city?.streetcarLines??[]).filter(l=>!l.finished),tramClear=p=>running.every(l=>trackClear(l,p.x,p.z));
  if(running.length){plan.lamps=plan.lamps.filter(tramClear);plan.poles=plan.poles.filter(tramClear);}
  { // spec 0116: a lamp or a signal pole on the clear ground of a subway portal slides to its side
    const zones=portalZones(metroRegistry(world.city));
    if(zones.length){plan.poles=plan.poles.map(p=>slideOut(zones,p));plan.lamps=plan.lamps.map(p=>slideOut(zones,p));}
  }
  // Spec 0072: on the waterfront no kerb crosses the streetcar tracks (corner returns of the
  // split carriageways ran over them).
  const tracks=data.waterfront?world.city?.waterfront?.tracks??[]:[];
  if(tracks.length)plan.kerbs=kerbsOffTracks(plan.kerbs,tracks);
  // Spec 0086: the same on every street with streetcar tracks (a corner return across a track, a kerb through a crossing).
  if(sector.trams.length)plan.kerbs=kerbsOffTracks(plan.kerbs,sector.trams,KERB_CLEAR);
  lap('plan');yield;mark=performance.now();
  const streets=buildStreets(sector,plan,quality,{furniture:false,kerbTop:.13});root.add(streets.root);disposers.push(()=>streets.dispose());
  if(world.city?.footing)disposers.push(world.city.footing.add(id,data.bounds,streetFootprint(sector,plan.kerbs))); // spec 0109
  const exact=true; // spec 0043 (CN Tower district) and 0068: every corridor sector drapes its streets on the ground's own triangles
  lap('kerbs');yield;mark=performance.now();
  const surfaces=buildStreetSurfaces(sector,quality,plan.paint,{exact});root.add(surfaces.root);disposers.push(()=>surfaces.dispose());
  lap('surfaces');yield;mark=performance.now();
  const furnishing={...furniturePlan(sector,plan,[],null,portalZones(metroRegistry(world.city))),lamps:plan.lamps,docks:plan.docks};
  // The trees St Clair plants along its kerbs (spec 0099); benches keep off their trunks.
  const line=world.city?.streetcar??null,tramLines=world.city?.streetcarLines??(line?[line]:[]),lineTrees=line?line.trees.filter(t=>t.x>=data.bounds[0]&&t.x<data.bounds[2]&&t.z>=data.bounds[1]&&t.z<data.bounds[3]):[];
  if(tidy)for(const key of ['bins','postBoxes','benches','racks'])furnishing[key]=tidyItems(furnishing[key],tidy,key==='benches'?{trees:lineTrees}:{}).kept; // spec 0095 (revisão 2)
  const furniture=buildStreetFurniture(sector,furnishing,quality);root.add(furniture.root);disposers.push(()=>furniture.dispose());
  obstacles.push(...streetObstacles(plan),...furnitureObstacles(furnishing));
  lap('streets');yield;mark=performance.now();
  // Greens (parks, lawns) and rail land, flat and draped on the ground.
  // Spec 0076: lawns are drawn with the ground's own material (same picture, colour and grass), so a mapped lawn and the open ground
  // beside it read as one lawn with no seam; plazas and rail land stay on the vertex-coloured batch.
  // The layers are told apart by their heights alone: a slope-scaled offset (factor −1) pulled the lower layer through the upper one
  // wherever the ground folds away from the camera, as thin lines that flickered while she moved (spec 0099, revisão 2).
  const lawn=new Batch(),lawnMaterial=material?addGrassDetail(Object.assign(material.clone(),{polygonOffset:true,polygonOffsetFactor:0,polygonOffsetUnits:-1}),{worldMap:true}):null;
  const flat=new Batch(),meadow=new THREE.Color(0x6f8f4e),gravel=new THREE.Color(0x8a8378);
  // Spec 0043: paved ground of the CN Tower district (pedestrian areas, squares, surface parking),
  // over the greens: a plaza mapped inside a park (Roundhouse Park) is paved there, and the small
  // planting beds are drawn raised by cn-district-details.js. Under the walks (0.056).
  const paving={stone:new THREE.Color(0xa9a397),concrete:new THREE.Color(0xb8b4ab),asphalt:new THREE.Color(0x5e5f5d),wood:new THREE.Color(0x8b6b4b),dirt:new THREE.Color(0x7a6c5c)};
  // Spec 0073: Harbour Square's wooden plazas are drawn by the waterfront as planked boardwalk (a flat brown tint hid the planks).
  const harbourBoards=p=>p.surface==='wood'&&p.points?.length&&p.points[0][0]>=6780&&p.points[0][1]>=1100&&p.points[0][1]<=1600;
  // Spec 0077 (revisão 1): Midtown land cover (`under`: commercial land paved, construction land bare) lies under the mapped lawns.
  const plazas=(data.plazas??[]).filter(p=>!harbourBoards(p)).map(p=>[[p],paving[p.surface]??paving.stone,p.under?.008:.04]);
  // In the district the layers are 1–2 cm apart (greens .015, rail land .028, plazas .04, walks
  // .056): at 2–3 mm the draped triangles of overlapping layers crossed on slopes (green shards in
  // the Roundhouse's track beds). Elsewhere the approved 0019 order stays.
  const railY=data.district==='cn-tower'?.028:.012;
  // Spec 0205: where a wall stands behind a sidewalk with a strip of bare ground between them, the strip is paved (under the walks, over the lawns).
  if(data.district==='cn-tower'){
    const sidewalks=sector.features.filter(f=>f.kind==='path'&&!f.edge&&f.tags?.footway==='sidewalk'&&f.points?.length>1).map(f=>({points:f.points,half:walkHalf(f)}));
    const strips=wallStrips((data.barriers??[]).filter(b=>b.barrier==='retaining_wall'||b.barrier==='wall'),sidewalks);
    if(strips.length)plazas.push([strips.map(points=>({points})),paving.concrete,.05]);
  }
  // Spec 0077 (revisão 1): in Midtown the ground in front of shops and offices is paved (Yonge St, Eglinton
  // Ave): a 6 m forecourt along every wall of a commercial, retail, office or station building, under the lawns.
  if(data.midtown)for(const b of data.buildings??[]){
    if(!['commercial','retail','office','train_station','hotel'].includes(b.tags?.building))continue;
    const ring=normalizeRing(b.points);if(!ring)continue;
    for(let i=0;i<ring.length;i++){
      const a=ring[i],c=ring[(i+1)%ring.length],l=Math.hypot(c[0]-a[0],c[1]-a[1]);if(l<.5)continue;
      const n=[(c[1]-a[1])/l,-(c[0]-a[0])/l],o=6,e=[(c[0]-a[0])/l*o,(c[1]-a[1])/l*o];
      // Both outward normals are tried (ring winding is not fixed); the inner one lies under the building.
      for(const s of [1,-1]){const p=[[a[0]-e[0],a[1]-e[1]],[c[0]+e[0],c[1]+e[1]],[c[0]+e[0]+n[0]*o*s,c[1]+e[1]+n[1]*o*s],[a[0]-e[0]+n[0]*o*s,a[1]-e[1]+n[1]*o*s]];
        plazas.push([[{points:p}],paving.concrete,.006]);}
    }
  }
  // Spec 0077 (revisão 1): along Midtown's main streets (Yonge St, Eglinton Ave) the boulevard is concrete from
  // the kerb to the building line (12 m from the centreline), under the sidewalks and lawns.
  // Spec 0083: the same in Chinatown (Spadina Ave's carriageways and Dundas St W), and Baldwin St's paved patios and
  // forecourts in Baldwin Village (10 m from its centreline).
  // Spec 0127: and along downtown Yonge St, whose sectors west of x 6600 keep the older ground rules: kerb to wall in concrete, not lawn.
  const yonge=!data.midtown&&inYongeDowntown(data.bounds),deckSpans=activeGround()?.spans;
  if(data.midtown||data.chinatown||yonge)for(const r of data.roads??[]){
    const baldwin=data.chinatown&&r.name==='Baldwin Street';
    if(yonge&&!data.chinatown&&r.name!=='Yonge Street')continue;
    if(!['primary','secondary'].includes(r.highway)&&!baldwin)continue;
    const half=baldwin?10:yonge?17:12; // spec 0127: downtown Yonge's walls stand further back on the east side
    for(let i=1;i<r.points.length;i++){
      const a=r.points[i-1],c=r.points[i],l=Math.hypot(c[0]-a[0],c[1]-a[1]);if(l<.3)continue;
      if(deckSpans?.contains((a[0]+c[0])/2,(a[1]+c[1])/2,half+30))continue; // spec 0134: no boulevard paving over a bridge deck or its approaches (it hid the asphalt there)
      const n=[-(c[1]-a[1])/l*half,(c[0]-a[0])/l*half],e=[(c[0]-a[0])/l*2,(c[1]-a[1])/l*2];
      plazas.push([[{points:[[a[0]-n[0]-e[0],a[1]-n[1]-e[1]],[c[0]-n[0]+e[0],c[1]-n[1]+e[1]],[c[0]+n[0]+e[0],c[1]+n[1]+e[1]],[a[0]+n[0]-e[0],a[1]+n[1]-e[1]]]}],paving.concrete,.006]);
    }
  }
  // Spec 0109: around Yonge & Sheppard the storefront buildings are landmarks, not in `data.buildings`: the sidewalk in front of their street walls
  // is paved out to 10 m (it lies under the streets and the mapped walks).
  for(const wall of frontedWalls(data.bounds)){
    const [ax,az,bx,bz]=wall.line,[nx,nz]=wall.normal,l=Math.hypot(bx-ax,bz-az),e=[(bx-ax)/l*2,(bz-az)/l*2],o=10;
    plazas.push([[{points:[[ax-e[0],az-e[1]],[bx+e[0],bz+e[1]],[bx+e[0]+nx*o,bz+e[1]+nz*o],[ax-e[0]+nx*o,az-e[1]+nz*o]]}],paving.concrete,.007]);
  }
  // Spec 0083 (revisão 4): the lawn of the facade setback, over the boulevard paving and under the sidewalks.
  // Spec 0127: on downtown Yonge St that strip is sidewalk too.
  const yongeLine=yonge?(data.roads??[]).filter(r=>r.name==='Yonge Street').map(r=>r.points):[];
  const onYonge=ring=>yongeLine.some(line=>line.some((q,i)=>i&&ring.some(p=>nearSegment(p,line[i-1],q)<13)));
  plazas.push([sector.lawns.filter(l=>!onYonge(l)).map(points=>({points})),downtown?paving.concrete:meadow,.022]);
  plazas.push([sector.lawns.filter(onYonge).map(points=>({points})),paving.concrete,.022]);
  // Spec 0095: the floor of a mapped wood is darker and browner than a lawn (shade and leaf litter), on the flat batch.
  // It lies 1.5 cm over the lawns: a wood mapped inside a park at the lawn's own height flickered with it (spec 0099, revisão 2).
  // Spec 0097: only a little darker than the meadow and drawn in the same textured lawn mesh: as a flat dark polygon its hard edge read as a giant
  // shadow, and where it crossed the slopes of the ravines its border stepped against the lawn.
  const woodFloor=new THREE.Color(0x5f7c45),WOOD_Y=.03;
  const cover=[]; // spec 0121: what each layer sounds like underfoot
  for(const [items,color,y] of [...plazas,[(data.greens??[]).filter(g=>!isWood(g)),meadow,.015],[(data.greens??[]).filter(isWood),woodFloor,WOOD_Y],[data.railLand??[],gravel,railY]])for(const item of items){
    const ring=normalizeRing(item.points);if(!ring||ring.length<3)continue;
    const tri=THREE.ShapeUtils.triangulateShape(ring.map(([x,z])=>new THREE.Vector2(x,z)),[]);
    const grass=color===meadow||color===woodFloor,into=grass&&lawnMaterial?lawn:flat;cover.push({points:ring,height:y,grass});
    for(const [i,j,k] of tri)into.tri([ring[i][0],y,ring[i][1]],[ring[k][0],y,ring[k][1]],[ring[j][0],y,ring[j][1]],color,[0,1,0]);
  }
  if(world.city?.footing)disposers.push(world.city.footing.cover(id,data.bounds,cover));
  // Spec 0097: pitches, play areas and pools of the playable sectors around Sherwood Park, flat on the ground over the lawns.
  for(const item of data.sports??[]){
    const {fills,lines}=sportsPieces(item);
    for(const piece of fills){
      const ring=normalizeRing(piece.points);if(!ring||ring.length<3)continue;
      const color=new THREE.Color(piece.color);
      for(const [i,j,k] of THREE.ShapeUtils.triangulateShape(ring.map(([x,z])=>new THREE.Vector2(x,z)),[]))
        flat.tri([ring[i][0],piece.y,ring[i][1]],[ring[k][0],piece.y,ring[k][1]],[ring[j][0],piece.y,ring[j][1]],color,[0,1,0]);
    }
    for(const line of lines){
      const color=new THREE.Color(line.color),pts=line.closed?[...line.points,line.points[0]]:line.points;
      for(let i=1;i<pts.length;i++){
        const a=pts[i-1],b=pts[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.05)continue;
        const n=[-(b[1]-a[1])/l*line.half,(b[0]-a[0])/l*line.half];
        flat.quad([a[0]-n[0],line.y,a[1]-n[1]],[b[0]-n[0],line.y,b[1]-n[1]],[b[0]+n[0],line.y,b[1]+n[1]],[a[0]+n[0],line.y,a[1]+n[1]],color,[0,1,0]);
      }
    }
  }
  // Rail: ballast and two rails on the surface lines (streetcar rails are on the asphalt).
  const rails=new Batch(),steel=new THREE.Color(0x5b5753),ballast=new THREE.Color(0x766d62);
  const strip=(batch,points,offset,half,y,color)=>{
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.05)continue;
      const n=[-(b[1]-a[1])/l,(b[0]-a[0])/l],o=offset;
      const p=(q,s)=>[q[0]+n[0]*(o+s*half),y,q[1]+n[1]*(o+s*half)];
      batch.quad(p(a,-1),p(b,-1),p(b,1),p(a,1),color,[0,1,0]);
    }
  };
  // Spec 0043 (revisão 7): underpasses. The HRDEM is bare earth, so where a street dips under the
  // rail corridor (Lower Simcoe, York, Bay…) the tracks were draped down the ramp and across the
  // asphalt. A piece of track over a car road whose ground lies 2 m or more below the track bed
  // 24 m along it on either side is on a bridge: the track is not drawn on the street, and a deck
  // spans it at the bed's height.
  const carRoads=(data.roads??[]).map(r=>asPath(r)).filter(isCarRoad);
  const pieces=(points)=>{const out=[];for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.05)continue;
    const n=Math.ceil(l/2);for(let j=0;j<n;j++)out.push([[a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n],[a[0]+(b[0]-a[0])*(j+1)/n,a[1]+(b[1]-a[1])*(j+1)/n]]);}return out;};
  // The car road (and its segment) a track piece crosses, with the track bed height, or null.
  const overRoad=([a,b])=>{
    const c=[(a[0]+b[0])/2,(a[1]+b[1])/2];let hit=null;
    for(const f of carRoads)for(let i=1;i<f.points.length;i++){const d=nearSegment(c,f.points[i-1],f.points[i]);if(d<roadHalf(f)+1&&(!hit||d<hit.d))hit={d,f,i};}
    if(!hit)return null;
    const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,u=[(b[0]-a[0])/l,(b[1]-a[1])/l];
    const bed=Math.min(groundY(c[0]+u[0]*24,c[1]+u[1]*24),groundY(c[0]-u[0]*24,c[1]-u[1]*24));
    return bed-groundY(...c)>=2?{...hit,bed,c}:null;
  };
  const onDeck=[];
  for(const rail of data.rails??[]){
    if(rail.bridge&&rail.bridge!=='no')continue;
    if(rail.railway==='tram')continue; // Spec 0086: drawn by buildTracks below
    for(const seg of pieces(rail.points)){
      // Spec 0072: under a bridge deck the track is out of sight (draping would lift it onto it).
      if(ground?.spans?.contains((seg[0][0]+seg[1][0])/2,(seg[0][1]+seg[1][1])/2))continue;
      const over=overRoad(seg);
      if(over){onDeck.push({seg,bed:over.bed,c:over.c});continue;}
      strip(rails,seg,0,1.6,.02,ballast);for(const o of [-.72,.72])strip(rails,seg,o,.04,.16,steel);
    }
  }
  // Spec 0086: streetcar tracks: two rails on every tram way, and a concrete bed where the track leaves the streets.
  if(sector.trams.length){
    const streetRoads=sector.features.filter(isCarRoad).map(f=>({points:f.points,half:roadHalf(f)}));
    const freeSpace=c=>{let free=Infinity;for(const r of streetRoads)for(let i=1;i<r.points.length;i++)free=Math.min(free,nearSegment(c,r.points[i-1],r.points[i])-r.half);return Math.max(0,free);};
    buildTracks(rails,sector.trams,{freeSpace,rail:new THREE.Color(0x85817b),bed:new THREE.Color(0x8d8a83)});
  }
  // Spec 0099: St Clair's streetcar line: platforms, planted medians, overhead line; at the St Clair West portals a real ramp and tunnel,
  // under a street cut open there (below, once every surface is built).
  const openings=[];
  for(const own of tramLines)for(const tunnel of own.tunnels){
    const opening=rampOpening(own,tunnel);if(!openingTouches(opening,data.bounds))continue;
    openings.push(opening);
    if(opening.x<data.bounds[0]||opening.x>=data.bounds[2]||opening.z<data.bounds[1]||opening.z>=data.bounds[3])continue;
    const built=buildTunnel(own,tunnel,{sector:id,quality});root.add(built.root);obstacles.push(...built.obstacles);disposers.push(()=>built.dispose());
  }
  // Spec 0087: a surface track that stops inside the sector goes underground (St Clair West's streetcar station): a concrete portal
  // (two piers, a lintel, a dark mouth and retaining walls), solid so she cannot walk into the tunnel the game does not draw.
  const mouths=tramLines.length?[]:portals(sector.trams,data.bounds); // spec 0099: drawn as a ramp and a tunnel above
  if(mouths.length){
    const mouth=new Batch(),box=new THREE.BoxGeometry(1,1,1),wall=new THREE.Color(0x9a968e),trim=new THREE.Color(0x85827c),dark=new THREE.Color(0x151617);
    mouths.forEach((m,k)=>{
      const u=[Math.cos(m.yaw),-Math.sin(m.yaw)],n=[-u[1],u[0]],y=groundY(m.x,m.z),open=m.width,H=4.6;
      const at=(s,o)=>[m.x+u[0]*s+n[0]*o,m.z+u[1]*s+n[1]*o];
      const put=(s,o,lift,size,color)=>{const [x,z]=at(s,o);mouth.add(box,place(x,y+lift+size[1]/2,z,m.yaw,size),color);};
      for(const side of [-1,1]){
        put(.6,side*(open/2+.6),0,[1.2,H+.8,1.2],wall);                       // pier
        put(-4,side*(open/2+.55),0,[8.4,1.6,.5],trim);                        // retaining wall back along the track
      }
      put(.6,0,H,[1.2,.8,open+2.4],wall);                                      // lintel
      put(2.6,0,0,[3.2,H,open],dark);                                          // the dark mouth
      const [ox,oz]=at(1.6,0);
      obstacles.push({id:`corridor:${id}:portal:${k}`,sector:id,kind:'railway',x:ox,z:oz,halfX:2.4,halfZ:open/2+1.2,yaw:m.yaw,height:H});
      for(const side of [-1,1]){const [wx,wz]=at(-4,side*(open/2+.55));obstacles.push({id:`corridor:${id}:portal:${k}:wall:${side}`,sector:id,kind:'railway',x:wx,z:wz,halfX:4.2,halfZ:.3,yaw:m.yaw,height:1.6});}
    });
    const g=mouth.geometry(),mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9});
    const mesh=new THREE.Mesh(g,mat);mesh.name='toronto:streetcar-portal';mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
    disposers.push(()=>{g.dispose();mat.dispose();});box.dispose();
  }
  // Revisão 9: the underpass as one structure, in the frame of its widest road (u along it, n
  // across): one deck over all its ways (roads and sidewalks) from the first track to the last,
  // the tracks on it at one height (its walls are trenches: trenches.js, revisão 10).
  // Revisão 11: a track piece whose probe fell into the carved street (a bed metres below the
  // others) pulled the whole deck down onto the road: the deck's top is the lowest bed within 1 m
  // of the median (every piece over the street still lies on it).
  const deckTop=beds=>{const sorted=[...beds].sort((x,y)=>x-y),median=sorted[sorted.length>>1];return Math.min(...sorted.filter(b=>b>=median-1))+.03;};
  const group=world.city?.underpasses??[];
  if(onDeck.length&&group.length){
    const main=group.reduce((a,b)=>b.half>a.half?b:a),p=main.points[0],q=main.points.at(-1);
    const L=Math.hypot(q[0]-p[0],q[1]-p[1])||1,u=[(q[0]-p[0])/L,(q[1]-p[1])/L],n=[-u[1],u[0]];
    const S=([x,z])=>(x-p[0])*u[0]+(z-p[1])*u[1],O=([x,z])=>(x-p[0])*n[0]+(z-p[1])*n[1];
    const at=(s,o)=>[p[0]+u[0]*s+n[0]*o,p[1]+u[1]*s+n[1]*o],yaw=-Math.atan2(u[1],u[0]);
    const offs=group.flatMap(w=>w.points.map(pt=>[O(pt),w.half])),along=group.flatMap(w=>w.points.map(S));
    const oMin=Math.min(...offs.map(([o,h])=>o-h))-.5,oMax=Math.max(...offs.map(([o,h])=>o+h))+.5;
    const ss=onDeck.map(d=>S(d.c)),s0=Math.min(...ss)-3,s1=Math.max(...ss)+3,top=deckTop(onDeck.map(d=>d.bed));
    const structure=new Batch(),box=new THREE.BoxGeometry(1,1,1),concrete=new THREE.Color(0x9a968e),slab=new THREE.Color(0x85827c);
    const [dx,dz]=at((s0+s1)/2,(oMin+oMax)/2);
    structure.add(box,place(dx,top-.7,dz,yaw,[s1-s0,1.4,oMax-oMin+1.2]),slab);
    for(const {seg} of onDeck){strip(structure,seg,0,1.6,top+.02,ballast);for(const o of [-.72,.72])strip(structure,seg,o,.04,top+.16,steel);}
    const g=structure.geometry(),m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85});
    const mesh=new THREE.Mesh(g,m);mesh.name='toronto:rail-underpass';mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
    disposers.push(()=>{g.dispose();m.dispose();});box.dispose();
  }
  // Spec 0187: lawns and greens run on under a bridge deck over the land (the Spadina Rd bridge), not up its side as a wall.
  const underDeck_=ground?.spans?.decks.some(d=>d.under&&[[d.s0,d.o0],[d.s0,d.o1],[d.s1,d.o0],[d.s1,d.o1]].some(([a,b])=>{const [x,z]=d.point(a,b);return x>=data.bounds[0]-30&&x<=data.bounds[2]+30&&z>=data.bounds[1]-30&&z<=data.bounds[3]+30;}));
  if(!lawn.empty){
    const woods=(data.greens??[]).filter(isWood).map(g=>normalizeRing(g.points)).filter(Boolean);
    const geometry=clearOfWoods(drapeOnGround(lawn.geometry(),3,{exact,land:atSunset((data.bounds[0]+data.bounds[2])/2,(data.bounds[1]+data.bounds[3])/2)||underDeck_}),woods),mesh=new THREE.Mesh(geometry,lawnMaterial);
    mesh.name='toronto:corridor-lawns';mesh.receiveShadow=true;root.add(mesh);disposers.push(()=>{geometry.dispose();lawnMaterial.dispose();});
  }else lawnMaterial?.dispose();
  for(const [batch,name,rough] of [[flat,'toronto:corridor-greens',.95],[rails,'toronto:corridor-rail',.8]]){
    if(batch.empty)continue;
    const geometry=drapeOnGround(batch.geometry(),3,{exact,land:underDeck_&&batch===flat}),mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:rough,polygonOffset:true,polygonOffsetFactor:batch===rails?-2:0,polygonOffsetUnits:batch===rails?-2:-1}); // spec 0127: the asphalt's own offset is -1, and at a grazing angle it hid the streetcar rails a few metres ahead;
    const mesh=new THREE.Mesh(geometry,mat);mesh.name=name;mesh.receiveShadow=true;root.add(mesh);disposers.push(()=>{geometry.dispose();mat.dispose();});
  }
  // Spec 0099: the ground and every street surface open over the streetcar ramps.
  if(openings.length)for(const mesh of [...root.children,...streets.root.children,...surfaces.root.children]){
    if(!mesh.isMesh||mesh.name.startsWith('toronto:streetcar'))continue;
    if(mesh.name==='toronto:ground-tile'){mesh.material=addGrassDetail(material.clone(),{worldMap:true});const own=mesh.material;disposers.push(()=>own.dispose());}
    for(const opening of openings)cutOpening(mesh.material,opening);
  }
  // The railway is solid along its tracks (pieces of up to 4 m, 3.4 m wide), except where a street
  // or a walk crosses it (a level crossing, or Bloor over the rail): the OSM railway *land* is not
  // solid, it also covers the bridges and the street above.
  // Spec 0043: walks on a landmark deck drawn overhead (`overhead`) do not open it.
  const crossings=sector.features.filter(f=>f.kind==='path'&&!overhead.has(f.osmId));
  // Spec 0043 (revisão 9): nor under the Rod Robbie Bridge deck, where she walks over the tracks.
  const underDeck=underBridge(world.city?.landmarks?.landmarks,2.2);
  const crossed=q=>crossings.some(f=>f.points.some((r,i)=>i&&nearSegment(q,f.points[i-1],r)<(isCarRoad(f)?roadHalf(f)+2.5:3)));
  for(const [k,rail] of (data.rails??[]).entries()){
    if(rail.railway==='tram'||rail.bridge&&rail.bridge!=='no'||rail.tunnel&&rail.tunnel!=='no')continue;
    for(let i=1;i<rail.points.length;i++){
      const a=rail.points[i-1],b=rail.points[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.1)continue;
      const n=Math.ceil(l/4),u=[(b[0]-a[0])/l,(b[1]-a[1])/l];
      for(let j=0;j<n;j++){
        const c=[a[0]+u[0]*(j+.5)*l/n,a[1]+u[1]*(j+.5)*l/n];if(crossed(c)||underDeck(...c)||ground?.spans?.contains(...c,1))continue;
        obstacles.push({id:`corridor:${id}:rail:${k}:${i}:${j}`,sector:id,kind:'railway',x:c[0],z:c[1],halfX:l/n/2+.05,halfZ:1.7,yaw:Math.atan2(-u[1],u[0]),height:1});
      }
    }
  }
  // Spec 0043: steps, walls, planting beds and food stands of the CN Tower district.
  const details=buildCnDistrictDetails(data,{sectorId:id,buildings:data.buildings,landmarks:world.city?.landmarks?.landmarks??[],trenches:world.city?.ground?.trenches??[]});
  root.add(details.root);disposers.push(()=>details.dispose());obstacles.push(...details.obstacles); // low pieces: the camera passes over them
  const streetLife=buildYongeStreetLife(id,quality);
  if(streetLife){
    root.add(streetLife.mesh);
    obstacles.push(...streetLife.obstacles);
    disposers.push(()=>streetLife.dispose());
  }
  // Spec 0144: the bronze elephant outside the Art Gallery of Ontario.
  const elephant=buildCouchMonster(id,quality);
  if(elephant){root.add(elephant.root);obstacles.push(...elephant.obstacles);cameraObstacles.push(...elephant.cameraObstacles);disposers.push(()=>elephant.dispose());}
  // Spec 0174: the CNE midway (rides, game booths and food stalls) on the lot north of the Coliseum.
  const midway=buildCneMidway(id,quality);
  if(midway){root.add(midway.root);obstacles.push(...midway.obstacles);disposers.push(()=>midway.dispose());}
  // Spec 0215: the Lunar New Year night market on the lawn in front of the Stanley Barracks.
  const nightMarket=buildNightMarket(id,quality);
  if(nightMarket){root.add(nightMarket.root);obstacles.push(...nightMarket.obstacles);disposers.push(()=>nightMarket.dispose());}
  // Spec 0223: the BeaverTails stand on Centre Island.
  const beaverTails=buildBeaverTailsStand(id);
  if(beaverTails){root.add(beaverTails.root);obstacles.push(...beaverTails.obstacles);disposers.push(()=>beaverTails.dispose());}
  // Spec 0146: the bench of memory 08 in Sir Winston Churchill Park.
  const parkBench=buildParkBench(id);
  if(parkBench){root.add(parkBench.root);obstacles.push(...parkBench.obstacles);cameraObstacles.push(...parkBench.cameraObstacles);disposers.push(()=>parkBench.dispose());}
  // Spec 0226: the set of orange rental bikes beside memory 26 on Centre Island.
  const islandBikes=buildIslandBikes(id);
  if(islandBikes){root.add(islandBikes.root);obstacles.push(...islandBikes.obstacles);cameraObstacles.push(...islandBikes.cameraObstacles);disposers.push(()=>islandBikes.dispose());}
  const residents=buildStreetResidents(id,residentModel,quality);
  if(residents){root.add(residents.mesh);obstacles.push(...residents.obstacles);disposers.push(()=>residents.dispose());}
  // Spec 0198: the Tim Hortons storefronts of this sector.
  const timStores=buildTimHortonsStores(id,quality);
  if(timStores){root.add(timStores.root);obstacles.push(...timStores.obstacles);disposers.push(()=>timStores.dispose());}
  // Spec 0097 (revisão 1): the entrance of Sherwood Park and the Keewatin Park walk, matched to what the owner checked on the street.
  const sherwood=buildSherwoodDressing(id,data,quality);
  if(sherwood){root.add(sherwood.root);obstacles.push(...sherwood.obstacles);disposers.push(()=>sherwood.dispose());}
  lap('ground');yield;mark=performance.now();
  // Stations: TTC headhouses, stair entrances and doors (ttc-entrances.js); Union's landmark.
  const stationBuildings=new Set(data.buildings.filter(b=>b.tags?.building==='train_station'&&b.osmId!==unionBuilding).map(b=>b.osmId));
  // Spec 0119: a small building (a kiosk) that carries a downtown station's door is its headhouse: brick, glass band, name and roundel.
  for(const st of stations)for(const e of st.entrances??[]){
    if(!e.door)continue;
    for(const b of data.buildings){
      const ring=normalizeRing(b.points);if(!ring||b.tags?.building==='train_station'||stationBuildings.has(b.osmId))continue;
      const area=Math.abs(ring.reduce((t,[x,z],i)=>{const [u,v]=ring[(i+1)%ring.length];return t+(x*v-u*z);},0)/2);
      if(area>400)continue;
      if(ring.some((a,i)=>nearSegment(e.door,a,ring[(i+1)%ring.length])<.6))stationBuildings.add(b.osmId);
    }
  }
  const entrances=buildTtcEntrances(sector,data,stations,quality,{stationBuildings});
  root.add(entrances.root);disposers.push(()=>entrances.dispose());obstacles.push(...entrances.obstacles);cameraObstacles.push(...entrances.cameraObstacles);
  let union=null;
  const unionFeature=sector.features.find(f=>f.kind==='building'&&f.osmId===unionBuilding);
  if(unionFeature){union=buildUnionStation(sector,unionFeature,quality);root.add(union.root);disposers.push(()=>union.dispose());cameraObstacles.push(...union.cameraObstacles);}
  lap('stations');yield;mark=performance.now();
  // Buildings: towers, main-street blocks, civic stone and glass offices; houses in one batch.
  const buildings=sector.features.filter(f=>f.kind==='building'&&!stationBuildings.has(f.osmId)&&f.osmId!==unionBuilding);
  const houses=[],others=[];
  const elevated=new Set();
  for(const f of buildings){const p=planBuilding(f,sector);if(!p)continue;if(p.minY>=2.5)elevated.add(f.osmId);(p.type==='house'&&!p.minY?houses:others).push(f);}
  lap('plans');yield;mark=performance.now();
  const built=buildTorontoBuildings(sector,others,quality);root.add(built.root);disposers.push(()=>built.dispose());
  lap('buildings');yield;mark=performance.now();
  const homes=houses.length?houseBatch(houses.map(f=>({osmId:f.osmId,building:f.tags?.building??'house',levels:Number.parseFloat(f.tags?.['building:levels'])||null,roofShape:f.tags?.['roof:shape'],points:f.points})),quality):null;
  if(homes){root.add(homes.root);disposers.push(()=>homes.dispose());}
  // Spec 0083: Chinatown's storefront dressing (bays, blade signs, produce stands kept off walks and kerbs).
  if(data.chinatown){
    const walksAndRoads=sector.features.filter(f=>f.kind==='path'&&f.points?.length>1&&!f.edge);
    const clearOf=p=>!walksAndRoads.some(f=>f.points.some((q,i)=>i&&nearSegment(p,f.points[i-1],q)<(isCarRoad(f)?roadHalf(f)+.6:1.1)));
    const dressing=buildChinatownDressing(built.plans,{quality,sector:id,clearOf});root.add(dressing.root);disposers.push(()=>dressing.dispose());obstacles.push(...dressing.obstacles);
  }
  // Spec 0119: the lit panels of Sankofa Square, on the walls that face it (only sectors within 95 m of the square get any).
  {const screens=buildSankofaBillboards(built.plans,{quality});if(screens){root.add(screens.root);disposers.push(()=>screens.dispose());}}
  // Spec 0127: the podium across the street from Kream (one sector has it).
  {const podium=buildTeahousePodium(built.plans,{quality});if(podium){root.add(podium.root);disposers.push(()=>podium.dispose());}}
  for(const f of [...buildings,...(unionFeature?[unionFeature]:[]),...data.buildings.filter(b=>stationBuildings.has(b.osmId))]){
    const ring=normalizeRing(f.points);if(!ring||ring.length<3||elevated.has(f.osmId))continue; // she walks under a skywalk
    // Spec 0073: a roof (`building=roof`, a canopy on posts) is walked under: its posts are solid, its footprint is not.
    if(f.tags?.building==='roof'){const walks=sector.features.filter(w=>w.kind==='path'&&w.points?.length>1);
      ring.forEach(([x,z],i)=>!walks.some(w=>w.points.some((q,k)=>k&&nearSegment([x,z],w.points[k-1],q)<1.3))&&obstacles.push({id:`corridor:${id}:canopy:${f.osmId}:${i}`,sector:id,kind:'furniture',x,z,radius:.14,height:3.3}));continue;}
    obstacles.push(polygonObstacle(`corridor:${id}:building:${f.osmId}`,ring,{kind:'building',sector:id,osmId:f.osmId}));
  }
  // Spec 0083 (revisão 3): the setback strips along the street-facing facades (station doors kept free).
  obstacles.push(...setbackObstacles(`corridor:${id}`,sector.facing,{sector:id,
    entrances:(data.points??[]).filter(p=>p.type==='subway_entrance').map(p=>[p.x,p.z])}));
  // A canopy on posts (`building=roof`) is walked under, so the camera passes through it too: as a solid
  // box it pinned the camera to 0 m (pitch overhead) every time she stepped out from under it.
  const roofIds=new Set(buildings.filter(f=>f.tags?.building==='roof').map(f=>f.osmId));
  for(const plan of built.plans.filter(q=>!roofIds.has(q.osmId)))cameraObstacles.push({kind:'building',id:plan.osmId,points:plan.ring,minHeight:plan.minY?(plan.base??0)+plan.minY:(plan.base??0)-(plan.plinth??0)-.3,height:(plan.base??0)+plan.totalHeight});
  for(const f of houses){const ring=normalizeRing(f.points);if(!ring)continue;const g=ground?ground.grade(ring):{high:0,low:0};cameraObstacles.push({kind:'building',id:f.osmId,points:ring,minHeight:g.low-.3,height:g.high+(Number.parseFloat(f.tags?.['building:levels'])||2)*3+3});}
  lap('houses');yield;mark=performance.now();
  // Trees: OSM trees and City street trees, thinned to 5 m and kept off walks, roads and things.
  const mapped=(data.points??[]).filter(p=>p.type==='tree').map(p=>({id:p.osmId,x:p.x,z:p.z,species:p.tags?.species??p.tags?.genus??'',leaf:p.tags?.leaf_type,dbh:null,inScene:true,source:'osm'}));
  const portalClear=portalZones(metroRegistry(world.city)); // spec 0116: no tree on the clear ground of a subway portal
  const blocked=t=>buildings.some(f=>pointIn([t.x,t.z],f.points))||zoneHit(portalClear,[t.x,t.z],.6)||
    sector.features.some(f=>f.kind==='path'&&!f.edge&&f.points.some((q,i)=>i&&nearSegment([t.x,t.z],f.points[i-1],q)<(isCarRoad(f)?roadHalf(f)+.4:.9)))||
    obstacles.some(o=>o.radius!==undefined&&Math.hypot(o.x-t.x,o.z-t.z)<o.radius+1.1)||
    (sherwood?.treeFree??[]).some(c=>Math.hypot(c.x-t.x,c.z-t.z)<c.r)||inNightMarket(t.x,t.z,1.5); // spec 0215: no tree stands on the market's ground
  const tdFrontageTrees=new Set([12069145634,12069145635,12069145636,659588]);
  // Spec 0095: the mapped woods (Cedarvale Ravine and the other ravines) get an estimated canopy, kept off trails and streets.
  const paths=sector.features.filter(f=>f.kind==='path');
  const woods=woodlandTrees(data.greens,{quality,bounds:data.bounds,buildings:buildings.map(f=>f.points),
    roads:paths.filter(isCarRoad).map(f=>({points:f.points,half:roadHalf(f)})),walks:paths.filter(f=>!isCarRoad(f)).map(f=>({points:f.points,half:walkHalf(f)}))});
  const athletics=world.city?.landmarks?.landmarks?.find(l=>l.id==='ntci-athletics');
  const slim=t=>line?line.slim(t):t;
  const candidates=[...mapped.map(slim),...[...lineTrees,...dressingTrees(world.city?.landmarks?.landmarks).filter(t=>t.x>=data.bounds[0]&&t.x<data.bounds[2]&&t.z>=data.bounds[1]&&t.z<data.bounds[3])].map(t=>({...t,inScene:true})),...(data.trees??[]).map(t=>({...slim(t),inScene:true})),...woods].filter(t=>{
    const atTd=t.x>5382&&t.x<5425&&t.z>-6091&&t.z<-6067;
    return (!atTd||tdFrontageTrees.has(Number(t.id)))&&(!athletics||!athleticsInside([t.x,t.z],athletics))&&!blocked(t)&&tramClear(t);
  });
  const trees=thinTrees(candidates,quality==='low'?8:5).kept;
  for(const own of tramLines){
    const planted=new Set(trees.filter(t=>t.source==='street').map(t=>t.id));
    const stops=buildStreetcarStops(own,data.bounds,{sector:id,quality,trees:own===line?lineTrees.filter(t=>planted.has(t.id)):[]});
    root.add(stops.root);obstacles.push(...stops.obstacles);disposers.push(()=>stops.dispose());
  }
  // Spec 0095: below High the woodland trees are impostors (as the 0018 woods near Keele), so a ravine sector stays cheap.
  const species=buildSpeciesTrees(trees,{quality,far:t=>quality==='low'||t.source==='wood'&&quality!=='high',chunk:()=>id});root.add(species.root);disposers.push(()=>species.dispose());
  obstacles.push(...treeObstacles(trees).map(o=>({...o,id:`corridor:${id}:${o.id}`,sector:id})));
  lap('trees');
  // Obstacle ids are made unique per sector (the builders' own ids repeat across sectors).
  for(const o of obstacles)if(!String(o.id).startsWith('corridor:'))o.id=`corridor:${id}:${o.id}`;
  root.userData={system:'toronto-corridor',sector:id,representation:'OSM geometry, City 3D Massing heights and street trees; facades, lamps between mapped ones and colours are illustrative'};
  return {root,obstacles,cameraObstacles,timing,attachTreePack:pack=>species.attach(pack),
    stats:{buildings:others.length,houses:houses.length,trees:trees.length,woodTrees:trees.filter(t=>t.source==='wood').length,triangles:built.stats.triangles+(homes?.triangles??0)+(union?.triangles??0)+(residents?.triangles??0),
      kerbRuns:plan.kerbs.length,lamps:plan.lamps.length,entrances:entrances.stats.entrances},
    dispose(){root.removeFromParent();for(const d of disposers)d();}};
}
