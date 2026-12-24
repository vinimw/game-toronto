// Spec 0136: "Couch Monster: Sadzěʔ yaaghęhch'ill" (Brian Jungen, 2022), the bronze elephant outside the Art Gallery of Ontario, at Dundas St W
// and McCaul St. An elephant built from old leather couches and chairs that balances with its four feet on a golden ball and rests its trunk on
// the ground. Original stylised geometry: the position is OSM node 2128387955, the size (4 m tall, 5.5 m long) is the gallery's own, and the pose
// follows published photos of the work. Everything is one vertex-coloured mesh: a single draw call.
import * as THREE from 'three';
import {Batch,place} from './toronto-batch.js';
import {drapeOnGround,groundY} from './toronto-ground.js';
import {seeded} from './geo.js';

export const COUCH_MONSTER={sector:'toronto:29:-1',osmId:2128387955,point:[5919.02,-192.39],height:4,length:5.5};
// It faces Dundas St W, parallel to the gallery's wall behind it. Local axes: x forward (0 at the rump), y up, z to its right.
const FORWARD=[-.275,-.9615],RIGHT=[.9615,-.275],YAW=Math.atan2(-FORWARD[1],FORWARD[0]),MIDDLE=2.8;
export const sculpturePoint=(x,z=0)=>[0,1].map(i=>COUCH_MONSTER.point[i]+FORWARD[i]*(x-MIDDLE)+RIGHT[i]*z);

// She stands on the open corner in front of it, a little to its right, looking at its face.
export function couchMonsterAnchors(){
  const position=sculpturePoint(10.2,2.4).map(v=>Math.round(v*100)/100),[x,z]=sculpturePoint(3.2);
  return [{id:'couch-monster',landmark:'couch-monster',label:'Couch Monster · Art Gallery of Ontario',position,
    yaw:Math.round(Math.atan2(position[0]-x,position[1]-z)*1000)/1000}];
}

const DARK=0x30231b,BRONZE=[0x604836,0x523c2d,0x6c503b,0x594333,0x755943],WORN=0xa5825a,GOLD=0xd6a748;
// A stuffed cushion: a sphere pushed towards a box, so its edges stay soft.
function cushion(columns,rows,square){
  const g=new THREE.SphereGeometry(1,columns,rows),p=g.attributes.position,soft=v=>Math.sign(v)*Math.abs(v)**square*.5;
  for(let i=0;i<p.count;i++)p.setXYZ(i,soft(p.getX(i)),soft(p.getY(i)),soft(p.getZ(i)));
  // Normals of the pushed shape, from its gradient, so the seam of the sphere does not show.
  const n=g.attributes.normal,e=2/square-1,v=new THREE.Vector3(),up=x=>Math.sign(x)*Math.abs(2*x)**e;
  for(let i=0;i<p.count;i++){v.set(up(p.getX(i)),up(p.getY(i)),up(p.getZ(i))).normalize();n.setXYZ(i,v.x,v.y,v.z);}
  return g;
}

const V=(x,y,z)=>new THREE.Vector3(x,y,z);
// Places a unit shape whose own x runs along `along` and whose y points out along `out`.
function oriented(at,along,out,size){
  const y=out.clone().normalize(),x=along.clone().addScaledVector(y,-along.dot(y)).normalize(),z=x.clone().cross(y);
  return new THREE.Matrix4().makeBasis(x,y,z).setPosition(at).scale(V(...size));
}

const BODY={at:[1.72,2.7,0],r:[1.62,.95,1.05]};
export const BALL={x:1.95,radius:.48};
// Down the forehead to the pavement, then the tip curls up to its left: [x, y, z, width].
const TRUNK=[[3.95,3.8,0,.98],[4.42,3.5,0,1.04],[4.68,3.05,0,1],[4.8,2.55,0,.9],[4.85,2.05,0,.76],[4.87,1.55,0,.65],[4.9,1.05,0,.56],[4.95,.6,-.03,.48],[5.08,.26,-.16,.41],[5.26,.18,-.46,.35],[5.36,.32,-.74,.31],[5.4,.62,-.88,.28],[5.38,.9,-.87,.25]];

