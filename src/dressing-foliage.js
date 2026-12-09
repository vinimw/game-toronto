import * as THREE from 'three';
import {seeded} from './geo.js';
import {KIND,compose} from './dressing-mesher.js';
import {foliageTiles} from './entrance-dressing-textures.js';

// Sunlit palette: warm yellow-greens on top, cooler blue-greens underneath.
const leafGreens=[0x5f8a3c,0x7aa545,0x4c7b3a,0x93b552,0x6c9442,0x86a84a];

export const buffers=()=>({positions:[],normals:[],colors:[],uvs:[],kinds:[],indices:[]});
export function toGeometry(buffer){
  if(!buffer.positions.length)return null;
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(buffer.positions,3));
  geometry.setAttribute('normal',new THREE.Float32BufferAttribute(buffer.normals,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(buffer.colors,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(buffer.uvs.length?buffer.uvs:new Array(buffer.positions.length/3*2).fill(0),2));
  if(buffer.kinds.length)geometry.setAttribute('aKind',new THREE.Float32BufferAttribute(buffer.kinds,1));
  if(buffer.indices.length)geometry.setIndex(buffer.indices);
  return geometry;
}

function addCard(cards,tile,centre,a,b,shade,color){
  const [u0,v0,u1,v1]=tile,inset=.012,base=cards.positions.length/3;
  const corners=[[-1,-1,u0+inset,v0+inset],[1,-1,u1-inset,v0+inset],[1,1,u1-inset,v1-inset],[-1,1,u0+inset,v1-inset]];
  for(const [su,sv,u,v] of corners){
    cards.positions.push(centre.x+a.x*su+b.x*sv,centre.y+a.y*su+b.y*sv,centre.z+a.z*su+b.z*sv);
    cards.normals.push(shade.x,shade.y,shade.z);cards.colors.push(...color);cards.uvs.push(u,v);
  }
  cards.indices.push(base,base+1,base+2,base,base+2,base+3);
}

// A flowering or leafy shrub: dark core, an inner shell, a bright outer shell
// and a skirt of low leaves. Normals point away from the centre, so it shades
// like a rounded mass instead of flat cards.
export function bushCards(cards,solid,item,groundY,high){
  const rand=seeded(Math.round(item.x*73+item.z*41)+item.variant*7);
  const radius=item.size,height=radius*(.9+rand()*.35);
  const wx=.85+rand()*.35,wz=.85+rand()*.35,centreY=groundY+height*.45;
  const tint=new THREE.Color();
  solid.add(new THREE.IcosahedronGeometry(1,0),compose(new THREE.Matrix4(),[item.x,centreY-.04,item.z],[0,item.yaw,0],[radius*.62*wx,height*.42,radius*.62*wz]),0x35552f,{ground:groundY,kind:KIND.grass});
  const place=(tile,direction,distance,size,color,roll,lift=0)=>{
    const t1=Math.abs(direction.y)>.95?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0).cross(direction).normalize();
    const t2=direction.clone().cross(t1),c=Math.cos(roll),s=Math.sin(roll);
    const a=t1.clone().multiplyScalar(c).addScaledVector(t2,s).multiplyScalar(size/2);
    const b=t2.clone().multiplyScalar(c).addScaledVector(t1,-s).multiplyScalar(size/2);
    const centre=new THREE.Vector3(item.x+direction.x*radius*wx*distance,
      Math.max(groundY+.1,centreY+direction.y*height*.6*distance+lift),item.z+direction.z*radius*wz*distance);
    const shade=new THREE.Vector3(direction.x,direction.y*.75+.4,direction.z).normalize();
    addCard(cards,tile,centre,a,b,shade,color);
  };
  const sphere=(minY,spread)=>{
    const theta=rand()*Math.PI*2,phi=Math.acos(1-rand()*spread);
    return new THREE.Vector3(Math.sin(phi)*Math.cos(theta),Math.max(minY,Math.cos(phi)),Math.sin(phi)*Math.sin(theta)).normalize();
  };
  const leaf=(distance,sizeBase,spread,dim,minY=-.1)=>{
    const direction=sphere(minY,spread);
    tint.setHex(leafGreens[Math.floor(rand()*leafGreens.length)]);
    // Light grows with height; a warm cast on the sun side, a cool one below.
    const light=(.7+.55*(direction.y*.5+.5)+(rand()-.5)*.16)*dim;
    const warm=.04*direction.x-.03*direction.z;
    place(foliageTiles.leaves,direction,distance,sizeBase*(.8+rand()*.5)*(.85+radius*.3),
      [tint.r*light*(1+warm),tint.g*light,tint.b*light*(1-warm)],rand()*Math.PI*2);
  };
  for(let i=0;i<(high?10:6);i++)leaf(.55+rand()*.15,.7,1.4,.62);
  for(let i=0;i<Math.round((high?28:17)+radius*9);i++)leaf(.8+rand()*.24,.66,1.15,1);
  for(let i=0;i<6;i++){
    const theta=i*Math.PI/3+rand()*.5,direction=new THREE.Vector3(Math.cos(theta),.22,Math.sin(theta)).normalize();
    tint.setHex(leafGreens[i%leafGreens.length]);
    place(foliageTiles.leaves,direction,.98,.5+rand()*.2,[tint.r*.7,tint.g*.7,tint.b*.7],rand()*Math.PI*2,-height*.18);
  }
  if(item.flowering){
    for(let i=0;i<(high?12:7);i++){
      const direction=sphere(.15,.85),pink=rand()<.18,light=.94+rand()*.08,size=(i%3?.5:.34)+rand()*.2;
      place(foliageTiles.hydrangea,direction,.96+rand()*.14,size,pink?[light,light*.9,light*.94]:[light,light,light*.97],rand()*Math.PI*2);
    }
  }
}

