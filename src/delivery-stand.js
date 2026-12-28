import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Spec 0231: the Special Deliveries stand, modelled in 3D after the owner's drawing (assets/delivery/station.png): a wooden kiosk with a green
// counter, a red and cream striped awning, shelves of parcels, a cork board on the side, a bell, a clipboard, a parcel and a mail sack.
// Illustrative, not surveyed. Local frame in metres: the counter faces +Z, the middle of the stand is the origin. One merged mesh and two small
// textured planes (the sign and the bicycle plaque) shared by every stand: building a stand costs three meshes, never new geometry.
export const STAND_FRONT_OFFSET=1.5; // metres from the stand's middle to the standing point in front of the counter (the counter's front is .9 m out)
const WOOD=0xa8672a,DARK_WOOD=0x6e3f1b,CREAM=0xf1e3bd,CARD=0xb9854a,CARD_DARK=0x9a6c3a;
// Two stands of one model, told apart by colour: where a parcel is picked up (green counter, red awning) and where it is handed over (blue).
export const STAND_STYLES=Object.freeze({
  pickup:{counter:0x587a6c,back:0x4f6b5f,accent:0xc4503a,glow:0xffb347,css:{back:'#4f6b5f',accent:'#c4503a'},lines:['SPECIAL','DELIVERIES']},
  dropoff:{counter:0x3f6f93,back:0x35607f,accent:0x2f6fb0,glow:0x8cc4ff,css:{back:'#35607f',accent:'#2f6fb0'},lines:['PARCEL','DROP-OFF']},
});

const colorize=(geometry,color)=>{
  const c=new THREE.Color(color),count=geometry.attributes.position.count,colors=new Float32Array(count*3);
  for(let i=0;i<count;i++){colors[i*3]=c.r;colors[i*3+1]=c.g;colors[i*3+2]=c.b;}
  geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
  return geometry;
};
const plain=geometry=>{const g=geometry.index?geometry.toNonIndexed():geometry;g.deleteAttribute('uv');return g;};
const box=(w,h,d,x,y,z,color,rx=0,ry=0)=>colorize(plain(new THREE.BoxGeometry(w,h,d)).rotateX(rx).rotateY(ry).translate(x,y,z),color);
const ball=(r,x,y,z,color,sy=1)=>colorize(plain(new THREE.SphereGeometry(r,10,8)).scale(1,sy,1).translate(x,y,z),color);

