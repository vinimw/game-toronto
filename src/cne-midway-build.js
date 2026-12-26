// Spec 0174: what the CNE midway looks like (the plan is src/cne-midway.js). Every size and colour is ESTIMATED. Each streamed sector draws only the
// pieces whose position falls in it, in a few vertex-coloured meshes: one for the booths and stalls, one for the lane, one for the signs (a single
// atlas texture), one per animated ride (the wheel, the carousel, the swinger, the drop tower) and one `Points` object for the lamp halos at night.
// Motion lives in the vertex shader (the shared animation clock) and the lights in the fragment shader (`night.amount`): no per-frame JavaScript.
import * as THREE from 'three';
import {Batch,place,withLift,acquireTexture} from './toronto-batch.js';
import {groundY,drapeOnGround} from './toronto-ground.js';
import {clock,startClock} from './animation-clock.js';
import {night,lampHalos} from './night-lighting.js';
import {seeded} from './geo.js';
import {planMidway,groundTiles,hallTiles,PAVING,MIDWAY_ORIGIN,MIDWAY_YAW,AXIS_V,SIGNS,SIGN_COLUMNS,SIGN_ROWS,SIGN_TILE,signRect,AWNINGS,TOYS,BOOTH,STALL,LAMP_POLES} from './cne-midway.js';

const RED=0xc0252f,WHITE=0xf4efe2,STEEL=0xdfe3e6,DARK=0x2b3138,GOLD=0xe3b341,CREAM=0xe9dcc0,WARM=0xfff1c0;
const UNIT={box:new THREE.BoxGeometry(1,1,1),cyl:new THREE.CylinderGeometry(1,1,1,12),cone:new THREE.ConeGeometry(1,1,12),ico:new THREE.IcosahedronGeometry(1,0),
  ico1:new THREE.IcosahedronGeometry(1,1),ball:new THREE.SphereGeometry(1,7,5),cyl6:new THREE.CylinderGeometry(1,1,1,6),octa:new THREE.OctahedronGeometry(1,0),rod:new THREE.CylinderGeometry(1,1,1,4,1,true),tetra:new THREE.TetrahedronGeometry(1,0),net:new THREE.CylinderGeometry(1,.55,1,8,1,true)};
const BASE=new THREE.Matrix4().compose(new THREE.Vector3(MIDWAY_ORIGIN[0],0,MIDWAY_ORIGIN[1]),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),MIDWAY_YAW),new THREE.Vector3(1,1,1));

// A batch that also keeps, per vertex, how the vertex moves and glows (read by the material below):
// mode 0 still; 1 turns about the ride's axis; 2 keeps its pose while its hang point turns (a gondola); 3 turns and bobs (a horse);
// 4 swings out from its hang point and turns (a swing seat); 5 rides up and drops (the tower); 6 swings to and fro about the axis (the pirate
// ship). `glow` 1 makes a bulb, .5 a steady inside light.
class MoveBatch extends Batch{
  constructor(){super();this.mode=[];this.glow=[];this.centre=[];this.hang=[];this.state={mode:0,glow:0,centre:[0,0,0],hang:[0,0,0]};}
  _sync(from){const n=this.position.length/3-from,s=this.state;for(let i=0;i<n;i++){this.mode.push(s.mode);this.glow.push(s.glow);this.centre.push(...s.centre);this.hang.push(...s.hang);}}
  add(geometry,matrix,color){const from=this.position.length/3;super.add(geometry,matrix,color);this._sync(from);}
  tri(a,b,c,color,hint,uvs){const from=this.position.length/3;super.tri(a,b,c,color,hint,uvs);this._sync(from);}
  set(mode,glow=0,centre=[0,0,0],hang=[0,0,0]){this.state={mode,glow,centre,hang};}
  geometry(){
    const g=super.geometry();
    g.setAttribute('aMode',new THREE.Float32BufferAttribute(this.mode,1));g.setAttribute('aGlow',new THREE.Float32BufferAttribute(this.glow,1));
    g.setAttribute('aCentre',new THREE.Float32BufferAttribute(this.centre,3));g.setAttribute('aHang',new THREE.Float32BufferAttribute(this.hang,3));
    return g;
  }
}

const VERTEX_HEAD=`attribute float aMode;attribute float aGlow;attribute vec3 aCentre;attribute vec3 aHang;
uniform float uClock;uniform float uSpeed;uniform float uSwing;uniform float uLift;uniform vec3 uAxis;varying float vGlow;varying float vPhase;
vec3 rotA(vec3 v,vec3 k,float a){float c=cos(a),s=sin(a);return v*c+cross(k,v)*s+k*dot(k,v)*(1.-c);}
`;
const NORMAL_MOVE=`int mMode=int(aMode+.5);float mAng=uClock*uSpeed;
if(mMode==1||mMode==3||mMode==4)objectNormal=rotA(objectNormal,uAxis,mAng);
if(mMode==6)objectNormal=rotA(objectNormal,uAxis,uSwing*sin(mAng));`;
const POSITION_MOVE=`vGlow=aGlow;vPhase=dot(position,vec3(.71,.37,.53));
if(mMode==1){transformed=aCentre+rotA(transformed-aCentre,uAxis,mAng);}
else if(mMode==2){vec3 hung=aCentre+rotA(aHang-aCentre,uAxis,mAng);transformed+=hung-aHang;}
else if(mMode==3){transformed=aCentre+rotA(transformed-aCentre,uAxis,mAng);transformed.y+=.3*sin(uClock*2.3+aHang.x);}
else if(mMode==4){
  vec3 rad=aHang-aCentre;rad.y=0.;rad=normalize(rad);vec3 tan=vec3(rad.z,0.,-rad.x);
  vec3 swung=aHang+rotA(transformed-aHang,tan,-uSwing);
  transformed=aCentre+rotA(swung-aCentre,uAxis,mAng);}
else if(mMode==6){transformed=aCentre+rotA(transformed-aCentre,uAxis,uSwing*sin(mAng));}
else if(mMode==5){
  float p=fract(uClock/18.),h=p<.55?smoothstep(0.,.55,p):p<.68?1.:p<.82?1.-pow((p-.68)/.14,2.):0.;
  transformed.y+=uLift*h;}`;
const FRAGMENT_HEAD=`uniform float uClock;uniform float uNight;varying float vGlow;varying float vPhase;
`;
// `aGlow` 1 is a bulb (it twinkles, and burns bright after dark); a value of .5 is a steady inside light (a canopy's underside, a gondola).
const GLOW=`float blink=.62+.38*sin(uClock*3.2+vPhase*1.1),bulb=step(.75,vGlow);
float lit=mix(vGlow*(.5+uNight*1.6),.16+uNight*2.6*blink,bulb);
totalEmissiveRadiance+=diffuseColor.rgb*lit*step(.01,vGlow);`;
function rideMaterial({axis=[0,1,0],speed=0,swing=0,lift=0}={}){
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.62,metalness:.1,side:THREE.DoubleSide});
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{uClock:clock,uNight:night.amount,uAxis:{value:new THREE.Vector3(...axis)},uSpeed:{value:speed},uSwing:{value:swing},uLift:{value:lift}});
    shader.vertexShader=VERTEX_HEAD+shader.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n'+NORMAL_MOVE).replace('#include <begin_vertex>','#include <begin_vertex>\n'+POSITION_MOVE);
    shader.fragmentShader=FRAGMENT_HEAD+shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+GLOW);
  };
  material.customProgramCacheKey=()=>'cne-midway-ride';
  return material;
}

