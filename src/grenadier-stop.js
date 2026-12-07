import {buildingPlacement} from './building-grounding.js';
import * as THREE from 'three';

export const cafeWay=125699284;
export const stopBounds=[-111,739,-55,799];
// Stop 5 serves the café. The precise parked pose is illustrative.
const stop=[-82,793.9], yaw=Math.atan2(8.25,1.43);

function palette(colors){
  return Object.fromEntries(Object.entries(colors).map(([key,color])=>
    [key,new THREE.MeshStandardMaterial({color,roughness:.78})]));
}

function box(root,material,size,position){
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(...size),material);
  mesh.position.set(...position);root.add(mesh);
  return mesh;
}
function cylinder(root,material,radius,length,position,rotation,segments=12){
  const mesh=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,length,segments),material);
  mesh.position.set(...position);mesh.rotation.set(...rotation);root.add(mesh);
  return mesh;
}

function brickTexture(){
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#c6b7a2';ctx.fillRect(0,0,256,128);
  for(let row=0;row<6;row++)for(let col=0;col<5;col++){
    const offset=row%2?26:0,x=col*52-offset+2,y=row*21+2;
    const tone=(row*17+col*29)%5;
    ctx.fillStyle=['#8c5646','#965e4c','#a36a52','#885343','#a16a54'][tone];
    ctx.fillRect(x,y,48,17);
  }
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  map.wrapS=map.wrapT=THREE.RepeatWrapping;map.repeat.set(2.5,1.3);map.anisotropy=4;
  return map;
}

function signTexture(){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#324c43';ctx.fillRect(0,0,512,128);
  ctx.strokeStyle='#d1b782';ctx.lineWidth=5;ctx.strokeRect(8,8,496,112);
  ctx.fillStyle='#f3e8d2';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='bold 43px Georgia,serif';ctx.fillText('GRENADIER CAFÉ',256,66);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;return texture;
}

export function trainFootprints(world){
  const result=[];
  for(const offset of [0,-4.25,-8.5]){
    const points=[[-1,-1.95],[1,-1.95],[1,1.95],[-1,1.95]].map(([x,z])=>[
      stop[0]+x*Math.cos(yaw)+(z+offset)*Math.sin(yaw),
      stop[1]-x*Math.sin(yaw)+(z+offset)*Math.cos(yaw),
    ]);
    const floor=Math.min(...points.map(p=>world.terrain.at(...p)));
    result.push({id:'trackless-train:'+offset,kind:'building',points,minHeight:floor,height:floor+2.95});
  }
  return result;
}

export const cafeApronMaps=['concrete_pavement-Diffuse.jpg','concrete_pavement-nor_gl.jpg','concrete_pavement-arm.jpg'];

