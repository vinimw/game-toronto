import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {pointInPolygon,seeded} from './geo.js';
import {createMesher,KIND,compose} from './dressing-mesher.js';
import {createDressingResources} from './entrance-dressing.js';
import {cellSectors} from './park-boardwalks.js';
import {createReedGeometry} from './water-edge.js';
import {drapeSurfaceUniform} from './terrain-surface-drape.js';

// OSM areas that were not drawn at all: play areas, dog runs, rinks, flower beds, scrub, wetland
// and beaches. Each gets a ground patch draped on the terrain plus small props in the same
// hand-painted style as the rest of the park. Equipment is decoration: it adds no collision.
export const areaSectors=world=>cellSectors('high-park:areas:',(world.areas??[]).map(area=>({...area})));

const ground={playground:0xb39d72,flowerbed:0x6a5238,ice_rink:0xdce8ee,beach:0xdccb9d,wetland:0x7a8a50,scrub:0x82924f,dog_park:0x93a567};
const turf=new THREE.Color(0x93a567);
// A plant is a rosette of curved, tapering leaves around a stem; the bloom is a closed lathe cup with
// a pinched tip. Both are sculpted volumes (not flat decals) and share one geometry across the whole park.
function plantFoliage(){
  const parts=[];
  for(let k=0;k<6;k++){
    const angle=k*1.047+.3,dx=Math.cos(angle),dz=Math.sin(angle),rows=[];
    for(let j=0;j<=4;j++){
      const t=j/4,reach=.05+.3*t,y=.04+.36*Math.sin(t*1.45)*(1-.35*t*t),w=.075*Math.sin(Math.PI*Math.min(1,t*1.12))**.7;
      rows.push([[dx*reach-dz*w,y,dz*reach+dx*w],[dx*reach,y+.03*Math.sin(t*3),dz*reach],[dx*reach+dz*w,y,dz*reach-dx*w]]);
    }
    const v=[];
    for(let j=1;j<=4;j++)for(let i=0;i<2;i++){const a=rows[j-1],b=rows[j];v.push(...a[i],...b[i],...a[i+1],...a[i+1],...b[i],...b[i+1]);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));parts.push(g);
  }
  parts.push(new THREE.CylinderGeometry(.012,.018,.5,5).translate(0,.25,0));
  const merged=mergeGeometries(parts.map(g=>{const flat=g.index?g.toNonIndexed():g;flat.deleteAttribute('normal');flat.deleteAttribute('uv');return flat;}));parts.forEach(g=>g.dispose());
  merged.computeVertexNormals();return merged;
}
function tulipCup(){
  const profile=[[0,0],[.045,.012],[.085,.07],[.09,.13],[.065,.19],[.03,.225],[0,.24]].map(([x,y])=>new THREE.Vector2(x,y));
  return new THREE.LatheGeometry(profile,7).translate(0,.5,0);
}
const wood=[0x9a7448,0x8d6a41,0xa37d50],paint=[0xd9694f,0x4f8fb5,0xe0b84a,0x5f9a5c];
const unit=new THREE.BoxGeometry(1,1,1);
const centroidOf=points=>{const ring=points.slice(0,-1);return [ring.reduce((n,p)=>n+p[0],0)/ring.length,ring.reduce((n,p)=>n+p[1],0)/ring.length];};
const areaOf=points=>Math.abs(points.reduce((sum,p,i)=>{const q=points[(i+1)%points.length];return sum+p[0]*q[1]-q[0]*p[1];},0))/2;
const insideBy=(points,point,margin)=>pointInPolygon(point,points)&&points.every((p,i)=>i===0||Math.hypot(p[0]-point[0],p[1]-point[1])>margin||true)&&
  points.slice(1).every((b,i)=>distanceToSegment(point,points[i],b)>=margin);
function distanceToSegment([x,z],[ax,az],[bx,bz]){
  const dx=bx-ax,dz=bz-az,n=dx*dx+dz*dz,t=n?Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/n)):0;
  return Math.hypot(x-ax-t*dx,z-az-t*dz);
}