// Ground cover: bent grass tufts with independent blades, and crossed flower cards.
export function groundCover(raw,cards,plan,terrain){
  const rand=seeded(4242),tint=new THREE.Color();
  for(const tuft of plan.tufts){
    const y=terrain.at(tuft.x,tuft.z),blades=11+Math.floor(rand()*6);
    tint.setHSL(.2+tuft.tone*.07,.44+tuft.tone*.14,.36+tuft.tone*.14);
    const reach=tuft.scale;
    for(let i=0;i<blades;i++){
      const angle=rand()*Math.PI*2,lean=rand()*Math.PI*2;
      const height=(.05+Math.pow(rand(),1.5)*.2)*reach,width=(.022+rand()*.014)*reach;
      const bx=tuft.x+Math.cos(angle)*.09*reach*rand(),bz=tuft.z+Math.sin(angle)*.09*reach*rand();
      const bend=height*(.35+rand()*.6);
      const tip=[bx+Math.cos(lean)*bend,y+height,bz+Math.sin(lean)*bend];
      const side=[-Math.sin(lean)*width,0,Math.cos(lean)*width];
      const base=raw.positions.length/3;
      raw.positions.push(bx-side[0],y-.015,bz-side[2],bx+side[0],y-.015,bz+side[2],...tip);
      for(let v=0;v<3;v++){
        raw.normals.push(0,1,0);raw.kinds.push(KIND.grass);raw.uvs.push(0,0);
        const k=v<2?.5+rand()*.15:1.05+rand()*.2;
        raw.colors.push(tint.r*k,tint.g*k*(v<2?1:1.04),tint.b*k*(v<2?1:.8));
      }
      raw.indices.push(base,base+1,base+2);
    }
  }
  for(const flower of plan.flowers){
    const y=terrain.at(flower.x,flower.z),size=.62*flower.scale,tile=foliageTiles[flower.kind];
    const shade=.9+rand()*.12,tint=flower.tint??[1,1,1];
    for(const turn of [0,Math.PI/3,Math.PI*2/3]){
      const dx=Math.cos(flower.yaw+turn)*size/2,dz=Math.sin(flower.yaw+turn)*size/2;
      const base=cards.positions.length/3,[u0,v0,u1,v1]=tile,inset=.012;
      const corners=[[-1,0,u0+inset,v0+inset],[1,0,u1-inset,v0+inset],[1,1,u1-inset,v1-inset],[-1,1,u0+inset,v1-inset]];
      for(const [s,h,u,v] of corners){
        cards.positions.push(flower.x+dx*s,y-.02+h*size,flower.z+dz*s);
        cards.normals.push(0,1,0);cards.colors.push(shade*tint[0],shade*tint[1],shade*tint[2]);cards.uvs.push(u,v);
      }
      cards.indices.push(base,base+1,base+2,base,base+2,base+3);
    }
  }
}
