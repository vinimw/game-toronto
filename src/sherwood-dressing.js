// Spec 0097 (revisões 1 e 2): places around Sherwood Park the owner checked against Street View and asked to match.
// - The park's entrance at the end of Sherwood Ave (two lanes, a curbed flower bed between them, two pairs of fieldstone-and-brick gate
//   pillars with low fieldstone walls, a black lamp).
// - The paved walk through Keewatin Park (north of Eglinton, off Mount Pleasant Rd): a wide concrete walk of slabs with a brick-paver border and
//   brick cross bands, black metal benches with arms, cast lamp posts, raised concrete planters with dense shrubs, brick gate pillars with
//   iron railings at the street end.
// - A bench beside the trail in Sherwood Park and a children's playground next to the wading pool.
// Sizes, colours and spacing are ESTIMATED from what the owner showed (no photo is used as a texture). World metres (x east, z south).
import * as THREE from 'three';
import {Batch,place} from './toronto-batch.js';
import {drapeOnGround,groundY} from './toronto-ground.js';

export const SHERWOOD_ENTRANCE={lanes:[34387895,34416370],mouth:[6015.24,-7024.9]};
export const KEEWATIN_WALKS={main:105781344,others:[105781355],all:[105781344,105781355,105781345,105781350,105781352,208293959,208293960,909195841,909195842]};
export const TRAIL_BENCH={walk:34387893,near:[6169,-7141],side:1};
export const PLAYGROUND={at:[6228,-7236],yaw:0,clear:13};
const sectorOf=(x,z,size=200)=>`toronto:${Math.floor(x/size)}:${Math.floor(z/size)}`;

const STONE=0x8f8070,STONE_CAP=0xb9b2a4,WALL=0x7d766b,CONCRETE=[0xbab4a8,0xb3ada1,0xbfb9ad],JOINT=0x8d887e,CURB=0xbab6ac,PLANTER=0xa8a49b;
const BRICKS=[0xa4715b,0x97644f,0xae7c64,0x8f5f4b,0x9f6a55],BRICK_PILLAR=0x95604c,BLACK=0x1e2124,IRON=0x24282b;
const SHRUBS=[0x3f6a35,0x4d7a3c,0x35602f,0x58853f,0x2f5a2c],FLOWERS=[0xe7a7b8,0xf1e4a6,0xd96f84,0xf4f0e6];
const unit=(a,b)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [(b[0]-a[0])/l,(b[1]-a[1])/l];};
const yawOf=d=>-Math.atan2(d[1],d[0]);
const hash=(i,k=0)=>{const s=Math.sin(i*127.1+k*311.7+11.7)*43758.5453;return s-Math.floor(s);};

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
const distToLine=(p,line)=>{let best=Infinity;for(let i=1;i<line.length;i++){
  const a=line[i-1],b=line[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/((dx*dx+dz*dz)||1)));
  best=Math.min(best,Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t));}return best;};

// The lane leaving the entrance: its points ordered from the mouth outwards.
function fromMouth(road,mouth){
  const pts=road.points,first=Math.hypot(pts[0][0]-mouth[0],pts[0][1]-mouth[1]),last=Math.hypot(pts.at(-1)[0]-mouth[0],pts.at(-1)[1]-mouth[1]);
  return first<=last?pts:[...pts].reverse();
}

// A ribbon along a resampled walk with mitred corners, so borders stay continuous where the walk bends.
function ribbon(samples,o0,o1){
  const strips=[];
  const normal=i=>{
    const a=samples[Math.max(0,i-1)].p,b=samples[Math.min(samples.length-1,i+1)].p,d=unit(a,b),n=[-d[1],d[0]];
    const before=samples[Math.max(0,i-1)].d,after=samples[Math.min(samples.length-1,i)].d,cos=Math.max(.6,Math.abs(before[0]*after[0]+before[1]*after[1]));
    return [n[0]/cos,n[1]/cos];
  };
  for(let i=1;i<samples.length;i++){
    const n0=normal(i-1),n1=normal(i),a=samples[i-1].p,b=samples[i].p;
    strips.push({s:samples[i-1].s,mid:[(a[0]+b[0])/2,(a[1]+b[1])/2],quad:[[a[0]+n0[0]*o0,a[1]+n0[1]*o0],[b[0]+n1[0]*o0,b[1]+n1[1]*o0],[b[0]+n1[0]*o1,b[1]+n1[1]*o1],[a[0]+n0[0]*o1,a[1]+n0[1]*o1]]});
  }
  return strips;
}

