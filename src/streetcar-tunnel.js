// Spec 0099: the two portals of St Clair West's underground streetcar station, drawn as what they are: the tracks go down a ramp between
// retaining walls, under the street, into a lit concrete tunnel that fades to black. They replace the 0087 box, which stood on flat ground.
// The street is cut open over the ramp (`cutOpening`): the ground is an 8 m grid, too coarse to be dug 7 m wide.
// ESTIMATED: the ramp's length, grade and finishes (src/streetcar-line.js `TUNNEL`); the portals' places are OSM's.
import * as THREE from 'three';
import {Batch,place,bar} from './toronto-batch.js';
import {groundY} from './toronto-ground.js';
import {CAR_HALF,TUNNEL} from './streetcar-line.js';

const WALL={inner:3.4,outer:3.78,parapet:.95};
const CONCRETE=0xa9a59c,CONCRETE_DARK=0x8b8780,JOINT=0x77736c,CAP=0xbdb9b0,FLOOR=0x7f7c76,STEEL=0x9a9690,METAL=0x3a3f42,YELLOW=0xe8b923,BLACK=0x17181a;

// The plan rectangle of a ramp's opening: centre, unit vector along it, half length and half width.
export function rampOpening(line,tunnel){
  const a=line.axis.at(tunnel.portal),b=line.axis.at(tunnel.top),l=Math.hypot(b.x-a.x,b.z-a.z);
  return {x:(a.x+b.x)/2,z:(a.z+b.z)/2,ux:(b.x-a.x)/l,uz:(b.z-a.z)/l,halfLength:l/2,halfWidth:(WALL.inner+WALL.outer)/2};
}
export const openingTouches=(o,[w,n,e,s])=>{const r=Math.hypot(o.halfLength,o.halfWidth);return o.x+r>w&&o.x-r<e&&o.z+r>n&&o.z-r<s;};
export function inOpening(o,x,z,pad=0){const dx=x-o.x,dz=z-o.z;return Math.abs(dx*o.ux+dz*o.uz)<o.halfLength+pad&&Math.abs(dz*o.ux-dx*o.uz)<o.halfWidth+pad;}

// Whether something of radius `r` at (x,z) stands clear of the streetcars of the line and of its ramps (spec 0138).
export function trackClear(line,x,z,r=.2){
  const [w,n,e,s]=line.box;if(x<w||x>e||z<n||z>s)return true;
  return line.route.project([x,z]).d>CAR_HALF+.25+r&&!line.tunnels.some(t=>inOpening(rampOpening(line,t),x,z,.3+r));
}

// The material no longer draws inside the opening (the fragments there are discarded). It wraps whatever the material already compiles.
export function cutOpening(material,o){
  const compile=material.onBeforeCompile,key=material.customProgramCacheKey;
  material.onBeforeCompile=function(shader,renderer){
    compile.call(this,shader,renderer);
    shader.uniforms.cutFrame={value:new THREE.Vector4(o.x,o.z,o.ux,o.uz)};shader.uniforms.cutHalf={value:new THREE.Vector2(o.halfLength,o.halfWidth)};
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vCutPlan;')
      .replace('#include <project_vertex>','#include <project_vertex>\nvCutPlan=(modelMatrix*vec4(transformed,1.0)).xz;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vCutPlan;\nuniform vec4 cutFrame;\nuniform vec2 cutHalf;')
      .replace('#include <clipping_planes_fragment>',`{vec2 d=vCutPlan-cutFrame.xy;if(abs(dot(d,cutFrame.zw))<cutHalf.x&&abs(d.y*cutFrame.z-d.x*cutFrame.w)<cutHalf.y)discard;}
#include <clipping_planes_fragment>`);
  };
  material.customProgramCacheKey=function(){return key.call(this)+'|cut-opening';};
  return material;
}

