import * as THREE from 'three';

// Spec 0064: the Tripo shell is open at the tank top's armholes (two 45-edge rings
// at the sides, 13 cm tall in the 1 m model). With the arms down they are hidden;
// with the arms raised the hollow body shows through. These helpers find the open
// rings in the bind pose and close each one with a small skinned fan.

const KEY=1/.0005;
const weld=(position,i)=>[0,1,2].map(k=>Math.round(position.array[i*3+k]*KEY)).join(',');

// Boundary rings (edges used by one triangle) of a triangle mesh, welded by position
// so texture seams do not count as holes. Returns arrays of vertex indices in ring order.
export function boundaryLoops(geometry) {
  const position=geometry.attributes.position;
  const index=geometry.index?.array??Array.from({length:position.count},(_,i)=>i);
  const ids=new Map(),firstVertex=[];
  const id=i=>{
    const key=weld(position,i);
    if (!ids.has(key)) {ids.set(key,firstVertex.length);firstVertex.push(i);}
    return ids.get(key);
  };
  const edges=new Map();
  for (let t=0;t<index.length;t+=3) {
    for (let e=0;e<3;e++) {
      const a=id(index[t+e]),b=id(index[t+(e+1)%3]);
      if (a===b) continue;
      const key=a<b?a+'_'+b:b+'_'+a;
      edges.set(key,(edges.get(key)??0)+1);
    }
  }
  const next=new Map();
  for (const [key,count] of edges) {
    if (count!==1) continue;
    const [a,b]=key.split('_').map(Number);
    if (!next.has(a)) next.set(a,[]);
    if (!next.has(b)) next.set(b,[]);
    next.get(a).push(b);
    next.get(b).push(a);
  }
  const seen=new Set(),loops=[];
  for (const start of next.keys()) {
    if (seen.has(start)) continue;
    const loop=[];
    let current=start,previous=-1;
    while (current!==undefined && !seen.has(current)) {
      seen.add(current);
      loop.push(firstVertex[current]);
      const options=next.get(current).filter(vertex=>vertex!==previous && !seen.has(vertex));
      previous=current;
      current=options[0];
    }
    loops.push(loop);
  }
  return loops;
}

export function loopCentroid(geometry, loop) {
  const position=geometry.attributes.position;
  const center=new THREE.Vector3();
  for (const i of loop) center.add(new THREE.Vector3().fromBufferAttribute(position,i));
  return center.divideScalar(loop.length);
}

// The two armholes: rings at the sides of the chest, 20 or more vertices.
export function isArmhole(center, size) {
  return size>=20 && Math.abs(center.x)>.05 && Math.abs(center.x)<.12 && center.y>.6 && center.y<.85;
}

// One triangle fan per ring, with a centre vertex that takes the ring's mean skin weights.
export function capGeometry(geometry, loops) {
  const position=geometry.attributes.position;
  const skinIndex=geometry.attributes.skinIndex,skinWeight=geometry.attributes.skinWeight;
  const points=[],indices=[],skinIds=[],skinWeights=[],normals=[];
  for (const loop of loops) {
    const center=loopCentroid(geometry,loop);
    const accumulated=new Map();
    for (const i of loop) {
      for (let k=0;k<4;k++) {
        const w=skinWeight.getComponent(i,k);
        if (w<=0) continue;
        const bone=skinIndex.getComponent(i,k);
        accumulated.set(bone,(accumulated.get(bone)??0)+w/loop.length);
      }
    }
    const top=[...accumulated].sort((a,b)=>b[1]-a[1]).slice(0,4);
    const total=top.reduce((sum,[,w])=>sum+w,0)||1;
    const ids=[0,0,0,0],weights=[0,0,0,0];
    top.forEach(([bone,w],k)=>{ids[k]=bone;weights[k]=w/total;});
    const base=points.length/3;
    points.push(center.x,center.y,center.z);
    skinIds.push(...ids);skinWeights.push(...weights);
    const outward=new THREE.Vector3(Math.sign(center.x),-.35,0).normalize();
    normals.push(outward.x,outward.y,outward.z);
    for (const i of loop) {
      points.push(position.getX(i),position.getY(i),position.getZ(i));
      skinIds.push(skinIndex.getX(i),skinIndex.getY(i),skinIndex.getZ(i),skinIndex.getW(i));
      skinWeights.push(skinWeight.getX(i),skinWeight.getY(i),skinWeight.getZ(i),skinWeight.getW(i));
      normals.push(outward.x,outward.y,outward.z);
    }
    for (let k=0;k<loop.length;k++) indices.push(base,base+1+k,base+1+(k+1)%loop.length);
  }
  const result=new THREE.BufferGeometry();
  result.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  result.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  result.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(skinIds,4));
  result.setAttribute('skinWeight',new THREE.Float32BufferAttribute(skinWeights,4));
  result.setIndex(indices);
  return result;
}

