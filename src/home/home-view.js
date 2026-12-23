// Spec 0118, revision 3: what is seen from the windows and the balcony, at night. An invented view (the driveway, the hedge of pines, a
// few houses, a far line of lights) under a full moon; the city outside the apartment keeps its own daylight. The trees are the game's
// street trees (toronto-tree-pack.glb, spec 0017), dimmed to moonlight.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {seeded} from '../geo.js';

const GROUND=-10.5,YARD=GROUND+1.6; // four floors down; the yard behind the fence is a little higher than the driveway
export const MOON={bearing:7.5,elevation:8.6,radius:11.5,distance:380};
const SKY={top:62,bottom:-8};
const canvas=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;};
const glowTexture=()=>canvas(128,128,g=>{const s=g.createRadialGradient(64,64,0,64,64,64);for(const [k,a] of [[0,1],[.12,.55],[.35,.16],[.7,.035],[1,0]])s.addColorStop(k,`rgba(255,255,255,${a})`);g.fillStyle=s;g.fillRect(0,0,128,128);});

// Half a dome, east to west through the north: that is all the windows show.
function paintSky(){
  return canvas(2048,1024,(g,w,h)=>{
    const r=seeded(2026),x=bearing=>(90-bearing)/180*w,y=elevation=>(SKY.top-elevation)/(SKY.top-SKY.bottom)*h;
    const air=g.createLinearGradient(0,0,0,y(0));
    for(const [k,c] of [[0,'#050a1c'],[.45,'#0c1a3d'],[.75,'#1d3365'],[.92,'#3f5286'],[1,'#75709a']])air.addColorStop(k,c);
    g.fillStyle=air;g.fillRect(0,0,w,h);
    // A faint band of stars across the sky, then the stars themselves.
    g.save();g.translate(w*.3,h*.2);g.rotate(.32);
    for(let i=0;i<70;i++){const cx=(r()-.35)*w,cy=(r()+r()-1)*70,q=50+r()*90,s=g.createRadialGradient(cx,cy,0,cx,cy,q);s.addColorStop(0,'rgba(150,170,230,.05)');s.addColorStop(1,'rgba(150,170,230,0)');g.fillStyle=s;g.fillRect(cx-q,cy-q,q*2,q*2);}
    g.restore();
    for(let i=0;i<1500;i++){
      const sx=r()*w,sy=Math.pow(r(),1.25)*y(3),big=r()>.95;g.globalAlpha=(big?.95:.25+r()*.5)*(1-.6*sy/y(0));
      g.fillStyle=['#ffffff','#dbe6ff','#ffeccd'][Math.floor(r()*3)];g.beginPath();g.arc(sx,sy,big?1.5+r()*.8:.45+r()*.55,0,7);g.fill();
    }
    g.globalAlpha=1;
    // Moonlight in the air, and thin clouds that catch it.
    const mx=x(MOON.bearing),my=y(MOON.elevation),halo=g.createRadialGradient(mx,my,0,mx,my,430);
    halo.addColorStop(0,'rgba(190,208,255,.5)');halo.addColorStop(.25,'rgba(140,165,235,.24)');halo.addColorStop(1,'rgba(120,145,220,0)');g.fillStyle=halo;g.fillRect(mx-430,my-430,860,860);
    for(let i=0;i<46;i++){
      const cx=r()*w,cy=y(4+r()*24),near=Math.max(0,1-Math.hypot((cx-mx)/2,cy-my)/330),rx=70+r()*170;
      g.save();g.translate(cx,cy);g.scale(1,.07+r()*.05);const s=g.createRadialGradient(0,0,0,0,0,rx);
      s.addColorStop(0,`rgba(${near>.2?'214,222,250':'120,138,190'},${.1+near*.26})`);s.addColorStop(1,'rgba(150,165,215,0)');g.fillStyle=s;g.fillRect(-rx,-rx,rx*2,rx*2);g.restore();
    }
    // Far away: hazy towers with their windows lit, then two lines of dark treetops with the lights of the streets between them.
    for(let i=0;i<46;i++){
      const cx=r()*w,tw=7+r()*15,top=y(.6+Math.pow(r(),2.2)*4.6);g.fillStyle=['#2b3760','#26325a','#334069'][i%3];g.fillRect(cx,top,tw,y(-2)-top);
      for(let a=2;a<tw-2;a+=3)for(let b=top+3;b<y(0);b+=4)if(r()<.34){g.fillStyle=r()<.75?'rgba(255,214,140,.85)':'rgba(214,230,255,.8)';g.fillRect(cx+a,b,1.4,1.8);}
    }
    const treetops=(base,amp,color,seed)=>{const q=seeded(seed);g.fillStyle=color;g.beginPath();g.moveTo(0,h);let t=0;for(let i=0;i<=w;i+=5){t+=(q()-.5)*.9;t*=.96;g.lineTo(i,y(base+Math.sin(i*.004+seed)*amp+t*.35+q()*.28));}g.lineTo(w,h);g.fill();};
    treetops(.9,.5,'#1a2748',3);
    for(let i=0;i<240;i++){const lx=r()*w,ly=y(-1.6+r()*2);g.globalAlpha=.4+r()*.6;g.fillStyle=r()<.8?'#ffcf87':'#e8f0ff';g.beginPath();g.arc(lx,ly,.7+r()*.9,0,7);g.fill();}
    g.globalAlpha=1;treetops(-1.3,.4,'#0f1a33',8);
  });
}
function paintMoon(){
  return canvas(512,512,g=>{
    const r=seeded(77),disc=g.createRadialGradient(215,205,30,256,256,250);disc.addColorStop(0,'#fffdf2');disc.addColorStop(.7,'#f3eeda');disc.addColorStop(1,'#d3cfc4');
    g.save();g.beginPath();g.arc(256,256,248,0,7);g.clip();g.fillStyle=disc;g.fillRect(0,0,512,512);
    const spot=(cx,cy,q,a)=>{const s=g.createRadialGradient(cx,cy,q*.2,cx,cy,q);s.addColorStop(0,`rgba(140,142,158,${a})`);s.addColorStop(1,'rgba(140,142,158,0)');g.fillStyle=s;g.fillRect(cx-q,cy-q,q*2,q*2);};
    for(const [cx,cy,q,a] of [[180,150,95,.6],[265,130,70,.5],[330,170,80,.55],[365,240,60,.45],[140,250,105,.55],[190,330,75,.35],[300,220,50,.3],[400,165,38,.5]])spot(cx,cy,q,a);
    for(let i=0;i<70;i++){const cx=r()*512,cy=r()*512,q=3+r()*r()*20;g.strokeStyle='rgba(255,255,250,.35)';g.lineWidth=1.6;g.beginPath();g.arc(cx,cy,q,0,7);g.stroke();spot(cx+1,cy+1,q,.22);}
    for(let i=0;i<26;i++){const a=r()*7,l=40+r()*110;g.strokeStyle='rgba(255,255,248,.16)';g.lineWidth=1.5+r()*2;g.beginPath();g.moveTo(290,410);g.lineTo(290+Math.cos(a)*l,410+Math.sin(a)*l);g.stroke();}
    g.restore();
  });
}
function sky(){
  const root=new THREE.Group();root.name='home:sky';
  const rad=Math.PI/180,flat=o=>new THREE.MeshBasicMaterial({fog:false,toneMapped:false,depthWrite:false,...o});
  const dome=new THREE.Mesh(new THREE.SphereGeometry(400,48,24,Math.PI,Math.PI,(90-SKY.top)*rad,(SKY.top-SKY.bottom)*rad),flat({map:paintSky(),side:THREE.BackSide}));dome.renderOrder=-4;
  const at=new THREE.Vector3(Math.sin(MOON.bearing*rad)*Math.cos(MOON.elevation*rad),Math.sin(MOON.elevation*rad),-Math.cos(MOON.bearing*rad)*Math.cos(MOON.elevation*rad)).multiplyScalar(MOON.distance);
  const halo=new THREE.Mesh(new THREE.PlaneGeometry(MOON.radius*9,MOON.radius*9),flat({map:glowTexture(),color:0x9db4ff,transparent:true,blending:THREE.AdditiveBlending,opacity:.75}));halo.renderOrder=-3;
  const moon=new THREE.Mesh(new THREE.CircleGeometry(MOON.radius,48),flat({map:paintMoon(),transparent:true}));moon.name='home:moon';moon.renderOrder=-2;
  for(const m of [halo,moon]){m.position.copy(at);m.lookAt(0,0,0);}
  root.add(dome,halo,moon);return root;
}

