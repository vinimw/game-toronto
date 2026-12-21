import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {drawLocalMap} from '../src/local-map.js';

const json=async file=>JSON.parse(await readFile(new URL('../public/'+file,import.meta.url)));

test('detailed map covers every imported playable sector and matches the OSM sector geometry',async()=>{
  const [scene,detail]=await Promise.all([json('data/toronto-city.osm.json'),json('data/toronto-map-detail.json')]);
  assert.deepEqual(detail.origin,scene.origin);
  assert.match(detail.attribution,/OpenStreetMap.*ODbL/);
  const sectors=scene.sectors.filter(s=>s.context&&s.status==='playable').sort((a,b)=>a.id.localeCompare(b.id));
  assert.deepEqual(detail.tiles.map(t=>t.id),sectors.map(s=>s.id));
  const hash=createHash('sha256');
  for(let i=0;i<sectors.length;i++){
    const bytes=await readFile(new URL('../public/'+sectors[i].context,import.meta.url));hash.update(bytes);
    const source=JSON.parse(bytes),tile=detail.tiles[i];
    assert.deepEqual(tile.bounds,sectors[i].bounds);
    for(const [field,kind] of [['buildings','building'],['roads','road'],['walks','path'],['rails','rail']]){
      const originals=(source[field]??[]).filter(f=>f.points?.length>=2);
      assert.equal(tile.layers[kind].length,originals.length,tile.id+' '+kind);
      for(let j=0;j<originals.length;j++){
        const packed=tile.layers[kind][j];
        assert.equal(packed.length,originals[j].points.length*2);
        originals[j].points.forEach(([x,z],k)=>{
          assert.ok(Math.abs(packed[k*2]-x)<=.051&&Math.abs(packed[k*2+1]-z)<=.051);
        });
      }
    }
  }
  assert.equal(detail.sourceSha256,hash.digest('hex'),'Regenerate map detail after changing map sectors');
});

test('buildings beyond High Park render on the map and static detail is reused while the player moves',()=>{
  globalThis.devicePixelRatio=1;
  let fillStyle='',buildings=0,blits=0;
  const ctx=new Proxy({}, {
    set(_,key,value){if(key==='fillStyle')fillStyle=value;return true;},
    get(_,key){
      if(key==='fill')return ()=>{if(fillStyle==='#baaa97')buildings++;};
      if(key==='drawImage')return ()=>{blits++;};
      if(key==='measureText')return ()=>({width:20});
      return ()=>{};
    },
  });
  const canvas={getBoundingClientRect:()=>({width:900,height:500}),getContext:()=>ctx,
    ownerDocument:{createElement:()=>({getContext:()=>({drawImage(){}})})}};
  const world={bbox:[0,0,100,100],features:[],city:{corridor:true,overview:{roads:[]},
    context:{bbox:[0,0,400,200]},sectors:[],station:{entrance:{position:[0,0]}},
    mapDetail:{tiles:[{bounds:[200,0,300,100],layers:{building:[[210,10,220,10,220,20,210,20,210,10]]}}]}}};
  drawLocalMap(canvas,world,[],[10,10],[],[],0,{zoom:'corridor'});
  assert.equal(buildings,1,'The detailed building outside the initial bbox must be visible');
  drawLocalMap(canvas,world,[],[11,10],[],[],.1,{zoom:'corridor'});
  assert.equal(buildings,1,'Moving the player must not redraw all building footprints');
  assert.equal(blits,1);
  world.city.mapDetail={...world.city.mapDetail};
  drawLocalMap(canvas,world,[],[11,10],[],[],.1,{zoom:'corridor'});
  assert.equal(buildings,2,'Newly loaded map data invalidates the static cache');
});

test('map detail starts its worker once and publishes complete geometry before refreshing the map',async()=>{
  const {ensureMapDetail}=await import('../src/map-detail.js');
  const original=globalThis.Worker,workers=[];
  globalThis.Worker=class{
    messages=[];terminated=false;
    constructor(){workers.push(this);}
    postMessage(message){this.messages.push(message);}
    terminate(){this.terminated=true;}
  };
  try{
    const world={origin:{lat:43.65,lon:-79.46},city:{overview:{roads:[]}}};let refreshed=0;
    ensureMapDetail(world,()=>refreshed++);ensureMapDetail(world);
    assert.equal(workers.length,1);
    assert.equal(workers[0].messages.length,1,'The worker must receive a request to start loading');
    const send=data=>workers[0].onmessage({data});
    send({type:'header',version:1,origin:world.origin});
    send({type:'tiles',tiles:[{id:'sector:1'}]});
    assert.equal(world.city.mapDetail,undefined,'Incomplete tile batches must not be drawn');
    send({type:'done'});
    assert.equal(world.city.mapDetail.tiles.length,1);
    assert.equal(refreshed,1);assert.equal(workers[0].terminated,true);
  }finally{globalThis.Worker=original;}
});