// Average skin colour of the shoulder on each side (x>0 / x<0), read from the body
// texture at the UVs of the vertices just outside the tank top (the deltoid). The
// caps then match the real skin instead of a flat guess. Null when no image is available.
export function sampleShoulderSkin(mesh) {
  const map=mesh.material?.map,image=map?.image;
  const geometry=mesh.geometry,position=geometry.attributes.position,uv=geometry.attributes.uv;
  if (!image?.width || !image?.height || !uv) return null;
  let width=image.width,height=image.height,data=image.data;
  if (!data) {
    // A decoded image (not raw pixels): draw it small and read the pixels back.
    if (typeof document==='undefined') return null;
    try {
      const canvas=document.createElement('canvas');
      width=height=256;
      canvas.width=canvas.height=256;
      const context=canvas.getContext('2d',{willReadFrequently:true});
      context.drawImage(image,0,0,256,256);
      data=context.getImageData(0,0,256,256).data;
    } catch {return null;}
  }
  const sums={1:[0,0,0,0],'-1':[0,0,0,0]};
  for (let i=0;i<position.count;i++) {
    const x=position.getX(i),y=position.getY(i);
    if (Math.abs(x)<.1 || Math.abs(x)>.2 || y<.6 || y>.86) continue;
    const u=uv.getX(i),v=map.flipY?1-uv.getY(i):uv.getY(i);
    const col=Math.min(width-1,Math.max(0,Math.floor(u*width))),row=Math.min(height-1,Math.max(0,Math.floor(v*height)));
    const at=(row*width+col)*4,sum=sums[Math.sign(x)],r=data[at],g=data[at+1],b=data[at+2];
    // Skin only: warm and saturated (the shirt's grey-green and the tattoo ink are left out).
    if (!(r>g && g>b && r-b>45 && r>90)) continue;
    sum[0]+=r;sum[1]+=g;sum[2]+=b;sum[3]++;
  }
  const toColor=sum=>sum[3]?new THREE.Color().setRGB(sum[0]/sum[3]/255,sum[1]/sum[3]/255,sum[2]/sum[3]/255,THREE.SRGBColorSpace):null;
  return {right:toColor(sums[1]),left:toColor(sums[-1])};
}

