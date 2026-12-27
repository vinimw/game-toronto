import * as THREE from 'three';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {seeded} from './geo.js';

// Brick "HIGH PARK" entrance sign on the park lawn beside the main gate, seen from Bloor St W
// (docs/specs/0016). Interpretation of the user's reference photo, not a surveyed object:
// low brick wall with a stone cap and a pale engraved plaque, boulders, purple ornamental
// grasses, a red and chartreuse foliage bed and green shrubs behind. Procedural only (no new
// files): four draw calls (brick, plaque, and the two vertex-coloured planting beds).
// Position: beside the main gate, not on it. The gate frame below is the line through the four
// gate piers (entranceGateBlocks): its centre, the axis along the piers (west → east) and the
// normal towards Bloor St W. The sign stands on the lawn just west of the west wing pier, the
// planting bed just east of the east one, both facing the street, both clear of the Bloor and
// Colborne Lodge Drive sidewalks and of the gate path.
export const GATE={x:-16.8,z:-118.87,axis:[.9713,-.2377],street:[-.2377,-.9713]};
const beside=(along,back)=>[GATE.x+GATE.axis[0]*along-GATE.street[0]*back,GATE.z+GATE.axis[1]*along-GATE.street[1]*back];
const facing=Math.atan2(GATE.street[0],GATE.street[1]); // local +Z (the front) towards Bloor
const [signX,signZ]=beside(-15.8,1.5),[bedX,bedZ]=beside(15.5,2);
export const parkSign={x:signX,z:signZ,yaw:facing,width:4.6,height:1.35,depth:.65};
export const parkBed={x:bedX,z:bedZ,yaw:facing,width:4.4};

const BRICK=[[176,92,58],[163,84,55],[187,104,66],[150,78,52],[171,98,70]];

function brickTexture(){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;
  const ctx=canvas.getContext('2d'),rand=seeded(4411);
  ctx.fillStyle='#b9aa92';ctx.fillRect(0,0,512,256); // mortar
  const rows=8,h=256/rows,w=64;
  for(let row=0;row<rows;row++){
    const offset=row%2?w/2:0;
    for(let x=-w;x<512+w;x+=w){
      const [r,g,b]=BRICK[Math.floor(rand()*BRICK.length)],shade=.9+rand()*.2;
      ctx.fillStyle=`rgb(${r*shade|0},${g*shade|0},${b*shade|0})`;
      ctx.fillRect(x+offset+3,row*h+3,w-6,h-6);
      ctx.fillStyle='rgba(60,30,15,.12)';ctx.fillRect(x+offset+3,row*h+h-7,w-6,4);
    }
  }
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.anisotropy=4;
  return texture;
}

function plaqueTexture(){
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=192;
  const ctx=canvas.getContext('2d');
  const stone=ctx.createLinearGradient(0,0,0,192);stone.addColorStop(0,'#ddd3bd');stone.addColorStop(1,'#c9bea6');
  ctx.fillStyle=stone;ctx.fillRect(0,0,1024,192);
  ctx.strokeStyle='#8f8470';ctx.lineWidth=6;ctx.strokeRect(14,14,996,164);
  ctx.font='bold 120px Georgia, "Times New Roman", serif';ctx.textAlign='center';ctx.textBaseline='middle';
  // Engraved letters: light lower-right edge, dark fill.
  ctx.fillStyle='#f3ecdc';ctx.fillText('HIGH PARK',515,103);
  ctx.fillStyle='#4a3a2a';ctx.fillText('HIGH PARK',512,100);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
  return texture;
}

const colorize=(geometry,color)=>{
  const c=new THREE.Color(color),count=geometry.attributes.position.count,colors=new Float32Array(count*3);
  for(let i=0;i<count;i++){colors[i*3]=c.r;colors[i*3+1]=c.g;colors[i*3+2]=c.b;}
  geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
  return geometry;
};
const plain=geometry=>{const g=geometry.index?geometry.toNonIndexed():geometry;g.deleteAttribute('uv');return g;};

function lump(rand,radius,squash,color,detail=1,rough=.22){
  // Welded first so the deformed surface gets smooth normals, then flattened for merging.
  const geometry=mergeVertices(new THREE.IcosahedronGeometry(radius,detail).deleteAttribute('uv').deleteAttribute('normal')),p=geometry.attributes.position;
  const seed=rand()*10;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const k=1+rough*Math.sin(x*3.1+seed)*Math.cos(z*2.7-seed)+rough*.5*Math.sin(y*4.3+seed*2);
    p.setXYZ(i,x*k,y*k*squash,z*k);
  }
  geometry.computeVertexNormals();
  return colorize(geometry.toNonIndexed(),color);
}

