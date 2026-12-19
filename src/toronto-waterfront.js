// Spec 0072: the Central Waterfront — Lake Ontario, the quay wall, the WaveDecks, Harbourfront
// Centre, HTO Park and the Toronto Music Garden. Geometry comes from OSM (data/toronto-waterfront.json);
// heights, furniture, planting and colours are ESTIMATED or illustrative.
//
// The lake and the quay edge are light and always on the scene. Everything else is built by zone
// when she comes near and released when she leaves; collision is registered once and does not
// depend on what is drawn.
import {hedgeTexture} from './hedge-art.js';
import {createFlowerField,CELL} from './flower-bed.js';
import * as THREE from 'three';
import {Batch,place,canvas,canvasTexture} from './toronto-batch.js';
import {pondWater} from './grenadier-pond.js';
import {pointInPolygon,seeded} from './geo.js';
import {drapeExact} from './toronto-ground.js';
import {polygonObstacle} from './world-obstacles.js';
import {deckRing,edgeDistance,knollLift,waveLift} from './waterfront-geo.js';
import {planHarbour,harbourBuilders} from './toronto-harbour.js';
import {mainlandDock,planIsland} from './centre-island.js';
import {islandBuilders} from './centre-island-build.js';
import {planCentreville} from './centreville.js';
import {centrevilleBuilders} from './centreville-build.js';

// Spec 0075 (V9): the island is three zones (the dock and north shore, Centreville, the gardens and the beach), each built
// only while she is within reach, so the park's geometry is never all in the scene at once.
const ISLAND_ZONES=[{id:'island',west:6600,east:7400,north:3100,south:3720},{id:'centreville',west:7200,east:7750,north:3400,south:3720},
  {id:'island-south',west:6900,east:7750,north:3720,south:4350},
  // Spec 0076 (V10): Hanlan's Point and Gibraltar Point to the west, Ward's Island and Algonquin to the east; two zones each.
  {id:'hanlans',west:4800,east:6650,north:2450,south:3560},{id:'gibraltar',west:4800,east:6900,north:3560,south:4600},
  {id:'wards',west:7750,east:9900,north:2000,south:3350},{id:'wards-south',west:7750,east:9900,north:3350,south:4560}];
const MAINLAND_ZONES=[{id:'garden',west:5300,east:5950},{id:'hto',west:5950,east:6380},{id:'harbourfront',west:6380,east:6780},
  // Spec 0073 (V7): Love Park, Harbour Square and the ferry terminal.
  {id:'harbour',west:6780,east:7700}];
const ZONES=[...MAINLAND_ZONES,...ISLAND_ZONES];
const isIslandZone=zone=>ISLAND_ZONES.includes(zone);
const [Z_ISLAND,Z_CENTREVILLE,Z_SOUTH,Z_HANLANS,Z_GIBRALTAR,Z_WARDS,Z_WARDS_SOUTH]=ISLAND_ZONES;
// Queens Quay West, sampled from its OSM centreline (local metres).
const QUAY_LINE=[[5850,1645],[5900,1620],[6000,1596],[6100,1569],[6200,1527],[6300,1498],[6400,1474],[6500,1451],[6600,1423],[6720,1398]];
// Spec 0074: the island is far south of the mainland zones, so a point's zone depends on z as well.
const islandZoneOf=(x,z)=>x<6650?(z<3560?Z_HANLANS:Z_GIBRALTAR):x>=7750?(z<3350?Z_WARDS:Z_WARDS_SOUTH):z>3720?Z_SOUTH:x>=7200&&z>=3400?Z_CENTREVILLE:Z_ISLAND;
const zoneOf=(x,z=0)=>z>2400||(x>=7750&&z>2000)?islandZoneOf(x,z):MAINLAND_ZONES.find(zone=>x<zone.east)??MAINLAND_ZONES.at(-1);
const LOAD=480,RELEASE=640;

const color=hex=>new THREE.Color(hex);
const C={granite:color(0x9d9a93),coping:color(0xb9b5ac),wall:color(0x7d7a72),promenade:color(0xb7b0a2),path:color(0xc8c2b4),brickPath:color(0x9c8676),
  wood:color(0x9a6b43),woodDark:color(0x6f4a30),glulam:color(0xc79a66),sand:color(0xe2cd9c),soil:color(0x6b5a40),grass:color(0x6f9a48),grassLight:color(0x8fb25a),
  asphalt:color(0x55585a),yellow:color(0xf3c316),lineYellow:color(0xd9b23a),white:color(0xe8e6df),steel:color(0x6d737a),dark:color(0x34383c),
  brick:color(0x93503a),brickDark:color(0x74402f),glass:color(0x5d7880),trim:color(0xd8d4c8),stone:color(0x8f8b82),red:color(0xb3261e),
  trunk:color(0x6b5136),birch:color(0xd9d5c8),willow:color(0x9db35a),conifer:color(0x2f5138),leaf:color(0x5d8a3e),fern:color(0x6b9a52),
  reed:color(0xc2a861),blue:color(0x7d93a8),pink:color(0xc4637f),purple:color(0x7a63a8),orange:color(0xd98a3a)};

const unit={box:new THREE.BoxGeometry(1,1,1),cylinder:new THREE.CylinderGeometry(1,1,1,8),cone:new THREE.ConeGeometry(1,1,10),
  blob:new THREE.IcosahedronGeometry(1,0),ball:new THREE.IcosahedronGeometry(1,1)};
const box=(b,x,y,z,w,h,d,c,yaw=0,pitch=0,roll=0)=>b.add(unit.box,place(x,y,z,yaw,[w,h,d],pitch,roll),c);
const rod=(b,x,y,z,r,h,c)=>b.add(unit.cylinder,place(x,y+h/2,z,0,[r,h,r]),c);
const bar=(b,p,q,r,c)=>{
  const d=[q[0]-p[0],q[1]-p[1],q[2]-p[2]],l=Math.hypot(...d);if(l<.01)return;
  const m=new THREE.Matrix4().compose(new THREE.Vector3((p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2),
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(...d).normalize()),new THREE.Vector3(r,l,r));
  b.add(unit.cylinder,m,c);
};
const open=ring=>ring.length>1&&ring[0][0]===ring.at(-1)[0]&&ring[0][1]===ring.at(-1)[1]?ring.slice(0,-1):ring;
const centre=ring=>open(ring).reduce((m,p,_,r)=>[m[0]+p[0]/r.length,m[1]+p[1]/r.length],[0,0]);

