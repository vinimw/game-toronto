// Spec 0134: bridges over land the HRDEM does not know about. The terrain is bare earth, so a street on a bridge over a valley dived into it
// (Mount Pleasant Rd into the Rosedale Valley, 16 m down). Every mapped `bridge=yes` street of the context sectors whose ground sits 2.5 m or
// more under the line between its two ends, and that no deck covers yet, becomes a straight deck between its abutments (the sidewalks that
// run beside it join it). Writes public/data/toronto-land-spans.json.
//   node tools/build_land_spans.mjs [--check]
import {readFile,readdir,writeFile} from 'node:fs/promises';
import {prepareTorontoCity} from '../src/toronto-city.js';
import {torontoGround,STREET_CLASSES} from '../src/toronto-ground.js';
import {nearSegment} from '../src/geo.js';

const root=new URL('../',import.meta.url);
const read=async path=>JSON.parse(await readFile(new URL(path,root)));
const WIDE_APPROACH=new Set([5134869]); // the Bloor Viaduct: its valley rim drops 3 m before the mapped bridge; elsewhere the wider approach moved steps around
const OUT='public/data/toronto-land-spans.json',MIN_DIP=2.5,MIN_LENGTH=25,MAX_BEND=3,WALK_HALF=2.5;
const bridge=w=>w.bridge&&w.bridge!=='no';
const length=p=>p.slice(1).reduce((s,q,i)=>s+Math.hypot(q[0]-p[i][0],q[1]-p[i][1]),0);

// OSM ways are cut at the sector borders: join the pieces of one way end to end.
function join(pieces){
  const rest=[...pieces];let chain=rest.shift().slice();
  const near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<.05;
  for(let again=true;again&&rest.length;){again=false;
    for(let i=0;i<rest.length;i++){const p=rest[i];
      if(near(chain.at(-1),p[0])){chain.push(...p.slice(1));rest.splice(i,1);again=true;break;}
      if(near(p.at(-1),chain[0])){chain=[...p.slice(0,-1),...chain];rest.splice(i,1);again=true;break;}}}
  return chain;
}