function patch(points,terrain,color,lift,random,feather=true){
  const contour=points.slice(0,-1).map(([x,z])=>new THREE.Vector2(x,z));
  const faces=THREE.ShapeUtils.triangulateShape(contour,[]),vertices=[];
  for(const [a,b,c] of faces){
    const A=contour[a],B=contour[b],C=contour[c],up=(B.y-A.y)*(C.x-A.x)-(B.x-A.x)*(C.y-A.y)>0;
    for(const k of up?[a,b,c]:[a,c,b])vertices.push(contour[k].x,lift,contour[k].y);
  }
  const {positions}=drapeSurfaceUniform(vertices,terrain,.12,3),colors=new Float32Array(positions.length),tint=new THREE.Color(),base=new THREE.Color(color);
  const phase=[random()*9,random()*9];
  for(let i=0;i<positions.length;i+=3){
    const n=.5+.25*Math.sin(positions[i]*.31+phase[0])*Math.sin(positions[i+2]*.27+phase[1])+.25*Math.sin((positions[i]+positions[i+2])*.17);
    tint.copy(base).multiplyScalar(.92+.16*n);
    // The patch melts into the meadow over its last metre and a half instead of ending in a hard line.
    let edge=Infinity;
    for(let k=1;k<points.length;k++)edge=Math.min(edge,distanceToSegment([positions[i],positions[i+2]],points[k-1],points[k]));
    if(feather)tint.lerp(turf,.85*(1-THREE.MathUtils.smoothstep(edge,0,1.6)));
    tint.toArray(colors,i);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  return geometry;
}

// Playground pieces, all in local metres around the origin, +x forward.
const equipment={
  tower(m,base,tone){
    for(const [x,z] of [[-.9,-.9],[.9,-.9],[.9,.9],[-.9,.9]])m.add(unit,compose(base,[x,1.05,z],[0,0,0],[.14,2.1,.14]),wood[0],{kind:KIND.wood});
    m.add(unit,compose(base,[0,1.1,0],[0,0,0],[2,.1,2]),wood[1],{kind:KIND.wood});
    m.add(unit,compose(base,[0,2.35,0],[0,0,0],[2.5,.1,2.5]),paint[tone%paint.length],{kind:KIND.cloth});
    for(const z of [-.9,.9])m.add(unit,compose(base,[0,1.6,z],[0,0,0],[1.8,.5,.06]),wood[2],{kind:KIND.wood});
    // Slide: a tilted ramp with low sides, leaving the +x face.
    m.add(unit,compose(base,[2.1,.62,0],[0,0,-.58],[2.4,.06,.8]),0xb8c2c8,{kind:KIND.iron});
    for(const z of [-.4,.4])m.add(unit,compose(base,[2.1,.74,z],[0,0,-.58],[2.4,.14,.05]),paint[(tone+1)%paint.length],{kind:KIND.iron});
  },
  swings(m,base,tone){
    for(const x of [-1.5,1.5])m.add(unit,compose(base,[x,1.2,-.5],[.3,0,0],[.12,2.5,.12]),0x6b6f73,{kind:KIND.iron}),
      m.add(unit,compose(base,[x,1.2,.5],[-.3,0,0],[.12,2.5,.12]),0x6b6f73,{kind:KIND.iron});
    m.add(unit,compose(base,[0,2.35,0],[0,0,0],[3.4,.12,.12]),0x6b6f73,{kind:KIND.iron});
    for(const x of [-.6,.6]){
      for(const z of [-.2,.2])m.add(unit,compose(base,[x,1.4,z],[0,0,0],[.02,1.9,.02]),0x44484b,{kind:KIND.iron});
      m.add(unit,compose(base,[x,.45,0],[0,0,0],[.5,.05,.2]),paint[(tone+x>0?1:0)%paint.length],{kind:KIND.cloth});
    }
  },
  seesaw(m,base,tone){
    m.add(unit,compose(base,[0,.3,0],[0,0,0],[.2,.6,.5]),0x6b6f73,{kind:KIND.iron});
    m.add(unit,compose(base,[0,.62,0],[0,0,.14],[2.6,.08,.3]),paint[tone%paint.length],{kind:KIND.wood});
  },
  sandbox(m,base){
    m.add(unit,compose(base,[0,.14,0],[0,0,0],[2.2,.16,2.2]),wood[0],{kind:KIND.wood});
    m.add(unit,compose(base,[0,.17,0],[0,0,0],[1.9,.12,1.9]),0xe0cf9c,{kind:KIND.stone});
  },
};
const pieces=['tower','swings','seesaw','sandbox','tower','swings'];

// Fence runs (posts every ~2.8 m, two rails) around dog runs and rink boards.
function fence(m,points,terrain,{height,color,gap}){
  for(let i=1;i<points.length;i++){
    const [ax,az]=points[i-1],[bx,bz]=points[i],length=Math.hypot(bx-ax,bz-az),steps=Math.max(1,Math.ceil(length/2.8));
    if(length<1e-6)continue;
    const yaw=Math.atan2(-(bz-az),bx-ax);
    for(let s=0;s<=steps;s++){
      const t=s/steps,x=ax+(bx-ax)*t,z=az+(bz-az)*t,y=terrain.at(x,z);
      m.add(unit,compose(new THREE.Matrix4(),[x,y+height/2,z],[0,0,0],[.09,height,.09]),color,{kind:KIND.wood});
      if(s<steps&&!(gap&&gap(x,z))){
        const x2=ax+(bx-ax)*(s+1)/steps,z2=az+(bz-az)*(s+1)/steps,y2=terrain.at(x2,z2),pitch=Math.atan2(y2-y,length/steps);
        for(const h of [.45,height-.1])m.add(unit,compose(new THREE.Matrix4(),[(x+x2)/2,(y+y2)/2+h,(z+z2)/2],[0,yaw,-pitch],[length/steps,.06,.05]),color,{kind:KIND.wood});
      }
    }
  }
}

export function buildAreas(world,sector){
  const terrain=world.terrain,resources=createDressingResources(),root=new THREE.Group(),mesher=createMesher();
  resources.sign.map.dispose();resources.sign.dispose();resources.all.delete(resources.sign.map);resources.all.delete(resources.sign);
  root.name=sector.id;
  const [west,north,east,south]=sector.bounds,mine=([x,z])=>x>=west&&x<east&&z>=north&&z<south;
  const patches=[],blooms=[],mounds=[],tufts=[],shrubs=[];
  for(const area of sector.features){
    const random=seeded(Math.abs(area.osmId)%2147483000+3),points=area.points,size=areaOf(points),centre=centroidOf(points);
    if(!mine(centre))continue; // an area belongs to the cell of its centre, so it is built once
    if(area.type!=='dog_park'||size<4000)patches.push(patch(points,terrain,ground[area.type],area.type==='ice_rink'?.1:.07,random,area.type!=='ice_rink'&&area.type!=='flowerbed'));
    const around=(count,margin,make)=>{
      for(let tries=0;tries<count*12&&count>0;tries++){
        const x=centre[0]+(random()-.5)*Math.sqrt(size)*1.6,z=centre[1]+(random()-.5)*Math.sqrt(size)*1.6;
        if(insideBy(points,[x,z],margin)){make(x,z);count--;}
      }
    };
    if(area.type==='flowerbed'){
      for(let k=1;k<points.length;k++){
        // low stone curb around the bed
        const [ax,az]=points[k-1],[bx,bz]=points[k],length=Math.hypot(bx-ax,bz-az);
        if(length<.05)continue;
        const ya=terrain.at(ax,az),yb=terrain.at(bx,bz);
        mesher.add(unit,compose(new THREE.Matrix4(),[(ax+bx)/2,(ya+yb)/2+.07,(az+bz)/2],[0,Math.atan2(-(bz-az),bx-ax),-Math.atan2(yb-ya,length)],[length+.05,.16,.16]),0xb7b1a2,{kind:KIND.stone});
      }
      const tints=[0xe5667a,0xf2c14e,0xf5f0e6,0xb985d9,0xf08a4b];
      around(THREE.MathUtils.clamp(Math.round(size*3.5),14,60),.12,(x,z)=>{
        const y=terrain.at(x,z);
        mounds.push([x,y+.02,z,.6+random()*.5,random()*6.28]);blooms.push([x,y+.02,z,mounds[mounds.length-1][3],mounds[mounds.length-1][4],tints[Math.floor(random()*tints.length)]]);
      });
    }else if(area.type==='playground'){
      let n=0;
      around(Math.max(1,Math.min(5,Math.round(size/220))),2.6,(x,z)=>{
        const base=new THREE.Matrix4().compose(new THREE.Vector3(x,terrain.at(x,z)+.05,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,random()*Math.PI*2,0)),new THREE.Vector3(1,1,1));
        equipment[pieces[n%pieces.length]](mesher,base,n++);
      });
    }else if(area.type==='dog_park'&&size<4000){
      fence(mesher,points,terrain,{height:1.15,color:wood[1]});
    }else if(area.type==='ice_rink'){
      fence(mesher,points,terrain,{height:.5,color:0xe9e4d8});
    }else if(area.type==='wetland'){
      around(Math.min(160,Math.round(size/22)),.4,(x,z)=>tufts.push([x,terrain.at(x,z),z,.6+random()*.8,random()*6.28]));
    }else if(area.type==='scrub'){
      around(Math.min(90,Math.round(size/22)),.5,(x,z)=>shrubs.push([x,terrain.at(x,z)+.15,z,.45+random()*.55,random()*6.28]));
    }
  }
  const standard=geometry=>new THREE.MeshStandardMaterial({roughness:.95,side:THREE.DoubleSide});
  if(patches.length){
    const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
    const mesh=new THREE.Mesh(mergeGeometries(patches),material);patches.forEach(g=>g.dispose());
    mesh.name='area-ground';mesh.receiveShadow=true;mesh.renderOrder=1;root.add(mesh);resources.extra=[material];
  }
  const props=mesher.build();
  if(props){const mesh=new THREE.Mesh(props,resources.props);mesh.name='area-props';mesh.castShadow=false;mesh.receiveShadow=true;root.add(mesh);}
  const dummy=new THREE.Object3D(),tint=new THREE.Color(),extra=resources.extra??(resources.extra=[]);
  const instanced=(name,geometry,list,place,colour)=>{
    if(!list.length)return;
    const material=standard();extra.push(material);
    const mesh=new THREE.InstancedMesh(geometry,material,list.length);
    list.forEach((item,i)=>{place(item);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,tint.setHex(colour(item,i)));});
    mesh.name=name;mesh.receiveShadow=true;root.add(mesh);
  };
  const place=([x,y,z,r,yaw])=>{dummy.position.set(x,y,z);dummy.scale.setScalar(r);dummy.rotation.set(0,yaw??0,0);};
  instanced('flower-leaves',plantFoliage(),mounds,place,(_,i)=>[0x4f8a3b,0x5e9a45,0x468032][i%3]);
  instanced('flower-heads',tulipCup(),blooms,place,item=>item[5]);
  instanced('wetland-reeds',createReedGeometry(),tufts,([x,y,z,s,yaw])=>{dummy.position.set(x,y,z);dummy.scale.set(s,s*1.5,s);dummy.rotation.set(0,yaw,0);},(_,i)=>[0x6b7d45,0x7f8f4e,0x5d7340][i%3]);
  instanced('scrub',new THREE.IcosahedronGeometry(1,1),shrubs,([x,y,z,s,yaw])=>{dummy.position.set(x,y,z);dummy.scale.set(s,s*.7,s);dummy.rotation.set(0,yaw,0);},(_,i)=>[0x5d7a3e,0x6e8a46,0x516e38,0x7a8f4c][i%4]);
  const triangles=root.children.reduce((n,mesh)=>n+((mesh.geometry.index?.count??mesh.geometry.attributes.position.count)/3)*(mesh.count??1),0);
  return {root,resources,materials:extra,triangles};
}
