import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir,stat} from 'node:fs/promises';
import {LANDMARK_MODELS,landmarkObstacles} from '../src/toronto-landmarks.js';
import {parkwoodAnchors,parkwoodEntrance,homeEntry,entranceLayout,frontOf,massing,heightAt,PARKWOOD_BOUNDS,HOME_ENTRY_ID} from '../src/parkwood.js';
import {torontoArrivals,TORONTO_ARRIVALS} from '../src/toronto-objectives.js';

// Spec 0081 (V14): 6 Parkwood Ave and its district (exterior only).
const root=new URL('../',import.meta.url);
const read=async path=>JSON.parse(await readFile(new URL(path,root)));
const sectorOf=([x,z])=>`toronto:${Math.floor(x/200)}:${Math.floor(z/200)}`;
const inPoly=([x,z],ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;};
const edgeDistance=([x,z],ring)=>Math.min(...ring.map((a,i)=>{const b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);}));
let cached;
const load=async()=>cached??=(async()=>{const landmarks=await read('public/data/toronto-landmarks.json'),data=await read('public/data/toronto-city.osm.json');
  return {landmarks,data,l:landmarks.landmarks.find(l=>l.id==='parkwood-6')};})();

test('6 Parkwood Ave is a landmark from its OSM outline and stepped parts',async()=>{
  const {l}=await load();
  assert.equal(l.osmId,106100836);assert.equal(l.address,'6 Parkwood Ave');assert.equal(l.tags.building,'apartments');
  const m=massing(l);assert.ok(m.length>=8);assert.equal(Math.max(...m.map(p=>p.levels)),9);
  assert.ok(heightAt(l,l.points[0])>=0);
  assert.equal(l.refs.length,7,'the neighbouring houses of Parkwood Ave are references');
  assert.ok(l.refs.every(r=>/house/.test(r.tags.building)));
});

test('the generic sectors no longer draw the building; its neighbours stay',async()=>{
  const {data,l}=await load();
  const sector=await read('public/'+data.sectors.find(s=>s.id===sectorOf(l.points[0])).context);
  const ids=[...(sector.buildings??[]),...(sector.parts??[])].map(b=>b.osmId);
  assert.ok(!ids.includes(106100836)&&!l.parts.some(p=>ids.includes(p.osmId)));
  assert.ok(ids.includes(797156392)&&ids.includes(663869182),'the houses stay in the sectors');
});

test('LODs: far and near models are registered, within budget, and shipped to Pages',async()=>{
  const m=LANDMARK_MODELS['parkwood-6'];assert.ok(m.far&&m.near&&m.nearRadius>=400);
  const size=async p=>(await stat(new URL('public/'+p,root))).size;
  assert.ok(await size(m.far)<30e3);assert.ok(await size(m.near)<900e3);
  assert.ok((await readFile(new URL('tools/check-pages-dist.mjs',root),'utf8')).includes("'parkwood-6'"));
});

test('collision: the building is solid',async()=>{
  const {landmarks,l}=await load();
  const o=landmarkObstacles(landmarks).filter(x=>x.id==='landmark:parkwood-6');assert.equal(o.length,1);
  for(const p of massing(l)){const c=p.ring.reduce((a,q)=>[a[0]+q[0]/p.ring.length,a[1]+q[1]/p.ring.length],[0,0]);if(inPoly(c,l.points.slice(0,-1)))assert.ok(inPoly(c,o[0].points));}
});

test('anchors: stable ids, pending content, clear of every obstacle; the discovery is just outside the door',async()=>{
  const {landmarks,l}=await load();
  const anchors=parkwoodAnchors(landmarks.landmarks);
  assert.deepEqual(anchors.map(a=>a.id),['parkwood-6:entrance','parkwood-6:street-view','parkwood-6:st-clair-side']);
  const obstacles=landmarkObstacles(landmarks);
  for(const a of anchors){assert.equal(a.content,'pending');assert.ok(Number.isFinite(a.yaw));
    for(const o of obstacles)if(o.points)assert.ok(!inPoly(a.position,o.points)&&edgeDistance(a.position,o.points)>.6,`${a.id} clear of ${o.id}`);}
  const e=parkwoodEntrance(l).point,ring=l.points.slice(0,-1);
  assert.ok(!inPoly(e,ring)&&edgeDistance(e,ring)<2);
  assert.ok(frontOf(l).normal[0]>.8,'the front faces east, onto Parkwood Ave');
  const arrival=torontoArrivals({landmarks}).find(a=>a.id==='parkwood-6');
  assert.ok(arrival&&arrival.discovery&&arrival.arrivalRadius===7);assert.deepEqual(arrival.destination,e);
  assert.ok(!TORONTO_ARRIVALS.find(a=>a.id==='parkwood-6').objective,'a discovery, never an objective');
});

