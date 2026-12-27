import * as THREE from 'three';
import {Batch,place} from './toronto-batch.js';
import {groundY} from './toronto-ground.js';
import {polygonObstacle} from './world-obstacles.js';
import {normalizeRing} from './building-shape.js';
import {underBridge} from './landmark-crossings.js';
import {nearTrench} from './trenches.js';

// Spec 0043 (revisão de fidelidade): ground-level detail of the CN Tower district, only in the
// sectors the importer marks `district: 'cn-tower'`, all from OSM:
// - steps (`highway=steps`): flights of treads that follow the HRDEM ground between their ends,
//   with cheek walls; where the HRDEM is flatter than one riser the nosings are drawn on the ground;
// - retaining walls and walls (`barrier=retaining_wall|wall`): concrete walls from the lower side
//   to a 0.9 m parapet above the higher side (the parapet height is an estimate; OSM `height` wins);
// - planting beds (`leisure=garden` under 400 m², the plaza's raised planters): a 0.45 m kerb
//   around a soil-and-grass top;
// - food stands: OSM `amenity=fast_food|ice_cream|cafe` nodes on the ground level that are not
//   inside a building or a landmark: an unbranded 3.0 × 2.2 m kiosk with an awning.
// Everything solid becomes an obstacle; nothing is invented where OSM maps nothing.

const C={
  stone:new THREE.Color(0xb9b3a8),riser:new THREE.Color(0x8f897f),nosing:new THREE.Color(0x5f5a53),
  wall:new THREE.Color(0xa8a297),cap:new THREE.Color(0xc4bfb4),kerb:new THREE.Color(0x9c968c),
  soil:new THREE.Color(0x4a3a2c),bed:new THREE.Color(0x5f7f43),
  kiosk:new THREE.Color(0xe9e4d8),counter:new THREE.Color(0x6b5a4a),
  awnings:[0x9c2f2a,0x2f5f7a,0x3f6b3a,0xb4772a].map(c=>new THREE.Color(c)),
};
const RISE=.165,box=new THREE.BoxGeometry(1,1,1);
const yawOf=(u)=>Math.atan2(-u[1],u[0]);
const num=v=>{const n=Number.parseFloat(v);return Number.isFinite(n)?n:null;};
const area=r=>Math.abs(r.reduce((s,[x,z],i)=>{const [u,v]=r[(i+1)%r.length];return s+(x*v-u*z);},0)/2);
const inside=([x,z],ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;};
const STAND_AMENITIES=new Set(['fast_food','ice_cream','cafe']);

const CAR_ROADS=new Set(['motorway','trunk','primary','secondary','tertiary','unclassified','residential','motorway_link','trunk_link','primary_link','secondary_link','tertiary_link']);

