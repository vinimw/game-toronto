// Spec 0073 (V7): Love Park, Harbour Square and the Jack Layton Ferry Terminal. Two halves:
// - `planHarbour`: where things stand, from data/toronto-waterfront.json's `harbour` block. Pure
//   (no rendering), so collision and layout are testable and independent of the visual models.
// - `harbourBuilders`: the meshes of one zone, drawn with the waterfront module's own helpers.
// The terminal's identity, anchors and routes live in ferry.js; nothing here moves anybody.
import {addFlower,flowerKind,drawSoil} from './flower-art.js';
import {portalGates,ticketCounter,OPEN_ROUTES} from './ferry-counter.js';
import * as THREE from 'three';
import {pointInPolygon,seeded} from './geo.js';
import {edgeDistance} from './waterfront-geo.js';
import {polygonObstacle} from './world-obstacles.js';

const open=ring=>ring.length>1&&ring[0][0]===ring.at(-1)[0]&&ring[0][1]===ring.at(-1)[1]?ring.slice(0,-1):ring;
const centroid=ring=>{const r=open(ring);return [r.reduce((s,p)=>s+p[0],0)/r.length,r.reduce((s,p)=>s+p[1],0)/r.length];};
const lineDistance=(p,lines)=>Math.min(Infinity,...lines.map(line=>Math.min(Infinity,...line.slice(1).map((q,i)=>edgeDistance(p,[line[i],q])))));
const ringDistance=(p,ring)=>Math.min(...ring.map((q,i)=>edgeDistance(p,[ring[(i+ring.length-1)%ring.length],q])));
// A ring pushed outward from its centre by `d` metres (the heart is star-shaped about its centre).
export const grow=(ring,d)=>{const [cx,cz]=centroid(ring);return open(ring).map(([x,z])=>{const l=Math.hypot(x-cx,z-cz)||1;return [x+(x-cx)/l*d,z+(z-cz)/l*d];});};

export const SEAT_GAP=2.1,SEAT_LENGTH=2.3,POND_RIM=.45,CANOPY_HEIGHT=4.8;

// Along a closed ring: points every `step` metres with the outward unit normal and the tangent.
function along(ring,step){
  const r=open(ring),out=[];let carry=0;
  for(let i=0;i<r.length;i++){
    const a=r[i],b=r[(i+1)%r.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<1e-6)continue;
    const u=[(b[0]-a[0])/l,(b[1]-a[1])/l];
    for(let s=carry;s<l;s+=step)out.push({x:a[0]+u[0]*s,z:a[1]+u[1]*s,u});
    carry=((carry-l)%step+step)%step;
  }
  return out;
}