// A polygon as a surface: triangles halved until no edge is longer than `edge`, each vertex at height(x,z).
export function fill(batch,ring,height,c,edge=3,uv=null){
  const pts=open(ring);if(pts.length<3)return;
  const tris=THREE.ShapeUtils.triangulateShape(pts.map(([x,z])=>new THREE.Vector2(x,z)),[]);
  const v=p=>[p[0],height(p[0],p[1]),p[1]],at=p=>uv?uv(p[0],p[1]):[p[0]/4,p[1]/4];
  const long=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])>edge,mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
  const emit=(a,b,d,depth)=>{
    if(depth<9){
      // Split the longest edge: neighbours sharing it split it too, so no cracks.
      const l=[[a,b,d],[b,d,a],[d,a,b]].sort((x,y)=>Math.hypot(y[0][0]-y[1][0],y[0][1]-y[1][1])-Math.hypot(x[0][0]-x[1][0],x[0][1]-x[1][1]))[0];
      if(long(l[0],l[1])){const m=mid(l[0],l[1]);emit(l[0],m,l[2],depth+1);emit(m,l[1],l[2],depth+1);return;}
    }
    batch.tri(v(a),v(b),v(d),c,[0,1,0],[at(a),at(b),at(d)]);
  };
  for(const [i,j,k] of tris)emit(pts[i],pts[j],pts[k],0);
}
// Points along a polyline every `step` metres or less.
function densify(points,step){
  const out=[points[0]];
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/step));
    for(let k=1;k<=n;k++)out.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);
  }
  return out;
}
// A strip along a polyline, `offset` to its left, draped with height(x,z).
export function ribbon(batch,points,width,height,c,{offset=0,step=2,keep=null}={}){
  if(points.length<2)return;
  const p=densify(points,step);
  const edge=p.map((q,i)=>{
    const a=p[Math.max(0,i-1)],b=p[Math.min(p.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,n=[-(b[1]-a[1])/l,(b[0]-a[0])/l];
    return [-1,1].map(s=>{const x=q[0]+n[0]*(offset+s*width/2),z=q[1]+n[1]*(offset+s*width/2);return [x,height(x,z),z];});
  });
  for(let i=1;i<p.length;i++){
    if(keep&&!keep((edge[i-1][0][0]+edge[i][1][0])/2,(edge[i-1][0][2]+edge[i][1][2])/2))continue;
    batch.quad(edge[i-1][0],edge[i][0],edge[i][1],edge[i-1][1],c,[0,1,0]);
  }
}

function plankTexture(){
  if(typeof document==='undefined')return null;
  const [el,ctx]=canvas(256,256),random=seeded(68);
  ctx.fillStyle='#fff';ctx.fillRect(0,0,256,256);
  for(let i=0;i<16;i++){
    const shade=215+Math.floor(random()*40);ctx.fillStyle=`rgb(${shade},${shade},${shade})`;ctx.fillRect(0,i*16,256,15);
    ctx.fillStyle='#8a8a8a';ctx.fillRect(0,i*16+15,256,1);ctx.fillRect(Math.floor(random()*256),i*16,2,15);
  }
  return canvasTexture(el);
}
function signTexture(text,background,ink){
  if(typeof document==='undefined')return null;
  const [el,ctx]=canvas(1024,128);
  ctx.fillStyle=background;ctx.fillRect(0,0,1024,128);
  ctx.fillStyle=ink;ctx.font='700 76px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,512,68,980);
  return canvasTexture(el,{repeat:false});
}

export function createWaterfront(data,{ground,water,surfaces,quality='high'}){
  const root=new THREE.Group();root.name='toronto:waterfront';
  const at=ground.at,flat=offset=>(x,z)=>at(x,z)+offset;
  // Heights above the ground for a layer that drapeExact() then lays on the ground's own triangles.
  const above=offset=>()=>offset;
  const solid=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.86,metalness:0});
  const sheet=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8,side:THREE.DoubleSide});
  const planks=plankTexture();
  const timber=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.72,map:planks});
  const glass=new THREE.MeshStandardMaterial({color:0x9fc0c8,roughness:.15,transparent:true,opacity:.35,depthWrite:false,side:THREE.DoubleSide});
  // Flat layers win the depth test over the sector greens (polygonOffset -1) at a distance.
  const paved=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,side:THREE.DoubleSide,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  // The street's own ground sits between the greens and the streets' asphalt (.04).
  const street=paved.clone();street.polygonOffsetFactor=-1;street.polygonOffsetUnits=0;
  const walkBoards=timber.clone();walkBoards.polygonOffset=true;walkBoards.polygonOffsetFactor=-1;walkBoards.polygonOffsetUnits=0; // Spec 0073: boardwalk over the greens, under streets
  // Spec 0076: the hedges, with a tiling leaf picture.
  const hedge=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,metalness:0,map:hedgeTexture()});
  const materials={solid,ground:paved,street,sheet,timber,walkBoards,glass,hedge},textures=planks?[planks]:[];
  let level=quality;

  const laid=flat=>{const draped=drapeExact(flat,ground);flat.dispose();return draped;};
  const meshes=(batches,group,owned)=>{
    for(const [name,batch] of Object.entries(batches)){
      if(batch.empty)continue;
      const geometry=name==='street'||name==='walkBoards'?laid(batch.geometry()):batch.geometry(),mesh=new THREE.Mesh(geometry,materials[name]);
      mesh.name=group.name+':'+name;mesh.receiveShadow=true;mesh.castShadow=name!=='sheet'&&name!=='glass'&&name!=='ground';
      group.add(mesh);owned.push(geometry);
    }
  };
  const batches=()=>({solid:new Batch(),ground:new Batch(),street:new Batch(),sheet:new Batch(),timber:new Batch(),walkBoards:new Batch(),glass:new Batch(),hedge:new Batch()});

  // ---- Lake Ontario: one mesh from the mapped shore to beyond the far plane. ----
  const owned=[];
  const lakeRing=open(data.water),lakeHoles=(data.islands??[]).map(open),lakePoints=[lakeRing,...lakeHoles].flat(); // spec 0074: islands are holes
  const lakeGeometry=new THREE.BufferGeometry();
  lakeGeometry.setAttribute('position',new THREE.Float32BufferAttribute(lakePoints.flatMap(([x,z])=>[x,water.level,z]),3));
  lakeGeometry.setAttribute('normal',new THREE.Float32BufferAttribute(lakePoints.flatMap(()=>[0,1,0]),3));
  lakeGeometry.setIndex(THREE.ShapeUtils.triangulateShape(lakeRing.map(([x,z])=>new THREE.Vector2(x,z)),lakeHoles.map(h=>h.map(([x,z])=>new THREE.Vector2(x,z)))).flatMap(([i,j,k])=>[i,k,j]));
  lakeGeometry.computeBoundingSphere();
  const lake=pondWater(new THREE.MeshStandardMaterial({color:0x2b6276,side:THREE.DoubleSide}),
    {origin:[6200,1800],deep:[[.028,.115,.165],[.022,.14,.22]]});
  lake.setQuality(quality);
  const lakeMesh=new THREE.Mesh(lakeGeometry,lake.material);lakeMesh.name='toronto:lake-ontario';root.add(lakeMesh);
  owned.push(lakeGeometry,lake.material);

  // ---- The quay: wall down into the water, granite coping over the cut ground, bollards. ----
  {
    const edge=new THREE.Group();edge.name='toronto:quay';root.add(edge);
    const b=batches();
    const chunks=densify(data.shore.filter(([x])=>x>4400&&x<8000),4);
    for(let i=1;i<chunks.length;i++){
      const a=chunks[i-1],q=chunks[i],l=Math.hypot(q[0]-a[0],q[1]-a[1]);if(l<.05)continue;
      let n=[-(q[1]-a[1])/l,(q[0]-a[0])/l];
      if(!water.contains((a[0]+q[0])/2+n[0]*.6,(a[1]+q[1])/2+n[1]*.6))n=[-n[0],-n[1]]; // toward the lake
      const ya=at(...a)+.07,yq=at(...q)+.07,low=water.level-1.2,o=(p,d,y)=>[p[0]+n[0]*d,y,p[1]+n[1]*d];
      b.sheet.quad(o(a,.05,ya),o(q,.05,yq),o(q,.05,low),o(a,.05,low),C.wall,[n[0],0,n[1]]);
      b.solid.quad(o(a,-.9,ya),o(q,-.9,yq),o(q,.75,yq),o(a,.75,ya),C.coping,[0,1,0]);
      b.sheet.quad(o(a,.75,ya),o(q,.75,yq),o(q,.75,yq-.3),o(a,.75,ya-.3),C.granite,[n[0],0,n[1]]);
      if(i%3===0&&a[0]>5500&&a[0]<7700)rod(b.solid,a[0]-n[0]*.35,ya,a[1]-n[1]*.35,.13,.4,C.dark);
      // The waterside promenade, inland of the coping.
      if(a[0]>5500&&a[0]<7700)b.solid.quad(o(a,-4.4,at(a[0]-n[0]*4.4,a[1]-n[1]*4.4)+.022),o(q,-4.4,at(q[0]-n[0]*4.4,q[1]-n[1]*4.4)+.022),o(q,-.9,at(...q)+.022),o(a,-.9,at(...a)+.022),C.promenade,[0,1,0]);
    }
    meshes(b,edge,owned);
  }

  // ---- Collision that stands whatever is drawn. ----
  const obstacles=[],cameraObstacles=[];
  const solidBox=(id,x,z,halfX,halfZ,yaw,height)=>obstacles.push({id:'waterfront:'+id,sector:'toronto-waterfront',kind:'furniture',x,z,halfX,halfZ,yaw,height});
  const post=(id,x,z,radius,height)=>obstacles.push({id:'waterfront:'+id,sector:'toronto-waterfront',kind:'furniture',x,z,radius,height});
  const buildingHeightOf=b=>b.height??(b.id==='harbourfront-main'?9:7); // ESTIMATED where the City's massing has none
  for(const b of data.buildings){
    const ring=open(b.points);
    obstacles.push(polygonObstacle('waterfront:building:'+b.id,ring,{kind:'building',sector:'toronto-waterfront',osmId:b.osmId}));
    cameraObstacles.push({kind:'building',id:b.osmId,points:ring,minHeight:at(...centre(ring))-.5,height:at(...centre(ring))+buildingHeightOf(b)});
  }
  for(const c of data.chimneys)post('chimney:'+c.osmId,c.x,c.z,1.9,40);
  // Spec 0073: Love Park, Harbour Square and the Jack Layton Ferry Terminal (collision registered once).
  const plan=planHarbour(data.harbour,{water,paths:data.paths,shore:data.shore,level:quality});
  if(plan)obstacles.push(...plan.obstacles);
  const shelters=data.platforms.filter(p=>p.closed&&p.points[0][0]>5300&&p.points[0][0]<7700).map(p=>{
    const ring=open(p.points),mid=centre(ring);
    let best=null;for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!best||l>best.l)best={l,u:[(b[0]-a[0])/l,(b[1]-a[1])/l]};}
    const shelter={platform:p,x:mid[0],z:mid[1],yaw:-Math.atan2(best.u[1],best.u[0]),u:best.u,length:Math.min(6,best.l*.6)};
    // The back wall only: the open side faces the tracks.
    solidBox('shelter:'+p.osmId,shelter.x-shelter.u[1]*.55,shelter.z+shelter.u[0]*.55,shelter.length/2,.08,shelter.yaw,2.6);
    return shelter;
  });

  // HTO Park: the yellow umbrellas in two staggered rows along the water side of the mapped beach
  // (38, the count one case study gives; positions ESTIMATED), each with two chairs facing the lake.
  const umbrellas=[];
  for(const beach of data.beaches){
    const ring=open(beach.points),[w,n,e,s]=ring.reduce((m,[x,z])=>[Math.min(m[0],x),Math.min(m[1],z),Math.max(m[2],x),Math.max(m[3],z)],[Infinity,Infinity,-Infinity,-Infinity]);
    const random=seeded(beach.osmId%100000);
    for(let z=s-3,row=0;z>n+2&&umbrellas.length<38;z-=5.2,row++)for(let x=w+3+(row%2)*3;x<e-2&&umbrellas.length<38;x+=6.2){
      const p=[x+(random()-.5),z+(random()-.5)];
      if(!pointInPolygon(p,ring)||edgeDistance(p,ring)<1.8||water.contains(...p))continue;
      umbrellas.push({x:p[0],z:p[1],turn:(random()-.5)*.5});
    }
  }
  for(const [i,u] of umbrellas.entries()){post('umbrella:'+i,u.x,u.z,.14,3.4);post(`chair:${i}:a`,u.x-1,u.z+.5,.36,1);post(`chair:${i}:b`,u.x+1,u.z+.5,.36,1);}

  // The Music Garden's six movements, from its mapped boards.
  const boards=data.boards,board=n=>boards.find(b=>b.number===n);
  const section=([x,z])=>boards.reduce((a,b)=>Math.hypot(b.x-x,b.z-z)<Math.hypot(a.x-x,a.z-z)?b:a,boards[0])?.number??1;
  const gardenPark=data.parks.find(p=>p.id==='music-garden');
  const gardens=gardenPark?data.gardens.filter(g=>pointInPolygon(centre(g.points),gardenPark.points)):[];
  const pathLines=data.paths.map(p=>p.points);
  const nearPath=(x,z,d)=>pathLines.some(line=>line.some((q,i)=>i&&edgeDistance([x,z],[line[i-1],q])<d));
  const trees=[];
  const islandTrees=[]; // Spec 0076: the trees of the islands are drawn with the species models of toronto-scene (see islandTrees below)
  const plant=(kind,x,z,scale=1,island=false)=>{if(water.contains(x,z)||nearPath(x,z,1.4))return;trees.push({kind,x,z,scale,island});if(island)islandTrees.push({kind,x,z,scale});post('tree:'+trees.length,x,z,.22,5);};
  if(boards.length===6){
    const around=(n,kind,count,radius,scale)=>{const c=board(n),random=seeded(680+n);
      for(let i=0,made=0;i<count*5&&made<count;i++){const a=random()*Math.PI*2,r=3+random()*radius,x=c.x+Math.cos(a)*r,z=c.z+Math.sin(a)*r;
        if(!gardenPark||!pointInPolygon([x,z],gardenPark.points)||nearPath(x,z,1.6))continue;plant(kind,x,z,scale*(.8+random()*.4));made++;}};
    around(2,'birch',14,14,1);around(4,'conifer',16,13,1);around(6,'willow',3,13,1.1);around(1,'willow',1,12,.9);around(5,'broadleaf',4,14,.8);
  }
  const pavilion=board(5)?{x:board(5).x+1,z:board(5).z-7,radius:3.6}:null;
  if(pavilion)for(let i=0;i<8;i++){const a=i/8*Math.PI*2;post('pavilion:'+i,pavilion.x+Math.cos(a)*pavilion.radius,pavilion.z+Math.sin(a)*pavilion.radius,.12,3);}
  const maypole=board(3)?{x:5662,z:1717}:null; // the mapped artwork node at the Courante spiral
  if(maypole)post('maypole',maypole.x,maypole.z,.16,6);

  // ---- Spec 0074 (V8): Centre Island and the two ferry docks. Planned once; drawn with the zones. ----
  const contains=(x,z)=>water.contains(x,z);
  const islandPlan=data.island&&data.islands?.[0]?planIsland(data.island,data.islands[0],{contains}):null;
  const mainDock=islandPlan&&data.island.route?.points?.length>1?mainlandDock(data.island.route.points,contains):null;
  if(islandPlan)for(const t of islandPlan.trees)plant(t.kind,t.x,t.z,t.scale,true);
  const islandKit={box,rod,bar,fill,ribbon,C,unit,place,signTexture};
  const DOCK_LABEL='CENTRE ISLAND FERRY DOCK';
  // Spec 0076 (V10): Hanlan's Point and Ward's Island, each with its dock plan and its own plan of beaches, gardens, fences and landmarks.
  const DEST_LABEL={'hanlans-point':"HANLAN'S POINT FERRY DOCK",'wards-island':"WARD'S ISLAND FERRY DOCK"};
  const destinations=Object.entries(data.destinations??{}).map(([id,dest])=>{
    const plan=data.islands?.[1]?planIsland(dest,data.islands[1],{contains}):null;
    return plan?{id,dest,plan,region:planCentreville(dest)}:null;
  }).filter(Boolean);
  for(const d of destinations)for(const t of d.plan.trees)plant(t.kind,t.x,t.z,t.scale,true);
  // Spec 0075 (V9): Centreville, the gardens and the beach. Planned once from the OSM data of the island.
  const centrePlan=data.island?planCentreville(data.island):null;
  // Spec 0076: the 3D flower beds (assets/mini-garden) of every garden of the islands, one field for the scene.
  const flowerBeds=[...(centrePlan?.gardens??[]),...destinations.flatMap(d=>d.region?.gardens??[])].map(g=>({id:g.id,ring:open(g.points),seed:Math.abs(Math.round(g.centre[0]*7+g.centre[1]*13))+1}));
  const flowerField=flowerBeds.length?createFlowerField({beds:flowerBeds,at,parent:root,carpetGeometry:ring=>{
    const carpet=new Batch();fill(carpet,ring,(x,z)=>at(x,z)+.09,new THREE.Color(0xffffff),2.5,(x,z)=>[x/CELL,z/CELL]);
    return carpet.empty?null:carpet.geometry();}}):null;
  // One region of the islands (a plan from centreville.js) drawn for one zone: only the pieces whose centre lies in it.
  const drawRegion=(cb,b,group,zone,plan,{lighthouses=[]}={})=>{
    const mine=p=>!zone||zoneOf(p[0],p[1]).id===zone.id;
    const part={...plan,rides:plan.rides.filter(r=>mine(r.centre)),gardens:plan.gardens.filter(g=>mine(g.centre)),
      fences:plan.fences.filter(f=>mine(f.points[0])),beaches:plan.beaches.filter(x=>mine(x.centre)),flags:(plan.flags??[]).filter(f=>mine(f.point)),fountains:(plan.fountains??[]).filter(f=>mine(f.centre))};
    cb.rides(b,part);cb.gardens(b,part);cb.fences(b,part);cb.beach(b,group,part);cb.flags(b,group,part);cb.fountains(b,group,part);
    for(const l of lighthouses)if(mine(l.point)&&!contains(...l.point))cb.lighthouse(b,group,l);
  };
  const drawCentreville=(cb,b,group,zone=null)=>{
    if(!centrePlan)return;
    const mine=p=>!zone||zoneOf(p[0],p[1]).id===zone.id;
    drawRegion(cb,b,group,zone,centrePlan);
    const [rx,rz]=centrePlan.rides.find(r=>r.type==='wheel')?.centre??[7288,3538];
    if(mine([rx-62,rz+10]))cb.sign(b,group,'CENTREVILLE AMUSEMENT PARK',[rx-62,rz+10],[1,0],4.4,9);
    const beach=centrePlan.beaches.find(x=>x.name==='Manitou Beach');
    if(beach&&mine([beach.centre[0],beach.box[1]-6]))cb.sign(b,group,'CENTRE ISLAND BEACH',[beach.centre[0],beach.box[1]-6],[0,-1],3.6,7);
  };
  const drawDestinations=(ib,cb,b,group,zone=null)=>{
    for(const d of destinations){
      const mine=p=>!zone||zoneOf(p[0],p[1]).id===zone.id;
      if(mine(d.plan.anchor))ib.dock(b,group,d.plan,{name:d.id+'-dock',label:DEST_LABEL[d.id]??null});
      if(d.region)drawRegion(cb,b,group,zone,d.region,{lighthouses:Object.values(d.dest.landmarks??{})});
    }
  };
  const drawIslandFurniture=(ib,b,group,only=null)=>{
    if(islandPlan){ib.dock(b,group,islandPlan,{name:'island-dock',label:DOCK_LABEL});ib.viewpoint(b,group,islandPlan.viewpoint);}
    if(mainDock&&only!=='island')ib.dock(b,group,mainDock,{name:'mainland-berth',label:null});
  };
  if(islandPlan){ // collision is registered once, here: the zones only draw
    const scratch=[],group=new THREE.Group();
    drawIslandFurniture(islandBuilders({at,kit:islandKit,own:scratch,obstacle:post}),batches(),group);
    const cb=centrevilleBuilders({at,kit:islandKit,own:scratch,obstacle:post,wall:solidBox,contains});
    drawCentreville(cb,batches(),group);
    drawDestinations(islandBuilders({at,kit:islandKit,own:scratch,obstacle:post}),cb,batches(),group);
    for(const item of scratch)item?.dispose?.();
  }

  // ---- Zone builders. ----
  function platformsAndWays(zone,b){
    const mine=item=>zoneOf(...item.points[0]).id===zone.id;
    for(const path of data.paths.filter(mine)){
      if(path.highway==='steps'||path.crossing)continue;
      const c=path.surface==='wood'?C.wood:path.surface==='paving_stones'?C.promenade:C.path;
      const target=path.surface==='wood'?b.timber:b.ground;
      if(path.area)fill(target,path.points,flat(.044),c,4);else ribbon(target,path.points,path.highway==='pedestrian'?3.2:2.2,flat(.046),c,{keep:(x,z)=>!water.contains(x,z)});
    }
    for(const way of data.cycleways.filter(mine)){
      ribbon(b.ground,way.points,2.8,flat(.052),C.asphalt);
      const line=densify(way.points,1.5);
      for(let i=1;i<line.length;i+=3)ribbon(b.ground,[line[i-1],line[i]],.12,flat(.06),C.lineYellow);
    }
    for(const s of shelters.filter(s=>zoneOf(s.x,s.z).id===zone.id)){
      fill(b.ground,s.platform.points,flat(.2),C.coping,3);
      const y=at(s.x,s.z)+.2,[ux,uz]=s.u,w=(along,across)=>[s.x+ux*along-uz*across,s.z+uz*along+ux*across];
      for(const along of [-s.length/2,0,s.length/2])for(const across of [-.55,.55]){const [x,z]=w(along,across);rod(b.solid,x,y,z,.05,2.4,C.steel);}
      const [rx,rz]=w(0,0);box(b.solid,rx,y+2.46,rz,s.length+.5,.12,1.7,C.dark,s.yaw);
      const [bx,bz]=w(0,.55);box(b.glass,bx,y+1.25,bz,s.length,1.9,.03,C.white,s.yaw);
      const [px,pz]=w(s.length/2+1,-.3);rod(b.solid,px,y,pz,.05,2.5,C.steel);box(b.solid,px,y+2.3,pz,.5,.42,.06,C.red,s.yaw);
    }
  }
  function marinas(zone,b){
    const random=seeded(6800+zone.west);
    const boats=[];
    for(const pier of data.piers.filter(p=>!p.walkable&&zoneOf(...p.points[0]).id===zone.id)){
      const y=water.level+(pier.floating?.32:.7);
      if(pier.closed)fill(b.timber,pier.points,()=>y,C.wood,4);
      else{
        ribbon(b.timber,pier.points,1.5,()=>y,C.wood);
        ribbon(b.ground,pier.points,.1,()=>y-.14,C.woodDark,{offset:.76});ribbon(b.ground,pier.points,.1,()=>y-.14,C.woodDark,{offset:-.76});
      }
      for(const p of densify(pier.points,8)){if(water.contains(...p))rod(b.solid,p[0],water.level-.6,p[1],.14,y-water.level+1,C.woodDark);}
      if(!pier.floating||pier.closed||level==='low')continue;
      // Moored boats beside the finger docks: hull, deck house and a bare mast. No vessel is a real one.
      const line=densify(pier.points,6.5);
      for(let i=1;i<line.length;i+=2){
        const a=line[i-1],q=line[i],l=Math.hypot(q[0]-a[0],q[1]-a[1])||1,u=[(q[0]-a[0])/l,(q[1]-a[1])/l],side=random()<.5?-1:1;
        const x=q[0]-u[1]*2.2*side,z=q[1]+u[0]*2.2*side;
        if(random()<.35||!water.contains(x,z)||!water.contains(x+u[0]*2.6,z+u[1]*2.6)||boats.some(o=>Math.hypot(o[0]-x,o[1]-z)<3.4)||edgeDistance([x,z],data.shore)<3)continue;
        boats.push([x,z]);
        const yaw=-Math.atan2(u[1],u[0]),hull=random()<.25?C.blue:C.white,len=4.6+random()*1.6;
        box(b.solid,x,water.level+.3,z,len,.6,1.7,hull,yaw);
        b.solid.add(unit.cone,place(x+u[0]*(len/2+.55),water.level+.3,z+u[1]*(len/2+.55),yaw,[.6,1.1,.85],0,-Math.PI/2),hull);
        box(b.solid,x-u[0]*.5,water.level+.85,z-u[1]*.5,len*.34,.5,1.15,C.trim,yaw);
        if(random()<.6)rod(b.solid,x+u[0]*.5,water.level+.6,z+u[1]*.5,.05,5.5+random()*2,C.steel);
      }
    }
  }
  function decks(zone,b){
    for(const surface of surfaces.list.filter(s=>(s.kind==='deck'||s.kind==='pier')&&zoneOf(...s.ring[0]).id===zone.id)){
      const ring=open(surface.ring),height=(x,z)=>surface.height(x,z)+(surface.kind==='deck'?.05:0);
      const uv=surface.frame?(x,z)=>{const [s,t]=surface.frame.st(x,z);return [s*surface.frame.length/4,t*surface.frame.width/4];}:null;
      fill(b.timber,ring,height,C.wood,surface.kind==='deck'?1.1:3,uv);
      // The glulam fascia around the edge, piles under it over the water, and a rail on high edges.
      for(let i=0;i<ring.length;i++){
        const line=densify([ring[i],ring[(i+1)%ring.length]],1.2);
        for(let k=1;k<line.length;k++){
          const a=line[k-1],q=line[k],ya=height(...a),yq=height(...q),wet=water.contains((a[0]+q[0])/2,(a[1]+q[1])/2);
          const low=(p,y)=>wet?y-.55:Math.min(y-.05,at(...p)-.05);
          b.sheet.quad([a[0],ya,a[1]],[q[0],yq,q[1]],[q[0],low(q,yq),q[1]],[a[0],low(a,ya),a[1]],C.glulam,null);
          if(wet&&k%3===0){rod(b.solid,a[0],water.level-1,a[1],.16,ya-water.level+.6,C.woodDark);}
          if(wet&&ya-at(...a)>1){rod(b.solid,a[0],ya,a[1],.03,1.05,C.steel);bar(b.solid,[a[0],ya+1.05,a[1]],[q[0],yq+1.05,q[1]],.035,C.steel);}
        }
      }
    }
  }
  function willow(b,t,y){
    const s=t.scale,random=seeded(Math.floor(t.x*31+t.z));
    rod(b.solid,t.x,y,t.z,.3*s,3*s,C.trunk);
    b.solid.add(unit.ball,place(t.x,y+4.6*s,t.z,0,[2.7*s,1.7*s,2.7*s]),C.willow);
    for(let i=0;i<34;i++){
      const a=random()*Math.PI*2,r=(1.3+random()*1.7)*s,h=(1.6+random()*1.7)*s,x=t.x+Math.cos(a)*r,z=t.z+Math.sin(a)*r;
      b.solid.add(unit.cone,place(x,y+4.6*s-h/2,z,a,[.3*s,h,.3*s],Math.PI),C.willow);
    }
  }
  function tree(b,t){
    const y=at(t.x,t.z),s=t.scale;
    if(t.kind==='willow')return willow(b,t,y);
    if(t.kind==='conifer'){rod(b.solid,t.x,y,t.z,.14*s,1.2*s,C.trunk);for(let i=0;i<3;i++)b.solid.add(unit.cone,place(t.x,y+(1.8+i*1.15)*s,t.z,i,[(1.6-i*.38)*s,2*s,(1.6-i*.38)*s]),C.conifer);return;}
    const trunk=t.kind==='birch'?C.birch:C.trunk,crown=t.kind==='birch'?C.grassLight:C.leaf;
    rod(b.solid,t.x,y,t.z,(t.kind==='birch'?.09:.18)*s,3.2*s,trunk);
    for(const [dx,dy,dz,r] of [[0,4,0,1.4],[.6,3.4,.4,.9],[-.5,3.6,-.5,1]])b.solid.add(unit.ball,place(t.x+dx*s,y+dy*s,t.z+dz*s,dx,[r*s,r*s*(t.kind==='birch'?1.3:1),r*s]),crown);
  }
  function musicGarden(b){
    const random=seeded(6806),density=level==='low'?.12:level==='balanced'?.22:.34;
    const palettes={1:[C.blue,C.reed,C.fern],2:[C.fern,C.leaf,C.white],3:[C.pink,C.orange,C.purple,C.reed],4:[C.conifer,C.fern],5:[C.pink,C.white,C.leaf],6:[C.grassLight,C.reed]};
    if(gardenPark)fill(b.ground,gardenPark.points,flat(.019),C.grass,5);
    for(const bed of gardens){
      const ring=open(bed.points),kind=section(centre(ring));
      fill(b.ground,ring,flat(.032),C.soil,2.5);
      const [w,n,e,s]=ring.reduce((m,[x,z])=>[Math.min(m[0],x),Math.min(m[1],z),Math.max(m[2],x),Math.max(m[3],z)],[Infinity,Infinity,-Infinity,-Infinity]);
      const count=Math.ceil((e-w)*(s-n)*density),palette=palettes[kind];
      for(let i=0;i<count;i++){
        const x=w+random()*(e-w),z=n+random()*(s-n);if(!pointInPolygon([x,z],ring)||nearPath(x,z,1.2))continue;
        const y=at(x,z),c=palette[Math.floor(random()*palette.length)],h=.3+random()*.5;
        if(c===C.reed)b.solid.add(unit.cone,place(x,y+h*.6,z,random()*6,[.28,h*1.4,.28]),c);
        else if(c===C.pink||c===C.orange||c===C.purple||c===C.white||c===C.blue){rod(b.solid,x,y,z,.025,h,C.fern);b.solid.add(unit.blob,place(x,y+h,z,random()*6,[.17,.13,.17]),c);}
        else b.solid.add(unit.blob,place(x,y+h*.35,z,random()*6,[.35+random()*.2,h*.55,.35+random()*.2]),c);
      }
    }
    if(!gardenPark||boards.length!==6)return;
    // Prelude: a stream of granite boulders.
    {const c=board(1);for(let i=0;i<46;i++){const x=c.x-14+i*.62+(random()-.5),z=c.z+3+Math.sin(i*.24)*3.4+(random()-.5);if(nearPath(x,z,1.3)||!pointInPolygon([x,z],gardenPark.points))continue;
      b.solid.add(unit.blob,place(x,at(x,z)+.12,z,random()*6,[.3+random()*.45,.22+random()*.25,.3+random()*.4]),C.granite);}}
    // Courante: the maypole at the head of the spiral.
    if(maypole){const y=at(maypole.x,maypole.z);rod(b.solid,maypole.x,y,maypole.z,.09,5.6,C.steel);
      for(let i=0;i<8;i++){const a=i/8*Math.PI*2;bar(b.solid,[maypole.x,y+5.6,maypole.z],[maypole.x+Math.cos(a)*1.5,y+3.9,maypole.z+Math.sin(a)*1.5],.025,C.dark);}}
    // Menuett: the open metal pavilion.
    if(pavilion){const y=at(pavilion.x,pavilion.z),{x,z,radius:r}=pavilion;
      fill(b.ground,Array.from({length:16},(_,i)=>[x+Math.cos(i/16*Math.PI*2)*r,z+Math.sin(i/16*Math.PI*2)*r]),flat(.05),C.promenade,3);
      for(let i=0;i<8;i++){const a=i/8*Math.PI*2,n=a+Math.PI/4,p=[x+Math.cos(a)*r,y+2.9,z+Math.sin(a)*r];
        rod(b.solid,p[0],y,p[2],.07,2.9,C.dark);bar(b.solid,p,[x+Math.cos(n)*r,y+2.9,z+Math.sin(n)*r],.05,C.dark);
        let from=p;for(let k=1;k<=5;k++){const t=k/5,to=[x+Math.cos(a)*r*(1-t),y+2.9+Math.sin(t*Math.PI/2)*1.3,z+Math.sin(a)*r*(1-t)];bar(b.solid,from,to,.035,C.dark);from=to;}}}
    // Gigue: the grass steps, curved tiers looking to the willows.
    {const c=board(6);for(let tier=0;tier<5;tier++){const radius=5+tier*1.5,arc=Array.from({length:17},(_,i)=>{const a=Math.PI*(1.1+.8*i/16);return [c.x+Math.cos(a)*radius,c.z+5+Math.sin(a)*radius];});
      ribbon(b.ground,arc,1.25,flat(.05+tier*.025),tier%2?C.grassLight:C.grass,{keep:(x,z)=>pointInPolygon([x,z],gardenPark.points)});
      ribbon(b.ground,arc,.14,flat(.09+tier*.025),C.stone,{offset:.68,keep:(x,z)=>pointInPolygon([x,z],gardenPark.points)});}}
  }
  function chair(b,x,z,yaw){
    const y=at(x,z),local=(dx,dy,dz,w,h,d,pitch=0)=>{const s=Math.sin(yaw),c=Math.cos(yaw);box(b.solid,x+c*dx+s*dz,y+dy,z-s*dx+c*dz,w,h,d,C.glulam,yaw,pitch);};
    local(0,.36,0,.62,.06,.62,.12);local(0,.72,-.4,.62,.78,.06,-.35);
    for(const side of [-.36,.36]){local(side,.55,.02,.14,.05,.8);local(side,.27,.3,.07,.54,.07);local(side,.16,-.3,.07,.32,.07);}
  }
  function hto(b){
    for(const beach of data.beaches){
      fill(b.ground,beach.points,flat(.068),C.sand,2.5);
      // Timber boardwalk along the beach's landward edge (ESTIMATED).
      const ring=open(beach.points),north=centre(ring)[1];
      for(let i=0;i<ring.length;i++){const a=ring[i],q=ring[(i+1)%ring.length];if((a[1]+q[1])/2<north-2)ribbon(b.timber,[a,q],3,flat(.085),C.wood);}
    }
    for(const u of umbrellas){
      const y=at(u.x,u.z);
      rod(b.solid,u.x,y,u.z,.085,3.3,C.yellow);
      b.solid.add(unit.cone,place(u.x,y+3.45,u.z,u.turn,[1.95,.62,1.95]),C.yellow);
      b.solid.add(unit.ball,place(u.x,y+3.82,u.z,0,[.13,.13,.13]),C.yellow);
      chair(b,u.x-1,u.z+.5,u.turn);chair(b,u.x+1,u.z+.5,-u.turn);
    }
    for(const surface of surfaces.list.filter(s=>s.kind==='knoll'))fill(b.ground,surface.ring,(x,z)=>surface.height(x,z)+.022,C.grass,1.6);
  }
  // The paved south side of Queens Quay West (the game's default ground is grass): 2 m cells from
  // the south curb, 12 m deep, or to the water in front of Harbourfront Centre. The centreline is
  // sampled from the OSM street; parks, lawns, beaches and lots keep their own ground.
  const keepGround=[...data.parks,...data.gardens,...data.lawns,...data.beaches,...data.lots].map(item=>item.points);
  // The street's own ground: Queens Quay and its track bed, paved in 3 m strips with straight
  // edges, and asphalt closing the middle of each junction (under the streets' own asphalt).
  const openGround=(x,z)=>!water.contains(x,z)&&!keepGround.some(ring=>pointInPolygon([x,z],ring));
  function streetBed(zone,b){
    const mine=item=>zoneOf(...item.points[0]).id===zone.id;
    for(const [ways,half,color,lift] of [[data.drives??[],9,C.asphalt,.01],[data.tracks??[],4.5,C.promenade,.014]])for(const way of ways.filter(mine))
      for(let offset=-half+1.5;offset<half;offset+=3)ribbon(b.street,way.points,3.02,above(lift),color,{offset,keep:openGround});
    const junctions=(data.junctions??[]).filter(([x,z])=>zoneOf(x,z).id===zone.id);
    for(const [i,a] of junctions.entries()){
      const circle=(x,z)=>Array.from({length:20},(_,k)=>[x+Math.cos(k/20*Math.PI*2)*8,z+Math.sin(k/20*Math.PI*2)*8]);
      fill(b.street,circle(...a),above(.018),C.asphalt,3);
      // The two carriageways of one crossing: fill between them too.
      for(const c of junctions.slice(i+1))if(Math.hypot(c[0]-a[0],c[1]-a[1])<30)ribbon(b.street,[a,c],15,above(.019),C.asphalt);
    }
  }
  function promenade(zone,b){
    for(let x=Math.max(zone.west,QUAY_LINE[0][0]);x<Math.min(zone.east,QUAY_LINE.at(-1)[0]);x+=2){
      const i=QUAY_LINE.findIndex(p=>p[0]>x),a=QUAY_LINE[i-1],c=QUAY_LINE[i],curb=a[1]+(c[1]-a[1])*(x-a[0])/(c[0]-a[0])+7;
      const depth=x>6540?110:12;
      for(let z=curb;z<curb+depth;z+=2){
        const cell=[[x,z],[x+2,z],[x+2,z+2],[x,z+2]];
        if(cell.some(q=>water.contains(...q))||keepGround.some(ring=>pointInPolygon([x+1,z+1],ring)))continue;
        fill(b.ground,cell,flat(.028),C.promenade,4);
      }
    }
  }
  // Spec 0073: Harbour Square is timber boardwalk, not bare terrain. Open ground within 42 m of the shore is decked in planks
  // (ESTIMATED extent: OSM maps only patches of wood and concrete here); parks, gardens and lawns keep their grass.
  function boardwalk(zone,b){
    if(zone.id!=='harbour')return;
    for(let x=6900;x<7330;x+=4)for(let z=1320;z<1520;z+=4){
      const cell=[[x,z],[x+4,z],[x+4,z+4],[x,z+4]],mid=[x+2,z+2];
      if(keepGround.some(ring=>pointInPolygon(mid,ring))||water.shoreDistance(...mid)>42)continue;
      if(!cell.some(q=>water.contains(...q))){fill(b.walkBoards,cell,above(.034),C.wood,4);continue;}
      for(let i=0;i<4;i++)for(let j=0;j<4;j++){ // the shore edge: 1 m cells, only the dry ones
        const sub=[[x+i,z+j],[x+i+1,z+j],[x+i+1,z+j+1],[x+i,z+j+1]];
        if(!sub.some(q=>water.contains(...q)))fill(b.walkBoards,sub,above(.034),C.wood,4);
      }
    }
  }
  function bridges(zone,b){
    for(const s of surfaces.list.filter(s=>s.kind==='bridge'&&zoneOf(...s.ring[0]).id===zone.id)){
      fill(b.ground,s.ring,(x,z)=>s.height(x,z)+.02,C.promenade,3);
      for(const side of [s.left,s.right])for(let i=1;i<side.length;i++){
        const a=side[i-1],c=side[i],n=Math.max(1,Math.ceil(Math.hypot(c[0]-a[0],c[1]-a[1])/2));
        for(let k=0;k<n;k++){
          const p=[a[0]+(c[0]-a[0])*k/n,a[1]+(c[1]-a[1])*k/n],q=[a[0]+(c[0]-a[0])*(k+1)/n,a[1]+(c[1]-a[1])*(k+1)/n],yp=s.height(...p),yq=s.height(...q);
          bar(b.solid,[p[0],yp-.22,p[1]],[q[0],yq-.22,q[1]],.2,C.stone);
          if(!water.contains(...p))continue;
          rod(b.solid,p[0],yp,p[1],.03,1.05,C.steel);bar(b.solid,[p[0],yp+1.05,p[1]],[q[0],yq+1.05,q[1]],.035,C.steel);
        }
      }
    }
  }
  // The streetcar's right of way on Queens Quay, redrawn over the promenade paving.
  function tracks(zone,b){
    for(const way of (data.tracks??[]).filter(t=>zoneOf(...t.points[0]).id===zone.id)){
      ribbon(b.ground,way.points,2.4,flat(.05),C.stone);
      for(const offset of [-.72,.72])ribbon(b.ground,way.points,.09,flat(.068),C.dark,{offset});
    }
  }
  function parkingLot(zone,b){
    for(const lot of data.lots.filter(l=>zoneOf(...l.points[0]).id===zone.id))fill(b.ground,lot.points,flat(.043),C.asphalt,5);
  }
  function harbourfront(b,group,own){
    for(const building of data.buildings){
      const ring=open(building.points),[cx,cz]=centre(ring),y=Math.min(...ring.map(p=>at(...p))),h=buildingHeightOf(building);
      const plant=building.id==='power-plant',wall=plant?C.brick:C.brickDark;
      for(let i=0;i<ring.length;i++){
        const a=ring[i],q=ring[(i+1)%ring.length],l=Math.hypot(q[0]-a[0],q[1]-a[1]);if(l<.2)continue;
        let n=[-(q[1]-a[1])/l,(q[0]-a[0])/l];if(pointInPolygon([(a[0]+q[0])/2+n[0]*.3,(a[1]+q[1])/2+n[1]*.3],ring))n=[-n[0],-n[1]];
        const u=[(q[0]-a[0])/l,(q[1]-a[1])/l],w=(s,o,dy)=>[a[0]+u[0]*s+n[0]*o,y+dy,a[1]+u[1]*s+n[1]*o];
        b.sheet.quad(w(0,0,-.5),w(l,0,-.5),w(l,0,h),w(0,0,h),wall,[n[0],0,n[1]]);
        b.sheet.quad(w(0,.08,h-.35),w(l,.08,h-.35),w(l,.08,h+.15),w(0,.08,h+.15),C.trim,[n[0],0,n[1]]);
        const bay=plant?4.2:3.4,count=Math.floor((l-1)/bay),start=(l-count*bay)/2;
        for(let k=0;k<count;k++){
          const s=start+k*bay;
          for(const [lo,hi] of plant?[[1,h-1.2]]:[[.4,3.4],[4.4,h-1]]){
            if(hi-lo<1)continue;
            b.sheet.quad(w(s+.55,.05,lo),w(s+bay-.55,.05,lo),w(s+bay-.55,.05,hi),w(s+.55,.05,hi),C.glass,[n[0],0,n[1]]);
            bar(b.solid,w(s+bay/2,.09,lo),w(s+bay/2,.09,hi),.035,C.trim);bar(b.solid,w(s+.55,.09,hi),w(s+bay-.55,.09,hi),.06,C.trim);
          }
          bar(b.solid,w(s,.12,0),w(s,.12,h-.35),.16,wall);
        }
      }
      fill(b.ground,ring,()=>y+h,C.stone,12);
      // The name over the longest south-facing wall.
      let south=null;
      for(let i=0;i<ring.length;i++){const a=ring[i],q=ring[(i+1)%ring.length],l=Math.hypot(q[0]-a[0],q[1]-a[1]),mz=(a[1]+q[1])/2;
        if(mz>cz&&Math.abs(q[1]-a[1])<l*.45&&(!south||l>south.l))south={a,q,l,mz};}
      if(south){
        const texture=signTexture(plant?'THE POWER PLANT':'harbourfront centre','#f4f2ec','#1b1b1d');
        if(texture){
          const width=Math.min(14,south.l-2),geometry=new THREE.PlaneGeometry(width,width/8),material=new THREE.MeshStandardMaterial({map:texture,roughness:.7});
          const mesh=new THREE.Mesh(geometry,material),dx=south.q[0]-south.a[0],dz=south.q[1]-south.a[1];
          let yaw=-Math.atan2(dz,dx);if(Math.cos(yaw)<0)yaw+=Math.PI;
          mesh.position.set((south.a[0]+south.q[0])/2+Math.sin(yaw)*.3,y+h-.95,south.mz+Math.cos(yaw)*.3);mesh.rotation.y=yaw;group.add(mesh);own.push(geometry,material,texture);
        }
        // The main building's white tent canopies on the water side (as in the York Quay photo).
        if(!plant)for(let s=4;s<south.l-4;s+=6){
          const x=south.a[0]+(south.q[0]-south.a[0])*s/south.l,z=south.a[1]+(south.q[1]-south.a[1])*s/south.l+4;
          if(water.contains(x,z))continue;
          const top=at(x,z);
          for(const dx of [-2.4,2.4])for(const dz of [-2,2])rod(b.solid,x+dx,top,z+dz,.05,2.7,C.white);
          b.solid.add(unit.cone,place(x,top+3.35,z,Math.PI/4,[3.5,1.35,3]),C.white);
          box(b.solid,x,top+2.66,z,5,.14,4.2,C.yellow);
        }
      }
    }
    for(const chimney of data.chimneys){
      const y=at(chimney.x,chimney.z),geometry=new THREE.CylinderGeometry(1.25,1.8,40,16),material=new THREE.MeshStandardMaterial({color:C.brick,roughness:.9});
      const mesh=new THREE.Mesh(geometry,material);mesh.position.set(chimney.x,y+20,chimney.z);mesh.castShadow=true;mesh.name='toronto:power-plant-chimney';group.add(mesh);own.push(geometry,material);
      for(const h of [38.4,39.7])b.solid.add(unit.cylinder,place(chimney.x,y+h,chimney.z,0,[1.45,.45,1.45]),C.trim);
    }
  }

  const zones=new Map();
  function buildZone(zone){
    const group=new THREE.Group();group.name='toronto:waterfront:'+zone.id;
    const own=[],b=batches();
    if(isIslandZone(zone)){
      if(zone.id==='island')drawIslandFurniture(islandBuilders({at,kit:islandKit,own,obstacle:()=>{}}),b,group,'island');
      decks(zone,b);bridges(zone,b);
      const cb=centrevilleBuilders({at,kit:islandKit,own,obstacle:()=>{},wall:()=>{},contains});
      drawCentreville(cb,b,group,zone);
      drawDestinations(islandBuilders({at,kit:islandKit,own,obstacle:()=>{}}),cb,b,group,zone);}
    else{
      if(zone.id==='harbour'&&mainDock)islandBuilders({at,kit:islandKit,own,obstacle:()=>{}}).dock(b,group,mainDock,{name:'mainland-berth',label:null});
      streetBed(zone,b);promenade(zone,b);platformsAndWays(zone,b);marinas(zone,b);decks(zone,b);boardwalk(zone,b);bridges(zone,b);tracks(zone,b);parkingLot(zone,b);
    }
    if(zone.id==='garden')musicGarden(b);
    if(zone.id==='hto')hto(b);
    if(zone.id==='harbourfront')harbourfront(b,group,own);
    if(zone.id==='harbour'&&plan){
      const h=harbourBuilders({data,plan,at,flat,water,kit:{box,rod,bar,fill,ribbon,C,unit,place,densify,signTexture,seeded},lake,level,own});
      h.lovePark(b,group);h.terminal(b,group);h.square(b);
    }
    for(const t of trees)if(!t.island&&zoneOf(t.x,t.z).id===zone.id)tree(b,t);
    meshes(b,group,own);root.add(group);
    return {group,dispose(){group.removeFromParent();for(const item of own)item.dispose();}};
  }
  const distance=([x,z],zone)=>Math.hypot(Math.max(zone.west-x,0,x-zone.east),Math.max((zone.north??1350)-z,0,z-(zone.south??1900)));
  function update(position,time){
    lake.update(time);
    flowerField?.update(position);
    if(!position)return;
    for(const zone of ZONES){
      const d=distance(position,zone),built=zones.get(zone.id);
      if(d<LOAD&&!built){zones.set(zone.id,buildZone(zone));return;} // one zone per frame
      if(d>RELEASE&&built){built.dispose();zones.delete(zone.id);}
    }
  }
  return {
    root,obstacles,cameraObstacles,update,
    prime(position){for(const zone of ZONES)if(distance(position,zone)<LOAD&&!zones.has(zone.id))zones.set(zone.id,buildZone(zone));},
    setQuality(profile){
      if(profile===level)return;level=profile;lake.setQuality(profile);
      for(const zone of zones.values())zone.dispose();zones.clear();
    },
    islandTrees,harbour:plan,island:islandPlan,mainlandDock:mainDock,
    stats:()=>({zones:[...zones.keys()],umbrellas:umbrellas.length,gardenBeds:gardens.length,gardenTrees:trees.length,shelters:shelters.length}),
    dispose(){
      flowerField?.dispose();root.removeFromParent();
      for(const zone of zones.values())zone.dispose();zones.clear();
      for(const item of [...owned,...textures,...Object.values(materials)])item.dispose();
    },
  };
}