export async function buildLandSpans(){
  const data=await read('public/data/toronto-city.osm.json'),world=prepareTorontoCity(data),terrain=await read('public/data/toronto-terrain.json'),overview=await read('public/data/toronto-overview.json');
  const ground=torontoGround(terrain,world.city.terrainBox??world.city.context,{underpasses:data.underpasses??[],cutWalls:data.cutWalls??[],roads:overview.roads.filter(r=>!r.walk)});
  // The waterfront data already has decks of its own (Spadina Ave, Blue Jays Way): two decks over one bridge met in a step and a slab over the asphalt.
  const mapped=((await read('public/data/toronto-waterfront.json')).spans??[]).flatMap(sp=>sp.ways);
  const mappedDeck=p=>mapped.some(w=>w.points.slice(1).some((q,i)=>nearSegment(p,w.points[i],q)<30));
  const found=new Map();
  for(const file of (await readdir(new URL('public/data/toronto-context/',root))).sort()){
    const sector=await read('public/data/toronto-context/'+file);
    for(const kind of ['roads','walks'])for(const w of sector[kind]??[]){
      if(!bridge(w)||!w.points?.length)continue;
      const e=found.get(w.osmId)??{osmId:w.osmId,kind,name:w.name,highway:w.highway,footway:w.footway,pieces:[]};
      e.pieces.push(w.points);found.set(w.osmId,e);
    }
  }
  const ways=[...found.values()].map(w=>({...w,points:join(w.pieces)}));
  // A long bridge is often several OSM ways end to end (Sherbourne St N, Bloor St E): they are one deck.
  const streets=ways.filter(w=>w.kind==='roads'&&STREET_CLASSES[w.highway]).sort((a,b)=>a.osmId-b.osmId),used=new Set(),chains=[];
  const meet=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])<.6;
  for(const first of streets){
    if(used.has(first.osmId))continue;used.add(first.osmId);
    let chain={osmId:first.osmId,name:first.name,highway:first.highway,kind:'roads',points:first.points.slice(),members:[first.osmId]};
    for(let again=true;again;){again=false;
      for(const w of streets){
        if(used.has(w.osmId)||w.name!==chain.name||w.highway!==chain.highway)continue;
        const head=chain.points[0],tail=chain.points.at(-1);
        if(meet(tail,w.points[0]))chain.points=[...chain.points,...w.points.slice(1)];
        else if(meet(tail,w.points.at(-1)))chain.points=[...chain.points,...w.points.slice(0,-1).reverse()];
        else if(meet(head,w.points.at(-1)))chain.points=[...w.points.slice(0,-1),...chain.points];
        else if(meet(head,w.points[0]))chain.points=[...w.points.slice(1).reverse(),...chain.points];
        else continue;
        used.add(w.osmId);chain.members.push(w.osmId);again=true;
      }
    }
    chains.push(chain);
  }
  const roads=chains.filter(w=>length(w.points)>=MIN_LENGTH);
  const spans=[],skipped=[];
  for(const road of roads){
    const [a,b]=[road.points[0],road.points.at(-1)],mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
    const dip=ground.at(...mid)-(ground.at(...a)+ground.at(...b))/2;
    if(dip>-MIN_DIP||ground.spans.contains(...mid,0)||mappedDeck(mid))continue;
    // A way that ends on a sector border was cut where the playable map ends: its other half is not in the data.
    const edge=p=>p.some(v=>Math.abs(v/200-Math.round(v/200))<1e-6);
    if(edge(a)||edge(b)){skipped.push({osmId:road.osmId,name:road.name,why:'cut by the map edge',dip:+dip.toFixed(1)});continue;}
    if(Math.max(...road.points.map(p=>nearSegment(p,a,b)))>MAX_BEND){skipped.push({osmId:road.osmId,name:road.name,why:'curved',dip:+dip.toFixed(1)});continue;}
    const walks=ways.filter(w=>w.kind==='walks'&&length(w.points)>=.6*length(road.points)&&[w.points[0],w.points.at(-1)].every(p=>nearSegment(p,a,b)<12));
    const r=p=>[Math.round(p[0]*100)/100,Math.round(p[1]*100)/100];
    // Where the ground still falls steeply beyond the first 16 m (the Don Valley's rim at the Bloor Viaduct), the deck's approach reaches out to calmer ground,
    // so the street runs level onto the viaduct instead of dropping 2-3 m in the last few metres.
    const L=Math.hypot(b[0]-a[0],b[1]-a[1])||1,u=[(b[0]-a[0])/L,(b[1]-a[1])/L];
    const calm=(p,dir)=>{for(let A=16;A<=32;A+=4){const h1=ground.at(p[0]+dir*u[0]*A,p[1]+dir*u[1]*A),h2=ground.at(p[0]+dir*u[0]*(A+8),p[1]+dir*u[1]*(A+8));if(Math.abs(h1-h2)/8<.06)return A;}return 32;};
    const approach=WIDE_APPROACH.has(road.osmId)?Math.max(calm(a,-1),calm(b,1)):16;
    spans.push({name:`${road.name??road.highway} bridge (${road.members.join('+')})`,fill:true,...(approach>16?{approach}:{}),dip:+dip.toFixed(1),
      ways:[{osmId:road.osmId,points:[r(a),r(b)],half:STREET_CLASSES[road.highway]},...walks.map(w=>({osmId:w.osmId,points:[r(w.points[0]),r(w.points.at(-1))],half:WALK_HALF}))]});
  }
  // The two carriageways of one dual road over the same cutting (Spadina Ave) are one deck: as two overlapping decks they met in a step.
  const dir=sp=>{const [a,b]=sp.ways[0].points,l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [(b[0]-a[0])/l,(b[1]-a[1])/l];};
  const centre=sp=>{const [a,b]=sp.ways[0].points;return [(a[0]+b[0])/2,(a[1]+b[1])/2];};
  for(let i=0;i<spans.length;i++)for(let j=i+1;j<spans.length;j++){
    const [u,v]=[dir(spans[i]),dir(spans[j])],[c,d]=[centre(spans[i]),centre(spans[j])];
    if(Math.abs(u[0]*v[0]+u[1]*v[1])<.97||Math.hypot(c[0]-d[0],c[1]-d[1])>45)continue;
    spans[i]={...spans[i],name:spans[i].name.replace(/\)$/,'')+'+'+spans[j].name.match(/\(([^)]*)\)$/)[1]+')',dip:Math.min(spans[i].dip,spans[j].dip),ways:[...spans[i].ways,...spans[j].ways]};
    spans.splice(j,1);j--;
  }
  return {version:1,dataset:'toronto-land-spans',minDip:MIN_DIP,spans,skipped};
}

if(import.meta.url===`file://${process.argv[1]}`){
  const body=await buildLandSpans(),text=JSON.stringify(body,null,1)+'\n';
  if(process.argv.includes('--check')){
    const now=await readFile(new URL(OUT,root),'utf8');
    if(now!==text){console.error(`${OUT} is out of date: run node tools/build_land_spans.mjs`);process.exit(1);}
  }else await writeFile(new URL(OUT,root),text);
  console.log(body.spans.map(s=>`${s.name}: dip ${s.dip} m, ${s.ways.length-1} sidewalk(s)`).join('\n'));
  console.log('skipped',JSON.stringify(body.skipped));
}
