// Spec 0075 (V9): what Centreville, the gardens and the beach look like. Geometry goes into the waterfront zone's
// shared batches (the same kit as centre-island-build.js); collision is registered once by the caller through
// `obstacle` (a post) and `wall` (a box along a fence line). Every size is ESTIMATED; places come from centreville.js.
import * as THREE from 'three';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {flagKind,flagMesh} from './flag-art.js';
import {clock,startClock} from './animation-clock.js';
import {planBeachFurniture} from './centreville.js';

const rgb=hex=>new THREE.Color(hex);
// Thin things (fence rods and rails, stems, spokes) use a 4-sided prism: a third of the triangles of the kit's 8-sided rod.
const prism=new THREE.CylinderGeometry(1,1,1,4,1,true),petal=new THREE.OctahedronGeometry(1,0);
const PALETTE=[0xd9546e,0xf3c316,0x4f8fc0,0xe58a3a,0x8a67c4,0x58a55c];
const open=ring=>ring.length>1&&ring[0][0]===ring.at(-1)[0]&&ring[0][1]===ring.at(-1)[1]?ring.slice(0,-1):ring;
const polar=(c,a,r)=>[c[0]+Math.cos(a)*r,c[1]+Math.sin(a)*r];
function densify(points,step){
  const out=[points[0]];
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/step));
    for(let k=1;k<=n;k++)out.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);
  }
  return out;
}


// Spec 0076: a fence leaves a gap wherever a mapped path or street crosses it (the walk's half width plus a metre either side), so the
// player can pass where the ground is drawn as a path; each piece between two gaps is its own fence (rods, rails and collision).
const GAP={footway:1.9,pedestrian:2.6,path:1.9,steps:1.9,cycleway:2.2,track:2.2,service:3.2,living_street:3.4,residential:3.6,unclassified:3.6};
function fenceRuns(points,walks){
  if(!walks.length)return [points];
  const dense=densify(points,.75),near=p=>walks.some(w=>{
    const half=GAP[w.highway]??2;
    for(let i=1;i<w.points.length;i++){
      const a=w.points[i-1],q=w.points[i],dx=q[0]-a[0],dz=q[1]-a[1],l2=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/l2));
      if(Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz)<half)return true;
    }
    return false;});
  const runs=[];let run=[];
  for(const p of dense){if(near(p)){if(run.length>1)runs.push(run);run=[];}else run.push(p);}
  if(run.length>1)runs.push(run);
  return runs;
}

