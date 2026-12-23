// Spec 0131 (revisão 1): the dressing of Woodbine Beach, built from the same parts as the rest of the game where they exist (the batched
// Toronto buildings and the Handpainted Tree Pack of the streets) plus what a beach needs: a lake with waves, foam and clear shallows,
// rippled sand, a boardwalk of planks with its benches and lamps, lifeguard towers, umbrellas. Geometry (lake, sand, boardwalk, buildings,
// parks) is OSM's; every prop's place and look is the game's and is estimated. Everything is merged: a few dozen draw calls in all.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {seeded,pointInPolygon,nearSegment} from './geo.js';
import {setActiveGround} from './toronto-ground.js';
import {buildTorontoBuildings} from './toronto-buildings.js';
import {buildSpeciesTrees,TREE_PACK_KEY} from './toronto-tree-models.js';

const hasDocument=typeof document!=='undefined';
function paint(size,draw,{repeat=true}={}){
  if(!hasDocument)return null;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  draw(canvas.getContext('2d'),size);
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
  if(repeat)texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  return texture;
}

// Pale sand with fine grain and the long soft ripples the wind leaves; white-ish so the material colour decides the tone.
export function sandTexture(){
  return paint(256,(ctx,size)=>{
    const rand=seeded(31);
    ctx.fillStyle='#f3ecd9';ctx.fillRect(0,0,size,size);
    for(let i=0;i<9;i++){
      ctx.strokeStyle=`rgba(190,170,125,${.10+rand()*.08})`;ctx.lineWidth=3+rand()*4;ctx.beginPath();
      const y=rand()*size;ctx.moveTo(0,y);
      for(let x=0;x<=size;x+=32)ctx.lineTo(x,y+Math.sin(x/size*Math.PI*2*(1+i%2))*6+(rand()-.5)*3);
      ctx.stroke();
    }
    for(let i=0;i<2600;i++){
      const v=rand();ctx.fillStyle=v<.5?`rgba(150,128,90,${.10+rand()*.12})`:`rgba(255,250,235,${.15+rand()*.2})`;
      ctx.fillRect(rand()*size,rand()*size,1+rand()*1.4,1+rand()*1.4);
    }
  });
}

// Soft lighter and darker streaks on white; two layers slide past each other (see `update`).
export function waveTexture(seed=7){
  return paint(256,(ctx,size)=>{
    const rand=seeded(seed);
    ctx.fillStyle='#ffffff';ctx.fillRect(0,0,size,size);
    for(let i=0;i<110;i++){
      const x=rand()*size,y=rand()*size,length=18+rand()*52;
      ctx.strokeStyle=rand()<.6?`rgba(40,100,150,${.14+rand()*.16})`:`rgba(255,255,255,${.85})`;
      ctx.lineWidth=1+rand()*2.2;
      for(const wrap of [-size,0,size]){ctx.beginPath();ctx.moveTo(x+wrap,y);ctx.quadraticCurveTo(x+wrap+length/2,y-3-rand()*4,x+wrap+length,y);ctx.stroke();}
    }
  });
}

// Foam: irregular white clusters on a transparent ground, for the strip along the waterline.
export function foamTexture(){
  return paint(256,(ctx,size)=>{
    const rand=seeded(13);
    ctx.fillStyle='rgba(255,255,255,.5)';ctx.fillRect(0,0,size,size);
    for(let i=0;i<1100;i++){
      const x=rand()*size,y=rand()*size,r=.8+rand()*2.2;
      ctx.fillStyle=`rgba(255,255,255,${.5+rand()*.5})`;
      for(const wx of [-size,0,size])for(const wy of [-size,0,size]){ctx.beginPath();ctx.arc(x+wx,y+wy,r,0,Math.PI*2);ctx.fill();}
    }
    ctx.globalCompositeOperation='destination-out';
    for(let i=0;i<160;i++){ctx.fillStyle=`rgba(0,0,0,${.3+rand()*.4})`;const x=rand()*size,y=rand()*size,r=2+rand()*4;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();}
  });
}