export function planHarbour(harbour,{water,paths=[],shore=[],level='high'}={}){
  const love=harbour?.lovePark,ferry=harbour?.ferry;
  if(!love||!ferry)return null;
  const walks=paths.filter(p=>!p.area&&p.highway!=='steps'&&p.points?.length>1).map(p=>p.points);
  const pond=open(love.pond.ring),rim=grow(pond,POND_RIM),centre=love.pond.centre;
  const waterAt=(x,z)=>water?.contains?.(x,z)??false;
  // Curved seating round the pond, following its heart, with four openings to the walk.
  const seats=[],ring=along(pond,SEAT_LENGTH+.15),openings=[.0,.25,.5,.75].map(f=>Math.floor(f*ring.length));
  for(const [i,p] of ring.entries()){
    if(openings.some(o=>Math.abs(i-o)<=1||Math.abs(i-o-ring.length)<=1))continue;
    // Outward is away from the centre; the bench faces the pond.
    const dx=p.x-centre[0],dz=p.z-centre[1],l=Math.hypot(dx,dz)||1,n=[dx/l,dz/l];
    const x=p.x+n[0]*SEAT_GAP,z=p.z+n[1]*SEAT_GAP;
    if(lineDistance([x,z],walks)<1.1||waterAt(x,z))continue;
    seats.push({x,z,yaw:-Math.atan2(p.u[1],p.u[0]),length:SEAT_LENGTH,facing:[-n[0],-n[1]]});
  }
  // Lamps and trees of the park, off the walks and off the pond's ring of seats.
  const parkRing=open(love.ring),random=seeded(7301);
  const clear=(x,z,d)=>pointInPolygon([x,z],parkRing)&&lineDistance([x,z],walks)>d&&ringDistance([x,z],pond)>SEAT_GAP+2.2&&!pointInPolygon([x,z],pond)&&!waterAt(x,z);
  const lamps=[];
  for(const p of along(love.walk?.length>3?love.walk:pond,17))if(lamps.length<(level==='low'?6:12)){
    const x=p.x-p.u[1]*2.6,z=p.z+p.u[0]*2.6;
    if(pointInPolygon([x,z],parkRing)&&!pointInPolygon([x,z],pond)&&ringDistance([x,z],pond)>SEAT_GAP+1.5)lamps.push({x,z});
  }
  const trees=[],want=level==='low'?8:level==='balanced'?14:20;
  for(let i=0;i<want*30&&trees.length<want;i++){
    const x=centre[0]+(random()-.5)*110,z=centre[1]+(random()-.5)*110;
    if(!clear(x,z,2.2)||trees.some(t=>Math.hypot(t.x-x,t.z-z)<6)||lamps.some(l=>Math.hypot(l.x-x,l.z-z)<1.5))continue;
    trees.push({kind:trees.length%3===0?'birch':'broadleaf',x,z,scale:.9+random()*.35});
  }
  const benches=(love.benches??[]).filter(b=>b.x!==undefined).map(b=>({...b,yaw:Math.atan2(centre[0]-b.x,centre[1]-b.z)}));

  // The terminal: the boarding fence runs through its mapped gates; each gate is a closed swing
  // gate (a visible barrier, since no boat is running), the stretches between are steel fence.
  const gateLine=ferry.fence?.length>1?ferry.fence:[...ferry.gates].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  // Spec 0074: three gates are open (a gap in the fence and a blue portal, each to one island); the rest stay closed.
  const portals=portalGates(ferry),counter=ticketCounter(ferry);
  const gates=ferry.gates.map((g,index)=>{
    const i=gateLine.findIndex(p=>Math.hypot(p[0]-g[0],p[1]-g[1])<.05),a=gateLine[Math.max(0,i-1)],b=gateLine[Math.min(gateLine.length-1,i+1)];
    const portal=portals.find(q=>q.index===index);
    return {x:g[0],z:g[1],yaw:-Math.atan2(b[1]-a[1],b[0]-a[0]),u:(()=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [(b[0]-a[0])/l,(b[1]-a[1])/l];})(),
      open:Boolean(portal),destination:portal?.destination??null};
  });
  const OPENING=1.5;
  const inOpening=(x,z)=>gates.some(g=>g.open&&Math.hypot(g.x-x,g.z-z)<OPENING);
  const canopy=ferry.canopy?{outer:open(ferry.canopy.outer),inner:open(ferry.canopy.inner)}:null;
  const posts=[];
  if(canopy)for(const ringPts of [canopy.outer,canopy.inner])for(const p of along(ringPts,6)){
    if(lineDistance([p.x,p.z],walks)<1.1)continue;
    posts.push({x:p.x,z:p.z});
  }
  // Harbour Square's waterside promenade: benches facing the lake, lamps and planters every few
  // metres inland of the quay coping, off the walks and clear of the terminal's boarding fence.
  const front=[],area=[6780,1150,7330,1500],inArea=([x,z])=>x>=area[0]&&x<=area[2]&&z>=area[1]&&z<=area[3];
  const shoreLine=shore.filter(inArea),spots=[];
  for(let i=1;i<shoreLine.length;i++){
    const a=shoreLine[i-1],b=shoreLine[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);
    for(let t=0;t<l;t+=1)spots.push({x:a[0]+(b[0]-a[0])*t/l,z:a[1]+(b[1]-a[1])*t/l,u:[(b[0]-a[0])/l,(b[1]-a[1])/l]});
  }
  let last=-99,count=0;
  for(const [i,p] of spots.entries()){
    if(i-last<24)continue;
    let n=[-p.u[1],p.u[0]];if(!waterAt(p.x+n[0]*1.5,p.z+n[1]*1.5))n=[-n[0],-n[1]];
    const x=p.x-n[0]*3.4,z=p.z-n[1]*3.4;
    if(waterAt(x,z)||waterAt(p.x-n[0]*1.2,p.z-n[1]*1.2)||waterAt(p.x-n[0]*8,p.z-n[1]*8)||waterAt(x+p.u[0]*6,z+p.u[1]*6)||waterAt(x-p.u[0]*6,z-p.u[1]*6)||lineDistance([x,z],walks)<1.2||gateLine.some((q,k)=>k&&edgeDistance([x,z],[gateLine[k-1],q])<8)||
      canopy&&(pointInPolygon([x,z],canopy.outer)||ringDistance([x,z],canopy.outer)<3))continue;
    last=i;count++;
    front.push({kind:count%3===0?'planter':count%3===1?'bench':'lamp',x,z,yaw:-Math.atan2(p.u[1],p.u[0]),facing:n});
  }
  // Collision of the harbour, independent of what is drawn.
  const obstacles=[];
  for(const [i,f] of front.entries())obstacles.push(f.kind==='bench'?{id:'harbour:front:'+i,sector:'toronto-waterfront',kind:'furniture',x:f.x,z:f.z,halfX:.9,halfZ:.28,yaw:f.yaw,height:.9}:
    {id:'harbour:front:'+i,sector:'toronto-waterfront',kind:'furniture',x:f.x,z:f.z,radius:f.kind==='planter'?.6:.14,height:f.kind==='planter'?.7:4.5});
  obstacles.push(polygonObstacle('harbour:pond',rim,{kind:'furniture',sector:'toronto-waterfront',height:.45}));
  for(const [i,s] of seats.entries())obstacles.push({id:'harbour:seat:'+i,sector:'toronto-waterfront',kind:'furniture',x:s.x,z:s.z,halfX:s.length/2,halfZ:.28,yaw:s.yaw,height:.9});
  for(const [i,l] of lamps.entries())obstacles.push({id:'harbour:lamp:'+i,sector:'toronto-waterfront',kind:'furniture',x:l.x,z:l.z,radius:.14,height:4.5});
  for(const [i,t] of trees.entries())obstacles.push({id:'harbour:tree:'+i,sector:'toronto-waterfront',kind:'furniture',x:t.x,z:t.z,radius:.24,height:5});
  for(const [i,b] of benches.entries())obstacles.push({id:'harbour:bench:'+i,sector:'toronto-waterfront',kind:'furniture',x:b.x,z:b.z,halfX:.9,halfZ:.28,yaw:b.yaw,height:.9});
  for(const [i,p] of posts.entries())obstacles.push({id:'harbour:post:'+i,sector:'toronto-waterfront',kind:'furniture',x:p.x,z:p.z,radius:.12,height:CANOPY_HEIGHT});
  // The boarding fence: a thin wall along each stretch, closed at the gates.
  for(let i=1;i<gateLine.length;i++){
    const a=gateLine[i-1],b=gateLine[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.5)continue;
    const u=[(b[0]-a[0])/l,(b[1]-a[1])/l];
    // Pulled back from an open gate so there is a walkable gap there.
    const t0=gates.some(g=>g.open&&Math.hypot(g.x-a[0],g.z-a[1])<.05)?OPENING:0,t1=gates.some(g=>g.open&&Math.hypot(g.x-b[0],g.z-b[1])<.05)?OPENING:0;
    const len=l-t0-t1;if(len<.3)continue;
    const cx=a[0]+u[0]*(t0+len/2),cz=a[1]+u[1]*(t0+len/2);
    obstacles.push({id:'harbour:fence:'+i,sector:'toronto-waterfront',kind:'furniture',x:cx,z:cz,halfX:len/2,halfZ:.1,yaw:-Math.atan2(u[1],u[0]),height:1.2});
  }
  if(counter)obstacles.push({id:'harbour:ticket-counter',sector:'toronto-waterfront',kind:'furniture',x:counter.x,z:counter.z,halfX:counter.halfX,halfZ:counter.halfZ,yaw:counter.yaw,height:counter.height});
  return {pond,rim,centre,seats,lamps,trees,benches,gates,gateLine,canopy,posts,front,obstacles,counter,inOpening};
}

