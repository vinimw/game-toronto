// Spec 0204: the furniture of the two bus stops: a sign pole with the stop's name and where the bus goes, a glass shelter with a bench, a
// bin and a paved pad, all on the kerb side of the bus's lane. Illustrative finish (steel, glass, red and white like the other street signs
// of the game); the places are the stops' own poses (bus-line.js). Obstacles keep her out of the posts and the shelter's back.
import * as THREE from 'three';
import {Batch,place} from '../toronto-batch.js';
import {groundY} from '../toronto-ground.js';
import {STOPS,stopPose,rightOf,forwardOf,FURNITURE,SHELTER_HALF,standPoint} from './bus-line.js';

const SLAB=0xbdb9b0,METAL=0x3b4145,RED=0xc8102e,BENCH=0x8a6a49,PANEL=0xf4f2ec,GLASS=0xb9cdd0,ROOF=0x757c7e;
function signTexture(stop){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');canvas.width=768;canvas.height=256;const c=canvas.getContext('2d');
  c.fillStyle='#f4f2ec';c.fillRect(0,0,768,256);
  c.fillStyle='#c8102e';c.fillRect(0,0,768,76);
  c.fillStyle='#fff';c.textBaseline='middle';c.font='bold 52px Arial, Helvetica, sans-serif';c.fillText('BUS',26,40);
  c.font='bold 36px Arial, Helvetica, sans-serif';c.textAlign='right';c.fillText('every 1 min',742,42);c.textAlign='left';
  c.fillStyle='#1d2023';c.font='bold 58px Arial, Helvetica, sans-serif';c.fillText(stop.name,26,122,716);
  c.fillStyle='#4a5258';c.font='40px Arial, Helvetica, sans-serif';c.fillText('to '+stop.towards,28,190,716);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;return texture;
}

export function buildBusStops({quality='high',height=groundY,furniture=FURNITURE,source}={}){
  const root=new THREE.Group();root.name='toronto:bus-stops';
  const solid=new Batch(),glass=new Batch(),box=new THREE.BoxGeometry(1,1,1),cylinder=new THREE.CylinderGeometry(1,1,1,8);
  const obstacles=[],textures=[],materials=[],stops={};
  for(const stop of Object.values(STOPS)){
    const pose=source?stopPose(stop.id,source):stopPose(stop.id),right=rightOf(pose),fwd=forwardOf(pose),yaw=pose.heading;
    const at=(u,v)=>[pose.x+fwd[0]*u+right[0]*v,pose.z+fwd[1]*u+right[1]*v];
    const y0=height(...at(0,furniture.curb)),put=(u,v,y,size,color,batch=solid,shape=box)=>{const [x,z]=at(u,v);batch.add(shape,place(x,y,z,yaw-Math.PI/2,size),color);}; // size is [along the kerb, up, across it]
    // The pad: a pale paved strip along the kerb under the shelter and the pole.
    const pad=furniture.pad;put(0,furniture.curb+pad[1]/2-.1,y0+.04,[pad[0]*2,.08,pad[1]],SLAB);
    // The shelter: four posts, a roof in two slabs, glass at the back and the ends, a bench, a map case.
    const [su,sv]=furniture.shelter,v=furniture.curb+sv,width=SHELTER_HALF;
    for(const u of [-width,width])for(const w of [-.55,.55])put(su+u,v+w,y0+1.3,[.07,2.6,.07],METAL);
    put(su,v,y0+2.64,[width*2+.5,.1,1.5],METAL);put(su,v,y0+2.72,[width*2+.1,.07,1.2],ROOF);
    put(su,v+.58,y0+1.35,[width*2,2.0,.03],GLASS,glass);
    for(const u of [-width,width])put(su+u,v,y0+1.35,[.03,2.0,1.1],GLASS,glass);
    put(su-.4,v+.38,y0+.5,[2.6,.07,.38],BENCH);for(const u of [-1.5,.7])put(su+u,v+.38,y0+.25,[.07,.5,.32],METAL);
    put(su+1.5,v+.62,y0+1.4,[.9,1.2,.04],PANEL);put(su+1.5,v+.595,y0+1.55,[.7,.6,.02],0x4a86a8);
    put(width+su+2.7,v+.1,y0+.45,[.45,.9,.4],0x4b5357);put(width+su+2.7,v+.1,y0+.93,[.5,.06,.45],0x2d3336); // a bin, past the place where she waits
    const [sx,sz]=at(su,v+.5);
    obstacles.push({id:'bus:shelter:'+stop.id,sector:'toronto-bus',kind:'shelter',x:sx,z:sz,halfX:width+.1,halfZ:.12,yaw:yaw-Math.PI/2,height:2.6});
    const [bx,bz]=at(su-.4,v+.38);
    obstacles.push({id:'bus:bench:'+stop.id,sector:'toronto-bus',kind:'furniture',x:bx,z:bz,halfX:1.3,halfZ:.2,yaw:yaw-Math.PI/2,height:.5});
    // The pole: a red band on top, the board under it facing both ways along the kerb.
    const [pu,pv]=furniture.pole,[px,pz]=at(pu,furniture.curb+pv),py=height(px,pz);
    solid.add(cylinder,place(px,py+1.5,pz,0,[.045,3.0,.045]),METAL);solid.add(box,place(px,py+3.08,pz,yaw,[.5,.28,.5]),RED);
    obstacles.push({id:'bus:pole:'+stop.id,sector:'toronto-bus',kind:'furniture',x:px,z:pz,radius:.1,height:3.1});
    const texture=signTexture(stop);
    if(texture){
      textures.push(texture);const material=new THREE.MeshStandardMaterial({map:texture,roughness:.5});materials.push(material);
      for(const flip of [0,Math.PI]){
        const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1.5,.5),material);const along=yaw+Math.PI/2+flip;
        mesh.position.set(px+Math.sin(along)*.03,py+2.45,pz+Math.cos(along)*.03);mesh.rotation.y=along;mesh.name='toronto:bus-sign';root.add(mesh);
        solid.add(box,place(px+Math.sin(along)*-.012,py+2.45,pz+Math.cos(along)*-.012,along,[1.56,.56,.02]),METAL);
      }
    }
    stops[stop.id]={pose,pole:[px,pz],shelter:[sx,sz],stand:standPoint(stop.id,source)};
  }
  const add=(batch,material,name,shadow)=>{if(batch.empty){material.dispose();return;}const mesh=new THREE.Mesh(batch.geometry(),material);mesh.name=name;mesh.castShadow=shadow&&quality!=='low';mesh.receiveShadow=shadow;root.add(mesh);};
  add(solid,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8}),'toronto:bus-stops-solid',true);
  add(glass,new THREE.MeshStandardMaterial({vertexColors:true,transparent:true,opacity:.3,roughness:.1,metalness:.1,depthWrite:false}),'toronto:bus-stops-glass',false);
  box.dispose();cylinder.dispose();
  return {root,obstacles,stops,dispose(){root.removeFromParent();root.traverse(m=>{m.geometry?.dispose();m.material?.dispose();});for(const t of textures)t.dispose();for(const m of materials)m.dispose();}};
}
