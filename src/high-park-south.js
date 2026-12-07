import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {pointInPolygon,seeded} from './geo.js';
import {corridorClearance} from './park-corridor-understory.js';
import geography from './high-park-south-osm.json' with {type:'json'};

export const southernLandmarks=geography.map(feature=>{
  const xs=feature.points.map(p=>p[0]),zs=feature.points.map(p=>p[1]);
  return {...feature,bounds:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]};
});

export function southernPlacements(world,site){
  const playground=site.osmId===203862363,clear=corridorClearance(world,site.bounds);
  // Municipal descriptions establish the castle silhouette; the arrangement
  // of the simplified towers inside the surveyed outline is illustrative.
  const towers=playground?[[636,981],[642,984],[649,982]].filter(p=>
    pointInPolygon(p,site.points)&&clear(p,1.85)):[];
  const anchor=playground?[623,984]:[25,843];
  const sign=[anchor,[anchor[0]-2,anchor[1]],[anchor[0]+3,anchor[1]+2],
    [anchor[0]-5,anchor[1]-2]].find(p=>clear(p,.8));
  return {towers,sign};
}

export function southernBlocks(world){
  return southernLandmarks.flatMap(site=>southernPlacements(world,site).towers.map(([x,z],i)=>{
    const y=world.terrain.at(x,z);
    return {kind:'building',id:'playground-tower:'+i,minHeight:y-.4,height:y+4.8,
      points:[[x-1.3,z-1.3],[x+1.3,z-1.3],[x+1.3,z+1.3],[x-1.3,z+1.3]]};
  }));
}

