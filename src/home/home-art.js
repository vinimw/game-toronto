// Spec 0118 (V20): the apartment, drawn from the plan of home-layout.js. Everything static is merged per material (a few dozen draw
// calls for the whole home). Walls are single planes facing their room and ceilings face down, so when the camera has to rise above a
// wall (narrow rooms) it looks into the room like into a doll's house instead of at the back of a wall.
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {seeded} from '../geo.js';
import {createHomeTextures} from './home-textures.js';
import {buildHomeView} from './home-view.js';
import {CEILING as H,HOME_SCALE,eastOf,moveOf,placed,spreadPoint} from './home-layout.js';

const CREAM=0xf2e6c4,WHITE=0xf1f1ee,TRIM=0xf8f8f5,PLUM=0x4a2733,STEEL=0xb9bcbf,BLACK=0x17181b,GREY=0x5d646d,IVORY=0xe9e2cf,DARKWOOD=0x37231f;
// Metres covered by one repeat of a texture, [u,v].
const TILE={floor:[1.9,1],cabinet:[.7,.7],tile:[1.2,1.2],subway:[1.2,.6],slate:[1.2,1.2],deck:[.6,.6],sofa:[.85,.85],cloth:[.6,.6],marble:[1.1,1.1],duvet:[1.7,1.7],curtain:[.9,.9],rug:[1.1,1.1],terrazzo:[.7,.7],wicker:[.16,.16],towel:[.2,.2],brick:[1.6,1.2],facade:[12,12]};

const SURFACES=new Set(['floor','slate','deck','wall','lid','tile','subway']);
// `plan`: false for things drawn around their own origin.
// `tint` dims everything but the lamps.
function builder(textures,{plan=true,tint=null}={}){
  let turn=null,stretch=false;
  const batches=new Map(),lambert=o=>new THREE.MeshLambertMaterial(o);
  const materials={
    plain:lambert({vertexColors:true}),cloth:lambert({vertexColors:true,side:THREE.DoubleSide}),
    gloss:new THREE.MeshPhongMaterial({vertexColors:true,shininess:90,specular:0x8a8f98}),
    lid:lambert({vertexColors:true}), // ceilings: apart, so that they do not shade the rooms
    glow:new THREE.MeshBasicMaterial({vertexColors:true}),
    wall:lambert({vertexColors:true,map:textures.shade}),
    glass:new THREE.MeshPhongMaterial({color:0xcfe3e4,transparent:true,opacity:.14,shininess:120,specular:0xffffff,depthWrite:false,side:THREE.DoubleSide}),
    frosted:lambert({color:0xc3d6cf,transparent:true,opacity:.86,side:THREE.DoubleSide}),
  };
  // At night these show their own light: lit windows, a screen that catches the lamps.
  for(const key of ['facade','screen'])materials[key]=new THREE.MeshBasicMaterial({vertexColors:true,map:textures[key]});
  const dim=m=>{if(tint)m.color.multiply(tint);return m;};
  for(const key of Object.keys(materials))if(!['glow','facade'].includes(key))dim(materials[key]);
  const material=key=>materials[key]??=dim(lambert({vertexColors:true,map:textures[key],side:key==='curtain'?THREE.DoubleSide:THREE.FrontSide}));
  function put(key,geometry,color=0xffffff){
    material(key);
    const g=geometry.index?geometry.toNonIndexed():geometry;if(g!==geometry)geometry.dispose();
    const count=g.attributes.position.count,c=new THREE.Color(color),colors=new Float32Array(count*3);
    for(let i=0;i<count;i++)c.toArray(colors,i*3);
    g.setAttribute('color',new THREE.BufferAttribute(colors,3));
    for(const name of Object.keys(g.attributes))if(!['position','normal','uv','color'].includes(name))g.deleteAttribute(name);
    if(turn)g.applyMatrix4(turn);
    if(plan){ // from the plan of the video to the roomier one
      g.computeBoundingBox();
      const {min,max}=g.boundingBox,p=g.attributes.position,move=stretch||SURFACES.has(key)?null:moveOf([min.x,min.z,max.x,max.z]);
      if(move)g.translate(move[0],0,move[1]);
      else for(let i=0;i<count;i++){const [x,z]=spreadPoint([p.getX(i),p.getZ(i)]);p.setX(i,x);p.setZ(i,z);}
    }
    const tile=TILE[key];
    if(tile){ // plan-metre UVs: a pattern keeps its real size on every piece
      const p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;
      for(let i=0;i<count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i),nx=Math.abs(n.getX(i)),ny=Math.abs(n.getY(i)),nz=Math.abs(n.getZ(i));
        if(ny>=nx&&ny>=nz)uv.setXY(i,z/tile[0],x/tile[1]);else if(nx>=nz)uv.setXY(i,z/tile[0],y/tile[1]);else uv.setXY(i,x/tile[0],y/tile[1]);
      }
    }
    if(!batches.has(key))batches.set(key,[]);batches.get(key).push(g);
    return g;
  }
  const place=(g,x,y,z,{ry=0,rx=0,rz=0}={})=>{if(rx||rz||ry)g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')));return g.translate(x,y,z);};
  const api={
    put,place,
    stretched(draw){stretch=true;draw();stretch=false;}, // follows the walls even when it is short
    turned(matrix,draw){turn=matrix;draw(api);turn=null;}, // draws a room written along another axis
    box:(key,x0,y0,z0,x1,y1,z1,color)=>put(key,new THREE.BoxGeometry(x1-x0,y1-y0,z1-z0).translate((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),color),
    // Centre, size, rotation: soft furniture has rounded edges.
    soft:(key,x,y,z,w,h,d,color,{r=.05,...turn}={})=>put(key,place(new RoundedBoxGeometry(w,h,d,2,Math.min(r,w/2.1,h/2.1,d/2.1)),x,y,z,turn),color),
    slab:(key,x,y,z,w,h,d,color,turn)=>put(key,place(new THREE.BoxGeometry(w,h,d),x,y,z,turn),color),
    rod:(key,x,y0,z,y1,r0,r1,color,sides=12)=>put(key,new THREE.CylinderGeometry(r1,r0,y1-y0,sides).translate(x,(y0+y1)/2,z),color),
    bar:(key,a,b,r,color,sides=8)=>{const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),d=B.clone().sub(A),g=new THREE.CylinderGeometry(r,r,d.length(),sides,1,sides<6);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()));return put(key,g.translate(...A.add(B).multiplyScalar(.5).toArray()),color);},
    ball:(key,x,y,z,rx,ry,rz,color,turn)=>put(key,place(new THREE.SphereGeometry(1,14,10).scale(rx,ry,rz),x,y,z,turn),color),
    disc:(key,x,y,z,r,color)=>put(key,new THREE.CircleGeometry(r,28).rotateX(-Math.PI/2).translate(x,y,z),color),
    // A vertical rectangle seen from one side. `dir`: 'n','s','e','w', the way it faces.
    face:(key,dir,at,from,to,y0,y1,color)=>{
      const w=to-from,g=new THREE.PlaneGeometry(w,y1-y0),mid=(from+to)/2;
      g.rotateY({s:0,n:Math.PI,e:Math.PI/2,w:-Math.PI/2}[dir]);
      if(key==='wall'){const uv=g.attributes.uv,p=g.attributes.position;for(let i=0;i<4;i++)uv.setXY(i,.5,(p.getY(i)+(y0+y1)/2)/H);}
      return put(key,'ns'.includes(dir)?g.translate(mid,(y0+y1)/2,at):g.translate(at,(y0+y1)/2,mid),color);
    },
    floor:(key,x0,z0,x1,z1,y,color)=>put(key,new THREE.PlaneGeometry(x1-x0,z1-z0).rotateX(-Math.PI/2).translate((x0+x1)/2,y,(z0+z1)/2),color),
    lid:(x0,z0,x1,z1,y,color=0xf4f3ee)=>put('lid',new THREE.PlaneGeometry(x1-x0,z1-z0).rotateX(Math.PI/2).translate((x0+x1)/2,y,(z0+z1)/2),color),
    // Hanging cloth between two plan points, gathered in folds.
    drape:(key,[x0,z0],[x1,z1],y0,y1,color,{folds=6,depth=.05}={})=>{
      const len=Math.hypot(x1-x0,z1-z0),g=new THREE.PlaneGeometry(len,y1-y0,folds*6,1),p=g.attributes.position;
      for(let i=0;i<p.count;i++)p.setZ(i,Math.sin((p.getX(i)/len+.5)*folds*Math.PI*2)*depth);
      g.computeVertexNormals();
      return put(key,g.rotateY(-Math.atan2(z1-z0,x1-x0)).translate((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),color);
    },
    build(root){
      for(const [key,list] of batches){
        const mesh=new THREE.Mesh(mergeGeometries(list),materials[key]);for(const g of list)g.dispose();
        mesh.name='home:'+key;
        const flat=['glass','frosted','glow','wall','lid'].includes(key);
        mesh.castShadow=!flat;mesh.receiveShadow=key!=='glass'&&key!=='glow';
        if(key==='glass')mesh.renderOrder=3;
        root.add(mesh);
      }
      batches.clear();
    },
  };
  return api;
}