// A clump of thin bent blades (ornamental grass), base green fading to purple tips.
function grassClump(rand,height,count){
  const positions=[],colors=[],base=new THREE.Color(0x4f5a2c),tip=new THREE.Color(0x6e2f52),mid=new THREE.Color(0x8a4a63);
  for(let i=0;i<count;i++){
    const angle=rand()*Math.PI*2,lean=.25+rand()*.55,h=height*(.65+rand()*.45),w=.035+rand()*.02;
    const dx=Math.cos(angle),dz=Math.sin(angle),px=-dz*w,pz=dx*w;
    const segments=3,points=[];
    for(let s=0;s<=segments;s++){
      const t=s/segments,reach=lean*h*t*t;
      points.push([dx*reach,h*t*(1-.18*t*lean),dz*reach,1-t*.85]);
    }
    for(let s=0;s<segments;s++){
      const [ax,ay,az,aw]=points[s],[bx,by,bz,bw]=points[s+1];
      const ca=base.clone().lerp(s?mid:base,.5).lerp(tip,s/segments),cb=mid.clone().lerp(tip,(s+1)/segments);
      const quad=[[ax-px*aw,ay,az-pz*aw,ca],[ax+px*aw,ay,az+pz*aw,ca],[bx+px*bw,by,bz+pz*bw,cb],
        [ax-px*aw,ay,az-pz*aw,ca],[bx+px*bw,by,bz+pz*bw,cb],[bx-px*bw,by,bz-pz*bw,cb]];
      for(const [x,y,z,c] of quad){positions.push(x,y,z);colors.push(c.r,c.g,c.b);}
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  // Grass lit from above reads better than with per-blade normals.
  const n=geometry.attributes.normal;for(let i=0;i<n.count;i++)n.setXYZ(i,0,1,0);
  return geometry;
}

const at=(geometry,x,y,z,yaw=0)=>geometry.rotateY(yaw).translate(x,y,z);

// Only the wall and the two big boulders are solid, each no larger than its mesh (DOM-free, for tests).
export const SIGN_BOULDERS=[[-.8,.3,1.45,.8,.42],[2.55,.42,.7,.68,.6],[-2.35,.22,1.0,.4,.5]];
export const BED_BOULDERS=[[.6,.36,.3,.78,.55],[-1.6,.24,1.1,.5,.5],[2.1,.2,1.3,.38,.55]];
export const toWorld=({x,z,yaw},lx,lz)=>[x+lx*Math.cos(yaw)+lz*Math.sin(yaw),z-lx*Math.sin(yaw)+lz*Math.cos(yaw)]; // as Object3D.rotation.y
export function parkSignObstacles(sign=parkSign,bed=parkBed){
  const {x,z,yaw,width,height,depth}=sign;
  // Boulder radii are below the visual radius (lump radius × 0.76, the low point of the boulder noise).
  const rock=(place,[bx,,bz,r,squash],id)=>{const [rx,rz]=toWorld(place,bx,bz);
    return {id,sector:'toronto-park-sign',kind:'rock',x:rx,z:rz,radius:+(r*.74).toFixed(2),height:+(r*squash*2).toFixed(2)};};
  return [
    {id:'toronto-sign:wall',sector:'toronto-park-sign',kind:'wall',x,z,yaw,halfX:width/2,halfZ:depth/2,height:height+.12},
    rock(sign,SIGN_BOULDERS[0],'toronto-sign:boulder-0'),rock(sign,SIGN_BOULDERS[1],'toronto-sign:boulder-1'),
    rock(bed,BED_BOULDERS[0],'toronto-bed:boulder-0'),
  ];
}

// Purple fountain grass, a burgundy/red coleus carpet with chartreuse at one end, a few flowers,
// boulders and green shrubs behind: the planting vocabulary of the reference photo.
function plantBed(rand,parts,{width,boulders,grasses,carpetFrom=1.35,carpetDepth=1.35,chartreuse=-1.4,shrubs}){
  parts.push(colorize(plain(new THREE.CylinderGeometry(1,1,.06,20)).scale(width*.62,1,1.7).translate(0,.03,carpetFrom-.2),0x4a3426));
  for(const [bx,by,bz,r,squash] of boulders)parts.push(at(lump(rand,r,squash,0xb8a48a,1,.16),bx,by,bz,rand()*3));
  for(const [gx,gz,h] of grasses)parts.push(at(grassClump(rand,h,52),gx,0,gz));
  for(let i=0;i<70;i++){
    const gx=(rand()-.5)*width*1.2,gz=carpetFrom+rand()*carpetDepth,warm=rand();
    const color=gx<chartreuse&&warm<.75?[0xa7bf3a,0xbccd4a,0x93ad33][i%3]:[0x6d1f2e,0x82243a,0x5a1a2c,0x9a2f45,0x4b1a26][i%5];
    parts.push(at(lump(rand,.15+rand()*.12,.6,color,1,.35),gx,.1,gz));
  }
  for(let i=0;i<22;i++){
    const gx=(rand()-.5)*width*1.1,gz=carpetFrom+.25+rand()*(carpetDepth-.35);
    parts.push(at(colorize(plain(new THREE.IcosahedronGeometry(.055,0)),rand()<.6?0xd8323a:0xf0b43c),gx,.26+rand()*.08,gz));
  }
  const tone=new THREE.Color();
  for(const [sx,sz,r,color] of shrubs)for(let k=0;k<4;k++){
    const angle=rand()*Math.PI*2,reach=r*.45*rand(),size=r*(.55+rand()*.35);
    tone.setHex(color).offsetHSL((rand()-.5)*.03,0,(rand()-.5)*.08);
    parts.push(at(lump(rand,size,1.05+rand()*.25,tone.getHex(),2,.3),sx+Math.cos(angle)*reach,size*.95+(k===0?r*.35:0),sz+Math.sin(angle)*reach));
  }
}

export function buildParkSign(sign=parkSign,bed=parkBed){
  const {x,z,yaw,width,height,depth}=sign;
  const rand=seeded(90317),root=new THREE.Group();root.name='toronto:high-park-sign';
  root.position.set(x,0,z);root.rotation.y=yaw;
  const brick=brickTexture(),plaque=plaqueTexture();
  // Wall: brick body (front faces +Z), stone cap, plaque.
  const wallGeometry=new THREE.BoxGeometry(width,height,depth);
  const uv=wallGeometry.attributes.uv,pos=wallGeometry.attributes.position;
  for(let i=0;i<uv.count;i++){ // brick UVs in metres: one texture tile = 2.2 m × 0.62 m
    const px=pos.getX(i),py=pos.getY(i),pz=pos.getZ(i),side=Math.abs(Math.abs(px)-width/2)<1e-4;
    uv.setXY(i,(side?pz:px)/2.2,py/.62);
  }
  const wall=new THREE.Mesh(wallGeometry.translate(0,height/2,0),new THREE.MeshLambertMaterial({map:brick}));
  wall.castShadow=wall.receiveShadow=true;
  const plaqueMesh=new THREE.Mesh(new THREE.BoxGeometry(2.7,.52,.06).translate(0,height*.6,depth/2+.02),
    [null,null,null,null,new THREE.MeshLambertMaterial({map:plaque}),null].map(m=>m??new THREE.MeshLambertMaterial({color:0xcfc4ac})));
  plaqueMesh.castShadow=true;
  const parts=[
    colorize(plain(new THREE.BoxGeometry(width+.16,.12,depth+.14)).translate(0,height+.06,0),0x9b8a70),
    colorize(plain(new THREE.BoxGeometry(width+.1,.08,depth+.1)).translate(0,.04,0),0x7f705c),
  ];
  plantBed(rand,parts,{width,boulders:SIGN_BOULDERS,
    grasses:[[-1.95,1.0,1.15],[1.6,1.05,1.2],[2.35,1.6,.9],[-1.25,1.95,.8],[.85,2.05,.75]],
    shrubs:[[-3.0,-.6,.95,0x3e6b2c],[-1.5,-1.1,1.0,0x46742f],[.2,-1.3,1.05,0x3b6629],[1.8,-1.1,.95,0x4b7a33],
      [3.1,-.5,.85,0x527f36],[-.7,-2.4,1.4,0x2f5523],[1.7,-2.5,1.3,0x335a26]]});
  const planting=new THREE.Mesh(mergeGeometries(parts),new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
  // Sister bed east of the gate: same planting, no wall.
  const bedParts=[];
  plantBed(rand,bedParts,{width:bed.width,boulders:BED_BOULDERS,carpetFrom:.9,carpetDepth:1.2,chartreuse:1.2,
    grasses:[[-.9,.2,1.25],[1.7,.4,1.1],[-2.1,.5,.95],[.2,1.3,.8]],
    shrubs:[[-2.2,-1.3,1.05,0x3e6b2c],[-.4,-1.7,1.15,0x46742f],[1.5,-1.4,1.0,0x3b6629],[.6,-3.0,1.4,0x2f5523]]});
  const bedMesh=new THREE.Mesh(mergeGeometries(bedParts),planting.material);
  bedMesh.position.set(bed.x,0,bed.z);bedMesh.rotation.y=bed.yaw;bedMesh.castShadow=bedMesh.receiveShadow=true;
  planting.castShadow=true;planting.receiveShadow=true;
  root.add(wall,plaqueMesh,planting);
  root.updateMatrixWorld(true);
  const group=new THREE.Group();group.name='toronto:gate-planting';group.add(root,bedMesh);
  const obstacles=parkSignObstacles(sign,bed);
  const triangles=[wall,plaqueMesh,planting,bedMesh].reduce((sum,mesh)=>sum+(mesh.geometry.index?mesh.geometry.index.count:mesh.geometry.attributes.position.count)/3,0);
  return {root:group,obstacles,triangles,dispose(){
    group.removeFromParent();bedMesh.geometry.dispose();
    for(const mesh of [wall,plaqueMesh,planting]){mesh.geometry.dispose();for(const m of [mesh.material].flat())m.dispose();}
    brick.dispose();plaque.dispose();
  }};
}
