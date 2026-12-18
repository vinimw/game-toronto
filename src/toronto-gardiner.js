// Spec 0068: the elevated Gardiner Expressway and its ramps (OSM `highway=motorway*` + `bridge=yes`)
// as a deck on columns, so it is no longer painted on the ground. Deck height, slab, parapets and
// column spacing are ESTIMATED; alignment, lanes and which ways are elevated come from OSM.
import * as THREE from 'three';
import {Batch,place} from './toronto-batch.js';
import {nearSegment} from './geo.js';

export const DECK_HEIGHT=11,SLAB=1.4,RAMP_GRADE=.07,TOUCHDOWN=.08;
// ESTIMATED: how far a carriageway carries on, straight, past the end of the map data.
export const RUN_OUT=900;
export const isElevatedRoad=road=>String(road.highway??road.tags?.highway??'').startsWith('motorway');

const length=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
// Height above ground at every vertex: the end of a ramp (or of any way that carries on along the
// ground) shared with no other elevated way touches down; from there the deck climbs at
// `RAMP_GRADE` up to DECK_HEIGHT.
export function deckProfiles(ways,ramps=[]){
  const grounded=new Set(ramps.flatMap(r=>r.ends));
  const uses=new Map();
  for(const way of ways)for(const id of way.ends)uses.set(id,(uses.get(id)??0)+1);
  const reach=new Map();
  for(const way of ways)way.ends.forEach((id,i)=>{
    if(uses.get(id)===1&&(way.link||grounded.has(id)))reach.set(id,0);
  });
  const lengths=ways.map(w=>w.points.reduce((t,p,i)=>i?t+length(w.points[i-1],p):0,0));
  for(let pass=0;pass<ways.length;pass++){
    let changed=false;
    ways.forEach((way,k)=>{
      const [a,b]=way.ends;
      for(const [from,to] of [[a,b],[b,a]]){
        const d=(reach.get(from)??Infinity)+lengths[k];
        if(d<(reach.get(to)??Infinity)){reach.set(to,d);changed=true;}
      }
    });
    if(!changed)break;
  }
  return ways.map((way,k)=>{
    let s=0;
    return way.points.map((p,i)=>{
      if(i)s+=length(way.points[i-1],p);
      const d=Math.min((reach.get(way.ends[0])??Infinity)+s,(reach.get(way.ends[1])??Infinity)+lengths[k]-s);
      return Math.min(DECK_HEIGHT,TOUCHDOWN+RAMP_GRADE*d);
    });
  });
}

// The expressway goes on beyond the map: an open end of a main carriageway runs straight out of
// sight instead of stopping in mid-air.
export function extendOpenEnds(ways,ramps=[]){
  const uses=new Map();
  for(const way of [...ways,...ramps])for(const id of way.ends)uses.set(id,(uses.get(id)??0)+1);
  return ways.map(way=>{
    if(way.link)return way;
    let points=way.points;const ends=[...way.ends];
    way.ends.forEach((id,i)=>{
      if(uses.get(id)!==1)return;
      const end=way.points.at(i?-1:0),before=way.points.at(i?-2:1),l=length(before,end)||1;
      const far=[end[0]+(end[0]-before[0])/l*RUN_OUT,end[1]+(end[1]-before[1])/l*RUN_OUT];
      points=i?[...points,far]:[far,...points];ends[i]=`run-out:${id}`;
    });
    return {...way,points,ends};
  });
}

// Spec 0068: she walks on the deck. `segments` are the deck's straight pieces ({a, u, len, half,
// ya, yb, la, lb}: start, unit direction, length, half width, top height and height above the ground
// at both ends). The deck top over (x, z) is found on a grid; `walker` keeps the one bit of state
// that tells "on the deck" from "under it" (the world's surface is a function of x and z only).
export const ENTRY=.45,RAIL=.4;
export function deckSurface(segments,cell=24){
  const grid=new Map(),key=(i,j)=>i+','+j;
  segments.forEach((s,k)=>{
    const b=[s.a[0],s.a[0]+s.u[0]*s.len,s.a[1],s.a[1]+s.u[1]*s.len],reach=s.half+3;
    for(let i=Math.floor((Math.min(b[0],b[1])-reach)/cell);i<=Math.floor((Math.max(b[0],b[1])+reach)/cell);i++)
      for(let j=Math.floor((Math.min(b[2],b[3])-reach)/cell);j<=Math.floor((Math.max(b[2],b[3])+reach)/cell);j++){
        const id=key(i,j);if(!grid.has(id))grid.set(id,[]);grid.get(id).push(k);
      }
  });
  // The deck top at (x, z): {y, lift, off, half}, within `margin` metres of its sides and ends;
  // where pieces overlap, the one closest to `near` (or the highest).
  return (x,z,margin=0,near=null)=>{
    let best=null;
    for(const k of grid.get(key(Math.floor(x/cell),Math.floor(z/cell)))??[]){
      const s=segments[k],dx=x-s.a[0],dz=z-s.a[1],along=dx*s.u[0]+dz*s.u[1],off=-dx*s.u[1]+dz*s.u[0];
      if(along<-margin-1||along>s.len+margin+1||Math.abs(off)>s.half+margin)continue;
      const t=Math.max(0,Math.min(1,along/s.len)),y=s.ya+(s.yb-s.ya)*t,lift=s.la+(s.lb-s.la)*t;
      if(!best||(near===null?y>best.y:Math.abs(y-near)<Math.abs(best.y-near)))best={y,lift,off,half:s.half};
    }
    return best;
  };
}

