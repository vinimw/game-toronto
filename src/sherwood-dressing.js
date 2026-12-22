// Spec 0097 (revisão 1): two places around Sherwood Park the owner checked against Street View and asked to match.
// - The park's entrance at the end of Sherwood Ave (two lanes, a curbed flower bed between them, two pairs of fieldstone-and-brick gate
//   pillars with low fieldstone walls, a black lamp).
// - The paved walk through Keewatin Park (north of Eglinton, off Mount Pleasant Rd): a wide concrete walk with a brick-paver border and
//   brick cross bands, black benches, black lamp posts and raised concrete planters with shrubs.
// Sizes, colours and spacing are ESTIMATED from what the owner showed (no photo is used as a texture). World metres (x east, z south).
import * as THREE from 'three';
import {Batch,place} from './toronto-batch.js';
import {drapeOnGround,groundY} from './toronto-ground.js';

export const SHERWOOD_ENTRANCE={sector:'toronto:30:-36',lanes:[34387895,34416370],mouth:[6015.24,-7024.9]};
export const KEEWATIN_WALKS={sector:'toronto:28:-34',main:105781344,others:[105781355]};

const STONE=0x8f8070,STONE_CAP=0xb9b2a4,WALL=0x7d766b,BRICK=0xa4715b,CONCRETE=0xb9b3a7,BLACK=0x25282a,PLANTER=0xa8a49b,CURB=0xbab6ac;
const unit=(a,b)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [(b[0]-a[0])/l,(b[1]-a[1])/l];};
const yawOf=d=>-Math.atan2(d[1],d[0]);

// Points every `step` metres along a polyline: {p, d (unit direction), s (distance)}.
export function alongLine(points,step,from=0){
  const out=[];let walked=0,next=from;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<1e-6)continue;
    const d=[(b[0]-a[0])/l,(b[1]-a[1])/l];
    while(next<=walked+l){const t=next-walked;out.push({p:[a[0]+d[0]*t,a[1]+d[1]*t],d,s:next});next+=step;}
    walked+=l;
  }
  return out;
}

// The lane leaving the entrance: its points ordered from the mouth outwards.
function fromMouth(road,mouth){
  const pts=road.points,first=Math.hypot(pts[0][0]-mouth[0],pts[0][1]-mouth[1]),last=Math.hypot(pts.at(-1)[0]-mouth[0],pts.at(-1)[1]-mouth[1]);
  return first<=last?pts:[...pts].reverse();
}

