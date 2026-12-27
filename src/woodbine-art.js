// Spec 0131 (revisão 1): the dressing of Woodbine Beach, built from the same parts as the rest of the game where they exist (the batched
// Toronto buildings and the Handpainted Tree Pack of the streets) plus what a beach needs: a lake with waves, foam and clear shallows,
// rippled sand, a boardwalk of planks with its benches and lamps, lifeguard towers, umbrellas. Geometry (lake, sand, boardwalk, buildings,
// parks) is OSM's; every prop's place and look is the game's and is estimated. Everything is merged: a few dozen draw calls in all.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {seeded,pointInPolygon,nearSegment} from './geo.js';
import {setActiveGround} from './toronto-ground.js';
import {buildTorontoBuildings} from './toronto-buildings.js';
import {SUNFLOWER_PLANTER} from './woodbine-memory.js';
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
      ctx.fillStyle=`rgb(${Math.round(200*v)},${Math.round(192*v)},${Math.round(181*v)})`;ctx.fillRect(0,i*h,size,h);
      ctx.strokeStyle=`rgba(96,88,78,${.12+rand()*.1})`;ctx.lineWidth=1;
      for(let g=0;g<3;g++){const y=i*h+h*(.2+rand()*.6);ctx.beginPath();ctx.moveTo(0,y);ctx.bezierCurveTo(size*.3,y+2,size*.6,y-2,size,y);ctx.stroke();}
      ctx.fillStyle='rgba(70,62,54,.28)';ctx.fillRect(0,i*h,size,1);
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

// Spec 0213: the raised wooden planter of memory 23, with sunflowers (a green bed, stems with leaves, brown faces ringed in yellow looking at the lake). In its own frame
// +x runs along the boardwalk and -z faces the lake; `yaw` and the centre place it (woodbine-memory.js).
export function sunflowerPlanter(x,z,yaw){
  const geometries=[],wood=0x8a6a45,at=g=>{g.rotateY(yaw);g.translate(x,0,z);return g;};
  const local=(w,h,d,lx,y,lz,hex)=>{const g=new THREE.BoxGeometry(w,h,d);g.translate(lx,y,lz);return colored(at(g),hex);};
  geometries.push(local(2.7,.55,.9,0,.275,0,wood),local(2.5,.05,.7,0,.57,0,0x3a2a1c),local(2.7,.06,1,0,.57,0,0x6f5336)); // the box, its soil and the rim
  geometries.push(local(2.4,.22,.6,0,.7,0,0x3d7a3a)); // the green bed
  const rand=seeded(23),flowers=[[-.95,.1,1.6],[-.45,-.12,1.9],[.05,.12,1.7],[.55,-.1,2.05],[1.0,.08,1.5]];
  for(const [lx,lz,height] of flowers){
    const stem=new THREE.CylinderGeometry(.03,.04,height,5);stem.translate(lx,.57+height/2,lz);geometries.push(colored(at(stem),0x3f7a35));
    for(const side of [-1,1]){const leaf=new THREE.BoxGeometry(.34,.02,.2);leaf.rotateZ(side*.45);leaf.translate(lx+side*.2,.57+height*.45+side*.04,lz);geometries.push(colored(at(leaf),0x4f8f3f));}
    const head=h=>{const g=new THREE.CylinderGeometry(h[0],h[0],h[1],12);g.rotateX(-1.05);g.translate(lx,.57+height+h[2],lz-h[3]);return colored(at(g),h[4]);};
    geometries.push(head([.27,.03,.01,.02,0xf4b81c]),head([.15,.04,.0,.045,0x55371b])); // the yellow ring of petals, then the brown face in front of it
  }
  for(let i=0;i<5;i++){const g=new THREE.BoxGeometry(.25+rand()*.15,.05,.18);g.rotateY(rand()*3);g.translate(-1+i*.5,.82,.18*(rand()-.5));geometries.push(colored(at(g),0x3d7a3a));}
  return geometries;
}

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