export function deckWalker(top){
  let on=false,last=null,y=0;
  return {
    get on(){return on;},
    // The height she stands at: the deck once she steps onto it where it is within `ENTRY` of the
    // ground, and while she stays over it; the ground under it.
    stand(x,z,ground){
      if(last&&Math.hypot(x-last[0],z-last[1])>4)on=false;
      last=[x,z];
      const d=top(x,z,0,on?y:null);
      if(!d){on=false;return ground;}
      if(on||d.lift<=ENTRY){on=true;y=d.y;return d.y;}
      return ground;
    },
    // On the deck she is held between the parapets, except where it meets the ground.
    walk(x,z,radius,onGround,inside){
      if(!on)return onGround();
      const d=top(x,z,0,y);
      if(d&&Math.abs(d.off)<=d.half-RAIL-radius)return inside(x,z,radius);
      const e=top(x,z,radius+2,y);
      return Boolean(e&&e.lift<=ENTRY&&onGround());
    },
  };
}

export function buildGardiner(data,{ground,roads=[]}){
  const ramps=data.ramps??[],ways=extendOpenEnds(data.gardiner??[],ramps);
  const root=new THREE.Group();root.name='toronto:gardiner';
  const obstacles=[],batch=new Batch(),box=new THREE.BoxGeometry(1,1,1);
  const concrete=new THREE.Color(0x9b978e),under=new THREE.Color(0x7c7870),asphalt=new THREE.Color(0x4f5153),line=new THREE.Color(0xd6d4cc);
  const profiles=deckProfiles(ways,ramps);
  // The ground under the deck, smoothed over ~90 m so the deck does not follow every dip.
  const level=(points,i)=>{let sum=0,n=0;for(let k=Math.max(0,i-4);k<=Math.min(points.length-1,i+4);k++){sum+=ground.at(...points[k]);n++;}return sum/n;};
  const streets=roads.filter(r=>!r.walk&&!isElevatedRoad(r));
  const onStreet=(x,z,margin)=>streets.some(r=>r.points.some((q,i)=>i&&nearSegment([x,z],r.points[i-1],q)<margin));
  const columns=[],segments=[];
  ways.forEach((way,k)=>{
    const points=[way.points[0]],lift=[profiles[k][0]];
    for(let i=1;i<way.points.length;i++){
      const a=way.points[i-1],b=way.points[i],n=Math.max(1,Math.ceil(length(a,b)/6));
      for(let j=1;j<=n;j++){points.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]);lift.push(profiles[k][i-1]+(profiles[k][i]-profiles[k][i-1])*j/n);}
    }
    const half=way.lanes*1.8+1;
    const rows=points.map((p,i)=>{
      const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)],l=length(a,b)||1,n=[-(b[1]-a[1])/l,(b[0]-a[0])/l];
      // Near the ground the deck follows the ground itself, so a ramp meets it with no step.
      const t=Math.min(1,lift[i]/DECK_HEIGHT);
      return {p,n,u:[(b[0]-a[0])/l,(b[1]-a[1])/l],y:ground.at(...p)*(1-t)+level(points,i)*t+lift[i],lift:lift[i]};
    });
    let since=18;
    for(let i=1;i<rows.length;i++){
      const a=rows[i-1],b=rows[i],o=(r,d,dy)=>[r.p[0]+r.n[0]*d,r.y+dy,r.p[1]+r.n[1]*d];
      batch.quad(o(a,-half,0),o(b,-half,0),o(b,half,0),o(a,half,0),asphalt,[0,1,0]);
      batch.quad(o(a,-half,-SLAB),o(b,-half,-SLAB),o(b,half,-SLAB),o(a,half,-SLAB),under,[0,-1,0]);
      for(const side of [-1,1]){
        const hint=[a.n[0]*side,0,a.n[1]*side];
        batch.quad(o(a,side*half,-SLAB),o(b,side*half,-SLAB),o(b,side*half,.95),o(a,side*half,.95),concrete,hint);
        batch.quad(o(a,side*(half-.4),0),o(b,side*(half-.4),0),o(b,side*(half-.4),.95),o(a,side*(half-.4),.95),concrete,[-hint[0],0,-hint[2]]);
        batch.quad(o(a,side*(half-.4),.95),o(b,side*(half-.4),.95),o(b,side*half,.95),o(a,side*half,.95),concrete,[0,1,0]);
      }
      if(i%2)batch.quad(o(a,-.08,.02),o(b,-.08,.02),o(b,.08,.02),o(a,.08,.02),line,[0,1,0]);
      // Where the deck is too low to walk under, it is solid.
      const mid=[(a.p[0]+b.p[0])/2,(a.p[1]+b.p[1])/2],gap=(a.lift+b.lift)/2-SLAB,run=length(a.p,b.p);
      if(gap<2.4&&run>.2&&Math.min(a.lift,b.lift)>ENTRY)obstacles.push({id:`gardiner:${k}:low:${i}`,sector:'toronto-gardiner',kind:'bridge',x:mid[0],z:mid[1],halfX:run/2+.1,halfZ:half,yaw:Math.atan2(-b.u[1],b.u[0]),height:gap+SLAB});
      if(run>.05)segments.push({a:a.p,u:[(b.p[0]-a.p[0])/run,(b.p[1]-a.p[1])/run],len:run,half,ya:a.y,yb:b.y,la:a.lift,lb:b.lift});
      since+=run;
      if(since>=30&&gap>2.4){
        since=0;
        // A bent: a cap beam under the slab on one column, moved along if a street is below.
        const [x,z]=b.p;
        if(onStreet(x,z,4.2)||columns.some(c=>Math.hypot(c[0]-x,c[1]-z)<14)){since=22;continue;}
        columns.push([x,z]);
        const foot=ground.at(x,z),top=b.y-SLAB,yaw=Math.atan2(-b.u[1],b.u[0]);
        batch.add(box,place(x,(foot+top-.9)/2,z,yaw,[1.6,top-.9-foot+.4,2.4]),concrete);
        batch.add(box,place(x,top-.45,z,yaw,[2,.9,half*2-.6]),under);
        obstacles.push({id:`gardiner:${k}:column:${i}`,sector:'toronto-gardiner',kind:'column',x,z,halfX:.8,halfZ:1.2,yaw,height:DECK_HEIGHT});
      }
    }
  });
  // The rest of each ramp, on the ground down to the street it meets.
  for(const ramp of ramps){
    const half=ramp.lanes*1.8+.6;
    for(let i=1;i<ramp.points.length;i++){
      const a=ramp.points[i-1],b=ramp.points[i],l=length(a,b),n=Math.max(1,Math.ceil(l/3));
      if(l<.1)continue;
      const u=[(b[0]-a[0])/l,(b[1]-a[1])/l];
      // Each segment reaches a little past its ends, to close the bends.
      for(let j=0;j<n;j++){
        const s0=j===0?-.8:l*j/n,s1=j===n-1?l+.8:l*(j+1)/n;
        const o=(s,d,dy)=>{const x=a[0]+u[0]*s-u[1]*d,z=a[1]+u[1]*s+u[0]*d;return [x,ground.at(x,z)+dy,z];};
        batch.quad(o(s0,-half,.06),o(s1,-half,.06),o(s1,half,.06),o(s0,half,.06),asphalt,[0,1,0]);
        if(j%2===0)batch.quad(o(s0,-.08,.08),o(s1,-.08,.08),o(s1,.08,.08),o(s0,.08,.08),line,[0,1,0]);
      }
    }
  }
  const geometry=batch.geometry(),material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,side:THREE.DoubleSide});
  const mesh=new THREE.Mesh(geometry,material);mesh.name='toronto:gardiner-deck';mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
  box.dispose();
  const walker=deckWalker(deckSurface(segments));
  return {root,obstacles,columns,walker,triangles:batch.triangles,dispose(){root.removeFromParent();geometry.dispose();material.dispose();}};
}