// The far ground (a coarse sheet just under the detailed tiles) is pushed below the ramps, or it would fill their openings.
export function sinkUnderRamps(geometry,line,cell){
  const position=geometry.attributes.position,openings=line.tunnels.map(t=>rampOpening(line,t));
  for(let i=0;i<position.count;i++)if(openings.some(o=>inOpening(o,position.getX(i),position.getZ(i),cell*1.5)))position.setY(i,position.getY(i)-TUNNEL.depth-3);
  position.needsUpdate=true;geometry.computeVertexNormals();
}

function signTexture(line){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=160;const c=canvas.getContext('2d');
  c.fillStyle='#1d2023';c.fillRect(0,0,1024,160);c.fillStyle='#c8102e';c.fillRect(0,0,190,160);
  c.fillStyle='#fff';c.textBaseline='middle';c.textAlign='center';c.font='bold 92px Arial, Helvetica, sans-serif';c.fillText(line.number,95,84);
  c.textAlign='left';c.font='bold 66px Arial, Helvetica, sans-serif';c.fillText(line.names.tunnel,222,84,780);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;return texture;
}
function stopSignTexture(){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256;const c=canvas.getContext('2d');
  c.fillStyle='#fff';c.fillRect(0,0,256,256);c.strokeStyle='#c8102e';c.lineWidth=20;c.beginPath();c.arc(128,92,66,0,7);c.stroke();
  c.fillStyle='#17181a';c.beginPath();c.arc(128,56,13,0,7);c.fill();c.fillRect(114,72,28,40);c.fillRect(114,108,11,32);c.fillRect(131,108,11,32);
  c.lineWidth=18;c.beginPath();c.moveTo(82,46);c.lineTo(174,138);c.stroke();
  c.textAlign='center';c.font='bold 33px Arial, Helvetica, sans-serif';c.fillText('STREETCARS',128,200,240);c.fillText('ONLY',128,236);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;return texture;
}

