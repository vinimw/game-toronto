// Spec 0043 (revisão 10): vertical cuts in the Toronto ground.
// The HRDEM is averaged to 8 m cells, so a 6–8 m retaining wall (the rail corridor under the Rod
// Robbie Bridge) or the walls of a street underpass (Lower Simcoe St) became 8–16 m earth slopes,
// and walls drawn on them were short steps half buried in the slope. A trench squares them:
// - a run of stations (every 2 m) along the wall, each with the ground level on its high side
//   (`high`, sampled past the slope) and on its low side (`low`), and `out`, towards the high side;
// - the ground is edited on a copy of the HRDEM (toronto-ground.js): for a retaining wall, the
//   vertices within 9 m on the low side drop to `low` and those on the high side rise to `high`;
//   an underpass is carved by carveUnderpasses;
// - a concrete wall from `low` to `high` (+0.9 m parapet), and a cap of ground (the ground's own
//   material) at `high` behind it, over what is left of the slope in the 8 m cell; she stands on
//   it (`trenchCapAt`).
// Pure functions except buildTrenches (Three.js meshes).
import * as THREE from 'three';
import {Batch} from './toronto-batch.js';
import {worldUVs} from './park-surfaces.js';

const STEP=2,PARAPET=.9,HALF=.25;

// Stations every ~2 m along a polyline: {p, u} (u: unit direction of its segment).
export function stationsAlong(points,step=STEP){
  const out=[];
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.05)continue;
    const u=[(b[0]-a[0])/l,(b[1]-a[1])/l],n=Math.max(1,Math.round(l/step));
    for(let j=out.length?1:0;j<=n;j++)out.push({p:[a[0]+u[0]*l*j/n,a[1]+u[1]*l*j/n],u});
  }
  return out;
}

const smooth=(values,r=2)=>values.map((_,i)=>{let s=0,n=0;for(let k=Math.max(0,i-r);k<=Math.min(values.length-1,i+r);k++){s+=values[k];n++;}return s/n;});

// Consecutive stations that pass `keep`, as runs of at least two.
function runsOf(stations,keep){
  const runs=[];let run=[];
  for(const s of stations){if(keep(s))run.push(s);else{if(run.length>1)runs.push(run);run=[];}}
  if(run.length>1)runs.push(run);
  return runs;
}

// A retaining wall's runs where it holds more than `minDrop` metres of ground. One side for the
// whole wall (the side most of its stations see higher), so `out` does not flip at a bend.
export function cutRuns(points,at,{sample=12,minDrop=2.5,cap=8,exclude=()=>false}={}){
  const stations=stationsAlong(points);if(stations.length<2)return [];
  const n=s=>[-s.u[1],s.u[0]],off=(p,v,d)=>[p[0]+v[0]*d,p[1]+v[1]*d];
  const vote=stations.reduce((acc,s)=>acc+Math.sign(at(...off(s.p,n(s),sample))-at(...off(s.p,n(s),-sample))),0);
  const side=vote>=0?1:-1;
  // Levels past the slope: the highest ground 6–12 m out on the high side, the lowest 6–20 m out
  // on the low side (the 8 m cells spread a cut over up to 16 m).
  for(const s of stations){const v=n(s);s.out=[v[0]*side,v[1]*side];
    s.high=Math.max(...[6,9,12].map(d=>at(...off(s.p,s.out,d))));s.low=Math.min(...[6,10,15,20].map(d=>at(...off(s.p,s.out,-d))));}
  return runsOf(stations,s=>s.high-s.low>=minDrop&&!exclude(...s.p)).map(run=>{
    const high=smooth(run.map(s=>s.high)),low=smooth(run.map(s=>s.low));
    return {kind:'cut',cap,reach:9,lowReach:16,stations:run.map((s,i)=>({p:s.p,out:s.out,high:high[i],low:low[i]}))};
  });
}

// The nearest segment of a run to (x, z): {i, t, d (signed, + towards `out`), along (distance
// past the ends, 0 inside)}.
function nearest(run,x,z){
  let best=null;const st=run.stations;
  for(let i=1;i<st.length;i++){
    const a=st[i-1].p,b=st[i].p,vx=b[0]-a[0],vz=b[1]-a[1],L2=vx*vx+vz*vz||1;
    const raw=((x-a[0])*vx+(z-a[1])*vz)/L2,t=Math.max(0,Math.min(1,raw));
    const qx=a[0]+vx*t,qz=a[1]+vz*t,dist=Math.hypot(x-qx,z-qz);
    if(!best||dist<best.dist){
      const o=st[i-1].out;best={i,t,dist,d:(x-qx)*o[0]+(z-qz)*o[1],along:Math.abs(raw-t)*Math.sqrt(L2)};
    }
  }
  return best;
}
const lerp=(run,i,t,key)=>run.stations[i-1][key]+(run.stations[i][key]-run.stations[i-1][key])*t;
const boundsOf=(run,pad)=>{const xs=run.stations.map(s=>s.p[0]),zs=run.stations.map(s=>s.p[1]);
  return [Math.min(...xs)-pad,Math.min(...zs)-pad,Math.max(...xs)+pad,Math.max(...zs)+pad];};