test('the home entry is registered but locked: no interior, no transition, no spawn change',async()=>{
  const {landmarks,l}=await load();
  const h=homeEntry(landmarks.landmarks);
  assert.equal(h.id,HOME_ENTRY_ID);assert.equal(h.enabled,false);assert.equal(h.interiorScene,null);assert.equal(h.blockedBy,'interior-v20');
  assert.deepEqual(h.trigger.point.map(v=>Math.round(v*100)/100),entranceLayout(l).door.map(v=>Math.round(v*100)/100));
  for(const k of ['exteriorArrival','exteriorExit']){const p=h[k].position;assert.ok(!inPoly(p,l.points.slice(0,-1)),k+' is outside the building');assert.ok(Number.isFinite(h[k].yaw));}
  // Nothing at runtime reads the entry: no scene opens from it and the game's start is untouched.
  const users=[];
  for(const f of await readdir(new URL('src/',root))){if(!f.endsWith('.js'))continue;const s=await readFile(new URL('src/'+f,root),'utf8');if(/homeEntry|HOME_ENTRY/.test(s))users.push(f);}
  assert.deepEqual(users,['parkwood.js']);
  const main=await readFile(new URL('src/main.js',root),'utf8');assert.ok(!/parkwood/i.test(main),'main.js (the start of the game) is untouched');
});

test('the district is playable and the walk from St Clair West to the front door and back is connected',async()=>{
  const {data,landmarks,l}=await load();
  const [w,n,e,s]=PARKWOOD_BOUNDS,playable=data.sectors.filter(x=>x.status==='playable');
  for(const x of [w,e])for(const z of [n,s])assert.ok(playable.some(p=>p.id===sectorOf([x-(x===e?1:0),z-(z===s?1:0)])),`corner ${x},${z} is in a playable sector`);
  const key=([x,z])=>`${Math.round(x*10)}:${Math.round(z*10)}`,nodes=new Map(),edges=new Map();
  const add=p=>{const k=key(p);if(!nodes.has(k)){nodes.set(k,p);edges.set(k,new Set());}return k;};
  for(const sector of playable){
    if(!sector.context)continue;const [,c,r]=sector.id.split(':').map(Number);if(c<18||c>25||r<-22||r>-17)continue;
    const body=await read('public/'+sector.context);
    for(const way of [...body.roads??[],...body.walks??[]]){
      if(way.highway==='motorway'||way.access==='private')continue;
      for(let i=1;i<way.points.length;i++){const a=add(way.points[i-1]),b=add(way.points[i]);edges.get(a).add(b);edges.get(b).add(a);}
    }
  }
  const nearest=p=>{let best=null,d=Infinity;for(const [k,q] of nodes){const dd=Math.hypot(q[0]-p[0],q[1]-p[1]);if(dd<d){d=dd;best=k;}}return [best,d];};
  const reach=start=>{const seen=new Set([start]),q=[start];while(q.length){const k=q.shift();for(const m of edges.get(k))if(!seen.has(m)){seen.add(m);q.push(m);}}return seen;};
  const station=data.corridorStations.find(x=>x.id==='st-clair-west-station');
  const fromStation=reach(nearest(station.destination)[0]);
  for(const a of parkwoodAnchors(landmarks.landmarks)){
    const [goal,d]=nearest(a.position);assert.ok(d<25,`${a.id} within 25 m of a way (${d.toFixed(1)})`);
    assert.ok(fromStation.has(goal),a.id+' is reached on foot from St Clair West');
    assert.ok(reach(goal).has(nearest(station.destination)[0]),a.id+' leads back to the station');
  }
  // A walking loop: Parkwood Ave and Shorncliffe Ave / St Clair join (a cycle through the front door's way).
  const door=nearest(parkwoodEntrance(l).point)[0];let cyc=false;
  const dfs=(k,from,seen)=>{for(const m of edges.get(k)){if(m===from)continue;if(seen.has(m)){cyc=true;return;}seen.add(m);dfs(m,k,seen);if(cyc)return;}};
  dfs(door,null,new Set([door]));assert.ok(cyc,'there is a loop of ways around the door');
});