// [model, x, z, height]: the hedge behind the fence, the gardens between the houses, the far rows.
function treeList(){
  const r=seeded(18),out=[['pine_1',-6.8,-22.5,12.5],['pine_2',-3.6,-24,10.8],['pine_3',-1,-22,11.6],['spruce_2',2.4,-24.4,9.6],['oak_green_2',5.4,-23,8.4],['birch_green_2',8,-21.8,7.2],['pine_1',10.6,-24,10.4],['oak_green_1',13.8,-23,9],['spruce_3',17,-25,11],['birch_green_1',-9.8,-22,8],['oak_green_1',-13,-24,9.6]];
  const mixed=['oak_green_1','oak_green_2','birch_green_3','pine_1','pine_3','spruce_2'],far=['pine_1','pine_2','pine_3','spruce_2','spruce_3'];
  for(let i=0;i<16;i++)out.push([mixed[i%6],-27+i*3.8+(r()-.5)*2,-28.5-r()*2.2,6.6+r()*3]);
  for(let i=0;i<64;i++)out.push([far[i%5],-52+i*1.95+(r()-.5)*2,-44-r()*26,8+r()*5]);
  return out;
}
function trees(pack){
  const root=new THREE.Group(),groups=new Map(),r=seeded(5);root.name='home:trees';
  if(!pack)return root;
  pack.updateMatrixWorld(true);
  for(const t of treeList())(groups.get(t[0])??groups.set(t[0],[]).get(t[0])).push(t);
  for(const [name,list] of groups){
    const model=pack.getObjectByName(name);if(!model)continue;
    const height=new THREE.Box3().setFromObject(model).max.y||8;
    model.traverse(part=>{
      if(!part.isMesh)return;
      const material=new THREE.MeshLambertMaterial({map:part.material.map,alphaTest:.33,side:THREE.DoubleSide,color:new THREE.Color(1.25,1.5,1.75)});
      const mesh=new THREE.InstancedMesh(part.geometry.clone(),material,list.length),pose=new THREE.Matrix4(),shade=new THREE.Color();
      list.forEach(([,x,z,h],i)=>{
        const s=h/height;pose.makeRotationY(r()*6.28).scale(new THREE.Vector3(s,s,s)).setPosition(x,YARD-.1,z);mesh.setMatrixAt(i,pose.multiply(part.matrixWorld));
        const v=.75+r()*.4;mesh.setColorAt(i,shade.setRGB(v,v,v));
      });
      mesh.name='home:trees:'+name;mesh.computeBoundingSphere();root.add(mesh);
    });
  }
  return root;
}