// The edit a retaining-wall run makes to a ground vertex at (x, z) of height h.
export function cutHeight(run,x,z,h){
  const near=nearest(run,x,z);if(!near||near.along>.5||near.d>run.reach||-near.d>(run.lowReach??run.reach))return h;
  return near.d>0?Math.max(h,lerp(run,near.i,near.t,'high')):Math.min(h,lerp(run,near.i,near.t,'low'));
}

// Ground edits on the HRDEM copy: every vertex near a retaining-wall run.
export function editGround(terrain,data,runs){
  const {width,height,xAt,zAt}=terrain,zero=data.zeroMeters??0,dx=xAt(1)-xAt(0),dz=zAt(1)-zAt(0),edits=new Map();
  for(const run of runs){
    if(run.kind!=='cut')continue;
    const [x0,z0,x1,z1]=boundsOf(run,Math.max(run.reach,run.lowReach??0)+1);
    const c0=Math.max(0,Math.floor((x0-xAt(0))/dx)),c1=Math.min(width-1,Math.ceil((x1-xAt(0))/dx));
    const r0=Math.max(0,Math.floor((z0-zAt(0))/dz)),r1=Math.min(height-1,Math.ceil((z1-zAt(0))/dz));
    for(let row=r0;row<=r1;row++)for(let col=c0;col<=c1;col++){
      const k=row*width+col,h=edits.get(k)??data.heightsCm[k]/100-zero,y=cutHeight(run,xAt(col),zAt(row),h);
      if(y!==h)edits.set(k,y);
    }
  }
  for(const [k,y] of edits)data.heightsCm[k]=Math.round((y+zero)*100);
  return edits.size;
}

// Where she stands on a cap: the highest cap level over (x, z), or -Infinity.
export function trenchCapAt(runs,x,z,ceiling=()=>null){
  let y=-Infinity;
  for(const run of runs){
    const b=run.bounds??=boundsOf(run,run.cap+1);if(x<b[0]||x>b[2]||z<b[1]||z>b[3])continue;
    const near=nearest(run,x,z);if(!near||near.along>0||near.d<HALF||near.d>run.cap)continue;
    let level=lerp(run,near.i,near.t,'high');const c=ceiling(x,z);if(c!==null)level=Math.min(level,c-.45);
    y=Math.max(y,level);
  }
  return y;
}

// Is (x, z) on a run's wall line (within r)? The district's own wall pieces skip it.
export const nearTrench=(runs,x,z,r=1.5)=>runs.some(run=>{const b=run.bounds??=boundsOf(run,run.cap+1);
  return x>=b[0]&&x<=b[2]&&z>=b[1]&&z<=b[3]&&nearest(run,x,z)?.dist<=r;});

