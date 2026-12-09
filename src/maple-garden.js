import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {nearSegment,pointInPolygon,seeded} from './geo.js';

export const mapleWay=251569209;
export const mapleSector='high-park:maple-leaf-garden';
export const mapleBounds=[-166,992,-111,1051];

function drapedSurface(world,ring,holes,offset){
  const loops=[ring,...holes];
  const faces=THREE.ShapeUtils.triangulateShape(
    ring.map(([x,z])=>new THREE.Vector2(x,z)),
    holes.map(hole=>hole.map(([x,z])=>new THREE.Vector2(x,z))),
  );
  const points=loops.flat(),positions=[];
  function triangle(a,b,c){
    const corners=[a,b,c];
    const squared=corners.map((p,i)=>{
      const q=corners[(i+1)%3];
      return (p[0]-q[0])**2+(p[1]-q[1])**2;
    });
    const longest=squared.indexOf(Math.max(...squared));
    if(squared[longest]>1.35**2){
      const p=corners[longest],q=corners[(longest+1)%3],r=corners[(longest+2)%3];
      const mid=[(p[0]+q[0])/2,(p[1]+q[1])/2];
      triangle(p,mid,r);triangle(mid,q,r);
      return;
    }
    for(const [x,z] of corners)positions.push(x,world.terrain.at(x,z)+offset,z);
  }
  for(const [a,b,c] of faces)triangle(points[c],points[b],points[a]);
  return positions;
}

export function mapleGardenBase(world,feature){
  const positions=drapedSurface(world,feature.points.slice(0,-1),[],.057),colors=[],tint=new THREE.Color();
  for(let i=0;i<positions.length;i+=3){
    const x=positions[i],z=positions[i+2];
    tint.setHex(0x843c37).multiplyScalar(.93+.07*Math.sin(x*2.4+z*.73)+.05*Math.sin(z*3.6-x));
    colors.push(...tint.toArray());
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geometry.computeVertexNormals();
  return new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({
    vertexColors:true,roughness:.96,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,
  }));
}

