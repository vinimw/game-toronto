// Spec 0196: where the traffic lights of the map are. Every `highway=traffic_signals` node of the committed OSM data (the detailed city file and the
// context sectors) as local [x, z], so the cars, the signal heads and the buses can share one list without loading the sectors.
// Writes public/data/toronto-signals.json.
//   node tools/build_signals.mjs [--check]
import {readFile,readdir,writeFile} from 'node:fs/promises';

const root=new URL('../',import.meta.url);
const read=async path=>JSON.parse(await readFile(new URL(path,root)));
const OUT='public/data/toronto-signals.json',DUPLICATE=1;

export async function buildSignals(){
  const city=await read('public/data/toronto-city.osm.json'),found=[];
  for(const p of city.points??[])if(p.type==='traffic_signals')found.push([p.x,p.z]);
  for(const name of (await readdir(new URL('public/data/toronto-context/',root))).sort()){
    const tile=await read('public/data/toronto-context/'+name);
    for(const p of tile.points??[])if(p.type==='traffic_signals')found.push([p.x,p.z]);
  }
  // A node on a sector border can appear in two files.
  found.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const points=[];
  for(const p of found)if(!points.some(q=>Math.abs(q[0]-p[0])<DUPLICATE&&Math.abs(q[1]-p[1])<DUPLICATE))points.push([Math.round(p[0]*10)/10,Math.round(p[1]*10)/10]);
  return {version:1,dataset:'toronto-signals',origin:city.origin,signals:points};
}

if(import.meta.url===`file://${process.argv[1]}`){
  const body=await buildSignals(),text=JSON.stringify(body)+'\n';
  if(process.argv.includes('--check')){
    const now=await readFile(new URL(OUT,root),'utf8');
    if(now!==text){console.error(`${OUT} is out of date: run node tools/build_signals.mjs`);process.exit(1);}
  }else await writeFile(new URL(OUT,root),text);
  console.log(body.signals.length,'traffic signal nodes');
}