// Walls (concrete, with a top) and caps (the ground material) of every run, and the walls'
// collision. `ceiling(x, z)`: a deck above (the Rod Robbie Bridge), or null; `open(x, z)`: no
// collision there (under the deck she walks on).
export function buildTrenches(runs,{groundMaterial=null,ceiling=()=>null,open=()=>false,onStreet=()=>false}={}){
  const root=new THREE.Group();root.name='toronto:trenches';
  const walls=new Batch(),caps=new Batch(),obstacles=[],concrete=new THREE.Color(0x9c978e),coping=new THREE.Color(0xb3aea5),grass=new THREE.Color(0xffffff);
  for(const [r,run] of runs.entries()){
    const st=run.stations;
    const top=s=>{const c=ceiling(...s.p);return c===null?s.high+PARAPET:Math.min(s.high+PARAPET,c-.45);};
    const at=(s,d,y)=>[s.p[0]+s.out[0]*d,y,s.p[1]+s.out[1]*d];
    for(let i=1;i<st.length;i++){
      const a=st[i-1],b=st[i],ta=top(a),tb=top(b),o=a.out;
      walls.quad(at(a,-HALF,a.low-.3),at(b,-HALF,b.low-.3),at(b,-HALF,tb),at(a,-HALF,ta),concrete,[-o[0],0,-o[1]]);
      walls.quad(at(a,HALF,a.high-.4),at(b,HALF,b.high-.4),at(b,HALF,tb),at(a,HALF,ta),concrete,[o[0],0,o[1]]);
      walls.quad(at(a,-HALF,ta),at(b,-HALF,tb),at(b,HALF,tb),at(a,HALF,ta),coping,[0,1,0]);
      const ca=Math.min(a.high,ta)-.09,cb=Math.min(b.high,tb)-.09;
      if(!onStreet((a.p[0]+b.p[0])/2+o[0]*(HALF+run.cap)/2,(a.p[1]+b.p[1])/2+o[1]*(HALF+run.cap)/2))caps.quad(at(a,HALF,ca),at(b,HALF,cb),at(b,run.cap,cb),at(a,run.cap,ca),grass,[0,1,0]);
      const mx=(a.p[0]+b.p[0])/2,mz=(a.p[1]+b.p[1])/2,len=Math.hypot(b.p[0]-a.p[0],b.p[1]-a.p[1]);
      if(!open(mx,mz))obstacles.push({id:`trench:${r}:${i}`,sector:'toronto-trenches',kind:'district',x:mx,z:mz,halfX:len/2+.05,halfZ:.3,
        yaw:Math.atan2(-(b.p[1]-a.p[1]),b.p[0]-a.p[0]),height:Math.max(ta,tb)-Math.min(a.low,b.low)});
    }
  }
  const disposers=[];
  if(!walls.empty){const g=walls.geometry(),m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9});
    const mesh=new THREE.Mesh(g,m);mesh.name='toronto:trench-walls';mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);disposers.push(()=>{g.dispose();m.dispose();});}
  if(!caps.empty){const g=caps.geometry();g.deleteAttribute('color');worldUVs(g,false,true);
    const own=!groundMaterial,m=groundMaterial??new THREE.MeshLambertMaterial({color:0x6f8f4e});
    const mesh=new THREE.Mesh(g,m);mesh.name='toronto:trench-caps';mesh.receiveShadow=true;root.add(mesh);disposers.push(()=>{g.dispose();if(own)m.dispose();});}
  return {root,obstacles,dispose(){for(const d of disposers)d();}};
}

// An underpass's two outer walls, outside its outermost ways (sidewalks), in the frame of its
// widest road: `high` from the ground before carving (16 m out, past the carving), `low` after.
// Call `prepare` before carving and `finish` after.
export function underpassRuns(underpasses,{cap=16,sample=16}={}){
  if(!underpasses.length)return {prepare(){},finish:()=>[]};
  const main=underpasses.reduce((a,b)=>b.half>a.half?b:a),p=main.points[0],q=main.points.at(-1);
  const L=Math.hypot(q[0]-p[0],q[1]-p[1])||1,u=[(q[0]-p[0])/L,(q[1]-p[1])/L],n=[-u[1],u[0]];
  const S=([x,z])=>(x-p[0])*u[0]+(z-p[1])*u[1],O=([x,z])=>(x-p[0])*n[0]+(z-p[1])*n[1];
  const offs=underpasses.flatMap(w=>w.points.map(pt=>[O(pt),w.half])),along=underpasses.flatMap(w=>w.points.map(S));
  const oMin=Math.min(...offs.map(([o,h])=>o-h))-.5,oMax=Math.max(...offs.map(([o,h])=>o+h))+.5;
  const sides=[[oMin-HALF,-1],[oMax+HALF,1]].map(([o,sign])=>{
    const st=[];for(let s=Math.min(...along);s<=Math.max(...along)+.01;s+=STEP)
      st.push({p:[p[0]+u[0]*s+n[0]*o,p[1]+u[1]*s+n[1]*o],out:[n[0]*sign,n[1]*sign]});
    return st;
  });
  return {
    frame:{origin:p,u,n,oMin,oMax},
    prepare(at){for(const st of sides)for(const s of st)s.high=at(s.p[0]+s.out[0]*sample,s.p[1]+s.out[1]*sample);},
    finish(at){
      return sides.flatMap(st=>{for(const s of st)s.low=at(...s.p);
        return runsOf(st,s=>s.high-s.low>1).map(run=>{const high=smooth(run.map(s=>s.high));
          return {kind:'underpass',cap,reach:0,stations:run.map((s,i)=>({p:s.p,out:s.out,high:high[i],low:s.low}))};});});
    },
  };
}

// Runs cut into pieces of at most `size` stations (sharing their ends), so a lookup only walks the
// pieces whose bounds hold the point.
export function chunkRuns(runs,size=16){
  return runs.flatMap(run=>{const out=[];for(let i=0;i<run.stations.length-1;i+=size-1)
    out.push({...run,bounds:undefined,stations:run.stations.slice(i,i+size)});return out.filter(r=>r.stations.length>1);});
}
