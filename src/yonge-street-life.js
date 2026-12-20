import * as THREE from 'three';
import {Batch,place} from './toronto-batch.js';
import {groundY} from './toronto-ground.js';

// Spec 0082. Plaza dressing and a fictional resident in the Broadway sector.
export function buildYongeStreetLife(sector,quality){
  const plaza = sector === 'toronto:26:-31';
  const broadway = sector === 'toronto:26:-32';
  const manor = sector === 'toronto:27:-28';
  if(!plaza&&!broadway&&!manor)return null;
  const batch=new Batch(),obstacles=[];
  const box=new THREE.BoxGeometry(1,1,1);
  const sphere=new THREE.SphereGeometry(1,quality==='low'?8:12,8);
  if(plaza){
    // Leave a clear apron around the TTC doors and the corner crossing.
    const paving=[0xa8a29a,0xb0aaa0,0xa49c91,0xb5aca1];
    const p=(x,z)=>[x,groundY(x,z)+.148,z];
    for(let row=0;row<18;row++)for(let col=0;col<12;col++){
      const x=5342.5+col*.8,z=-6080+row*.8;
      batch.quad(p(x,z),p(x,z+.779),p(x+.779,z+.779),p(x+.779,z),paving[(col*7+row*11+(col+row)%5)%4],[0,1,0]);
    }
    for(const [i,z] of [-6077.1,-6068.5].entries()){
      const x=5345.2,y=groundY(x,z)+.15;
      batch.add(box,place(x,y+.19,z,0,[1.18,.38,3]),0xabaaa3);
      batch.add(box,place(x,y+.389,z,0,[1.05,.023,2.8]),0x594d3d);
      for(let j=0;j<5;j++){
        batch.add(sphere,place(x,y+.49,z+(j-2)*.48,0,[.42,.21,.33]),j%2?0x68734b:0x566443);
      }
      for(let j=0;j<4;j++){
        batch.add(box,place(x+.74+j*.085,y+.43,z,0,[.069,.055,2.47]),0x845f45);
      }
      batch.add(box,place(x+.86,y+.22,z-.94,0,[.34,.43,.18]),0x4e5050);
      batch.add(box,place(x+.86,y+.22,z+.94,0,[.34,.43,.18]),0x4e5050);
      obstacles.push({id:`yonge:plaza-bench:${i}`,x:x+.24,z,halfX:.85,halfZ:1.5,height:.72,kind:'furniture'});
    }
    // Seat groups along Eglinton East, away from the door threshold and curb.
    const eastSeats=[[5401.3,-6079.2],[5411.8,-6082.3]];
    const yaw=.28;
    for(const [i,[x,z]] of eastSeats.entries()){
      const y=groundY(x,z)+.14;
      batch.add(box,place(x,y+.43,z,yaw,[2.05,.08,.51]),0x86664a);
      for(const t of [-.73,.73]){
        batch.add(box,place(x+Math.cos(yaw)*t,y+.21,z-Math.sin(yaw)*t,yaw,[.11,.42,.4]),0x3d4141);
      }
      obstacles.push({id:`yonge:east-seat:${i}`,x,z,yaw,halfX:1.025,halfZ:.255,height:.5,kind:'furniture'});
    }
  }
  if(manor){
    // Compact patio along the St. Louis frontage, leaving the curbside walk clear.
    const x=5439,z=-5474.1,angle=-.22,y=groundY(x,z)+.16;
    const deck=(a,b,c,w,h,d,color)=>{
      batch.add(box,place(x+a*Math.cos(angle)+c*Math.sin(angle),y+b,z-a*Math.sin(angle)+c*Math.cos(angle),
        angle,[w,h,d]),color);
    };
    deck(0,.1,0,2.05,.19,6.6,0x725345);
    for(const end of [-3.15,3.15]){
      deck(0,.65,end,2,.10,.08,0x9f2934);
      for(const u of [-.94,.93])deck(u,.42,end,.085,.68,.085,0xa63b43);
    }
    deck(.94,.72,0,.095,.085,6.4,0xa63b43);
    for(const t of [-2.53,0,2.53])deck(.94,.45,t,.075,.66,.075,0xa63b43);
    for(const t of [-1.85,.1,2.03]){
      deck(0,.94,t,.82,.065,.69,0x4d504a);
      deck(0,.58,t,.084,.68,.084,0x44433f);
      for(const side of [-1,1])deck(0,.59,t+side*.61,.41,.07,.35,0xa13b42);
    }
    deck(.47,1.28,-2.8,.65,2.31,.31,0x9f3034);
    deck(.47,2.51,-2.8,1.08,.37,.44,0x782530);
    obstacles.push({id:'yonge:st-louis-patio',x,z,yaw:angle,halfX:1.03,halfZ:3.3,height:.91,kind:'furniture'});
  }
  if(broadway){
    const x=5332.9,z=-6352.5,y=groundY(x,z)+.14;
    const yaw=-1.35;
    const pose=(a,b,c)=>[x+a*Math.cos(yaw)+c*Math.sin(yaw),y+b,z-a*Math.sin(yaw)+c*Math.cos(yaw)];
    const oval=(a,b,c,w,h,d,color,pitch=0,roll=0)=>
      batch.add(sphere,place(...pose(a,b,c),yaw,[w,h,d],pitch,roll),color);
    const limb=(a,b,r,color)=>{
      const start=new THREE.Vector3(...pose(...a)),end=new THREE.Vector3(...pose(...b));
      const delta=end.clone().sub(start),mid=start.clone().lerp(end,.5);
      const rotation=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.clone().normalize());
      batch.add(sphere,new THREE.Matrix4().compose(mid,rotation,new THREE.Vector3(r,delta.length()/2+r*.62,r)),color);
    };
    const coat=0x3f5957,jeans=0x393f4b,skin=0x9c735b;
    batch.add(box,place(...pose(0,.017,.14),yaw,[.58,.034,.75]),0x736455);
    oval(0,.22,.015,.23,.19,.17,jeans);
    oval(0,.48,.045,.246,.32,.166,coat,.12);
    oval(0,.79,.066,.158,.151,.125,0x2b3839);
    oval(0,.82,.123,.105,.138,.091,skin);
    oval(0,.92,.114,.121,.073,.103,0x454248);
    oval(0,.894,.166,.114,.022,.083,0x38363b);
    oval(0,.737,.169,.082,.047,.047,0x513d31);
    for(const side of [-1,1]){
      const hip=[side*.13,.24,.05],knee=[side*.17,.42,.43],ankle=[side*.18,.105,.57];
      limb(hip,knee,.105,jeans);
      limb(knee,ankle,.084,jeans);
      oval(side*.18,.067,.64,.082,.067,.146,0x372f2b);
      const elbow=[side*.235,.47,.26],hand=[side*.13,.46,.46];
      limb([side*.18,.64,.05],elbow,.079,coat);
      limb(elbow,hand,.065,coat);
      oval(...hand,.057,.035,.062,skin);
    }
    oval(.46,.18,.06,.17,.18,.14,0x715241);
    limb([.35,.21,.15],[.47,.34,.11],.023,0x473b35);
    batch.add(box,place(...pose(-.39,.07,.39),yaw,[.078,.14,.078]),0xc4a58b);
    batch.add(box,place(...pose(-.39,.146,.39),yaw,[.087,.018,.087]),0xd9ccc0);
    obstacles.push({id:'yonge:broadway-resident',x,z,radius:.53,height:1,kind:'furniture'});
  }
  box.dispose();
  sphere.dispose();
  const mesh=new THREE.Mesh(batch.geometry(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.87}));
  mesh.name=plaza?'yonge:centre-plaza':'yonge:broadway-resident';
  mesh.receiveShadow=true;
  mesh.castShadow=quality!=='low';
  return {mesh,obstacles,dispose(){mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();}};
}
