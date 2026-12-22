import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const scene=JSON.parse(await readFile(path.join(root,'public/data/toronto-city.osm.json'),'utf8'));
const hash=createHash('sha256');
// Spec 0104: landmark buildings have their own models, so they are not in the sector files; the map draws their outlines too.
const landmarkBytes=await readFile(path.join(root,'public/data/toronto-landmarks.json'));
const landmarkRings=JSON.parse(landmarkBytes).landmarks.filter(l=>!l.walkable&&!['skywalk','rod-robbie-bridge'].includes(l.id))
  .flatMap(l=>[l.points,...(l.extras??[]).filter(e=>e.tags?.building||e.tags?.['building:part']).map(e=>e.points)])
  .map(points=>{const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);return {points,box:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]};});
const tiles=[];
for(const sector of [...scene.sectors].sort((a,b)=>a.id.localeCompare(b.id))){
  if(!sector.context||sector.status!=='playable')continue;
  const bytes=await readFile(path.join(root,'public',sector.context));hash.update(bytes);
  const data=JSON.parse(bytes),layers={green:[],water:[],building:[],plaza:[],road:[],path:[],rail:[],landmark:[]};
  const pack=points=>points.flatMap(([x,z])=>[Math.round(x*10)/10,Math.round(z*10)/10]);
  for(const feature of data.greens??[]){
    const tags=feature.tags??feature;
    const kind=tags.natural==='water'||tags.waterway||tags.water?'water':'green';
    layers[kind].push(pack(feature.points));
  }
  for(const [field,kind] of [['buildings','building'],['plazas','plaza'],['roads','road'],['walks','path'],['rails','rail']]){
    for(const feature of data[field]??[])if(feature.points?.length>=2)layers[kind].push(pack(feature.points));
  }
  const [w,n,e,s]=sector.bounds;
  for(const {points,box} of landmarkRings)if(box[0]<e&&box[2]>w&&box[1]<s&&box[3]>n)layers.landmark.push(pack(points));
  const names=new Map();
  for(const road of data.roads??[]){
    if(!road.name)continue;
    for(let i=1;i<road.points.length;i++){
      const [a,b]=[road.points[i-1],road.points[i]],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
      if(length<20||(names.get(road.name)?.[4]??0)>=length)continue;
      names.set(road.name,[road.name,...pack([[(a[0]+b[0])/2,(a[1]+b[1])/2]]),
        Math.round(Math.atan2(b[1]-a[1],b[0]-a[0])*1000)/1000,Math.round(length)]);
    }
  }
  tiles.push({id:sector.id,bounds:sector.bounds,layers,names:[...names.values()]});
}
const result={version:1,origin:scene.origin,attribution:'© OpenStreetMap contributors · ODbL',
  source:'Committed toronto-city.osm.json sector context files and toronto-landmarks.json',sourceSha256:hash.digest('hex'),landmarksSha256:createHash('sha256').update(landmarkBytes).digest('hex'),tiles};
const output=JSON.stringify(result)+'\n';
await writeFile(path.join(root,'public/data/toronto-map-detail.json'),output);
console.log(`Map detail: ${tiles.length} sectors, ${Buffer.byteLength(output)} bytes`);