// A lifeguard chair as it stands on Woodbine Beach: an open, high, peeling-red frame, no cabin or roof; four legs that splay out toward the sand,
// a seat midway up, a rail round it and steps up one side.
export function lifeguardTower(x,z,yaw){
  const red=0xb8382f,worn=0xd9d1c4,parts=[];
  const at=g=>{g.rotateY(yaw);g.translate(x,0,z);return g;};
  const tube=(x1,y1,z1,x2,y2,z2,r,color)=>{
    const dx=x2-x1,dy=y2-y1,dz=z2-z1,len=Math.hypot(dx,dy,dz),g=new THREE.CylinderGeometry(r,r,len,5);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(dx,dy,dz).normalize()));
    g.translate((x1+x2)/2,(y1+y2)/2,(z1+z2)/2);return colored(g,color);
  };
  const top=.55,base=1.05;
  for(const sx of [-1,1])for(const sz of [-1,1])parts.push(tube(sx*base,0,sz*base,sx*top,3.0,sz*top,.055,red));
  // Frames across the legs, a seat at 2.4 m, and a backrest and arm rails.
  for(const y of [.9,1.7]){const w=base-(base-top)*y/3.0;for(const sz of [-1,1])parts.push(box(w*2,.05,.05,0,y,sz*w,red));for(const sx of [-1,1])parts.push(box(.05,.05,w*2,sx*w,y,0,red));}
  const w=base-(base-top)*2.4/3.0;
  parts.push(box(w*2,.07,w*2,0,2.4,0,worn));
  parts.push(box(w*2,.55,.05,0,2.78,-w,red));
  for(const sx of [-1,1])parts.push(box(.05,.05,w*2,sx*top,3.0,0,red));
  parts.push(box(top*2,.05,.05,0,3.0,-top,red));
  // Steps up the front-left: two rails and four treads.
  parts.push(tube(-.35-.02,0,1.6,-.35-.02,2.4,.65,.04,red),tube(.35,0,1.6,.35,2.4,.65,.04,red));
  for(let r=1;r<=4;r++){const t=r/5;parts.push(box(.7,.04,.2,0,2.4*t,1.6-.95*t,worn));}
  return mergeGeometries(parts.map(g=>at(g)));
}