export function centrevilleBuilders({at,kit,own,obstacle,wall,contains=()=>false}){
  const {box,fill,ribbon,C,unit,place,signTexture}=kit;
  // Same signatures as the kit's rod and bar, with the cheap prism.
  const rod=(b,x,y,z,r,h,c)=>b.add(prism,place(x,y+h/2,z,0,[r,h,r]),c);
  const bar=(b,p,q,r,c)=>{
    const d=[q[0]-p[0],q[1]-p[1],q[2]-p[2]],l=Math.hypot(...d);if(l<.01)return;
    const m=new THREE.Matrix4().compose(new THREE.Vector3((p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2),
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(...d).normalize()),new THREE.Vector3(r,l,r));
    b.add(prism,m,c);
  };
  const steel=rgb(0x6d737a),white=rgb(0xf2eee4),red=rgb(0xc0392b),hedge=rgb(0x3f6b34),hedge2=rgb(0x4d7a3c),soil=rgb(0x6b5a40),fenceBar=rgb(0x4a5056);
  const flat=offset=>(x,z)=>at(x,z)+offset;
  const colour=i=>rgb(PALETTE[((i%PALETTE.length)+PALETTE.length)%PALETTE.length]);
  const yawOf=(a,b)=>-Math.atan2(b[1]-a[1],b[0]-a[0]);

  function sign(b,group,text,p,normal,height,width=7){
    const texture=signTexture(text,'#7a2d3a','#f7f1e3');if(!texture)return;
    const geometry=new THREE.PlaneGeometry(width,width/6),material=new THREE.MeshStandardMaterial({map:texture,roughness:.7});
    const mesh=new THREE.Mesh(geometry,material);mesh.position.set(p[0],at(...p)+height,p[1]);mesh.rotation.y=Math.atan2(normal[0],normal[1]);
    mesh.name='toronto:centreville-sign';group.add(mesh);own.push(geometry,material,texture);
    const t=[normal[1],-normal[0]];
    for(const s of [-1,1]){const q=[p[0]+t[0]*s*(width/2-.2),p[1]+t[1]*s*(width/2-.2)];rod(b.solid,q[0],at(...q),q[1],.1,height+width/12,steel);obstacle('centreville:sign-post:'+text+':'+s,q[0],q[1],.14,height);}
  }

  // A low steel fence along a polyline: rods every 2.4 m and two rails; solid unless `through`.
  function fenceLine(b,id,points,{height=1.15,through=false,tone=fenceBar}={}){
    const pts=densify(points,3.2);
    for(let i=0;i<pts.length;i++){
      const p=pts[i];rod(b.solid,p[0],at(...p),p[1],.05,height,tone);
      if(i){const q=pts[i-1];for(const h of [.5,height-.05])bar(b.solid,[q[0],at(...q)+h,q[1]],[p[0],at(...p)+h,p[1]],.03,tone);}
    }
    if(!through)for(let i=1;i<points.length;i++){
      const a=points[i-1],c=points[i],l=Math.hypot(c[0]-a[0],c[1]-a[1]);if(l<.3)continue;
      wall(`${id}:${i}`,(a[0]+c[0])/2,(a[1]+c[1])/2,l/2+.1,.14,yawOf(a,c),height);
    }
  }
  // Spec 0076: a hedge is a row of leafy clumps, not a box: along the line every 0.8 m one big rounded body (an ellipsoid, clipped flat on top
  // like a trimmed hedge) with a few small leaf clumps and a lighter or darker green each, so the outline is bumpy and the colour mottled.
  const GREENS=[0x3f6b34,0x4d7a3c,0x35602e,0x5a8a42,0x45733a].map(rgb);
  const smooth=g=>{g.deleteAttribute("uv");g.deleteAttribute("normal");const m=mergeVertices(g);m.computeVertexNormals();return m;};
  const body=smooth(new THREE.IcosahedronGeometry(1,1)),clump=smooth(new THREE.IcosahedronGeometry(1,1));
  function hedgeLine(b,id,points,{height=1.3,width=.9}={}){
    const pts=densify(points,.95);let seed=0;for(const ch of String(id))seed=(seed*31+ch.charCodeAt(0))>>>0;
    const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
    for(let i=1;i<pts.length;i++){
      const a=pts[i-1],c=pts[i],mx=(a[0]+c[0])/2,mz=(a[1]+c[1])/2,y=Math.min(at(...a),at(...c)),yaw=yawOf(a,c);
      const dx=c[0]-a[0],dz=c[1]-a[1],l=Math.hypot(dx,dz)||1,nx=-dz/l,nz=dx/l;
      const tone=()=>GREENS[Math.floor(rand()*GREENS.length)].clone().multiplyScalar(.9+rand()*.2);
      b.solid.add(body,place(mx,y+height*.5,mz,yaw+rand()*.3,[.62,height*.5,width*.56]),tone());
      for(let k=0;k<4;k++){
        const side=(rand()-.5)*width*.9,along=(rand()-.5)*.9,up=height*(.55+rand()*.5),r=.2+rand()*.17;
        b.solid.add(clump,place(mx+nx*side+dx/l*along,y+up,mz+nz*side+dz/l*along,rand()*6,[r*1.2,r*.9,r*1.2]),tone());
      }
    }
    for(let i=1;i<points.length;i++){
      const a=points[i-1],c=points[i],l=Math.hypot(c[0]-a[0],c[1]-a[1]);if(l<.3)continue;
      wall(`${id}:${i}`,(a[0]+c[0])/2,(a[1]+c[1])/2,l/2+.1,width/2,yawOf(a,c),height);
    }
  }
  // A closed outline pushed `d` metres out from its centre (a ride's fence stands off its footprint).
  const grow=(ring,centre,d)=>open(ring).map(([x,z])=>{const l=Math.hypot(x-centre[0],z-centre[1])||1;return [x+(x-centre[0])/l*d,z+(z-centre[1])/l*d];});
  const closeRing=ring=>[...ring,ring[0]];
  // The ride's own fence: closed all the way round (no ride is open to walk into: spec 0075, visible barriers only).
  function enclosure(b,r,d=1.4){fenceLine(b,'centreville:'+r.id,closeRing(grow(r.points,r.centre,d)));}

  // ---- The rides. ---------------------------------------------------------------------------------------------
  function wheel(b,r){
    const [cx,cz]=r.centre,y=at(cx,cz),R=11.5,hub=R+1.8,a=[Math.cos(-r.yaw),Math.sin(-r.yaw)],n=[-a[1],a[0]];
    const P=(th,off)=>[cx+a[0]*Math.cos(th)*R+n[0]*off,y+hub+Math.sin(th)*R,cz+a[1]*Math.cos(th)*R+n[1]*off];
    const steps=32;
    for(const off of [-1.2,1.2])for(let i=0;i<steps;i++){bar(b.solid,P(i/steps*Math.PI*2,off),P((i+1)/steps*Math.PI*2,off),.09,white);}
    for(let i=0;i<16;i++)for(const off of [-1.2,1.2])bar(b.solid,[cx+n[0]*off,y+hub,cz+n[1]*off],P(i/16*Math.PI*2,off),.04,steel);
    for(let i=0;i<steps;i+=2)bar(b.solid,P(i/steps*Math.PI*2,-1.2),P(i/steps*Math.PI*2,1.2),.04,white);
    for(let i=0;i<16;i++){const th=i/16*Math.PI*2,p=P(th,0);box(b.solid,p[0],p[1]-.9,p[2],1.5,1.2,1.1,colour(i),Math.atan2(a[0],a[1])+Math.PI/2);}
    for(const off of [-1.4,1.4])for(const s of [-1,1]){const foot=[cx+a[0]*s*R*.5+n[0]*off,cz+a[1]*s*R*.5+n[1]*off];bar(b.solid,[cx+n[0]*off,y+hub,cz+n[1]*off],[foot[0],at(...foot),foot[1]],.17,steel);}
    rod(b.solid,cx,y,cz,.5,.4,steel);b.solid.add(unit.blob,place(cx,y+hub,cz,0,[.7,.7,.7]),red);
    obstacle('centreville:'+r.id,cx,cz,Math.min(r.radius,4)+.3,hub);
  }
  function carousel(b,r){
    const [cx,cz]=r.centre,y=at(cx,cz),R=Math.max(5,Math.min(r.size[0],r.size[1])/2-1.2);
    b.solid.add(unit.cylinder,place(cx,y+.3,cz,0,[R,.6,R]),rgb(0xcbb892));
    for(let i=0;i<16;i++){const p=polar(r.centre,i/16*Math.PI*2,R*.78);rod(b.solid,p[0],y+.6,p[1],.07,3.4,rgb(0xe3c25b));
      const h=polar(r.centre,i/16*Math.PI*2,R*.78);b.solid.add(unit.blob,place(h[0],y+1.5,h[1],0,[.5,.4,.6]),colour(i));}
    rod(b.solid,cx,y+.6,cz,.4,4.2,steel);
    b.solid.add(unit.cone,place(cx,y+6.2,cz,0,[R*1.06,2.6,R*1.06]),red);
    b.solid.add(unit.cone,place(cx,y+7.9,cz,0,[R*.5,1.2,R*.5]),white);
    b.solid.add(unit.ball,place(cx,y+8.8,cz,0,[.35,.35,.35]),rgb(0xe3c25b));
    obstacle('centreville:'+r.id,cx,cz,R+.4,8);
  }
  function trainTrack(b,r){
    // The mapped line: gravel bed, two rails and sleepers (a 15-inch miniature railway: ESTIMATED 1.4 m bed).
    ribbon(b.ground,r.points,1.6,flat(.06),rgb(0x6b655c));
    for(const off of [-.34,.34])ribbon(b.ground,r.points,.07,flat(.09),steel,{offset:off});
  }
  function trainStation(b,r){
    const [cx,cz]=r.centre,y=at(cx,cz),[w,d]=r.size;
    box(b.solid,cx,y+.2,cz,w,.4,d,rgb(0xb9b5ac),r.yaw);
    for(const [sx,sz] of [[-1,-1],[1,-1],[1,1],[-1,1]]){const p=[cx+Math.cos(-r.yaw)*sx*w*.45-Math.sin(-r.yaw)*sz*d*.45,cz+Math.sin(-r.yaw)*sx*w*.45+Math.cos(-r.yaw)*sz*d*.45];rod(b.solid,p[0],y+.4,p[1],.09,2.8,white);}
    box(b.solid,cx,y+3.35,cz,w+.8,.25,d+.8,red,r.yaw);
    obstacle('centreville:'+r.id,cx,cz,Math.min(w,d)/2,3);
  }
  function coaster(b,r){
    const pts=densify(closeRing(open(r.points)),2),n=pts.length,top=rgb(0xc0392b);
    const h=i=>2.8+6.2*Math.pow(Math.sin(i/n*Math.PI*3),2);
    let prev=null;
    for(let i=0;i<=n;i++){
      const p=pts[i%n],q=[p[0],at(...p)+h(i),p[1]];
      if(prev){for(const off of [-.5,.5]){bar(b.solid,[prev[0]+off*Math.cos(prev[3]),prev[1],prev[2]+off*Math.sin(prev[3])],[q[0]+off*Math.cos(prev[3]),q[1],q[2]+off*Math.sin(prev[3])],.07,top);}}
      const nx=pts[(i+1)%n];prev=[...q,Math.atan2(nx[1]-p[1],nx[0]-p[0])+Math.PI/2];
      if(i%3===0){rod(b.solid,p[0],at(...p),p[1],.11,h(i)-.1,steel);}
    }
    // The cars: three on the first hill.
    for(let k=0;k<3;k++){const p=pts[(k+2)%n];box(b.solid,p[0],at(...p)+h(k+2)+.35,p[1],1.2,.55,.9,colour(k+1),yawOf(pts[(k+2)%n],pts[(k+3)%n]));}
    enclosure(b,r,1.6);
  }
  function flume(b,r){
    const ring=open(r.points),[cx,cz]=r.centre;
    fill(b.ground,ring,flat(.26),rgb(0x4f8fc0),2.5);
    const pts=closeRing(ring);
    for(const off of [0]){for(let i=1;i<pts.length;i++){const a=pts[i-1],c=pts[i];bar(b.solid,[a[0],at(...a)+.7,a[1]],[c[0],at(...c)+.7,c[1]],.09,rgb(0x8a6a48));}}
    // The lift hill: a timber frame at the long end, the channel climbing it.
    const far=ring.reduce((m,p)=>Math.hypot(p[0]-cx,p[1]-cz)>Math.hypot(m[0]-cx,m[1]-cz)?p:m,ring[0]);
    for(const s of [-1,1]){const p=[far[0]+s*1.4,far[1]];rod(b.solid,p[0],at(...p),p[1],.14,9,rgb(0x8a6a48));}
    bar(b.solid,[far[0]-1.4,at(...far)+9,far[1]],[far[0]+1.4,at(...far)+9,far[1]],.18,rgb(0x8a6a48));
    bar(b.solid,[cx,at(cx,cz)+.9,cz],[far[0],at(...far)+8.6,far[1]],.35,rgb(0x6f4a30));
    enclosure(b,r,1.4);obstacle('centreville:'+r.id+':hill',far[0],far[1],1.8,9);
  }
  function teacups(b,r){
    const [cx,cz]=r.centre,y=at(cx,cz),R=Math.max(3.2,r.radius+1);
    b.solid.add(unit.cylinder,place(cx,y+.15,cz,0,[R,.3,R]),rgb(0xcbb892));
    for(let i=0;i<6;i++){const p=polar(r.centre,i/6*Math.PI*2,R*.62);b.solid.add(unit.cylinder,place(p[0],y+.55,p[1],0,[.9,.5,.9]),colour(i));b.solid.add(unit.cylinder,place(p[0],y+.85,p[1],0,[.65,.12,.65]),white);}
    rod(b.solid,cx,y+.3,cz,.25,3.4,steel);b.solid.add(unit.cone,place(cx,y+4.4,cz,0,[R*.75,1.4,R*.75]),colour(r.osmId%6));
    enclosure(b,r,1.8);obstacle('centreville:'+r.id,cx,cz,R,4);
  }
  function scrambler(b,r){
    const [cx,cz]=r.centre,y=at(cx,cz),R=Math.min(r.size[0],r.size[1])/2;
    b.solid.add(unit.cylinder,place(cx,y+.2,cz,0,[R,.4,R]),rgb(0x9d9a93));
    rod(b.solid,cx,y+.4,cz,.3,1.4,steel);
    for(let i=0;i<3;i++){const th=i/3*Math.PI*2+.4,e=polar(r.centre,th,R*.62);bar(b.solid,[cx,y+1.7,cz],[e[0],y+1.5,e[1]],.1,steel);
      for(let k=0;k<3;k++){const q=polar(e,th+k*2.1,1.5);box(b.solid,q[0],y+1.0,q[1],1.1,.6,1.1,colour(i+k),th);}}
    enclosure(b,r,1.8);obstacle('centreville:'+r.id,cx,cz,R,2);
  }
  function jets(b,r){
    const [cx,cz]=r.centre,y=at(cx,cz),R=r.radius+.8;
    b.solid.add(unit.cylinder,place(cx,y+.12,cz,0,[R,.24,R]),rgb(0xcbb892));
    rod(b.solid,cx,y+.2,cz,.22,3.6,steel);
    for(let i=0;i<4;i++){const th=i/4*Math.PI*2,e=polar(r.centre,th,R*.7);bar(b.solid,[cx,y+3.6,cz],[e[0],y+2.2,e[1]],.07,steel);b.solid.add(unit.blob,place(e[0],y+1.9,e[1],0,[.6,.45,.9]),rgb(0xf3c316));}
    enclosure(b,r,1.4);obstacle('centreville:'+r.id,cx,cz,R,4);
  }
  function boats(b,r){
    const ring=open(r.points);
    fill(b.ground,ring,flat(.2),rgb(0x4f8fc0),2);
    const [cx,cz]=r.centre;
    for(let i=0;i<4;i++){const p=polar(r.centre,i/4*Math.PI*2,r.radius*.55);box(b.solid,p[0],at(...p)+.45,p[1],1.4,.5,.7,colour(i),i*1.57);}
    enclosure(b,r,1.2);obstacle('centreville:'+r.id,cx,cz,r.radius,1);
  }
  function tower(b,r){
    const [cx,cz]=r.centre,y=at(cx,cz);
    b.solid.add(unit.cylinder,place(cx,y+.2,cz,0,[1.8,.4,1.8]),rgb(0x9d9a93));
    rod(b.solid,cx,y+.4,cz,.35,15,steel);
    b.solid.add(unit.cylinder,place(cx,y+10.6,cz,0,[1.5,.4,1.5]),colour(r.osmId%6));
    b.solid.add(unit.cone,place(cx,y+15.9,cz,0,[.9,1.2,.9]),red);
    obstacle('centreville:'+r.id,cx,cz,1.9,15);
  }
  function cars(b,r){
    const ring=r.closed?closeRing(open(r.points)):r.points;
    ribbon(b.ground,ring,2.6,flat(.06),rgb(0x55585a));
    const pts=densify(ring,7);
    for(let i=0;i<pts.length-1;i+=3){const p=pts[i],q=pts[i+1],y=at(...p),yaw=yawOf(p,q);
      box(b.solid,p[0],y+.32,p[1],1.5,.4,.8,colour(i+r.osmId),yaw);
      box(b.solid,p[0]-Math.cos(-yaw)*.1,y+.65,p[1]-Math.sin(-yaw)*.1,.8,.3,.65,rgb(0xe9e3d3),yaw);}
    if(r.closed)enclosure(b,r,2.2);
  }
  function bumper(b,r){
    const [cx,cz]=r.centre,y=at(cx,cz),[w,d]=r.size;
    box(b.solid,cx,y+.05,cz,w,.1,d,rgb(0x8f8b82),r.yaw);
    for(const [dx,dz] of [[-1,-1],[1,-1],[1,1],[-1,1]]){const p=[cx+Math.cos(-r.yaw)*dx*w*.48-Math.sin(-r.yaw)*dz*d*.48,cz+Math.sin(-r.yaw)*dx*w*.48+Math.cos(-r.yaw)*dz*d*.48];rod(b.solid,p[0],y,p[1],.1,3.2,steel);}
    box(b.solid,cx,y+3.3,cz,w+.6,.22,d+.6,rgb(0xf3c316),r.yaw);
    for(let i=0;i<5;i++){const p=[cx+(i-2)*w*.16,cz+((i*7)%3-1)*d*.2];box(b.solid,p[0],y+.35,p[1],1.2,.5,.9,colour(i),r.yaw+i);}
    enclosure(b,r,1.4);
  }
  function maze(b,r,random){
    const [x0,z0,x1,z1]=r.box,w=x1-x0,d=z1-z0;
    // A hedge maze: the outline (with an entrance gap on the south side) and a few inner walls on a 9 m grid.
    const gap=[(x0+x1)/2-1.6,(x0+x1)/2+1.6];
    hedgeLine(b,'centreville:'+r.id+':n',[[x0,z0],[x1,z0],[x1,z1]]);hedgeLine(b,'centreville:'+r.id+':w',[[x0,z1],[x0,z0]]);
    hedgeLine(b,'centreville:'+r.id+':sa',[[x0,z1],[gap[0],z1]]);hedgeLine(b,'centreville:'+r.id+':sb',[[gap[1],z1],[x1,z1]]);
    const cell=9,cols=Math.floor(w/cell),rows=Math.floor(d/cell);
    for(let i=1;i<cols;i++)for(let j=0;j<rows;j++)if(random()<.45){const x=x0+i*cell;hedgeLine(b,`centreville:${r.id}:v${i}:${j}`,[[x,z0+j*cell+(j?0:0)],[x,z0+(j+1)*cell-3]]);}
    for(let j=1;j<rows;j++)for(let i=0;i<cols;i++)if(random()<.45){const z=z0+j*cell;hedgeLine(b,`centreville:${r.id}:h${i}:${j}`,[[x0+i*cell+3,z],[x0+(i+1)*cell,z]]);}
  }
  function golf(b,r){fill(b.ground,open(r.points),flat(.07),rgb(0x6aa84f),3);const [cx,cz]=r.centre;for(const [dx,dz] of [[-8,-6],[6,8],[10,-9]]){const p=[cx+dx,cz+dz];rod(b.solid,p[0],at(...p),p[1],.02,1.9,white);box(b.solid,p[0]+.4,at(...p)+1.65,p[1],.8,.3,.02,red);}}
  function playground(b,r){
    fill(b.ground,open(r.points),flat(.065),rgb(0xc7b27a),3);
    const [cx,cz]=r.centre,y=at(cx,cz);
    for(const s of [-1,1]){rod(b.solid,cx+s*1.6,y,cz-1,.06,2.4,colour(2));}
    bar(b.solid,[cx-1.6,y+2.4,cz-1],[cx+1.6,y+2.4,cz-1],.06,colour(2));
    box(b.solid,cx,y+1.4,cz+.6,.1,2,.8,colour(0),0,.5);
  }
  function splash(b,r){
    fill(b.ground,open(r.points),flat(.07),rgb(0x8db6c9),3);
    for(let i=0;i<5;i++){const p=polar(r.centre,i/5*Math.PI*2,r.radius*.45);rod(b.solid,p[0],at(...p),p[1],.06,1.3,rgb(0xdfeaf0));b.solid.add(unit.blob,place(p[0],at(...p)+1.45,p[1],0,[.18,.18,.18]),rgb(0xbfe3f2));}
  }
  function farm(b,r){
    fill(b.ground,open(r.points),flat(.062),rgb(0xa89968),4);
    const [cx,cz]=r.centre,y=at(cx,cz);
    box(b.solid,cx,y+2.1,cz,12,4.2,8,rgb(0x9d3b2c),r.yaw);
    box(b.solid,cx,y+4.5,cz,12.6,.5,8.6,rgb(0x6b655c),r.yaw,0,.18);
    fenceLine(b,'centreville:'+r.id+':fence',closeRing(grow(r.points,r.centre,-2)),{through:true,tone:rgb(0x8a6a48)});
    obstacle('centreville:'+r.id,cx,cz,5,4.5);
  }
  const DRAW={wheel,carousel,coaster,flume,teacups,scrambler,jets,boats,tower,cars,bumper,golf,playground,splash,farm};
  function rides(b,plan){
    const random=(()=>{let s=7501;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};})();
    for(const r of plan.rides){
      if(r.type==='train'){r.closed?trainStation(b,r):trainTrack(b,r);continue;}
      if(r.type==='maze'){maze(b,r,random);continue;}
      DRAW[r.type]?.(b,r);
    }
  }

  // ---- Gardens, fences, beach. --------------------------------------------------------------------------------
  function gardens(b,plan){
    for(const g of plan.gardens){
      const ring=open(g.points);
      // Spec 0076: the soil and the flowers are the 3D flower bed of flower-bed.js (a carpet plus the tiles near her); only the edging is drawn here.
      const pts=closeRing(ring);
      for(let i=1;i<pts.length;i++)bar(b.solid,[pts[i-1][0],at(...pts[i-1])+.12,pts[i-1][1]],[pts[i][0],at(...pts[i])+.12,pts[i][1]],.07,rgb(0xb9b5ac));
    }
  }
  function fences(b,plan){
    for(const f of plan.fences){
      if(f.kind==='hedge')hedgeLine(b,'centreville:'+f.id,f.points);
      else for(const [i,run] of fenceRuns(f.points,plan.walks??[]).entries())fenceLine(b,'centreville:'+f.id+':'+i,run,{through:f.kind==='gate'});
    }
  }
  function beach(b,group,plan){
    for(const be of plan.beaches){
      fill(b.ground,open(be.points),flat(.064),rgb(0xe2cd9c),3);
      for(const it of planBeachFurniture(be,contains)){
        const y=at(it.x,it.z);
        if(it.kind==='umbrella'){
          rod(b.solid,it.x,y,it.z,.05,2.6,white);b.solid.add(unit.cone,place(it.x,y+2.75,it.z,it.turn,[1.6,.5,1.6]),rgb(it.colour));
          box(b.solid,it.x+1.1,y+.2,it.z,.55,.4,.7,white,it.turn);obstacle('centreville:umbrella:'+Math.round(it.x)+':'+Math.round(it.z),it.x,it.z,.12,2.6);
        }else if(it.kind==='towel')box(b.solid,it.x,y+.03,it.z,.8,.04,1.8,rgb(it.colour),it.turn);
        else{
          for(const [sx,sz] of [[-.5,-.4],[.5,-.4],[.5,.4],[-.5,.4]])rod(b.solid,it.x+sx,y,it.z+sz,.05,1.8,white);
          box(b.solid,it.x,y+1.85,it.z,1.4,.1,1.1,white,it.turn);box(b.solid,it.x,y+3.1,it.z,1.7,.08,1.4,red,it.turn);
          for(const [sx,sz] of [[-.7,0],[.7,0]])rod(b.solid,it.x+sx,y+1.9,it.z+sz,.04,1.2,white);
          obstacle('centreville:lifeguard:'+Math.round(it.x)+':'+Math.round(it.z),it.x,it.z,.9,3.2);
        }
      }
    }
  }
  // Spec 0076 (V10): a lighthouse (Gibraltar Point's is the tallest building of the islands, 25 m, whitewashed): a tapered tower,
  // a gallery and a lantern under a red cap. Its mapped footprint is removed from the sector buildings; height and tones are ESTIMATED.
  function lighthouse(b,group,landmark){
    const [x,z]=landmark.point,y=at(x,z),h=22;
    b.solid.add(unit.cylinder,place(x,y+h*.25,z,0,[3.9,h*.5,3.9]),white);
    b.solid.add(unit.cylinder,place(x,y+h*.75,z,0,[3.0,h*.5,3.0]),white);
    b.solid.add(unit.cylinder,place(x,y+h+.15,z,0,[3.9,.3,3.9]),rgb(0x3a3f45));
    b.solid.add(unit.cylinder,place(x,y+h+1.5,z,0,[1.9,2.4,1.9]),rgb(0x9fd0e0));
    b.solid.add(unit.cone,place(x,y+h+3.7,z,0,[2.5,2.2,2.5]),red);
    rod(b.solid,x,y+h+.3,z,.05,1.1,steel);
    obstacle('centreville:lighthouse:'+Math.round(x),x,z,3.9,h+4);
  }
  // Spec 0076 (V10): the OSM decorative fountains: a stone basin, water, a two-tier pedestal and jets of droplets that rise and fall
  // in the vertex shader (shared clock). Sizes ESTIMATED; the basin is smaller than the mapped lawn (the path circles it).
  function fountains(b,group,plan){
    for(const f of plan.fountains??[]){
      const [cx,cz]=f.centre,R=Math.min(f.radius*.7,6.5),y=at(cx,cz),stone=rgb(0xb9b5ac),segs=28;
      for(let i=0;i<segs;i++){
        const a=i/segs*Math.PI*2,w=2*Math.PI*R/segs+.12;
        box(b.solid,cx+Math.cos(a)*R,y+.3,cz+Math.sin(a)*R,w,.6,.55,stone,-a+Math.PI/2);
      }
      b.solid.add(new THREE.CylinderGeometry(1.3,1.5,.9,14),place(cx,y+.45,cz,0,[1,1,1]),stone);
      b.solid.add(new THREE.CylinderGeometry(.55,.7,1.7,12),place(cx,y+1.35,cz,0,[1,1,1]),stone);
      b.solid.add(new THREE.CylinderGeometry(1.1,.5,.35,14),place(cx,y+2.35,cz,0,[1,1,1]),stone);
      obstacle('centreville:fountain:'+f.osmId,cx,cz,R+.3,.6);
      const water=new THREE.Mesh(new THREE.CircleGeometry(R-.25,40).rotateX(-Math.PI/2),
        new THREE.MeshStandardMaterial({color:0x6fb0cf,roughness:.15,metalness:.1,transparent:true,opacity:.88}));
      water.position.set(cx,y+.42,cz);water.name='toronto:fountain-water';group.add(water);own.push(water.geometry,water.material);
      // Droplets: [horizontal speed, vertical speed, count] per ring (a central high jet and two rings that arc outwards).
      const rings=[[0,8.6,18],[2.1,6.4,40],[3.3,5.4,56]],g=9.8,pos=[],jet=[];
      let n=0;
      for(const [vh,vv,count] of rings)for(let i=0;i<count;i++){
        const angle=i/count*Math.PI*2+(vh?.2:0),seed=(i*0.6180339)%1,size=.11;
        for(const k of [[size,0,0],[-size,0,0],[0,size*1.4,0],[0,0,size],[0,0,-size]].slice(0,4))pos.push(...k),jet.push(angle,vh,vv,seed);
        n++;
      }
      // Each droplet is a small tetra: 4 vertices, 4 faces.
      const index=[];for(let i=0;i<n;i++){const o=i*4;index.push(o,o+1,o+2,o,o+2,o+3,o,o+3,o+1,o+1,o+3,o+2);}
      const geometry=new THREE.BufferGeometry();
      geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geometry.setAttribute('aJet',new THREE.Float32BufferAttribute(jet,4));
      geometry.setIndex(index);geometry.computeVertexNormals();
      startClock();
      const material=new THREE.MeshBasicMaterial({color:0xd6efff,transparent:true,opacity:.9,side:THREE.DoubleSide,depthWrite:false});
      material.onBeforeCompile=shader=>{
        shader.uniforms.fountainTime=clock;
        shader.vertexShader=shader.vertexShader
          .replace('#include <common>','#include <common>\nuniform float fountainTime;attribute vec4 aJet;')
          .replace('#include <begin_vertex>',`#include <begin_vertex>
            float life=2.*aJet.z/9.8;
            float t=fract(fountainTime/life+aJet.w)*life;
            transformed+=vec3(cos(aJet.x)*aJet.y*t,aJet.z*t-4.9*t*t,sin(aJet.x)*aJet.y*t);`);
      };
      const spray=new THREE.Mesh(geometry,material);
      spray.position.set(cx,y+2.5,cz);spray.frustumCulled=false;spray.name='toronto:fountain-spray';group.add(spray);own.push(geometry,material);
    }
  }
  // Spec 0076 (V10): the mapped flagpoles of the islands, each with its flag (Canada, Toronto, Ontario, Progress Pride; Canada when
  // the pole does not say). A 9 m pole of steel and a cloth that hangs downwind (east), seeded per pole.
  function flags(b,group,plan){
    for(const f of plan.flags??[]){
      const [x,z]=f.point,y=at(x,z),kind=flagKind(f.tags),h=9;
      rod(b.solid,x,y,z,.07,h,white);b.solid.add(unit.blob,place(x,y+h+.1,z,0,[.14,.14,.14]),rgb(0xd9b44a));
      obstacle('centreville:flagpole:'+f.osmId,x,z,.1,h);
      const cloth=flagMesh(kind,f.osmId);if(!cloth)continue;
      const {geometry,material}=cloth,mesh=new THREE.Mesh(geometry,material);
      mesh.position.set(x+.12,y+h-.7,z);mesh.rotation.y=Math.sin(f.osmId%97)*.25;
      mesh.name='toronto:island-flag:'+kind;group.add(mesh);own.push(geometry,material);
    }
  }
  return {rides,gardens,fences,beach,sign,fenceLine,lighthouse,flags,fountains};
}