// The tank top is a hollow shell with almost no torso under it: through a gap at the
// armhole the inside of the shirt shows. Copy the shirt piece (the connected piece that
// owns an armhole ring and stays below the head) above the belly, pulled toward the
// torso axis, as a skinned skin-coloured lining. The inset is radial, not along the
// normals: the Tripo shell has inverted normals in places, which would push it outside.
// The arms and head are a separate piece that also owns the rings: never copy it.
export function liningGeometry(geometry, loops, {inset=.012,bottom=.55,headLine=.9}={}) {
  const position=geometry.attributes.position;
  const skinIndex=geometry.attributes.skinIndex,skinWeight=geometry.attributes.skinWeight;
  const index=geometry.index?.array??Array.from({length:position.count},(_,i)=>i);
  const ids=new Map(),parent=[];
  const find=a=>{while (parent[a]!==a) {parent[a]=parent[parent[a]];a=parent[a];}return a;};
  const id=i=>{
    const key=weld(position,i);
    if (!ids.has(key)) {ids.set(key,parent.length);parent.push(parent.length);}
    return ids.get(key);
  };
  for (let t=0;t<index.length;t+=3) {
    const a=find(id(index[t])),b=find(id(index[t+1])),c=find(id(index[t+2]));
    parent[b]=a;parent[find(c)]=a;
  }
  const top=new Map();
  for (let i=0;i<position.count;i++) {
    const root=find(id(i));
    top.set(root,Math.max(top.get(root)??-Infinity,position.getY(i)));
  }
  const owners=new Set(loops.map(loop=>find(id(loop[0]))).filter(root=>top.get(root)<headLine));
  if (!owners.size) return null;
  const faces=[];
  let zSum=0,zCount=0;
  for (let t=0;t<index.length;t+=3) {
    if (!owners.has(find(id(index[t])))) continue;
    const tri=[index[t],index[t+1],index[t+2]];
    if (tri.some(i=>position.getY(i)<bottom)) continue;
    faces.push(tri);
    for (const i of tri) {zSum+=position.getZ(i);zCount++;}
  }
  if (!faces.length) return null;
  const axisZ=zSum/zCount;
  const points=[],skinIds=[],skinWeights=[],indices=[],remap=new Map();
  const take=i=>{
    if (remap.has(i)) return remap.get(i);
    const x=position.getX(i),z=position.getZ(i)-axisZ,r=Math.hypot(x,z);
    const k=r>inset*2?(r-inset)/r:.5;
    points.push(x*k,position.getY(i),axisZ+z*k);
    skinIds.push(skinIndex.getX(i),skinIndex.getY(i),skinIndex.getZ(i),skinIndex.getW(i));
    skinWeights.push(skinWeight.getX(i),skinWeight.getY(i),skinWeight.getZ(i),skinWeight.getW(i));
    const next=points.length/3-1;
    remap.set(i,next);
    return next;
  };
  for (const tri of faces) indices.push(...tri.map(take));
  // Normals point away from the torso axis, like the side of a body (the shell's own are unreliable).
  const normals=[];
  for (let i=0;i<points.length;i+=3) {
    const n=new THREE.Vector3(points[i],0,points[i+2]-axisZ).normalize();
    normals.push(n.x,n.y,n.z);
  }
  const result=new THREE.BufferGeometry();
  result.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  result.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  result.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(skinIds,4));
  result.setAttribute('skinWeight',new THREE.Float32BufferAttribute(skinWeights,4));
  result.setIndex(indices);
  result.userData.axisZ=axisZ;
  return result;
}

export const INSIDE_SKIN=.9;

// The shirt's armhole rim follows the shoulder bones while the arm skin next to it follows
// the arm, so the seam opens when the arm swings (the "window" under the shoulder). Blend
// the skin weights of the shirt near the rim into those of the closest body vertex: at the
// rim the shirt moves exactly like the skin it touches, fading to its own weights at `radius`.
export const SEAM_RADIUS=.04;
export function bindShirtSeam(geometry, loops, {radius=SEAM_RADIUS,headLine=.9}={}) {
  const position=geometry.attributes.position;
  const skinIndex=geometry.attributes.skinIndex,skinWeight=geometry.attributes.skinWeight;
  if (!skinIndex || !skinWeight) return 0;
  const index=geometry.index?.array??Array.from({length:position.count},(_,i)=>i);
  const ids=new Map(),parent=[];
  const find=a=>{while (parent[a]!==a) {parent[a]=parent[parent[a]];a=parent[a];}return a;};
  const id=i=>{
    const key=weld(position,i);
    if (!ids.has(key)) {ids.set(key,parent.length);parent.push(parent.length);}
    return ids.get(key);
  };
  for (let t=0;t<index.length;t+=3) {
    const a=find(id(index[t])),b=find(id(index[t+1])),c=find(id(index[t+2]));
    parent[b]=a;parent[find(c)]=a;
  }
  const top=new Map();
  for (let i=0;i<position.count;i++) {
    const root=find(id(i));
    top.set(root,Math.max(top.get(root)??-Infinity,position.getY(i)));
  }
  const shirtLoops=loops.filter(loop=>top.get(find(id(loop[0])))<headLine);
  if (!shirtLoops.length) return 0;
  const shirt=new Set(shirtLoops.map(loop=>find(id(loop[0]))));
  const rim=shirtLoops.flat().map(i=>new THREE.Vector3().fromBufferAttribute(position,i));
  const near=p=>rim.reduce((best,q)=>Math.min(best,p.distanceToSquared(q)),Infinity);
  const p=new THREE.Vector3(),q=new THREE.Vector3();
  // Body vertices around the armholes (arm, shoulder and the bit of torso under the shirt).
  const body=[];
  for (let i=0;i<position.count;i++) {
    if (shirt.has(find(id(i)))) continue;
    p.fromBufferAttribute(position,i);
    if (near(p)<(radius*2)**2) body.push(i);
  }
  if (!body.length) return 0;
  let changed=0;
  const weights=new Map();
  for (let i=0;i<position.count;i++) {
    if (!shirt.has(find(id(i)))) continue;
    p.fromBufferAttribute(position,i);
    const d=Math.sqrt(near(p));
    if (d>=radius) continue;
    let closest=body[0],best=Infinity;
    for (const j of body) {
      const dist=p.distanceToSquared(q.fromBufferAttribute(position,j));
      if (dist<best) {best=dist;closest=j;}
    }
    const a=1-THREE.MathUtils.smoothstep(d,0,radius);
    weights.clear();
    for (const [vertex,share] of [[i,1-a],[closest,a]]) for (let k=0;k<4;k++) {
      const bone=skinIndex.getComponent(vertex,k),w=skinWeight.getComponent(vertex,k)*share;
      if (w>0) weights.set(bone,(weights.get(bone)??0)+w);
    }
    const strongest=[...weights].sort((x,y)=>y[1]-x[1]).slice(0,4);
    const sum=strongest.reduce((total,[,w])=>total+w,0)||1;
    for (let k=0;k<4;k++) {
      skinIndex.setComponent(i,k,strongest[k]?.[0]??0);
      skinWeight.setComponent(i,k,(strongest[k]?.[1]??0)/sum);
    }
    changed++;
  }
  skinIndex.needsUpdate=true;
  skinWeight.needsUpdate=true;
  return changed;
}