// The footprint as an oriented rectangle: its long wall sets the angle (OSM buildings are rarely aligned to the map axes).
function footprint(points){
  let best=0,yaw=0;
  for(let i=1;i<points.length;i++){const l=Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]);if(l>best){best=l;yaw=Math.atan2(points[i][1]-points[i-1][1],points[i][0]-points[i-1][0]);}}
  const c=Math.cos(yaw),sn=Math.sin(yaw),us=points.map(p=>p[0]*c+p[1]*sn),vs=points.map(p=>-p[0]*sn+p[1]*c);
  const u0=Math.min(...us),u1=Math.max(...us),v0=Math.min(...vs),v1=Math.max(...vs),mu=(u0+u1)/2,mv=(v0+v1)/2;
  let rot=-yaw; // local x runs along the long wall
  const cx=mu*c-mv*sn,cz=mu*sn+mv*c;
  // Face the front (+z local) toward the lake, which lies east of the beach buildings.
  let front=[Math.sin(rot),Math.cos(rot)];
  if(front[0]<0)rot+=Math.PI;
  return {cx,cz,w:u1-u0,d:v1-v0,yaw:rot,local:true};
}
const placed=(parts,fp)=>parts.map(g=>{g.rotateY(fp.yaw);g.translate(fp.cx,0,fp.cz);return g;});
// A pyramid (hip) roof over a w x d rectangle.
function hipRoof(w,d,h,x,y,z,hex){
  const g=new THREE.ConeGeometry(.5,1,4,1);g.rotateY(Math.PI/4);g.scale(w*Math.SQRT2,h,d*Math.SQRT2);g.translate(x,y+h/2,z);return colored(g,hex);
}
// The walls follow the mapped outline exactly (so collision and drawing agree): the outline extruded, with a roof slab and a raised ridge slab.
function slab(points,y0,height,scale,hex){
  const cx=points.reduce((t,p)=>t+p[0],0)/points.length,cz=points.reduce((t,p)=>t+p[1],0)/points.length;
  const shape=new THREE.Shape(points.map(p=>new THREE.Vector2(cx+(p[0]-cx)*scale,-(cz+(p[1]-cz)*scale))));
  const g=new THREE.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false});g.rotateX(-Math.PI/2);g.translate(0,y0,0);
  return colored(g,hex);
}
// Longest wall whose outward normal points toward the lake (east): where the entrance goes.
function frontEdge(points){
  const ring=points[0][0]===points[points.length-1][0]&&points[0][1]===points[points.length-1][1]?points.slice(0,-1):points;
  const area=ring.reduce((t,p,i)=>{const q=ring[(i+1)%ring.length];return t+(p[0]*q[1]-q[0]*p[1]);},0);
  let best=null;
  ring.forEach((p,i)=>{
    const q=ring[(i+1)%ring.length],dx=q[0]-p[0],dz=q[1]-p[1],len=Math.hypot(dx,dz)||1;
    let nx=dz/len,nz=-dx/len;if(area<0){nx=-nx;nz=-nz;}
    const score=len*(nx>0?1:.3)*(1+Math.max(0,nx));
    if(!best||score>best.score)best={score,len,p,q,nx,nz,mx:(p[0]+q[0])/2,mz:(p[1]+q[1])/2,yaw:Math.atan2(nx,nz)};
  });
  return best;
}
// Woodbine Bathing Station: weathered grey-brown boards, dark green roof, a band of high windows, a covered entrance on posts with a blue sign
// (its text is painted by `bathingSign`), planters in front.
export function bathingStation(points){
  const parts=[slab(points,0,3.6,1,0x9c8f80),slab(points,3.6,.35,1.06,0x2f4a3b),slab(points,3.95,.9,.62,0x2f4a3b),slab(points,4.85,.25,.4,0x274034)];
  const ring=points.slice(0,-1),e=frontEdge(points);
  ring.forEach((p,i)=>{
    const q=ring[(i+1)%ring.length],dx=q[0]-p[0],dz=q[1]-p[1],len=Math.hypot(dx,dz);if(len<5)return;
    const n=Math.floor(len/3.2),yaw=Math.atan2(dz,dx);
    for(let k=0;k<n;k++){const t=(k+.5)/n,g=new THREE.BoxGeometry(1.6,.9,.5);g.rotateY(-yaw);g.translate(p[0]+dx*t,2.7,p[1]+dz*t);parts.push(colored(g,0x4a5a66));}
  });
  // Entrance on the front wall.
  const ux=(e.q[0]-e.p[0])/e.len,uz=(e.q[1]-e.p[1])/e.len,at=(along,out,y)=>[e.mx+ux*along+e.nx*out,y,e.mz+uz*along+e.nz*out];
  const porchW=Math.min(9,e.len*.6);
  {const g=new THREE.BoxGeometry(porchW,.2,3.4);g.rotateY(e.yaw);const c=at(0,1.7,3.1);g.translate(c[0],c[1],c[2]);parts.push(colored(g,0xd8d2c6));}
  for(const sa of [-1,1])for(const so of [.3,3.1]){const c=at(sa*porchW/2*.9,so,1.5);parts.push(cyl(.1,.1,3,c[0],c[1],c[2],0xe6e1d6,6));}
  {const g=new THREE.BoxGeometry(2.4,2.3,.15);g.rotateY(e.yaw);const c=at(0,.08,1.15);g.translate(c[0],c[1],c[2]);parts.push(colored(g,0x4d4338));}
  for(let i=0;i<5;i++){const c=at((i-2)*porchW/4.5,4.2,.3);parts.push(cyl(.35,.3,.6,c[0],c[1],c[2],0x7d5a44,8));}
  return parts;
}
// The blue name board above the entrance, painted with the building's name.
export function bathingSign(points){
  const e=frontEdge(points),w=Math.min(9,e.len*.6)*.8;
  const texture=paint(512,(ctx,size)=>{
    ctx.fillStyle='#2b5d8c';ctx.fillRect(0,0,size,size/4);ctx.fillStyle='#fff';ctx.font='bold 33px sans-serif';ctx.textAlign='center';ctx.fillText('WOODBINE BATHING STATION',size/2,size/8+12);
  },{repeat:false});
  if(!texture)return null;
  texture.repeat.set(1,.25);texture.offset.set(0,.75);
  const g=new THREE.PlaneGeometry(w,w/4);g.rotateY(e.yaw);g.translate(e.mx+e.nx*3.3,3.8,e.mz+e.nz*3.3);
  return {texture,geometry:g};
}
// The TTC stop at the Woodbine Beach Loop (a real stop in the map, at about -46,-154): a glass shelter with a bench and a pole sign.
export const BUS_STOP=[-46,-154];
export function busShelter(x,z,yaw){
  const parts=[],frame=0x30363a,glass=0x9bb7c4;
  parts.push(box(3.2,.12,1.4,0,2.45,0,frame),box(3.2,.5,.1,0,2.7,-.65,0xda291c),box(3.2,2.2,.05,0,1.3,-.65,glass),box(.05,2.2,1.3,-1.6,1.3,0,glass),box(.05,2.2,1.3,1.6,1.3,0,glass));
  for(const sx of [-1,1])for(const sz of [-1,1])parts.push(cyl(.04,.04,2.4,sx*1.6,1.2,sz*.65,frame,5));
  parts.push(box(2.4,.08,.45,0,.5,-.35,0x6e7478),box(.06,.5,.4,-1,.25,-.35,frame),box(.06,.5,.4,1,.25,-.35,frame));
  parts.push(cyl(.04,.04,3.4,2.6,1.7,.4,frame,5),box(.5,.5,.06,2.6,3.2,.4,0xda291c));
  return mergeGeometries(parts.map(g=>{g.rotateY(yaw);g.translate(x,0,z);return g;}));
}
// Where the Leuty tower stands in the map, for its collision.
export function leutyTowerSpot(points){
  const fp=footprint(points),hw=Math.min(fp.w,fp.d)*.95,tx=hw/2+1.8,c=Math.cos(fp.yaw),sn=Math.sin(fp.yaw);
  return [fp.cx+tx*c,fp.cz-tx*sn];
}
// Leuty Lifeguard Station: a small white house with green eaves, a red roof, windows and a door, and an open white lattice tower beside it with a
// platform and rail on top.
export function leutyStation(points){
  const fp=footprint(points),{w,d}=fp,cx=0,cz=0,parts=[],white=0xf2f0ea,red=0xa83a30,green=0x3f7a52,glass=0x56717f;
  const hw=Math.min(w,d)*.95;
  parts.push(box(hw,3,hw,cx,1.5,cz,white),box(hw+1.2,.18,hw+1.2,cx,3.05,cz,green),hipRoof(hw+1,hw+1,1.6,cx,3.1,cz,red));
  parts.push(box(1,1.9,.1,cx-hw*.2,.95,cz+hw/2+.05,0x6a4a35),box(.9,.9,.1,cx+hw*.22,1.6,cz+hw/2+.05,glass));
  parts.push(box(.1,.9,.9,cx+hw/2+.05,1.6,cz,glass),box(.1,.9,.9,cx-hw/2-.05,1.6,cz,glass),box(hw*.6,.5,.08,cx,2.6,cz+hw/2+.06,green),box(hw*.5,.35,.06,cx,2.75,cz-hw/2-.06,white));
  const tx=cx+hw/2+1.8,tz=cz;
  for(const sx of [-1,1])for(const sz of [-1,1])parts.push(cyl(.1,.14,8,tx+sx*.9,4,tz+sz*.9,white,5));
  for(let y=1;y<=7;y+=1.2)for(const sz of [-1,1])parts.push(box(1.7,.05,.05,tx,y,tz+sz*.8,white),box(.05,.05,1.7,tx+sz*.8,y,tz,white));
  // Diagonal bracing between the rungs.
  for(let y=1;y<7;y+=1.2)for(const sz of [-1,1]){const g=new THREE.BoxGeometry(.04,1.45,.04);g.rotateZ(.55*sz);g.translate(tx,y+.6,tz+.8);parts.push(colored(g,white));}
  parts.push(box(2.4,.12,2.4,tx,8.05,tz,white));
  for(const sx of [-1,1])parts.push(box(.05,.9,2.4,tx+sx*1.2,8.55,tz,white));
  parts.push(box(2.4,.9,.05,tx,8.55,tz-1.2,white),box(.9,.12,.9,tx,8.35,tz,0xb9b3a6));
  return placed(parts,fp);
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
  roads.forEach((r,i)=>{const seen=new Set();const dense=[];for(let k=1;k<r.points.length;k++){const [ax,az]=r.points[k-1],[bx,bz]=r.points[k],n=Math.max(1,Math.ceil(Math.hypot(bx-ax,bz-az)/8));for(let q=0;q<n;q++)dense.push([ax+(bx-ax)*q/n,az+(bz-az)*q/n]);}dense.push(r.points[r.points.length-1]);for(const [x,z] of dense){for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){const k=key(x+dx*cell,z+dz*cell);if(seen.has(k))continue;seen.add(k);if(!hash.has(k))hash.set(k,[]);hash.get(k).push(i);}}});
  const nearRoad=(x,z,clear)=>(hash.get(key(x,z))??[]).some(i=>{const p=roads[i].points,half=(roads[i].tags?.highway==='primary'||roads[i].tags?.highway==='secondary'?8:roads[i].tags?.boardwalk||roads[i].tags?.surface==='wood'?4.6:2.4);for(let k=1;k<p.length;k++)if(nearSegment([x,z],p[k-1],p[k])<half+clear)return true;return false;});
  const trees=[],taken=new Map(),tcell=spacing;
  const free=(x,z)=>{const cx=Math.floor(x/tcell),cz=Math.floor(z/tcell);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const t of taken.get(`${cx+a}:${cz+b}`)??[])if(Math.hypot(t.x-x,t.z-z)<spacing)return false;return true;};
  const add=(x,z)=>{
    if(x<w+6||x>e-6||z<n+6||z>s-6)return;
    if(Math.hypot(x+52,z+139)<10||Math.hypot(x+52,z+152)<8)return; // the bus stop and its portal stay in the open
    if(forbidden.some(f=>pointInPolygon([x,z],f.points)))return;
    if(nearRoad(x,z,2.4)||!free(x,z))return;
    const tree={id:trees.length+1,x,z,species:speciesTable[Math.floor(rand()*speciesTable.length)],dbh:38+rand()*34,source:'woodbine'};
    trees.push(tree);const k=`${Math.floor(x/tcell)}:${Math.floor(z/tcell)}`;if(!taken.has(k))taken.set(k,[]);taken.get(k).push(tree);
  };
  for(const park of parks){
    const xs=park.points.map(p=>p[0]),zs=park.points.map(p=>p[1]);
    const wood=['wood','scrub'].includes(park.tags?.natural),step=wood?spacing*.65:spacing;
    for(let x=Math.min(...xs);x<Math.max(...xs);x+=step)for(let z=Math.min(...zs);z<Math.max(...zs);z+=step){
      const px=x+rand()*step,pz=z+rand()*step;
      if(pointInPolygon([px,pz],park.points)&&rand()<(wood?.95:.5))add(px,pz);
    }
  }
  // Yards: a tree for every third house, a few metres off its wall.
  world.features.filter(f=>f.kind==='building'&&['house','detached','semidetached_house'].includes(f.tags?.building)).forEach((f,i)=>{
    if(i%3)return;const [x,z]=f.points[0];add(x+(rand()-.5)*14,z+(rand()-.5)*14);
  });
  return trees;
}

