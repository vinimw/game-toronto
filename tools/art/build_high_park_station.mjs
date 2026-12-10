// High Park Station exterior, High Park Avenue entrance (docs/specs/0015).
// node tools/art/build_high_park_station.mjs  →  public/assets/north-entrance/high-park-station.glb
//
// Footprints come from OSM (ODbL): 663018121 (layer=1: covered bus platform strip and
// the west head-house) and 663018120 (east body). The door sits on OSM node
// 10949282305 (railway=subway_entrance, "High Park Avenue"). Vertices are metres
// relative to that node (X east, Z south, Y up from the door sill).
// APPROXIMATE (no verified photograph of this entrance): heights, brick/precast
// colours, door proportions, sign placement, column rhythm and handrails.
import {readFile,writeFile} from 'node:fs/promises';
import * as THREE from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';

globalThis.FileReader??=class{ // GLTFExporter reads Blobs through FileReader (absent in Node).
  readAsArrayBuffer(blob){blob.arrayBuffer().then(buffer=>{this.result=buffer;this.onloadend?.();});}
  readAsDataURL(blob){blob.arrayBuffer().then(buffer=>{this.result='data:application/octet-stream;base64,'+Buffer.from(buffer).toString('base64');this.onloadend?.();});}
};

const world=JSON.parse(await readFile('public/data/high-park-expanded.osm.json','utf8'));
const way=id=>world.features.find(f=>f.osmId===id&&f.kind==='building').points.slice(0,-1);
const DOOR=[-132.8,-175.7];
const local=([x,z])=>[x-DOOR[0],z-DOOR[1]];
const near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<.6;
const strip=way(663018121).map(local),east=way(663018120).map(local);
const headIds=[[-131.6,-172.3],[-130.1,-167.7],[-154.8,-159.7],[-157.6,-168.6],[-133.2,-176.5]].map(local);
const head=headIds.map(v=>strip.find(p=>near(p,v)));
const canopy=[[-83.7,-192.6],[-82.3,-188.4],[-84.4,-187.7],[-131.6,-172.3],[-133.2,-176.5]].map(local).map(v=>strip.find(p=>near(p,v)));
const platformLine=[local([-53.3,-199.9]),[0,0]];

const mat=(name,color,extra={})=>Object.assign(new THREE.MeshStandardMaterial({color,roughness:.82,metalness:0,...extra}),{name});
const M={
  brick:mat('brick-buff',0xb79a76,{roughness:.9}),
  precast:mat('precast',0xc9c4b8,{roughness:.86}),
  fascia:mat('fascia-dark',0x33393b,{roughness:.6,metalness:.2}),
  roof:mat('roof-membrane',0x6b6d68,{roughness:.95}),
  soffit:mat('canopy-soffit',0xd8d6cf,{roughness:.8}),
  column:mat('steel-column',0x3c4446,{roughness:.5,metalness:.45}),
  frame:mat('door-frame',0x2a2f31,{roughness:.4,metalness:.6}),
  glass:mat('door-glass',0x7fa2ad,{roughness:.08,metalness:.15,transparent:true,opacity:.55}),
  interior:mat('glass-backing',0x1d2427,{roughness:.6}),
  steel:mat('handrail-steel',0xbfc4c6,{roughness:.25,metalness:.85}),
  paving:mat('platform-paving',0xb7b3ab,{roughness:.92}),
  tactile:mat('tactile-yellow',0xd7b03a,{roughness:.7}),
  kerb:mat('platform-kerb',0xa9a59c,{roughness:.9}),
  signName:mat('sign-high-park',0xffffff,{roughness:.5}),
  signTtc:mat('sign-ttc',0xffffff,{roughness:.5}),
};

const scene=new THREE.Scene();scene.name='high-park-station';
const add=(name,geometry,material,parent=scene)=>{const mesh=new THREE.Mesh(geometry,material);mesh.name=name;parent.add(mesh);return mesh;};