// Planks across the path: eight to a tile, each its own tone, with a dark gap between them.
function plankTexture(){
  return paint(256,(ctx,size)=>{
    const rand=seeded(5),planks=8,h=size/planks;
    for(let i=0;i<planks;i++){
      const v=.82+rand()*.26;
      ctx.fillStyle=`rgb(${Math.round(176*v)},${Math.round(138*v)},${Math.round(94*v)})`;ctx.fillRect(0,i*h,size,h);
      ctx.strokeStyle=`rgba(90,62,38,${.12+rand()*.1})`;ctx.lineWidth=1;
      for(let g=0;g<3;g++){const y=i*h+h*(.2+rand()*.6);ctx.beginPath();ctx.moveTo(0,y);ctx.bezierCurveTo(size*.3,y+2,size*.6,y-2,size,y);ctx.stroke();}
      ctx.fillStyle='rgba(50,34,20,.55)';ctx.fillRect(0,i*h,size,2);
      ctx.fillStyle='rgba(60,42,26,.5)';for(const x of [10,size-10])ctx.fillRect(x,i*h+h/2-1,2,2);
    }
  });
}

// A strip along a polyline: u across (0..1), v along in `tile` metres. Mitred corners.
function stripGeometry(points,width,y,tile,offset=0){
  const positions=[],uvs=[],index=[];let along=0;
  points.forEach((p,i)=>{
    const a=points[Math.max(i-1,0)],b=points[Math.min(i+1,points.length-1)];
    let dx=b[0]-a[0],dz=b[1]-a[1];const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;
    const nx=-dz,nz=dx;
    if(i)along+=Math.hypot(p[0]-points[i-1][0],p[1]-points[i-1][1]);
    for(const side of [-1,1]){positions.push(p[0]+nx*(offset+side*width/2),y,p[1]+nz*(offset+side*width/2));uvs.push(side<0?0:1,along/tile);}
    if(i){const k=(i-1)*2;index.push(k,k+1,k+2,k+1,k+3,k+2);}
  });
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));g.setIndex(index);g.computeVertexNormals();
  return g;
}
// Normals of the strip point up whichever way the polyline runs.
const faceUp=g=>{const n=g.getAttribute('normal');if(n.getY(0)<0){const i=g.index.array;for(let k=0;k<i.length;k+=3){const t=i[k+1];i[k+1]=i[k+2];i[k+2]=t;}g.computeVertexNormals();}return g;};

const colored=(geometry,hex)=>{
  const c=new THREE.Color(hex),g=geometry.index?geometry.toNonIndexed():geometry,n=g.getAttribute('position').count,a=new Float32Array(n*3);
  for(let i=0;i<n;i++){a[i*3]=c.r;a[i*3+1]=c.g;a[i*3+2]=c.b;}
  g.setAttribute('color',new THREE.BufferAttribute(a,3));g.deleteAttribute('uv');
  return g;
};
const box=(w,h,d,x,y,z,hex,yaw=0)=>{const g=new THREE.BoxGeometry(w,h,d);g.rotateY(yaw);g.translate(x,y,z);return colored(g,hex);};
const cyl=(rt,rb,h,x,y,z,hex,seg=6)=>{const g=new THREE.CylinderGeometry(rt,rb,h,seg);g.translate(x,y,z);return colored(g,hex);};

// Points along a polyline every `step` metres, with the direction there.
function along(points,step,start=step/2){
  const out=[];let carry=start;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<1e-6)continue;
    const d=[(b[0]-a[0])/l,(b[1]-a[1])/l];
    for(let s=carry;s<l;s+=step)out.push({at:[a[0]+d[0]*s,a[1]+d[1]*s],d});
    carry=(carry-l)%step;if(carry<0)carry+=step;
  }
  return out;
}