// The boards: one canvas for every sign, laid out by SIGNS (src/cne-midway.js).
function signAtlas(){
  if(typeof document==='undefined')return null;
  const [tw,th]=SIGN_TILE,canvas=document.createElement('canvas');canvas.width=tw*SIGN_COLUMNS;canvas.height=th*SIGN_ROWS;
  const c=canvas.getContext('2d');c.textAlign='center';c.textBaseline='middle';
  SIGNS.forEach((s,i)=>{
    const x=i%SIGN_COLUMNS*tw,y=Math.floor(i/SIGN_COLUMNS)*th;
    c.fillStyle=s.bg;c.fillRect(x,y,tw,th);
    c.strokeStyle=s.ink;c.lineWidth=3;c.strokeRect(x+5,y+5,tw-10,th-10);
    c.fillStyle=s.ink;for(let k=14;k<tw-8;k+=18){c.beginPath();c.arc(x+k,y+11,2.2,0,7);c.arc(x+k,y+th-11,2.2,0,7);c.fill();}
    let size=36;c.font=`bold ${size}px "Arial Black", Impact, "Helvetica Neue", sans-serif`;
    while(c.measureText(s.text).width>tw-34&&size>14){size-=2;c.font=`bold ${size}px "Arial Black", Impact, "Helvetica Neue", sans-serif`;}
    c.fillText(s.text,x+tw/2,y+th/2+2);
  });
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;return texture;
}
function signMaterial(map){
  const material=new THREE.MeshStandardMaterial({map,roughness:.65,emissive:0xffffff,emissiveMap:map});
  material.onBeforeCompile=shader=>{
    shader.uniforms.uNight=night.amount;
    shader.fragmentShader='uniform float uNight;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n\ttotalEmissiveRadiance*=.08+uNight*.9;');
  };
  material.customProgramCacheKey=()=>'cne-midway-sign';
  return material;
}

let cachedPlan=null;
export const midwayPlan=()=>cachedPlan??(cachedPlan=planMidway());

// A drawing frame in an item's own axes (x along its width, z towards the lane, y up) on top of the midway's frame.
function kit(batch,item,ground){
  const F=BASE.clone().multiply(place(item.u,0,item.v,item.yaw??0));
  const m=(x,y,z,yaw=0,s=[1,1,1],pitch=0,roll=0)=>F.clone().multiply(place(x,y,z,yaw,s,pitch,roll));
  const pt=(x,y,z)=>new THREE.Vector3(x,y,z).applyMatrix4(F).toArray();
  const k={
    b:batch,g:ground,F,m,pt,
    world:(x,y,z)=>{const p=pt(x,y,z);return [p[0],p[1]+ground,p[2]];},
    put:(geometry,x,y,z,s,c,yaw=0,pitch=0,roll=0)=>batch.add(geometry,m(x,y,z,yaw,s,pitch,roll),c),
    box:(x,y,z,sx,sy,sz,c,yaw=0)=>batch.add(UNIT.box,m(x,y,z,yaw,[sx,sy,sz]),c),
    rod:(x,y0,z,r,h,c)=>batch.add(UNIT.rod,m(x,y0+h/2,z,0,[r,h,r]),c),
    bar(p,q,r,c){
      const d=new THREE.Vector3(q[0]-p[0],q[1]-p[1],q[2]-p[2]),len=d.length();if(len<.01)return;
      const mat=new THREE.Matrix4().compose(new THREE.Vector3((p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2),new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()),new THREE.Vector3(r,len,r));
      batch.add(UNIT.rod,F.clone().multiply(mat),c);
    },
    tri:(a,b,c,col,hint=[0,1,0])=>batch.tri(pt(...a),pt(...b),pt(...c),col,new THREE.Vector3(...hint).transformDirection(F).toArray()),
    quad:(a,b,c,d,col,hint=[0,1,0])=>{k.tri(a,b,c,col,hint);k.tri(a,c,d,col,hint);},
  };
  return k;
}