// A framed picture on a wall. `dir`: the way it faces; `s`: its centre along the wall.
function picture(b,art,dir,at,s,y,w,h,frame,{mat=null,border=.07}={}){
  const out={s:[0,1],n:[0,-1],e:[1,0],w:[-1,0]}[dir],shift=d=>at+(out[0]+out[1])*d;
  const box=(w0,h0,d0,d1,color)=>{const [p,q]=[shift(d0),shift(d1)].sort((m,n)=>m-n);
    'ns'.includes(dir)?b.box('gloss',s-w0/2,y-h0/2,p,s+w0/2,y+h0/2,q,color):b.box('gloss',p,y-h0/2,s-w0/2,q,y+h0/2,s+w0/2,color);};
  box(w,h,0,.035,frame);
  if(mat)b.face('plain',dir,shift(.037),s-w/2+border,s+w/2-border,y-h/2+border,y+h/2-border,mat);
  const inset=border+(mat?.07:0);
  b.face('art-'+art,dir,shift(.039),s-w/2+inset,s+w/2-inset,y-h/2+inset,y+h/2-inset);
}
const skirting=(b,dir,at,from,to)=>{const d=.018,[p,q]={s:[at,at+d],n:[at-d,at],e:[at,at+d],w:[at-d,at]}[dir];
  b.stretched(()=>'ns'.includes(dir)?b.box('plain',from,0,p,to,.12,q,TRIM):b.box('plain',p,0,from,q,.12,to,TRIM));};
const wall=(b,dir,at,from,to,color=CREAM,{y0=0,y1=H,skirt=true}={})=>{b.face('wall',dir,at,from,to,y0,y1,color);if(skirt&&!y0)skirting(b,dir,at,from,to);};
const lever=(b,x,y,z,dx,dz)=>{b.ball('gloss',x,y,z,.028,.028,.028,STEEL);b.bar('gloss',[x,y,z],[x+dx,y,z+dz],.011,STEEL);};

function shell(b){
  // Floors: one wood floor for the living room, the hall and the bedroom; slate in the bathroom; deck tiles outside.
  b.floor('floor',0,0,4,8.1,0);b.floor('floor',2.75,8.1,4,10.5,0);b.floor('floor',2.2,10.5,4,12.9,0);
  b.floor('slate',-.5,10.55,2.2,12.1,0);b.floor('deck',0,-1.75,4,0,-.02);
  // Living room and hall.
  wall(b,'w',3.95,0,12.9);
  wall(b,'n',5,.62,1.7,WHITE);b.face('wall','n',5,0,.64,0,H,WHITE);
  wall(b,'e',.05,0,.65,CREAM,{skirt:false});wall(b,'e',.05,.65,5,WHITE,{skirt:false});
  wall(b,'e',2.8,8.05,9.45);wall(b,'e',2.8,10.25,10.55);wall(b,'e',2.8,9.44,10.26,CREAM,{y0:2.07});
  wall(b,'n',8.05,2.7,2.8,WHITE);wall(b,'e',2.7,7.9,8.05,WHITE,{skirt:false});
  wall(b,'s',10.55,2.2,2.8);wall(b,'e',2.25,11.4,12.9);wall(b,'e',2.25,10.55,10.62);wall(b,'e',2.25,10.61,11.41,CREAM,{y0:2.07});
  const [d0,d1]=[eastOf(2.9,-.48),eastOf(2.9,.48)]; // the front door keeps its width
  wall(b,'n',12.85,2.2,d0);wall(b,'n',12.85,d1,4);wall(b,'n',12.85,d0,d1,CREAM,{y0:2.12});
  // Bedroom: white side walls, cream headboard wall with white beadboard below.
  wall(b,'e',.05,5.1,8.05,CREAM,{y0:1.3});b.face('plain','e',.06,5.1,8.05,0,1.3,WHITE);
  for(let z=5.15;z<8.05;z+=.1)b.box('plain',.06,.12,z,.066,1.27,z+.012,0xdcdcd6);
  b.box('plain',.05,1.27,5.1,.085,1.31,8.05,TRIM);
  wall(b,'s',5.1,0,1.7,WHITE);wall(b,'n',8.05,0,2.2,WHITE);wall(b,'n',7.9,2.2,2.7,WHITE);b.face('wall','w',2.2,7.9,8.05,0,H,WHITE);
  // Ceilings: seen from below only.
  b.lid(0,0,4,8.1,H);b.lid(2.7,8.05,4,10.55,H-.1);b.lid(2.2,10.5,4,12.9,H-.1);b.face('wall','n',8.06,2.7,4,H-.1,H,WHITE); // the hall's is lower
  b.lid(-.5,10.55,2.2,12.1,H-.1,0xe6e6e4);
  // The top of the walls, for the raised camera: one flat lid around the rooms.
  const outline=new THREE.Shape([[-7,0],[11,0],[11,-20],[-7,-20]].map(([x,y])=>new THREE.Vector2(x,y)));
  outline.holes.push(new THREE.Path([[.05,0],[3.95,0],[3.95,-12.85],[2.25,-12.85],[2.25,-10.55],[2.8,-10.55],[2.8,-8.05],[.05,-8.05]].map(([x,y])=>new THREE.Vector2(x,y))));
  outline.holes.push(new THREE.Path([[-.45,-10.6],[2.1,-10.6],[2.1,-12.05],[-.45,-12.05]].map(([x,y])=>new THREE.Vector2(x,y))));
  b.put('lid',new THREE.ShapeGeometry(outline).rotateX(-Math.PI/2).translate(0,H,0),0x8d877e);
}

function doors(b){
  const frame=(dir,at,z0,z1,h)=>{ // casing around an opening of an east wall
    b.stretched(()=>{for(const z of [z0,z1])b.box('plain',at-.1,0,z-.045,at+.025,h+.045,z+.045,TRIM);b.box('plain',at-.1,h,z0,at+.025,h+.07,z1,TRIM);});};
  // The front door: dark grey, lever, deadbolt and a green charm.
  for(const x of [2.42,3.38])b.box('plain',x-.045,0,12.8,x+.045,2.16,12.86,TRIM);b.box('plain',2.42,2.1,12.8,3.38,2.17,12.86,TRIM);
  b.box('plain',2.465,.01,12.815,3.335,2.1,12.855,0x3b3c40);
  lever(b,2.56,1.02,12.79,.12,0);b.ball('gloss',2.56,1.24,12.8,.03,.03,.02,STEEL);b.ball('gloss',2.9,1.55,12.81,.012,.012,.012,STEEL);
  b.ball('plain',2.57,.82,12.77,.045,.07,.02,0x9bc53d);b.ball('plain',2.57,.92,12.77,.035,.035,.02,0x9bc53d);
  // Hall closet, closed, with the frog key ring from the video.
  frame('e',2.8,9.45,10.25,2.06);b.box('plain',2.76,.01,9.47,2.79,2.06,10.23,WHITE);lever(b,2.81,1,10.14,0,-.12);
  b.ball('plain',2.83,.84,10.15,.02,.045,.032,0x7fa653);b.ball('plain',2.83,.9,10.15,.022,.03,.036,0x8fb662);b.bar('plain',[2.83,.82,10.13],[2.83,.72,10.12],.008,0x7fa653);b.bar('plain',[2.83,.82,10.17],[2.83,.72,10.18],.008,0x7fa653);
  // Bathroom, open inward against its north wall.
  frame('e',2.25,10.62,11.4,2.06);b.box('plain',1.36,.01,10.62,2.1,2.05,10.66,WHITE);lever(b,1.45,1,10.68,.12,0);
  // Bedroom closet: two sliding panels under a rail; the access panel beside it.
  b.box('plain',.08,2.06,7.99,1.72,2.18,8.05,TRIM);b.box('plain',.08,.02,8.01,.92,2.08,8.03,0xeceeed);b.box('plain',.88,.02,7.985,1.72,2.08,8.005,0xf3f4f3);
  b.box('plain',.885,.02,7.98,.9,2.08,7.986,0xb6bab9);b.box('plain',1.7,.02,7.98,1.715,2.08,7.986,0xb6bab9);
  b.box('plain',1.78,.16,8.02,2.14,1.62,8.05,0xd9dcda);b.box('plain',1.8,.18,8.012,2.12,1.6,8.03,WHITE);
  b.box('plain',1.72,2.3,8.035,1.94,2.4,8.05,0x55585a);
}

