// Spec 0198: the Tim Hortons storefronts, shops and sidewalk residents.
import test from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {TIM_HORTONS_STORES} from '../src/tim-hortons-stores.js';
import {TIM_HORTONS_RESIDENTS} from '../src/tim-hortons-residents.js';
import {TIM_HORTONS_DRAWN} from '../src/tim-hortons-drawn.js';
import {timHortonsAnchors,timHortonsShops,storeSector,storeFootprint,storeObstacle,buildTimHortonsStores,TIM,TIM_HORTONS_PRODUCTS,anchorId} from '../src/tim-hortons.js';
import {validateShops,resolveShops,nearestShop,shopMenuMarkup} from '../src/shops.js';
import {PRODUCTS,PRICES} from '../src/economy.js';
import {ITEMS} from '../src/inventory.js';
import {spawnPoint} from '../src/spawn-link.js';
import {memories as MEMORIES} from '../src/memories.js';

const inside=(p,ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;};

test('every Tim Hortons on the map has one storefront and one resident, matched by OSM id',()=>{
  assert.equal(TIM_HORTONS_STORES.length,98);
  assert.equal(new Set(TIM_HORTONS_STORES.map(s=>s.id)).size,98);
  for(const s of TIM_HORTONS_STORES){
    assert.ok([s.x,s.z,s.nx,s.nz,s.ux,s.uz,s.w].every(Number.isFinite),String(s.id));
    assert.ok(Math.abs(Math.hypot(s.nx,s.nz)-1)<.02&&Math.abs(s.nx*s.ux+s.nz*s.uz)<.02,'normal and wall direction are perpendicular unit vectors '+s.id);
    assert.ok(s.w>=4&&s.w<=7.2,'storefront width '+s.id);
    assert.ok(TIM_HORTONS_RESIDENTS.some(r=>r.id===s.id),'a resident for '+s.id);
  }
  assert.equal(TIM_HORTONS_STORES.filter(s=>s.existing).length,1,'only the Broadway one keeps its own frontage (spec 0082)');
});

test('the resident never stands in front of the door, and the sidewalk spot of the shop is free',()=>{
  for(const s of TIM_HORTONS_STORES){
    const r=TIM_HORTONS_RESIDENTS.find(x=>x.id===s.id),stand=[s.x+s.nx*TIM.stand,s.z+s.nz*TIM.stand];
    assert.ok(Math.hypot(r.x-stand[0],r.z-stand[1])>=(s.existing?2.5:3.9),'resident clear of the shop spot '+s.id); // Broadway keeps its approved composition (spec 0117)
    assert.ok(Math.hypot(r.x-s.x,r.z-s.z)>=(s.existing?3:3.5),'resident clear of the door '+s.id);
    assert.ok(!inside(stand,storeFootprint(s)),'the shop spot is outside the shopfront '+s.id);
  }
});

test('each storefront has a way in: a spawn link and a shop at its door, with no memory',()=>{
  const anchors=timHortonsAnchors(),shops=timHortonsShops();
  assert.equal(anchors.length,98);assert.equal(new Set(anchors.map(a=>a.id)).size,98);
  assert.deepEqual(validateShops(shops),[]);
  const placed=resolveShops(anchors,shops);assert.equal(placed.length,98);
  const s=TIM_HORTONS_STORES[3],spot=placed.find(p=>p.shop.anchor===anchorId(s));
  assert.equal(nearestShop(placed,spot.at)?.shop.id,spot.shop.id);
  assert.equal(nearestShop(placed,[s.x+s.nx*40,s.z+s.nz*40]),null);
  const link=spawnPoint({landmarks:[]},'tim-hortons:524113889');
  assert.ok(link&&Number.isFinite(link.position[0]));
  for(const m of MEMORIES){assert.ok(!String(m.trigger?.locationId??'').startsWith('tim-hortons'),'no memory is bound to a Tim Hortons');}
});