export function buildMapleGarden(world,feature,quality){
  const root=new THREE.Group(),random=seeded(mapleWay);
  root.name=mapleSector;
  const ring=feature.points.slice(0,-1);
  const height=(x,z)=>world.terrain.at(x,z);
  const bedHeight=.085;
  const top=drapedSurface(world,ring,[],bedHeight),edge=[];
  for(let i=0;i<ring.length;i++){
    const [x,z]=ring[i],[u,v]=ring[(i+1)%ring.length];
    const a=[x,height(x,z)+.025,z],b=[u,height(u,v)+.025,v];
    const c=[x,height(x,z)+bedHeight,z],d=[u,height(u,v)+bedHeight,v];
    edge.push(...a,...b,...c,...b,...d,...c);
  }
  const coverage={value:0};
  function material(color){
    const result=new THREE.MeshStandardMaterial({color,roughness:.91,side:THREE.DoubleSide});
    result.onBeforeCompile=shader=>{
      shader.uniforms.gardenCoverage=coverage;
      shader.fragmentShader='uniform float gardenCoverage;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>',
        '#include <alphatest_fragment>\nif(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>=gardenCoverage)discard;');
    };
    return result;
  }
  function geometry(values){
    const mesh=new THREE.BufferGeometry();
    mesh.setAttribute('position',new THREE.Float32BufferAttribute(values,3));
    mesh.computeVertexNormals();
    return mesh;
  }
  root.add(new THREE.Mesh(geometry(top),material(0x793835)),new THREE.Mesh(geometry(edge),material(0x74664d)));
  const samples=[];
  const step=quality==='high'?.25:quality==='balanced'?.38:.61;
  for(let z=1014;z<1030;z+=step)for(let x=-147;x<-132;x+=step){
    const point=[x+random()*step,z+random()*step];
    if(!pointInPolygon(point,ring)||ring.some((a,i)=>nearSegment(point,a,ring[(i+1)%ring.length])<.22))continue;
    if(random()<.11)continue;
    samples.push(point);
  }
  // Narrow, folded leaves rise around an upright stem.
  const leaf=[];
  for(let k=0;k<3;k++){
    const angle=k*2.399,x=Math.cos(angle),z=Math.sin(angle);
    const blade=[];
    for(let j=0;j<=4;j++){
      const t=j/4,reach=.18*t*t,y=.29*t+.032*Math.sin(t*Math.PI);
      const width=.038*Math.sin(Math.PI*t)**.8;
      blade.push([[x*reach-z*width,y,z*reach+x*width],[x*reach,y+.014,z*reach],
        [x*reach+z*width,y,z*reach-x*width]]);
      if(j)for(let i=0;i<2;i++){
        const a=blade[j-1],b=blade[j];
        leaf.push(...a[i],...b[i],...a[i+1],...a[i+1],...b[i],...b[i+1]);
      }
    }
  }
  const batch=new THREE.InstancedMesh(geometry(leaf),material(0xffffff),samples.length);
  const bloomSamples=samples.filter(()=>random()<.72);
  const petals=new THREE.LatheGeometry([[0,0],[.029,.009],[.045,.038],[.043,.083],[.031,.105]]
    .map(([x,y])=>new THREE.Vector2(x,y)),quality==='high'?7:6).translate(0,.34,0);
  const stem=new THREE.CylinderGeometry(.004,.005,.35,4,1,true).translate(0,.175,0);
  const flowerGeometry=mergeGeometries([stem,petals],true);
  stem.dispose();petals.dispose();
  const blooms=new THREE.InstancedMesh(flowerGeometry,[material(0x567140),material(0xffffff)],bloomSamples.length);
  const tint=new THREE.Color(),pose=new THREE.Object3D();
  const palette=[0x59773f,0x527044,0x66894a];
  samples.forEach(([x,z],index)=>{
    pose.position.set(x,height(x,z)+bedHeight,z);
    pose.rotation.y=random()*Math.PI*2;
    pose.scale.setScalar(.71+random()*.56);pose.updateMatrix();
    batch.setMatrixAt(index,pose.matrix);
    batch.setColorAt(index,tint.setHex(palette[index%palette.length]));
  });
  bloomSamples.forEach(([x,z],index)=>{
    pose.position.set(x,height(x,z)+bedHeight,z);
    pose.rotation.y=random()*6.28;pose.scale.setScalar(.85+random()*.3);pose.updateMatrix();
    blooms.setMatrixAt(index,pose.matrix);
    blooms.setColorAt(index,tint.setHex([0xb94043,0xa52f3d,0xdc5851,0x8b293a,0xcb4740,0xe48579][index%6]));
  });
  root.add(blooms);
  const center=[-139.2,1021.95];
  const apronRing=Array.from({length:72},(_,i)=>{
    const angle=i*Math.PI/36;
    return [center[0]+Math.cos(angle)*9,center[1]+Math.sin(angle)*9];
  });
  const apron=drapedSurface(world,apronRing,[ring],.036),apronColors=[],paving=new THREE.Color();
  for(let i=0;i<apron.length;i+=3){
    const x=apron[i],z=apron[i+2],r=Math.hypot(x-center[0],z-center[1]);
    // Flagstones: each ~1.3 m cell gets its own warm or cool grey; the rim darkens into a worn edge.
    const cell=Math.sin(Math.floor(x/1.3)*12.9898+Math.floor(z/1.3)*78.233)*43758.5453,tone=cell-Math.floor(cell);
    paving.setHex(0xd0ccbd).lerp(new THREE.Color(tone<.5?0xbdb8a8:0xdad5c6),.55*Math.abs(tone-.5)*2+.1);
    paving.lerp(new THREE.Color(0x9b9684),THREE.MathUtils.smoothstep(r,8.2,9)*.55);
    apronColors.push(...paving.toArray());
  }
  const apronGeometry=geometry(apron);
  apronGeometry.setAttribute('color',new THREE.Float32BufferAttribute(apronColors,3));
  const concrete=material(0xffffff);
  concrete.vertexColors=true;concrete.polygonOffset=true;concrete.polygonOffsetFactor=-2;
  root.add(new THREE.Mesh(apronGeometry,concrete));
  // A low stone curb frames the bed so its edge reads as a built border instead of a flat decal.
  const curb=[],curbTop=.2,curbWidth=.2;
  for(let i=0;i<ring.length;i++){
    const [x,z]=ring[i],[u,v]=ring[(i+1)%ring.length],dx=u-x,dz=v-z,length=Math.hypot(dx,dz)||1;
    let nx=dz/length,nz=-dx/length;
    if(((x+u)/2-center[0])*nx+((z+v)/2-center[1])*nz<0){nx=-nx;nz=-nz;}
    const gx=curbWidth*nx,gz=curbWidth*nz,y=p=>height(p[0],p[1]);
    const a=[x,y([x,z]),z],b=[u,y([u,v]),v],c=[x+gx,y([x+gx,z+gz]),z+gz],d=[u+gx,y([u+gx,v+gz]),v+gz];
    const up=value=>[value[0],value[1]+curbTop,value[2]];
    // top, outer face
    curb.push(...up(a),...up(c),...up(b),...up(b),...up(c),...up(d));
    curb.push(...c,...d,...up(c),...up(c),...d,...up(d));
  }
  const curbMaterial=material(0xb7b1a2);curbMaterial.polygonOffset=true;curbMaterial.polygonOffsetFactor=-3;
  root.add(new THREE.Mesh(geometry(curb),curbMaterial));
  // Narcissus border: a cream and yellow ring just inside the curb makes the leaf outline read from afar.
  const edgeBloom=[];
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    for(let t=0;t<length;t+=quality==='low'?.8:.42){
      const f=t/length,x=a[0]+(b[0]-a[0])*f,z=a[1]+(b[1]-a[1])*f,dx=center[0]-x,dz=center[1]-z,d=Math.hypot(dx,dz)||1;
      edgeBloom.push([x+dx/d*.3+(random()-.5)*.1,z+dz/d*.3+(random()-.5)*.1]);
    }
  }
  const narcissus=new THREE.InstancedMesh(flowerGeometry,[material(0x5d7f43),material(0xffffff)],edgeBloom.length);
  edgeBloom.forEach(([x,z],index)=>{
    pose.position.set(x,height(x,z)+bedHeight,z);pose.rotation.y=random()*6.28;pose.scale.setScalar(.62+random()*.2);pose.updateMatrix();
    narcissus.setMatrixAt(index,pose.matrix);
    narcissus.setColorAt(index,tint.setHex([0xf6efd8,0xf2d45c,0xfff7e6,0xe9c34a][index%4]));
  });
  root.add(narcissus);
  // Four stone urns on square plinths, with a full, rounded crown of mixed flowers.
  const urnProfile=[[0,.2],[.3,.2],[.31,.26],[.2,.34],[.15,.46],[.2,.58],[.34,.72],[.4,.8],[.38,.86],[.32,.84],[.28,.78],[0,.76]].map(([x,y])=>new THREE.Vector2(x,y));
  const urnGeometry=mergeGeometries([new THREE.LatheGeometry(urnProfile,quality==='low'?8:16),new THREE.BoxGeometry(.78,.2,.78).translate(0,.1,0).toNonIndexed(),new THREE.BoxGeometry(.64,.08,.64).translate(0,.24,0).toNonIndexed()].map(g=>g.index?g.toNonIndexed():g));
  urnGeometry.computeVertexNormals();
  const bloomPieces=[];
  const clump=new THREE.IcosahedronGeometry(.22,1);
  for(let i=0;i<9;i++){
    const angle=i*2.399,radius=i?.2+.04*(i%3):0,piece=clump.clone().scale(1,.8,1).translate(Math.cos(angle)*radius,.95+(i?0:.12)+.03*(i%2),Math.sin(angle)*radius);
    bloomPieces.push(piece.toNonIndexed());
  }
  const domeGeometry=mergeGeometries(bloomPieces);clump.dispose();
  const urns=new THREE.InstancedMesh(urnGeometry,material(0xc9c2b2),4),domes=new THREE.InstancedMesh(domeGeometry,material(0xffffff),4);
  for(let k=0;k<4;k++){
    const angle=Math.PI/4+k*Math.PI/2,x=center[0]+Math.cos(angle)*8.2,z=center[1]+Math.sin(angle)*8.2;
    pose.position.set(x,height(x,z)+.04,z);pose.rotation.y=angle;pose.scale.setScalar(1.6);pose.updateMatrix();
    urns.setMatrixAt(k,pose.matrix);domes.setMatrixAt(k,pose.matrix);
    domes.setColorAt(k,tint.setHex([0xd8384f,0xf6eedd,0xe56b7d,0xedbb45][k]));
  }
  urns.castShadow=domes.castShadow=true;
  root.add(urns,domes);
  const paths=world.features.filter(f=>f.kind==='path'&&f.points.some(([x,z])=>Math.hypot(x-center[0],z-center[1])<38));
  const clear=(point,margin)=>paths.every(path=>path.points.slice(1).every((end,i)=>nearSegment(point,path.points[i],end)>margin));
  const shrubs=[];
  for(let i=0;i<100;i++){
    const angle=i*Math.PI/50;
    const point=[center[0]+Math.cos(angle)*20.2,center[1]+Math.sin(angle)*21.7];
    // The mapped OSM hedges (park-barriers.js) now draw this ring; no second row of round shrubs.
    if(false&&clear(point,2.2))shrubs.push(point);
  }
  const crown=new THREE.IcosahedronGeometry(1,quality==='low'?0:1);
  const positions=crown.getAttribute('position');
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
    const radius=.95+.14*Math.sin(x*15+y*9+z*17);
    positions.setXYZ(i,x*radius,Math.min(.64,y*radius),z*radius);
  }
  crown.computeVertexNormals();
  const hedge=new THREE.InstancedMesh(crown,material(0xffffff),shrubs.length);
  shrubs.forEach(([x,z],index)=>{
    pose.position.set(x,height(x,z)+.38,z);
    pose.rotation.y=random()*6.28;pose.scale.set(1.15+random()*.45,.71+random()*.18,1.14);pose.updateMatrix();
    hedge.setMatrixAt(index,pose.matrix);
    hedge.setColorAt(index,tint.setHex(index%3===0?0x495d35:0x3c532b));
  });
  root.add(hedge);
  // Early spring silhouette: trunks and open branches frame the garden.
  const pond=world.features.find(f=>f.osmId===174225267);
  const trees=[[-165,1001],[-164,1045],[-158,1051],[-109,1005],[-105,1040],[-94,998]]
    .filter(point=>clear(point,2.7)&&(!pond||!pointInPolygon(point,pond.points)));
  const branchMeshes=[];
  const up=new THREE.Vector3(0,1,0);
  function branch(a,b,width){
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),axis=end.clone().sub(start);
    const g=new THREE.CylinderGeometry(width*.45,width,axis.length(),quality==='high'?7:5);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up,axis.normalize()));
    g.translate(...start.lerp(end,.5).toArray());branchMeshes.push(g);
  }
  branch([0,0,0],[-.24,3.6,.18],.44);
  branch([-.24,3.6,.18],[.17,8.7,.44],.29);
  for(let i=0;i<8;i++){
    const angle=i*2.399,dx=Math.cos(angle),dz=Math.sin(angle);
    const level=3+i*.53,span=2.25+random()*1.25;
    const fork=[dx*span*.55,level+1.5,dz*span*.55];
    branch([0,level,0],fork,.15-i*.009);
    for(let j=0;j<(quality==='low'?2:3);j++){
      const direction=angle+(j-1)*.65;
      const tip=[Math.cos(direction)*span,level+2.6+random(),Math.sin(direction)*span];
      branch(fork,tip,.061);
      if(quality==='high')branch(tip,[tip[0]*1.06,tip[1]+.79,tip[2]*1.07],.025);
    }
  }
  const branches=mergeGeometries(branchMeshes);
  branchMeshes.forEach(g=>g.dispose());
  const treeBatch=new THREE.InstancedMesh(branches,material(0x655849),trees.length);
  trees.forEach(([x,z],index)=>{
    pose.position.set(x,height(x,z),z);pose.rotation.y=random()*6.28;
    pose.scale.setScalar(1+random()*.37);pose.updateMatrix();treeBatch.setMatrixAt(index,pose.matrix);
  });
  root.add(treeBatch);

  root.add(batch);
  return {root,coverage,quality,count:samples.length+bloomSamples.length+edgeBloom.length+shrubs.length+trees.length};
}
