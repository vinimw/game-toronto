// Spec 0072: street bridges over the rail corridor. The HRDEM is bare earth, so a bridge way
// followed the ground down into the cutting. Each crossing (the OSM bridge ways of one bridge)
// becomes one deck: ground height over its footprint, a slab, parapets and piers. Alignment is from
// OSM; widths, the straight grade between the abutments, slab and piers are ESTIMATED.
import * as THREE from 'three';
import {Batch,place} from './toronto-batch.js';
import {ENTRY,RAIL} from './toronto-gardiner.js';

const APPROACH=16,SLAB=1.2,PARAPET=1.05,DROP=1.5;

// One deck per span: an oriented rectangle along its longest way, `y0` to `y1` between abutments
// (the highest ground met at each end and just beyond it, where the cutting's wall stands).
export function spanDecks(spans,at){
  const decks=(spans??[]).map(span=>{
    const main=span.ways.reduce((a,b)=>reach(b.points)>reach(a.points)?b:a),p=main.points[0],q=main.points.at(-1);
    const l=Math.hypot(q[0]-p[0],q[1]-p[1])||1,u=[(q[0]-p[0])/l,(q[1]-p[1])/l],n=[-u[1],u[0]];
    const approach=span.approach??APPROACH; // spec 0114: a footbridge starts right on its bank, its deck drawn from the first step (`drop`)
    const all=span.ways.flatMap(w=>w.points.map(([x,z])=>({s:(x-p[0])*u[0]+(z-p[1])*u[1],o:(x-p[0])*n[0]+(z-p[1])*n[1],half:w.half})));
    const s0=Math.min(...all.map(a=>a.s)),s1=Math.max(...all.map(a=>a.s));
    const o0=Math.min(...all.map(a=>a.o-a.half)),o1=Math.max(...all.map(a=>a.o+a.half));
    const point=(s,o)=>[p[0]+u[0]*s+n[0]*o,p[1]+u[1]*s+n[1]*o];
    // Spec 0134: a `fill` span's deck line starts from the land at the outer edge of each approach, where the street meets it: the highest land under the approach itself made a step there.
    const abutment=(s,out)=>Math.max(...(span.fill?[1]:[0,.5,1]).flatMap(f=>[0,.25,.5,.75,1].map(k=>at(...point(s+out*approach*f,o0+(o1-o0)*k)))));
    return {name:span.name,approach,fill:Boolean(span.fill),under:Boolean(span.under),drop:span.drop??DROP,p,u,n,s0:s0-approach,s1:s1+approach,o0,o1,y0:abutment(s0,-1),y1:abutment(s1,1),point};
  });
  const local=(d,x,z)=>[(x-d.p[0])*d.u[0]+(z-d.p[1])*d.u[1],(x-d.p[0])*d.n[0]+(z-d.p[1])*d.n[1]];
  // Spec 0134: a `fill` deck keeps the street's own level up to where the land first falls away under it (the cutting's edge) and slopes only between those
  // two points: a line from the outer edge of one approach to the other's dipped below the street at the edge, a step of half a metre.
  for(const d of decks){
    if(!d.fill){d.e0=d.s0;d.e1=d.s1;continue;}
    const edge=(from,step,y)=>{let s=from;for(let i=0;i<400;i++,s+=step){if(s<d.s0||s>d.s1)break;const m=[.25,.5,.75].map(k=>at(...d.point(s,d.o0+(d.o1-d.o0)*k)));if(Math.max(...m)<y-.75)return s-step;}return from;};
    d.e0=Math.min(edge(d.s0,1,d.y0),(d.s0+d.s1)/2);d.e1=Math.max(edge(d.s1,-1,d.y1),(d.s0+d.s1)/2);
  }
  // The street's level where the deck leaves the land: the highest ground over the cutting's edge (the street may climb on the approach before it).
  for(const d of decks){
    const top=s=>Math.max(...[0,1,2,3].flatMap(back=>[.2,.4,.6,.8].map(k=>at(...d.point(s-back*Math.sign(d.s0+d.s1-2*s),d.o0+(d.o1-d.o0)*k)))));
    d.ye0=d.fill?Math.min(Math.max(d.y0,top(d.e0)),d.y0+.05*(d.e0-d.s0)):d.y0;d.ye1=d.fill?Math.min(Math.max(d.y1,top(d.e1)),d.y1+.05*(d.s1-d.e1)):d.y1;
  }
  const lerp=(a,b,t)=>a+(b-a)*Math.max(0,Math.min(1,t));
  const height=(d,s)=>s<d.e0?lerp(d.y0,d.ye0,(s-d.s0)/(d.e0-d.s0||1)):s>d.e1?lerp(d.ye1,d.y1,(s-d.e1)/(d.s1-d.e1||1)):lerp(d.ye0,d.ye1,(s-d.e0)/(d.e1-d.e0||1));
  const find=(x,z,margin=0)=>decks.find(d=>{const [s,o]=local(d,x,z);return s>=d.s0-margin&&s<=d.s1+margin&&o>=d.o0-margin&&o<=d.o1+margin;});
  // The ground over the deck. Across its first and last `approach` metres it rises from the land
  // to the deck's own level, so a street does not climb a step at the deck's edge.
  const lay=(d,x,z)=>{
    const [s]=local(d,x,z),y=height(d,s),edge=Math.min(s-d.s0,d.s1-s)/d.approach;
    // Spec 0134: `fill` (an embankment at each end): the street stays on the deck's line over the approaches, where the land dips below it.
    if(d.fill)return y;
    return edge>=1?y:Math.max(0,edge)*y+(1-Math.max(0,edge))*at(x,z);
  };
  const deckAt=(x,z)=>{const d=find(x,z,.5);return d?lay(d,x,z):-Infinity;};
  return {decks,height,contains:(x,z,margin=0)=>Boolean(find(x,z,margin)),at:deckAt,...walkUnder(decks,at,local,lay)};
}

