// Spec 0134: the ground under the streets. Every street is levelled together with the streets it joins and the mapped bridges over land have
// decks, so a street has no step at the join of two OSM ways and does not dive into a ravine.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {prepareTorontoCity} from '../src/toronto-city.js';
import {torontoGround,STREET_CLASSES} from '../src/toronto-ground.js';
import {buildLandSpans} from '../tools/build_land_spans.mjs';

const root=new URL('../',import.meta.url);
const read=async path=>JSON.parse(await readFile(new URL(path,root)));
const resample=(points,step)=>{const out=[];let carried=0;for(let i=1;i<points.length;i++){const [ax,az]=points[i-1],[bx,bz]=points[i],len=Math.hypot(bx-ax,bz-az);for(let d=carried;d<len;d+=step)out.push([ax+(bx-ax)*d/len,az+(bz-az)*d/len]);carried=((carried-len)%step+step)%step;}out.push(points.at(-1));return out;};

test('the committed bridge decks are the ones tools/build_land_spans.mjs finds',async()=>{
  const built=await buildLandSpans(),file=await read('public/data/toronto-land-spans.json');
  assert.equal(JSON.stringify(built),JSON.stringify(file),'run node tools/build_land_spans.mjs');
  assert.ok(file.spans.some(s=>s.ways.some(w=>w.osmId===3998143)),'Mount Pleasant Rd over the Rosedale Valley');
});

test('across the map, streets have no kinks at the joins of ways and are rarely steeper than a street',async()=>{
  const data=await read('public/data/toronto-city.osm.json'),world=prepareTorontoCity(data),terrain=await read('public/data/toronto-terrain.json'),overview=await read('public/data/toronto-overview.json');
  const ground=torontoGround(terrain,world.city.terrainBox??world.city.context,{underpasses:data.underpasses??[],cutWalls:data.cutWalls??[],
    roads:overview.roads.filter(r=>!r.walk),landSpans:(await read('public/data/toronto-land-spans.json')).spans});
  let samples=0,steep=0,kink=0;
  for(const road of overview.roads){
    if(!STREET_CLASSES[road.highway]||road.tunnel||road.bridge||road.points.length<2)continue;
    const p=resample(road.points,4),h=p.map(q=>ground.at(q[0],q[1])),g=[];
    for(let i=1;i<p.length;i++){const run=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);g.push(run>1?(h[i]-h[i-1])/run:0);}
    for(let i=0;i<g.length;i++){samples++;if(Math.abs(g[i])>.14)steep++;if(i&&Math.abs(g[i]-g[i-1])>.10)kink++;}
  }
  // The long bridges made of several OSM ways (Sherbourne St N, Bloor St E) are one level deck, not a dive into the valley and back.
  for(const [name,limit] of [['Sherbourne',.06],['Bloor Street East',.06]]){
    const span=(await read('public/data/toronto-land-spans.json')).spans.find(s=>s.name.startsWith(name)),[a,b]=span.ways[0].points;
    const L=Math.hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/L,(b[1]-a[1])/L];
    let worst=0;for(let t=20;t<L-20;t+=4){const x=a[0]+u[0]*t,z=a[1]+u[1]*t,x2=x+u[0]*4,z2=z+u[1]*4;worst=Math.max(worst,Math.abs(ground.at(x2,z2)-ground.at(x,z))/4);}
    assert.ok(worst<limit,`${name}: ${worst.toFixed(3)}`);
  }
  // Before spec 0134: 1 789 steep and 2 057 kinked samples of 394 458.
  assert.ok(kink<250,`${kink} kinked samples`);
  assert.ok(steep<600,`${steep} steep samples`);
  assert.ok(samples>390000);
});