function signTexture(style){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=192;const ctx=canvas.getContext('2d');
  ctx.fillStyle='#f1e3bd';ctx.fillRect(0,0,512,192);
  ctx.strokeStyle='#b8742e';ctx.lineWidth=14;ctx.strokeRect(7,7,498,178);
  // the parcel icon at the left
  ctx.fillStyle='#c98d3d';ctx.fillRect(40,70,86,66);ctx.fillStyle='#e0aa5a';ctx.beginPath();ctx.moveTo(40,70);ctx.lineTo(60,46);ctx.lineTo(146,46);ctx.lineTo(126,70);ctx.fill();
  ctx.fillStyle='#8a5a22';ctx.fillRect(76,70,14,66);
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#4b2a17';
  ctx.font='900 62px Georgia, "Times New Roman", serif';ctx.fillText(style.lines[0],322,66);
  ctx.font='900 50px Georgia, "Times New Roman", serif';ctx.fillText(style.lines[1],318,126);
  ctx.fillStyle=style.css.accent;ctx.beginPath(); // the maple leaf, as a simple star
  for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?7:15;ctx.lineTo(466+Math.cos(a)*r,50+Math.sin(a)*r);}ctx.fill();
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;return texture;
}
function plaqueTexture(style){
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;const ctx=canvas.getContext('2d');
  ctx.fillStyle=style.css.back;ctx.fillRect(0,0,256,128);
  ctx.fillStyle='#f1e3bd';ctx.beginPath();ctx.ellipse(128,64,112,54,0,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle=style.css.accent;ctx.lineWidth=7;ctx.stroke();
  ctx.lineWidth=6;ctx.lineCap='round';ctx.strokeStyle=style.css.accent;
  for(const cx of [98,158]){ctx.beginPath();ctx.arc(cx,78,19,0,Math.PI*2);ctx.stroke();}
  ctx.beginPath();ctx.moveTo(98,78);ctx.lineTo(120,52);ctx.lineTo(158,78);ctx.moveTo(120,52);ctx.lineTo(146,52);ctx.stroke();
  ctx.fillStyle=style.css.accent;ctx.fillRect(138,34,26,22);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;return texture;
}

export function createStandKit(styleName='pickup'){
  const style=STAND_STYLES[styleName]??STAND_STYLES.pickup,GREEN=style.counter,RED=style.accent;
  const parts=[];
  // cabinet, trim and counter top
  parts.push(box(3.0,1.0,1.2,0,.5,0,GREEN),box(3.15,.1,1.3,0,.05,0,DARK_WOOD),box(3.3,.12,1.55,0,1.06,.12,WOOD));
  for(const x of [-1.5,1.5])parts.push(box(.14,1.0,1.3,x,.5,0,WOOD));
  parts.push(box(3.0,.09,.06,0,.96,.62,WOOD),box(3.0,.09,.06,0,.1,.62,WOOD));
  // posts, finials and the back wall with two shelves of parcels
  for(const x of [-1.5,1.5]){for(const z of [-.55,.6])parts.push(box(.14,1.4,.14,x,1.75,z,WOOD));parts.push(ball(.15,x,2.62,-.55,WOOD));}
  parts.push(box(3.0,1.3,.08,0,1.7,-.6,style.back),box(2.7,.06,.34,0,1.65,-.42,WOOD),box(2.7,.06,.34,0,2.2,-.42,WOOD));
  [[-.9,1.85,.5,.3],[-.2,1.8,.3,.22],[.6,1.85,.7,.3],[-.8,2.38,.45,.32],[.1,2.4,.65,.34],[1.0,2.36,.4,.26]].forEach(([x,y,w,h],i)=>parts.push(box(w,h,.3,x,y,-.42,i%2?CARD_DARK:CARD)));
  // the awning: ten sloping strips, red and cream, lower at the front
  const slope=.22;
  for(let i=0;i<10;i++)parts.push(box(.34,.06,2.1,-1.53+i*.34,2.52,.3,i%2?CREAM:RED,slope));
  parts.push(box(3.5,.1,.08,0,2.43,1.32,RED),box(3.5,.07,.1,0,2.42,1.31,CREAM)); // the front lip
  // the sign board over the awning
  parts.push(box(2.2,.86,.1,0,3.05,-.42,DARK_WOOD));
  // on the counter: two parcels, the clipboard and the bell
  parts.push(box(.46,.3,.4,-1.05,1.27,.15,CARD),box(.3,.2,.3,-.7,1.22,.3,CARD_DARK),box(.5,.03,.38,.15,1.14,.35,CREAM),box(.5,.02,.4,.15,1.13,.35,0x7a5a3a),
    ball(.13,.95,1.2,.3,0xd9a93a,.7),box(.24,.04,.24,.95,1.13,.3,0x333333));
  // on the ground: a big parcel at the left, the mail sack at the right, a hanging plant
  parts.push(box(.8,.75,.75,-1.95,.4,.45,CARD,0,.2),box(.55,.04,.4,-1.95,.78,.45,CREAM,0,.2),ball(.28,1.9,.34,.55,0xe3d3a8,1.2),ball(.07,1.9,.7,.55,0xe3d3a8),box(.14,.05,.1,1.9,.34,.82,RED));
  parts.push(box(.02,.7,.02,-1.35,2.1,.8,0x8a6a3a),ball(.2,-1.35,1.7,.8,0x3f8a3f,.75),box(.3,.12,.3,-1.35,1.85,.8,CREAM));
  // the cork board hinged at the right post
  parts.push(box(.08,1.0,.8,1.78,1.6,.2,DARK_WOOD,0,0),box(.05,.84,.64,1.83,1.6,.2,0xa9743c),box(.1,.18,.18,1.82,1.65,.3,0xf2efe6),box(.1,.14,.16,1.82,1.82,.0,0xf2efe6),box(.1,.28,.4,1.83,1.38,.2,0xcfe0c0));
  const geometry=mergeGeometries(parts);
  const material=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,emissive:style.glow,emissiveIntensity:0});
  const signMap=signTexture(style),plaqueMap=plaqueTexture(style);
  const signGeometry=new THREE.PlaneGeometry(2.0,.75),plaqueGeometry=new THREE.PlaneGeometry(1.2,.6);
  const signMaterial=new THREE.MeshLambertMaterial({map:signMap,emissive:style.glow,emissiveIntensity:0}),plaqueMaterial=new THREE.MeshLambertMaterial({map:plaqueMap});
  const triangles=geometry.attributes.position.count/3+4;
  return {
    triangles,
    // The warm glow of a stand that has work: 0 (off) to 1 (strongest), shared by all of them.
    glow(level){material.emissiveIntensity=signMaterial.emissiveIntensity=.01+level*.05;},
    // A new stand: three meshes over the shared geometry and materials.
    build(){
      const root=new THREE.Group();root.name='delivery-stand';
      const body=new THREE.Mesh(geometry,material);body.castShadow=body.receiveShadow=true;
      const sign=new THREE.Mesh(signGeometry,signMaterial);sign.position.set(0,3.05,-.36);
      const plaque=new THREE.Mesh(plaqueGeometry,plaqueMaterial);plaque.position.set(0,.5,.625);
      sign.frustumCulled=plaque.frustumCulled=false;
      root.add(body,sign,plaque);
      const back=new THREE.Mesh(signGeometry,signMaterial);back.position.set(0,3.05,-.48);back.rotation.y=Math.PI;root.add(back);
      return root;
    },
    dispose(){geometry.dispose();material.dispose();signGeometry.dispose();plaqueGeometry.dispose();signMaterial.dispose();plaqueMaterial.dispose();signMap.dispose();plaqueMap.dispose();},
  };
}