export function buildSherwoodDressing(id,data,quality='high'){
  const here=(x,z)=>sectorOf(x,z)===id;
  const entrance=here(...SHERWOOD_ENTRANCE.mouth),keewatin=id===sectorOf(5660,-6722),bench=here(...TRAIL_BENCH.near),playground=here(...PLAYGROUND.at);
  if(!entrance&&!keewatin&&!bench&&!playground)return null;
  const solid=new Batch(),flat=new Batch(),obstacles=[],treeFree=[];
  const lowPoly=quality==='low';
  const box=new THREE.BoxGeometry(1,1,1),ball=new THREE.IcosahedronGeometry(1,lowPoly?0:1),pole=new THREE.CylinderGeometry(1,1,1,lowPoly?6:10),cone=new THREE.CylinderGeometry(.55,1,1,lowPoly?4:6);
  const addBox=(x,z,y0,w,h,d,yaw,color)=>solid.add(box,place(x,groundY(x,z)+y0+h/2,z,yaw,[w,h,d]),color);
  // A piece in a frame turned by `yaw`: local x along the frame's length, local z across it (its front).
  const frame=(x,z,yaw)=>({
    at:(lx,lz)=>[x+lx*Math.cos(yaw)+lz*Math.sin(yaw),z-lx*Math.sin(yaw)+lz*Math.cos(yaw)],
    box(lx,lz,y0,w,h,d,color,extra=0){const [wx,wz]=this.at(lx,lz);solid.add(box,place(wx,groundY(x,z)+y0+h/2,wz,yaw,[w,h,d],extra),color);},
    pole(lx,lz,y0,r,h,color){const [wx,wz]=this.at(lx,lz);solid.add(pole,place(wx,groundY(x,z)+y0+h/2,wz,0,[r,h,r]),color);},
  });
  const blocker=(name,x,z,halfX,halfZ,yaw,height)=>obstacles.push({id:`sherwood:${name}`,x,z,halfX,halfZ,yaw,height,kind:'furniture'});
  // A cluster of leafy blobs (a dense shrub), with a few blossoms.
  const shrub=(x,z,y0,r,seed,flowers=false)=>{
    const n=lowPoly?4:9;
    for(let i=0;i<n;i++){
      const a=hash(seed,i)*Math.PI*2,d=hash(seed,i+20)*r*.8,s=r*(.5+hash(seed,i+40)*.45);
      const px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d;
      solid.add(ball,place(px,groundY(x,z)+y0+s*.75+hash(seed,i+60)*r*.35,pz,hash(seed,i)*3,[s,s*.82,s]),SHRUBS[Math.floor(hash(seed,i+80)*SHRUBS.length)]);
    }
    if(flowers&&!lowPoly)for(let i=0;i<5;i++){
      const a=hash(seed,i+100)*Math.PI*2,d=hash(seed,i+120)*r*.9;
      solid.add(ball,place(x+Math.cos(a)*d,groundY(x,z)+y0+r*.95+hash(seed,i+140)*r*.3,z+Math.sin(a)*d,0,[.09,.08,.09]),FLOWERS[i%FLOWERS.length]);
    }
  };
  // Cast-iron style park lamp: wide fluted base, shaft, collar, glass lantern under a small roof.
  const lamp=(x,z,k)=>{
    const g=groundY(x,z);
    solid.add(pole,place(x,g+.3,z,0,[.17,.6,.17]),BLACK);solid.add(pole,place(x,g+.64,z,0,[.12,.08,.12]),BLACK);
    solid.add(pole,place(x,g+1.9,z,0,[.065,2.6,.065]),BLACK);solid.add(pole,place(x,g+2.75,z,0,[.1,.07,.1]),BLACK);
    solid.add(cone,place(x,g+3.05,z,.8,[.16,.5,.16]),0xf0e2b0);
    for(const [dx,dz] of [[-.14,-.14],[.14,-.14],[-.14,.14],[.14,.14]])solid.add(box,place(x+dx,g+3.05,z+dz,0,[.03,.52,.03]),BLACK);
    solid.add(cone,place(x,g+3.4,z,.8,[.3,.22,.3]),BLACK);solid.add(ball,place(x,g+3.55,z,0,[.05,.05,.05]),BLACK);
    obstacles.push({id:`sherwood:lamp-${k}`,x,z,radius:.22,height:3.6,kind:'furniture'});
  };
  // Metal park bench: slatted seat and back, cast ends with armrests. Faces +z of its frame.
  const parkBench=(x,z,yaw,k)=>{
    const f=frame(x,z,yaw);
    for(let i=0;i<5;i++)f.box(0,-.2+i*.1,.44,1.7,.035,.08,BLACK);
    for(let i=0;i<3;i++)f.box(0,-.27,.55+i*.1,1.7,.07,.035,BLACK);
    for(const e of [-.82,.82]){
      f.box(e,0,0,.05,.44,.5,IRON);f.box(e,-.26,.44,.05,.52,.05,IRON);
      f.box(e,.02,.64,.06,.04,.46,IRON);f.box(e,.2,.44,.05,.22,.05,IRON);
    }
    f.box(0,-.22,.2,1.64,.04,.04,IRON);
    blocker(`bench-${k}`,x,z,.95,.35,yaw,.9);
  };

  if(entrance){
    const mouth=SHERWOOD_ENTRANCE.mouth;
    const lanes=SHERWOOD_ENTRANCE.lanes.map(rid=>data.roads?.find(r=>r.osmId===rid)).filter(Boolean).map(r=>fromMouth(r,mouth));
    const dirs=lanes.map(l=>unit(l[0],l[1]));
    lanes.forEach((lane,k)=>{
      const d=dirs[k],n=[-d[1],d[0]],gate=alongLine(lane,1,9)[0];if(!gate)return;
      const half=3.1,yaw=yawOf(d);
      for(const side of [-1,1]){
        const x=gate.p[0]+n[0]*half*side,z=gate.p[1]+n[1]*half*side;
        // A pillar: fieldstone shaft with a brick band, a pale cap.
        addBox(x,z,0,.72,2.1,.72,yaw,STONE);addBox(x,z,1.5,.76,.22,.76,yaw,BRICK_PILLAR);addBox(x,z,2.1,.86,.12,.86,yaw,STONE_CAP);
        blocker(`pillar-${k}-${side}`,x,z,.4,.4,yaw,2.2);
        // A low fieldstone wall running away from the gate, on the outside of the lane.
        for(let w=0;w<2;w++){
          const wx=x+n[0]*side*(2.6+w*5)-d[0]*.2,wz=z+n[1]*side*(2.6+w*5)-d[1]*.2;
          addBox(wx,wz,0,.5,.62+(w?-.05:0),5,yaw,WALL);
          blocker(`wall-${k}-${side}-${w}`,wx,wz,.28,2.6,yaw,.65);
        }
      }
    });
    if(lanes.length===2){
      // The island between the two lanes: a curbed bed of flowers with a lamp at its tip.
      const mid=[(lanes[0][0][0]+lanes[1][0][0])/2,(lanes[0][0][1]+lanes[1][0][1])/2];
      const bis=unit([0,0],[dirs[0][0]+dirs[1][0],dirs[0][1]+dirs[1][1]]),yaw=yawOf(bis);
      [8.2,9.8,11.4].forEach((t,i)=>{
        const x=mid[0]+bis[0]*t,z=mid[1]+bis[1]*t;
        addBox(x,z,0,1.9,.22,1.5,yaw,CURB);addBox(x,z,.2,1.6,.1,1.2,yaw,0x4a3a2b);
        shrub(x,z,.28,.55,300+i,true);
      });
      const tip=[mid[0]+bis[0]*6.9,mid[1]+bis[1]*6.9];lamp(tip[0],tip[1],'island');
      blocker('island',mid[0]+bis[0]*9.8,mid[1]+bis[1]*9.8,.95,2.6,yaw,.3);
    }
  }

  if(keewatin){
    const find=rid=>data.walks?.find(w=>w.osmId===rid);
    const main=find(KEEWATIN_WALKS.main);
    const walks=[main,...KEEWATIN_WALKS.others.map(find)].filter(Boolean);
    const sideWalks=(KEEWATIN_WALKS.all.map(find)).filter(Boolean);
    for(const [wi,walk] of walks.entries()){
      const samples=alongLine(walk.points,.45,0);if(samples.length<2)continue;
      const others=sideWalks.filter(w=>w!==walk).map(w=>w.points),earlier=walks.slice(0,wi).map(w=>w.points);
      const atJunction=p=>others.some(line=>distToLine(p,line)<1.95),atCross=p=>others.some(line=>distToLine(p,line)<2.3);
      // Concrete slabs ~2.6 m long with a thin joint between them; a brick border of mixed tones; brick cross bands.
      for(const piece of ribbon(samples,-1.5,1.5)){
        const slab=Math.floor(piece.s/2.6),tone=CONCRETE[Math.floor(hash(slab,7)*CONCRETE.length)];
        const q=piece.quad;
        // A side walk stops at the edge of the walk it joins (which is drawn a hair higher), so slabs never overlap with another tone.
        if(earlier.some(line=>distToLine(piece.mid,line)<1.3))continue;
        flat.quad([q[0][0],.062,q[0][1]],[q[1][0],.062,q[1][1]],[q[2][0],.062,q[2][1]],[q[3][0],.062,q[3][1]],tone,[0,1,0]);
        if(Math.floor((piece.s+.45)/2.6)!==slab){
          const d=unit(q[0],q[1]),b=.03;
          flat.quad([q[0][0],.064,q[0][1]],[q[0][0]+d[0]*b,.064,q[0][1]+d[1]*b],[q[3][0]+d[0]*b,.064,q[3][1]+d[1]*b],[q[3][0],.064,q[3][1]],JOINT,[0,1,0]);
        }
      }
      for(const [o0,o1] of [[-1.88,-1.5],[1.5,1.88]])for(const piece of ribbon(samples,o0,o1)){
        if(atJunction(piece.mid))continue;
        const brick=BRICKS[Math.floor(hash(Math.round(piece.s*2)+(o0>0?500:0),3)*BRICKS.length)],q=piece.quad;
        flat.quad([q[0][0],.066,q[0][1]],[q[1][0],.066,q[1][1]],[q[2][0],.066,q[2][1]],[q[3][0],.066,q[3][1]],brick,[0,1,0]);
      }
      for(const {p,d,s} of alongLine(walk.points,5,2.5)){
        if(atCross(p))continue;
        const n=[-d[1],d[0]],a=[p[0]-d[0]*.16,p[1]-d[1]*.16],b=[p[0]+d[0]*.16,p[1]+d[1]*.16],brick=BRICKS[Math.floor(hash(Math.round(s),9)*BRICKS.length)];
        flat.quad([a[0]-n[0]*1.88,.068,a[1]-n[1]*1.88],[b[0]-n[0]*1.88,.068,b[1]-n[1]*1.88],[b[0]+n[0]*1.88,.068,b[1]+n[1]*1.88],[a[0]+n[0]*1.88,.068,a[1]+n[1]*1.88],brick,[0,1,0]);
      }
    }
    if(main){
      // Raised planters with dense shrubs, black metal benches and cast lamp posts along the main walk, alternating sides.
      const away=p=>sideWalks.some(w=>w!==main&&distToLine(p,w.points)<4.5);
      alongLine(main.points,17,10).forEach(({p,d,s},k)=>{
        const n=[-d[1],d[0]],side=k%2?1:-1,x=p[0]+n[0]*3.2*side,z=p[1]+n[1]*3.2*side,yaw=yawOf(d);
        if(!away([x,z])){
          addBox(x,z,0,1,.58,2.6,yaw,PLANTER);addBox(x,z,.55,.9,.08,2.5,yaw,0x4a3a2b);
          for(let j=-1;j<=1;j++)shrub(x+d[0]*j*.85,z+d[1]*j*.85,.6,.62,k*10+j+50,true);
          blocker(`planter-${k}`,x,z,.5,1.3,yaw,.6);
        }
        // A bench on the other side a little further on, facing the walk.
        const bs=alongLine(main.points,1,s+8)[0];
        if(bs){
          const bn=[-bs.d[1],bs.d[0]],bx=bs.p[0]-bn[0]*2.7*side,bz=bs.p[1]-bn[1]*2.7*side;
          if(!away([bx,bz])){const face=[bn[0]*side,bn[1]*side];parkBench(bx,bz,Math.atan2(face[0],face[1]),`keewatin-${k}`);}
        }
        if(k%2===0){const lp=alongLine(main.points,1,s+14)[0];if(lp){const ln=[-lp.d[1],lp.d[0]],lx=lp.p[0]+ln[0]*2.8*side,lz=lp.p[1]+ln[1]*2.8*side;if(!away([lx,lz]))lamp(lx,lz,`keewatin-${k}`);}}
      });
      // Where the walk meets the street: a pair of brick gate pillars with iron railings running off to each side.
      const start=alongLine(main.points,1,3)[0];
      if(start){
        const {p,d}=start,n=[-d[1],d[0]],yaw=yawOf(d);
        for(const side of [-1,1]){
          const x=p[0]+n[0]*2.6*side,z=p[1]+n[1]*2.6*side;
          addBox(x,z,0,.6,1.7,.6,yaw,BRICK_PILLAR);addBox(x,z,1.7,.74,.12,.74,yaw,STONE_CAP);addBox(x,z,1.82,.4,.16,.4,yaw,STONE_CAP);
          blocker(`gate-pillar-${side}`,x,z,.33,.33,yaw,1.9);
          const f=frame(x,z,yaw);
          // Railing: top and bottom rails with a bar every 12 cm for six metres.
          // Local z runs across the walk, away from the pillar: the rails and bars follow it, so they meet the pillar.
          for(const rail of [.18,1.18]){const [rx,rz]=f.at(0,side*3.3);addBox(rx,rz,rail,.05,.05,6,yaw,IRON);}
          for(let i=0;i<=24;i++){const [bx,bz]=f.at(0,side*(.3+i*.25));addBox(bx,bz,.18,.025,1.05,.025,yaw,IRON);}
          const [wx,wz]=f.at(0,side*3.3);blocker(`railing-${side}`,wx,wz,.1,3,yaw,1.2);
        }
      }
    }
  }

  if(bench){
    const walk=data.walks?.find(w=>w.osmId===TRAIL_BENCH.walk);
    if(walk){
      // The nearest point of the trail to where the owner marked it; the bench sits beside the trail and faces the lawn.
      const best=alongLine(walk.points,.5,0).reduce((a,b)=>Math.hypot(b.p[0]-TRAIL_BENCH.near[0],b.p[1]-TRAIL_BENCH.near[1])<Math.hypot(a.p[0]-TRAIL_BENCH.near[0],a.p[1]-TRAIL_BENCH.near[1])?b:a);
      const n=[-best.d[1],best.d[0]],side=TRAIL_BENCH.side,x=best.p[0]+n[0]*2.4*side,z=best.p[1]+n[1]*2.4*side;
      const face=[-n[0]*side,-n[1]*side];
      parkBench(x,z,Math.atan2(face[0],face[1]),'trail');
      treeFree.push({x,z,r:3.2});
    }
  }

  if(playground){
    const [cx,cz]=PLAYGROUND.at,yaw=PLAYGROUND.yaw,f=frame(cx,cz,yaw),yellow=0xe3b02f,red=0xc44a3d,blue=0x3a6fb5,green=0x5a9b4a,wood=0x8a6a45;
    treeFree.push({x:cx,z:cz,r:PLAYGROUND.clear});
    // Safety surface (wood chips) with a low curb round it.
    const half=[7,5.2],corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>f.at(a*half[0],b*half[1]));
    flat.quad(...corners.map(c=>[c[0],.07,c[1]]),0x9d8159,[0,1,0]);
    for(const [a,b,w,h] of [[0,-1,half[0]*2,.2],[0,1,half[0]*2,.2],[-1,0,.2,half[1]*2],[1,0,.2,half[1]*2]]){
      const [px,pz]=f.at(a*half[0],b*half[1]);addBox(px,pz,0,w,.16,h,yaw,CURB);
    }
    // Play structure: four posts, two decks, a roof, a slide, a ladder and a climbing wall.
    const sx=-3.4,sz=-1.6;
    for(const [px,pz] of [[-1,-1],[1,-1],[-1,1],[1,1]])f.pole(sx+px*.9,sz+pz*.9,0,.07,2.7,blue);
    f.box(sx,sz,1.2,2.05,.08,2.05,wood);f.box(sx+1.9,sz+.1,.8,1.3,.08,1.3,wood);
    for(const [px,pz] of [[1.55,-.55],[2.25,.75],[1.55,.75],[2.25,-.55]])f.pole(sx+px,sz+pz,0,.06,.8,blue);
    for(const e of [-1,1]){f.box(sx+e*.92,sz,1.28,.05,.55,2.05,0x2f4f7a);f.box(sx,sz+e*.92,1.28,2.05,.55,.05,0x2f4f7a);}
    f.box(sx,sz,2.62,2.5,.1,2.5,red);f.box(sx,sz,2.72,1.7,.1,1.7,red);
    // Slide down from the high deck.
    const slideLen=2.6;f.box(sx-.2,sz+1.0+slideLen/2*.8,.65,.6,.06,slideLen,yellow,-.45);
    for(const e of [-.33,.33])f.box(sx-.2+e,sz+1.0+slideLen/2*.8,.82,.05,.18,slideLen,yellow,-.45);
    // Ladder and a climbing wall with coloured holds.
    for(let i=0;i<5;i++)f.box(sx+.9,sz-1.05-.0,.2+i*.22,.04,.04,.7,IRON);
    f.box(sx-1.02,sz,.5,.1,1.4,1.6,green);
    for(let i=0;i<7;i++)f.box(sx-1.1,sz-.6+hash(i,2)*1.2,.2+hash(i,3)*1.0,.08,.12,.12,[red,yellow,blue][i%3]);
    // Lower deck rail and a bridge between the decks.
    f.box(sx+1.3,sz,1.0,.7,.06,.9,wood);
    // Swing set: a top bar on two A-frames, three swings on chains.
    const wx=2.6,wz=-2.2;
    for(const e of [-1,1])for(const lean of [-.45,.45]){f.pole(wx+e*2.1+lean*.35,wz+lean,0,.05,2.5,red);}
    f.box(wx,wz,2.45,4.6,.1,.1,red);
    for(let i=-1;i<=1;i++){for(const c of [-.2,.2])f.box(wx+i*1.4+c,wz,.5,.015,1.95,.015,IRON);f.box(wx+i*1.4,wz,.45,.42,.045,.2,0x2b2d2f);}
    blocker('swings',...f.at(wx,wz),2.5,.9,yaw,2.5);
    // Spring riders and a sandbox.
    for(const [px,pz,c] of [[1.1,2.5,yellow],[2.3,2.7,green]]){f.pole(px,pz,0,.07,.3,IRON);f.box(px,pz,.3,.25,.3,.7,c);f.box(px,pz+.3,.5,.22,.28,.22,c);}
    const [sbx,sbz]=f.at(-4.6,3.2);
    for(const [dx,dz,w,h] of [[0,-1.15,2.5,.12],[0,1.15,2.5,.12],[-1.15,0,.12,2.3],[1.15,0,.12,2.3]])addBox(sbx+dx,sbz+dz,0,w,.28,h,yaw,wood);
    flat.quad(...[[-1.1,-1.1],[1.1,-1.1],[1.1,1.1],[-1.1,1.1]].map(([a,b])=>[sbx+a,.09,sbz+b]),0xdccb97,[0,1,0]);
    const [bx,bz]=f.at(6.3,.4);parkBench(bx,bz,yaw-Math.PI/2,'playground');
    blocker('structure',...f.at(sx+.6,sz),2.6,2.0,yaw,2.7);
    blocker('sandbox',sbx,sbz,1.25,1.25,yaw,.3);
  }

  box.dispose();ball.dispose();pole.dispose();cone.dispose();
  const group=new THREE.Group();group.name='sherwood:dressing';
  const owned=[];
  if(!solid.empty){
    const geometry=solid.geometry(),material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.88});
    const mesh=new THREE.Mesh(geometry,material);mesh.castShadow=quality!=='low';mesh.receiveShadow=true;group.add(mesh);owned.push(geometry,material);
  }
  if(!flat.empty){
    const geometry=drapeOnGround(flat.geometry(),2,{exact:true}),material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
    const mesh=new THREE.Mesh(geometry,material);mesh.receiveShadow=true;group.add(mesh);owned.push(geometry,material);
  }
  return {root:group,obstacles,treeFree,dispose(){group.removeFromParent();for(const o of owned)o.dispose();}};
}