function windows(b){
  const frame=0xa7a6a2,mull=(x,w=.06)=>b.box('plain',x-w/2,0,-.05,x+w/2,H,.03,frame);
  for(const [x,w] of [[.03,.06],[1,.05],[1.87,.08],[2.83,.08],[3.97,.06]])mull(x,w);
  b.box('plain',0,H-.08,-.05,4,H,.03,frame);b.box('plain',0,-.01,-.06,4,.025,.04,0x8f8e8a);b.box('plain',1.87,2.12,-.05,2.83,2.19,.03,frame);b.box('plain',2.83,2.12,-.05,3.97,2.19,.03,frame);
  for(const [x0,x1,y0,y1] of [[.06,1,0,H],[1,1.83,0,H],[2.87,3.94,0,2.12],[1.87,2.83,2.19,H],[2.87,3.94,2.19,H]])b.face('glass','s',-.01,x0,x1,y0,y1);
  // The sliding door, pushed open in front of the west pane.
  for(const x of [1.02,1.84])b.box('plain',x-.03,.02,-.1,x+.03,2.12,-.06,frame);b.box('plain',1.02,2.06,-.1,1.84,2.12,-.06,frame);b.box('plain',1.02,.02,-.1,1.84,.09,-.06,frame);b.face('glass','s',-.08,1.05,1.81,.09,2.06);
  b.bar('gloss',[1.8,.95,-.04],[1.8,1.18,-.04],.014,0xe9e9e6);
  const TAUPE=0x8f817c;
  b.drape('cloth',[.12,.17],[.86,.17],.02,2.68,TAUPE,{folds:8,depth:.055});b.drape('cloth',[3.4,.15],[3.93,.15],.02,2.68,TAUPE,{folds:7,depth:.055});b.bar('plain',[.05,2.7,.16],[3.95,2.7,.16],.012,TRIM);
  b.box('plain',1.95,.004,.1,2.75,.018,.66,0x2e2f33); // door mat
  // Bedroom partition: frosted sliding glass on the north side, its twin parked along the hall, and the grey curtains.
  const alu=0xc9cdce;
  b.face('frosted','n',5.05,1.72,2.66,.06,2.42);for(const x of [1.72,2.66])b.box('plain',x-.025,0,5.02,x+.025,2.48,5.08,alu);b.box('plain',1.7,2.42,5.02,2.7,2.5,5.08,alu);b.box('plain',1.7,0,5.02,2.7,.05,5.08,alu);
  b.face('wall','n',5.03,1.7,2.72,2.5,H,WHITE);b.face('wall','s',5.07,1.7,2.72,2.5,H,WHITE);
  b.face('frosted','e',2.7,7.12,8.02,.06,2.42);for(const z of [7.12,8.02])b.box('plain',2.67,0,z-.025,2.73,2.48,z+.025,alu);b.box('plain',2.67,2.42,5.05,2.73,2.5,8.05,alu);b.box('plain',2.68,0,7.1,2.72,.05,8.05,alu);
  b.drape('cloth',[2.6,7.28],[2.6,7.82],.03,2.4,0xa3979b,{folds:6,depth:.06});b.drape('cloth',[1.78,5.17],[2.4,5.17],.03,2.4,0xa3979b,{folds:6,depth:.05});
}