// Spec 0187: a deck flagged `under` (a bridge with room beneath it: the Spadina Rd bridge over the Nordheimer Ravine) is a layer over the land, not a
// lid on it. What is drawn on the deck (street, sidewalks) keeps using `at`; the land under it is `land`. The `walker` lifts her onto the deck once she
// steps onto it and keeps that one bit of state (as the Gardiner's does); `overhead(x, z)` tells the deck over the land from the land itself.
export const CLEAR=3; // metres between land and deck from which the deck is overhead
function walkUnder(decks,land,local,lay){
  const unders=decks.filter(d=>d.under);
  if(!unders.length)return {};
  // The deck over (x, z) within `margin`: {y, lift, off, half, railed}. `railed`: where the slab and its parapets are drawn (past the approaches).
  const top=(x,z,margin=0)=>{
    for(const d of unders){
      const [s,o]=local(d,x,z),mid=(d.o0+d.o1)/2,half=(d.o1-d.o0)/2;
      if(s<d.s0-margin||s>d.s1+margin||Math.abs(o-mid)>half+margin)continue;
      const y=s<d.s0||s>d.s1?land(x,z):lay(d,x,z);
      return {y,lift:y-land(x,z),off:o-mid,half,railed:s>=d.s0+d.approach&&s<=d.s1-d.approach};
    }
    return null;
  };
  const overhead=(x,z)=>{const d=top(x,z,.5);return Boolean(d&&d.lift>CLEAR);}; // .5 m: the margin `at` has
  let on=false,last=null,y=0;
  const walker={
    get on(){return on;},
    // Her height: the deck once she steps onto it where it is within ENTRY of the land (an approach), and while she stays over it; otherwise `ground`.
    stand(x,z,ground){
      if(last&&Math.hypot(x-last[0],z-last[1])>4)on=false;
      last=[x,z];
      const d=top(x,z);
      if(!d){on=false;return ground;}
      if(on||d.lift<=ENTRY){on=true;y=d.y;return d.y;}
      return ground;
    },
    // On the railed part of the deck she is held between the parapets, except where it meets the ground; under it nothing of the deck is in her way.
    walk(x,z,radius,onGround,inside){
      if(!on)return onGround();
      const d=top(x,z);
      if(d&&!d.railed)return onGround();
      if(d&&Math.abs(d.off)<=d.half-RAIL-radius)return inside(x,z,radius);
      const e=top(x,z,radius+2);
      return Boolean(e&&e.lift<=ENTRY&&onGround());
    },
  };
  return {overhead,walker};
}
const reach=points=>Math.hypot(points.at(-1)[0]-points[0][0],points.at(-1)[1]-points[0][1]);

