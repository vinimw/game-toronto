// Spec 0134: Mount Pleasant Rd crosses the Rosedale Valley on a bridge; the street under it is not draped up onto the deck, and the
// street itself keeps a gentle grade (no dive into the ravine).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {prepareTorontoCity} from '../src/toronto-city.js';
import {torontoGround} from '../src/toronto-ground.js';
import {clearUnderDecks} from '../src/toronto-corridor.js';

const root=new URL('../',import.meta.url);
const read=async path=>JSON.parse(await readFile(new URL(path,root)));
let cached;
const load=async()=>cached??=(async()=>{
  const data=await read('public/data/toronto-city.osm.json'),world=prepareTorontoCity(data),terrain=await read('public/data/toronto-terrain.json'),overview=await read('public/data/toronto-overview.json');
  const ground=torontoGround(terrain,world.city.terrainBox??world.city.context,{underpasses:data.underpasses??[],cutWalls:data.cutWalls??[],roads:overview.roads.filter(r=>!r.walk),landSpans:(await read('public/data/toronto-land-spans.json')).spans});
  return {ground,overview};
})();
const run=(points,step=4)=>{const out=[];for(let i=1;i<points.length;i++){const [a,b]=[points[i-1],points[i]],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/step));for(let j=0;j<n;j++)out.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]);}out.push(points.at(-1));return out;};

test('Mount Pleasant Rd stays on its bridge over the Rosedale Valley, never steeper than 12 % from its north approach to its south end',async()=>{
  const {ground}=await load();
  assert.ok(ground.spans.contains(6866,-2330,0),'the bridge is a deck');
  const p=run([[6878,-2259],[6875,-2278],[6857,-2386],[6853,-2400]]),h=p.map(q=>ground.at(...q));
  for(let i=1;i<p.length;i++){
    const g=Math.abs(h[i]-h[i-1])/Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);
    if(p[i][1]<-2262&&p[i][1]>-2358)assert.ok(g<.12,`grade ${g.toFixed(3)} at ${p[i].map(Math.round)}`);
  }
  assert.ok(Math.min(...h)>-10,'the road no longer dives 16 m into the ravine');
});

test('a street that passes under a bridge deck is cut there; the bridge ways and streets away from it are kept',async()=>{
  const {ground}=await load();
  const under={kind:'path',osmId:1,tags:{highway:'tertiary'},points:[[6800,-2327],[6822,-2324],[6854,-2320],[6888,-2318],[6925,-2318]]};
  const bridge={kind:'path',osmId:2,tags:{highway:'secondary',bridge:'yes'},points:[[6874.9,-2278.1],[6856.87,-2386.26]]};
  const away={kind:'path',osmId:3,tags:{highway:'residential'},points:[[6700,-2600],[6720,-2600]]};
  const out=clearUnderDecks([under,bridge,away],ground.spans,ground.land);
  assert.ok(out.includes(bridge)&&out.includes(away));
  const pieces=out.filter(f=>f.osmId===1);
  assert.equal(pieces.length,2,'cut in two');
  for(const f of pieces)for(const q of f.points)assert.ok(!(ground.spans.at(q[0],q[1])-ground.land(q[0],q[1])>3),'no point under the deck');
  // The street on the approach (the deck meets the land there) keeps its asphalt.
  const approach={kind:'path',osmId:4,tags:{highway:'secondary'},points:[[6879,-2262],[6877,-2272]]};
  assert.deepEqual(clearUnderDecks([approach],ground.spans,ground.land),[approach]);
  // And a street that runs along the deck (not across it) is the bridge's own, even where the land is far below.
  const along={kind:'path',osmId:5,tags:{highway:'secondary'},points:[[6868,-2330],[6865,-2345]]};
  assert.deepEqual(clearUnderDecks([along],ground.spans,ground.land),[along]);
});