function kitchen(b){
  const F=.62,seam=0xa9afa8,line=(y0,y1,z0,z1)=>b.box('plain',F+.001,y0,z0,F+.004,y1,z1,seam),pull=(y,z,v=true)=>b.box('gloss',F+.004,y-(v?.05:.006),z-(v?.006:.08),F+.02,y+(v?.05:.006),z+(v?.006:.08),STEEL);
  // Tall cabinets: laundry (two doors) and the built-in fridge.
  b.box('cabinet',.05,.06,4.1,F,2.35,4.99);b.box('cabinet',.05,.06,3.36,F,2.35,4.09);
  line(.06,2.35,4.095,4.105);line(.06,2.35,4.54,4.55);line(1.98,1.99,3.36,4.09);line(.78,.79,3.36,4.09);pull(.98,4.5);pull(.92,3.42);pull(.68,3.42);
  b.box('plain',.05,2.35,.63,F+.02,2.42,5,TRIM);b.box('plain',.05,0,.66,F-.05,.06,5,0xbfc2bd);
  // Base units, counter and the undermount sink.
  b.box('cabinet',.05,.06,1.93,F,.86,3.35);for(const z of [2.4,2.87])line(.06,.86,z,z+.008);
  const top=(z0,z1)=>b.box('plain',.05,.86,z0,F+.02,.9,z1,0xe9e0d8);
  b.box('plain',.05,.86,1.92,.16,.9,3.35,0xe9e0d8);b.box('plain',.54,.86,1.92,F+.02,.9,3.35,0xe9e0d8);b.box('plain',.16,.86,1.92,.54,.9,2.58,0xe9e0d8);b.box('plain',.16,.86,3.16,.54,.9,3.35,0xe9e0d8);
  b.box('gloss',.16,.87,2.58,.54,.875,3.16,0x5b4f49);b.box('plain',.165,.876,2.585,.535,.878,3.155,0x4a403c);b.disc('gloss',.33,.8795,2.86,.04,0x9a8f86);
  b.rod('gloss',.12,.9,2.86,1.22,.013,.013,STEEL);b.bar('gloss',[.12,1.22,2.86],[.3,1.2,2.86],.013,STEEL);b.bar('gloss',[.3,1.2,2.86],[.3,1.06,2.86],.016,STEEL);b.bar('gloss',[.12,.98,2.86],[.12,1.02,2.76],.008,STEEL);
  // Splashback, black glass uppers, microwave, open shelves on both sides.
  b.face('subway','e',.055,.65,3.36,.9,2.35);
  b.box('gloss',.05,1.42,1.93,.4,2.3,3,BLACK);for(const z of [2.28,2.64])b.box('plain',.401,1.42,z,.403,2.3,z+.005,0x34363c);
  b.box('gloss',.05,1.84,1.16,.4,2.3,1.92,BLACK);b.box('gloss',.05,1.42,1.16,.44,1.83,1.92,0x1d1e22);b.box('gloss',.441,1.47,1.4,.446,1.76,1.88,0x2c3037);b.box('glow',.441,1.7,1.21,.446,1.74,1.32,0x35c9e8);b.bar('gloss',[.47,1.5,1.37],[.47,1.76,1.37],.013,BLACK);
  for(const [z0,z1] of [[3,3.35],[.66,1.15]])for(const y of [1.42,1.8])b.box('plain',.05,y,z0,.38,y+.035,z1,TRIM);
  b.box('plain',.05,.9,.63,.42,2.35,.66,TRIM);
  // Range: steel, glass top, knobs, striped towel on the handle.
  b.box('gloss',.05,.05,1.16,F+.01,.88,1.91,STEEL);b.box('gloss',.06,.88,1.16,F+.02,.905,1.91,0x121316);b.box('gloss',.05,.9,1.16,.1,1.04,1.91,STEEL);
  for(const [x,z,r] of [[.24,1.36,.08],[.24,1.7,.1],[.46,1.36,.1],[.46,1.7,.08]])b.put('plain',new THREE.RingGeometry(r-.006,r,26).rotateX(-Math.PI/2).translate(x,.9065,z),0x55585e);
  b.box('gloss',F+.011,.22,1.19,F+.02,.72,1.88,0x17181b);b.bar('gloss',[F+.05,.7,1.22],[F+.05,.7,1.85],.012,STEEL);
  for(const z of [1.25,1.36,1.71,1.82])b.bar('gloss',[F+.01,.81,z],[F+.045,.81,z],.022,0xe3e4e6);b.box('glow',F+.011,.79,1.47,F+.014,.83,1.6,0x24414a);
  b.box('towel',F+.052,.36,1.4,F+.068,.715,1.68);
  // Drawers with the coffee corner: coffee maker, toaster, bananas, honey and sugar.
  b.box('cabinet',.05,.06,.66,F,.86,1.15);for(const y of [.33,.6])line(y,y+.008,.66,1.15);for(const y of [.29,.56,.82])pull(y,.9,false);top(.65,1.155);
  b.box('plain',.12,.9,.7,.36,.94,.93,0x1b1c1f);b.box('plain',.1,.94,.7,.2,1.2,.93,0x1b1c1f);b.box('plain',.1,1.17,.69,.37,1.27,.94,0x202125);b.box('gloss',.371,1.18,.7,.376,1.26,.93,STEEL);b.box('glow',.377,1.21,.79,.379,1.24,.85,0x7fd0a0);
  b.rod('glass',.28,.945,.83,1.09,.062,.055,0xffffff,16);b.rod('gloss',.28,1.09,.83,1.11,.05,.045,0x1b1c1f,16);b.bar('gloss',[.34,1.08,.83],[.36,.98,.83],.01,0x1b1c1f);
  b.soft('gloss',.21,1,1.05,.26,.2,.15,0xc3c6c9,{r:.035});b.box('plain',.12,1.1,1.02,.3,1.102,1.035,0x232427);b.box('plain',.12,1.1,1.065,.3,1.102,1.08,0x232427);b.ball('plain',.345,.97,1.05,.014,.018,.018,0x1b1c1f);
  b.rod('plain',.49,.9,1,.915,.1,.115,0xf3f3ef,20);for(let i=0;i<7;i++)b.put('plain',new THREE.TorusGeometry(.085,.018,6,8,1.9).rotateX(-Math.PI/2+.25).rotateY(.5+i*.03).translate(.46+i*.012,.935+(i%3)*.014,.95+i*.017),0xa9c23f);
  b.rod('plain',.5,.9,.77,1.02,.032,.028,0xf0a33a);b.rod('plain',.5,1.02,.77,1.05,.02,.016,0xffffff);b.box('plain',.42,.9,.7,.47,.98,.75,0x2b56a4);
  // Sink side: dish rack, plates, water filter, green cloth, soap bottles.
  b.soft('plain',.32,.95,2.36,.36,.08,.36,0xf5f5f2,{r:.02});for(let i=0;i<3;i++)b.put('plain',new THREE.CylinderGeometry(.12,.12,.012,22).rotateZ(1.35).translate(.2+i*.05,1.06,2.42),0xfafaf7);b.put('plain',new THREE.CylinderGeometry(.11,.09,.03,20).rotateZ(1.3).translate(.14,1.08,2.27),0x222327);
  b.box('plain',.36,.9,2.02,.6,.908,2.34,0xb9dc7c);b.box('plain',F+.021,.79,2.06,F+.026,.906,2.32,0xb9dc7c);
  b.rod('glass',.24,.905,2.08,1.1,.075,.085,0xffffff,14);b.rod('plain',.24,1.1,2.08,1.15,.088,.085,0xe5edf6,14);
  for(const [z,c] of [[3.24,0x7a4aa0],[3.12,0x2c7fd0]]){b.rod('gloss',.12,.9,z,1.03,.03,.026,c);b.rod('plain',.12,1.03,z,1.09,.01,.012,0xf4f4f2);}
  // Shelves: the blue-and-white ginger jar, glass jug, bowl, spices and boxes.
  b.ball('gloss',.2,1.96,3.18,.09,.12,.09,0xe8edf5);b.rod('gloss',.2,2.06,3.18,2.12,.05,.055,0x2d4f9c,16);for(let i=0;i<7;i++)b.ball('plain',.2+Math.sin(i*.9)*.083,1.96+((i%3)-1)*.045,3.18+Math.cos(i*.9)*.083,.022,.03,.022,0x2d4f9c);
  b.rod('glass',.24,1.455,3.09,1.66,.045,.05,0xffffff);b.rod('plain',.2,1.455,3.25,1.64,.028,.02,0xf3f3f0);b.rod('plain',.2,1.64,3.25,1.68,.014,.01,0x2f9e54);
  b.rod('gloss',.22,1.835,.92,1.92,.06,.1,0xe8edf5,18);b.put('plain',new THREE.TorusGeometry(.094,.012,6,20).rotateX(Math.PI/2).translate(.22,1.905,.92),0x2d4f9c);b.box('plain',.14,1.835,.72,.26,1.97,.76,0xd9cfe4);b.box('plain',.16,1.835,1.05,.24,1.94,1.12,0xefe6c6);
  [[1.1,.17,0xc8372f],[1.05,.12,0x35a0cf],[1,.15,0xf1eee6],[.95,.12,0xc8372f],[.89,.11,0xf0c23a],[.8,.26,0x2c4c8f],[.72,.17,0xf0a52e]].forEach(([z,h,c],i)=>i<4?b.rod('plain',.24,1.455,z,1.455+h,.022,.022,c,10):b.box('plain',.18,1.455,z-.035,.27,1.455+h,z+.035,c));
  b.put('plain',new THREE.CylinderGeometry(.13,.1,.26,4).rotateY(Math.PI/4).translate(.36,.13,.48),0xb9bbb8);b.ball('plain',.36,.27,.48,.09,.05,.09,0xf4f4f2); // the waste basket by the curtain
  // Track light and the soffit's little figure.
  b.box('gloss',1.15,H-.05,1.3,1.2,H-.01,2.2,STEEL);for(const z of [1.4,1.65,1.9,2.12]){b.bar('gloss',[1.17,H-.05,z],[1.15,H-.12,z],.01,STEEL);b.ball('glow',1.13,H-.16,z,.05,.05,.05,0xfff0cf);}
}

// `ry` turns the screen from facing north; `mount`: where its arm meets the wall.
function tv(b,x,y,z,w,h,ry,[mx,mz]){
  const at=(u,v)=>[x+u*Math.cos(ry)+v*Math.sin(ry),z-u*Math.sin(ry)+v*Math.cos(ry)],[ax,az]=at(0,.03);
  b.soft('gloss',x,y,z,w,h,.03,0x2b2e34,{r:.012,ry});b.soft('plain',...at(0,.028).toSpliced(1,0,y-h*.08),w*.55,h*.55,.03,0x3a3d44,{r:.012,ry});
  b.put('screen',new THREE.PlaneGeometry(w-.03,h-.035).rotateY(Math.PI+ry).translate(...at(0,-.0165).toSpliced(1,0,y+.004)));
  b.bar('gloss',[ax,y,az],[(ax+mx)/2+.07,y,(az+mz)/2],.016,STEEL);b.bar('gloss',[(ax+mx)/2+.07,y,(az+mz)/2],[mx,y,mz],.016,STEEL);b.box('gloss',mx-.06,y-.11,mz-.015,mx+.06,y+.11,mz+.01,0x4a4d54);
}