export function buildGrenadierStop(world,quality,apronMaps=[]){
  const root=new THREE.Group();
  root.name='high-park:grenadier-stop';
  const m=palette({red:0xa4292b,cream:0xeee4ce,dark:0x29282b,brass:0xc49b54,
    roof:0x45514e,trim:0xe7dcc4,glass:0x344749,wood:0x75634d,light:0xffdc91});
  const train=new THREE.Group();train.rotation.y=yaw;
  train.position.set(stop[0],world.terrain.at(...stop),stop[1]);root.add(train);
  const detail=quality==='high',sides=detail?14:quality==='low'?7:10;
  for(const offset of [0,-4.25,-8.5]){
    const car=new THREE.Group();car.position.z=offset;
    const axis=new THREE.Vector3(0,0,offset).applyAxisAngle(new THREE.Vector3(0,1,0),yaw);
    car.position.y=world.terrain.at(stop[0]+axis.x,stop[1]+axis.z)-train.position.y;
    train.add(car);
    box(car,m.red,[1.92,.29,3.82],[0,.62,0]);
    box(car,m.dark,[.17,.13,.56],[0,.55,-2.05]);
    for(const x of [-.96,.96])box(car,m.cream,[.028,.065,3.5],[x,.71,0]);
    for(const x of [-.88,.88])for(const z of [-1.22,1.19]){
      cylinder(car,m.dark,.4,.22,[x,.43,z],[0,0,Math.PI/2],sides);
      cylinder(car,m.brass,.20,.235,[x,.43,z],[0,0,Math.PI/2],sides);
    }
    if(offset===0){
      cylinder(car,m.red,.59,2.05,[0,1.42,.63],[Math.PI/2,0,0],sides);
      cylinder(car,m.dark,.5,.07,[0,1.42,1.69],[Math.PI/2,0,0],sides);
      cylinder(car,m.brass,.23,.16,[0,1.93,1.63],[Math.PI/2,0,0],sides);
      cylinder(car,m.light,.165,.023,[0,1.93,1.72],[Math.PI/2,0,0],sides);
      box(car,m.dark,[1.78,.22,.16],[0,.47,1.91]);
      cylinder(car,m.dark,.15,.73,[0,2.07,1.07],[0,0,0],sides);
      cylinder(car,m.brass,.17,.09,[0,2.49,1.07],[0,0,0],sides);
      box(car,m.red,[1.68,.62,1.25],[0,1.03,-1.18]);
      box(car,m.cream,[1.85,.12,1.48],[0,2.62,-1.15]);
      for(const x of [-.78,.78])for(const z of [-1.69,-.61])box(car,m.red,[.075,1.25,.075],[x,1.97,z]);
    }else{
      box(car,m.cream,[2.05,.13,3.98],[0,2.39,0]);
      for(const x of [-.87,.87]){
        box(car,m.red,[.07,.42,3.7],[x,.95,0]);
        box(car,m.cream,[.085,.06,3.77],[x,1.17,0]);
        for(const z of [-1.73,0,1.73])box(car,m.cream,[.06,1.42,.06],[x,1.63,z]);
      }
      for(const z of [-1.22,-.41,.41,1.22]){
        box(car,m.wood,[1.53,.09,.34],[0,1.02,z]);
        if(detail)box(car,m.wood,[1.53,.31,.07],[0,1.22,z-.16]);
      }
    }
  }
  const cafe=world.features.find(f=>f.osmId===cafeWay);
  if(cafe){
    const exterior=new THREE.Group();
    exterior.name='grenadier-cafe-exterior';
    root.add(exterior);
    exterior.userData.entrances=[];
    const ring=cafe.points.slice(0,-1),floor=buildingPlacement(world,cafe).floor;
    const outline=ring.map(([x,z])=>new THREE.Vector2(x,z));
    const center=ring.reduce(([x,z],p)=>[x+p[0]/ring.length,z+p[1]/ring.length],[0,0]);
    const masonry=brickTexture();
    const brick=new THREE.MeshStandardMaterial({map:masonry,roughness:.91,metalness:0,side:THREE.DoubleSide});
    for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
      if(length<1.2)continue;
      const midpoint=[(a[0]+b[0])/2,(a[1]+b[1])/2],outward=new THREE.Vector2(midpoint[0]-center[0],midpoint[1]-center[1]).normalize();
      const panel=new THREE.Mesh(new THREE.BoxGeometry(length,3.37,.07),brick);
      panel.position.set(midpoint[0]+outward.x*.045,floor+1.82,midpoint[1]+outward.y*.045);
      panel.rotation.y=-Math.atan2(dz,dx);exterior.add(panel);
    }
    const roof=[];
    for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length];
      const eave=p=>[p[0],floor+3.55,p[1]];
      const ridge=p=>[THREE.MathUtils.lerp(p[0],center[0],.55),floor+6.25,THREE.MathUtils.lerp(p[1],center[1],.83)];
      roof.push(...eave(a),...eave(b),...ridge(a),...eave(b),...ridge(b),...ridge(a));
    }
    for(const face of THREE.ShapeUtils.triangulateShape(outline,[]))
      for(const i of face){
        const [x,z]=ring[i];roof.push(THREE.MathUtils.lerp(x,center[0],.55),floor+6.25,THREE.MathUtils.lerp(z,center[1],.83));
      }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(roof,3));geo.computeVertexNormals();
    m.roof.side=THREE.DoubleSide;exterior.add(new THREE.Mesh(geo,m.roof));
    for(const [facade,[a,b]] of [[ring[0],ring[1]],[ring[3],ring[5]]].entries()){
      const angle=-Math.atan2(b[1]-a[1],b[0]-a[0]);
      for(const t of [.22,.5,.78]){
        const x=THREE.MathUtils.lerp(a[0],b[0],t),z=THREE.MathUtils.lerp(a[1],b[1],t);
        // The western panel was an invented entrance on a plain footprint.
        const door=facade===1&&t===.5;
        const dim=door?[1.95,2.35]:[2.34,1.65],y=floor+(door?1.36:2.05);
        if(door){
          const sign=Math.sign((x-center[0])*(-Math.sin(angle))+(z-center[1])*Math.cos(angle));
          exterior.userData.entrances.push({id:'south-exterior',role:'exterior-only',source:'stylized',transitable:false,threshold:[x,y-dim[1]/2,z+.07],
            approach:[x-Math.sin(angle)*sign*2,0,z+Math.cos(angle)*sign*2]});
        }
        const window=box(exterior,m.trim,[...dim,.19],[x,y,z+.07]);window.rotation.y=angle;
        if(door){
          const leaf=box(exterior,m.wood,[dim[0]-.18,dim[1]-.17,.09],[x,y,z+.19]);leaf.rotation.y=angle;
          const pane=box(exterior,m.glass,[dim[0]-.32,.74,.035],[x,y+.50,z+.25]);pane.rotation.y=angle;
          const handle=cylinder(exterior,m.brass,.045,.12,[x+Math.cos(angle)*.43,y-.05,z+Math.sin(angle)*.43],[Math.PI/2,0,angle],8);
          handle.rotation.z=Math.PI/2;
          const canopy=box(exterior,m.roof,[2.65,.12,1.18],[x,y+1.48,z+.82]);canopy.rotation.y=angle;
          for(const side of [-1,1]){
            const column=box(exterior,m.trim,[.09,1.42,.09],[x+side*1.05,y+.70,z+.90]);column.rotation.y=angle;
          }
        }else{
          const glass=box(exterior,m.glass,[dim[0]-.22,dim[1]-.23,.07],[x,y,z+.17]);glass.rotation.y=angle;
          const mullion=box(exterior,m.trim,[.067,dim[1]-.10,.07],[x,y,z+.21]);mullion.rotation.y=angle;
        }
        if(facade===0&&t===.5){
          const plaque=new THREE.Mesh(new THREE.PlaneGeometry(3.7,.74),new THREE.MeshStandardMaterial({map:signTexture(),roughness:.82,side:THREE.DoubleSide}));
          plaque.position.set(x,floor+3.12,z+.13);plaque.rotation.y=angle;exterior.add(plaque);
        }
      }
    }
    const [entrance]=exterior.userData.entrances;
    if(entrance)addCafeApron(root,world.terrain,entrance,apronMaps);
  }
  return root;
}

function addCafeApron(root,terrain,{threshold,approach},[map,normalMap,arm]){
  const [x,,z]=threshold;
  const dx=(approach[0]-x)/2,dz=(approach[2]-z)/2;
  const positions=[],uv=[];
  for(let row=0;row<9;row++)for(let col=0;col<8;col++){
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
      const along=.16+(row+v)*.47,cross=(col+u-4)*.32;
      const width=along<2.6?1:1-(along-2.6)*.30;
      const px=x+dx*along-dz*cross*width,pz=z+dz*along+dx*cross*width;
      positions.push(px,terrain.at(px,pz)+.027,pz);
      uv.push(cross*.7,along*.7);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.computeVertexNormals();
  const apron=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({
    color:map?0xc5baa6:0x9a9180,map:map??null,normalMap:normalMap??null,roughnessMap:arm??null,
    aoMap:arm??null,roughness:.91,side:THREE.DoubleSide,
  }));
  apron.name='grenadier-cafe-apron';
  root.add(apron);
}