// ---- Placement and collision (pure, no scene) -------------------------------------------------------------------------------------------
const CAR_ROADS=new Set(['primary','secondary','tertiary','residential','unclassified']); // not 'service': alleys and driveways run along buildings
export const STAND_HALF_WIDTH=1.75,STAND_BACK=.65,STAND_FRONT=.9; // the footprint of the cabinet, posts and counter top, in the stand's frame
export const STREET_REACH=60; // metres: a road farther than this does not decide which way a stand faces

// From admin-mode.js nearestStreet(): {point (on the road), direction (its unit tangent)}. The way a stand at `point` faces: square to that road, towards it.
export function facingFromStreet(street,[x,z]){
  if(!street?.direction||!street.point)return null;
  let nx=-street.direction[1],nz=street.direction[0];
  if(nx*(street.point[0]-x)+nz*(street.point[1]-z)<0){nx=-nx;nz=-nz;}
  return [nx,nz];
}
// (The same, straight from OSM path features, for the park and for tests.) The way a stand at `point` should face: square to the nearest car road (the perpendicular of its segment, towards the road), never the
// slanted line to a segment's end. null when no road is within STREET_REACH.
export function directionToStreet(features,[x,z],reach=STREET_REACH){
  let best=null,bestD=reach;
  for(const f of features??[]){
    if(f.kind!=='path'||!CAR_ROADS.has(f.tags?.highway))continue;
    const pts=f.points;
    for(let i=1;i<pts.length;i++){
      const [ax,az]=pts[i-1],[bx,bz]=pts[i],vx=bx-ax,vz=bz-az,l2=vx*vx+vz*vz;
      if(!l2)continue;
      const t=Math.max(0,Math.min(1,((x-ax)*vx+(z-az)*vz)/l2)),cx=ax+vx*t,cz=az+vz*t,d=Math.hypot(cx-x,cz-z);
      if(d<bestD&&d>.01){
        const l=Math.sqrt(l2);let nx=-vz/l,nz=vx/l; // a normal of the segment
        if(nx*(cx-x)+nz*(cz-z)<0){nx=-nx;nz=-nz;} // the one that points to the road
        bestD=d;best=[nx,nz];
      }
    }
  }
  return best;
}
// Where a stand goes for a standing point and the way it faces ([dx,dz], unit, towards the street): behind the point, counter to the street,
// slid `lateral` metres along the street. The point stays in front of the counter.
export function standPlacement(point,facing,{offset=STAND_FRONT_OFFSET,lateral=0}={}){
  return {x:point[0]-facing[0]*offset+facing[1]*lateral,z:point[1]-facing[1]*offset-facing[0]*lateral,yaw:Math.atan2(facing[0],facing[1])};
}
// The footprint's sample points in the world; `free(x,z)` says whether the map allows walking there.
const SAMPLES=[-1.6,-.8,0,.8,1.6].flatMap(lx=>[-.55,.2,.85].map(lz=>[lx,lz]));
function freeShare(spot,free){
  const c=Math.cos(spot.yaw),s=Math.sin(spot.yaw);let n=0;
  for(const [lx,lz] of SAMPLES)if(free(spot.x+lx*c+lz*s,spot.z-lx*s+lz*c))n++;
  return n/SAMPLES.length;
}
export const standFits=(spot,free)=>freeShare(spot,free)===1;
// The placement with the most free ground under it: set back as far as the sidewalk allows, then slid along the street (a sidewalk is full of
// lamps, trees and poles, so a perfect fit may not exist: the least blocked one wins, the plain one on a tie).
export function choosePlacement(point,facing,free){
  let best=standPlacement(point,facing),bestShare=freeShare(best,free);
  if(bestShare===1)return best;
  for(const offset of [STAND_FRONT_OFFSET,1.3,1.15])for(const lateral of [0,1,-1,2,-2,3,-3,4,-4]){
    const spot=standPlacement(point,facing,{offset,lateral}),share=freeShare(spot,free);
    if(share>bestShare){best=spot;bestShare=share;if(share===1)break;}
  }
  return best;
}
// Whether a walker of `radius` at (x,z) overlaps a stand placed by standPlacement.
export function standBlocks({x:cx,z:cz,yaw},x,z,radius){
  const dx=x-cx,dz=z-cz,c=Math.cos(yaw),s=Math.sin(yaw),lx=dx*c-dz*s,lz=dx*s+dz*c;
  return Math.abs(lx)<=STAND_HALF_WIDTH+radius&&lz>=-STAND_BACK-radius&&lz<=STAND_FRONT+radius;
}