function living(b){
  // Televisions, thin panels on wall arms: the living room's turned to the sofa, the bedroom's in the corner by the curtain, turned to the bed.
  tv(b,1.2,1.5,4.66,1.08,.62,-.34,[1.15,4.99]);tv(b,2.22,1.5,7.58,.84,.49,.62,[2.36,7.89]);
  b.box('plain',2.24,1.98,7.7,2.62,2,7.9,TRIM);b.box('plain',2.3,2,7.74,2.52,2.04,7.88,0xf4f4f2);
  // Floral sofa: skirted base, two seat cushions, back, arms, loose cushions; the navy jacket thrown over it.
  b.soft('sofa',3.53,.24,3.8,.86,.4,1.76,0xffffff,{r:.04});b.soft('sofa',3.84,.6,3.8,.24,.56,1.72,0xffffff,{r:.09});
  for(const z of [3.02,4.58])b.soft('sofa',3.5,.42,z,.82,.42,.24,0xffffff,{r:.09});for(const z of [3.47,4.13])b.soft('sofa',3.42,.47,z,.66,.17,.64,0xffffff,{r:.06});
  b.soft('sofa',3.68,.66,3.33,.15,.4,.44,0xffffff,{r:.07,rz:-.35,ry:.25});b.soft('sofa',3.7,.66,4.22,.15,.4,.46,0xffffff,{r:.07,rz:-.35});
  const navy=0x1e2636;b.soft('plain',3.45,.6,4.3,.52,.09,.5,navy,{r:.045,ry:.4,rz:.08});b.soft('plain',3.62,.68,4.5,.42,.12,.36,navy,{r:.06,ry:-.3,rx:.35});b.soft('plain',3.16,.5,4.16,.13,.32,.2,navy,{r:.06,rz:.25});b.soft('plain',3.3,.6,4.66,.18,.1,.34,navy,{r:.05,rx:.5});
  // Floor lamp.
  b.rod('plain',3.73,0,2.69,.04,.13,.12,IVORY,20);b.rod('gloss',3.73,.04,2.69,1.3,.014,.014,0xb59a5b);b.ball('plain',3.73,.95,2.69,.045,.14,.045,IVORY);b.ball('gloss',3.73,1.14,2.69,.028,.03,.028,0xb59a5b);
  b.put('glow',new THREE.CylinderGeometry(.16,.19,.27,22,1,true).translate(3.73,1.42,2.69),0xf7efdd);b.put('glow',new THREE.CircleGeometry(.16,22).rotateX(-Math.PI/2).translate(3.73,1.555,2.69),0xe9dfca);
  // Round table with its fitted floral cloth, glass top, blue napkin, remotes and chocolate.
  const [tx,tz]=[2.95,1.75];
  b.rod('cloth-print',tx,.56,tz,.73,.47,.52,0xffffff,30);b.disc('cloth-print',tx,.732,tz,.52,0xffffff);b.rod('glass',tx,.735,tz,.747,.56,.56,0xffffff,30);
  b.rod('gloss',tx,.1,tz,.6,.05,.045,DARKWOOD);for(let i=0;i<4;i++){const a=i*Math.PI/2+.78;b.bar('gloss',[tx,.2,tz],[tx+Math.cos(a)*.34,.03,tz+Math.sin(a)*.34],.025,DARKWOOD);}
  b.slab('napkin',tx-.2,.751,tz+.16,.5,.004,.38,0xffffff,{ry:.5});b.slab('plain',tx+.17,.76,tz-.02,.045,.018,.18,0x1c1c1f,{ry:.9});b.slab('plain',tx+.29,.757,tz+.11,.08,.012,.15,0x17171a,{ry:1.1});b.slab('plain',tx+.24,.76,tz-.24,.05,.02,.19,0x5b3196,{ry:.8});b.slab('plain',tx+.32,.762,tz-.2,.05,.02,.19,0xd6452a,{ry:.75});
  // Four upholstered dining chairs around it.
  for(const [x,z,shawl] of [[2.4,1.26],[3.52,1.26],[2.4,2.26,true],[3.52,2.24]]){
    const ry=Math.atan2(tx-x,tz-z),c=Math.cos(ry),s=Math.sin(ry),at=(u,v)=>[x+u*c+v*s,z-u*s+v*c];
    b.soft('plain',x,.42,z,.44,.14,.44,PLUM,{r:.04,ry});const [bx,bz]=at(0,-.2);b.soft('plain',bx,.76,bz,.43,.66,.09,PLUM,{r:.04,ry,rx:-.1});
    for(const [u,v] of [[-.18,-.18],[.18,-.18],[-.18,.18],[.18,.18]]){const [lx,lz]=at(u,v);b.rod('gloss',lx,0,lz,.38,.015,.022,DARKWOOD,6);}
    if(shawl){const [kx,kz]=at(0,-.24);b.soft('plain',kx,.92,kz,.34,.42,.16,0xb5aeb1,{r:.05,ry,rx:-.1});}
  }
}

function hall(b){
  picture(b,'village','e',2.8,9.05,1.62,.5,.66,0x2b1d1a,{border:.08});picture(b,'alley','e',2.8,8.42,1.6,.4,.56,0x2b1d1a,{border:.07});picture(b,'village','s',10.55,2.5,1.66,.46,.6,0x2b1d1a,{border:.08});
  b.box('plain',2.8,1.15,8.86,2.825,1.25,9,0xf4f4f0);b.box('glow',2.826,1.2,8.91,2.828,1.235,8.96,0x8fa79a);
  for(const [x,z] of [[3.35,6.9],[3.3,10.2]]){b.rod('glow',x,H-.2,z,H-.1,.17,.17,0xfff6e0,24);b.put('gloss',new THREE.TorusGeometry(.17,.01,6,26).rotateX(Math.PI/2).translate(x,H-.15,z),STEEL);}
  // Console with its gilded mirror and flowers.
  b.box('gloss',3.64,.74,11.2,3.95,.78,12,0x5a2c26);b.box('gloss',3.68,.62,11.25,3.94,.74,11.95,0x5a2c26);for(const [x,z] of [[3.67,11.24],[3.92,11.24],[3.67,11.96],[3.92,11.96]])b.rod('gloss',x,0,z,.64,.013,.02,0x5a2c26,8);
  b.box('gloss',3.925,1,11.3,3.95,1.86,11.9,0xb48a45);b.ball('gloss',3.935,1.89,11.6,.02,.08,.16,0xb48a45);b.box('gloss',3.918,1.06,11.36,3.926,1.8,11.84,0xbfc9c9);
  b.rod('gloss',3.8,.78,11.4,.93,.03,.045,0xe8edf5);const r=seeded(5);for(let i=0;i<14;i++)b.ball('plain',3.8+(r()-.5)*.17,.98+r()*.13,11.4+(r()-.5)*.17,.03,.03,.03,i%3?0xf4f1e6:0x6f8f57);b.soft('plain',3.8,.8,11.75,.14,.05,.18,0xb5322f,{r:.02});
  // Spec 0129: the phone, face up on the console, its screen lit.
  b.soft('plain',3.82,.795,11.55,.075,.012,.15,0x14161c,{r:.006});b.box('glow',3.805,.802,11.485,3.835,.804,11.615,0x9fc3ff);
  tallBag(b,3.8,11.6);
  // The row of shoes by the front door.
  const shoe=(x,z,color,sole,h=.07)=>{b.soft('plain',x,.018,z,.27,.03,.095,sole,{r:.014});b.soft('plain',x-.045,.02+h/2,z,.16,h,.085,color,{r:.03});b.ball('plain',x+.06,.042,z,.07,.034,.043,color);};
  [[0xeae6dc,0xffffff,.08],[0x5b6167,0x33363a,.15],[0xb07a45,0xd8c49b,.1],[0x232a3a,0x17191f,.045],[0xd8d3c6,0xf2f0ea,.07],[0x1d1e21,0x111214,.06]].forEach(([c,s,h],i)=>{const z=12.68-i*.2;shoe(2.39,z-.045,c,s,h);shoe(2.4,z+.055,c,s,h);});
}
const tallBag=(b,x,z)=>b.soft('plain',x,.2,z,.2,.4,.26,0xe5d21f,{r:.05});