// The elephant in its own frame, standing on y = 0.
export function couchMonsterGeometry(quality='high'){
  const low=quality==='low',batch=new Batch(),rand=seeded(2022);
  const soft=cushion(low?6:10,low?5:8,.55),plump=cushion(low?7:10,low?6:8,.72),round=new THREE.SphereGeometry(1,low?12:24,low?8:16),core=new THREE.SphereGeometry(1,low?10:16,low?7:10);
  const tone=(y,shine=0)=>{ // the leather's own variation, darker underneath, worn to a warmer bronze where hands and light reach
    const c=new THREE.Color(BRONZE[Math.floor(rand()*BRONZE.length)]);
    return c.lerp(new THREE.Color(DARK),Math.max(0,.55-y*.2)).lerp(new THREE.Color(WORN),shine);
  };
  const pad=(at,along,out,size,shine=0,shape=soft)=>batch.add(shape,oriented(at,along,out,size),tone(at.y,shine));
  const mass=(at,r,color=DARK)=>batch.add(core,place(...at,0,r),color);
  // A run of stuffed sections along points [x, y, z, width], as sofa arms and seat backs sewn end to end.
  const limb=(points,{depth=1,out=V(1,0,0),overlap=1.6}={})=>{
    for(let i=1;i<points.length;i++){
      const a=V(...points[i-1]),b=V(...points[i]),d=b.clone().sub(a),w=(points[i-1][3]+points[i][3])/2;
      pad(a.add(b).multiplyScalar(.5),d,out,[d.length()*overlap,w*depth,w],0,plump);
    }
  };

  // Body: seat cushions sewn over a dark core.
  mass(BODY.at,BODY.r.map(v=>v*1.03),0x3f2f25);
  const rings=low?6:8,around=low?8:11;
  for(let i=0;i<rings;i++){
    const u=-1+2*(i+.5)/rings,girth=Math.sqrt(1-Math.abs(u)**2.6);
    for(let k=0;k<around;k++){
      const v=(k+(i%2)*.5+(rand()-.5)*.4)/around*Math.PI*2,dir=V(u*.95,Math.cos(v)*girth,Math.sin(v)*girth);
      const at=V(BODY.at[0]+dir.x*BODY.r[0],BODY.at[1]+dir.y*BODY.r[1],BODY.at[2]+dir.z*BODY.r[2]);
      const out=V(dir.x**3/BODY.r[0],dir.y/BODY.r[1],dir.z/BODY.r[2]),arc=2*Math.PI*girth*1.05/around;
      const along=V(1,(rand()-.5)*1.1,(rand()-.5)*1.1);
      pad(at,along,out,[BODY.r[0]*2/rings*(1.45+rand()*.45),.42+rand()*.2,Math.max(.45,arc*(1.3+rand()*.3))],dir.y>.6?.15:0,plump);
    }
  }
  // Throws of loose leather folded over the back.
  for(let i=0;i<(low?4:12);i++){
    const x=(rand()-.5)*1.5,side=rand()<.5?-1:1,s=.15+rand()*.9,girth=Math.sqrt(1-Math.abs(x)**2.6*.8);
    const out=V(x**3*.6,Math.cos(s),side*Math.sin(s)),at=V(BODY.at[0]+x*BODY.r[0],BODY.at[1]+Math.cos(s)*girth*(BODY.r[1]+.13),side*Math.sin(s)*girth*(BODY.r[2]+.13));
    pad(at,V(.5+rand()*.6,-Math.sin(s),side*Math.cos(s)),out,[.7+rand()*.35,.12,.16],.1);
  }
  // The four feet stand together on top of the ball.
  const foot=(dx,dz)=>[BALL.x+dx,BALL.radius*2-.06,dz];
  for(const side of [-1,1]){
    limb([[.72,2.5,side*.55,1.05],[.6,1.95,side*.62,.86],[.74,1.5,side*.58,.62],[1.2,1.14,side*.42,.46],[...foot(-.26,side*.2),.32]],{out:V(-1,0,0)});
    limb([[2.9,2.5,side*.55,1],[3.05,1.95,side*.62,.8],[2.94,1.5,side*.58,.58],[2.56,1.14,side*.42,.45],[...foot(.26,side*.2),.32]],{out:V(1,0,0)});
  }
  batch.add(round,place(BALL.x,BALL.radius,0,0,[BALL.radius,BALL.radius,BALL.radius]),GOLD);

  // Head: a dark core, cheeks, and the crown of couch backs.
  mass([3.72,2.95,0],[.86,.84,.7],0x4c392c);
  for(const side of [-1,1]){
    pad(V(3.55,2.5,side*.55),V(1,-.3,0),V(0,-.3,side),[1.1,.5,.9],0,plump);
    pad(V(4.12,2.72,side*.52),V(1,-.5,0),V(.4,0,side),[.95,.5,.9],0,plump);
    pad(V(4.0,3.15,side*.5),V(1,-.4,0),V(.3,.2,side),[.8,.45,.7],.05,plump);
    pad(V(3.6,3.45,side*.42),V(1,.1,0),V(0,1,side*.7),[1.2,.46,.75],.08,plump);
    // The tusks are the turned legs of a chair.
    batch.add(soft,oriented(V(4.5,2.12,side*.56),V(1,-.55,side*.15),V(0,1,0),[.62,.17,.17]),tone(3,.1));
    batch.add(soft,oriented(V(4.78,1.97,side*.6),V(1,-.55,side*.15),V(0,1,0),[.16,.1,.1]),new THREE.Color(WORN));
  }
  pad(V(3.55,3.74,0),V(0,0,1),V(-.15,1,0),[1.15,.42,.72],.1);
  pad(V(3.12,3.62,0),V(0,0,1),V(-.3,1,0),[1.3,.36,.6],.06);

  // Ears: wing-back chairs without legs, open to the front: a hollow back framed by stuffed rolls.
  for(const side of [-1,1]){
    const root=V(3.62,2.92,side*.62),wide=V(-.24,.08,side).normalize(),up=V(-.1,1,side*-.06).normalize(),front=wide.clone().cross(up).multiplyScalar(-side).normalize();
    const E=(a,b,c=0)=>root.clone().addScaledVector(wide,a).addScaledVector(up,b).addScaledVector(front,c);
    const roll=(a,b,size,shine=.05)=>pad(a.clone().add(b).multiplyScalar(.5),b.clone().sub(a),front,[a.distanceTo(b)*1.24,...size],shine,plump);
    batch.add(soft,oriented(E(.62,-.12,-.1),wide,front,[1.42,.2,1.5]),new THREE.Color(DARK).lerp(new THREE.Color(BRONZE[2]),.45));
    roll(E(0,.56,.06),E(1.22,.46,.12),[.5,.32]);            // the top rail
    roll(E(1.26,.46,.14),E(1.2,-.6,.14),[.56,.3]);       // the wing, at the outer edge
    roll(E(1.2,-.6,.12),E(.74,-1.0,.08),[.48,.32]);       // its lower corner
    roll(E(.78,-1.0,.08),E(.02,-.62,.04),[.46,.36]);        // back to the cheek
    pad(E(.6,-.42,.06),wide,front,[1,.3,.42],.04,plump);        // the seat cushion left in the hollow
    pad(E(.55,.1,-.2),wide,front.clone().negate(),[1.3,.34,1.15],0,plump); // the upholstered back, seen from behind
  }

  // Trunk: chair cushions stacked like armour, wider across than deep, the lower ones overlapping as scales.
  limb(TRUNK.slice(0,-1).map(([x,y,z,w])=>[x-.16,y-.06,z,w*.8]),{depth:.85});
  for(let i=0;i<TRUNK.length-1;i++){
    const steps=low?1:i<8?2:1;
    for(let j=0;j<steps;j++){
      const t=j/steps,[ax,ay,az,aw]=TRUNK[i],[bx,by,bz,bw]=TRUNK[i+1],mix=(p,q)=>p+(q-p)*t,w=mix(aw,bw);
      const d=V(bx-ax,by-ay,bz-az),across=i<8?V(0,0,1):V(d.z,0,-d.x).normalize(),out=across.clone().cross(d).normalize();
      if(i<8?out.x<0:out.y>0)out.negate(); // outwards: to the front, then under the curl
      pad(V(mix(ax,bx),mix(ay,by),mix(az,bz)).addScaledVector(out,-w*.12),across,out.clone().addScaledVector(d.clone().normalize(),-.25),[w*(1+rand()*.08),w*.62,d.length()/steps*(1.4+rand()*.35)],i>8?.3:.08+rand()*.14,i>7?plump:soft);
    }
  }
  const tip=TRUNK.at(-1);pad(V(tip[0]-.05,tip[1]-.1,tip[2]),V(1,.2,0),V(0,1,0),[.36,.22,.26],.6,plump); // polished by the hands of visitors
  // Tail.
  limb([[.14,3.05,0,.24],[-.04,2.7,0,.2],[-.1,2.25,.03,.16],[-.06,1.85,.05,.15],[.02,1.55,.05,.2]],{out:V(-1,0,0),overlap:2});

  soft.dispose();plump.dispose();round.dispose();core.dispose();
  return {geometry:batch.geometry(),triangles:batch.triangles};
}