export function buildCneMidway(sector,quality='high'){
  const plan=midwayPlan(),mine=plan.items.filter(i=>i.sector===sector),tiles=groundTiles().filter(t=>t.sector===sector),floorTiles=hallTiles().filter(t=>t.sector===sector);
  if(!mine.length&&!tiles.length&&!floorTiles.length)return null;
  startClock();
  const low=quality==='low',rand=seeded(173+Math.abs(Math.round((mine[0]??tiles[0]??floorTiles[0]).x))%997);
  const root=new THREE.Group();root.name='toronto:cne-midway:'+sector;
  const main=new MoveBatch(),signs=new Batch(),lawn=new Batch(),paved=new Batch(),rides=[],halos=[],resources=[];
  const atlas=typeof document==='undefined'?null:acquireTexture('cne-midway-signs',1,signAtlas);
  const bulbs=(k,list,colour=WARM,size=.16)=>{for(const [x,y,z] of list){main.set(0,1);k.put(UNIT.octa,x,y,z,[size*.7,size*.7,size*.7],colour);const w=k.world(x,y,z);halos.push(...w);}main.set(0);};

  // A sign quad in the item's frame, facing +z (or -z with `back`).
  const sign=(k,id,x,y,z,w,h,back=false)=>{
    const r=signRect(id);if(!r)return;
    const [u0,v0,u1,v1]=r,s=back?-1:1,a=[x-s*w/2,y-h/2,z],b=[x+s*w/2,y-h/2,z],c=[x+s*w/2,y+h/2,z],d=[x-s*w/2,y+h/2,z];
    signs.quad(k.pt(...a),k.pt(...b),k.pt(...c),k.pt(...d),0xffffff,new THREE.Vector3(0,0,s).transformDirection(k.F).toArray(),[[u0,v0],[u1,v0],[u1,v1],[u0,v1]]);
  };
  // A free-standing board on two posts (the name of a ride), facing +z, or -z with `back`.
  const board=(k,id,x,z,w,h,y=2.4,back=false)=>{
    const s=back?-1:1;
    k.box(x,y,z,w+.2,h+.2,.14,0x2a2f36);sign(k,id,x,y,z+s*.08,w,h,back);
    for(const e of [-1,1])k.rod(x+e*(w/2-.2),0,z,.07,y-h/2,STEEL);
  };
  // A soft toy: a body, a head, ears and arms (a body alone at low detail). `big` toys are smooth balls.
  const plush=(k,x,y,z,s,c,yaw=0,big=false)=>{
    const shape=big?UNIT.ball:UNIT.ico;
    k.put(shape,x,y,z,[.3*s,.27*s,.24*s],c,yaw);
    if(low)return;
    k.put(shape,x,y+.34*s,z,[.21*s,.2*s,.19*s],c,yaw);
    for(const e of [-1,1]){k.put(UNIT.tetra,x+e*.13*s,y+.54*s,z,[.07*s,.09*s,.06*s],c,yaw);k.put(UNIT.tetra,x+e*.31*s,y+.02*s,z+.05*s,[.09*s,.13*s,.09*s],c,yaw);}
  };
  const stripes=(k,n,x0,x1,yb,zb,yf,zf,a,b,valance=true)=>{ // a striped awning, high at the back, low at the front, with a scalloped edge
    for(let i=0;i<n;i++){
      const xa=x0+(x1-x0)*i/n,xb=x0+(x1-x0)*(i+1)/n,col=i%2?b:a;
      k.quad([xa,yb,zb],[xb,yb,zb],[xb,yf,zf],[xa,yf,zf],col,[0,1,.2]);
      if(valance)k.tri([xa,yf,zf],[xb,yf,zf],[(xa+xb)/2,yf-.34,zf+.02],col,[0,0,1]);
    }
  };

  function booth(k,it){
    const W=BOOTH.width,D=BOOTH.depth,[a,b]=AWNINGS[it.tone%AWNINGS.length],wall=[0xf0e3c4,0xdcecf2,0xf6e2e6,0xe2f0d6][it.tone%4];
    main.set(0,.5); // the back wall and the prizes are lit from inside
    k.box(0,1.6,-D/2+.08,W,3.2,.16,wall);
    for(const s of [-1,1])k.box(s*(W/2-.08),1.5,0,.16,3,D,0xcdbf9f);
    main.set(0);
    backOf(k,W,D,a,b,1);
    k.box(0,.55,D/2-.45,W,1.1,.9,a);k.box(0,1.13,D/2-.45,W+.14,.08,1.04,0xf3ead2);
    k.box(0,.04,0,W,.08,D,0x77706a); // the floor
    stripes(k,10,-W/2-.2,W/2+.2,3.4,-D/2,2.55,D/2+.9,a,b);
    for(const s of [-1,1])k.rod(s*(W/2+.05),0,D/2+.8,.06,2.6,STEEL);
    // The header board along the front of the awning, with the game's name, and the bulbs along its top edge.
    k.box(0,3.2,D/2+.93,W,1.25,.12,0x2a2f36);sign(k,it.sign,0,3.2,D/2+1.0,4.7,1.17);
    bulbs(k,Array.from({length:9},(_,i)=>[-W/2+.12+i*(W-.24)/8,3.86,D/2+.95]));
    // Prizes on the back wall: shelves of soft toys, and two big ones at the top corners.
    main.set(0,.5);
    const rows=it.type==='balloons'?[3.05]:low?[1.9,2.65]:[1.5,2.25,3.0];
    if(it.type==='balloons'){
      for(let i=0;i<7;i++)for(let j=0;j<4;j++)k.put(UNIT.octa,-2.4+i*.8+(j%2)*.25,1.35+j*.45,-D/2+.28,[.25,.29,.25],TOYS[(i*3+j*2+it.tone)%TOYS.length]);
    }
    rows.forEach((y,r)=>{
      k.box(0,y-.28,-D/2+.34,W-.5,.05,.5,0xb78a55);
      const count=low?3:r%2?4:5,span=4.3,step=span/4;
      for(let i=0;i<count;i++){const x=count===5?-2.15+i*step:-1.6+i*step*1.07;plush(k,x,y,-D/2+.36,1,TOYS[Math.floor(rand()*TOYS.length)],(rand()-.5)*.4);}
    });
    if(!low)for(const s of [-1,1])plush(k,s*2.15,2.85,-D/2+.62,2,TOYS[Math.floor(rand()*TOYS.length)],s*.2,true);
    main.set(0);
    // What the game is, on the counter and in front of the wall.
    switch(it.type){
      case 'ring-toss':
        for(let i=0;i<4;i++)for(let j=0;j<3;j++)k.put(UNIT.cyl6,-1.35+i*.9,.98+.2+.2,-.2-j*.5+.5,[.055,.4,.055],TOYS[(i+j*2)%TOYS.length]);
        k.box(0,.52,.2,3.7,.08,1.7,0xb78a55);k.box(0,.3,.2,3.4,.5,1.5,0x8a5a32);
        break;
      case 'hoops':
        k.box(0,2.55,-D/2+.3,1.9,1.2,.1,0xf6f1e4);k.box(0,2.45,-D/2+.35,.9,.55,.08,RED);
        for(let i=0;i<14;i++){const t=i/14*Math.PI*2,t2=(i+1)/14*Math.PI*2;k.bar([Math.cos(t)*.45,2.2,-D/2+.8+Math.sin(t)*.45],[Math.cos(t2)*.45,2.2,-D/2+.8+Math.sin(t2)*.45],.025,0xf07a2a);}
        k.put(UNIT.net,0,1.95,-D/2+.8,[.42,.5,.42],0xf6f1e4);
        for(let i=0;i<4;i++)k.put(UNIT.ico1,-.9+i*.6,1.35,D/2-.5,[.2,.2,.2],0xe87a2a);
        break;
      case 'cans':
        {let y=1.0;for(let row=4;row>=1;row--){for(let i=0;i<row;i++)k.put(UNIT.cyl6,(i-(row-1)/2)*.36,y+.14,.2,[.15,.28,.15],TOYS[(row*2+i)%TOYS.length]);y+=.28;}
         for(let i=0;i<3;i++)k.put(UNIT.ico,-.6+i*.6,1.1,D/2-.45,[.14,.14,.14],WHITE);}
        break;
      case 'ducks':
        k.put(UNIT.cyl,0,.35,.4,[1.4,.7,1.1],0x2a9ec9);k.put(UNIT.cyl,0,.72,.4,[1.28,.04,1],0x7fd4ee);
        for(let i=0;i<8;i++){const t=i/8*Math.PI*2,x=Math.cos(t)*.85,z=.4+Math.sin(t)*.65;
          k.put(UNIT.ico,x,.86,z,[.14,.1,.16],0xf6d21a);k.put(UNIT.ico,x+.07,.99,z,[.08,.08,.08],0xf6d21a);k.put(UNIT.tetra,x+.17,.99,z,[.05,.03,.04],0xf08a2a);}
        break;
      default: // balloons: a rail of darts on the counter
        for(let i=0;i<5;i++)k.bar([-1+i*.5,1.2,D/2-.5],[-1+i*.5,1.2,D/2-.9],.02,0xd7263d);
    }
  }

  function stall(k,it){
    const W=STALL.width,D=STALL.depth,[a,b]=AWNINGS[it.tone%AWNINGS.length];
    k.box(0,1.7,-D/2+.08,W,3.4,.16,CREAM);for(const s of [-1,1])k.box(s*(W/2-.08),1.6,0,.16,3.2,D,0xcdbf9f);
    k.box(0,.55,D/2-.5,W,1.1,1,a);k.box(0,1.13,D/2-.5,W+.14,.08,1.12,0xf3ead2);k.box(0,.04,0,W,.08,D,0x77706a);
    // Pitched roof: two striped slopes and a gable board.
    const ridge=4.15,eave=3.05;
    for(let i=0;i<10;i++){
      const xa=-W/2-.2+(W+.4)*i/10,xb=-W/2-.2+(W+.4)*(i+1)/10,col=i%2?b:a;
      k.quad([xa,ridge,0],[xb,ridge,0],[xb,eave,D/2+.7],[xa,eave,D/2+.7],col,[0,1,.5]);
      k.quad([xa,ridge,0],[xb,ridge,0],[xb,eave,-D/2-.1],[xa,eave,-D/2-.1],col,[0,1,-.5]);
      k.tri([xa,eave,D/2+.7],[xb,eave,D/2+.7],[(xa+xb)/2,eave-.34,D/2+.72],col,[0,0,1]);
    }
    k.box(0,3.65,D/2+.78,W,1.2,.12,0x2a2f36);sign(k,it.sign,0,3.65,D/2+.85,4.5,1.12);
    for(const s of [-1,1])k.rod(s*(W/2+.05),0,D/2+.6,.07,3.1,STEEL);
    bulbs(k,Array.from({length:9},(_,i)=>[-W/2+.12+i*(W-.24)/8,4.3,D/2+.8]));
    // A fryer, a rack of treats on the counter and a menu board behind it.
    k.box(-1.5,.9,-.5,1.4,1.0,.9,0x9aa1a8);k.box(1.2,.8,-.6,1.8,.8,.8,0x7d868d);
    for(let i=0;i<7;i++)k.put(UNIT.cyl6,-2+i*.62,1.22,D/2-.5,[.2,.08,.2],i%2?0xe58aa8:0xb7793f);
    k.box(.9,2.1,-D/2+.2,2.4,1.1,.06,0x20262c);
    for(let i=0;i<5;i++)k.box(-.1+i*.45,2.3,-D/2+.25,.34,.05,.02,TOYS[i]);
    for(let i=0;i<5;i++)k.box(-.1+i*.45,2.0,-D/2+.25,.34,.05,.02,0xf6f1e4);
    backOf(k,W,D,a,b,2);
  }
  // The back of a stall or booth, which the paths behind it see: a painted band, a service door, a vent on the roof, gas bottles, a cooler and a bin.
  function backOf(k,W,D,a,b,kind){
    const z=-D/2-.04;
    k.box(0,.7,z,W,1.4,.08,a);k.box(0,1.45,z,W+.06,.1,.12,0xf3ead2);
    k.box(-W/2+1.2,1.15,z-.05,1.1,2.3,.1,0x4a525a);k.box(-W/2+1.2,2.35,z-.06,1.3,.12,.12,STEEL);k.box(-W/2+1.5,1.2,z-.12,.08,.16,.06,GOLD);
    if(!low)for(let i=0;i<5;i++)k.box(W/2-1.9+i*.42,2.6,z-.02,.3,.5,.05,i%2?b:a);
    if(kind===2&&!low){
      k.put(UNIT.cyl6,W/2-.6,.55,z-.4,[.2,1.1,.2],0x9aa1a8);k.put(UNIT.cyl6,W/2-1.05,.55,z-.4,[.2,1.1,.2],0x9aa1a8);
      k.put(UNIT.cyl6,W/2-.6,1.14,z-.4,[.1,.08,.1],0x4a525a);k.put(UNIT.cyl6,W/2-1.05,1.14,z-.4,[.1,.08,.1],0x4a525a);
      k.box(0,.3,z-.45,1,.6,.6,0x3f8fd0);k.box(0,.62,z-.45,1.04,.06,.64,WHITE);
      k.put(UNIT.cyl6,0,4.25,-D/4,[.35,.5,.35],0x9aa1a8);k.put(UNIT.cyl6,0,4.55,-D/4,[.5,.06,.5],0x7d868d);
    }
  }

  function gate(k,it){
    const half=it.half,len=half*2+1.6,[,fill]=[0,SIGNS.find(s=>s.id===it.sign)?.bg??'#b3202f'],boardColour=new THREE.Color(fill);
    for(const s of [-1,1]){
      for(let i=0;i<7;i++)k.box(s*half,.48+i*.95,0,1.5,.95,1.5,i%2?WHITE:RED);
      k.box(s*half,7.0,0,2,.4,2,GOLD);k.put(UNIT.ico1,s*half,7.55,0,[.55,.55,.55],GOLD);
      for(let i=0;i<6;i++){const x=s*half+(i%3-1)*.55,y=5.4+(i%2)*.7;k.put(UNIT.ico,x,y+1.6,1.1,[.24,.28,.24],TOYS[(i*2+(s>0?1:0))%TOYS.length]);k.bar([x,.9,1.1],[x,y+1.35,1.1],.012,WHITE);}
    }
    k.box(0,7.7,0,len,2.8,.4,boardColour);
    const w=Math.min(len-3,11);sign(k,it.sign,0,7.7,.22,w,w/4);sign(k,it.sign,0,7.7,-.22,w,w/4,true);
    const edge=[];for(let x=-half+.2;x<=half;x+=1){edge.push([x,9.18,.1],[x,6.22,.1]);}
    for(let y=6.6;y<9.1;y+=.8)for(const s of [-1,1])edge.push([s*(half+.6),y,.1]);
    bulbs(k,edge);
  }
  function tickets(k,it){
    k.box(0,1.4,0,2.8,2.8,2.1,0xf2e8cf);k.box(0,1.55,1.06,1.6,1,.06,0x1c2229);k.box(0,1.0,1.2,2.8,.12,.5,0x8a5a32);
    stripes(k,6,-1.6,1.6,3.5,-.2,3.0,1.45,RED,WHITE);
    k.box(0,3.85,-.15,2.9,.72,.1,0x2a2f36);sign(k,it.sign,0,3.85,-.07,2.8,.7);
    bulbs(k,Array.from({length:5},(_,i)=>[-1.4+i*.7,2.95,1.47]));
  }
  function striker(k,it){
    k.box(0,.25,0,2.4,.5,2.2,RED);k.put(UNIT.cyl,0,.55,.55,[.5,.12,.5],0x3a3f47);
    const colours=[0x2e9e5b,0x7bc96f,0xf4c430,0xf08a3c,0xd7263d];
    for(let i=0;i<5;i++)k.box(0,1.2+i*1.5,-.25,.7,1.5,.2,colours[i]);
    k.box(0,5,-.42,.2,9.5,.1,0xf6f1e4);k.put(UNIT.ico1,0,9.3,-.05,[.4,.4,.4],GOLD);k.put(UNIT.cyl,0,9.65,-.05,[.12,.14,.12],GOLD);
    k.box(0,10.7,-.3,2.6,.7,.12,0x2a2f36);sign(k,it.sign,0,10.7,-.22,2.5,.62);
    k.bar([.9,.5,1],[1.7,1.9,.8],.07,0x8a5a32);k.put(UNIT.cyl,.9,.5,1,[.25,.3,.25],0x8a5a32,0,0,Math.PI/2);
    bulbs(k,Array.from({length:10},(_,i)=>[.42,1.4+i*.85,-.25]));
  }
  function lights(k,it){
    // Two lamp poles across the lane and strings of bulbs and pennants overhead: across the lane, and along it to the next pair.
    const side=7.05,top=5.5,list=[];
    for(const s of [-1,1]){k.rod(0,0,s*side,.09,top,0x3a3f47);k.box(0,top+.1,s*side,.4,.2,.4,0x3a3f47);}
    const strand=(p,q,sag,count,flags)=>{
      const at=t=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t-sag*4*t*(1-t),p[2]+(q[2]-p[2])*t];
      for(let i=0;i<=count;i++)list.push(at(i/count));
      if(flags)for(let i=0;i<count;i++){
        const A=at((i+.2)/count),B=at((i+.8)/count),C=[(A[0]+B[0])/2,Math.min(A[1],B[1])-.42,(A[2]+B[2])/2];
        k.tri(A,B,C,TOYS[(i*3+Math.abs(Math.round(it.u)))%TOYS.length],[0,0,1]);k.tri(A,C,B,TOYS[(i*3+Math.abs(Math.round(it.u)))%TOYS.length],[0,0,-1]);
      }
    };
    strand([0,top,-side],[0,top,side],1.2,12,false);
    if(it.next)for(const s of [-1,1])strand([0,top,s*side],[it.next,top,s*side],.8,Math.max(2,Math.round(it.next/1.1)),true);
    bulbs(k,list,WARM,.15);
  }
  // A row of arcade cabinets along u, their screens facing +z: a dark body in the row's colour, a lit screen, a marquee, a joystick and buttons.
  function arcade(k,it){
    const L=it.halfU*2,n=Math.floor(L/1.15),colours=[0x2a3b8f,0x8f2a62,0x1f7a5a,0x7a3fa0,0xb3552a,0x2a7a9a],lit=[0x7cf0ff,0xffd23f,0xff7ad1,0x8dff7c];
    for(let i=0;i<n;i++){
      const x=-L/2+.575+i*1.15,c=colours[(i+it.tone*2)%colours.length],sc=lit[(i*3+it.tone)%lit.length];
      k.box(x,.55,0,1,1.1,.95,c);k.box(x,1.55,-.12,1,1.8,.7,c);
      k.box(x,.98,.52,.96,.12,.35,0x1c2229);
      main.set(0,.5);k.box(x,1.62,.26,.8,.6,.06,sc);k.box(x,2.34,.1,.9,.32,.3,sc);main.set(0);
      if(!low){k.box(x-.2,1.08,.5,.06,.16,.06,0xd7263d);for(let b=0;b<3;b++)k.put(UNIT.ball,x+.06+b*.13,1.06,.52,[.06,.04,.06],[0xf4c430,0x2e9e5b,0x1d6fb8][b]);}
    }
  }
  function bench(k){
    k.box(0,.5,0,1.8,.08,.5,0x8a5a32);k.box(0,.9,-.22,1.8,.5,.06,0x8a5a32);
    for(const s of [-1,1])k.box(s*.8,.25,0,.08,.5,.5,0x3a3f47);
  }
  function bin(k){k.put(UNIT.cyl,0,.5,0,[.34,1,.34],0x2e9e5b);k.put(UNIT.cyl,0,1.02,0,[.37,.06,.37],0x1f6e3f);}

  // A tree of the lawn: a round one (a trunk and two lumps of leaves) or a conifer (three stacked cones).
  function tree(k,it){
    const z=it.size,leaf=[0x4f8f45,0x5b9a4a,0x43803f][Math.floor(it.u*7)%3];
    k.put(UNIT.cyl6,0,1.1*z,0,[.2*z,2.2*z,.2*z],0x6b4a2f);
    if(it.type==='conifer'){
      (low?[[2.2,1.9,3.4],[4.0,1.3,2.4]]:[[2.0,1.9,2.4],[3.3,1.55,2.0],[4.4,1.15,1.7]]).forEach(([y,r,h])=>k.put(UNIT.cone,0,y*z,0,[r*z,h*z,r*z],0x2f6a45));
    }else{
      k.put(low?UNIT.ico:UNIT.ico1,0,3.5*z,0,[1.9*z,1.7*z,1.9*z],leaf);if(!low)k.put(UNIT.ico1,.8*z,3.0*z,.4*z,[1.2*z,1.1*z,1.2*z],0x4a8a42);
    }
  }
  function hedge(k,it){
    k.box(0,.55,0,it.halfU*2,1.1,it.halfV*2,0x3f7a3a);k.box(0,1.12,0,it.halfU*2-.1,.14,it.halfV*2-.1,0x4f8f45);
  }

  // ---- The rides. ---------------------------------------------------------------------------------------------
  function ride(it,g,body){
    const batch=new MoveBatch(),k=kit(batch,it,g);body(k,batch);
    return batch;
  }
  const hubAxis=AXIS_V;
  function wheel(it,g){
    const R=it.radius,H=R+2.6,N=20,zs=[-1.7,1.7];
    const batch=ride(it,g,(k,b)=>{
      const hub=k.world(0,H,0),P=(a,z,r=R)=>[Math.cos(a)*r,H+Math.sin(a)*r,z];
      b.set(0);
      for(const z of [-3.3,3.3])for(const s of [-1,1]){
        k.bar([0,H,z],[s*9.4,0,z*1.2],.34,STEEL);k.box(s*9.4,.18,z*1.2,1.9,.36,1.4,0x7d868d);
        const t=7/H;k.bar([s*9.4*(1-t),7,z*(1+.2*t)],[0,7,z*(1+.2*t)],.14,STEEL);
      }
      for(const s of [-1,1])k.bar([s*9.4,0,-3.9],[s*9.4,0,3.9],.2,STEEL);
      k.bar([0,H,-3.3],[0,H,3.3],.42,STEEL);
      k.box(0,.3,6.5,8,.6,6,0x8a8f95); // the loading platform on the lane side
      for(const x of [-4,4])for(const z of [3.6,9.4])k.rod(x,.6,z,.05,1.1,STEEL);
      for(const z of [3.6,9.4])k.bar([-4,1.7,z],[4,1.7,z],.04,STEEL);
      for(const x of [-4,4])k.bar([x,1.7,3.6],[x,1.7,9.4],.04,STEEL);
      k.box(0,3.1,10.2,6.4,1.7,.12,0x2a2f36);sign(k,it.sign,0,3.1,10.28,6.2,1.55);
      for(const x of [-2.8,2.8])k.rod(x,0,10.2,.09,2.3,STEEL);
      // The turning part: two rims, spokes, cross bars, bulbs and coloured hub lamps.
      b.set(1,0,hub);
      const seg=32;
      for(const z of zs){
        for(let i=0;i<seg;i++)k.bar(P(i/seg*Math.PI*2,z),P((i+1)/seg*Math.PI*2,z),.17,WHITE);
        for(let i=0;i<N;i++)k.bar([0,H,z],P(i/N*Math.PI*2,z),.07,STEEL);
        for(let i=0;i<N;i++)k.bar(P(i/N*Math.PI*2,z,R*.45),P((i+1)/N*Math.PI*2,z,R*.45),.06,STEEL);
        k.put(UNIT.cyl,0,H,z*1.15,[1.5,.4,1.5],RED,0,Math.PI/2);
      }
      for(let i=0;i<N;i++)k.bar(P(i/N*Math.PI*2,-1.7),P(i/N*Math.PI*2,1.7),.08,STEEL);
      b.set(1,1,hub);
      for(const z of zs){
        const count=low?24:32;
        for(let i=0;i<count;i++){const p=P(i/count*Math.PI*2,z,R+.2);k.box(p[0],p[1],p[2],.28,.28,.28,WARM);}
        for(let i=0;i<N;i++){const p=P(i/N*Math.PI*2,z*1.04,R*.45);k.box(p[0],p[1],p[2],.3,.3,.3,TOYS[(i*3)%TOYS.length]);}
      }
      // The gondolas hang from the rim, between the rims, and stay level while the wheel turns.
      for(let i=0;i<N;i++){
        const a=i/N*Math.PI*2,h=P(a,0),hang=k.world(...h);b.set(2,0,hub,hang);
        const c=TOYS[i%TOYS.length];
        k.bar(h,[h[0],h[1]-1.1,0],.07,STEEL);
        b.set(2,.5,hub,hang);k.box(h[0],h[1]-1.75,0,1.9,1.15,2.4,c);b.set(2,0,hub,hang);k.box(h[0],h[1]-1.28,0,2.2,.1,2.8,WHITE);k.box(h[0],h[1]-2.15,0,1.5,.12,2,DARK);
        for(const z of [-1,1])k.box(h[0],h[1]-1.55,z*1.22,1.9,.5,.06,0xf6f1e4);
      }
      b.set(0);
      bulbs(k,[[-4.2,H+R+1.4,0],[4.2,H+R+1.4,0]]);
    });
    return {batch,axis:[hubAxis[0],0,hubAxis[1]],speed:.2};
  }
  function carousel(it,g){
    const R=it.radius,sc=R/9,rimY=R*.72+.5,apex=R*1.08+.6,centre=[it.x,g,it.z];
    const batch=ride(it,g,(k,b)=>{
      b.set(0);k.put(UNIT.cyl,0,.25,0,[R+.9,.5,R+.9],0xcbb892);
      b.set(1,0,centre);
      k.put(UNIT.cyl,0,.62,0,[R,.2,R],0x9a6b3f);k.put(UNIT.cyl,0,rimY/2,0,[.9*sc+.2,rimY,.9*sc+.2],WHITE);k.put(UNIT.cyl,0,rimY*.53,0,[1.05*sc+.2,.6,1.05*sc+.2],GOLD);
      const seg=16;
      for(let i=0;i<seg;i++){
        const a0=i/seg*Math.PI*2,a1=(i+1)/seg*Math.PI*2,rim=R+.9,col=i%2?WHITE:RED,p0=[Math.cos(a0)*rim,rimY,Math.sin(a0)*rim],p1=[Math.cos(a1)*rim,rimY,Math.sin(a1)*rim];
        k.tri([0,apex,0],p1,p0,col,[0,1,0]);
        k.tri(p0,p1,[Math.cos((a0+a1)/2)*rim,rimY-.5,Math.sin((a0+a1)/2)*rim],col,[0,0,1]);
        b.set(1,.5,centre);k.tri([0,rimY-.05,0],p0,p1,CREAM,[0,-1,0]);b.set(1,0,centre);
      }
      k.put(UNIT.ico1,0,apex+.35,0,[.45,.45,.45],GOLD);
      b.set(1,1,centre);
      for(let i=0;i<36;i++){const a=i/36*Math.PI*2;k.box(Math.cos(a)*(R+.95),rimY-.1,Math.sin(a)*(R+.95),.22,.22,.22,WARM);}
      const horse=(a,r,phase,col)=>{
        const x=Math.cos(a)*r,z=Math.sin(a)*r,yaw=Math.atan2(-Math.cos(a),-Math.sin(a))+Math.PI; // faces the way the ring turns
        b.set(3,0,centre,[phase,0,0]);
        k.bar([x,.7,z],[x,rimY-.2,z],.045,GOLD);
        const hs=Math.max(.65,sc);
        k.put(UNIT.box,x,.7+1.3*hs,z,[1.3*hs,.58*hs,.42*hs],col,yaw);
        k.put(UNIT.box,x,.7+1.85*hs,z,[.36*hs,.7*hs,.3*hs],col,yaw);
        const hx=Math.cos(yaw)*.55*hs,hz=-Math.sin(yaw)*.55*hs;
        k.put(UNIT.box,x+hx,.7+2.2*hs,z+hz,[.55*hs,.3*hs,.26*hs],col,yaw);
        k.put(UNIT.box,x,.7+1.62*hs,z,[.6*hs,.1,.5*hs],RED,yaw);
        if(!low)for(const lx of [-.45,.45])for(const lz of [-.14,.14]){const ox=Math.cos(yaw)*lx*hs+Math.sin(yaw)*lz*hs,oz=-Math.sin(yaw)*lx*hs+Math.cos(yaw)*lz*hs;k.rod(x+ox,.8,z+oz,.05,.95*hs,col);}
      };
      const colours=[WHITE,0xf1dfc2,0xa5683a,0x3a3f47,0xe2a3b8],outer=Math.max(8,Math.round(R*1.8));
      for(let i=0;i<outer;i++)horse(i/outer*Math.PI*2,R*.78,i*.9,colours[i%colours.length]);
      if(!low&&R>7)for(let i=0;i<10;i++)horse(i/10*Math.PI*2+.2,R*.5,i*.9+1.7,colours[(i+2)%colours.length]);
      b.set(0);
      if(it.sign==='carousel')board(k,it.sign,0,R+2.6,6,1.5,2.5);
      else board(k,it.sign,0,R+2.4,3.6,.9,2.2);
    });
    return {batch,axis:[0,1,0],speed:-.55};
  }
  function swinger(it,g){
    const centre=[it.x,g,it.z],top=13.2,RR=8,seats=low?12:16;
    const batch=ride(it,g,(k,b)=>{
      b.set(0);k.put(UNIT.cyl,0,.3,0,[3.2,.6,3.2],0x8a8f95);k.put(UNIT.cyl,0,top/2,0,[.8,top,.8],STEEL);
      for(let i=0;i<22;i++){const a=i/22*Math.PI*2;k.rod(Math.cos(a)*9.9,0,Math.sin(a)*9.9,.05,1.1,STEEL);}
      for(let i=0;i<22;i++){const a=i/22*Math.PI*2,c=(i+1)/22*Math.PI*2;k.bar([Math.cos(a)*9.9,1,Math.sin(a)*9.9],[Math.cos(c)*9.9,1,Math.sin(c)*9.9],.035,STEEL);}
      b.set(1,0,centre);
      k.put(UNIT.cyl,0,top,0,[RR,.5,RR],RED);k.put(UNIT.cyl,0,top+.3,0,[RR-.6,.2,RR-.6],WHITE);k.put(UNIT.cone,0,top+1.9,0,[3.4,2.9,3.4],GOLD);
      b.set(1,1,centre);
      for(let i=0;i<32;i++){const a=i/32*Math.PI*2;k.box(Math.cos(a)*(RR+.05),top-.35,Math.sin(a)*(RR+.05),.24,.24,.24,TOYS[i%TOYS.length]);}
      for(let i=0;i<seats;i++){
        const a=i/seats*Math.PI*2,x=Math.cos(a)*(RR-1),z=Math.sin(a)*(RR-1),attach=k.world(x,top-.3,z),yaw=Math.atan2(-Math.cos(a),-Math.sin(a)),c=TOYS[(i*3)%TOYS.length];
        b.set(4,0,centre,attach);
        for(const s of [-1,1]){const ox=Math.sin(a)*.38*s,oz=-Math.cos(a)*.38*s;k.bar([x,top-.3,z],[x+ox*.4,top-5,z+oz*.4],.025,STEEL);}
        k.put(UNIT.box,x,top-5.15,z,[.9,.14,.8],c,yaw+Math.PI/2);
        const bx=Math.cos(yaw+Math.PI/2)*0,bz=0;
        k.put(UNIT.box,x-Math.sin(a)*.0+Math.cos(a)*.38,top-4.75,z+Math.sin(a)*.38,[.14,.7,.8],c,yaw+Math.PI/2);
      }
      b.set(0);board(k,it.sign,0,-11.2,5.6,1.4,2.4,true);
    });
    return {batch,axis:[0,1,0],speed:-.95,swing:.6};
  }
  function tower(it,g){
    const H=36,centre=[it.x,g,it.z];
    const batch=ride(it,g,(k,b)=>{
      b.set(0);k.box(0,.25,0,8,.5,8,0x8a8f95);
      const corners=[[-1.2,-1.2],[1.2,-1.2],[1.2,1.2],[-1.2,1.2]];
      for(const [x,z] of corners)k.rod(x,0,z,.28,H,STEEL);
      for(let y=3.6;y<H;y+=3.6){
        for(let i=0;i<4;i++)k.bar([...[corners[i][0],y,corners[i][1]]],[corners[(i+1)%4][0],y,corners[(i+1)%4][1]],.08,STEEL);
        for(let i=0;i<4;i++)k.bar([corners[i][0],y-3.6,corners[i][1]],[corners[(i+1)%4][0],y,corners[(i+1)%4][1]],.06,STEEL);
      }
      k.box(0,H+.7,0,3.6,1.3,3.6,0xc0252f);k.put(UNIT.ico1,0,H+1.9,0,[.5,.5,.5],0xff3a2a);
      b.set(0,1);
      for(let y=1.5;y<H;y+=2.4)for(const [x,z] of corners)k.box(x*1.28,y,z*1.28,.2,.2,.2,y%4.8<2.4?WARM:TOYS[Math.round(y)%TOYS.length]);
      k.box(0,H+.1,0,.1,.1,.1,WARM);
      b.set(0);board(k,it.sign,0,-6.4,5.4,1.35,2.5,true);
      // The seat ring that rides up and drops.
      b.set(5,0,centre);
      k.put(UNIT.cyl,0,2.6,0,[1.9,.5,1.9],0x222a36);k.put(UNIT.cyl,0,3.0,0,[2.0,.15,2.0],GOLD);
      for(let i=0;i<12;i++){
        const a=i/12*Math.PI*2,x=Math.cos(a)*2.7,z=Math.sin(a)*2.7,yaw=-a+Math.PI/2,c=TOYS[(i*3+1)%TOYS.length];
        k.put(UNIT.box,x,2.2,z,[.85,.16,.75],c,yaw);k.put(UNIT.box,x+Math.cos(a)*.42,2.75,z+Math.sin(a)*.42,[.14,.8,.8],c,yaw);
        k.put(UNIT.box,x-Math.cos(a)*.3,2.65,z-Math.sin(a)*.3,[.12,.12,.7],DARK,yaw);
        k.bar([Math.cos(a)*1.9,2.6,Math.sin(a)*1.9],[x,2.5,z],.05,STEEL);
      }
      b.set(0);
    });
    return {batch,axis:[0,1,0],speed:0,lift:28};
  }

  function pirate(it,g){
    const H=11.5,L=9,centre=null;
    const batch=ride(it,g,(k,b)=>{
      const pivot=k.world(0,H,0);
      b.set(0);
      for(const z of [-3.4,3.4])for(const s of [-1,1]){k.bar([0,H,z],[s*7.8,0,z*1.25],.3,0x2a6fb8);k.box(s*7.8,.15,z*1.25,1.6,.3,1.3,0x7d868d);}
      k.bar([0,H,-3.6],[0,H,3.6],.38,0x2a6fb8);
      for(const z of [-3.4,3.4]){const t=5/H;for(const s of [-1,1])k.bar([s*7.8*(1-t),5,z*(1+.25*t)],[-s*7.8*(1-t),5,z*(1+.25*t)],.1,STEEL);}
      k.box(0,.2,6.2,16,.4,3.4,0x8a8f95);
      b.set(6,0,pivot);
      for(const z of [-1.9,1.9])k.bar([0,H,z],[0,H-L,z],.12,STEEL);
      // The hull: a curved row of planks, a prow at each end, a rail and rows of seats.
      const hullY=x=>H-L-.5+x*x*.032;
      for(let i=-7;i<=7;i++){
        const x=i*1.05,slope=Math.atan(2*.032*x);
        k.put(UNIT.box,x,hullY(x),0,[1.15,.6,4.6],i%2?0x8a2a22:0xc0252f,0,0,-slope);
        k.put(UNIT.box,x,hullY(x)+.5,2.2,[1.15,.5,.12],0xe3b341,0,0,-slope);k.put(UNIT.box,x,hullY(x)+.5,-2.2,[1.15,.5,.12],0xe3b341,0,0,-slope);
      }
      for(const s of [-1,1]){k.put(UNIT.cone,s*8.0,hullY(8)+.9,0,[.5,1.8,.5],GOLD,0,0,-s*.9);k.put(UNIT.ico1,s*8.2,hullY(8.2)+1.7,0,[.35,.35,.35],GOLD);}
      for(let i=-3;i<=3;i++)for(const z of [-1.2,1.2])k.box(i*1.5,hullY(i*1.5)+.7,z,.9,.15,.9,TOYS[(i+4+(z>0?3:0))%TOYS.length]);
      k.bar([-5,hullY(-5)+1.9,-1.6],[5,hullY(5)+1.9,-1.6],.04,STEEL);k.bar([-5,hullY(-5)+1.9,1.6],[5,hullY(5)+1.9,1.6],.04,STEEL);
      b.set(6,1,pivot);
      for(let i=-6;i<=6;i++)for(const z of [-2.3,2.3])k.box(i*1.1,hullY(i*1.1)+.95,z,.22,.22,.22,WARM);
      b.set(0);
      board(k,it.sign,0,8.4,6.4,1.6,2.8);
    });
    return {batch,axis:[AXIS_V[0],0,AXIS_V[1]],speed:.85,swing:.95};
  }
  function bumper(it,g){
    const batch=ride(it,g,(k,b)=>{
      const W=24,D=16,top=5.2;
      b.set(0);
      k.box(0,.06,0,W,.12,D,0x3a3f47);k.box(0,.2,-D/2,W,.4,.4,0xd7263d);k.box(0,.2,D/2,W,.4,.4,0xd7263d);for(const s of [-1,1])k.box(s*W/2,.2,0,.4,.4,D,0xd7263d);
      for(const x of [-W/2,-W/6,W/6,W/2])for(const z of [-D/2,D/2])k.rod(x,0,z,.16,top,STEEL);
      k.box(0,top+.15,0,W+.6,.3,D+.6,0x9aa6b0);
      for(let i=0;i<12;i++){ // a striped fascia round the roof
        const x=-W/2-.3+(W+.6)*(i+.5)/12,w=(W+.6)/12,c=i%2?WHITE:0xd7263d;
        k.box(x,top+.75,D/2+.3,w,.9,.12,c);k.box(x,top+.75,-D/2-.3,w,.9,.12,c);
      }
      for(let i=0;i<8;i++){const z=-D/2-.3+(D+.6)*(i+.5)/8,w=(D+.6)/8,c=i%2?WHITE:0xd7263d;k.box(W/2+.3,top+.75,z,.12,.9,w,c);k.box(-W/2-.3,top+.75,z,.12,.9,w,c);}
      k.box(0,top/2,-D/2+.4,W,top,.3,0xdcecf2);
      board(k,it.sign,0,D/2+.9,9.4,2.35,top+3.2);
      b.set(0,1);
      for(let i=0;i<20;i++)k.box(-W/2+.6+i*(W-1.2)/19,top-.15,D/2+.2,.2,.2,.2,WARM);
      b.set(0,.5);
      for(let i=0;i<6;i++)for(let j=0;j<3;j++)k.box(-W/2+3+i*(W-6)/5,top-.08,-D/2+2.6+j*(D-5)/2,1.6,.1,1.6,0xfff1c0);
      b.set(0);
      const r=seeded(9);
      for(let i=0;i<10;i++){
        const x=(r()-.5)*(W-4),z=(r()-.5)*(D-4),yaw=r()*Math.PI*2,c=TOYS[i%TOYS.length];
        k.put(UNIT.box,x,.45,z,[1.6,.5,1.1],c,yaw);k.put(UNIT.box,x,.8,z,[.9,.35,.8],0xf6f1e4,yaw);k.put(UNIT.cyl,x,.5,z,[.55,.22,.55],0x2a2f36,yaw);
        k.rod(x,.8,z,.03,top-.9,STEEL);
      }
    });
    return {batch,axis:[0,1,0],speed:0};
  }
  function funhouse(it,g){
    const batch=ride(it,g,(k,b)=>{
      const W=14,D=6.4,H=8;
      b.set(0);
      k.box(0,H/2,-.2,W,H,D,0x4f9ad9);
      for(const s of [-1,1]){
        for(let i=0;i<9;i++)k.box(s*(W/2+1),.5+i,D/2-.6,1.5,1,1.5,i%2?WHITE:0x7b3fa0);
        k.put(UNIT.cone,s*(W/2+1),9.9,D/2-.6,[1.3,2.6,1.3],0xd7263d);k.put(UNIT.ico1,s*(W/2+1),11.4,D/2-.6,[.3,.3,.3],GOLD);
      }
      k.box(0,H+.3,-.2,W+1,.6,D+.4,0x7b3fa0);
      // The clown: a white face with red eyes, a nose, a wide mouth that is the door, orange hair and a hat.
      const fz=D/2-.2+.12;
      k.put(UNIT.cyl,0,5.1,fz-.1,[3.4,.2,3.4],0xf8f2e6,0,Math.PI/2);
      for(const s of [-1,1]){k.put(UNIT.cyl,s*1.2,5.9,fz+.06,[.75,.1,.75],0xd7263d,0,Math.PI/2);k.put(UNIT.cyl,s*1.2,5.9,fz+.12,[.32,.1,.32],DARK,0,Math.PI/2);}
      k.put(UNIT.ball,0,5.1,fz+.3,[.55,.55,.55],0xd7263d);
      k.box(0,3.3,fz,5.4,.5,.1,0xd7263d);
      k.box(0,1.55,fz-.02,3.4,3.1,.14,0x1c1219);
      for(let i=0;i<6;i++){k.box(-1.5+i*.6,3.0,fz+.05,.4,.45,.08,WHITE);}
      for(const s of [-1,1])for(let i=0;i<4;i++)k.put(UNIT.ball,s*(3.4+(i%2)*.35),4.3+i*.55,fz-.1,[.8,.8,.7],0xf08a3c);
      k.put(UNIT.cone,0,8.4,fz-.3,[2.2,2.4,2.2],0xf4c430);
      b.set(0,1);
      for(let i=0;i<14;i++){const a=i/14*Math.PI*2;k.box(Math.cos(a)*3.6,5.1+Math.sin(a)*3.6,fz+.1,.26,.26,.26,WARM);}
      for(let x=-W/2+.4;x<=W/2;x+=1.2)k.box(x,H+.7,D/2+.1,.24,.24,.24,WARM);
      b.set(0);
      board(k,it.sign,0,D/2+3.2,6.4,1.6,2.8);
    });
    return {batch,axis:[0,1,0],speed:0};
  }

  // ---- Walk through this sector's items. -----------------------------------------------------------------------
  const kits=new Map();
  for(const it of mine){
    const g=groundY(it.x,it.z);
    withLift(g,()=>{
      switch(it.kind){
        case 'booth':booth(kit(main,it,g),it);break;
        case 'stall':stall(kit(main,it,g),it);break;
        case 'gate':gate(kit(main,{...it,yaw:-Math.PI/2},g),it);break;
        case 'tickets':tickets(kit(main,it,g),it);break;
        case 'striker':striker(kit(main,it,g),it);break;
        case 'lights':{const idx=LAMP_POLES.indexOf(it.u),gap=it.next!==undefined?it.next:LAMP_POLES[idx+1]-it.u;lights(kit(main,it,g),{...it,next:gap<=15?gap:0});break;}
        case 'arcade':arcade(kit(main,it,g),it);break;
        case 'bench':bench(kit(main,it,g));break;
        case 'bin':bin(kit(main,it,g));break;
        case 'wheel':rides.push({it,...wheel(it,g)});break;
        case 'carousel':rides.push({it,...carousel(it,g)});break;
        case 'swinger':rides.push({it,...swinger(it,g)});break;
        case 'tower':rides.push({it,...tower(it,g)});break;
        case 'pirate':rides.push({it,...pirate(it,g)});break;
        case 'bumper':rides.push({it,...bumper(it,g)});break;
        case 'funhouse':rides.push({it,...funhouse(it,g)});break;
        case 'kiddie':rides.push({it,...carousel(it,g)});break;
        case 'tree':tree(kit(main,it,g),it);break;
        case 'hedge':hedge(kit(main,it,g),it);break;
        default:break;
      }
    });
  }

  // ---- Meshes. -------------------------------------------------------------------------------------------------
  let triangles=0;
  const add=(mesh,name,{shadow=true,receive=true}={})=>{mesh.name=name;mesh.castShadow=shadow;mesh.receiveShadow=receive;root.add(mesh);return mesh;};
  const statics=rideMaterial();resources.push(statics);
  if(!main.empty){const geometry=main.geometry();resources.push(geometry);triangles+=main.triangles;add(new THREE.Mesh(geometry,statics),'toronto:cne-midway-booths');}
  for(const r of rides){
    const material=rideMaterial({axis:r.axis,speed:r.speed,swing:r.swing??0,lift:r.lift??0}),geometry=r.batch.geometry();resources.push(material,geometry);triangles+=r.batch.triangles;
    const mesh=add(new THREE.Mesh(geometry,material),`toronto:cne-midway-${r.it.kind}`,{shadow:false});mesh.frustumCulled=false;
  }
  if(!signs.empty&&atlas){
    const material=signMaterial(atlas.texture),geometry=signs.geometry();resources.push(material,geometry);triangles+=signs.triangles;
    add(new THREE.Mesh(geometry,material),'toronto:cne-midway-signs',{shadow:false});
  }
  if(tiles.length||floorTiles.length){
    // The lawn, the curbs and the paving of the tiles this sector holds, flat in the midway's frame and draped on the (levelled) ground.
    const clip=(poly,u0,u1,v0,v1)=>{ // Sutherland-Hodgman against the tile's rectangle
      let out=poly;
      for(const [axis,limit,keep] of [[0,u0,1],[0,u1,-1],[1,v0,1],[1,v1,-1]]){
        const input=out;out=[];
        input.forEach((p,i)=>{
          const q=input[(i+1)%input.length],pin=(p[axis]-limit)*keep>=0,qin=(q[axis]-limit)*keep>=0;
          if(pin)out.push(p);
          if(pin!==qin){const t=(limit-p[axis])/(q[axis]-p[axis]);out.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);}
        });
        if(!out.length)break;
      }
      return out;
    };
    const fill=(batch,poly,colour,y)=>{
      if(poly.length<3)return;
      const k=kit(batch,{u:0,v:0,yaw:0},0);
      for(let i=1;i<poly.length-1;i++)k.tri([poly[0][0],y,poly[0][1]],[poly[i][0],y,poly[i][1]],[poly[i+1][0],y,poly[i+1][1]],colour,[0,1,0]);
    };
    const outline=(p,grow)=>p.kind==='disc'
      ?Array.from({length:24},(_,i)=>[p.u+Math.cos(i/24*Math.PI*2)*(p.r+grow),p.v+Math.sin(i/24*Math.PI*2)*(p.r+grow)])
      :[[p.u0-grow,p.v0-grow],[p.u1+grow,p.v0-grow],[p.u1+grow,p.v1+grow],[p.u0-grow,p.v1+grow]];
    const TONES=[[0xb9b3a6,0xb0aa9d],[0xcfc8b8,0xc6bfae],[0xb7aa92,0xb0a38b],[0x8f9193,0x888a8c]];
    withLift(0,()=>{
      tiles.forEach(t=>{
        const iu=Math.round((t.u0+14)/23),iv=Math.round((t.v0+52)/23);
        fill(lawn,[[t.u0,t.v0],[t.u1,t.v0],[t.u1,t.v1],[t.u0,t.v1]],(iu+iv)%2?0x6f9a4c:0x78a455,.05);
        for(const p of PAVING){
          const edge=clip(outline(p,.35),t.u0,t.u1,t.v0,t.v1);if(edge.length<3)continue;
          fill(paved,edge,0xdcd6c8,.07);
          const body=outline(p,0),checker=p.id==='lane'?8:p.id==='forecourt'?5.5:0;
          if(!checker){fill(paved,clip(body,t.u0,t.u1,t.v0,t.v1),TONES[p.tone][0],.09);continue;}
          // the lane and the plaza are laid in alternating slabs
          const [bu0,bu1,bv0,bv1]=[p.u0,p.u1,p.v0,p.v1];
          for(let u=bu0,i=0;u<bu1;u+=checker,i++)for(let v=bv0,j=0;v<bv1;v+=p.id==='lane'?bv1-bv0:checker,j++){
            const slab=[[u,v],[Math.min(u+checker,bu1),v],[Math.min(u+checker,bu1),Math.min(v+(p.id==='lane'?bv1-bv0:checker),bv1)],[u,Math.min(v+(p.id==='lane'?bv1-bv0:checker),bv1)]];
            const cut=clip(slab,t.u0,t.u1,t.v0,t.v1);if(cut.length>=3)fill(paved,cut,TONES[p.tone][(i+j)%2],.09);
          }
        }
      });
    });
    withLift(0,()=>{
      // the floor of the hall: slabs in two greys, laid over the (unlevelled) ground inside the Coliseum
      floorTiles.forEach(t=>{
        for(let u=t.u0,i=0;u<t.u1;u+=5.5,i++)for(let v=t.v0,j=0;v<t.v1;v+=5.5,j++)
          fill(paved,[[u,v],[Math.min(u+5.5,t.u1),v],[Math.min(u+5.5,t.u1),Math.min(v+5.5,t.v1)],[u,Math.min(v+5.5,t.v1)]],(i+j)%2?0x9a9ea3:0x8a8f95,.09);
      });
    });
    for(const [batch,name,units] of [[lawn,'lawn',-2],[paved,'paving',-4]]){
      if(batch.empty)continue;
      const geometry=drapeOnGround(batch.geometry(),4,{exact:true}),material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.96,polygonOffset:true,polygonOffsetFactor:0,polygonOffsetUnits:units});
      resources.push(geometry,material);add(new THREE.Mesh(geometry,material),'toronto:cne-midway-'+name,{shadow:false});
    }
  }
  const glow=lampHalos(halos,{size:1.9,name:'toronto:cne-midway-halos'});
  if(glow){root.add(glow);resources.push(glow.geometry);}
  return {root,triangles,obstacles:plan.obstacles.filter(o=>o.sector===sector),cameraObstacles:[],
    dispose(){root.removeFromParent();for(const r of resources)r.dispose();atlas?.release();}};
}