function bedroom(b){
  // Upholstered headboard with a stepped arch and nail heads; duvet with branches.
  const s=new THREE.Shape();s.moveTo(-.78,0);s.lineTo(-.78,.98);s.lineTo(-.6,.98);s.quadraticCurveTo(-.56,1.14,-.4,1.14);s.bezierCurveTo(-.3,1.36,.3,1.36,.4,1.14);s.quadraticCurveTo(.56,1.14,.6,.98);s.lineTo(.78,.98);s.lineTo(.78,0);
  b.put('plain',new THREE.ExtrudeGeometry(s,{depth:.07,bevelEnabled:true,bevelSize:.015,bevelThickness:.015,bevelSegments:2,curveSegments:10}).rotateY(Math.PI/2).translate(.09,.12,6.55),0xd2c3ab);
  for(const [i,p] of s.getSpacedPoints(74).entries())if(i&&i<74&&p.y>.5)b.ball('gloss',.18,.12+p.y*.965,6.55-p.x*.94,.009,.009,.009,0x5d4b35);
  b.box('plain',.15,.08,5.86,2.08,.3,7.24,0x4c4648);b.soft('plain',1.13,.4,6.55,1.94,.24,1.46,0xf0eeea,{r:.07});
  b.soft('duvet',1.3,.5,6.55,1.72,.2,1.66,0xffffff,{r:.09});b.box('duvet',.62,.16,5.715,2.13,.5,5.735);b.box('duvet',.62,.16,7.365,2.13,.5,7.385);b.box('duvet',2.14,.16,5.74,2.16,.5,7.36);
  b.soft('duvet',.38,.6,6.12,.4,.15,.6,0xffffff,{r:.07,rz:-.18});b.soft('duvet',.36,.74,6.98,.17,.46,.6,0xffffff,{r:.07,rz:.3});b.soft('plain',.52,.68,6.84,.13,.36,.42,0xddd6c6,{r:.06,rz:.32});b.soft('plain',.66,.63,6.8,.1,.12,.2,0xc99a35,{r:.05});
  // Antique white nightstands with their lamps.
  for(const z of [5.44,7.66]){
    b.put('plain',new THREE.CylinderGeometry(.24,.24,.03,24).translate(.32,.62,z),IVORY);b.put('plain',new THREE.CylinderGeometry(.2,.2,.13,24).translate(.32,.54,z),IVORY);b.put('plain',new THREE.CylinderGeometry(.2,.2,.025,24).translate(.32,.14,z),IVORY);
    for(const [dx,dz] of [[-.13,-.13],[.13,-.13],[-.13,.13],[.13,.13]])b.rod('plain',.32+dx,0,z+dz,.5,.014,.022,IVORY,8);b.ball('gloss',.53,.54,z,.013,.013,.013,0xb59a5b);
    b.rod('gloss',.27,.635,z,.66,.06,.055,0xb59a5b,18);b.rod('glass',.27,.66,z,.84,.035,.035,0xffffff,14);b.rod('gloss',.27,.84,z,.9,.012,.012,0xb59a5b);b.put('glow',new THREE.CylinderGeometry(.11,.12,.19,20,1,true).translate(.27,.98,z),0xf3ece0);b.put('glow',new THREE.CircleGeometry(.11,20).rotateX(-Math.PI/2).translate(.27,1.07,z),0xe6decf);
  }
  b.slab('plain',.42,.645,7.6,.16,.02,.2,0xf6f6f3,{ry:.3});b.ball('plain',.42,.7,5.37,.055,.055,.02,0xf1f1ef,{ry:1});b.rod('plain',.36,.635,5.3,.76,.014,.014,0xd2562e);b.ball('plain',.32,.2,5.44,.1,.05,.09,0x16171a);
  picture(b,'winter','e',.05,6.55,1.72,.98,.52,0x23120f,{mat:0x5d1f2b,border:.04});
  picture(b,'sea','w',3.95,2.02,1.55,.66,.86,0x5e2f2b,{border:.09});picture(b,'street','w',3.95,3.8,1.55,1.1,.86,0x2a1c18,{mat:0x3a4042,border:.07});
  // Bags along the wall, as on moving day (no brands).
  const tote=(x,z,w,h,d,color,inside,strap)=>{b.put('plain',new THREE.CylinderGeometry(.707,.6,1,4,1).rotateY(Math.PI/4).scale(w,h,d).translate(x,h/2,z),color);b.ball('plain',x,h,z,w*.4,.07,d*.42,inside);for(const s of [-1,1])b.put('plain',new THREE.TorusGeometry(d*.2,.012,5,12,Math.PI).rotateY(Math.PI/2).translate(x+s*w*.46,h-.02,z),strap);};
  tote(3.76,5.5,.36,.36,.5,0xf2d11c,0x1d1e21,0x1d1e21);tote(3.76,6.02,.36,.36,.5,0xf2d11c,0x26272b,0xf0c81c);tote(3.76,6.52,.36,.42,.44,0x1f6fc4,0x17263c,0x195ea8);
  b.soft('plain',3.72,.24,5.02,.26,.46,.34,0x232529,{r:.09,rz:.15});b.soft('plain',3.58,.18,5.02,.09,.24,.26,0x2c2e33,{r:.04,rz:.15});
  tote(3.42,2.64,.3,.32,.4,0xe9e0cb,0x2e5b3a,0x2e5b3a);tote(3.8,2.53,.24,.34,.3,0x2f9b54,0x16181a,0x2f9b54);
}

// Hung where the camera can end up behind them: drawn apart, and hidden while they stand between it and her.
function chandelier(b){
  const [tx,tz]=[2.95,1.75];
  b.bar('plain',[tx,H,tz],[tx,2.1,tz],.006,0xd4d4d2);b.put('gloss',new THREE.TorusGeometry(.2,.012,6,28).rotateX(Math.PI/2).translate(tx,2.1,tz),STEEL);b.put('glow',new THREE.CylinderGeometry(.09,.09,.16,14).translate(tx,1.99,tz),0xfff3d8);
  const bead=new THREE.OctahedronGeometry(.013);for(let i=0;i<26;i++)for(let j=0;j<8;j++){const a=i/26*6.283;b.put('gloss',bead.clone().translate(tx+Math.cos(a)*.2,2.07-j*.028,tz+Math.sin(a)*.2),0xd9dde2);}bead.dispose();
}

// The bathroom is written facing its vanity: x is the distance from the vanity wall, z runs from the tub to the door. BATH lays it along
// the way she walks in: the vanity wall to the south, the tub across the west end.
const BATH=new THREE.Matrix4().makeRotationY(Math.PI/2).setPosition(-9.35,0,12.2);
function robe(b){
  const navy=0x30455f;b.soft('plain',1.28,1.5,9.6,.44,1.06,.1,navy,{r:.05});b.soft('plain',1.07,1.32,9.61,.13,.84,.1,navy,{r:.05,rz:-.08});b.soft('plain',1.48,1.3,9.62,.13,.9,.1,navy,{r:.05,rz:.07});b.box('plain',1.265,1,9.65,1.275,1.98,9.656,0x253750);
}

function bathroom(b){
  // Walls: tiles around the tub, white beyond; the doorway is at the end, beside the vanity.
  wall(b,'e',.15,9.62,11.45,WHITE);wall(b,'w',1.6,9.62,11.6,WHITE);
  wall(b,'n',11.45,.15,.8,WHITE);wall(b,'n',11.45,.79,1.6,WHITE,{y0:2.06});
  b.face('wall','e',.8,11.44,11.61,0,H,WHITE);b.put('lid',new THREE.PlaneGeometry(.82,.17).rotateX(Math.PI/2).translate(1.2,2.07,11.525),TRIM); // the thickness of the doorway
  b.face('tile','s',8.9,.15,1.6,0,H);b.face('tile','e',.15,8.9,9.62,0,H);b.face('tile','w',1.6,8.9,9.62,0,H);
  // Tub behind its rail, curtain and the navy robe.
  const WHT=0xf9f9f7;b.box('gloss',.15,0,9.56,1.6,.54,9.61,WHT);b.box('gloss',.15,.5,8.9,1.6,.54,8.97,WHT);b.box('gloss',.15,.5,8.9,.25,.54,9.6,WHT);b.box('gloss',1.46,.5,8.9,1.6,.54,9.6,WHT);b.box('gloss',.15,.12,8.9,1.6,.14,9.56,0xe9eeee);
  b.face('plain','s',8.975,.25,1.46,.14,.5,0xeef1f1);b.face('plain','n',9.555,.25,1.46,.14,.5,0xeef1f1);b.face('plain','e',.25,8.97,9.56,.14,.5,0xeef1f1);b.face('plain','w',1.46,8.97,9.56,.14,.5,0xe4e8e8);
  b.bar('gloss',[.12,2.05,9.56],[1.6,2.05,9.56],.014,STEEL);b.drape('curtain',[.18,9.63],[.62,9.63],.3,2.02,0xffffff,{folds:5,depth:.045});
  b.box('plain',1.3,.54,8.92,1.45,.68,9.04,0xe9e7e2);b.rod('plain',1.22,.54,8.97,.6,.03,.03,0xb0544a);
  // Toilet, paper stand, the long wooden shelf above.
  b.soft('gloss',.27,.57,10.08,.2,.42,.42,WHT,{r:.04});b.box('gloss',.15,.78,9.86,.38,.81,10.3,WHT);b.put('gloss',new THREE.CylinderGeometry(.2,.15,.38,24).scale(1.28,1,1).translate(.58,.19,10.08),WHT);b.put('gloss',new THREE.CylinderGeometry(.21,.21,.05,26).scale(1.3,1,1).translate(.58,.41,10.08),0xffffff);
  b.rod('plain',.27,.81,10.08,1,.03,.024,0x9cc8e4);b.rod('gloss',.72,0,10.42,.02,.08,.08,STEEL,16);b.rod('gloss',.72,.02,10.42,.62,.008,.008,STEEL);b.bar('plain',[.64,.6,10.42],[.76,.6,10.42],.05,0xfafaf7);
  b.box('plain',.15,1.12,9.68,.29,1.16,11.45,0x8b7c70);
  const bottles=[[10.7,.2,0xc4e35a],[10.6,.16,0xf1f1ee],[10.5,.24,0x8fd3cd],[10.42,.18,0xe04453],[10.35,.18,0xe04453],[10.27,.2,0xf2f4f1],[10.19,.21,0x4fae6b],[10.1,.26,0x6fc2b8],[10,.17,0x1d1e21],[9.92,.2,0xf2cc2b],[11.3,.18,0xdfe8ec],[11.2,.16,0xd4e157]];
  for(const [z,h,c] of bottles){b.rod('gloss',.22,1.16,z,1.16+h*.8,.028,.026,c,10);b.rod('plain',.22,1.16+h*.8,z,1.16+h,.013,.013,0xf4f4f2,8);}
  // Vanity: wood cabinet, marble top, square basin and tap, the mirror above the shelf.
  b.box('plain',.15,.1,10.53,.64,.69,11.45,0x7a706a);b.box('plain',.59,.69,10.53,.64,.8,11.45,0x7a706a);b.box('plain',.15,.69,10.53,.64,.8,10.56,0x7a706a);b.box('gloss',.641,.7,10.85,.655,.715,11.15,STEEL);
  b.box('marble',.15,.8,10.5,.26,.84,11.45);b.box('marble',.58,.8,10.5,.67,.84,11.45);b.box('marble',.26,.8,10.5,.58,.84,10.74);b.box('marble',.26,.8,11.22,.58,.84,11.45);b.box('gloss',.26,.7,10.74,.58,.71,11.22,WHT);
  b.face('plain','s',10.74,.26,.58,.71,.84,0xf0f0ec);b.face('plain','n',11.22,.26,.58,.71,.84,0xf0f0ec);b.face('plain','e',.26,10.74,11.22,.71,.84,0xf6f6f3);b.face('plain','w',.58,10.74,11.22,.71,.84,0xe6e6e2);b.disc('gloss',.42,.712,10.98,.024,STEEL);
  b.box('gloss',.18,.84,10.95,.23,1,11.01,STEEL);b.box('gloss',.18,.96,10.95,.34,.985,11.01,STEEL);for(const [z,c] of [[10.62,0x36a9c4],[10.68,0xe2e6ea],[11.3,0xd9c7ec],[11.37,0xcfe06a]])b.rod('gloss',.21,.84,z,.99,.028,.024,c);
  b.box('gloss',.15,1.2,10.56,.158,2.25,11.44,0xbccace);
  picture(b,'kettle','e',.15,10.36,1.75,.3,.42,0x1b1a1c,{border:.04});picture(b,'kettle','e',.15,9.9,1.75,.3,.42,0x1b1a1c,{border:.04});picture(b,'village','w',1.6,10.25,1.7,.26,.32,0x8a6b3f,{border:.05});
  b.ball('plain',.32,.16,10.46,.13,.17,.09,0x1a1b1e); // the waste bag
  // Towel, striped rug and the blue mat over it.
  b.bar('gloss',[1.59,1.36,9.86],[1.54,1.36,9.86],.01,STEEL);b.soft('plain',1.55,1.02,9.88,.07,.68,.24,0xf6f3ea,{r:.03});
  b.floor('rug',.86,9.66,1.56,10.5,.006);b.floor('plain',1,9.72,1.46,10.3,.012,0x1b3b66);b.rod('glow',.95,H-.17,10.5,H-.1,.14,.14,0xfdfdf8,22);
}