// Prism over a footprint (ring in XZ) from y0 to y1, walls + top.
function prism(ring,y0,y1,top=true,bottom=false){
  const positions=[],indices=[];
  const ccw=ring.reduce((s,[x,z],i)=>{const [u,v]=ring[(i+1)%ring.length];return s+(x*v-u*z);},0)>0;
  ring.forEach(([x,z],i)=>{
    const [u,v]=ring[(i+1)%ring.length],n=positions.length/3;
    positions.push(x,y0,z,u,y0,v,u,y1,v,x,y1,z);
    if(ccw)indices.push(n,n+2,n+1,n,n+3,n+2);else indices.push(n,n+1,n+2,n,n+2,n+3);
  });
  if(top){
    const shape=new THREE.Shape(ring.map(([x,z])=>new THREE.Vector2(x,-z)));
    const cap=new THREE.ShapeGeometry(shape);cap.rotateX(-Math.PI/2);cap.translate(0,y1,0);
    const n=positions.length/3,p=cap.attributes.position;
    for(let i=0;i<p.count;i++)positions.push(p.getX(i),p.getY(i),p.getZ(i));
    const index=cap.index.array;for(let i=0;i<index.length;i+=3)indices.push(n+index[i],n+index[i+2],n+index[i+1]);
  }
  if(bottom){ // downward-facing cap (canopy soffit)
    const shape=new THREE.Shape(ring.map(([x,z])=>new THREE.Vector2(x,-z)));
    const cap=new THREE.ShapeGeometry(shape);cap.rotateX(-Math.PI/2);cap.translate(0,y0,0);
    const n=positions.length/3,p=cap.attributes.position;
    for(let i=0;i<p.count;i++)positions.push(p.getX(i),p.getY(i),p.getZ(i));
    const index=cap.index.array;for(let i=0;i<index.length;i+=3)indices.push(n+index[i],n+index[i+1],n+index[i+2]);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setIndex(indices);
  g.computeVertexNormals();return g;
}
const flipIfInward=g=>g; // windings above already face outward for either ring order

// Head-house: buff masonry, dark precast fascia, flat roof. Plinth hides terrain slope.
add('head-house-plinth',prism(head,-1.4,0,false),M.precast);
add('head-house-walls',prism(head,0,4.4,false),M.brick);
add('head-house-fascia',prism(head,4.4,5.25),M.fascia);
add('east-body-plinth',prism(east,-1.4,0,false),M.precast);
add('east-body-walls',prism(east,0,3.6,false),M.brick);
add('east-body-fascia',prism(east,3.6,4.05),M.fascia);
// Canopy over the outdoor bus platform: thin slab, light soffit, dark fascia edge.
add('canopy-soffit',prism(canopy,3.5,3.56,false,true),M.soffit);
add('canopy-fascia',prism(canopy,3.56,3.98),M.fascia);
// Platform: paving slab, kerb on the bus side, yellow tactile strip along the edge.
add('platform-slab',prism(canopy,-.3,.06),M.paving);
const busEdge=[canopy[4],canopy[0]]; // north edge, door end → east end
const edgeDir=new THREE.Vector2(busEdge[1][0]-busEdge[0][0],busEdge[1][1]-busEdge[0][1]);
const edgeLength=edgeDir.length();edgeDir.normalize();
const inward=new THREE.Vector2(-edgeDir.y,edgeDir.x); // toward the building
{
  const mid=[(busEdge[0][0]+busEdge[1][0])/2,(busEdge[0][1]+busEdge[1][1])/2];
  const yaw=Math.atan2(-edgeDir.y,edgeDir.x);
  const tactile=add('platform-tactile',new THREE.BoxGeometry(edgeLength-1.2,.012,.6),M.tactile);
  tactile.position.set(mid[0]+inward.x*.45,.066,mid[1]+inward.y*.45);tactile.rotation.y=yaw;
}
// Columns along the bus edge, kept clear of the mapped walking line.
const distanceToLine=([x,z])=>{
  const [a,b]=platformLine,dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));
  return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);
};
const columns=new THREE.Group();columns.name='canopy-columns';scene.add(columns);
for(let s=3.5;s<edgeLength-.5;s+=6.6){
  const x=busEdge[0][0]+edgeDir.x*s+inward.x*.3,z=busEdge[0][1]+edgeDir.y*s+inward.y*.3;
  if(distanceToLine([x,z])<1)continue;
  const column=add('column-'+columns.children.length,new THREE.BoxGeometry(.22,3.5,.22),M.column,columns);
  column.position.set(x,1.75,z);column.rotation.y=Math.atan2(-edgeDir.y,edgeDir.x);
  column.userData={collider:{radius:.13}};
}