export function buildSouthernLandmark(world,site){
  const root=new THREE.Group();
  root.name='south-landmark:'+site.osmId;
  root.userData={osmId:site.osmId,system:'southern-landmark',approximation:'OSM outline; equipment arrangement and exterior fence dimensions are illustrative'};
  const {sign,towers}=southernPlacements(world,site);
  const playground=site.osmId===203862363;
  const timber=new THREE.MeshStandardMaterial({color:0x805b3d,roughness:.88});
  const roof=new THREE.MeshStandardMaterial({color:playground?0x914f40:0x526048,roughness:.84});
  const accent=new THREE.MeshStandardMaterial({color:playground?0xc78549:0x69795b,roughness:.8});
  function box(x,y,z,sx,sy,sz){
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),timber);
    mesh.position.set(x,y,z);root.add(mesh);
    return mesh;
  }
  function beam(a,b,r=.07,material=timber){
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),axis=end.clone().sub(start);
    const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r*.86,r,axis.length(),7),material);
    mesh.position.copy(start).add(end).multiplyScalar(.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),axis.normalize());root.add(mesh);
  }
  const clear=corridorClearance(world,site.bounds);
  // Low, non-blocking planting beside the existing access, outside mapped paths.
  const plants=new THREE.MeshStandardMaterial({color:0x66734b,roughness:1,side:THREE.DoubleSide});
  const random=seeded(site.osmId);
  if(sign){
    const [x,z]=sign;
    for(let n=0;n<120;n++){
      const angle=random()*Math.PI*2, radius=2+random()*15;
      const px=x+Math.cos(angle)*radius,pz=z+Math.sin(angle)*radius;
      if(!pointInPolygon([px,pz],site.points)||!clear([px,pz],.55))continue;
      if(towers.some(([tx,tz])=>Math.hypot(px-tx,pz-tz)<2.5))continue;
      const positions=[];
      for(let blade=0;blade<7;blade++){
        const turn=blade*2.39996,dx=Math.cos(turn),dz=Math.sin(turn);
        positions.push(-dz*.045,0,dx*.045,dz*.045,0,-dx*.045,dx*.24,.18+random()*.28,dz*.24);
      }
      const geometry=new THREE.BufferGeometry();
      geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
      geometry.computeVertexNormals();
      const mesh=new THREE.Mesh(geometry,plants);
      mesh.position.set(px,world.terrain.at(px,pz)-.01,pz);
      root.add(mesh);
    }
  }
  if(playground){
    // OSM identifies the park boundary, not equipment locations. This connected
    // timber play structure is an explicitly illustrative V1 composition.
    const layout=towers.map(([x,z],i)=>({x,z,height:i===1?3.35:2.75+i*.22,scale:i===1?1.12:.92}));
    for(const [i,tower] of layout.entries()){
      const {x,z,height,scale}=tower,floor=world.terrain.at(x,z),half=1.05*scale,deck=floor+height;
      for(const dx of [-half,half])for(const dz of [-half,half]){
        const foot=world.terrain.at(x+dx,z+dz);
        box(x+dx,(foot+deck)/2-.04,z+dz,.20,deck-foot+.08,.20);
      }
      box(x,deck,z,2.65*scale,.24,2.65*scale);
      // Broad timber parapets and spaced battlements give the documented
      // castle silhouette; precise equipment placement is not surveyed.
      for(const side of [-1,1]){
        box(x+side*half,deck+.43,z,.14,.70,2*half);
        for(let tooth=-1;tooth<=1;tooth++){
          box(x+side*half,deck+.92,z+tooth*half*.8,.20,.32,.35).material=accent;
          box(x+tooth*half*.8,deck+.92,z+side*half,.35,.32,.20).material=accent;
        }
      }
      for(const level of [.40,.82]){
        for(const dx of [-half,half])box(x+dx,deck+level,z,.11,.09,2*half);
        for(const dz of [-half,half])box(x,deck+level,z+dz,2*half,.09,.11);
      }
      for(let rung=0;rung<6;rung++){
        const y=floor+.40+rung*(height-.55)/5;
        beam([x-half*1.12,y,z-.52],[x-half*1.12,y,z+.52],.035,accent);
      }
      {
        const cap=new THREE.Mesh(new THREE.ConeGeometry(1.75*scale,i===1?1.6:1.15,4),roof);
        cap.rotation.y=Math.PI/4;cap.position.set(x,deck+height*.46,z);root.add(cap);
        for(const dx of [-half,half])for(const dz of [-half,half])
          beam([x+dx,deck,z+dz],[x,deck+height*.43-.08,z],.075,roof);
      }
    }
    for(let i=0;i<layout.length-1;i++){
      const a=layout[i],b=layout[i+1],start=new THREE.Vector3(a.x,world.terrain.at(a.x,a.z)+a.height,a.z),
        end=new THREE.Vector3(b.x,world.terrain.at(b.x,b.z)+b.height,b.z),axis=end.clone().sub(start);
      const deck=new THREE.Mesh(new THREE.BoxGeometry(.82,.17,axis.length()),accent);
      deck.position.copy(start).add(end).multiplyScalar(.5);
      deck.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),axis.normalize());root.add(deck);
      for(const side of [-1,1]){
        const offset=new THREE.Vector3(side*.48,0,0).applyQuaternion(deck.quaternion);
        let previous=null;
        for(const t of [0,.2,.4,.6,.8,1]){
          const foot=start.clone().lerp(end,t).add(offset),top=foot.clone();top.y+=.85;
          beam(foot.toArray(),top.toArray(),.045);
          if(previous)beam(previous.toArray(),top.toArray(),.045,accent);
          if(previous){
            const midpoint=previous.clone().lerp(top,.5);
            midpoint.y-=.28;
            const rope=top.clone();rope.y-=.25;
            const startRope=previous.clone();startRope.y-=.25;
            beam(startRope.toArray(),midpoint.toArray(),.025,accent);
            beam(midpoint.toArray(),rope.toArray(),.025,accent);
          }
          previous=top;
        }
      }
    }
    if(layout.length){
      const tower=layout[0],floor=world.terrain.at(tower.x,tower.z),startY=floor+tower.height;
      const slide=new THREE.Mesh(new THREE.BoxGeometry(.92,.14,4.3),roof);
      slide.position.set(tower.x-2.7,startY-1.25,tower.z+1.75);slide.rotation.x=.52;slide.rotation.y=.25;root.add(slide);
      for(const side of [-.5,.5])beam([tower.x-2.7+side,startY-.10,tower.z-.35],
        [tower.x-2.7+side,startY-2.35,tower.z+3.85],.055,accent);
    }
  }
  if(sign){
    const [x,z]=sign,y=world.terrain.at(x,z);
    for(const dx of [-.72,.72])box(x+dx,y+.68,z,.13,1.55,.13);
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#204b46';ctx.fillRect(0,0,512,128);
    ctx.fillStyle='#efe1bf';ctx.textAlign='center';ctx.font='bold 31px sans-serif';
    ctx.fillText(site.osmId===23661410?'HIGH PARK ZOO':'JAMIE BELL PLAYGROUND',256,58);
    ctx.font='23px sans-serif';ctx.fillText(site.osmId===23661410?'DEER PEN ROAD':'HIGH PARK · ADVENTURE PARK',256,94);
    const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
    const panel=new THREE.Mesh(new THREE.PlaneGeometry(1.62,.41),new THREE.MeshStandardMaterial({
      map,roughness:.86,side:THREE.DoubleSide,
    }));
    panel.position.set(x,y+1.43,z+.012);root.add(panel);
    const reverse=panel.clone();reverse.position.z=z-.012;reverse.rotation.y=Math.PI;root.add(reverse);
    if(!playground){
      // Gate and short fence wings are based on documented north/south visitor
      // access, but their exact placement and dimensions are artistic estimates.
      const path=world.features.filter(feature=>feature.kind==='path');let tangent=null,bestDistance=Infinity;
      for(const feature of path)for(let i=1;i<feature.points.length;i++){
        const a=feature.points[i-1],b=feature.points[i],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
        if(!length)continue;
        const t=THREE.MathUtils.clamp(((x-a[0])*dx+(z-a[1])*dz)/(length*length),0,1);
        const distance=Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);
        if(distance<bestDistance){bestDistance=distance;tangent=[dx/length,dz/length];}
      }
      if(tangent){
        const [dx,dz]=tangent,sideX=-dz,sideZ=dx;
        for(const side of [-1,1]){
          const px=x+side*1.9*sideX,pz=z+side*1.9*sideZ,foot=world.terrain.at(px,pz);
          box(px,(foot+y+2.62)/2,pz,.24,y+2.62-foot,.24);
          box(px,y+2.70,pz,.34,.16,.34).material=accent;
          // Connected exterior wings follow HRDEM at every post. Do not draw
          // a guessed enclosure across a mapped pedestrian corridor.
          const route=Array.from({length:15},(_,i)=>{
            const along=side*(1.9+Math.min(i,7)*.95),depth=Math.max(0,i-7)*1.3;
            return [x+sideX*along+dx*depth,z+sideZ*along+dz*depth];
          });
          let previous=null;
          for(const p of route){
            if(!clear(p,.25)){previous=null;continue;}
            const h=world.terrain.at(...p);
            box(p[0],h+.72,p[1],.13,1.48,.13).material=accent;
            if(previous){
              for(const level of [.27,.72,1.19])beam([previous[0],previous[2]+level,previous[1]],[p[0],h+level,p[1]],.045,accent);
              const length=Math.hypot(p[0]-previous[0],p[1]-previous[1]);
              for(let t=.20;t<length;t+=.20){
                const u=t/length,xx=previous[0]+(p[0]-previous[0])*u,zz=previous[1]+(p[1]-previous[1])*u;
                const hh=world.terrain.at(xx,zz);
                box(xx,hh+.70,zz,.025,1.25,.025).material=accent;
              }
            }
            previous=[p[0],p[1],h];
          }
        }
        const lintel=box(x,y+2.48,z,4.2,.28,.34);lintel.rotation.y=Math.atan2(dx,dz);
        const canopy=new THREE.Mesh(new THREE.ConeGeometry(2.22,.38,4),roof);
        canopy.rotation.y=Math.PI/4;canopy.position.set(x,y+2.82,z);root.add(canopy);
      }
    }
  }
  // Keep the richer connections and fence to one draw per solid material.
  root.updateMatrixWorld(true);
  const batches=new Map();
  for(const mesh of [...root.children]){
    if(!mesh.isMesh||mesh.material.map)continue;
    const geometry=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();
    geometry.applyMatrix4(mesh.matrixWorld);
    geometry.deleteAttribute('uv');
    const list=batches.get(mesh.material)??[];list.push(geometry);batches.set(mesh.material,list);
    root.remove(mesh);mesh.geometry.dispose();
  }
  for(const [material,parts] of batches){
    const mesh=new THREE.Mesh(mergeGeometries(parts),material);mesh.name=root.name+':exterior';
    mesh.userData={...root.userData};mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
    for(const part of parts)part.dispose();
  }
  return root;
}