function balcony(b){
  // West: dark panels of the neighbouring volume. East: the frosted divider. Glass railing to the north.
  for(const [z0,z1] of [[-1.75,-.9],[-.9,0]])for(const [y0,y1] of [[0,1.35],[1.35,H+1.2]])b.box('plain',-.06,y0+.006,z0+.006,.02,y1-.006,z1-.006,GREY);b.box('plain',-.1,-.1,-1.75,-.05,H+1.2,0,0x3e434a);
  b.face('frosted','w',3.97,-1.62,-.08,.08,2.1);for(const z of [-1.65,-.06])b.box('plain',3.94,0,z-.03,4,2.16,z+.03,0x50565d);b.box('plain',3.94,2.1,-1.65,4,2.16,-.06,0x50565d);b.box('plain',3.94,.02,-1.65,4,.08,-.06,0x50565d);
  const RAIL=0x59616a;b.box('plain',0,1.06,-1.76,4,1.11,-1.68,RAIL);b.box('plain',0,.05,-1.735,4,.09,-1.705,RAIL);for(const x of [.05,1.33,2.65,3.93]){b.box('plain',x-.022,-.05,-1.745,x+.022,1.08,-1.695,RAIL);b.box('gloss',x-.07,0,-1.72,x+.07,.035,-1.64,STEEL);}b.face('glass','s',-1.72,.05,3.95,.1,1.05);
  b.box('plain',-.1,-.2,-1.8,4.1,-.03,0,0x9a9d9f);b.lid(-.1,-1.8,4.1,0,H,0xb9bcbe);
  // Wicker armchairs, turned a little toward the mosaic table on its terrazzo mat.
  const chair=(x,z,ry)=>{const c=Math.cos(ry),s=Math.sin(ry),at=(u,v)=>[x+u*c+v*s,z-u*s+v*c],w=(u,y,v,a,h,d,o={})=>{const [px,pz]=at(u,v);b.soft('wicker',px,y,pz,a,h,d,0xffffff,{r:.035,ry,...o});};
    w(0,.27,0,.58,.26,.56);w(0,.62,-.26,.62,.52,.09,{rx:-.14});w(-.29,.47,.02,.08,.3,.56);w(.29,.47,.02,.08,.3,.56);const [px,pz]=at(0,.03);b.soft('plain',px,.43,pz,.48,.1,.48,0x37393d,{r:.04,ry});for(const [u,v] of [[-.25,-.23],[.25,-.23],[-.25,.23],[.25,.23]]){const [lx,lz]=at(u,v);b.rod('plain',lx,0,lz,.16,.025,.03,0x9a9082,6);}};
  chair(.54,-.97,1.2);chair(3.32,-.97,-1.2);
  b.slab('terrazzo',1.5,.008,-1.15,.62,.012,.62,0xffffff,{ry:.6});b.put('mosaic',new THREE.CircleGeometry(.27,30).rotateX(-Math.PI/2).translate(1.5,.625,-1.25));b.put('plain',new THREE.CylinderGeometry(.28,.28,.03,30,1,true).translate(1.5,.61,-1.25),0x23342c);b.put('plain',new THREE.CircleGeometry(.28,30).rotateX(Math.PI/2).translate(1.5,.596,-1.25),0x23342c);b.rod('plain',1.5,.03,-1.25,.6,.016,.016,0x23342c);for(let i=0;i<3;i++){const a=i*2.09;b.bar('plain',[1.5,.12,-1.25],[1.5+Math.cos(a)*.21,.015,-1.25+Math.sin(a)*.21],.011,0x23342c);}
  // Plant stand with the little bonsai and a lantern.
  for(const y of [.35,.68])b.rod('plain',3.8,y,-.3,y+.015,.13,.13,0x25282b,18);for(const [dx,dz] of [[-.1,-.1],[.1,-.1],[-.1,.1],[.1,.1]])b.rod('plain',3.8+dx,0,-.3+dz,.69,.006,.006,0x25282b,6);
  b.rod('plain',3.8,.695,-.3,.76,.07,.085,0x9db58d,14);b.bar('plain',[3.8,.76,-.3],[3.82,.9,-.31],.014,0x5a4330);for(const [dx,y,dz,q] of [[.02,.96,0,.08],[-.06,.9,.03,.055],[.08,.9,-.02,.055]])b.ball('plain',3.8+dx,y,-.3+dz,q,q*.6,q,0x3c6a45);b.rod('plain',3.8,.365,-.3,.42,.06,.1,0xc4b189,14);
}

