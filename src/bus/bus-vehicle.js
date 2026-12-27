// Spec 0204: the city bus: one mesh set of boxes and wheels, 11.6 m long, forward along +z, doors on the right (-x). Illustrative: a plain
// white bus with a red band and an amber destination board, not any operator's livery. `place` moves it like the farewell car (`heading` is
// atan2(dx,dz) of the way it goes, `pitch` positive when the road climbs ahead of it).
import * as THREE from 'three';
import {Batch,place} from '../toronto-batch.js';

const WHITE=0xf1efe8,RED=0xc8102e,DARK=0x2b3033,GLASS=0x27384a,TYRE=0x1b1d1f,LIGHT=0xfff2c2,TAIL=0xb3261e,DOOR=0x384047;
export const BUS_SIZE=Object.freeze({length:11.6,width:2.55,height:3.1});

function boardTexture(text){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;const c=canvas.getContext('2d');
  c.fillStyle='#0b0b0c';c.fillRect(0,0,512,96);c.fillStyle='#ffb21f';c.font='bold 54px "Courier New", monospace';c.textAlign='center';c.textBaseline='middle';
  c.fillText(text.toUpperCase(),256,52,490);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;return texture;
}

export function createBusVehicle({destination='Union Station'}={}){
  const box=new THREE.BoxGeometry(1,1,1),wheel=new THREE.CylinderGeometry(.5,.5,1,14);
  const body=new Batch(),glass=new Batch();
  const L=BUS_SIZE.length,W=BUS_SIZE.width,hl=L/2,hw=W/2;
  // The shell, a dark skirt under it and a red band round it.
  body.add(box,place(0,1.75,0,0,[W,2.5,L]),WHITE);
  body.add(box,place(0,.6,0,0,[W+.02,.5,L+.02]),DARK);
  body.add(box,place(0,1.12,0,0,[W+.04,.3,L+.04]),RED);
  body.add(box,place(0,3.02,0,0,[W-.2,.12,L-.3]),0xd8d5cb); // the roof's air unit
  // Windows on both sides, the windscreen and the rear light, as tinted glass a hair proud of the shell.
  for(const side of [-1,1]){
    for(let z=-hl+1.9;z<hl-.9;z+=1.55)glass.add(box,place(side*(hw+.012),2.05,z,0,[.02,1.0,1.3]),GLASS);
  }
  glass.add(box,place(0,2.1,hl+.012,0,[W-.3,1.35,.02]),GLASS);
  glass.add(box,place(0,2.0,-hl-.012,0,[W-.9,.8,.02]),GLASS);
  // The two doors on the kerb side (the right, -x): dark folding panels at the front and the middle.
  for(const z of [hl-1.35,-.6])body.add(box,place(-(hw+.02),1.65,z,0,[.03,2.0,1.1]),DOOR);
  // Lamps and the grille.
  for(const x of [-.85,.85]){body.add(box,place(x,.95,hl+.02,0,[.4,.2,.04]),LIGHT);body.add(box,place(x,.95,-hl-.02,0,[.36,.18,.04]),TAIL);}
  body.add(box,place(0,.62,hl+.03,0,[1.4,.22,.04]),0x15181a);
  // Mirrors.
  for(const side of [-1,1])body.add(box,place(side*(hw+.28),2.2,hl-.45,0,[.1,.45,.16]),DARK);
  const tyres=new Batch();
  for(const z of [hl-2.4,-hl+2.6])for(const side of [-1,1])tyres.add(wheel,place(side*(hw-.08),.5,z,0,[1,.34,1],0,Math.PI/2),TYRE);
  const shell=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.55,metalness:.05});
  const tinted=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.12,metalness:.25});
  const rubber=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9});
  const root=new THREE.Group();root.name='toronto:bus';root.rotation.order='YXZ';
  const parts=[[body,shell],[glass,tinted],[tyres,rubber]].map(([batch,material])=>{
    const mesh=new THREE.Mesh(batch.geometry(),material);mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);return mesh;
  });
  // The destination board over the windscreen, and the same on the left side.
  const signMaterial=new THREE.MeshBasicMaterial({color:0xffffff});
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(1.9,.36),signMaterial);sign.position.set(0,2.95,hl+.04);root.add(sign);
  const side=new THREE.Mesh(new THREE.PlaneGeometry(1.4,.26),signMaterial);side.position.set(-(hw+.03),2.7,hl-2.7);side.rotation.y=-Math.PI/2;root.add(side);
  let texture=null,shown=null;
  const setDestination=text=>{
    if(text===shown)return;shown=text;texture?.dispose();texture=boardTexture(text);
    signMaterial.map=texture;signMaterial.color.set(texture?0xffffff:0xffb21f);signMaterial.needsUpdate=true;
  };
  setDestination(destination);
  box.dispose();wheel.dispose();
  return {
    root,setDestination,
    get destination(){return shown;},
    place({x,z,heading},y,pitch=0){root.position.set(x,y+.02,z);root.rotation.set(-pitch,heading,0);},
    show(visible){root.visible=visible;},
    dispose(){root.removeFromParent();for(const part of parts){part.geometry.dispose();part.material.dispose();}sign.geometry.dispose();side.geometry.dispose();signMaterial.dispose();texture?.dispose();},
  };
}
