import * as THREE from 'three';
import {pointInPolygon} from './geo.js';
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
  if(playground){
    // OSM identifies the park boundary, not equipment locations. This connected
    // timber play structure is an explicitly illustrative V1 composition.
    const layout=towers.map(([x,z],i)=>({x,z,height:i===1?3.35:2.75+i*.22,scale:i===1?1.12:.92}));
    for(const [i,tower] of layout.entries()){
      const {x,z,height,scale}=tower,floor=world.terrain.at(x,z),half=1.05*scale,deck=floor+height;
      for(const dx of [-half,half])for(const dz of [-half,half]){
        box(x+dx,floor+height*.48,z+dz,.18,height*.98,.18);
      }
      box(x,deck,z,2.65*scale,.24,2.65*scale);
      for(const level of [.40,.82]){
        for(const dx of [-half,half])box(x+dx,deck+level,z,.11,.09,2*half);
        for(const dz of [-half,half])box(x,deck+level,z+dz,2*half,.09,.11);
      }
      for(let rung=0;rung<6;rung++){
        const y=floor+.40+rung*(height-.55)/5;
        beam([x-half*1.12,y,z-.52],[x-half*1.12,y,z+.52],.035,accent);
      }
      if(i===1){
        const cap=new THREE.Mesh(new THREE.ConeGeometry(1.9*scale,1.12,4),roof);
        cap.rotation.y=Math.PI/4;cap.position.set(x,deck+height*.43,z);root.add(cap);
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
        const offset=new THREE.Vector3(side*.48,0,0).applyQuaternion(deck.quaternion),points=[];
        for(const t of [0,.28,.55,.8,1]){
          const p=start.clone().lerp(end,t).add(offset);p.y+=.48;points.push(...p.toArray());
        }
        const rail=new THREE.BufferGeometry();rail.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
        root.add(new THREE.Line(rail,new THREE.LineBasicMaterial({color:0x705c48})));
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
    ctx.fillText(site.osmId===23661410?'HIGH PARK ANIMAL DISPLAY':'JAMIE BELL PLAYGROUND',256,58);
    ctx.font='23px sans-serif';ctx.fillText(site.osmId===23661410?'DEER PEN ROAD':'HIGH PARK · ADVENTURE PARK',256,94);
    const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
    const panel=new THREE.Mesh(new THREE.PlaneGeometry(1.62,.41),new THREE.MeshStandardMaterial({
      map,roughness:.86,side:THREE.DoubleSide,
    }));
    panel.position.set(x,y+1.43,z);root.add(panel);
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
          const pier=box(x+side*1.9*sideX,y+1.31,z+side*1.9*sideZ,.22,2.62,.22);
          const cap=box(x+side*1.9*sideX,y+2.70,z+side*1.9*sideZ,.32,.16,.32);cap.material=accent;
          for(const length of [2.7,3.35])for(let picket=0;picket<7;picket++){
            const along=side*(2.2+picket*.20),offset=length;
            box(x+sideX*along+dx*offset,y+.39,z+sideZ*along+dz*offset,.07,.66,.07).material=accent;
          }
          for(const height of [.34,.76,1.18]){
            const rail=box(x+sideX*side*4.3+dx*3.35,y+height,z+sideZ*side*4.3+dz*3.35,.08,.08,2.1);
            rail.rotation.y=Math.atan2(dx,dz);rail.material=timber;
          }
          pier.material=timber;
        }
        const lintel=box(x,y+2.48,z,4.2,.28,.34);lintel.rotation.y=Math.atan2(dx,dz);
        const canopy=new THREE.Mesh(new THREE.ConeGeometry(2.22,.38,4),roof);
        canopy.rotation.y=Math.PI/4;canopy.position.set(x,y+2.82,z);root.add(canopy);
      }
    }
  }
  return root;
}