// Adds the caps as a second skinned mesh sharing the body's skeleton and bind pose.
export function addArmholeCaps(mesh, {color=0xa9785a}={}) {
  const loops=boundaryLoops(mesh.geometry)
    .filter(loop=>isArmhole(loopCentroid(mesh.geometry,loop),loop.length));
  if (!loops.length) return null;
  const seam=bindShirtSeam(mesh.geometry,loops);
  const geometry=capGeometry(mesh.geometry,loops);
  const skin=sampleShoulderSkin(mesh);
  const fallback=new THREE.Color(color);
  // Everything seen through the armhole gap is the side of the torso: skin lit like the body,
  // in the tone of the shoulder without the tattoo (the lighter one). The inside faces of the
  // body use the same tone and the same outward (radial) normals, in the avatar's shader.
  const plain=[skin?.right,skin?.left].filter(Boolean).sort((a,b)=>b.getHSL({}).l-a.getHSL({}).l)[0]??fallback;
  const tone=plain.clone().multiplyScalar(INSIDE_SKIN);
  const caps=new THREE.SkinnedMesh(geometry,new THREE.MeshStandardMaterial({color:tone,roughness:.8,metalness:0,side:THREE.DoubleSide}));
  caps.name='armhole-caps';
  caps.frustumCulled=false;
  caps.position.copy(mesh.position);
  caps.quaternion.copy(mesh.quaternion);
  caps.scale.copy(mesh.scale);
  mesh.parent.add(caps);
  caps.updateMatrixWorld(true);
  caps.bind(mesh.skeleton,mesh.bindMatrix);
  const lining=liningGeometry(mesh.geometry,loops);
  if (lining) {
    const inside=new THREE.SkinnedMesh(lining,new THREE.MeshStandardMaterial({color:tone,roughness:.8,metalness:0,side:THREE.DoubleSide}));
    inside.name='shirt-lining';
    inside.frustumCulled=false;
    inside.position.copy(mesh.position);
    inside.quaternion.copy(mesh.quaternion);
    inside.scale.copy(mesh.scale);
    mesh.parent.add(inside);
    inside.updateMatrixWorld(true);
    inside.bind(mesh.skeleton,mesh.bindMatrix);
  }
  return {mesh:caps,loops:loops.length,seam,tone,axisZ:lining?.userData.axisZ??0};
}
