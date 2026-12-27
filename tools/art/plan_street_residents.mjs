// Spec 0117: local imported OSM only. Regenerate with node tools/art/plan_street_residents.mjs.
import {readFile,writeFile} from 'node:fs/promises';
import {roadHalf,isCarRoad} from '../../src/toronto-street-art.js';
const read=async p=>JSON.parse(await readFile(new URL('../../public/'+p,import.meta.url),'utf8'));
const city=await read('data/toronto-city.osm.json');
const datasets=[{sector:null,points:city.points,buildings:city.features.filter(f=>f.kind==='building'),walks:city.features.filter(f=>f.kind==='path'&&f.tags?.footway==='sidewalk').map(f=>({...f,...f.tags})),roads:city.features.filter(isCarRoad).map(f=>({...f,...f.tags})),bounds:city.bbox}];
for(const sector of city.sectors){if(!sector.context)continue;const d=await read(sector.context);if(d.playable)datasets.push(d);}
const tim=t=>/^tim hortons$/i.test(t?.name??'')||/^tim hortons$/i.test(t?.brand??'');
const project=(p,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<.01)return null;const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/l**2));const q=[a[0]+dx*t,a[1]+dz*t];return {q,u:[dx/l,dz/l],d:Math.hypot(p[0]-q[0],p[1]-q[1])};};
const inside=(p,ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;};
// Spec 0197: keep the person clear of the storefront's door (its anchor is 2.2 m out from the wall): slide along the sidewalk until 4.4 m away.
let stores=[];try{stores=(await import('../../src/tim-hortons-stores.js?'+Date.now())).TIM_HORTONS_STORES;}catch{}
const output=[],seen=new Set();
for(const data of datasets){
 const shops=(data.points??[]).filter(p=>tim(p.tags)).map(p=>({id:p.osmId,p:[p.x,p.z]}));
 for(const b of data.buildings??[])if(tim(b.tags??b)){const pts=b.points.slice(0,-1);const p=[0,1].map(i=>pts.reduce((s,q)=>s+q[i],0)/pts.length);if(!shops.some(s=>Math.hypot(s.p[0]-p[0],s.p[1]-p[1])<18))shops.push({id:b.osmId,p});}
 for(const shop of shops){
  if(seen.has(shop.id))continue;seen.add(shop.id);
  if(shop.id===524113889){output.push({id:shop.id,sector:'toronto:26:-32',x:5332.9,z:-6352.5,yaw:-1.35});continue;}
  const roads=[...(data.roads??[]),...(data.edge??[])].filter(r=>r.highway!=='service'&&isCarRoad({kind:'path',tags:r}));
  const segments=roads.flatMap(r=>r.points.slice(1).map((b,i)=>{const proj=project(shop.p,r.points[i],b);return proj&&{...proj,a:r.points[i],b,half:roadHalf({kind:'path',tags:r})};})).filter(Boolean).sort((a,b)=>a.d-b.d);
  let best=null;
  // Prefer the centre of a mapped sidewalk to an inferred furniture strip.
  const sidewalks=[...(data.walks??[]),...(data.edge??[])].filter(w=>w.footway==='sidewalk');
  for(const walk of sidewalks)for(let i=1;i<walk.points.length;i++){
    const q=project(shop.p,walk.points[i-1],walk.points[i]);if(!q||q.d>100)continue;
    for(const shift of [-3,3,0]){
      const p=q.q.map((v,j)=>v+q.u[j]*shift);
      if((data.buildings??[]).some(b=>inside(p,b.points)||b.points.slice(1).some((v,k)=>project(p,b.points[k],v)?.d<.95)))continue;
      const near=segments.map(r=>({...r,hit:project(p,r.a,r.b)})).sort((a,b)=>a.hit.d-b.hit.d)[0];
      if(!near||segments.some(r=>project(p,r.a,r.b)?.d<r.half+.9))continue;
      const d=near.hit.d,n=p.map((v,j)=>(v-near.hit.q[j])/d);
      const score=Math.hypot(p[0]-shop.p[0],p[1]-shop.p[1])+Math.abs(shift+3)*.05;
      if(!best||score<best.score)best={p,n,score};
    }
  }
  for(const s of segments.slice(0,32)){
   if(s.d<.1||s.d>180)continue;const sign=Math.sign((shop.p[0]-s.q[0])*(-s.u[1])+(shop.p[1]-s.q[1])*s.u[0])||1;const n=[-s.u[1]*sign,s.u[0]*sign];
   for(const shift of [-3,3,-5,5,0,-8,8,-12,12,-16,16])for(const inset of [1.4,2,2.7,3.5,4.5]){
    const p=s.q.map((v,i)=>v+n[i]*(s.half+inset)+s.u[i]*shift);
    if((data.buildings??[]).some(b=>inside(p,b.points)||b.points.slice(1).some((q,i)=>project(p,b.points[i],q)?.d<.95)))continue;
    if(segments.some(r=>r!==s&&project(p,r.a,r.b)?.d<r.half+.9))continue;
    const score=25+Math.hypot(p[0]-shop.p[0],p[1]-shop.p[1])+Math.abs(shift+3)*.05+inset*.15;
    if(!best||score<best.score)best={p,n,score};
   }
  }
  if(!best)throw Error('No clear sidewalk for Tim Hortons '+shop.id+' '+JSON.stringify(shop.p));
  const store=stores.find(t=>t.id===shop.id);
  if(store){
    const door=[store.x+store.nx*2.2,store.z+store.nz*2.2],clear=p=>Math.hypot(p[0]-door[0],p[1]-door[1])>=4.4&&Math.hypot(p[0]-store.x,p[1]-store.z)>=3.6;
    if(!clear(best.p)){
      const along=[store.ux,store.uz],cross=[-best.n[1],best.n[0]];
      let found=null;
      for(const dir of [cross,along])for(const k of [4.6,-4.6,6,-6,8,-8,10,-10,12,-12])for(const inset of [0,.6,-.6]){
        if(found)break;
        const p=[best.p[0]+dir[0]*k+best.n[0]*inset,best.p[1]+dir[1]*k+best.n[1]*inset];
        if(!clear(p))continue;
        if((data.buildings??[]).some(b=>inside(p,b.points)||b.points.slice(1).some((q,i)=>project(p,b.points[i],q)?.d<.95)))continue;
        if(segments.some(r=>project(p,r.a,r.b)?.d<r.half+.9))continue;
        found=p;
      }
      if(found)best={...best,p:found};else console.warn('Resident left near the door of',shop.id);
    }
  }
  const [x,z]=best.p.map(v=>Math.round(v*100)/100);
  output.push({id:shop.id,sector:`toronto:${Math.floor(x/200)}:${Math.floor(z/200)}`,x,z,yaw:Math.round(Math.atan2(-best.n[0],-best.n[1])*1e4)/1e4});
 }
}
output.sort((a,b)=>a.id-b.id);
await writeFile(new URL('../../src/tim-hortons-residents.js',import.meta.url),'// Generated from imported local OSM by tools/art/plan_street_residents.mjs. Spec 0117.\nexport const TIM_HORTONS_RESIDENTS=[\n'+output.map(p=>'  '+JSON.stringify(p)).join(',\n')+'\n];\n');
console.log('Tim Hortons placements:',output.length);
