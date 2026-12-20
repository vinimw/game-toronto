import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {planBuilding} from '../src/toronto-buildings.js';
import {nearSegment} from '../src/geo.js';
import {dressYongeWall,isYongeFrontage,yongeUnits} from '../src/yonge-frontages.js';

async function loadPlans(sector) {
  const file = new URL(`../public/data/toronto-context/toronto_${sector}.json`, import.meta.url);
  const data = JSON.parse(await readFile(file, 'utf8'));
  const features = [...data.roads,...data.edge].map(road => ({kind:'path',tags:road,points:road.points}));
  const world = {features,city:{points:data.points,buildingParts:data.parts}};
  return data.buildings.map(building => planBuilding(building,world)).filter(Boolean);
}

test('the Broadway Tim Hortons occupies the corner unit on Yonge', async () => {
  const plan = (await loadPlans('26_-32')).find(building => building.osmId === 56522543);
  const edge = plan.edges.find(isYongeFrontage);
  const units = yongeUnits(plan,edge,nearSegment);
  assert.deepEqual(units.map(unit => unit.name), ['Grazie Ristorante','Mizzica','Tim Hortons']);
  assert.equal(units[1].end,units[2].start);
  assert.equal(units[2].end,edge.length);
  assert.ok(edge.b[1] < edge.a[1], 'the corner unit is at the Broadway end of the wall');
});

test('the Centre and TD signs fit the Midtown footprint edges', async () => {
  const plans = await loadPlans('26_-31');
  const labels = [];
  for (const plan of plans.filter(building => [34228019,804493285].includes(building.osmId))) {
    for (const edge of plan.edges) {
      dressYongeWall(plan,edge,0,plan.height,()=>{},label => {
        assert.ok(label.centre-label.width/2 >= 0);
        assert.ok(label.centre+label.width/2 <= edge.length+1e-8);
        labels.push(label.name);
      });
    }
  }
  for (const name of ['CINEPLEX CINEMAS','YONGE EGLINTON CENTRE','WINNERS','PICKLE BARREL','SEPHORA','LCBO','TD']) {
    assert.ok(labels.includes(name), name);
  }
});

test('neighbouring shop points retain distinct names and fit the street front', async () => {
  const plans = await loadPlans('26_-31');
  const plan = plans.find(building => building.osmId === 167925715);
  const units = plan.edges.flatMap(edge => yongeUnits(plan,edge,nearSegment));
  const expected = plan.shops.map(shop => shop.tags.name).filter(Boolean).sort();
  assert.deepEqual(units.map(unit => unit.name).sort(),expected);
  for(const unit of units)assert.ok(unit.end-unit.start >= 1.5);
});

test('anchor shops use the named businesses on their mapped buildings', async () => {
  const plans = [...await loadPlans('26_-31'),...await loadPlans('26_-32')];
  for(const [osmId,edgeIndex,name] of [
    [34228019,0,'Indigo'],[96001394,21,'Shoppers Drug Mart'],
    [804493285,1,'Moru Japanese Katsu'],[804493285,3,"The Burger's Priest"],[804493285,4,'TD'],
  ]){
    const plan=plans.find(building=>building.osmId===osmId);
    assert.deepEqual(yongeUnits(plan,plan.edges[edgeIndex],nearSegment).map(unit=>unit.name),[name]);
  }
});

test('Yonge–Manor businesses face their actual streets in playable sectors', async () => {
  const plans = await loadPlans('27_-28');
  for(const [id,name,street] of [
    [104060174,'Açai Brazil','Yonge Street'],
    [104060184,'Padaria Toronto','Manor Road East'],
  ]){
    const plan=plans.find(building=>building.osmId===id);
    const edge=plan.edges.find(edge=>yongeUnits(plan,edge,nearSegment).some(unit=>unit.name===name));
    assert.equal(edge?.road.tags.name,street);
  }
  const city=JSON.parse(await readFile(new URL('../public/data/toronto-city.osm.json',import.meta.url),'utf8'));
  for(const id of ['toronto:26:-28','toronto:27:-29','toronto:27:-28','toronto:27:-27']){
    assert.equal(city.sectors.find(s=>s.id===id)?.status,'playable',id);
  }
});

test('Yonge continues past the former map edge to the Davisville intersection', async () => {
  const city=JSON.parse(await readFile(new URL('../public/data/toronto-city.osm.json',import.meta.url),'utf8'));
  const routes=[];
  for(const row of [-28,-27,-26,-25]){
    const sector=city.sectors.find(s=>s.id===`toronto:27:${row}`);
    assert.equal(sector?.status,'playable');
    const tile=JSON.parse(await readFile(new URL(`../public/${sector.context}`,import.meta.url),'utf8'));
    assert.ok(tile.buildings.length>0);
    routes.push(tile.roads.filter(road=>road.name==='Yonge Street').flatMap(road=>road.points));
  }
  for(let i=1;i<routes.length;i++){
    const seam=-5600+200*i;
    const north=routes[i-1].filter(point=>point[1]===seam);
    const south=routes[i].filter(point=>point[1]===seam);
    assert.ok(north.some(a=>south.some(b=>Math.abs(a[0]-b[0])<.03)),`Yonge seam at ${seam}`);
  }
  assert.ok(routes[2].some(p=>Math.hypot(p[0]-5508.41,p[1]+5115.61)<.05));
});

test('Art Shoppe shows its anchor shops on the mapped corner walls',async()=>{
  const {artShoppeWall,ART_SHOPPE}=await import('../src/midtown-facades.js');
  const plan=(await loadPlans('27_-29')).find(p=>p.osmId===ART_SHOPPE);
  const names=[];
  for(const edge of plan.edges)artShoppeWall(edge,()=>{},label=>{
    assert.ok(label.centre-label.width/2>=0);
    assert.ok(label.centre+label.width/2<=edge.length);
    names.push(label.name);
  });
  for(const name of ['Farm Boy','Staples','Scotiabank']){
    assert.ok(plan.shops.some(shop=>shop.tags.name===name));
    assert.ok(names.includes(name));
  }
  const stLouis=(await loadPlans('27_-28')).find(p=>p.osmId===104060264);
  assert.ok(stLouis.edges.some(edge=>yongeUnits(stLouis,edge,nearSegment).some(unit=>unit.name==='St. Louis Bar & Grill')));
});