// Solid pieces: the body with its legs, the head, and the trunk on the pavement.
export function couchMonsterObstacles(){
  const [bx,bz]=sculpturePoint(1.75),[hx,hz]=sculpturePoint(3.9),[tx,tz]=sculpturePoint(5.05,-.35),base={kind:'furniture',sector:COUCH_MONSTER.sector,yaw:YAW};
  return [{...base,id:'couch-monster:body',x:bx,z:bz,halfX:1.75,halfZ:1.1,height:3.8},
    {...base,id:'couch-monster:head',x:hx,z:hz,halfX:.7,halfZ:.75,height:4},
    {...base,id:'couch-monster:trunk',x:tx,z:tz,halfX:.45,halfZ:.72,height:3.5}];
}

export function buildCouchMonster(sector,quality='high'){
  if(sector!==COUCH_MONSTER.sector)return null;
  const {geometry,triangles}=couchMonsterGeometry(quality),[x,z]=sculpturePoint(0),y=groundY(...COUCH_MONSTER.point)+.06;
  // The square of dark granite it stands on, set in the pale concrete of the corner (the lawn of the building setback lies under it).
  const paving=new Batch(),rand=seeded(317),stone=[0x74777a,0x6c6f73,0x7c7f82,0x707376];
  for(let i=0;i<8;i++)for(let k=0;k<5;k++){
    const c=(u,v)=>{const p=sculpturePoint(-1+u*1.05,-2.5+v);return [p[0],.066,p[1]];};
    paving.quad(c(i,k),c(i+.985,k),c(i+.985,k+.985),c(i,k+.985),stone[Math.floor(rand()*stone.length)],[0,1,0]);
  }
  for(let i=0;i<8;i++)for(let k=0;k<4;k++){
    const c=(u,v)=>{const p=sculpturePoint(-11+u*3,-4.5+v*2.8);return [p[0],.04,p[1]];};
    paving.quad(c(i,k),c(i+1,k),c(i+1,k+1),c(i,k+1),(i+k)%2?0xbab6ad:0xb5b1a8,[0,1,0]);
  }
  const ground=drapeOnGround(paving.geometry(),3,{exact:true}),matte=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,polygonOffset:true,polygonOffsetFactor:0,polygonOffsetUnits:-3});
  const bronze=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.15});
  const root=new THREE.Group(),mesh=new THREE.Mesh(geometry,bronze),slab=new THREE.Mesh(ground,matte);root.name='toronto:couch-monster';
  mesh.name='toronto:couch-monster-bronze';mesh.position.set(x,y,z);mesh.rotation.y=YAW;mesh.castShadow=mesh.receiveShadow=true;
  slab.name='toronto:couch-monster-paving';slab.receiveShadow=true;root.add(slab,mesh);
  const ring=[[0,-1.2],[4.6,-1.2],[4.6,1.2],[0,1.2]].map(p=>sculpturePoint(...p));
  return {root,triangles,obstacles:couchMonsterObstacles(),cameraObstacles:[{kind:'building',id:COUCH_MONSTER.osmId,points:ring,minHeight:y+1.2,height:y+COUCH_MONSTER.height}],
    dispose(){root.removeFromParent();geometry.dispose();ground.dispose();bronze.dispose();matte.dispose();}};
}