export function buildSherwoodDressing(id,data,quality='high'){
  const entrance=id===SHERWOOD_ENTRANCE.sector,keewatin=id===KEEWATIN_WALKS.sector;
  if(!entrance&&!keewatin)return null;
  const solid=new Batch(),flat=new Batch(),obstacles=[];
  const box=new THREE.BoxGeometry(1,1,1),ball=new THREE.SphereGeometry(1,quality==='low'?6:10,6),pole=new THREE.CylinderGeometry(1,1,1,quality==='low'?6:8);
  const at=(x,z,lift=0)=>[x,groundY(x,z)+lift,z];
  const addBox=(x,z,y0,w,h,d,yaw,color)=>solid.add(box,place(x,groundY(x,z)+y0+h/2,z,yaw,[w,h,d]),color);
  const blocker=(name,x,z,halfX,halfZ,yaw,height)=>obstacles.push({id:`sherwood:${name}`,x,z,halfX,halfZ,yaw,height,kind:'furniture'});
  const lamp=(x,z,k)=>{
    solid.add(pole,place(x,groundY(x,z)+1.7,z,0,[.07,3.4,.07]),BLACK);
    addBox(x,z,3.3,.3,.42,.3,0,BLACK);addBox(x,z,3.72,.4,.06,.4,0,BLACK);
    solid.add(box,place(x,groundY(x,z)+3.5,z,0,[.22,.3,.22]),0xf0e2b0);
    blocker(`lamp-${k}`,x,z,.2,.2,0,3.6);
  };

  if(entrance){
    const mouth=SHERWOOD_ENTRANCE.mouth;
    const lanes=SHERWOOD_ENTRANCE.lanes.map(rid=>data.roads?.find(r=>r.osmId===rid)).filter(Boolean).map(r=>fromMouth(r,mouth));
    const dirs=lanes.map(l=>unit(l[0],l[1]));
    lanes.forEach((lane,k)=>{
      const [d]=[dirs[k]],n=[-d[1],d[0]],gate=alongLine(lane,1,9)[0];if(!gate)return;
      const half=3.1,yaw=yawOf(d);
      for(const side of [-1,1]){
        const x=gate.p[0]+n[0]*half*side,z=gate.p[1]+n[1]*half*side;
        // A pillar: fieldstone shaft with a brick band, a pale cap.
        addBox(x,z,0,.72,2.1,.72,yaw,STONE);addBox(x,z,1.5,.76,.22,.76,yaw,BRICK);addBox(x,z,2.1,.86,.12,.86,yaw,STONE_CAP);
        blocker(`pillar-${k}-${side}`,x,z,.4,.4,yaw,2.2);
        // A low fieldstone wall running away from the gate, on the outside of the lane.
        for(let w=0;w<2;w++){
          const wx=x+n[0]*side*(2.6+w*5)-d[0]*(0.2),wz=z+n[1]*side*(2.6+w*5)-d[1]*.2;
          addBox(wx,wz,0,.5,.62+(w?-.05:0),5,yaw,WALL);
          blocker(`wall-${k}-${side}-${w}`,wx,wz,.28,2.6,yaw,.65);
        }
      }
    });
    if(lanes.length===2){
      // The island between the two lanes: a curbed bed of flowers with a lamp at its tip.
      const mid=[(lanes[0][0][0]+lanes[1][0][0])/2,(lanes[0][0][1]+lanes[1][0][1])/2];
      const bis=unit([0,0],[dirs[0][0]+dirs[1][0],dirs[0][1]+dirs[1][1]]),yaw=yawOf(bis);
      for(const t of [8.2,9.8,11.4]){
        const x=mid[0]+bis[0]*t,z=mid[1]+bis[1]*t;
        addBox(x,z,0,1.9,.22,1.5,yaw,CURB);addBox(x,z,.2,1.6,.1,1.2,yaw,0x4a3a2b);
        for(let j=0;j<3;j++){
          const ox=(j-1)*.5,s=[.3,.26,.3][j];
          const px=x+bis[1]*ox,pz=z-bis[0]*ox;
          solid.add(ball,place(px,groundY(px,pz)+.45,pz,0,[s,s*.8,s]),[0xd9a441,0xc5546a,0x5f8a45][(j+Math.round(t))%3]);
        }
      }
      const tip=[mid[0]+bis[0]*6.9,mid[1]+bis[1]*6.9];lamp(tip[0],tip[1],'island');
      blocker('island',mid[0]+bis[0]*9.8,mid[1]+bis[1]*9.8,.95,2.6,yaw,.3);
    }
  }

  if(keewatin){
    const find=rid=>data.walks?.find(w=>w.osmId===rid);
    const main=find(KEEWATIN_WALKS.main);
    const walks=[main,...KEEWATIN_WALKS.others.map(find)].filter(Boolean);
    // The walk itself: a 3 m concrete band with a brick border and brick cross bands every 5 m, over the park's own walk.
    for(const walk of walks){
      const pts=walk.points,Y=(x,z,y)=>[x,y,z]; // flat pieces carry offsets only: the drape adds the ground height
      const strip=(a,b,o0,o1,y,color)=>{
        const d=unit(a,b),n=[-d[1],d[0]];
        const P=(q,o)=>Y(q[0]+n[0]*o,q[1]+n[1]*o,y);
        flat.quad(P(a,o0),P(b,o0),P(b,o1),P(a,o1),color,[0,1,0]);
      };
      for(let i=1;i<pts.length;i++){
        const a=pts[i-1],b=pts[i];if(Math.hypot(b[0]-a[0],b[1]-a[1])<.05)continue;
        strip(a,b,-1.5,1.5,.062,CONCRETE);
        strip(a,b,-1.85,-1.5,.066,BRICK);strip(a,b,1.5,1.85,.066,BRICK);
      }
      for(const {p,d} of alongLine(pts,5,2.5)){
        const n=[-d[1],d[0]],a=[p[0]-d[0]*.15,p[1]-d[1]*.15],b=[p[0]+d[0]*.15,p[1]+d[1]*.15];
        const P=(q,o)=>Y(q[0]+n[0]*o,q[1]+n[1]*o,.068);
        flat.quad(P(a,-1.85),P(b,-1.85),P(b,1.85),P(a,1.85),BRICK,[0,1,0]);
      }
    }
    if(main){
      // Raised planters, black benches and lamp posts along the main walk, alternating sides.
      alongLine(main.points,17,6).forEach(({p,d,s},k)=>{
        const n=[-d[1],d[0]],side=k%2?1:-1,x=p[0]+n[0]*2.9*side,z=p[1]+n[1]*2.9*side,yaw=yawOf(d);
        addBox(x,z,0,.9,.55,2.4,yaw,PLANTER);addBox(x,z,.5,.8,.08,2.3,yaw,0x4a3a2b);
        for(let j=-1;j<=1;j++){
          const sx=x+d[0]*j*.8,sz=z+d[1]*j*.8;
          solid.add(ball,place(sx,groundY(sx,sz)+.95,sz,0,[.5,.4,.5]),[0x4f6f3a,0x5d7c44,0x486a37][(k+j+3)%3]);
        }
        blocker(`planter-${k}`,x,z,.5,1.25,yaw,.6);
        // A bench on the other side a little further on, facing the walk.
        const bs=alongLine(main.points,1,s+8)[0];
        if(bs){
          const bn=[-bs.d[1],bs.d[0]],bx=bs.p[0]-bn[0]*2.5*side,bz=bs.p[1]-bn[1]*2.5*side,by=yawOf(bs.d);
          addBox(bx,bz,.42,1.8,.06,.5,by,BLACK);
          addBox(bx-bn[0]*(-side)*.26,bz-bn[1]*(-side)*.26,.5,1.8,.45,.05,by,BLACK);
          for(const t of [-.8,.8])addBox(bx+bs.d[0]*t,bz+bs.d[1]*t,0,.07,.42,.5,by,BLACK);
          blocker(`bench-${k}`,bx,bz,.95,.3,by,.6);
        }
        if(k%2===0){const lp=alongLine(main.points,1,s+14)[0];if(lp){const ln=[-lp.d[1],lp.d[0]];lamp(lp.p[0]+ln[0]*2.7*side,lp.p[1]+ln[1]*2.7*side,`keewatin-${k}`);}}
      });
    }
  }

  box.dispose();ball.dispose();pole.dispose();
  const group=new THREE.Group();group.name=entrance?'sherwood:entrance':'sherwood:keewatin-walk';
  const owned=[];
  if(!solid.empty){
    const geometry=solid.geometry(),material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.88});
    const mesh=new THREE.Mesh(geometry,material);mesh.castShadow=quality!=='low';mesh.receiveShadow=true;group.add(mesh);owned.push(geometry,material);
  }
  if(!flat.empty){
    const geometry=drapeOnGround(flat.geometry(),2,{exact:true}),material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
    const mesh=new THREE.Mesh(geometry,material);mesh.receiveShadow=true;group.add(mesh);owned.push(geometry,material);
  }
  return {root:group,obstacles,dispose(){group.removeFromParent();for(const o of owned)o.dispose();}};
}