export function buildCnDistrictDetails(data,{sectorId,buildings=[],landmarks=[],trenches=[]}={}){
  const root=new THREE.Group();root.name='toronto:cn-district:'+sectorId;
  const obstacles=[],batch=new Batch(),bridged=underBridge(landmarks,1);
  if(data.district!=='cn-tower')return {root,obstacles,dispose(){}};
  const solid=(id,c,u,len,width,height)=>obstacles.push({id:`cn:${sectorId}:${id}`,sector:sectorId,kind:'district',x:c[0],z:c[1],halfX:len/2,halfZ:width/2,yaw:yawOf(u),height});

  const near=(q,p0,p1)=>{const dx=p1[0]-p0[0],dz=p1[1]-p0[1],l2=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((q[0]-p0[0])*dx+(q[1]-p0[1])*dz)/l2));return Math.hypot(q[0]-p0[0]-dx*t,q[1]-p0[1]-dz*t);};
  const paths=[...(data.walks??[]),...(data.roads??[])].filter(w=>!(w.layer&&w.layer!=='0')&&!(w.bridge&&w.bridge!=='no'));
  const crossed=(q,skip=null,reach=1.6)=>paths.some(w=>w!==skip&&w.points.some((r,j)=>j&&near(q,w.points[j-1],r)<reach));

  // Spec 0193 (revision 5): a wall mapped across a street that runs on a bridge (the Blue Jays Way deck over the rail corridor) is the bridge's own parapet or the cutting's wall, never a wall across the road:
  // `paths` leaves bridge ways out, so the wall stood 1.2 m high across the whole carriageway. Within the carriageway and its sidewalks the pieces are left out.
  const onDeckRoad=q=>(data.roads??[]).some(w=>w.bridge&&w.bridge!=='no'&&CAR_ROADS.has(w.highway)&&w.points.some((r,j)=>j&&near(q,w.points[j-1],r)<9));
  // Steps. A flight inside a landmark's outline or one of its parts (Ripley's front steps) is the
  // landmark model's own; it is not drawn twice.
  const landmarkRings=landmarks.flatMap(l=>[l.points,...(l.parts??[]).map(p=>p.points)]).filter(Boolean);
  for(const walk of data.walks??[]){
    if(walk.highway!=='steps'||walk.layer&&walk.layer!=='0'||walk.indoor==='yes'||walk.conveying==='yes')continue;
    const mid=walk.points[Math.floor(walk.points.length/2)],first=walk.points[0];
    if(landmarkRings.some(r=>inside(mid,r)||inside(first,r)||inside(walk.points.at(-1),r)))continue;
    const width=num(walk.width)??2.4;
    for(let i=1;i<walk.points.length;i++){
      const a=walk.points[i-1],b=walk.points[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<.6)continue;
      const u=[(b[0]-a[0])/len,(b[1]-a[1])/len],n=[-u[1],u[0]],yaw=yawOf(u);
      const ya=groundY(...a),yb=groundY(...b),dy=yb-ya,low=Math.min(ya,yb);
      const count=Math.max(3,Math.round(Math.abs(dy)/RISE)),run=len/count;
      for(let k=0;k<count;k++){
        const t=(k+.5)/count,c=[a[0]+u[0]*len*t,a[1]+u[1]*len*t];
        if(Math.abs(dy)>=RISE*2){
          // A tread whose top is the HRDEM ground under its centre (the height the player walks at),
          // down past the lower end: the flight never stands above or sinks under the walk.
          const top=groundY(...c)+.03,bottom=low-.3;
          batch.add(box,place(c[0],(top+bottom)/2,c[1],yaw,[run+.02,top-bottom,width]),C.stone);
          const e=dy>0?k/count:(k+1)/count,edge=[a[0]+u[0]*len*e,a[1]+u[1]*len*e];
          batch.add(box,place(edge[0],top+.006,edge[1],yaw,[.06,.012,width]),C.nosing);
        }else{
          // Flat in the HRDEM: the nosings on the ground show the flight.
          const e=k/count,edge=[a[0]+u[0]*len*e,a[1]+u[1]*len*e];
          batch.add(box,place(edge[0],groundY(...edge)+.02,edge[1],yaw,[.08,.03,width]),C.nosing);
          batch.add(box,place(c[0],groundY(...c)+.01,c[1],yaw,[run-.08,.02,width]),C.stone);
        }
      }
      // Cheek walls on both sides, 0.9 m above the flight (estimate), solid. They stop 1 m short
      // of both ends, where the walks that meet the flight come in from the side.
      // Pieces of a cheek within 1.6 m of another mapped walk are left open.
      const cheek=len-2,m=Math.max(1,Math.ceil(cheek/1.5)),top=Math.max(ya,yb)+.9,bottom=low-.3;
      // Only straight flights (two OSM nodes) get cheeks: a bent flight's pieces would not meet.
      if(cheek>.5&&walk.points.length===2)for(const side of [-1,1])for(let j=0;j<m;j++){
        const s0=1+cheek*(j+.5)/m,mid=[a[0]+u[0]*s0+n[0]*(width/2+.12)*side,a[1]+u[1]*s0+n[1]*(width/2+.12)*side];
        if(crossed(mid,walk))continue;
        batch.add(box,place(mid[0],(top+bottom)/2,mid[1],yaw,[cheek/m+.02,top-bottom,.24]),C.wall);
        batch.add(box,place(mid[0],top+.04,mid[1],yaw,[cheek/m+.02,.08,.32]),C.cap);
        solid(`steps:${walk.osmId}:${i}:${side}:${j}`,mid,u,cheek/m,.3,top-low);
      }
    }
  }

  // Retaining walls and walls, in pieces of up to 2 m; a piece within 1.6 m of a mapped walk or
  // street is left open (where OSM routes a path through, the wall must end there).
  for(const wall of data.barriers??[]){
    const pieces=[];
    for(let i=1;i<wall.points.length;i++){
      const a=wall.points[i-1],b=wall.points[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]),m=Math.max(1,Math.ceil(len/2));
      for(let j=0;j<m;j++)pieces.push([[a[0]+(b[0]-a[0])*j/m,a[1]+(b[1]-a[1])*j/m],[a[0]+(b[0]-a[0])*(j+1)/m,a[1]+(b[1]-a[1])*(j+1)/m],`${i}:${j}`]);
    }
    for(const [a,b,key] of pieces){
      const len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<.2)continue;
      const u=[(b[0]-a[0])/len,(b[1]-a[1])/len],n=[-u[1],u[0]],c=[(a[0]+b[0])/2,(a[1]+b[1])/2];
      if(crossed(c)||onDeckRoad(c)||bridged(...c)||nearTrench(trenches,...c))continue; // revisão 9: under the Rod Robbie Bridge; 10: a trench wall draws it
      const i=key;
      const sides=[-1,1].flatMap(s=>[a,c,b].map(p=>groundY(p[0]+n[0]*1.5*s,p[1]+n[1]*1.5*s)));
      const high=Math.max(...sides),low=Math.min(...sides);
      const top=wall.height?low+wall.height:high+(wall.barrier==='retaining_wall'?.9:1.2),bottom=low-.3;
      batch.add(box,place(c[0],(top+bottom)/2,c[1],yawOf(u),[len+.05,top-bottom,.35]),C.wall);
      batch.add(box,place(c[0],top+.04,c[1],yawOf(u),[len+.05,.08,.45]),C.cap);
      solid(`wall:${wall.osmId}:${i}`,c,u,len,.45,top-low);
    }
  }

  // Raised planting beds.
  for(const green of data.greens??[]){
    if(green.tags?.leisure!=='garden')continue;
    const ring=normalizeRing(green.points);if(!ring||ring.length<3||area(ring)>400)continue;
    const top=Math.max(...ring.map(p=>groundY(...p)))+.45,low=Math.min(...ring.map(p=>groundY(...p)));
    for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<.05)continue;
      const u=[(b[0]-a[0])/len,(b[1]-a[1])/len];
      batch.add(box,place((a[0]+b[0])/2,(top+low-.2)/2,(a[1]+b[1])/2,yawOf(u),[len+.3,top-low+.2,.3]),C.kerb);
    }
    const tri=THREE.ShapeUtils.triangulateShape(ring.map(([x,z])=>new THREE.Vector2(x,z)),[]);
    for(const [i,j,k] of tri)batch.tri([ring[i][0],top-.06,ring[i][1]],[ring[k][0],top-.06,ring[k][1]],[ring[j][0],top-.06,ring[j][1]],C.bed,[0,1,0]);
    obstacles.push(polygonObstacle(`cn:${sectorId}:bed:${green.osmId}`,ring,{kind:'district',sector:sectorId,height:top-low}));
  }

  // Food stands.
  const rings=[...buildings.map(b=>b.points),...landmarks.flatMap(l=>[l.points,...(l.extras??[]).map(e=>e.points)])];
  for(const point of data.points??[]){
    const t=point.tags??{};
    if(point.type!=='storefront'||!STAND_AMENITIES.has(t.amenity)||(t.level&&t.level!=='0'))continue;
    const at=[point.x,point.z];if(rings.some(r=>r&&inside(at,r)))continue;
    // Revisão 11: a food truck mapped where it parks (Front St) is not a kiosk in the traffic lane.
    if((data.roads??[]).some(w=>CAR_ROADS.has(w.highway)&&w.points.some((r,j)=>j&&near(at,w.points[j-1],r)<1.75*(parseInt(w.lanes)||2)+.5)))continue;
    const y=groundY(...at),k=Math.abs(Number(point.osmId))%C.awnings.length,yaw=(Math.abs(Number(point.osmId))%4)*Math.PI/2;
    batch.add(box,place(at[0],y+1.3,at[1],yaw,[3,2.6,2.2]),C.kiosk);
    batch.add(box,place(at[0],y+1.0,at[1],yaw,[3.08,.08,2.4]),C.counter);
    batch.add(box,place(at[0],y+2.75,at[1],yaw,[3.3,.12,2.9]),C.awnings[k]);
    obstacles.push({id:`cn:${sectorId}:stand:${point.osmId}`,sector:sectorId,kind:'district',x:at[0],z:at[1],halfX:1.6,halfZ:1.2,yaw,height:2.8});
  }

  let geometry=null,material=null;
  if(!batch.empty){
    geometry=batch.geometry();material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85});
    const mesh=new THREE.Mesh(geometry,material);mesh.name='toronto:cn-district-details';mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
  }
  return {root,obstacles,dispose(){geometry?.dispose();material?.dispose();}};
}
