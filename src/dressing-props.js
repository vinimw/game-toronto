import * as THREE from 'three';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {KIND,box,compose,lathe,rod} from './dressing-mesher.js';

const woods=[0xa8713e,0x9b6a3a,0xb07c47,0x95633a,0xa66f3f,0xb4814b];
const iron=0x1f3328,ironLight=0x2a4636,darkWood=0x6a4228,stone=0x8f897d;
const wood=context=>({...context,kind:KIND.wood});
const metal=context=>({...context,kind:KIND.iron});

// Park bench: slatted seat and curved back on cast-iron scroll ends.
export function bench(mesher,base,context){
  for(let i=0;i<6;i++)box(mesher,base,[0,.455-i*.002,-.2+i*.078],[1.84,.032,.064],woods[i],wood(context),[.04,0,0]);
  for(let i=0;i<4;i++){
    const angle=-(.2+i*.07);
    box(mesher,base,[0,.6+i*.09,-.27-i*.022],[1.84,.07,.026],woods[(i+2)%6],wood(context),[angle,0,0]);
  }
  for(const x of [-.86,.86]){
    // front leg with a foot plate, back leg rising to the top rail, seat rail
    rod(mesher,base,[[x,.02,.22],[x,.44,.2]],.02,iron,metal(context),{sides:5});
    rod(mesher,base,[[x,.02,-.27],[x,.45,-.27],[x,.95,-.36]],.02,iron,metal(context),{segments:4,sides:5});
    rod(mesher,base,[[x,.43,-.27],[x,.43,.21]],.017,iron,metal(context),{sides:4});
    // scrolled armrest
    rod(mesher,base,[[x,.43,.21],[x,.58,.25],[x,.69,.14],[x,.68,-.02],[x,.64,-.2]],.016,ironLight,metal(context),{segments:7,sides:5});
    box(mesher,base,[x,.016,.22],[.06,.012,.1],iron,metal(context));
    box(mesher,base,[x,.016,-.27],[.06,.012,.1],iron,metal(context));
    box(mesher,base,[x*1.07,.7,.03],[.075,.03,.46],woods[1],wood(context));
  }
  for(const y of [.5,.78])rod(mesher,base,[[-.86,y,-.285],[.86,y,-.285]],.012,iron,metal(context),{sides:4});
}

// Park lamp: fluted post with collars, glowing lantern, scroll brackets and banners.
export function lamp(mesher,base,context,banners){
  lathe(mesher,base,[0,0,0],[[0,0],[.21,0],[.21,.06],[.17,.13],[.145,.4],[.11,.55],[.115,.6],[.085,.66],[.058,.78],
    [.052,2.6],[.075,2.64],[.075,2.72],[.052,2.76],[.048,3.3],[.1,3.34],[.11,3.4],[.07,3.44],[0,3.44]],8,iron,metal(context));
  lathe(mesher,base,[0,0,0],[[.13,.9],[.13,.96],[.1,1.0],[.09,1.0],[.09,.9]],8,ironLight,metal(context));
  // lantern: glass in a six-post frame under a pitched cap
  lathe(mesher,base,[0,3.44,0],[[0,0],[.24,0],[.23,.03],[.19,.05],[0,.05]],6,iron,metal(context));
  lathe(mesher,base,[0,3.48,0],[[.185,0],[.235,.44]],6,0xffe6aa,{...context,kind:KIND.glass});
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3,r0=.19,r1=.24;
    rod(mesher,base,[[Math.cos(a)*r0,3.46,Math.sin(a)*r0],[Math.cos(a)*r1,3.93,Math.sin(a)*r1]],.014,iron,metal(context),{sides:4});
  }
  lathe(mesher,base,[0,3.9,0],[[.29,0],[.3,.03],[.24,.09],[.1,.2],[.045,.26],[.06,.3],[.03,.36],[0,.4]],6,iron,metal(context));
  if(banners){
    rod(mesher,base,[[-.62,3.0,0],[-.45,3.04,0],[.45,3.04,0],[.62,3.0,0]],.016,iron,metal(context),{segments:6,sides:5});
    rod(mesher,base,[[0,2.9,0],[-.25,2.96,0],[-.4,3.04,0]],.012,iron,metal(context));
    rod(mesher,base,[[0,2.9,0],[.25,2.96,0],[.4,3.04,0]],.012,iron,metal(context));
    for(const x of [-.4,.4]){
      const cloth=new THREE.PlaneGeometry(.32,.9,2,5),position=cloth.attributes.position;
      for(let i=0;i<position.count;i++){
        const px=position.getX(i),py=position.getY(i);
        position.setZ(i,Math.sin(py*5.5+x*4)*.02+px*.02);
        // swallow-tail hem
        if(py<-.4)position.setY(i,py+Math.abs(px)*.18-.04);
      }
      cloth.computeVertexNormals();
      mesher.add(cloth,compose(base,[x,2.52,.03]),0x4c7556,{...context,kind:KIND.cloth});
      for(const turn of [0,Math.PI/2.4,-Math.PI/2.4,Math.PI*.82,-Math.PI*.82])
        box(mesher,base,[x+Math.sin(turn)*.045,2.62+Math.cos(turn)*.045,.062],[.034,.1,.004],0xefe6c8,{...context,kind:KIND.cloth},[0,0,-turn]);
      box(mesher,base,[x,2.17,.05],[.3,.025,.004],0xefe6c8,{...context,kind:KIND.cloth});
    }
  }
}

