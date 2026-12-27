// Spec 0198: where each Tim Hortons storefront goes. Local imported OSM only. Regenerate with node tools/art/plan_tim_hortons_stores.mjs.
// For every Tim Hortons (same dedupe as plan_street_residents.mjs) finds its building, the outline edge that faces the street and the
// door on it, and writes src/tim-hortons-stores.js in local metres (x east, z south). With no usable wall it places a small
// free-standing unit behind the sidewalk spot planned for the resident. Run plan_street_residents.mjs first, then this, then it again.
import {readFile,writeFile} from 'node:fs/promises';
import {roadHalf,isCarRoad} from '../../src/toronto-street-art.js';
const read=async p=>JSON.parse(await readFile(new URL('../../public/'+p,import.meta.url),'utf8'));
const city=await read('data/toronto-city.osm.json');
const datasets=[{points:city.points,buildings:city.features.filter(f=>f.kind==='building'),roads:city.features.filter(isCarRoad).map(f=>({...f,...f.tags}))}];
for(const sector of city.sectors){if(!sector.context)continue;const d=await read(sector.context);if(d.playable)datasets.push(d);}
const tim=t=>/^tim hortons$/i.test(t?.name??'')||/^tim hortons$/i.test(t?.brand??'');
const project=(p,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<.01)return null;const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/l**2));const q=[a[0]+dx*t,a[1]+dz*t];return {q,t,u:[dx/l,dz/l],l,d:Math.hypot(p[0]-q[0],p[1]-q[1])};};
const inside=(p,ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;};
const R=v=>Math.round(v*100)/100;
const {TIM_HORTONS_RESIDENTS:residents}=await import('../../src/tim-hortons-residents.js');
// Street poles (traffic signals) the free-standing units and their doors must stay clear of, read from the running game (inspectWorldObstacles, kind 'pole').
const POLES=[[2529.09,-311.24]]; // Dufferin St: the signal pole that stood at the door of 1184767509
const out=[],seen=new Set(),report=[];
// Every building and road of every file: a sector file lists only the ones inside its own square.
const pool=new Map();for(const d of datasets)for(const b of d.buildings??[])if(!pool.has(b.osmId))pool.set(b.osmId,b);
// The game draws and blocks storefront landmarks by their own outlines (toronto-landmarks.json), which can differ from the OSM building: they win.
const landmarks=await read('data/toronto-landmarks.json');
for(const l of landmarks.landmarks)if(l.points?.length>=4)pool.set(l.osmId??l.id,{osmId:l.osmId??l.id,points:l.points,tags:l.tags});
const allBuildings=[...pool.values()];
const allRoads=[...new Map(datasets.flatMap(d=>[...(d.roads??[]),...(d.edge??[])]).map(r=>[r.osmId??JSON.stringify(r.points[0]),r])).values()].filter(r=>r.highway!=='service'&&isCarRoad({kind:'path',tags:r}));
const roadHit=(p,pad)=>allRoads.some(r=>r.points.slice(1).some((q,k)=>{const h=project(p,r.points[k],q);return h&&h.d<roadHalf({kind:'path',tags:r})+pad;}));
const buildingHit=(p,except)=>allBuildings.some(b=>b.osmId!==except&&Math.abs(b.points[0][0]-p[0])<300&&Math.abs(b.points[0][1]-p[1])<300&&(inside(p,b.points)||b.points.slice(1).some((v,k)=>project(p,b.points[k],v)?.d<.6)));
for(const data of datasets){
  const shops=(data.points??[]).filter(p=>tim(p.tags)).map(p=>({id:p.osmId,p:[p.x,p.z]}));
  for(const b of data.buildings??[])if(tim(b.tags??b)){const pts=b.points.slice(0,-1);const p=[0,1].map(i=>pts.reduce((s,q)=>s+q[i],0)/pts.length);if(!shops.some(s=>Math.hypot(s.p[0]-p[0],s.p[1]-p[1])<18))shops.push({id:b.osmId,p,own:b.osmId});}
  for(const shop of shops){
    if(seen.has(shop.id))continue;seen.add(shop.id);
    // The building: the one holding the point, else the nearest outline within 45 m (a mall's wall for a point drawn inside the lot).
    let best=null;
    for(const b of allBuildings){
      const ring=b.points;if(ring.length<4||Math.abs(ring[0][0]-shop.p[0])>400||Math.abs(ring[0][1]-shop.p[1])>400)continue;
      const inn=inside(shop.p,ring);let near=1e9;
      for(let i=1;i<ring.length;i++){const q=project(shop.p,ring[i-1],ring[i]);if(q&&q.d<near)near=q.d;}
      const score=shop.own===b.osmId?-1e6:inn?near:near+30;
      if(score<45&&(!best||score<best.score))best={b,score,ring};
    }
    const cands=[];
    if(best)for(let i=1;i<best.ring.length;i++){
      const a=best.ring[i-1],b=best.ring[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<5.2)continue;
      const u=[(b[0]-a[0])/len,(b[1]-a[1])/len],mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
      let normal=[u[1],-u[0]];if(inside([mid[0]+normal[0]*.4,mid[1]+normal[1]*.4],best.ring))normal=[-normal[0],-normal[1]];
      let street=null;
      for(const r of allRoads)for(let k=1;k<r.points.length;k++){const q=project(mid,r.points[k-1],r.points[k]);if(!q)continue;if((q.q[0]-mid[0])*normal[0]+(q.q[1]-mid[1])*normal[1]<=0)continue;const gap=q.d-roadHalf({kind:'path',tags:r});if(!street||gap<street.gap)street={gap};}
      const pr=project(shop.p,a,b);
      cands.push({a,b,len,u,normal,gap:street?.gap??null,t:pr?pr.t*len:len/2,score:Math.min(street?.gap??60,30)+(pr?pr.d:99)*.9-Math.min(len,20)*.1});
    }
    cands.sort((p,q)=>p.score-q.score);
    let pick=null,door=null;
    for(const c of cands){
      const half=2.6,s=Math.max(half+.6,Math.min(c.len-half-.6,shop.id===524113889?c.len*.24:c.t));
      door=[c.a[0]+c.u[0]*s,c.a[1]+c.u[1]*s];
      const anchor=[door[0]+c.normal[0]*2.2,door[1]+c.normal[1]*2.2];
      if(buildingHit(anchor,best.b.osmId)||roadHit(anchor,.4))continue;
      pick=c;break;
    }
    if(pick){
      const [x,z]=door;
      out.push({id:shop.id,sector:`toronto:${Math.floor(x/200)}:${Math.floor(z/200)}`,x:R(x),z:R(z),nx:R(pick.normal[0]),nz:R(pick.normal[1]),ux:R(pick.u[0]),uz:R(pick.u[1]),w:R(Math.min(7.2,pick.len-1.2)),street:pick.gap==null?null:R(pick.gap),osm:best.b.osmId,...(shop.id===524113889?{existing:true}:{})});
      continue;
    }
    // No usable wall (no mapped building near, or every wall opens on a road): a small free-standing unit behind the resident's sidewalk spot.
    const res=residents.find(r=>r.id===shop.id);
    if(!res){report.push({id:shop.id,problem:'no wall and no sidewalk spot'});continue;}
    let placed=null;
    for(const flip of [1,-1])for(const [hw,depth] of [[3.6,6],[2.7,4.2]])for(const along of [5,-5,7,-7,9,-9,3.5,-3.5,11,-11,14,-14])for(const set of [3.4,4.6,5.6,6.6,8]){
      if(placed)break;
      const n=[-Math.sin(res.yaw)*flip,-Math.cos(res.yaw)*flip],u=[-n[1],n[0]]; // n: away from the street (flip: the other side)
      const d=[res.x+n[0]*set+u[0]*along,res.z+n[1]*set+u[1]*along];
      const corners=[[-hw,0],[hw,0],[hw,depth],[-hw,depth]].map(([e,f])=>[d[0]+u[0]*e+n[0]*f,d[1]+u[1]*e+n[1]*f]);
      const free=corners.every(c=>!buildingHit(c,null)&&!roadHit(c,.6))&&!buildingHit([d[0]+n[0]*3,d[1]+n[1]*3],null);
      const poleClear=POLES.every(q=>{const e=(q[0]-d[0])*u[0]+(q[1]-d[1])*u[1],f=-((q[0]-d[0])*n[0]+(q[1]-d[1])*n[1]);return !(Math.abs(e)<hw+1.2&&f>-depth-1&&f<3.4);});
      if(free&&poleClear)placed={d,hw,depth,n,u};
    }
    if(!placed){report.push({id:shop.id,problem:'no room for a free-standing unit'});continue;}
    const [x,z]=placed.d,{n,u}=placed;
    out.push({id:shop.id,sector:`toronto:${Math.floor(x/200)}:${Math.floor(z/200)}`,x:R(x),z:R(z),nx:R(-n[0]),nz:R(-n[1]),ux:R(u[0]),uz:R(u[1]),w:placed.hw*2,d:placed.depth,street:null,osm:null,standalone:true});
  }
}
out.sort((a,b)=>a.id-b.id);
console.log('stores',out.length,'problems',report,'standalone',out.filter(s=>s.standalone).length);
await writeFile(new URL('../../src/tim-hortons-stores.js',import.meta.url),'// Generated from imported local OSM by tools/art/plan_tim_hortons_stores.mjs. Spec 0198.\n// id: OSM id of the Tim Hortons; x,z: the door on the street wall; nx,nz: outward normal; ux,uz: along the wall; w: storefront width (m); street: gap from the wall to the road edge (m); standalone: a small free-standing unit (d: its depth).\nexport const TIM_HORTONS_STORES=[\n'+out.map(p=>'  '+JSON.stringify(p)).join(',\n')+'\n];\n');