// Plan spots of what waits to be taken, where its sparkles rise.
const DOOR_BAG=[3.25,.02,12.5],READY={coffee:[.5,1.02,.88],table:[2.78,.86,1.62],door:[DOOR_BAG[0],.35,DOOR_BAG[2]]};
// "This is ready": a pulsing golden halo with small stars rising out of it.
function sparkles(root){
  const draw=paint=>{const c=document.createElement('canvas');c.width=c.height=64;paint(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;};
  const halo=draw(g=>{const s=g.createRadialGradient(32,32,0,32,32,32);s.addColorStop(0,'rgba(255,226,150,.9)');s.addColorStop(.4,'rgba(255,206,110,.35)');s.addColorStop(1,'rgba(255,200,90,0)');g.fillStyle=s;g.fillRect(0,0,64,64);});
  const star=draw(g=>{g.fillStyle='#fff3c4';g.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4,r=i%2?6:31;g.lineTo(32+Math.cos(a)*r,32+Math.sin(a)*r);}g.fill();});
  const sprite=(map,parent)=>{const s=new THREE.Sprite(new THREE.SpriteMaterial({map,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}));s.renderOrder=6;parent.add(s);return s;};
  const spots=Object.entries(READY).map(([id,[x,y,z]])=>{
    const group=new THREE.Group(),[px,pz]=placed([x,z]);group.name='home:ready-'+id;group.visible=false;group.position.set(px,y,pz);root.add(group);
    return {id,group,halo:sprite(halo,group),stars:Array.from({length:7},()=>sprite(star,group))};
  });
  return {
    show(ids){for(const s of spots)s.group.visible=ids.includes(s.id);},
    animate(time){for(const s of spots)if(s.group.visible){
      const pulse=.5+.5*Math.sin(time*3);s.halo.scale.setScalar(.5+pulse*.14);s.halo.material.opacity=.45+pulse*.3;
      s.stars.forEach((star,i)=>{const k=(time*.45+i/s.stars.length)%1,a=i*2.4+time*.5;star.position.set(Math.cos(a)*(.1+k*.09),-.06+k*.5,Math.sin(a)*(.1+k*.09));star.scale.setScalar(.04+.12*Math.sin(k*Math.PI));star.material.opacity=Math.sin(k*Math.PI);star.material.rotation=time+i;});
    }},
  };
}

// Things that appear after an action, hidden until then.
function props(root,materials){
  const out={},make=(name,at,fillGroup)=>{const g=new THREE.Group();g.name='home-prop:'+name;g.visible=false;const [x,z]=placed([at[0],at[2]]);g.position.set(x,at[1],z);const b=builder(materials,{plan:false});fillGroup(b);b.build(g);root.add(g);out[name]=g;return g;};
  const table=[2.78,.748,1.62],bowl=(b,c,q=.13)=>{b.rod('gloss',0,0,0,.075,q*.6,q,0xf7f7f3,24);b.disc('plain',0,.068,0,q*.92,c);};
  const plate=b=>b.rod('gloss',0,0,0,.018,.11,.155,0xf9f9f6,28);
  make('coffee',[.5,.9,.88],b=>{b.rod('gloss',0,0,0,.1,.036,.042,0xf4f1ea,18);b.disc('plain',0,.101,0,.036,0x3a2115);b.put('gloss',new THREE.TorusGeometry(.028,.008,6,12).translate(.055,.05,0),0xf4f1ea);});
  make('pan',[.46,.915,1.36],b=>{b.rod('gloss',0,0,0,.045,.1,.13,0x26272b,24);b.disc('plain',0,.03,0,.12,0xa8743d);b.bar('gloss',[.1,.035,0],[.3,.06,.1],.013,0x17181b);});
  make('shrimp-pasta',table,b=>{plate(b);const r=seeded(3);for(let i=0;i<16;i++)b.put('plain',new THREE.TorusGeometry(.03+r()*.05,.006,5,16).rotateX(1.57+(r()-.5)*.7).translate((r()-.5)*.05,.03+r()*.03,(r()-.5)*.05),0xeccb74);for(let i=0;i<6;i++)b.put('plain',new THREE.TorusGeometry(.02,.009,6,10,4.2).rotateX(-1.57).rotateY(i).translate(Math.cos(i)*.06,.066,Math.sin(i)*.06),0xf08a62);for(let i=0;i<9;i++)b.ball('plain',(r()-.5)*.14,.068,(r()-.5)*.14,.006,.004,.006,0x4f8a3d);});
  const rice=(b,meat)=>{plate(b);b.ball('plain',-.05,.02,0,.075,.05,.08,0xfbfaf3);for(let i=0;i<4;i++)b.soft('plain',.05,.034,-.06+i*.04,.085,.026,.03,i%2?meat:new THREE.Color(meat).multiplyScalar(.82).getHex(),{r:.01,ry:.2});for(let i=0;i<4;i++)b.ball('plain',.01+i*.02,.035,.095-i*.006,.018,.018,.018,0x4d8a3f);};
  make('pork-rice',table,b=>rice(b,0xb0693f));make('chicken-rice',table,b=>rice(b,0xe0a24a));
  make('tteokbokki',table,b=>{bowl(b,0xc93a1e);const r=seeded(8);for(let i=0;i<12;i++)b.put('plain',new THREE.CapsuleGeometry(.013,.05,3,8).rotateZ(1.57).rotateY(r()*3).translate((r()-.5)*.14,.076,(r()-.5)*.14),0xf0a184);b.ball('plain',.04,.08,.02,.028,.022,.022,0xfbf7ea);});
  make('hot-pot',table,b=>{b.rod('gloss',0,0,0,.09,.13,.15,0xb9bcbf,26);b.disc('plain',0,.08,0,.142,0xb8432a);b.box('gloss',-.004,.05,-.145,.004,.094,.145,0xb9bcbf);const r=seeded(9);for(let i=0;i<16;i++)b.ball('plain',(r()-.5)*.2,.084,(r()-.5)*.2,.02,.01,.016,[0xf3ead6,0x6fa04c,0xe7a08c,0xd9b06a][i%4]);});
  make('burger',table,b=>{plate(b);b.rod('plain',-.03,.018,0,.04,.055,.058,0xcf9147,20);b.rod('plain',-.03,.04,0,.047,.066,.066,0x78a83f,14);b.rod('plain',-.03,.047,0,.068,.057,.057,0x5a3120,20);b.slab('plain',-.03,.071,0,.105,.006,.105,0xf4b52e,{ry:.4});b.ball('plain',-.03,.076,0,.06,.044,.06,0xd89a4e);for(let i=0;i<9;i++)b.slab('plain',.075+(i%3)*.013,.04,-.04+i*.01,.01,.07,.01,0xf0c14d,{rz:-.5+(i%4)*.3});});
  const bag=b=>{b.box('plain',-.09,0,-.065,.09,.25,.065,0xb98f5f);b.slab('plain',0,.27,0,.18,.05,.012,0xa67f52,{rx:.3});};
  make('delivery-bag',[3.24,.75,1.56],bag);make('door-bag',DOOR_BAG,bag).scale.setScalar(1.7);
  return out;
}

export function buildHomeArt(scene,treePack=null){
  const textures=createHomeTextures();textures['cloth-print']=textures.cloth;delete textures.cloth;TILE['cloth-print']=TILE.cloth;
  const root=new THREE.Group();root.name='home:art';root.scale.setScalar(HOME_SCALE);scene.add(root);
  const b=builder(textures);
  for(const part of [shell,doors,windows,kitchen,living,hall,bedroom])part(b);
  b.turned(BATH,bathroom);
  b.build(root);
  const night=new THREE.Color(.5,.6,.86),deck=builder(textures,{tint:new THREE.Color(.62,.68,.86)});balcony(deck);deck.build(root);
  const view=buildHomeView(builder(textures,{plan:false,tint:night}),treePack);root.add(view.root);scene.add(view.sky);
  const hung={};
  for(const [name,part] of Object.entries({chandelier,robe})){const group=new THREE.Group(),h=builder(textures);group.name='home:'+name;name==='robe'?h.turned(BATH,part):part(h);h.build(group);root.add(group);hung[name]=group;}
  const items=props(root,textures);
  // Steam: a few soft puffs shared by the mug and the pan.
  const puff=document.createElement('canvas');puff.width=puff.height=64;{const g=puff.getContext('2d'),s=g.createRadialGradient(32,32,0,32,32,32);s.addColorStop(0,'rgba(255,255,255,.8)');s.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=s;g.fillRect(0,0,64,64);}
  const map=new THREE.CanvasTexture(puff),steam=Array.from({length:6},()=>{const s=new THREE.Sprite(new THREE.SpriteMaterial({map,transparent:true,depthWrite:false,opacity:0}));s.visible=false;root.add(s);return s;});
  let steamAt=null;const ready=sparkles(root);
  return {root,items,hung,trees:view.root.getObjectByName('home:trees'),
    showReady:ready.show,
    setSteam(at){steamAt=at;for(const s of steam)s.visible=Boolean(at);},
    animate(time){ready.animate(time);if(!steamAt)return;steam.forEach((s,i)=>{const k=(time*.42+i/steam.length)%1;s.position.set(steamAt[0]+Math.sin(time*1.3+i*2)*.02,steamAt[1]+k*.34,steamAt[2]+Math.cos(time+i)*.02);s.scale.setScalar(.06+k*.15);s.material.opacity=.34*Math.sin(k*Math.PI);});},
  };
}