// Litter bin: banded drum with a domed lid.
export function bin(mesher,base,context){
  lathe(mesher,base,[0,0,0],[[0,0],[.24,0],[.25,.04],[.3,.78],[.31,.8],[.29,.8],[0,.8]],10,0x2a4a36,metal(context));
  for(const y of [.18,.6])lathe(mesher,base,[0,y,0],[[.268,0],[.275,.05],[.285,.05],[.282,0]],10,ironLight,metal(context));
  lathe(mesher,base,[0,0,0],[[.33,.8],[.34,.84],[.31,.9],[.2,.97],[.07,1.0],[.04,1.03],[.0,1.03]],10,0x1c3326,metal(context));
  rod(mesher,base,[[-.06,1.03,0],[0,1.1,0],[.06,1.03,0]],.012,iron,metal(context));
}

// Entrance sign: timber posts, hip roof and a painted board (texture added by the builder).
export function sign(mesher,base,context){
  for(const x of [-1.35,1.35]){
    box(mesher,base,[x,1.25,0],[.26,2.5,.26],darkWood,wood(context));
    mesher.add(new THREE.ConeGeometry(.24,.2,4).rotateY(Math.PI/4),compose(base,[x,2.6,0]),0x5a3920,wood(context));
    box(mesher,base,[x,.1,0],[.34,.2,.34],stone,{...context,kind:KIND.stone});
  }
  box(mesher,base,[0,2.28,0],[3.05,.22,.3],0x7a4d2d,wood(context));
  box(mesher,base,[0,1.4,-.02],[2.5,1.42,.1],0x1d3a2b,wood(context));
  for(const y of [2.1,.69])box(mesher,base,[0,y,.04],[2.56,.08,.14],0x7a4d2d,wood(context));
  for(const x of [-1.25,1.25])box(mesher,base,[x,1.4,.04],[.08,1.42,.14],0x7a4d2d,wood(context));
  mesher.add(new THREE.ConeGeometry(2.2,.6,4).rotateY(Math.PI/4),compose(base,[0,2.84,0],[0,0,0],[1,1,.52]),0x34553b,metal(context));
  box(mesher,base,[0,2.5,0],[3.5,.07,1.45],0x2a4631,metal(context));
  box(mesher,base,[0,3.16,0],[1.5,.07,.1],0x2a4631,metal(context));
  for(let i=0;i<7;i++){
    mesher.add(new THREE.IcosahedronGeometry(.17,1),compose(base,[-1.0+i*.34,.1,.55+(i%2)*.1],[0,i,0],[1,.62,.85]),
      i%3?0xa8a295:0x8f8a7e,{...context,kind:KIND.stone});
  }
}

