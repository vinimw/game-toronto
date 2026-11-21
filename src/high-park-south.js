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
  const timber=new THREE.MeshStandardMaterial({color:0x805b3d,roughness:.9});
  const roof=new THREE.MeshStandardMaterial({color:0x7d4140,roughness:.85});
  function box(x,y,z,sx,sy,sz){
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),timber);
    mesh.position.set(x,y,z);root.add(mesh);
  }
  towers.forEach(([x,z],i)=>{
    const floor=world.terrain.at(x,z),height=2.85+(i%2)*.55;
    box(x,floor+height/2-.15,z,2.6,height+.3,2.6);
    const cap=new THREE.Mesh(new THREE.ConeGeometry(2.05,1.35,4),roof);
    cap.rotation.y=Math.PI/4;cap.position.set(x,floor+height+.675,z);root.add(cap);
    for(const side of [-1,1])box(x+side*.9,floor+height*.76,z+1.32,.19,.68,.09);
  });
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
  }
  return root;
}