// The surf: a mesh of the water along the sandy shore, laid out in rows parallel to the waterline from the swash out to ~90 m. Its swells travel
// toward the beach (displaced in the vertex shader, with the matching normals), grow and steepen near it, and whiten on the crests; the colour goes
// from clear green over the sand to the lake's blue. Out past the last row the swells are zero, so it meets the flat lake without a seam.
// The real Boardwalk is about 6 m across (two lanes of strollers, plus the Waterfront Trail beside it).
const BOARDWALK_WIDTH=5.6;
const SURF_ROWS=[0,-1,-2.5,-4.5,-7,-10,-14,-19,-25,-32,-40,-50,-62,-76,-92];
export function surfGeometry(shore,lake,step=2){
  const positions=[],offsets=[],index=[],pts=shore.filter((_,i)=>i%step===0);
  if(pts.length<3)return null;
  pts.forEach((p,i)=>{
    const a=pts[Math.max(i-1,0)],b=pts[Math.min(i+1,pts.length-1)];
    let nx=-(b[1]-a[1]),nz=b[0]-a[0];const l=Math.hypot(nx,nz)||1;nx/=l;nz/=l;
    if(pointInPolygon([p[0]+nx*6,p[1]+nz*6],lake)){nx=-nx;nz=-nz;}
    // A row only exists where it lies on the lake: past a curve of the coast or over land it collapses onto the last wet row, so it can never cover land.
    let lastX=p[0],lastZ=p[1],dry=false;
    for(const off of SURF_ROWS){
      const x=p[0]+nx*off,z=p[1]+nz*off;
      if(!dry&&off<0&&!pointInPolygon([x,z],lake))dry=true;
      if(!dry){lastX=x;lastZ=z;}
      positions.push(lastX,.02,lastZ);offsets.push(off);
    }
    if(i){const r=SURF_ROWS.length,k=(i-1)*r;for(let j=0;j<r-1;j++)index.push(k+j,k+j+r,k+j+1,k+j+1,k+j+r,k+j+r+1);}
  });
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('aOff',new THREE.Float32BufferAttribute(offsets,1));
  g.setIndex(index);g.computeBoundingSphere();return g;
}
const SURF_GLSL=`
uniform float uTime;uniform vec2 uDir;
attribute float aOff;varying float vH;varying float vOff;
float swell(vec2 p,float off){
  float fade=smoothstep(-95.,-34.,off)*(1.-smoothstep(-7.,-1.2,off));
  float u=dot(p,uDir),v=dot(p,vec2(-uDir.y,uDir.x));
  float near=smoothstep(-60.,-12.,off);
  float h=.55*sin(u*.42-uTime*1.25+.7*sin(v*.05))+.35*sin(u*.83-uTime*1.7+v*.11)*(.5+.5*near)+.18*sin(u*1.9-uTime*2.3+v*.31);
  return h*fade*(.11+.17*near);
}`;
export function surfMaterial(){
  const material=new THREE.MeshPhongMaterial({color:0xffffff,specular:0x6f8796,shininess:35,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
  const uniforms={uTime:{value:0},uDir:{value:new THREE.Vector2(1,0)}};
  material.userData.uniforms=uniforms;
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader=shader.vertexShader.replace('void main() {',SURF_GLSL+'\nvoid main() {')
      .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
        float e=.6;float h0=swell(position.xz,aOff);
        float hx=swell(position.xz+vec2(e,0.),aOff),hz=swell(position.xz+vec2(0.,e),aOff);
        objectNormal=normalize(vec3(-(hx-h0)/e,1.,-(hz-h0)/e));vH=h0;vOff=aOff;`)
      .replace('#include <begin_vertex>','#include <begin_vertex>\n transformed.y+=h0+.2*smoothstep(-3.,-12.,aOff)*(1.-smoothstep(-55.,-92.,aOff));');
    shader.fragmentShader=shader.fragmentShader.replace('void main() {','varying float vH;varying float vOff;\nvoid main() {')
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 deep=vec3(.34,.52,.68),mid=vec3(.42,.60,.70),shallow=vec3(.60,.74,.74);
        vec3 col=mix(deep,mid,smoothstep(-45.,-14.,vOff));col=mix(col,shallow,smoothstep(-9.,-1.5,vOff));
        col=mix(col,vec3(1.),smoothstep(.2,.34,vH)*.3*smoothstep(-70.,-14.,vOff));
        diffuseColor.rgb*=pow(col,vec3(2.2));`);
  };
  return material;
}