// ---- Drawing. `kit` is the waterfront module's own toolbox (batches, colours, primitives). ----
export function harbourBuilders({data,plan,at,flat,water,kit,lake,level,own}){
  const {box,rod,bar,fill,ribbon,C,unit,place,densify,signTexture,seeded:seededRandom}=kit;
  const love=data.harbour.lovePark,ferry=data.harbour.ferry;
  const colour={plinth:new THREE.Color(0x8f8b82),slat:new THREE.Color(0x9a6b43),water:new THREE.Color(0x2f6f86),rim:new THREE.Color(0xc4c0b6),
    steel:new THREE.Color(0x4a5056),roof:new THREE.Color(0xdcd8cc),fascia:new THREE.Color(0x1d3a4f),gateRed:new THREE.Color(0xb3261e),lamp:new THREE.Color(0xf2e6b8)};

  function lovePark(b,group){
    // The pond is level: its sheet sits over the highest ground under its rim.
    const y0=Math.max(...plan.rim.map(p=>at(p[0],p[1])),...plan.pond.map(p=>at(p[0],p[1])));
    // Lawn and planting beds of the park (OSM), under the walks.
    for(const ring of love.lawns)fill(b.ground,ring,flat(.02),C.grassLight,4);
    const random=seededRandom(7302),density=level==='low'?.2:level==='balanced'?.4:.65;
    const palette=[C.pink,C.white,C.orange,C.fern,C.leaf];
    for(const bed of love.flowerbeds){
      const ring=open(bed);drawSoil(b,ring,(x,z)=>at(x,z),{top:.034,random});
      const [w,n,e,s]=ring.reduce((m,[x,z])=>[Math.min(m[0],x),Math.min(m[1],z),Math.max(m[2],x),Math.max(m[3],z)],[Infinity,Infinity,-Infinity,-Infinity]);
      const count=Math.ceil((e-w)*(s-n)*density);
      for(let i=0;i<count;i++){
        const x=w+random()*(e-w),z=n+random()*(s-n);if(!pointInPolygon([x,z],ring))continue;
        const y=at(x,z),c=palette[Math.floor(random()*palette.length)],h=.3+random()*.45;
        if(c===C.fern||c===C.leaf)b.solid.add(unit.blob,place(x,y+h*.35,z,random()*6,[.32+random()*.2,h*.55,.32+random()*.2]),c);
        else addFlower(b.solid,x,y,z,{height:h,colour:c,turn:random()*6,size:1.15,kind:flowerKind(x,z)});
      }
    }
    // The pond: a stone rim, the basin wall and a still sheet of water, a little under the rim.
    const rimTop=y0+.3,waterY=y0+.08,pond=plan.pond;
    fill(b.ground,pond,()=>waterY-.2,colour.water,4);
    const ring=[...pond,pond[0]];
    for(let i=1;i<ring.length;i++){
      const a=ring[i-1],q=ring[i];
      b.sheet.quad([a[0],rimTop,a[1]],[q[0],rimTop,q[1]],[q[0],waterY-.25,q[1]],[a[0],waterY-.25,a[1]],colour.plinth,null);
    }
    const outer=[...plan.rim,plan.rim[0]];
    for(let i=1;i<outer.length;i++){
      const a=outer[i-1],q=outer[i],pa=ring[i-1],pq=ring[i];
      b.solid.quad([pa[0],rimTop,pa[1]],[pq[0],rimTop,pq[1]],[q[0],rimTop,q[1]],[a[0],rimTop,a[1]],colour.rim,[0,1,0]);
      b.sheet.quad([a[0],rimTop,a[1]],[q[0],rimTop,q[1]],[q[0],at(...q)-.05,q[1]],[a[0],at(...a)-.05,a[1]],colour.plinth,null);
    }
    const mesh=new THREE.Mesh(waterGeometry(pond,waterY,own),lake.material);mesh.name='toronto:love-park:pond';group.add(mesh);
    // Seating: curved benches on a stone plinth, facing the water.
    for(const s of plan.seats){
      const y=at(s.x,s.z),ux=Math.cos(s.yaw),uz=-Math.sin(s.yaw);
      box(b.solid,s.x,y+.12,s.z,s.length,.24,.5,colour.plinth,s.yaw);
      box(b.solid,s.x,y+.28,s.z,s.length,.07,.46,colour.slat,s.yaw);
      box(b.solid,s.x-s.facing[0]*.22,y+.58,s.z-s.facing[1]*.22,s.length,.5,.06,colour.slat,s.yaw);
      void ux;void uz;
    }
    // The park's mapped benches, turned to the pond.
    for(const k of plan.benches){const y=at(k.x,k.z);box(b.solid,k.x,y+.43,k.z,1.8,.07,.5,colour.slat,k.yaw);box(b.solid,k.x,y+.72,k.z+Math.cos(k.yaw)*-.22,1.8,.45,.06,colour.slat,k.yaw);rod(b.solid,k.x-.7,y,k.z,.05,.43,colour.steel);rod(b.solid,k.x+.7,y,k.z,.05,.43,colour.steel);}
    for(const l of plan.lamps)lamp(b,l.x,l.z);
    for(const t of plan.trees)tree(b,t);
  }
  function tree(b,t){
    const y=at(t.x,t.z),s=t.scale,trunk=t.kind==='birch'?C.birch:C.trunk,crown=t.kind==='birch'?C.grassLight:C.leaf;
    rod(b.solid,t.x,y,t.z,(t.kind==='birch'?.09:.18)*s,3.2*s,trunk);
    for(const [dx,dy,dz,r] of [[0,4,0,1.4],[.6,3.4,.4,.9],[-.5,3.6,-.5,1]])b.solid.add(unit.ball,place(t.x+dx*s,y+dy*s,t.z+dz*s,dx,[r*s,r*s*(t.kind==='birch'?1.3:1),r*s]),crown);
  }
  // Harbour Square's promenade furniture along the quay.
  function square(b){
    for(const f of plan.front){
      const y=at(f.x,f.z);
      if(f.kind==='lamp'){lamp(b,f.x,f.z);continue;}
      if(f.kind==='planter'){
        b.solid.add(unit.cylinder,place(f.x,y+.3,f.z,0,[.62,.6,.62]),colour.plinth);b.solid.add(unit.blob,place(f.x,y+.75,f.z,0,[.5,.3,.5]),C.leaf);
        for(const a of [0,2,4])b.solid.add(unit.blob,place(f.x+Math.cos(a)*.25,y+.9,f.z+Math.sin(a)*.25,a,[.16,.12,.16]),a===2?C.pink:C.white);
        continue;
      }
      box(b.solid,f.x,y+.43,f.z,1.8,.07,.5,colour.slat,f.yaw);box(b.solid,f.x-f.facing[0]*.22,y+.72,f.z-f.facing[1]*.22,1.8,.45,.06,colour.slat,f.yaw);
      rod(b.solid,f.x-Math.cos(f.yaw)*.7,y,f.z+Math.sin(f.yaw)*.7,.05,.43,colour.steel);rod(b.solid,f.x+Math.cos(f.yaw)*.7,y,f.z-Math.sin(f.yaw)*.7,.05,.43,colour.steel);
    }
  }
  function lamp(b,x,z){
    const y=at(x,z);
    rod(b.solid,x,y,z,.07,4.2,colour.steel);bar(b.solid,[x,y+4.2,z],[x+.5,y+4.35,z],.04,colour.steel);
    b.solid.add(unit.blob,place(x+.55,y+4.3,z,0,[.22,.12,.22]),colour.lamp);
  }
  function waterGeometry(ring,y,owned){
    const pts=open(ring),g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pts.flatMap(([x,z])=>[x,y,z]),3));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(pts.flatMap(()=>[0,1,0]),3));
    g.setIndex(THREE.ShapeUtils.triangulateShape(pts.map(([x,z])=>new THREE.Vector2(x,z)),[]).flatMap(([i,j,k])=>[i,k,j]));
    g.computeBoundingSphere();owned.push(g);return g;
  }

  function terminal(b,group){
    const canopy=plan.canopy;
    if(canopy){
      const top=Math.max(...canopy.outer.map(p=>at(...p)))+CANOPY_HEIGHT;
      const tris=THREE.ShapeUtils.triangulateShape(canopy.outer.map(([x,z])=>new THREE.Vector2(x,z)),[canopy.inner.map(([x,z])=>new THREE.Vector2(x,z))]);
      const all=[...canopy.outer,...canopy.inner];
      for(const [i,j,k] of tris)b.solid.tri([all[i][0],top,all[i][1]],[all[j][0],top,all[j][1]],[all[k][0],top,all[k][1]],colour.roof,[0,1,0]);
      // Spec 0076: the soffit, both windings 3 cm under the roof so one of them always faces down (the roof was see-through from below).
      for(const [i,j,k] of tris)for(const [u,v,w] of [[i,j,k],[k,j,i]])b.solid.tri([all[u][0],top-.03,all[u][1]],[all[v][0],top-.03,all[v][1]],[all[w][0],top-.03,all[w][1]],colour.fascia,[0,-1,0]);
      for(const ring of [canopy.outer,canopy.inner])for(let i=0;i<ring.length;i++){
        const a=ring[i],q=ring[(i+1)%ring.length];
        b.sheet.quad([a[0],top,a[1]],[q[0],top,q[1]],[q[0],top-.55,q[1]],[a[0],top-.55,a[1]],colour.fascia,null);
        b.sheet.quad([q[0],top,q[1]],[a[0],top,a[1]],[a[0],top-.55,a[1]],[q[0],top-.55,q[1]],colour.fascia,null);
      }
      for(const p of plan.posts)rod(b.solid,p.x,at(p.x,p.z),p.z,.09,top-at(p.x,p.z),colour.steel);
      // The name on the longest outer edge that faces Queens Quay (north).
      let best=null;
      for(let i=0;i<canopy.outer.length;i++){
        const a=canopy.outer[i],q=canopy.outer[(i+1)%canopy.outer.length],l=Math.hypot(q[0]-a[0],q[1]-a[1]);
        const c=centroid(canopy.outer),n=[-(q[1]-a[1])/l,(q[0]-a[0])/l],out=(a[0]+q[0])/2-c[0]>=0?1:1;void out;
        const mid=[(a[0]+q[0])/2,(a[1]+q[1])/2],side=(mid[0]-c[0])*n[0]+(mid[1]-c[1])*n[1]>0?n:[-n[0],-n[1]];
        const score=l*(side[1]<0?1.4:1)*(side[0]<0?1.2:1);if(!best||score>best.score)best={a,q,l,side,mid,score};
      }
      const texture=best&&signTexture('JACK LAYTON FERRY TERMINAL','#1d3a4f','#f4f2ec');
      if(texture){
        const width=Math.min(15,best.l-1),geometry=new THREE.PlaneGeometry(width,width/8),material=new THREE.MeshStandardMaterial({map:texture,roughness:.7});
        const sign=new THREE.Mesh(geometry,material);
        sign.position.set(best.mid[0]+best.side[0]*.06,top-.3,best.mid[1]+best.side[1]*.06);
        sign.rotation.y=Math.atan2(best.side[0],best.side[1]);group.add(sign);own.push(geometry,material,texture);
      }
    }
    // Boarding gates and fence: closed swing gates in a steel fence (visible barriers, spec 0073).
    const line=plan.gateLine;
    for(let i=1;i<line.length;i++){
      const a=line[i-1],q=line[i];
      for(const p of densify([a,q],1.6))if(!plan.inOpening(p[0],p[1]))fenceBay(b,p);
      // The rails stop short of an open gate.
      const l=Math.hypot(q[0]-a[0],q[1]-a[1])||1,ux=(q[0]-a[0])/l,uz=(q[1]-a[1])/l;
      const cut=p=>plan.gates.some(g=>g.open&&Math.hypot(g.x-p[0],g.z-p[1])<.05)?1.5:0;
      const a2=[a[0]+ux*cut(a),a[1]+uz*cut(a)],q2=[q[0]-ux*cut(q),q[1]-uz*cut(q)];
      if(l-cut(a)-cut(q)>.3)for(const h of [1.15,.55])bar(b.solid,[a2[0],at(...a2)+h,a2[1]],[q2[0],at(...q2)+h,q2[1]],.03,colour.steel);
    }
    for(const g of plan.gates)gate(b,g);
    if(plan.counter)ticketCounterArt(b,group);
    gateSigns(group);
    // Waiting area: benches under the canopy, along the ticket side.
    if(canopy){
      const c=centroid(canopy.inner);
      for(const [dx,dz,yaw] of [[-4,-3,.4],[4,-3,.4],[-4,3,.4],[4,3,.4]]){
        const x=c[0]+dx,z=c[1]+dz;if(plan.posts.some(p=>Math.hypot(p.x-x,p.z-z)<1))continue;
        const y=at(x,z);box(b.solid,x,y+.45,z,1.8,.07,.5,colour.slat,yaw);box(b.solid,x,y+.12,z,1.7,.24,.45,colour.plinth,yaw);
      }
    }
    // Berths: a timber boarding platform at each stop, behind the fence.
    for(const berth of ferry.berths??[]){
      const [sx,sz]=berth.stop,dx=berth.stop[0]-berth.gate[0],dz=berth.stop[1]-berth.gate[1],l=Math.hypot(dx,dz)||1,u=[dx/l,dz/l];
      const p=[berth.gate[0]+u[0]*Math.min(l,12),berth.gate[1]+u[1]*Math.min(l,12)];
      if(water.contains(...p)||water.contains(sx,sz)&&l<2)continue;
      ribbon(b.timber,[berth.gate,p],2.6,()=>water.level+.75,C.wood,{keep:(x,z)=>!water.contains(x,z)});
    }
  }
  // The ticket counter: a booth with a glass screen and an awning, and a sign over each open gate.
  function ticketCounterArt(b,group){
    const c=plan.counter,y=at(c.x,c.z);
    box(b.solid,c.x,y,c.z,c.halfX*2,c.height-.08,c.halfZ*2,colour.plinth,0);
    box(b.solid,c.x,y+c.height-.08,c.z,c.halfX*2+.2,.08,c.halfZ*2+.3,colour.slat,0);
    for(const sx of [-1,1])rod(b.solid,c.x+sx*(c.halfX-.1),y+c.height,c.z-c.halfZ+.1,.05,1.5,colour.steel);
    box(b.solid,c.x,y+c.height+1.5,c.z-.1,c.halfX*2+.4,.1,c.halfZ*2+1.2,colour.roof,0);
    bar(b.solid,[c.x-c.halfX,y+c.height+.6,c.z-c.halfZ+.1],[c.x+c.halfX,y+c.height+.6,c.z-c.halfZ+.1],.03,colour.steel);
    const texture=signTexture('FERRY TICKETS','#1d3a4f','#f4f2ec');
    if(texture){
      const geometry=new THREE.PlaneGeometry(2.8,.6),material=new THREE.MeshStandardMaterial({map:texture,roughness:.7});
      const sign=new THREE.Mesh(geometry,material);sign.position.set(c.x,y+c.height+1.0,c.z+c.halfZ+.52);group.add(sign);own.push(geometry,material,texture);
    }
  }
  function gateSigns(group){
    const names={'hanlans-point':"HANLAN'S POINT",'centre-island':'CENTRE ISLAND','wards-island':"WARD'S ISLAND"};
    for(const g of plan.gates.filter(q=>q.open)){
      const running=OPEN_ROUTES.includes(g.destination);
      const texture=signTexture((names[g.destination]??'ISLAND FERRY')+(running?'':' · CLOSED'),running?'#1d3a4f':'#5d6166','#f4f2ec');if(!texture)continue;
      const y=at(g.x,g.z),geometry=new THREE.PlaneGeometry(2.8,.55),material=new THREE.MeshStandardMaterial({map:texture,roughness:.7});
      // Facing the plaza (the side of the counter), upright between the posts.
      let n=[-g.u[1],g.u[0]];const to=plan.counter?[plan.counter.x-g.x,plan.counter.z-g.z]:[-1,-1];if(n[0]*to[0]+n[1]*to[1]<0)n=[-n[0],-n[1]];
      const sign=new THREE.Mesh(geometry,material);sign.position.set(g.x+n[0]*.1,y+2.5,g.z+n[1]*.1);sign.rotation.y=Math.atan2(n[0],n[1]);group.add(sign);own.push(geometry,material,texture);
    }
  }
  function fenceBay(b,[x,z]){
    const y=at(x,z);rod(b.solid,x,y,z,.04,1.2,colour.steel);
  }
  function gate(b,g){
    const y=at(g.x,g.z);
    const [ux,uz]=g.u;
    if(g.open){
      // An open gate: two tall posts and a lintel, the red bar swung back against the post.
      for(const side of [-1.5,1.5])rod(b.solid,g.x+ux*side,y,g.z+uz*side,.09,2.9,colour.steel);
      bar(b.solid,[g.x-ux*1.5,y+2.9,g.z-uz*1.5],[g.x+ux*1.5,y+2.9,g.z+uz*1.5],.07,colour.gateRed);
      bar(b.solid,[g.x-ux*1.5,y+1.0,g.z-uz*1.5],[g.x-ux*1.5+uz*1.1,y+1.0,g.z-uz*1.5-ux*1.1],.04,colour.gateRed);
      return;
    }
    for(const side of [-1.1,1.1])rod(b.solid,g.x+ux*side,y,g.z+uz*side,.07,1.5,colour.steel);
    bar(b.solid,[g.x-ux*1.1,y+1.0,g.z-uz*1.1],[g.x+ux*1.1,y+1.0,g.z+uz*1.1],.05,colour.gateRed);
    bar(b.solid,[g.x-ux*1.1,y+.6,g.z-uz*1.1],[g.x+ux*1.1,y+.6,g.z+uz*1.1],.05,colour.steel);
  }
  return {lovePark,terminal,square};
}