export function buildTunnel(line,tunnel,{sector='toronto-streetcar',quality='high',height=groundY}={}){
  const root=new THREE.Group();root.name='toronto:streetcar-tunnel:'+tunnel.name;
  const solid=new Batch(),lit=new Batch(),box=new THREE.BoxGeometry(1,1,1);
  const L=TUNNEL.length,end=L+TUNNEL.inside;
  // d metres down from the top of the ramp, r metres to the right of the axis (east-going).
  const p=(d,r)=>line.axis.at(tunnel.top-tunnel.dir*d,r),street=(d,r)=>{const q=p(d,r);return height(q.x,q.z);};
  const V=(d,r,y)=>{const q=p(d,r);return [q.x,y,q.z];},floor=d=>tunnel.floor(Math.max(.001,d));
  const yaw=d=>{const q=p(d,0);return Math.atan2(-q.dz,q.dx);};
  const side3=r=>{const a=p(L,0),b=p(L,r),l=Math.abs(r)||1;return [(a.x-b.x)/l,0,(a.z-b.z)/l];}; // from the wall towards the tracks
  const put=(d,r,y,size,color,batch=solid)=>{const q=p(d,r);batch.add(box,place(q.x,y,q.z,yaw(d),size),color);};
  // ---- The open ramp ----
  const STEP=3;
  solid.quad(V(-1.2,-WALL.inner,street(-1.2,0)+.035),V(0,-WALL.inner,floor(0)+.03),V(0,WALL.inner,floor(0)+.03),V(-1.2,WALL.inner,street(-1.2,0)+.035),FLOOR,[0,1,0]);
  for(let d=0;d<L-.01;d+=STEP){
    const e=Math.min(L,d+STEP),y0=floor(d),y1=floor(e);
    solid.quad(V(d,-WALL.inner,y0),V(e,-WALL.inner,y1),V(e,WALL.inner,y1),V(d,WALL.inner,y0),FLOOR,[0,1,0]);
    for(const t of [-1.75,1.75])for(const o of [-.7475,.7475])solid.quad(V(d,t+o-.05,y0+.05),V(e,t+o-.05,y1+.05),V(e,t+o+.05,y1+.05),V(d,t+o+.05,y0+.05),STEEL,[0,1,0]);
    for(const s of [-1,1]){
      const i=s*WALL.inner,o=s*WALL.outer,up=side3(s),out=up.map(v=>-v);
      const g0=street(d,o),g1=street(e,o),t0=g0+WALL.parapet*Math.min(1,.35+d/8),t1=g1+WALL.parapet*Math.min(1,.35+e/8);
      solid.quad(V(d,i,y0-.1),V(e,i,y1-.1),V(e,i,g1),V(d,i,g0),(d/STEP)%4<2?CONCRETE:CONCRETE_DARK,up);
      solid.quad(V(d,i,g0),V(e,i,g1),V(e,i,t1),V(d,i,t0),CAP,up);
      solid.quad(V(d,i,t0),V(e,i,t1),V(e,o,t1),V(d,o,t0),CAP,[0,1,0]);
      solid.quad(V(d,o,g0-.2),V(e,o,g1-.2),V(e,o,t1),V(d,o,t0),CONCRETE,out);
      // Panel joints and the railing on top.
      if(g0-y0>.6){const q=s*(WALL.inner-.012);solid.quad(V(d,q,y0),V(d+.09,q,y0),V(d+.09,q,g0),V(d,q,g0),JOINT,up);}
      put(d+.05,s*(WALL.inner+.19),t0+.28,[.05,.56,.05],METAL);
      solid.add(box,bar(V(d,s*(WALL.inner+.19),t0+.54),V(e,s*(WALL.inner+.19),t1+.54),.055),METAL);
    }
  }
  // Closing faces of the walls at the top of the ramp, in warning yellow and black.
  for(const s of [-1,1])for(let k=0;k<4;k++)put(-.03,s*(WALL.inner+.19),street(0,s*3.6)+.05+k*.09,[.06,.09,.4],k%2?BLACK:YELLOW);
  const signSpots=[-WALL.inner-.19,0,WALL.inner+.19];
  for(const r of signSpots)put(-.56,r,street(0,r)+1.05,[.06,2.1,.06],METAL);
  // ---- The portal: a thick concrete face across the ramp, the street passing over it ----
  const base=floor(L),mouth=base+TUNNEL.clear,brow=Math.max(street(L,-WALL.outer),street(L,WALL.outer))+1.35;
  put(L-.35,0,(mouth+brow)/2,[.9,brow-mouth,WALL.outer*2+1],CONCRETE);
  put(L-.35,0,brow+.1,[1.15,.22,WALL.outer*2+1.3],CAP);
  for(const s of [-1,1]){
    put(L-.5,s*(WALL.inner-.12),(base+brow)/2,[1.2,brow-base,.5],CONCRETE_DARK);        // pilasters
    put(L-1.13,s*(WALL.inner-.12),base+1.1,[.06,2.2,.36],YELLOW);                      // reflective edge of the mouth
    for(let k=0;k<5;k++)put(L-1.16,s*(WALL.inner-.12),base+.22+k*.44,[.03,.2,.37],BLACK);
    put(L-1.05,s*2.55,mouth-.42,[.25,.62,.3],BLACK);                                    // signal heads
  }
  for(let k=0;k<15;k++)put(L-.82,-WALL.inner+.5+k*.42,mouth+.09,[.05,.18,.42],k%2?BLACK:YELLOW); // clearance bar
  // ---- Inside: walls, roof and track bed under lamps, darker with every metre until nothing is left ----
  const light=d=>Math.max(.012,.62*Math.exp(-Math.max(0,d-L)/7)+.42*Math.exp(-Math.max(0,d-L)/26)-.05);
  const shade=(hex,k)=>new THREE.Color(hex).multiplyScalar(k);
  for(let d=L-.8;d<end;d+=2){
    const e=Math.min(end,d+2),y0=floor(d),y1=floor(e),lamp=Math.round((d-L)/2)%4===1?1.45:1,k=light(d)*lamp;
    lit.quad(V(d,-WALL.inner,y0),V(e,-WALL.inner,y1),V(e,WALL.inner,y1),V(d,WALL.inner,y0),shade(0x6f6b64,k*.8),[0,1,0]);
    lit.quad(V(d,-WALL.inner,y0+TUNNEL.clear),V(e,-WALL.inner,y1+TUNNEL.clear),V(e,WALL.inner,y1+TUNNEL.clear),V(d,WALL.inner,y0+TUNNEL.clear),shade(0x8b8578,k*.75),[0,-1,0]);
    for(const t of [-1.75,1.75])for(const o of [-.7475,.7475])lit.quad(V(d,t+o-.05,y0+.05),V(e,t+o-.05,y1+.05),V(e,t+o+.05,y1+.05),V(d,t+o+.05,y0+.05),shade(0xcfc8ba,Math.min(1,k*1.2)),[0,1,0]);
    for(const s of [-1,1]){
      lit.quad(V(d,s*WALL.inner,y0),V(e,s*WALL.inner,y1),V(e,s*WALL.inner,y1+TUNNEL.clear),V(d,s*WALL.inner,y0+TUNNEL.clear),shade(0xaaa290,k),side3(s));
      const q=s*(WALL.inner-.02);lit.quad(V(d,q,y0+1.05),V(e,q,y1+1.05),V(e,q,y1+1.3),V(d,q,y0+1.3),shade(0xb8202f,k),side3(s)); // the station's red band
      if(lamp>1)put(d+1,s*(WALL.inner-.1),y0+3.05,[1.3,.14,.14],new THREE.Color(0xfff0c9).multiplyScalar(Math.max(.2,Math.min(1,k*3))),lit);
    }
  }
  put(end,0,floor(end)+TUNNEL.clear/2,[.2,TUNNEL.clear+.6,WALL.inner*2+.6],0x000000,lit);
  for(const s of [-1,1])put(L-1.19,s*2.55,mouth-.3,[.04,.17,.17],s*tunnel.dir>0?0x35d873:0xff4030,lit);
  const add=(batch,material,name,shadow)=>{const mesh=new THREE.Mesh(batch.geometry(),material);mesh.name=name;mesh.castShadow=shadow&&quality!=='low';mesh.receiveShadow=shadow;root.add(mesh);return mesh;};
  add(solid,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9}),'toronto:streetcar-ramp',true);
  add(lit,new THREE.MeshBasicMaterial({vertexColors:true}),'toronto:streetcar-tunnel-inside',false);
  // Signs: the station's name over the mouth; "streetcars only" at the top of the ramp, one on each wall and one between the tracks.
  const plate=(texture,d,r,y,w,h)=>{
    if(!texture)return;
    const q=p(d,r),mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:texture,roughness:.5,side:THREE.DoubleSide}));
    mesh.position.set(q.x,y,q.z);mesh.rotation.y=Math.atan2(q.dx*tunnel.dir,q.dz*tunnel.dir);mesh.name='toronto:streetcar-sign';root.add(mesh);
  };
  plate(signTexture(line),L-.83,0,(mouth+.18+brow)/2,5.8,.9);
  const only=stopSignTexture();
  for(const r of signSpots)plate(only,-.62,r,street(0,r)+1.75,.62,.62);
  box.dispose();
  // She walks round the ramp, never down it: one solid from the mouth to its top.
  const o=rampOpening(line,tunnel);
  const obstacles=[{id:'streetcar:ramp:'+tunnel.name,sector,kind:'railway',x:o.x,z:o.z,halfX:o.halfLength+.8,halfZ:WALL.outer+.05,yaw:Math.atan2(-o.uz,o.ux),height:1.5}];
  return {root,obstacles,dispose(){root.removeFromParent();root.traverse(m=>{if(!m.isMesh)return;m.geometry.dispose();m.material.map?.dispose();m.material.dispose();});}};
}
