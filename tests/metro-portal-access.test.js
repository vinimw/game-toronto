import test from 'node:test';import assert from 'node:assert/strict';
import {loadRouteWorld} from '../tools/route-world.mjs';import {loadWorld,near} from '../tools/audit-job-points.mjs';
import {portalSites,portalAura,metroPortalAt} from '../src/metro.js';import {nearSegment,pointInPolygon} from '../src/geo.js';import {buildPortal} from '../src/portal-arch.js';
const world=loadRouteWorld(),station=world.stations.find(s=>s.id==='st-clair-west-station');
test('all three mapped St Clair West street doors are interactive and retain the original main arrival',()=>{
 const sites=portalSites(station);assert.equal(sites.length,3);assert.deepEqual(sites.map(s=>s.osmEntrance),[209248121,209248120,243633329]);
 assert.deepEqual(station.destination,[4000.02,-3513.71]);
 for(const site of sites){const center=portalAura(site).center;assert.equal(metroPortalAt([station],center)?.osmEntrance,site.osmEntrance);assert.equal(site.id,station.id);}
});
test('the south and Heath Street portals stand outside their mapped walls with clearance for the character',()=>{
 const raw=loadWorld(),mapped=raw.city.corridorStations.find(s=>s.id===station.id);
 for(const site of portalSites(station).slice(1)){
  const entry=mapped.entrances.find(e=>e.osmId===site.osmEntrance);assert(entry.door);
  const rings=near(raw,entry.door).buildings;
  for(const p of [portalAura(site).center,site.destination])for(const ring of rings){assert.equal(pointInPolygon(p,ring),false);for(let i=0;i<ring.length;i++)assert(nearSegment(p,ring[i],ring[(i+1)%ring.length])>=2.15,'clear of the facade');}
 }
});
test('the subway interaction threshold is visible without dynamic lights and is disposed with the portal',()=>{
 const portal=buildPortal({variant:'metro',box:{center:[0,0],yaw:0,halfAlong:1.3,halfAcross:.7,height:2.6}});
 const marker=portal.root.getObjectByName('portal:interactive-threshold');assert(marker);assert(marker.position.y>.1);assert.equal(marker.material.depthTest,true);
 let disposed=false;marker.geometry.addEventListener('dispose',()=>disposed=true);portal.update(.016,[0,0]);assert(portal.touching);portal.dispose();assert(disposed);
});

test('the four previously blocked Sheppard–Yonge extra portals are projected beyond their mapped walls',()=>{
 const raw=loadWorld(),station=world.stations.find(s=>s.id==='sheppard-yonge-station'),mapped=raw.city.corridorStations.find(s=>s.id===station.id);
 for(const id of [3501591758,927183316,927183343,11285040601]){
  const entry=mapped.entrances.find(e=>e.osmId===id),site=portalSites(station).find(s=>s.osmEntrance===id);assert(entry.door);
  for(const p of [portalAura(site).center,site.destination])for(const ring of near(raw,entry.door).buildings){assert.equal(pointInPolygon(p,ring),false);for(let i=0;i<ring.length;i++)assert(nearSegment(p,ring[i],ring[(i+1)%ring.length])>=2.15);}
 }
});