// `b`: a home-art builder with night materials. Lamps and lit windows are plain bright colours; `halos` collects their glow.
function yard(b,halos){
  const r=seeded(71),WARM=0xffd08a;
  b.floor('plain',-90,-110,100,-2.4,GROUND,0x4f6b4a);b.floor('plain',-34,-17,44,-3,GROUND+.02,0x9a9a98);b.floor('plain',-34,-19.5,44,-17,YARD,0x3c3d42);
  b.face('plain','s',-17,-34,44,GROUND,YARD,0x5b5652);b.face('plain','s',-19.5,-34,44,YARD,YARD+1.5,0x86715b);
  for(let x=-34;x<44;x+=1.6)b.box('plain',x,YARD,-19.5,x+.08,YARD+1.58,-19.42,0x5f5042);
  b.floor('plain',-90,-110,100,-19.5,YARD-.02,0x46643f);
  const halo=(x,y,z,size,color=WARM)=>halos.push({x,y,z,size,color}),pool=(x,y,z,size,color=WARM)=>halos.push({x,y,z,size,color,flat:true});
  // Street lamps along the driveway.
  for(const x of [-9,-1.2,6.6,14.4]){
    b.rod('plain',x,GROUND,-16.4,GROUND+4.4,.07,.05,0x33373e,8);b.bar('plain',[x,GROUND+4.35,-16.4],[x,GROUND+4.5,-15.6],.035,0x33373e);
    b.ball('glow',x,GROUND+4.42,-15.55,.17,.09,.17,0xfff0cc);halo(x,GROUND+4.4,-15.5,3.4);pool(x,GROUND+.05,-14.6,9);pool(x,YARD+.06,-18.2,4);
  }
  // Houses with somebody home.
  for(const [x,z] of [[-17,-35],[-6,-36],[4.5,-34.5],[15,-36],[26,-35]]){
    b.box('brick',x-4,YARD,z-4,x+4,YARD+5.6,z+4);b.put('plain',new THREE.ConeGeometry(6.3,3,4).rotateY(Math.PI/4).translate(x,YARD+7.1,z),0x4a4244);b.box('brick',x+1.7,YARD+6,z-.4,x+2.5,YARD+9,z+.4);
    for(const dx of [-2.2,1.7])for(const y of [1.2,3.7]){
      const lit=r()<.72;b.box('plain',x+dx-.68,YARD+y-.08,z+4,x+dx+.68,YARD+y+1.38,z+4.04,0xd8d6d0);b.box(lit?'glow':'plain',x+dx-.6,YARD+y,z+4.04,x+dx+.6,YARD+y+1.3,z+4.06,lit?[0xffc873,0xffdc9c,0xffb860][Math.floor(r()*3)]:0x27324a);
      if(lit){b.box('plain',x+dx-.02,YARD+y,z+4.06,x+dx+.02,YARD+y+1.3,z+4.08,0xd8d6d0);b.box('plain',x+dx-.6,YARD+y+.64,z+4.06,x+dx+.6,YARD+y+.68,z+4.08,0xd8d6d0);halo(x+dx,YARD+y+.65,z+4.4,3.2);}
    }
    b.box('plain',x-.5,YARD,z+4,x+.4,YARD+2.1,z+4.05,0x6b2f2a);b.ball('glow',x+.75,YARD+1.9,z+4.12,.09,.12,.09,0xffe3a8);halo(x+.75,YARD+1.9,z+4.3,2);pool(x,YARD+.05,z+6,6);
  }
  // Round shrubs along the fence.
  for(let i=0;i<34;i++)b.put('plain',new THREE.IcosahedronGeometry(1,2).scale(.8+r()*.7,.5+r()*.35,.7+r()*.4).translate(-30+i*2.1+r(),YARD+.35,-20.7-r()*.8),[0x4d6a45,0x5b7348,0x44603f][i%3]);
  // The stepped wing of the building to the east and the volume to the west, a few flats awake.
  for(const [z,top] of [[-7.2,6.2],[-10.7,3.2],[-14.2,.4],[-17.7,-2.6]]){b.box('facade',8.8,GROUND,z-1.75,21,top,z+1.75);b.box('plain',8.6,top,z-1.85,21.1,top+.3,z+1.85,0x5a5f66);b.bar('plain',[9,top+1.2,z-1.7],[9,top+1.2,z+1.7],.03,0xb9bec4);}
  b.box('facade',7.2,GROUND,-5.4,21,9,1);b.box('facade',-14,GROUND,-7.2,-.12,9,0);
}
function glows(list){
  const geometry=mergeGeometries(list.map(({x,y,z,size,color,flat})=>{
    const g=new THREE.PlaneGeometry(size,size);if(flat)g.rotateX(-Math.PI/2);g.translate(x,y,z);
    const c=new THREE.Color(color).multiplyScalar(flat?.42:.6);g.setAttribute('color',new THREE.Float32BufferAttribute(Array.from({length:4},()=>c.toArray()).flat(),3));return g;
  }));
  const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({map:glowTexture(),vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));
  mesh.name='home:glows';mesh.renderOrder=2;return mesh;
}

export function buildHomeView(builder,pack){
  const root=new THREE.Group(),halos=[];root.name='home:outdoors';
  yard(builder,halos);builder.build(root);root.add(glows(halos),trees(pack));
  root.traverse(m=>{if(m.isMesh)m.castShadow=m.receiveShadow=false;});
  return {root,sky:sky()};
}