export function buildSpans({decks,height,walker},under){
  const root=new THREE.Group();root.name='toronto:bridges';
  const batch=new Batch(),box=new THREE.BoxGeometry(1,1,1),obstacles=[],cameraObstacles=[];
  const concrete=new THREE.Color(0xa29e95),shade=new THREE.Color(0x7c7870),paving=new THREE.Color(0x8f8c85);
  for(const [k,d] of decks.entries()){
    const yaw=Math.atan2(-d.u[1],d.u[0]),n=Math.ceil((d.s1-d.s0)/4),step=(d.s1-d.s0)/n;
    const v=(s,o,y)=>{const [x,z]=d.point(s,o);return [x,y,z];};
    for(let i=0;i<n;i++){
      const a=d.s0+step*i,b=a+step,mid=(a+b)/2,ya=height(d,a),yb=height(d,b),y=height(d,mid);
      // The approaches are ground the street climbs on; the slab starts where the deck is level.
      if(mid-d.s0<d.approach||d.s1-mid<d.approach)continue;
      const over=o=>y-under(...d.point(mid,o))>d.drop;
      // The slab hangs under the streets drawn on the deck.
      if(!over((d.o0+d.o1)/2)&&!over(d.o0)&&!over(d.o1))continue;
      batch.quad(v(a,d.o0,ya-.12),v(b,d.o0,yb-.12),v(b,d.o1,yb-.12),v(a,d.o1,ya-.12),paving,[0,1,0]);
      batch.quad(v(a,d.o0,ya-SLAB),v(b,d.o0,yb-SLAB),v(b,d.o1,yb-SLAB),v(a,d.o1,ya-SLAB),shade,[0,-1,0]);
      for(const [o,side] of [[d.o0,-1],[d.o1,1]]){
        const hint=[d.n[0]*side,0,d.n[1]*side];
        batch.quad(v(a,o,ya-SLAB),v(b,o,yb-SLAB),v(b,o,yb+PARAPET),v(a,o,ya+PARAPET),concrete,hint);
        batch.quad(v(a,o-side*.35,ya-.12),v(b,o-side*.35,yb-.12),v(b,o-side*.35,yb+PARAPET),v(a,o-side*.35,ya+PARAPET),concrete,[-hint[0],0,-hint[2]]);
        batch.quad(v(a,o,ya+PARAPET),v(b,o,yb+PARAPET),v(b,o-side*.35,yb+PARAPET),v(a,o-side*.35,ya+PARAPET),concrete,[0,1,0]);
        const [x,z]=d.point(mid,o-side*.18);
        // Spec 0187: on an `under` deck the parapets hold her only while she is on it (the walker), never from the land beneath.
        if(!d.under)obstacles.push({id:`span:${k}:parapet:${side}:${i}`,sector:'toronto-spans',kind:'bridge',x,z,halfX:step/2+.05,halfZ:.2,yaw,height:PARAPET});
      }
      // Spec 0187: the slab of an `under` deck stops the camera boom from below (it would rise through it).
      if(d.under)cameraObstacles.push({kind:'bridge',id:`span:${k}:slab:${i}`,minHeight:Math.min(ya,yb)-SLAB,height:Math.max(ya,yb),points:[v(a,d.o0,0),v(b,d.o0,0),v(b,d.o1,0),v(a,d.o1,0)].map(([x,,z])=>[x,z])});
      // A pier bent every ~24 m where the cutting is deep.
      if(i%6===3)for(const o of [d.o0+1.5,d.o1-1.5]){
        const [x,z]=d.point(mid,o),foot=under(x,z),top=y-SLAB;
        if(top-foot>1)batch.add(box,place(x,(foot+top)/2-.2,z,yaw,[1.2,top-foot+.4,1.2]),concrete);
        // Spec 0187: she walks beneath an `under` deck, so its piers are solid.
        if(d.under&&top-foot>1)obstacles.push({id:`span:${k}:pier:${o<(d.o0+d.o1)/2?0:1}:${i}`,sector:'toronto-spans',kind:'bridge',x,z,halfX:.6,halfZ:.6,yaw,height:top-foot});
      }
    }
  }
  const geometry=batch.geometry(),material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,side:THREE.DoubleSide});
  const mesh=new THREE.Mesh(geometry,material);mesh.name='toronto:bridge-decks';mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
  box.dispose();
  return {root,obstacles,cameraObstacles,walker,dispose(){root.removeFromParent();geometry.dispose();material.dispose();}};
}