// Value noise in 3D, enough to lump a rock without a library.
function lattice(x,y,z){
  const value=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;
  return value-Math.floor(value);
}
function noise3(x,y,z){
  const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z);
  const fx=x-ix,fy=y-iy,fz=z-iz,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy),sz=fz*fz*(3-2*fz);
  const mix=(a,b,t)=>a+(b-a)*t;
  const corner=(dx,dy,dz)=>lattice(ix+dx,iy+dy,iz+dz);
  return mix(mix(mix(corner(0,0,0),corner(1,0,0),sx),mix(corner(0,1,0),corner(1,1,0),sx),sy),
    mix(mix(corner(0,0,1),corner(1,0,1),sx),mix(corner(0,1,1),corner(1,1,1),sx),sy),sz);
}
const rockCache=new Map();
function rockGeometry(seed,detail=2){
  const key=seed+':'+detail;
  if(rockCache.has(key))return rockCache.get(key);
  const source=new THREE.IcosahedronGeometry(1,detail);
  source.deleteAttribute('normal');source.deleteAttribute('uv');
  const geometry=mergeVertices(source);
  const position=geometry.attributes.position,direction=new THREE.Vector3();
  for(let i=0;i<position.count;i++){
    direction.fromBufferAttribute(position,i).normalize();
    const lump=noise3(direction.x*1.4+seed,direction.y*1.4,direction.z*1.4)*.34+noise3(direction.x*3.6,direction.y*3.6+seed,direction.z*3.6)*.14;
    const radius=.82+lump;
    // Flatten the base so the stone sits in the soil instead of floating on it.
    position.setXYZ(i,direction.x*radius,Math.max(direction.y*radius,-.32),direction.z*radius);
  }
  geometry.computeVertexNormals();
  rockCache.set(key,geometry);
  return geometry;
}
const moss=new THREE.Color(0x4d7a35);
export function rock(mesher,x,y,z,item){
  const scale=item.scale,random=noise3(item.x*.37,0,item.z*.37);
  const stones=[[0,0,1,item.yaw],[Math.cos(item.yaw+2)*scale*.95,Math.sin(item.yaw+2)*scale*.95,.3+random*.2,item.yaw+1]];
  stones.forEach(([dx,dz,size,yaw],index)=>{
    const s=scale*size,seed=Math.floor((random+index)*9);
    mesher.add(rockGeometry(seed,index||scale<1.05?1:2),compose(new THREE.Matrix4(),[x+dx,y+.04*s,z+dz],[0,yaw,0],[.9*s,.58*s,.74*s]),stone,{
      kind:KIND.stone,ground:y-.2,
      paint:(point,normal,[r,g,b])=>{
        const top=THREE.MathUtils.smoothstep(normal.y,.35,.9),n=noise3(point.x*2.4,point.y*2.4,point.z*2.4);
        const m=top*(.35+.5*n);
        return [r*(1-m)+moss.r*m,g*(1-m)+moss.g*m,b*(1-m)+moss.b*m];
      },
    });
  });
}

// One fence bay: posts with caps, three rails, a brace and the wire panel (separate buffer).
export function fenceBay(mesher,base,length,slope,context,posts){
  const rise=Math.tan(slope);
  const at=(x,y)=>[x,y+x*rise,0];
  for(const y of [.38,.72,1.04])box(mesher,base,[0,y,0],[length,.075,.06],woods[Math.round(y*10)%6],wood(context),[0,0,slope]);
  rod(mesher,base,[at(-length/2+.1,.4),at(length/2-.1,1.02)],.022,0x7c5030,wood(context),{sides:5});
  for(const [px,py,pz] of posts){
    box(mesher,new THREE.Matrix4(),[px,py+.6,pz],[.13,1.2,.13],0x6e472a,wood({ground:py}));
    box(mesher,new THREE.Matrix4(),[px,py+1.22,pz],[.18,.045,.18],0x835632,wood({ground:py}));
  }
}