export function lifeguardTower(x,z,yaw){
  const wood=0xf1ede2,roof=0x2f6fa6,red=0xc8473f,parts=[];
  const at=g=>{g.rotateY(yaw);g.translate(x,0,z);return g;};
  for(const [dx,dz] of [[-.9,-.9],[.9,-.9],[-.9,.9],[.9,.9]])parts.push(cyl(.07,.09,2.3,dx,1.15,dz,wood,5));
  // Cross braces between the legs.
  for(const s of [-1,1])parts.push(box(.05,.05,2.2,s*.9,1.0,0,wood),box(2.2,.05,.05,0,1.0,s*.9,wood));
  parts.push(box(2.4,.12,2.4,0,2.3,0,wood));
  // Cabin: walls reach the roof, a red band and an open front window; the roof sits straight on them.
  parts.push(box(2.2,1.2,.06,0,2.96,-.95,wood),box(.06,1.2,2,-1.05,2.96,0,wood),box(.06,1.2,2,1.05,2.96,0,wood));
  parts.push(box(.7,.5,.06,-.75,2.66,.95,wood),box(.7,.5,.06,.75,2.66,.95,wood),box(2.2,.3,.06,0,3.35,.95,wood));
  parts.push(box(2.2,.22,.08,0,2.6,-.97,red),box(.08,.22,2,-1.07,2.6,0,red),box(.08,.22,2,1.07,2.6,0,red));
  parts.push(box(2.8,.12,2.8,0,3.62,0,roof),box(2,.12,2,0,3.74,0,roof));
  // Ladder: two rails from the sand to the deck's edge, with rungs.
  const tilt=Math.atan2(.6,2.3),len=Math.hypot(.6,2.3);
  const rail=dx=>{const g=new THREE.BoxGeometry(.07,len,.07);g.rotateX(-tilt);g.translate(dx,1.15,1.225);return colored(g,wood);};
  parts.push(rail(-.28),rail(.28));
  for(let r=1;r<=6;r++){const t=r/7;parts.push(box(.56,.04,.05,0,2.3*t,.9+.65*(1-t)+.0,wood));}
  // Flag pole standing on the deck corner, with its flag.
  parts.push(box(.06,2.2,.06,1.15,3.4,1.15,0xdedbd2),box(.6,.34,.02,1.47,4.35,1.15,red));
  return mergeGeometries(parts.map(g=>at(g)));
}

function umbrella(x,z,hex,tilt,yaw){
  const pole=cyl(.02,.02,2,0,1,0,0xe8e6e0,4),top=new THREE.ConeGeometry(1.05,.38,8,1,true);top.translate(0,2.05,0);
  const shade=mergeGeometries([pole,colored(top,hex)]);
  shade.rotateZ(tilt);
  // The towel lies flat on the sand whatever the tilt of the pole.
  const towel=box(1.7,.025,.8,.2,.015,1.7,hex===0xd24b4b?0x3f78b5:0xf2c14e,.3);
  const g=mergeGeometries([shade,towel]);
  g.rotateY(yaw);g.translate(x,0,z);return g;
}

const SPECIES=[['Norway maple',3],['Red oak',2],['Honey locust',2],['Silver maple',2],['American elm',1],['Norway spruce',1],['Eastern white pine',1],['Callery pear',1]];
const speciesTable=SPECIES.flatMap(([name,weight])=>Array(weight).fill(name));

export function planTrees(world,{spacing=9,seed=11}={}){
  const rand=seeded(seed),[w,n,e,s]=world.bbox;
  const parks=world.features.filter(f=>f.kind==='green'&&['park','recreation_ground'].includes(f.tags?.leisure??f.tags?.landuse)||f.kind==='green'&&['wood','scrub'].includes(f.tags?.natural));
  const forbidden=world.features.filter(f=>['building','water','sand'].includes(f.kind));
  const roads=world.features.filter(f=>f.kind==='path'&&f.points.length>1);
  const cell=24,hash=new Map(),key=(x,z)=>Math.floor(x/cell)+':'+Math.floor(z/cell);
  roads.forEach((r,i)=>{const seen=new Set();for(const [x,z] of r.points){for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){const k=key(x+dx*cell,z+dz*cell);if(seen.has(k))continue;seen.add(k);if(!hash.has(k))hash.set(k,[]);hash.get(k).push(i);}}});
  const nearRoad=(x,z,clear)=>(hash.get(key(x,z))??[]).some(i=>{const p=roads[i].points,half=(roads[i].tags?.highway==='primary'||roads[i].tags?.highway==='secondary'?8:roads[i].tags?.boardwalk?3.2:2.4);for(let k=1;k<p.length;k++)if(nearSegment([x,z],p[k-1],p[k])<half+clear)return true;return false;});
  const trees=[],taken=new Map(),tcell=spacing;
  const free=(x,z)=>{const cx=Math.floor(x/tcell),cz=Math.floor(z/tcell);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const t of taken.get(`${cx+a}:${cz+b}`)??[])if(Math.hypot(t.x-x,t.z-z)<spacing)return false;return true;};
  const add=(x,z)=>{
    if(x<w+6||x>e-6||z<n+6||z>s-6)return;
    if(forbidden.some(f=>pointInPolygon([x,z],f.points)))return;
    if(nearRoad(x,z,1.6)||!free(x,z))return;
    const tree={id:trees.length+1,x,z,species:speciesTable[Math.floor(rand()*speciesTable.length)],dbh:24+rand()*34,source:'woodbine'};
    trees.push(tree);const k=`${Math.floor(x/tcell)}:${Math.floor(z/tcell)}`;if(!taken.has(k))taken.set(k,[]);taken.get(k).push(tree);
  };
  for(const park of parks){
    const xs=park.points.map(p=>p[0]),zs=park.points.map(p=>p[1]);
    const wood=['wood','scrub'].includes(park.tags?.natural),step=wood?spacing*.8:spacing;
    for(let x=Math.min(...xs);x<Math.max(...xs);x+=step)for(let z=Math.min(...zs);z<Math.max(...zs);z+=step){
      const px=x+rand()*step,pz=z+rand()*step;
      if(pointInPolygon([px,pz],park.points)&&rand()<(wood?.8:.5))add(px,pz);
    }
  }
  // Yards: a tree for every third house, a few metres off its wall.
  world.features.filter(f=>f.kind==='building'&&['house','detached','semidetached_house'].includes(f.tags?.building)).forEach((f,i)=>{
    if(i%3)return;const [x,z]=f.points[0];add(x+(rand()-.5)*14,z+(rand()-.5)*14);
  });
  return trees;
}