export function woodbineArt(scene,world,{physicalObstacles=null,quality='balanced'}={}){
  setActiveGround(null); // the Toronto ground model must not lift this flat region's batches
  const root=new THREE.Group();root.name='woodbine:art';scene.add(root);
  const disposers=[];
  const ownTextures=[];
  // Buildings: the game's own batched generator (houses, walk-ups, apartments), the same as the streets of Toronto.
  const landmarkIds=new Set([368230403,222965063]);
  const buildingFeatures=world.features.filter(f=>f.kind==='building'&&!landmarkIds.has(f.osmId));
  try{
    const built=buildTorontoBuildings({features:world.features.filter(f=>f.kind==='path'),city:{points:[],buildingParts:[]}},buildingFeatures,quality);
    root.add(built.root);disposers.push(()=>built.dispose());
  }catch(error){console.warn('Woodbine: buildings fell back to plain boxes.',error);}
  // The two buildings every photo of the beach has: the Bathing Station and the Leuty lifeguard station.
  const landmarks=[];
  const bathing=world.features.find(f=>f.osmId===368230403),leuty=world.features.find(f=>f.osmId===222965063);
  if(bathing)landmarks.push(...bathingStation(bathing.points));
  if(leuty){landmarks.push(...leutyStation(leuty.points));const [lx,lz]=leutyTowerSpot(leuty.points);physicalObstacles?.add({id:'woodbine:leuty-tower',sector:'woodbine',kind:'prop',x:lx,z:lz,radius:1.5,height:9});}
  {
    const [bx,bz]=BUS_STOP,yaw=Math.atan2(0,1)+.2;
    const mesh=new THREE.Mesh(busShelter(bx-6,bz+2,yaw),new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));mesh.name='woodbine:bus-stop';root.add(mesh);
    const stopTexture=paint(512,(ctx,size)=>{ctx.fillStyle='#da291c';ctx.fillRect(0,0,size,size);ctx.fillStyle='#fff';ctx.font='bold 29px sans-serif';ctx.textAlign='center';ctx.fillText('TTC · WOODBINE BEACH LOOP',size/2,size/2+10);},{repeat:false});
    if(stopTexture){
      stopTexture.repeat.set(1,.16);stopTexture.offset.set(0,.42);
      const face=flip=>{const g=new THREE.PlaneGeometry(3.1,.46);if(flip)g.rotateY(Math.PI);g.translate(0,2.7,flip?-.71:-.59);g.rotateY(yaw);g.translate(bx-6,0,bz+2);return g;};
      const sign=new THREE.Mesh(mergeGeometries([face(false),face(true)]),new THREE.MeshLambertMaterial({map:stopTexture}));sign.name='woodbine:bus-stop-sign';root.add(sign);ownTextures.push(stopTexture);
    }
    physicalObstacles?.add({id:'woodbine:bus-shelter',sector:'woodbine',kind:'prop',x:bx-6,z:bz+2,radius:1.5,height:2.5});
  }
  const bsign=bathing?bathingSign(bathing.points):null;
  if(bsign){const m=new THREE.Mesh(bsign.geometry,new THREE.MeshLambertMaterial({map:bsign.texture}));m.name='woodbine:bathing-sign';root.add(m);ownTextures.push(bsign.texture);}
  if(landmarks.length){const mesh=new THREE.Mesh(mergeGeometries(landmarks),new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));mesh.name='woodbine:landmarks';mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);}
  // Boardwalk: planks across the path, a beam along each side.
  const walks=world.features.filter(f=>f.tags?.boardwalk==='yes'&&f.points.length>1);
  const planks=plankTexture();
  if(walks.length){
    const decks=mergeGeometries(walks.map(f=>faceUp(stripGeometry(f.points,BOARDWALK_WIDTH,.045,2.4))));
    const deck=new THREE.Mesh(decks,new THREE.MeshLambertMaterial({color:0xffffff,map:planks}));deck.name='woodbine:boardwalk';deck.receiveShadow=true;root.add(deck);
    ownTextures.push(planks);
  }
  // Furniture along the boardwalk, and its obstacles (benches, lamp posts, bins).
  const parts=[],obstacles=[];
  for(const f of walks){
    along(f.points,34,12).forEach(({at:[x,z],d},i)=>{
      const nx=-d[1],nz=d[0],side=i%2?1:-1,yaw=Math.atan2(-d[1],d[0]);
      const bx=x+nx*side*3.3,bz=z+nz*side*3.3;
      parts.push(box(1.7,.07,.48,bx,.46,bz,0x8a6a45,yaw),box(1.7,.4,.06,bx-nx*side*.2,.7,bz-nz*side*.2,0x8a6a45,yaw),
        box(.08,.46,.44,bx+d[0]*.7,.23,bz+d[1]*.7,0x2e3234,yaw),box(.08,.46,.44,bx-d[0]*.7,.23,bz-d[1]*.7,0x2e3234,yaw));
      const lx=x-nx*side*3.2,lz=z-nz*side*3.2;
      parts.push(cyl(.06,.08,4.4,lx,2.2,lz,0x437ca5,6),box(.55,.1,.1,lx+nx*side*.25,4.42,lz+nz*side*.25,0x437ca5,yaw),cyl(.08,.26,.28,lx+nx*side*.5,4.3,lz+nz*side*.5,0x437ca5,8),box(.22,.1,.14,lx,4.17,lz,0xfff3c8,yaw));
      obstacles.push({id:`woodbine:lamp:${obstacles.length}`,sector:'woodbine',kind:'prop',x:lx,z:lz,radius:.12,height:4.2});
      if(i%3===0){parts.push(cyl(.26,.22,.8,x+nx*side*3.4+d[0]*3,.4,z+nz*side*3.4+d[1]*3,0x3d5a45,8));}
    });
  }
  // Spec 0213: the sunflower planter of memory 23, just off the deck beside the spot.
  {
    const {at:[px,pz],yaw}=SUNFLOWER_PLANTER;
    parts.push(...sunflowerPlanter(px,pz,yaw));
    for(const lx of [-.9,0,.9])obstacles.push({id:`woodbine:planter:${lx}`,sector:'woodbine',kind:'prop',x:px+Math.cos(yaw)*lx,z:pz-Math.sin(yaw)*lx,radius:.55,height:.8});
  }
  // Lifeguard towers along the waterline (the foam band marks it), a umbrella field on the dry sand of the bowl.
  const foam=world.features.find(f=>f.kind==='sand'&&f.tags?.surface==='foam');
  const lake=world.features.find(f=>f.name==='Lake Ontario');
  const towers=[],signSpots=[];
  if(foam&&lake){
    const shore=foam.points.slice(0,Math.floor(foam.points.length/2)-1);
    // Towers spread along the beach; one is fixed at the point of the waterline nearest the arrival, so the first view has it.
    const nearest=(x,z)=>shore.reduce((best,p,i)=>Math.hypot(p[0]-x,p[1]-z)<Math.hypot(shore[best][0]-x,shore[best][1]-z)?i:best,0);
    const spots=[nearest(250,-60),...[.12,.3,.5,.7,.88].map(t=>Math.floor(shore.length*t))].filter((i,k,all)=>all.every((j,m)=>m>=k||Math.hypot(shore[i][0]-shore[j][0],shore[i][1]-shore[j][1])>60));
    for(const index of spots){
      const p=shore[index],q=shore[Math.min(shore.length-1,index+6)];
      let nx=-(q[1]-p[1]),nz=q[0]-p[0];const l=Math.hypot(nx,nz)||1;nx/=l;nz/=l;
      if(pointInPolygon([p[0]+nx*6,p[1]+nz*6],lake.points)){nx=-nx;nz=-nz;}
      const x=p[0]+nx*14,z=p[1]+nz*14;
      towers.push(lifeguardTower(x,z,Math.atan2(nx,nz)+Math.PI));signSpots.push([x-nx*1.5,z-nz*1.5,Math.atan2(-nx,-nz)]);
      obstacles.push({id:`woodbine:tower:${towers.length}`,sector:'woodbine',kind:'prop',x,z,radius:1.5,height:3.6});
    }
  }
  const rand=seeded(77),beach=world.features.find(f=>f.name==='Woodbine Beach'&&f.kind==='sand');
  const palette=[0xd24b4b,0x3f78b5,0xf2c14e,0x3f9a78,0xe8e6e0,0xe08a3c];
  const wetBands=world.features.filter(f=>f.kind==='sand'&&['shallows','foam','wet_sand'].includes(f.tags?.surface));
  const dry=p=>!(lake&&pointInPolygon(p,lake.points))&&!wetBands.some(f=>pointInPolygon(p,f.points));
  // A cluster on dry sand all around the arrival point, so the first view already has life in it.
  const umbrellas=[],near=seeded(5);
  for(let tries=0;tries<600&&umbrellas.length<6;tries++){
    const a=near()*Math.PI*2,r=9+near()*34,p=[232+Math.cos(a)*r,33+Math.sin(a)*r];
    if(dry(p)&&(!beach||pointInPolygon(p,beach.points))&&!umbrellas.some(u=>Math.hypot(u[0]-p[0],u[1]-p[1])<6))umbrellas.push(p);
  }
  if(beach){
    const xs=beach.points.map(p=>p[0]),zs=beach.points.map(p=>p[1]);
    for(let tries=0;tries<4000&&umbrellas.length<45;tries++){
      const x=Math.min(...xs)+rand()*(Math.max(...xs)-Math.min(...xs)),z=Math.min(...zs)+rand()*(Math.max(...zs)-Math.min(...zs));
      if(!pointInPolygon([x,z],beach.points))continue;
      if(world.features.some(f=>f.kind==='sand'&&['shallows','foam','wet_sand'].includes(f.tags?.surface)&&pointInPolygon([x,z],f.points)))continue;
      if(world.features.some(f=>f.kind==='sand'&&f.tags?.sport==='beachvolleyball'&&pointInPolygon([x,z],f.points)))continue;
      if(umbrellas.some(u=>Math.hypot(u[0]-x,u[1]-z)<9))continue;
      umbrellas.push([x,z]);
    }
  }
  const clear=umbrellas.filter(u=>!obstacles.some(o=>o.id.startsWith('woodbine:tower')&&Math.hypot(o.x-u[0],o.z-u[1])<4.5));
  const umbrellaGeometries=clear.map(([x,z],i)=>umbrella(x,z,palette[i%palette.length],(rand()-.5)*.25,rand()*Math.PI*2));
  const mergedProps=parts.length?mergeGeometries(parts):null;
  if(mergedProps){const mesh=new THREE.Mesh(mergedProps,new THREE.MeshLambertMaterial({vertexColors:true}));mesh.name='woodbine:furniture';mesh.castShadow=true;root.add(mesh);}
  if(towers.length){const mesh=new THREE.Mesh(mergeGeometries(towers),new THREE.MeshLambertMaterial({vertexColors:true}));mesh.name='woodbine:lifeguard-towers';mesh.castShadow=true;root.add(mesh);}
  if(umbrellaGeometries.length){const mesh=new THREE.Mesh(mergeGeometries(umbrellaGeometries),new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));mesh.name='woodbine:umbrellas';mesh.castShadow=true;root.add(mesh);}
  // The white board in front of each chair, the way it stands out of season.
  const signTexture=paint(256,(ctx,size)=>{
    ctx.fillStyle='#f4f2ec';ctx.fillRect(0,0,size,size);ctx.fillStyle='#b8382f';ctx.fillRect(0,0,size,34);
    ctx.fillStyle='#fff';ctx.font='bold 22px sans-serif';ctx.textAlign='center';ctx.fillText('WOODBINE BEACH',size/2,25);
    ctx.fillStyle='#222';ctx.font='bold 40px sans-serif';for(const [i,t] of ['NO','LIFEGUARD','ON DUTY'].entries())ctx.fillText(t,size/2,90+i*52);
  },{repeat:false});
  if(signTexture&&signSpots.length){
    const plane=(sx,sz,yaw,flip)=>{const g=new THREE.PlaneGeometry(1.4,1.4);g.translate(0,1.6,.02);if(flip)g.rotateY(Math.PI);g.rotateY(yaw);g.translate(sx,0,sz);return g;};
    const geos=signSpots.flatMap(([sx,sz,yaw])=>[plane(sx,sz,yaw,false),plane(sx,sz,yaw,true)]);
    const mesh=new THREE.Mesh(mergeGeometries(geos),new THREE.MeshLambertMaterial({map:signTexture}));mesh.name='woodbine:signs';root.add(mesh);ownTextures.push(signTexture);
  }
  for(const o of obstacles)physicalObstacles?.add(o);
  // Trees: the Handpainted Tree Pack of the streets, instanced.
  const trees=planTrees(world,{spacing:quality==='low'?12:8});
  const walkPoints=world.features.filter(f=>f.tags?.boardwalk==='yes').flatMap(f=>f.points.filter((_,i)=>i%4===0));
  const nearWalk=t=>walkPoints.some(p=>Math.hypot(p[0]-t.x,p[1]-t.z)<170);
  const species=buildSpeciesTrees(trees,{quality,far:t=>quality==='low'||!nearWalk(t),chunk:()=>'woodbine'});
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
    lakeMesh.material=new THREE.MeshPhongMaterial({color:0x4c80a8,map:wavesA,specular:0xcfe8f5,shininess:70,
      polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
    // A second pass of ripples, a hair above the first, blended on top.
    const second=lakeMesh.clone();second.material=new THREE.MeshBasicMaterial({map:wavesB,transparent:true,opacity:.35,depthWrite:false,color:0xdff2fb,
      polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
    second.position.y+=.004;second.name='woodbine:waves';scene.add(second);
    ownTextures.push(wavesA,wavesB);
  }
  const foamMesh=scene.getObjectByName('osm-sand:'+(foam?.osmId??0)+':foam');
  // The surf mesh takes over from the flat shallows and the painted swell lines.
  let surf=null;
  if(foam&&lake&&quality!=='low'){
    const half=Math.floor(foam.points.length/2)-1,geometry=surfGeometry(foam.points.slice(0,half),lake.points);
    if(geometry){
      const material=surfMaterial();surf=new THREE.Mesh(geometry,material);surf.name='woodbine:surf';surf.frustumCulled=false;scene.add(surf);
      for(const o of scene.children)if(/^osm-sand:\d+:(shallows|swell)$/.test(o.name??''))o.visible=false;
    }
  }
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
      if(surf){const u=surf.material.userData.uniforms;u.uTime.value=clock;u.uDir.value.set(inland[0],inland[1]);}
      if(wavesA){wavesA.offset.set(clock*.010,clock*.004);wavesB.offset.set(-clock*.006,clock*.009);}
      const surge=Math.sin(clock*.55);
      if(foamMesh){foamMesh.material.opacity=.7+.25*Math.sin(clock*.9);const m=1.1*surge;foamMesh.position.set(inland[0]*m,foamMesh.position.y,inland[1]*m);}
      swells.forEach((mesh,i)=>{const m=2.4*Math.sin(clock*.4+i*2.3);mesh.position.set(inland[0]*m,mesh.position.y,inland[1]*m);});
    },
    dispose(){
      disposed=true;if(surf){surf.geometry.dispose();surf.material.dispose();surf.removeFromParent();}lease?.release?.();species.dispose();for(const d of disposers)d();for(const t of ownTextures)t.dispose();root.removeFromParent();
    },
  };
}