test('the menu is balanced with Second Cup and the meal: drinks cost one café drink, the sandwich one meal',()=>{
  assert.deepEqual([...TIM_HORTONS_PRODUCTS],['double-double','iced-coffee','hot-chocolate','breakfast-sandwich']);
  for(const id of ['double-double','iced-coffee','hot-chocolate']){assert.equal(PRODUCTS[id].price,PRICES.cafeDrink);assert.equal(PRODUCTS[id].policy,'store');assert.equal(ITEMS[id].use.effect,'drink-boost');}
  assert.equal(PRODUCTS['breakfast-sandwich'].price,PRICES.meal);assert.equal(PRODUCTS['breakfast-sandwich'].effect,'meal-boost');
  const html=shopMenuMarkup(timHortonsShops()[0],{wallet:10});
  assert.match(html,/Tim Hortons/);assert.match(html,/Double-Double/);assert.match(html,/data-buy="breakfast-sandwich"/);
});

test('shopfront shells and free-standing units block, and leave the sidewalk in front of the door free',()=>{
  for(const s of TIM_HORTONS_STORES){
    const o=storeObstacle(s);assert.equal(o.id,'tim-hortons:'+s.id);assert.equal(o.kind,s.standalone?'building':'furniture');
    const out=storeFootprint(s).map(p=>[p[0]-s.x,p[1]-s.z]);
    assert.ok(Math.max(...out.map(p=>p[0]*s.nx+p[1]*s.nz))<=TIM.glass+.2,'the shell stands out less than 0.9 m '+s.id);
  }
});

test('a sector builds its storefronts in four meshes, within a small triangle budget, and disposes them',()=>{
  const bySector=new Map();for(const s of TIM_HORTONS_STORES)bySector.set(s.sector,(bySector.get(s.sector)??0)+1);
  const [sector,count]=[...bySector].filter(([id])=>storeSector(id).some(s=>!s.existing)).sort((a,b)=>b[1]-a[1])[0];
  const built=buildTimHortonsStores(sector,'high');
  assert.ok(built&&built.count===storeSector(sector).filter(s=>!s.existing).length);
  assert.ok(built.triangles/built.count<1500,'triangles per shop '+built.triangles/built.count);
  assert.equal(built.root.children.length,4);
  assert.equal(built.obstacles.length,built.count);
  built.dispose();
  assert.equal(buildTimHortonsStores('toronto:nowhere','low'),null);
});

test('no spawn link starts inside a shopfront, a free-standing unit or a resident (the street furniture is handled when the link opens)',()=>{
  const near=(p,q,r)=>Math.hypot(p[0]-q[0],p[1]-q[1])<r;
  for(const a of timHortonsAnchors()){
    for(const s of TIM_HORTONS_STORES)assert.ok(!inside(a.position,storeFootprint(s).map(([x,z])=>[x,z]))&&!near(a.position,[s.x,s.z],.9),`${a.id} starts inside the shopfront of ${s.id}`);
    for(const r of TIM_HORTONS_RESIDENTS)assert.ok(!near(a.position,[r.x,r.z],.78+.35),`${a.id} starts on the resident ${r.id}`);
  }
  const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  assert.match(main,/freeSpot\(\[at\.x,at\.z\],\(a,b\)=>mine\.canWalk\(a,b,radius\)\)/,'the link steps to the nearest free spot once the sectors around it are built');
});

test('a Tim Hortons whose building already draws its storefront gets no shell in front of it',()=>{
  assert.ok(TIM_HORTONS_DRAWN.size>=10);
  for(const id of TIM_HORTONS_DRAWN)assert.ok(TIM_HORTONS_STORES.some(s=>s.id===id),'a known store '+id);
  const s=TIM_HORTONS_STORES.find(x=>TIM_HORTONS_DRAWN.has(x.id)&&!x.existing);
  assert.equal(buildTimHortonsStores(s.sector,'low',[s]),null);
});