export function woodbineArt(scene,world,{physicalObstacles=null,quality='balanced'}={}){
  setActiveGround(null); // the Toronto ground model must not lift this flat region's batches
  const root=new THREE.Group();root.name='woodbine:art';scene.add(root);
  const disposers=[];
  const ownTextures=[];
  // Buildings: the game's own batched generator (houses, walk-ups, apartments), the same as the streets of Toronto.
  const buildingFeatures=world.features.filter(f=>f.kind==='building');
  try{
    const built=buildTorontoBuildings({features:world.features.filter(f=>f.kind==='path'),city:{points:[],buildingParts:[]}},buildingFeatures,quality);
    root.add(built.root);disposers.push(()=>built.dispose());
  }catch(error){console.warn('Woodbine: buildings fell back to plain boxes.',error);}
  // Boardwalk: planks across the path, a beam along each side.
  const walks=world.features.filter(f=>f.tags?.boardwalk==='yes'&&f.points.length>1);
  const planks=plankTexture();
  if(walks.length){
    const decks=mergeGeometries(walks.map(f=>faceUp(stripGeometry(f.points,3,.045,1.6))));
    const deck=new THREE.Mesh(decks,new THREE.MeshLambertMaterial({color:0xffffff,map:planks}));deck.name='woodbine:boardwalk';deck.receiveShadow=true;root.add(deck);
    const rails=mergeGeometries(walks.flatMap(f=>[-1.5,1.5].map(o=>faceUp(stripGeometry(f.points,.16,.07,2,o)))));
    const rail=new THREE.Mesh(rails,new THREE.MeshLambertMaterial({color:0x6d4d33}));rail.name='woodbine:boardwalk-beams';root.add(rail);
    ownTextures.push(planks);
  }
  // Furniture along the boardwalk, and its obstacles (benches, lamp posts, bins).
  const parts=[],obstacles=[];
  for(const f of walks){
    along(f.points,34,12).forEach(({at:[x,z],d},i)=>{
      const nx=-d[1],nz=d[0],side=i%2?1:-1,yaw=Math.atan2(-d[1],d[0]);
      const bx=x+nx*side*2.1,bz=z+nz*side*2.1;
      parts.push(box(1.7,.07,.48,bx,.46,bz,0x8a6a45,yaw),box(1.7,.4,.06,bx-nx*side*.2,.7,bz-nz*side*.2,0x8a6a45,yaw),
        box(.08,.46,.44,bx+d[0]*.7,.23,bz+d[1]*.7,0x2e3234,yaw),box(.08,.46,.44,bx-d[0]*.7,.23,bz-d[1]*.7,0x2e3234,yaw));
      const lx=x-nx*side*1.9,lz=z-nz*side*1.9;
      parts.push(cyl(.05,.07,4.2,lx,2.1,lz,0x2c3033,6),box(.5,.12,.2,lx,4.25,lz,0x2c3033,yaw),box(.22,.1,.14,lx,4.17,lz,0xfff3c8,yaw));
      obstacles.push({id:`woodbine:lamp:${obstacles.length}`,sector:'woodbine',kind:'prop',x:lx,z:lz,radius:.12,height:4.2});
      if(i%3===0){parts.push(cyl(.26,.22,.8,x+nx*side*1.9+d[0]*3,.4,z+nz*side*1.9+d[1]*3,0x3d5a45,8));}
    });
  }
  // Lifeguard towers along the waterline (the foam band marks it), a umbrella field on the dry sand of the bowl.
  const foam=world.features.find(f=>f.kind==='sand'&&f.tags?.surface==='foam');
  const lake=world.features.find(f=>f.name==='Lake Ontario');
  const towers=[];
  if(foam&&lake){
    const shore=foam.points.slice(0,Math.floor(foam.points.length/2)-1);
    // Towers spread along the beach; one is fixed at the point of the waterline nearest the arrival, so the first view has it.
    const nearest=(x,z)=>shore.reduce((best,p,i)=>Math.hypot(p[0]-x,p[1]-z)<Math.hypot(shore[best][0]-x,shore[best][1]-z)?i:best,0);
    const spots=[nearest(232,22),...[.12,.3,.5,.7,.88].map(t=>Math.floor(shore.length*t))].filter((i,k,all)=>all.every((j,m)=>m>=k||Math.hypot(shore[i][0]-shore[j][0],shore[i][1]-shore[j][1])>60));
    for(const index of spots){
      const p=shore[index],q=shore[Math.min(shore.length-1,index+6)];
      let nx=-(q[1]-p[1]),nz=q[0]-p[0];const l=Math.hypot(nx,nz)||1;nx/=l;nz/=l;
      if(pointInPolygon([p[0]+nx*6,p[1]+nz*6],lake.points)){nx=-nx;nz=-nz;}
      const x=p[0]+nx*14,z=p[1]+nz*14;
      towers.push(lifeguardTower(x,z,Math.atan2(nx,nz)+Math.PI));
      obstacles.push({id:`woodbine:tower:${towers.length}`,sector:'woodbine',kind:'prop',x,z,radius:1.5,height:3.6});
    }
  }
  const rand=seeded(77),beach=world.features.find(f=>f.name==='Woodbine Beach'&&f.kind==='sand');
  const palette=[0xd24b4b,0x3f78b5,0xf2c14e,0x3f9a78,0xe8e6e0,0xe08a3c];
  const wetBands=world.features.filter(f=>f.kind==='sand'&&['shallows','foam','wet_sand'].includes(f.tags?.surface));
  const dry=p=>!(lake&&pointInPolygon(p,lake.points))&&!wetBands.some(f=>pointInPolygon(p,f.points));
  // A cluster on dry sand all around the arrival point, so the first view already has life in it.
  const umbrellas=[],near=seeded(5);
  for(let tries=0;tries<600&&umbrellas.length<12;tries++){
    const a=near()*Math.PI*2,r=9+near()*34,p=[232+Math.cos(a)*r,33+Math.sin(a)*r];
    if(dry(p)&&(!beach||pointInPolygon(p,beach.points))&&!umbrellas.some(u=>Math.hypot(u[0]-p[0],u[1]-p[1])<6))umbrellas.push(p);
  }
  if(beach){
    const xs=beach.points.map(p=>p[0]),zs=beach.points.map(p=>p[1]);
    for(let tries=0;tries<4000&&umbrellas.length<150;tries++){
      const x=Math.min(...xs)+rand()*(Math.max(...xs)-Math.min(...xs)),z=Math.min(...zs)+rand()*(Math.max(...zs)-Math.min(...zs));
      if(!pointInPolygon([x,z],beach.points))continue;
      if(world.features.some(f=>f.kind==='sand'&&['shallows','foam','wet_sand'].includes(f.tags?.surface)&&pointInPolygon([x,z],f.points)))continue;
      if(world.features.some(f=>f.kind==='sand'&&f.tags?.sport==='beachvolleyball'&&pointInPolygon([x,z],f.points)))continue;
      if(umbrellas.some(u=>Math.hypot(u[0]-x,u[1]-z)<5.5))continue;
      umbrellas.push([x,z]);
    }
  }
  const clear=umbrellas.filter(u=>!obstacles.some(o=>o.id.startsWith('woodbine:tower')&&Math.hypot(o.x-u[0],o.z-u[1])<4.5));
  const umbrellaGeometries=clear.map(([x,z],i)=>umbrella(x,z,palette[i%palette.length],(rand()-.5)*.25,rand()*Math.PI*2));
  const mergedProps=parts.length?mergeGeometries(parts):null;
  if(mergedProps){const mesh=new THREE.Mesh(mergedProps,new THREE.MeshLambertMaterial({vertexColors:true}));mesh.name='woodbine:furniture';mesh.castShadow=true;root.add(mesh);}
  if(towers.length){const mesh=new THREE.Mesh(mergeGeometries(towers),new THREE.MeshLambertMaterial({vertexColors:true}));mesh.name='woodbine:lifeguard-towers';mesh.castShadow=true;root.add(mesh);}
  if(umbrellaGeometries.length){const mesh=new THREE.Mesh(mergeGeometries(umbrellaGeometries),new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));mesh.name='woodbine:umbrellas';mesh.castShadow=true;root.add(mesh);}
  for(const o of obstacles)physicalObstacles?.add(o);
  // Trees: the Handpainted Tree Pack of the streets, instanced.
  const trees=planTrees(world,{spacing:quality==='low'?12:9});
  const species=buildSpeciesTrees(trees,{quality,far:t=>quality==='low',chunk:()=>'woodbine'});
  root.add(species.root);
  for(const t of trees)physicalObstacles?.add({id:`woodbine:tree:${t.id}`,sector:'woodbine',kind:'tree',x:t.x,z:t.z,radius:.32,height:6});
  let lease=null,disposed=false;
  import('./environment-assets.js').then(({acquireEnvironmentAsset})=>{
    if(disposed)return;lease=acquireEnvironmentAsset(TREE_PACK_KEY);
    lease.ready.then(pack=>{if(!disposed)species.attach(pack);}).catch(error=>console.warn('Woodbine: tree pack unavailable.',error));
  });
  // Water: two sliding layers of soft ripples over a gloss, and foam that breathes.
  const lakeMesh=scene.getObjectByName('osm-water:1206310');
  const wavesA=waveTexture(7),wavesB=waveTexture(19);
  if(lakeMesh&&wavesA){
    wavesA.repeat.set(1/16,1/16);wavesB.repeat.set(1/9,1/9);
    lakeMesh.material.dispose();
    lakeMesh.material=new THREE.MeshPhongMaterial({color:0x2f86b6,map:wavesA,specular:0xcfe8f5,shininess:70,
      polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
    // A second pass of ripples, a hair above the first, blended on top.
    const second=lakeMesh.clone();second.material=new THREE.MeshBasicMaterial({map:wavesB,transparent:true,opacity:.35,depthWrite:false,color:0xdff2fb,
      polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
    second.position.y+=.004;second.name='woodbine:waves';scene.add(second);
    ownTextures.push(wavesA,wavesB);
  }
  const foamMesh=scene.getObjectByName('osm-sand:'+(foam?.osmId??0)+':foam');
  // Swash: the foam bands slide up the beach and back (the way inland is the mean of inner minus outer edge of the foam ring).
  const swells=scene.children.filter(o=>o.name?.endsWith(':swell'));
  let inland=[0,0];
  if(foam){
    const n=foam.points.length-1,half=Math.floor(n/2);let sx=0,sz=0;
    for(let i=0;i<half;i++){const a=foam.points[i],b=foam.points[n-1-i];sx+=a[0]-b[0];sz+=a[1]-b[1];}
    const l=Math.hypot(sx,sz)||1;inland=[sx/l,sz/l];
  }
  return {
    root,trees:trees.length,
    update(clock){
      if(wavesA){wavesA.offset.set(clock*.010,clock*.004);wavesB.offset.set(-clock*.006,clock*.009);}
      const surge=Math.sin(clock*.55);
      if(foamMesh){foamMesh.material.opacity=.7+.25*Math.sin(clock*.9);const m=1.1*surge;foamMesh.position.set(inland[0]*m,foamMesh.position.y,inland[1]*m);}
      swells.forEach((mesh,i)=>{const m=2.4*Math.sin(clock*.4+i*2.3);mesh.position.set(inland[0]*m,mesh.position.y,inland[1]*m);});
    },
    dispose(){
      disposed=true;lease?.release?.();species.dispose();for(const d of disposers)d();for(const t of ownTextures)t.dispose();root.removeFromParent();
    },
  };
}