// Entrance on the head-house's east facade (edge [-131.6,-172.3]→[-133.2,-176.5]).
const facadeA=head[0],facadeB=head[4];
const along=new THREE.Vector2(facadeB[0]-facadeA[0],facadeB[1]-facadeA[1]).normalize();
let normal=new THREE.Vector2(-along.y,along.x);
if(normal.x<0)normal.negate(); // outward faces east, toward the platform
const facadeYaw=Math.atan2(normal.x,normal.y); // local +Z → outward
const t=((0-facadeA[0])*along.x+(0-facadeA[1])*along.y);
const doorCenter=[facadeA[0]+along.x*t,facadeA[1]+along.y*t];
const entrance=new THREE.Group();entrance.name='entrance-high-park-avenue';
entrance.position.set(doorCenter[0],0,doorCenter[1]);entrance.rotation.y=facadeYaw;scene.add(entrance);
entrance.userData={osmNode:10949282305,note:'solid visual limit: glass doors in front of a closed wall; no interior'};
const piece=(name,size,position,material)=>{const m=add(name,new THREE.BoxGeometry(...size),material,entrance);m.position.set(...position);return m;};
piece('door-backing',[3.1,2.95,.06],[0,1.47,.02],M.interior);
piece('door-surround-left',[.16,3.05,.22],[-1.6,1.52,.1],M.frame);
piece('door-surround-right',[.16,3.05,.22],[1.6,1.52,.1],M.frame);
piece('door-head',[3.36,.18,.22],[0,3.0,.1],M.frame);
piece('door-transom-bar',[3.04,.09,.14],[0,2.42,.1],M.frame);
piece('door-meeting-stile',[.08,2.38,.14],[0,1.2,.12],M.frame);
for(const side of [-1,1]){
  piece('door-leaf-stile-'+side,[.07,2.38,.12],[side*1.48,1.2,.11],M.frame);
  piece('door-leaf-rail-'+side,[1.44,.1,.12],[side*.76,.06,.11],M.frame);
  piece('door-leaf-glass-'+side,[1.38,2.25,.02],[side*.76,1.2,.13],M.glass);
  piece('door-pull-'+side,[.03,.9,.05],[side*.18,1.1,.2],M.steel);
}
piece('door-transom-glass',[3.0,.5,.02],[0,2.7,.13],M.glass);
piece('door-threshold',[3.3,.04,.5],[0,.02,.3],M.steel);
// Name band on the fascia above the door and a TTC sign beside it (canvas textures at runtime).
const nameSign=piece('sign-high-park',[3.4,.55,.04],[0,4.82,.24],M.signName);
nameSign.userData={sign:'HIGH PARK'};
const ttc=piece('sign-ttc',[.78,.78,.05],[2.25,2.55,.08],M.signTtc);ttc.userData={sign:'TTC'};
// Stainless handrails flanking the threshold (approximate).
for(const side of [-1,1]){
  const rail=new THREE.Group();rail.name='handrail-'+side;rail.position.set(side*1.95,0,.75);entrance.add(rail);
  for(const z of [-.55,.55]){const post=add('post',new THREE.CylinderGeometry(.025,.025,.95,10),M.steel,rail);post.position.set(0,.475,z);}
  const bar=add('rail',new THREE.CylinderGeometry(.022,.022,1.2,10),M.steel,rail);bar.rotation.x=Math.PI/2;bar.position.set(0,.95,0);
  rail.userData={collider:{halfX:.06,halfZ:.62}};
}
// Second name band on the canopy's east end, facing High Park Avenue.
{
  const [a,b]=[canopy[0],canopy[1]],mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
  const dir=new THREE.Vector2(b[0]-a[0],b[1]-a[1]).normalize();let out=new THREE.Vector2(-dir.y,dir.x);if(out.x<0)out.negate();
  const sign=add('sign-high-park-east',new THREE.BoxGeometry(2.6,.36,.04),M.signName);
  sign.position.set(mid[0]+out.x*.06,3.77,mid[1]+out.y*.06);sign.rotation.y=Math.atan2(out.x,out.y);sign.userData={sign:'HIGH PARK'};
}
for(const mesh of scene.children)flipIfInward(mesh.geometry);
scene.userData={source:'OSM 663018121, 663018120, node 10949282305 (ODbL); TTC station page (entrance description)',
  approximation:'heights, colours, door, signs, columns and handrails are illustrative',door:DOOR};

const exporter=new GLTFExporter();
const glb=await exporter.parseAsync(scene,{binary:true});
await writeFile('public/assets/north-entrance/high-park-station.glb',Buffer.from(glb));
console.log('high-park-station.glb',Buffer.from(glb).length,'bytes; columns',columns.children.length);
